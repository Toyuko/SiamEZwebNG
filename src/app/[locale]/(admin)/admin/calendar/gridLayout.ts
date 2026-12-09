/**
 * Places timed cards in one day column of the time grid. Every time is read in
 * Asia/Bangkok; nothing here shifts a stored time.
 *
 * Overlaps are laid out per cluster (a run of cards that overlap each other),
 * so a card that overlaps nothing keeps the full column width. Inside a cluster
 * cards sit side by side while each still gets MIN_CARD_PX; the rest go behind
 * a narrow "+N" stub of OVERFLOW_STUB_PX on the right of that cluster.
 */
import {
  CALENDAR_END_HOUR,
  CALENDAR_START_HOUR,
  eventCoversDate,
  type CalendarJobRecord,
  type ManualCalendarEvent,
} from "@/lib/calendar/schedule";

/** Jobs store only a start time, so they are drawn as one hour. */
export const JOB_DURATION_MINUTES = 60;
export const MIN_CARD_PX = 80;
export const OVERFLOW_STUB_PX = 40;

export function bangkokMinutes(iso: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function bangkokDateKey(iso: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

export function eventsOnDate(events: ManualCalendarEvent[], date: string) {
  return events.filter((event) => eventCoversDate(event, date));
}

/** Minutes after midnight on `date`, clamped to 0 / 1440 for other days. */
export function minutesOnDate(iso: string, date: string) {
  const key = bangkokDateKey(iso);
  if (key < date) return 0;
  if (key > date) return 24 * 60;
  return bangkokMinutes(iso);
}

export type DraftBlock =
  | { kind: "job"; id: string; start: number; end: number; job: CalendarJobRecord }
  | { kind: "event"; id: string; start: number; end: number; event: ManualCalendarEvent };

/** `lanes` is the lane count of this card's cluster; `stub` means that cluster reserves an overflow stub. */
export type PlacedBlock = DraftBlock & { lane: number; lanes: number; stub: boolean };

export type ColumnLayout = {
  placed: PlacedBlock[];
  overflows: Array<{ start: number; end: number; items: DraftBlock[] }>;
};

export function columnBlocks(jobs: CalendarJobRecord[], events: ManualCalendarEvent[], date: string): DraftBlock[] {
  const gridStart = CALENDAR_START_HOUR * 60;
  const gridEnd = (CALENDAR_END_HOUR + 1) * 60;
  const blocks: DraftBlock[] = [];
  for (const job of jobs) {
    if (!job.start || job.allDay) continue;
    const start = bangkokMinutes(job.start);
    if (start < gridStart || start > gridEnd) continue;
    blocks.push({ kind: "job", id: job.caseId, start, end: start + JOB_DURATION_MINUTES, job });
  }
  for (const event of eventsOnDate(events, date)) {
    if (event.allDay) continue;
    const start = minutesOnDate(event.start, date);
    const end = Math.max(minutesOnDate(event.end, date), start + 30);
    if (end <= gridStart || start >= gridEnd) continue;
    blocks.push({
      kind: "event",
      id: event.id,
      start: Math.max(start, gridStart),
      end: Math.min(end, gridEnd),
      event,
    });
  }
  return blocks.sort((a, b) => a.start - b.start || a.end - b.end);
}

/** How many lanes fit in a column of `width` px, with and without an overflow stub. */
export function laneCapacity(width: number) {
  return {
    fit: Math.max(1, Math.floor(width / MIN_CARD_PX)),
    withStub: Math.max(1, Math.floor((width - OVERFLOW_STUB_PX) / MIN_CARD_PX)),
  };
}

export function layoutBlocks(sorted: DraftBlock[], columnWidth: number): ColumnLayout {
  const { fit, withStub } = laneCapacity(columnWidth);
  const clusters: DraftBlock[][] = [];
  let clusterEnd = -Infinity;
  for (const block of sorted) {
    if (block.start >= clusterEnd || clusters.length === 0) {
      clusters.push([block]);
      clusterEnd = block.end;
    } else {
      clusters[clusters.length - 1].push(block);
      clusterEnd = Math.max(clusterEnd, block.end);
    }
  }

  const placed: PlacedBlock[] = [];
  const overflows: ColumnLayout["overflows"] = [];
  for (const cluster of clusters) {
    const laneEnds: number[] = [];
    const withLanes = cluster.map((block) => {
      let lane = laneEnds.findIndex((until) => until <= block.start);
      if (lane < 0) {
        lane = laneEnds.length;
        laneEnds.push(block.end);
      } else {
        laneEnds[lane] = block.end;
      }
      return { block, lane };
    });
    const total = laneEnds.length;
    if (total <= fit) {
      for (const { block, lane } of withLanes) placed.push({ ...block, lane, lanes: total, stub: false });
      continue;
    }
    const hidden: DraftBlock[] = [];
    for (const { block, lane } of withLanes) {
      if (lane < withStub) placed.push({ ...block, lane, lanes: withStub, stub: true });
      else hidden.push(block);
    }
    for (const item of hidden) {
      const group = overflows.find((entry) => entry.start < item.end && entry.end > item.start);
      if (group) {
        group.items.push(item);
        group.start = Math.min(group.start, item.start);
        group.end = Math.max(group.end, item.end);
      } else {
        overflows.push({ start: item.start, end: item.end, items: [item] });
      }
    }
  }
  return { placed, overflows };
}

export function placeColumn(
  jobs: CalendarJobRecord[],
  events: ManualCalendarEvent[],
  date: string,
  columnWidth: number
): ColumnLayout {
  return layoutBlocks(columnBlocks(jobs, events, date), columnWidth);
}
