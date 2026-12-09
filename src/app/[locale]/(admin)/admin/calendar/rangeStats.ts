/**
 * Counts for the stat pills above the calendar, over the dates on screen,
 * and the quick filter a pill applies when clicked. Jobs and manual
 * appointments both count, because both are drawn. Times are compared as
 * instants, so the Asia/Bangkok display never shifts them.
 */
import { isHiddenCalendarStatus } from "@/lib/calendar/schedule";
import { bangkokDateKey } from "./gridLayout";

export type QuickFilter = "all" | "upcoming" | "done" | "unassigned";

type JobLike = { start: string | null; allDay: boolean; status: string; staffId: string | null };
type EventLike = { start: string; allDay: boolean; staffId: string | null };

export type RangeStats = { total: number; upcoming: number; done: number; unassigned: number };

/** Upcoming = not done and starting now or later (an all-day item counts until its day ends). */
function startsLater(start: string | null, allDay: boolean, nowMs: number) {
  if (!start) return false;
  if (allDay) return bangkokDateKey(start) >= bangkokDateKey(new Date(nowMs).toISOString());
  return new Date(start).getTime() >= nowMs;
}

export function jobMatchesQuick(job: JobLike, quick: QuickFilter, nowMs: number): boolean {
  if (quick === "all") return true;
  if (isHiddenCalendarStatus(job.status)) return false;
  if (quick === "done") return job.status === "completed";
  if (job.status === "completed") return false;
  if (quick === "unassigned") return !job.staffId;
  return startsLater(job.start, job.allDay, nowMs);
}

export function eventMatchesQuick(event: EventLike, quick: QuickFilter, nowMs: number): boolean {
  if (quick === "all") return true;
  if (quick === "done") return false;
  if (quick === "unassigned") return !event.staffId;
  return startsLater(event.start, event.allDay, nowMs);
}

export function rangeStats(jobs: readonly JobLike[], events: readonly EventLike[], nowMs: number): RangeStats {
  const stats: RangeStats = { total: 0, upcoming: 0, done: 0, unassigned: 0 };
  for (const job of jobs) {
    if (isHiddenCalendarStatus(job.status)) continue;
    stats.total += 1;
    if (jobMatchesQuick(job, "done", nowMs)) stats.done += 1;
    if (jobMatchesQuick(job, "upcoming", nowMs)) stats.upcoming += 1;
    if (jobMatchesQuick(job, "unassigned", nowMs)) stats.unassigned += 1;
  }
  for (const event of events) {
    stats.total += 1;
    if (eventMatchesQuick(event, "upcoming", nowMs)) stats.upcoming += 1;
    if (eventMatchesQuick(event, "unassigned", nowMs)) stats.unassigned += 1;
  }
  return stats;
}

/** The dates a view shows, for counting. Month counts only its own month, not the padding days. */
export function visibleDates(input: {
  view: string;
  anchor: string;
  rangeDates: string[];
  week: string[];
  threeDays: string[];
  agenda: string[];
  monthDates: string[];
}): string[] {
  if (input.rangeDates.length) return input.rangeDates;
  switch (input.view) {
    case "week":
      return input.week;
    case "threeday":
      return input.threeDays;
    case "agenda":
      return input.agenda;
    case "month":
      return input.monthDates.filter((date) => date.slice(0, 7) === input.anchor.slice(0, 7));
    default:
      return [input.anchor];
  }
}
