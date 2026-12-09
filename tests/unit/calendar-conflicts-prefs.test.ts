import { describe, expect, it } from "vitest";
import { busyItems, conflictsFor, eventBusy, findConflicts } from "@/app/[locale]/(admin)/admin/calendar/conflicts";
import { DEFAULT_PREFS, isWeekend, parsePrefs } from "@/app/[locale]/(admin)/admin/calendar/prefs";
import { buildStaffColors, contrastRatio, STAFF_PALETTE } from "@/app/[locale]/(admin)/admin/calendar/serviceColors";

const job = (caseId: string, start: string | null, staffId: string | null, status = "scheduled", allDay = false) => ({
  caseId,
  start,
  allDay,
  status,
  staffId,
  customerName: caseId,
});
const event = (id: string, start: string, end: string, staffId: string | null) => ({ id, start, end, allDay: false, staffId, title: id });

describe("staff double-booking", () => {
  it("flags a job overlapping a manual appointment for the same person", () => {
    // Bangkok 10:00 job (1 hour) vs 10:30–11:30 appointment.
    const items = busyItems([job("a", "2026-12-09T03:00:00.000Z", "s1")], [event("e", "2026-12-09T03:30:00.000Z", "2026-12-09T04:30:00.000Z", "s1")]);
    const result = findConflicts(items);
    expect([...result.keys].sort()).toEqual(["event:e", "job:a"]);
    expect([...result.staff]).toEqual(["s1"]);
  });

  it("ignores back-to-back items, other staff, unassigned, TBD and cancelled", () => {
    const items = busyItems(
      [
        job("a", "2026-12-09T03:00:00.000Z", "s1"),
        job("b", "2026-12-09T04:00:00.000Z", "s1"), // starts when a ends
        job("c", "2026-12-09T03:00:00.000Z", "s2"),
        job("d", "2026-12-09T03:00:00.000Z", null),
        job("e", "2026-12-09T03:00:00.000Z", "s1", "scheduled", true),
        job("f", "2026-12-09T03:00:00.000Z", "s1", "cancelled"),
      ],
      []
    );
    expect(findConflicts(items).keys.size).toBe(0);
  });

  it("catches an item nested inside a long one after a short one", () => {
    const items = busyItems(
      [],
      [
        event("long", "2026-12-09T02:00:00.000Z", "2026-12-09T06:00:00.000Z", "s1"),
        event("short", "2026-12-09T02:30:00.000Z", "2026-12-09T03:00:00.000Z", "s1"),
        event("late", "2026-12-09T05:00:00.000Z", "2026-12-09T05:30:00.000Z", "s1"),
      ]
    );
    expect(findConflicts(items).keys).toEqual(new Set(["event:long", "event:short", "event:late"]));
  });

  it("checks a candidate move against everything except itself", () => {
    const items = busyItems([job("a", "2026-12-09T03:00:00.000Z", "s1")], [event("e", "2026-12-09T05:00:00.000Z", "2026-12-09T06:00:00.000Z", "s1")]);
    const moved = eventBusy(event("e", "2026-12-09T03:15:00.000Z", "2026-12-09T04:15:00.000Z", "s1"));
    expect(moved && conflictsFor(moved, items).map((item) => item.key)).toEqual(["job:a"]);
    const unmoved = eventBusy(event("e", "2026-12-09T05:00:00.000Z", "2026-12-09T06:00:00.000Z", "s1"));
    expect(unmoved && conflictsFor(unmoved, items)).toEqual([]);
  });
});

describe("calendar preferences", () => {
  it("falls back to defaults for missing or broken storage", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("{not json")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("42")).toEqual(DEFAULT_PREFS);
  });

  it("keeps valid fields and drops wrong types", () => {
    const parsed = parsePrefs(JSON.stringify({ provinces: ["Bangkok", 3], staffId: "s1", quick: "nope", staffMulti: ["a", "b"], hideWeekends: true, status: "" }));
    expect(parsed).toEqual({ ...DEFAULT_PREFS, provinces: ["Bangkok"], staffId: "s1", staffMulti: ["a", "b"], hideWeekends: true });
  });

  it("knows weekends from calendar dates", () => {
    expect(isWeekend("2026-12-12")).toBe(true); // Saturday
    expect(isWeekend("2026-12-13")).toBe(true); // Sunday
    expect(isWeekend("2026-12-09")).toBe(false);
  });
});

describe("staff colours", () => {
  it("are stable by name and readable with white text", () => {
    const a = buildStaffColors([{ id: "2", name: "Grace", email: "g@x" }, { id: "1", name: "Admin", email: "a@x" }]);
    const b = buildStaffColors([{ id: "1", name: "Admin", email: "a@x" }, { id: "2", name: "Grace", email: "g@x" }]);
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort());
    expect(a.get("1")).toBe(STAFF_PALETTE[0]);
    for (const color of STAFF_PALETTE) expect(contrastRatio(color, "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});
