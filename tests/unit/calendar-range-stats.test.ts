import { describe, expect, it } from "vitest";
import {
  eventMatchesQuick,
  jobMatchesQuick,
  rangeStats,
  visibleDates,
} from "@/app/[locale]/(admin)/admin/calendar/rangeStats";

// 2026-12-09 10:00 in Bangkok.
const NOW = Date.parse("2026-12-09T03:00:00.000Z");

const job = (start: string | null, status: string, staffId: string | null = "s1", allDay = false) => ({ start, status, staffId, allDay });

describe("calendar range stats", () => {
  const jobs = [
    job("2026-12-09T02:00:00.000Z", "completed"), // 9:00, done
    job("2026-12-09T04:00:00.000Z", "confirmed", null), // 11:00, upcoming + unassigned
    job("2026-12-09T01:00:00.000Z", "confirmed"), // 8:00, past, not done
    job("2026-12-09T00:00:00.000Z", "confirmed", "s1", true), // all day today → upcoming
    job("2026-12-09T05:00:00.000Z", "cancelled", null), // not drawn, not counted
  ];
  const events = [{ start: "2026-12-09T06:00:00.000Z", allDay: false, staffId: null }];

  it("counts jobs and appointments on screen", () => {
    expect(rangeStats(jobs, events, NOW)).toEqual({ total: 5, upcoming: 3, done: 1, unassigned: 2 });
  });

  it("filters by the pill that was clicked", () => {
    expect(jobs.filter((item) => jobMatchesQuick(item, "done", NOW))).toHaveLength(1);
    expect(jobs.filter((item) => jobMatchesQuick(item, "upcoming", NOW)).map((item) => item.start)).toEqual([
      "2026-12-09T04:00:00.000Z",
      "2026-12-09T00:00:00.000Z",
    ]);
    expect(jobMatchesQuick(jobs[0], "unassigned", NOW)).toBe(false);
    expect(eventMatchesQuick(events[0], "done", NOW)).toBe(false);
    expect(eventMatchesQuick(events[0], "unassigned", NOW)).toBe(true);
    expect(jobs.every((item) => jobMatchesQuick(item, "all", NOW))).toBe(true);
  });

  it("uses only the month itself in month view", () => {
    const dates = visibleDates({
      view: "month",
      anchor: "2026-12-09",
      rangeDates: [],
      week: [],
      threeDays: [],
      agenda: [],
      monthDates: ["2026-11-30", "2026-12-01", "2026-12-31", "2027-01-01"],
    });
    expect(dates).toEqual(["2026-12-01", "2026-12-31"]);
  });

  it("prefers a custom date range over the view", () => {
    expect(
      visibleDates({ view: "week", anchor: "2026-12-09", rangeDates: ["2026-12-20"], week: ["2026-12-07"], threeDays: [], agenda: [], monthDates: [] })
    ).toEqual(["2026-12-20"]);
  });
});
