/**
 * Per-viewer calendar preferences kept in localStorage: filters, the stat-pill
 * quick filter, multi-selected staff and "Hide weekends". The view itself is
 * already remembered in cookies (siamez-cal-wide / -narrow) because the server
 * needs it for the first render.
 *
 * Storage can be missing or throw (private windows, blocked site data), so
 * every access is guarded and the calendar works without it.
 */
import type { QuickFilter } from "./rangeStats";

export const PREFS_KEY = "siamez-cal-prefs-v1";

export type CalendarPrefs = {
  provinces: string[];
  staffId: string;
  serviceId: string;
  status: string;
  quick: QuickFilter;
  staffMulti: string[];
  hideWeekends: boolean;
};

export const DEFAULT_PREFS: CalendarPrefs = {
  provinces: [],
  staffId: "",
  serviceId: "",
  status: "all",
  quick: "all",
  staffMulti: [],
  hideWeekends: false,
};

const QUICK: readonly QuickFilter[] = ["all", "upcoming", "done", "unassigned"];

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").slice(0, 100) : [];

/** Typed parser: anything unexpected falls back to the default. */
export function parsePrefs(raw: string | null): CalendarPrefs {
  if (!raw) return DEFAULT_PREFS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_PREFS;
  }
  if (!data || typeof data !== "object") return DEFAULT_PREFS;
  const record = data as Record<string, unknown>;
  return {
    provinces: strings(record.provinces),
    staffId: typeof record.staffId === "string" ? record.staffId : "",
    serviceId: typeof record.serviceId === "string" ? record.serviceId : "",
    status: typeof record.status === "string" && record.status ? record.status : "all",
    quick: QUICK.includes(record.quick as QuickFilter) ? (record.quick as QuickFilter) : "all",
    staffMulti: strings(record.staffMulti),
    hideWeekends: record.hideWeekends === true,
  };
}

let warned = false;
function warnOnce(error: unknown) {
  if (warned) return;
  warned = true;
  console.warn("Calendar preferences are not available in this browser; using defaults.", error);
}

export function readPrefs(): CalendarPrefs {
  try {
    return parsePrefs(window.localStorage.getItem(PREFS_KEY));
  } catch (error) {
    warnOnce(error);
    return DEFAULT_PREFS;
  }
}

export function writePrefs(prefs: CalendarPrefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch (error) {
    warnOnce(error);
  }
}

/** Saturday or Sunday, from a YYYY-MM-DD calendar date. */
export function isWeekend(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}
