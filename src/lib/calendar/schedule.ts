/**
 * Pure calendar rules. The Case row remains the source of truth.
 * All wall-clock dates are Asia/Bangkok.
 */

import type { CaseStatus } from "@prisma/client";
import {
  JOB_INTAKE_TIMEZONE,
  bangkokDateInputValue,
  bangkokDateTime,
  bangkokTimeInputValue,
  formatBangkokTime,
} from "@/lib/jobs/intake";
import { normalizeProvince, provinceStyle } from "@/lib/calendar/provinces";

export type CalendarViewName = "month" | "week" | "day" | "agenda" | "threeday";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const CALENDAR_START_HOUR = 7;
export const CALENDAR_END_HOUR = 21;

export type CalendarJobRecord = {
  caseId: string;
  caseNumber: string;
  customerName: string;
  customerPhone: string | null;
  customerEmail: string | null;
  serviceId: string | null;
  serviceName: string;
  staffId: string | null;
  staffName: string;
  closedByName: string | null;
  start: string | null;
  allDay: boolean;
  province: string | null;
  location: string | null;
  status: CaseStatus;
  invoiceId: string | null;
  invoiceNumber: string | null;
  totalSatang: number;
  depositSatang: number;
  outstandingSatang: number;
  /** Approved payments, in satang. A deposit counts. */
  paidSatang: number;
  documents: string[];
  description: string | null;
};

export type CalendarFilters = {
  provinces: string[];
  staffId: string;
  serviceId: string;
  status: string;
  q: string;
};

/** Jobs in these states are not appointments anymore, so the calendar never draws them. */
export const HIDDEN_CALENDAR_STATUSES = ["cancelled", "refunded", "refund_pending"] as const;

export function isHiddenCalendarStatus(status: string): boolean {
  return (HIDDEN_CALENDAR_STATUSES as readonly string[]).includes(status);
}

/** Statuses that mean money was received even when the payment row is missing. */
const PAID_CALENDAR_STATUSES = new Set(["paid", "initial_payment_paid"]);

/**
 * Money has been recorded for this job.
 * An approved deposit counts. Paid or Initial payment paid counts when the payment row is missing.
 */
export function isPaidCalendarJob(job: { status: string; paidSatang: number }): boolean {
  if (PAID_CALENDAR_STATUSES.has(job.status)) return true;
  return job.paidSatang > 0;
}

export type PublicAvailabilitySlot = {
  date: string;
  time: string;
  province: string;
  service: string;
  availability: "booked";
};

export type ScheduleWarning =
  | {
      kind: "conflict";
      staffName: string;
      existingCustomer: string;
      existingProvince: string | null;
      existingTime: string;
    }
  | {
      kind: "travel";
      staffName: string;
      province: string;
      otherProvince: string;
      otherTime: string;
    };

export const CALENDAR_WIDE_BREAKPOINT = 768;

export type CalendarContextName = "wide" | "narrow";

/** Tablet and desktop share the week default. Phones use the agenda. */
export function calendarContext(width: number): CalendarContextName {
  return width < CALENDAR_WIDE_BREAKPOINT ? "narrow" : "wide";
}

export function preferredCalendarView(width: number): CalendarViewName {
  return calendarContext(width) === "narrow" ? "agenda" : "week";
}

/**
 * A shared or bookmarked view wins. Otherwise each screen size keeps its own
 * saved view, then the responsive default (week on a wide screen, agenda on a phone).
 */
export function resolveCalendarView(input: {
  requested?: string;
  widePreference?: string;
  narrowPreference?: string;
  context: CalendarContextName;
}): CalendarViewName {
  const fallback = input.context === "narrow" ? "agenda" : "week";
  if (input.requested) return parseCalendarView(input.requested, fallback);
  const saved = input.context === "narrow" ? input.narrowPreference : input.widePreference;
  return parseCalendarView(saved, fallback);
}

export function parseCalendarView(value: string | undefined, fallback: CalendarViewName = "agenda"): CalendarViewName {
  if (value === "month" || value === "week" || value === "day" || value === "agenda" || value === "threeday") return value;
  return fallback;
}

export function calendarAnchor(value: string | undefined, now = new Date()): string {
  if (value && DATE_RE.test(value) && bangkokDateTime(value, "12:00")) return value;
  return bangkokDateInputValue(now);
}

function weekdayIndex(anchor: string): number {
  const noon = bangkokDateTime(anchor, "12:00");
  if (!noon) return 0;
  const label = new Intl.DateTimeFormat("en-US", {
    timeZone: JOB_INTAKE_TIMEZONE,
    weekday: "short",
  }).format(noon);
  const index = WEEKDAYS.indexOf(label as (typeof WEEKDAYS)[number]);
  return index < 0 ? 0 : index;
}

export function weekDates(anchor: string): string[] {
  const noon = bangkokDateTime(anchor, "12:00");
  if (!noon) return [anchor];
  const index = weekdayIndex(anchor);
  const mondayOffset = index === 0 ? -6 : 1 - index;
  const monday = new Date(noon.getTime() + mondayOffset * 24 * 60 * 60 * 1000);
  return Array.from({ length: 7 }, (_, day) => bangkokDateInputValue(new Date(monday.getTime() + day * 24 * 60 * 60 * 1000)));
}

export function monthGridDates(anchor: string): string[] {
  const safe = calendarAnchor(anchor);
  const [year, month] = safe.split("-").map(Number);
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const index = weekdayIndex(first);
  const leading = index === 0 ? 6 : index - 1;
  const days = new Date(year, month, 0).getDate();
  const total = Math.ceil((leading + days) / 7) * 7;
  const noon = bangkokDateTime(first, "12:00");
  if (!noon) return [first];
  const start = new Date(noon.getTime() - leading * 24 * 60 * 60 * 1000);
  return Array.from({ length: total }, (_, day) => bangkokDateInputValue(new Date(start.getTime() + day * 24 * 60 * 60 * 1000)));
}

export function threeDayDates(anchor: string): string[] {
  const noon = bangkokDateTime(calendarAnchor(anchor), "12:00");
  if (!noon) return [calendarAnchor(anchor)];
  return [0, 1, 2].map((day) => bangkokDateInputValue(new Date(noon.getTime() + day * 24 * 60 * 60 * 1000)));
}

export function agendaDates(anchor: string): string[] {
  const noon = bangkokDateTime(calendarAnchor(anchor), "12:00");
  if (!noon) return [calendarAnchor(anchor)];
  return Array.from({ length: 14 }, (_, day) => bangkokDateInputValue(new Date(noon.getTime() + day * 24 * 60 * 60 * 1000)));
}

export function monthCells(anchor: string): Array<string | null> {
  const [year, month] = anchor.split("-").map(Number);
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const index = weekdayIndex(first);
  const leading = index === 0 ? 6 : index - 1;
  const days = new Date(year, month, 0).getDate();
  const cells: Array<string | null> = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function calendarRange(view: CalendarViewName, anchor: string): { start: Date; end: Date } {
  const safe = calendarAnchor(anchor);
  if (view === "month") {
    const dates = monthGridDates(safe);
    const start = bangkokDateTime(dates[0], "00:00")!;
    const last = bangkokDateTime(dates[dates.length - 1], "00:00")!;
    return { start, end: new Date(last.getTime() + 24 * 60 * 60 * 1000) };
  }
  if (view === "week" || view === "threeday") {
    const dates = view === "week" ? weekDates(safe) : threeDayDates(safe);
    const start = bangkokDateTime(dates[0], "00:00")!;
    const last = bangkokDateTime(dates[dates.length - 1], "00:00")!;
    return { start, end: new Date(last.getTime() + 24 * 60 * 60 * 1000) };
  }
  const start = bangkokDateTime(safe, "00:00")!;
  const days = view === "agenda" ? 14 : 1;
  return { start, end: new Date(start.getTime() + days * 24 * 60 * 60 * 1000) };
}

/** Longest custom range the admin calendar will load, including both ends. */
export const CALENDAR_RANGE_MAX_DAYS = 92;

export type CalendarSpan = { from: string; to: string };

export type CalendarSpanResult =
  | { ok: true; span: null }
  | { ok: true; span: CalendarSpan; start: Date; end: Date }
  | { ok: false; message: string };

function isCalendarDate(value: string): boolean {
  return DATE_RE.test(value) && Boolean(bangkokDateTime(value, "12:00"));
}

function collectCalendarDates(from: string, to: string, limit: number): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor && cursor <= to && dates.length < limit) {
    dates.push(cursor);
    const next = nextCalendarDate(cursor);
    if (!next || next === cursor) break;
    cursor = next;
  }
  return dates;
}

/**
 * A custom admin range. Both ends are inclusive Bangkok dates.
 * Missing params mean "use the view". A half-set or impossible range is rejected
 * so the calendar does not silently show the wrong days.
 */
export function resolveCalendarSpan(from: string | undefined, to: string | undefined): CalendarSpanResult {
  const rawFrom = from?.trim() ?? "";
  const rawTo = to?.trim() ?? "";
  if (!rawFrom && !rawTo) return { ok: true, span: null };
  if (!rawFrom || !rawTo) return { ok: false, message: "Choose both a start date and an end date." };
  if (!isCalendarDate(rawFrom) || !isCalendarDate(rawTo)) {
    return { ok: false, message: "Use a real calendar date for the start and the end." };
  }
  if (rawFrom > rawTo) return { ok: false, message: "The start date has to be on or before the end date." };
  const count = collectCalendarDates(rawFrom, rawTo, CALENDAR_RANGE_MAX_DAYS + 1).length;
  if (count > CALENDAR_RANGE_MAX_DAYS) {
    return { ok: false, message: `Choose ${CALENDAR_RANGE_MAX_DAYS} days or fewer.` };
  }
  const start = bangkokDateTime(rawFrom, "00:00");
  const end = bangkokDateTime(nextCalendarDate(rawTo), "00:00");
  if (!start || !end || end.getTime() <= start.getTime()) {
    return { ok: false, message: "Use a real calendar date for the start and the end." };
  }
  return { ok: true, span: { from: rawFrom, to: rawTo }, start, end };
}

export function datesInRange(from: string, to: string): string[] {
  const resolved = resolveCalendarSpan(from, to);
  if (!resolved.ok || !resolved.span) return [];
  return collectCalendarDates(resolved.span.from, resolved.span.to, CALENDAR_RANGE_MAX_DAYS);
}

/** Move a custom range by its own length. Oct 1–7 moves to Oct 8–14. */
export function shiftCalendarSpan(span: CalendarSpan, direction: -1 | 1): CalendarSpan | null {
  const count = collectCalendarDates(span.from, span.to, CALENDAR_RANGE_MAX_DAYS + 1).length;
  if (count < 1 || count > CALENDAR_RANGE_MAX_DAYS) return null;
  const from = shiftCalendarDate(span.from, direction * count);
  const to = shiftCalendarDate(span.to, direction * count);
  if (!from || !to || !isCalendarDate(from) || !isCalendarDate(to)) return null;
  return { from, to };
}

export function shiftAnchor(anchor: string, view: CalendarViewName, direction: -1 | 1): string {
  const safe = calendarAnchor(anchor);
  if (view === "month") {
    const [year, month] = safe.split("-").map(Number);
    const next = new Date(Date.UTC(year, month - 1 + direction, 1));
    return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`;
  }
  const days = view === "week" || view === "agenda" ? direction * 7 : view === "threeday" ? direction * 3 : direction;
  const noon = bangkokDateTime(safe, "12:00")!;
  return bangkokDateInputValue(new Date(noon.getTime() + days * 24 * 60 * 60 * 1000));
}

export function bangkokClockMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: JOB_INTAKE_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function eventWindow(start: Date, allDay: boolean): { start: Date; end: Date } {
  if (allDay) {
    const day = bangkokDateInputValue(start);
    const from = bangkokDateTime(day, "00:00") ?? start;
    return { start: from, end: new Date(from.getTime() + 24 * 60 * 60 * 1000) };
  }
  return { start, end: new Date(start.getTime() + 60 * 60 * 1000) };
}

export function jobsOnDate(jobs: CalendarJobRecord[], date: string): CalendarJobRecord[] {
  return jobs
    .filter((job) => job.start && bangkokDateInputValue(new Date(job.start)) === date)
    .sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.start ?? "").localeCompare(b.start ?? "");
    });
}

/** URL token for jobs that have no province yet. Province names never use this value. */
export const PROVINCE_NEEDED_TOKEN = "__needed";

export function parseProvinceParam(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => (item === PROVINCE_NEEDED_TOKEN ? "" : item));
}

export function serializeProvinces(provinces: string[]): string {
  return provinces.map((item) => item || PROVINCE_NEEDED_TOKEN).join(",");
}

/** Empty means every province. A blank entry matches jobs that still need a province. */
export function matchesProvince(province: string | null | undefined, provinces: string[]): boolean {
  if (provinces.length === 0) return true;
  return provinces.includes(province ?? "");
}

export function jobMatchesFilters(job: CalendarJobRecord, filters: CalendarFilters): boolean {
  if (isHiddenCalendarStatus(job.status)) return false;
  const status = filters.status === "cancelled" ? "all" : filters.status;
  if (!matchesProvince(job.province, filters.provinces)) return false;
  if (filters.staffId === "tbd" && job.staffId) return false;
  if (filters.staffId && filters.staffId !== "tbd" && job.staffId !== filters.staffId) return false;
  if (filters.serviceId && job.serviceId !== filters.serviceId) return false;
  if (status === "confirmed" && job.status !== "confirmed") return false;
  if (status === "completed" && job.status !== "completed") return false;
  if (status === "tbd" && !job.allDay) return false;
  if (status === "scheduled" && (job.allDay || job.status === "completed")) {
    return false;
  }
  const q = filters.q.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    job.customerName,
    job.customerPhone,
    job.customerEmail,
    job.invoiceNumber,
    job.caseNumber,
    job.caseId,
    job.serviceName,
    job.staffName,
    job.location,
    job.province,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}

export function filterCalendarJobs(jobs: CalendarJobRecord[], filters: CalendarFilters): CalendarJobRecord[] {
  return jobs.filter((job) => jobMatchesFilters(job, filters));
}

/** Appointments follow staff, service, and province in the browser. A job status hides them. */
export function eventMatchesFilters(
  event: { province: string | null; staffId: string | null; serviceId: string | null },
  filters: CalendarFilters
): boolean {
  if (!matchesProvince(event.province, filters.provinces)) return false;
  if (filters.staffId === "tbd") {
    if (event.staffId) return false;
  } else if (filters.staffId && event.staffId !== filters.staffId) {
    return false;
  }
  if (filters.serviceId && event.serviceId !== filters.serviceId) return false;
  const status = filters.status === "cancelled" ? "all" : filters.status;
  return !status || status === "all";
}

export function calendarSummary(jobs: CalendarJobRecord[]) {
  const active = jobs.filter((job) => job.status !== "cancelled" && job.status !== "refunded");
  const provinces = new Map<string, number>();
  for (const job of active) {
    const label = job.province || "Province needed";
    provinces.set(label, (provinces.get(label) ?? 0) + 1);
  }
  return {
    jobs: active.length,
    dealValueSatang: active.reduce((sum, job) => sum + job.totalSatang, 0),
    depositSatang: active.reduce((sum, job) => sum + job.depositSatang, 0),
    outstandingSatang: active.reduce((sum, job) => sum + job.outstandingSatang, 0),
    provinces: [...provinces.entries()]
      .map(([name, count]) => ({ ...provinceStyle(name === "Province needed" ? null : name), name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  };
}

/** Index scheduled jobs by Bangkok calendar date for O(1) day lookups. */
export function indexJobsByDate(jobs: CalendarJobRecord[]): Map<string, CalendarJobRecord[]> {
  const byDate = new Map<string, CalendarJobRecord[]>();
  for (const job of jobs) {
    if (!job.start) continue;
    const date = bangkokDateInputValue(new Date(job.start));
    const list = byDate.get(date);
    if (list) list.push(job);
    else byDate.set(date, [job]);
  }
  for (const list of byDate.values()) {
    list.sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return (a.start ?? "").localeCompare(b.start ?? "");
    });
  }
  return byDate;
}

export function jobsOnDateFromIndex(
  byDate: Map<string, CalendarJobRecord[]>,
  date: string
): CalendarJobRecord[] {
  return byDate.get(date) ?? [];
}

/** Staff workload counts for the currently visible (filtered) job set. */
export function staffWorkloadCounts(jobs: CalendarJobRecord[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    if (isHiddenCalendarStatus(job.status) || job.status === "cancelled") continue;
    const key = job.staffId ?? "tbd";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export type DailyOpsSummary = {
  total: number;
  completed: number;
  upcoming: number;
  cancelled: number;
  unassigned: number;
  attention: number;
};

/** Summarise one day's jobs. Pass jobs already limited to that day. */
export function summarizeDayJobs(dayJobs: CalendarJobRecord[], nowMinutes: number): DailyOpsSummary {
  let completed = 0;
  let upcoming = 0;
  let cancelled = 0;
  let unassigned = 0;
  let attention = 0;
  for (const job of dayJobs) {
    if (job.status === "cancelled" || job.status === "refunded" || job.status === "refund_pending") {
      cancelled += 1;
      continue;
    }
    if (job.status === "completed") {
      completed += 1;
      continue;
    }
    if (!job.staffId) unassigned += 1;
    if (!job.province || job.status === "pending_docs" || job.allDay) attention += 1;
    if (!job.allDay && job.start) {
      const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: JOB_INTAKE_TIMEZONE,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date(job.start));
      const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
      const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
      if (hour * 60 + minute >= nowMinutes) upcoming += 1;
    } else {
      upcoming += 1;
    }
  }
  return {
    total: dayJobs.length,
    completed,
    upcoming,
    cancelled,
    unassigned,
    attention,
  };
}

/**
 * Compact day summary for the ops strip. Counts use the filtered job set
 * already on screen — never invents numbers.
 */
export function dailyOpsSummary(
  jobs: CalendarJobRecord[],
  date: string,
  nowMinutes: number
): DailyOpsSummary {
  return summarizeDayJobs(jobsOnDate(jobs, date), nowMinutes);
}

/** Visual status marker that does not rely on colour alone. */
export function calendarStatusMarker(status: string, allDay: boolean): {
  label: string;
  borderStyle: "solid" | "dashed" | "dotted";
  badge: string | null;
} {
  if (status === "cancelled" || status === "refunded" || status === "refund_pending") {
    return { label: "Cancelled", borderStyle: "dashed", badge: "✕" };
  }
  if (status === "completed") return { label: "Completed", borderStyle: "solid", badge: "✓" };
  if (allDay) return { label: "Time TBD", borderStyle: "dotted", badge: "?" };
  if (status === "confirmed") return { label: "Confirmed", borderStyle: "solid", badge: null };
  if (status === "in_progress") return { label: "In progress", borderStyle: "solid", badge: "•" };
  if (status === "pending_docs") return { label: "Docs needed", borderStyle: "dashed", badge: "!" };
  return { label: status.replace(/_/g, " "), borderStyle: "solid", badge: null };
}

export function toPublicSlot(input: {
  start: Date;
  allDay: boolean;
  province: string | null;
  serviceName: string;
  status: string;
}): PublicAvailabilitySlot | null {
  if (isHiddenCalendarStatus(input.status)) return null;
  return {
    date: bangkokDateInputValue(input.start),
    time: input.allDay ? "TBD" : formatBangkokTime(input.start),
    province: input.province ?? "Province needed",
    service: input.serviceName,
    availability: "booked",
  };
}

export function schedulingWarnings(
  candidate: {
    caseId: string;
    staffId: string | null;
    staffName: string;
    start: Date;
    end: Date;
    province: string | null;
  },
  others: Array<{
    caseId: string;
    staffId: string | null;
    staffName: string;
    customerName: string;
    province: string | null;
    start: Date;
    end: Date;
    status: string;
  }>
): ScheduleWarning[] {
  if (!candidate.staffId) return [];
  const warnings: ScheduleWarning[] = [];
  for (const other of others) {
    if (other.caseId === candidate.caseId || other.staffId !== candidate.staffId) continue;
    if (isHiddenCalendarStatus(other.status)) continue;
    const overlaps = candidate.start < other.end && other.start < candidate.end;
    if (overlaps) {
      warnings.push({
        kind: "conflict",
        staffName: candidate.staffName,
        existingCustomer: other.customerName,
        existingProvince: other.province,
        existingTime: formatBangkokTime(other.start),
      });
      continue;
    }
    const gap = Math.abs(candidate.start.getTime() - other.start.getTime());
    if (
      candidate.province &&
      other.province &&
      candidate.province !== other.province &&
      gap < 3 * 60 * 60 * 1000
    ) {
      warnings.push({
        kind: "travel",
        staffName: candidate.staffName,
        province: candidate.province,
        otherProvince: other.province,
        otherTime: formatBangkokTime(other.start),
      });
    }
  }
  return warnings;
}

export function planBackfill(
  jobs: Array<{ caseId: string; scheduledAt: Date | null; primaryEventId: string | null }>
) {
  let already = 0;
  let added = 0;
  let unscheduled = 0;
  for (const job of jobs) {
    if (!job.scheduledAt) {
      unscheduled += 1;
      continue;
    }
    if (job.primaryEventId) already += 1;
    else added += 1;
  }
  return { scanned: jobs.length, already, added, unscheduled, errors: 0 };
}

export function reschedulePlan(
  job: { caseId: string; invoiceId: string | null; customerId: string | null },
  date: string,
  time: string
) {
  return {
    caseId: job.caseId,
    invoiceId: job.invoiceId,
    customerId: job.customerId,
    scheduledAt: bangkokDateTime(date, time),
  };
}

const UNSCHEDULED_STATUSES = new Set([
  "awaiting_payment",
  "confirmed",
  "in_progress",
  "pending_docs",
  "paid",
  "initial_payment_paid",
]);

export function isUnscheduledJob(job: { scheduledAt: Date | string | null; status: string }): boolean {
  if (job.scheduledAt) return false;
  if (isHiddenCalendarStatus(job.status)) return false;
  return UNSCHEDULED_STATUSES.has(job.status);
}

export type ManualCalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  start: string;
  end: string;
  allDay: boolean;
  type: "appointment" | "deadline" | "milestone";
  color: string | null;
  staffId: string | null;
  staffName: string | null;
  location: string | null;
  province: string | null;
  serviceId: string | null;
  serviceName: string | null;
  otherServiceName: string | null;
};

/** Fields saved for an appointment that is not a job. */
export type ManualEventDraft = {
  id?: string | null;
  title: string;
  description: string;
  date: string;
  time: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
  type: string;
  color: string;
  staffId: string | null;
  location: string;
  province: string;
  /** Catalog service id, "other", or empty. */
  serviceId: string;
  otherServiceName: string;
};

const MANUAL_LOCATION_MAX = 500;

/** Location is free text. Province must be one of the same names used on a job. */
export function normalizeManualPlace(input: { location?: string | null; province?: string | null }): {
  location: string | null;
  province: string | null;
  errors: { location?: string; province?: string };
} {
  const location = input.location?.trim() ?? "";
  const errors: { location?: string; province?: string } = {};
  if (location.length > MANUAL_LOCATION_MAX) errors.location = "Use 500 characters or fewer.";
  const province = normalizeProvince(input.province);
  if (input.province?.trim() && !province) errors.province = "Choose a province from the list.";
  return { location: location || null, province, errors };
}

const OTHER_SERVICE_MAX = 200;

/** A catalog service id, or Other plus a name. Empty is allowed. */
export function normalizeManualJobType(input: { serviceId?: string | null; otherServiceName?: string | null }): {
  serviceId: string | null;
  otherServiceName: string | null;
  errors: { serviceId?: string; otherServiceName?: string };
} {
  const raw = input.serviceId?.trim() ?? "";
  const other = input.otherServiceName?.trim() ?? "";
  const errors: { serviceId?: string; otherServiceName?: string } = {};
  if (other.length > OTHER_SERVICE_MAX) errors.otherServiceName = "Use 200 characters or fewer.";
  if (!raw) return { serviceId: null, otherServiceName: null, errors };
  if (raw === "other") {
    if (!other) errors.otherServiceName = "Enter the other job type.";
    return { serviceId: null, otherServiceName: other || null, errors };
  }
  return { serviceId: raw, otherServiceName: null, errors };
}

export function manualJobTypeDraft(event: { serviceId: string | null; otherServiceName: string | null }) {
  return {
    serviceId: event.serviceId || (event.otherServiceName ? "other" : ""),
    otherServiceName: event.otherServiceName ?? "",
  };
}

export const MANUAL_EVENT_TYPES = ["appointment", "deadline", "milestone"] as const;
export const MANUAL_EVENT_COLORS = ["blue", "red", "emerald", "amber", "purple", "cyan", "pink", "orange"] as const;

/** The calendar date after `date`, using the date itself rather than a timezone. */
export function nextCalendarDate(date: string): string {
  if (!DATE_RE.test(date)) return "";
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

/** Bangkok start/end for a manual event. All-day end dates are inclusive. */
export function manualEventWindow(input: {
  date: string;
  time: string;
  endDate: string;
  endTime: string;
  allDay: boolean;
}): { start: Date; end: Date } | null {
  if (input.allDay) {
    const start = bangkokDateTime(input.date, "00:00");
    const end = bangkokDateTime(nextCalendarDate(input.endDate), "00:00");
    if (!start || !end || end.getTime() <= start.getTime()) return null;
    return { start, end };
  }
  const start = bangkokDateTime(input.date, input.time);
  const end = bangkokDateTime(input.endDate, input.endTime);
  if (!start || !end || end.getTime() <= start.getTime()) return null;
  return { start, end };
}

export function shiftCalendarDate(date: string, days: number): string {
  if (!DATE_RE.test(date) || !Number.isInteger(days)) return "";
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function inclusiveEventDays(startIso: string, endIso: string): number {
  const start = bangkokDateInputValue(new Date(startIso));
  const end = bangkokDateInputValue(new Date(new Date(endIso).getTime() - 60_000));
  let count = 1;
  let cursor = start;
  while (cursor && end && cursor < end && count < 62) {
    cursor = nextCalendarDate(cursor);
    count += 1;
  }
  return count;
}

/** New start for a dragged event. A timed drop keeps the duration. An all-day drop keeps the day span. */
export function movedManualEvent(event: ManualCalendarEvent, date: string, time: string | null): ManualEventDraft | null {
  if (!DATE_RE.test(date)) return null;
  const description = event.description ?? "";
  const color = event.color ?? "";
  const place = {
    location: event.location ?? "",
    province: event.province ?? "",
    ...manualJobTypeDraft(event),
  };
  if (time === null) {
    const span = event.allDay ? inclusiveEventDays(event.start, event.end) : 1;
    const endDate = shiftCalendarDate(date, span - 1);
    if (!endDate) return null;
    return {
      id: event.id,
      title: event.title,
      description,
      date,
      time: "00:00",
      endDate,
      endTime: "00:00",
      allDay: true,
      type: event.type,
      color,
      staffId: event.staffId,
      ...place,
    };
  }
  const start = bangkokDateTime(date, time);
  if (!start) return null;
  const duration = event.allDay
    ? 60 * 60 * 1000
    : Math.max(new Date(event.end).getTime() - new Date(event.start).getTime(), 30 * 60 * 1000);
  const end = new Date(start.getTime() + duration);
  return {
    id: event.id,
    title: event.title,
    description,
    date,
    time,
    endDate: bangkokDateInputValue(end),
    endTime: bangkokTimeInputValue(end),
    allDay: false,
    type: event.type,
    color,
    staffId: event.staffId,
    ...place,
  };
}

export function eventCoversDate(event: { start: string; end: string }, date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const start = new Date(event.start).getTime();
  const end = new Date(event.end).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  const dayStart = new Date(`${date}T00:00:00+07:00`).getTime();
  return start < dayStart + 24 * 60 * 60 * 1000 && end > dayStart;
}
