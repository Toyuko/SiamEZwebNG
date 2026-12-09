import { describe, expect, it } from "vitest";
import type { CalendarJobRecord } from "@/lib/calendar/schedule";
import {
  MIN_CARD_PX,
  OVERFLOW_STUB_PX,
  columnBlocks,
  layoutBlocks,
  type DraftBlock,
} from "@/app/[locale]/(admin)/admin/calendar/gridLayout";
import {
  CARD_SUBTEXT,
  CARD_TEXT,
  CUSTOM_SWATCHES,
  OTHER_SWATCH,
  SERVICE_PALETTE,
  UNASSIGNED_ACCENT,
  buildServiceColors,
  compactTimeRange,
  contrastRatio,
  eventSwatch,
  jobSwatch,
  legendEntries,
} from "@/app/[locale]/(admin)/admin/calendar/serviceColors";

function block(id: string, start: number, end: number): DraftBlock {
  return { kind: "job", id, start, end, job: { caseId: id } as CalendarJobRecord };
}

describe("calendar service colours", () => {
  const swatches = [...SERVICE_PALETTE, OTHER_SWATCH, ...Object.values(CUSTOM_SWATCHES)];

  it("keeps card text at WCAG AA on every tint", () => {
    for (const swatch of swatches) {
      expect(contrastRatio(CARD_TEXT, swatch.tint)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(CARD_SUBTEXT, swatch.tint)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps white badge text at WCAG AA on every accent", () => {
    for (const accent of [...swatches.map((swatch) => swatch.accent), UNASSIGNED_ACCENT, "#334155"]) {
      expect(contrastRatio("#ffffff", accent)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives services stable colours in name order", () => {
    const a = buildServiceColors([
      { id: "s2", name: "Visa" },
      { id: "s1", name: "Car registration" },
    ]);
    const b = buildServiceColors([
      { id: "s1", name: "Car registration" },
      { id: "s2", name: "Visa" },
    ]);
    expect(a.get("s1")).toEqual(SERVICE_PALETTE[0]);
    expect(a.get("s2")).toEqual(SERVICE_PALETTE[1]);
    expect([...a.entries()]).toEqual([...b.entries()]);
  });

  it("falls back to the dialog colour, then grey", () => {
    const colors = buildServiceColors([{ id: "s1", name: "Visa" }]);
    expect(jobSwatch(colors, null)).toEqual(OTHER_SWATCH);
    expect(jobSwatch(colors, "missing")).toEqual(OTHER_SWATCH);
    expect(eventSwatch(colors, { serviceId: "s1", color: "red" })).toEqual(SERVICE_PALETTE[0]);
    expect(eventSwatch(colors, { serviceId: null, color: "red" })).toEqual(CUSTOM_SWATCHES.red);
    expect(eventSwatch(colors, { serviceId: null, color: null })).toEqual(OTHER_SWATCH);
  });

  it("lists one legend entry per colour drawn, with Other last", () => {
    const colors = buildServiceColors([
      { id: "s1", name: "Visa" },
      { id: "s2", name: "Car registration" },
    ]);
    const entries = legendEntries(
      colors,
      [
        { serviceId: "s1", serviceName: "Visa" },
        { serviceId: "s1", serviceName: "Visa" },
        { serviceId: null, serviceName: "Other" },
      ],
      [
        { serviceId: "s2", serviceName: "Car registration", color: null },
        { serviceId: null, serviceName: null, color: "pink" },
        { serviceId: null, serviceName: null, color: null },
      ]
    );
    expect(entries.map((entry) => entry.name)).toEqual(["Appointment (pink)", "Car registration", "Visa", "Other / no service"]);
  });

  it("formats compact Bangkok time ranges", () => {
    expect(compactTimeRange(9 * 60, 10 * 60)).toBe("9–10 AM");
    expect(compactTimeRange(9 * 60 + 30, 10 * 60 + 30)).toBe("9:30–10:30 AM");
    expect(compactTimeRange(11 * 60, 14 * 60)).toBe("11 AM–2 PM");
    expect(compactTimeRange(12 * 60, 13 * 60)).toBe("12–1 PM");
  });
});

describe("calendar overlap layout", () => {
  it("keeps cards that overlap nothing at full width", () => {
    const { placed, overflows } = layoutBlocks([block("a", 540, 600), block("b", 600, 660)], 140);
    expect(overflows).toEqual([]);
    expect(placed.map((item) => [item.lane, item.lanes, item.stub])).toEqual([
      [0, 1, false],
      [0, 1, false],
    ]);
  });

  it("puts overlapping cards side by side while each keeps the minimum width", () => {
    const { placed, overflows } = layoutBlocks([block("a", 540, 600), block("b", 550, 610)], MIN_CARD_PX * 2);
    expect(overflows).toEqual([]);
    expect(placed.map((item) => [item.id, item.lane, item.lanes])).toEqual([
      ["a", 0, 2],
      ["b", 1, 2],
    ]);
  });

  it("moves cards that would be too narrow behind a +N stub", () => {
    const width = MIN_CARD_PX + OVERFLOW_STUB_PX + 10;
    const { placed, overflows } = layoutBlocks(
      [block("a", 540, 800), block("b", 780, 840), block("c", 790, 850), block("d", 900, 960)],
      width
    );
    expect(placed.filter((item) => item.stub).map((item) => item.id)).toEqual(["a"]);
    expect(overflows).toHaveLength(1);
    expect(overflows[0].items.map((item) => item.id)).toEqual(["b", "c"]);
    // "d" is its own cluster, so it is unaffected by the crowd before it.
    expect(placed.find((item) => item.id === "d")).toMatchObject({ lane: 0, lanes: 1, stub: false });
  });

  it("draws jobs as one hour from their Bangkok start time", () => {
    const job = { caseId: "j1", start: "2026-12-09T02:00:00.000Z", allDay: false } as CalendarJobRecord;
    const [placed] = columnBlocks([job], [], "2026-12-09");
    expect(placed).toMatchObject({ start: 9 * 60, end: 10 * 60 });
  });
});
