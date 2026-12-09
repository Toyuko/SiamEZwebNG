/**
 * Staff double-booking on the calendar: two timed items for the same person
 * that overlap. Times are compared as instants (no timezone shifting). Jobs
 * store only a start, so they count as one hour (JOB_DURATION_MINUTES).
 *
 * The server still has the final say for jobs (rescheduleJobAction returns
 * `confirm` warnings); this is for highlighting cards and for manual
 * appointments, which the server does not check.
 */
import { isHiddenCalendarStatus } from "@/lib/calendar/schedule";
import { JOB_DURATION_MINUTES } from "./gridLayout";

export type BusyItem = { key: string; staffId: string; start: number; end: number; label: string };

type JobLike = { caseId: string; start: string | null; allDay: boolean; status: string; staffId: string | null; customerName: string };
type EventLike = { id: string; start: string; end: string; allDay: boolean; staffId: string | null; title: string };

export const jobKey = (id: string) => `job:${id}`;
export const eventKey = (id: string) => `event:${id}`;

export function jobBusy(job: JobLike): BusyItem | null {
  if (!job.start || job.allDay || !job.staffId || isHiddenCalendarStatus(job.status)) return null;
  const start = new Date(job.start).getTime();
  return { key: jobKey(job.caseId), staffId: job.staffId, start, end: start + JOB_DURATION_MINUTES * 60_000, label: job.customerName };
}

export function eventBusy(event: EventLike): BusyItem | null {
  if (event.allDay || !event.staffId) return null;
  return { key: eventKey(event.id), staffId: event.staffId, start: new Date(event.start).getTime(), end: new Date(event.end).getTime(), label: event.title };
}

export function busyItems(jobs: readonly JobLike[], events: readonly EventLike[]): BusyItem[] {
  const items: BusyItem[] = [];
  for (const job of jobs) {
    const busy = jobBusy(job);
    if (busy) items.push(busy);
  }
  for (const event of events) {
    const busy = eventBusy(event);
    if (busy) items.push(busy);
  }
  return items;
}

const overlaps = (a: BusyItem, b: BusyItem) => a.staffId === b.staffId && a.start < b.end && b.start < a.end;

/** Items that clash with `candidate` (ignoring the candidate's own key). */
export function conflictsFor(candidate: BusyItem, items: readonly BusyItem[]): BusyItem[] {
  return items.filter((item) => item.key !== candidate.key && overlaps(candidate, item));
}

/** Keys of every double-booked item, and the staff ids involved. */
export function findConflicts(items: readonly BusyItem[]): { keys: Set<string>; staff: Set<string> } {
  const keys = new Set<string>();
  const staff = new Set<string>();
  const byStaff = new Map<string, BusyItem[]>();
  for (const item of items) {
    const list = byStaff.get(item.staffId) ?? [];
    list.push(item);
    byStaff.set(item.staffId, list);
  }
  for (const [staffId, list] of byStaff) {
    const sorted = [...list].sort((a, b) => a.start - b.start);
    let latest: BusyItem | null = null;
    for (const item of sorted) {
      if (latest && item.start < latest.end) {
        keys.add(item.key);
        keys.add(latest.key);
        staff.add(staffId);
      }
      if (!latest || item.end > latest.end) latest = item;
    }
  }
  return { keys, staff };
}
