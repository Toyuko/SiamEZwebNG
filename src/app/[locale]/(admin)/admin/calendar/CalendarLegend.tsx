import { CARD_TEXT, OTHER_SWATCH, UNASSIGNED_ACCENT, type LegendEntry } from "./serviceColors";

/**
 * Explains every colour and border style the grid draws:
 * colour = service, border = kind of card, corner badge = status.
 */
export function CalendarLegend({ entries, compact = false }: { entries: LegendEntry[]; compact?: boolean }) {
  const swatch = OTHER_SWATCH;
  const borderSample = (style: "solid" | "dashed" | "dotted") => (
    <span
      className="inline-block h-3.5 w-5 rounded-sm border-2"
      style={{ borderStyle: style, borderColor: swatch.accent, backgroundColor: swatch.tint }}
      aria-hidden
    />
  );
  const badge = (glyph: string, background = "rgba(17,24,39,0.12)", color = CARD_TEXT) => (
    <span
      className="inline-flex h-4 min-w-4 items-center justify-center rounded px-0.5 text-[10px] font-bold"
      style={{ backgroundColor: background, color }}
      aria-hidden
    >
      {glyph}
    </span>
  );
  const item = "inline-flex items-center gap-1.5";
  return (
    <div className={compact ? "space-y-2 text-sm" : "flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-700"}>
      <ul className={compact ? "grid grid-cols-1 gap-1" : "contents"} aria-label="Service colours">
        {entries.map((entry) => (
          <li key={entry.key} className={item}>
            <span className="h-3 w-3 rounded-sm border-l-[3px]" style={{ borderColor: entry.swatch.accent, backgroundColor: entry.swatch.tint }} aria-hidden />
            {entry.name}
          </li>
        ))}
      </ul>
      {!compact && entries.length > 0 && <span className="h-4 w-px bg-gray-300" aria-hidden />}
      <ul className={compact ? "grid grid-cols-2 gap-1" : "contents"} aria-label="Border and badge styles">
        <li className={item}>{borderSample("solid")}Job</li>
        <li className={item}>{borderSample("dashed")}Manual appointment</li>
        <li className={item}>{borderSample("dotted")}Time TBD</li>
        <li className={item}>{badge("✓")}Done</li>
        <li className={item}>{badge("•")}In progress</li>
        <li className={item}>{badge("!")}Docs needed</li>
        <li className={item}>{badge("?", UNASSIGNED_ACCENT, "#ffffff")}Unassigned</li>
        <li className={item}>
          <span className="inline-block h-0.5 w-5 bg-red-600" aria-hidden />
          Now
        </li>
      </ul>
    </div>
  );
}
