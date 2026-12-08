/**
 * In-memory cache for company calendar ranges so prev/next navigation
 * can paint immediately while the RSC refresh catches up.
 */

import type { CalendarJobRecord, CalendarViewName, ManualCalendarEvent } from "@/lib/calendar/schedule";

export type CachedCalendarRange = {
  jobs: CalendarJobRecord[];
  unscheduled: CalendarJobRecord[];
  events: ManualCalendarEvent[];
  truncated: boolean;
  fetchedAt: number;
};

const MAX_ENTRIES = 24;
const STALE_MS = 5 * 60 * 1000;

const store = new Map<string, CachedCalendarRange>();

export function calendarRangeCacheKey(input: {
  view: CalendarViewName;
  anchor: string;
  from?: string | null;
  to?: string | null;
}): string {
  if (input.from && input.to) return `range:${input.from}:${input.to}`;
  return `${input.view}:${input.anchor}`;
}

export function putCalendarRangeCache(key: string, value: Omit<CachedCalendarRange, "fetchedAt">) {
  if (store.has(key)) store.delete(key);
  store.set(key, { ...value, fetchedAt: Date.now() });
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

export function getCalendarRangeCache(key: string, opts?: { allowStale?: boolean }): CachedCalendarRange | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (!opts?.allowStale && Date.now() - hit.fetchedAt > STALE_MS) return null;
  // LRU touch
  store.delete(key);
  store.set(key, hit);
  return hit;
}
