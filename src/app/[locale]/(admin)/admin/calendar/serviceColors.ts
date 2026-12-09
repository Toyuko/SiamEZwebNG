/**
 * Colours for calendar cards.
 *
 * Cards are coloured by SERVICE (not province): each service gets a solid accent
 * (left border, legend swatch, staff badge) and a light tint (card background).
 * Card text is always CARD_TEXT / CARD_SUBTEXT on the tint, which keeps every
 * card above WCAG AA (4.5:1) — `tests/unit/calendar-service-colors.test.ts`
 * checks every pair.
 *
 * Colours come from the full service list sorted by name, so a service keeps
 * its colour from week to week. With more services than palette entries,
 * colours repeat; the legend names every service shown, so a repeat is still
 * labelled.
 */

export type Swatch = { accent: string; tint: string };

export const CARD_TEXT = "#111827";
export const CARD_SUBTEXT = "#374151";

/** Tailwind 700 accents on 100 tints. */
export const SERVICE_PALETTE: readonly Swatch[] = [
  { accent: "#1d4ed8", tint: "#dbeafe" }, // blue
  { accent: "#047857", tint: "#d1fae5" }, // emerald
  { accent: "#6d28d9", tint: "#ede9fe" }, // violet
  { accent: "#b45309", tint: "#fef3c7" }, // amber
  { accent: "#be123c", tint: "#ffe4e6" }, // rose
  { accent: "#0e7490", tint: "#cffafe" }, // cyan
  { accent: "#a21caf", tint: "#fae8ff" }, // fuchsia
  { accent: "#0f766e", tint: "#ccfbf1" }, // teal
  { accent: "#c2410c", tint: "#ffedd5" }, // orange
  { accent: "#4338ca", tint: "#e0e7ff" }, // indigo
  { accent: "#3f6212", tint: "#ecfccb" }, // lime
  { accent: "#be185d", tint: "#fce7f3" }, // pink
];

/** Used when a card has no service and no colour of its own. */
export const OTHER_SWATCH: Swatch = { accent: "#475569", tint: "#f1f5f9" };

/** Accent for the "?" badge on unassigned cards. */
export const UNASSIGNED_ACCENT = "#b45309";

/** Colours a manual appointment can pick in its dialog (MANUAL_EVENT_COLORS). */
export const CUSTOM_SWATCHES: Record<string, Swatch> = {
  blue: { accent: "#1d4ed8", tint: "#dbeafe" },
  red: { accent: "#b91c1c", tint: "#fee2e2" },
  emerald: { accent: "#047857", tint: "#d1fae5" },
  amber: { accent: "#b45309", tint: "#fef3c7" },
  purple: { accent: "#7e22ce", tint: "#f3e8ff" },
  cyan: { accent: "#0e7490", tint: "#cffafe" },
  pink: { accent: "#be185d", tint: "#fce7f3" },
  orange: { accent: "#c2410c", tint: "#ffedd5" },
};

export type ServiceColorMap = ReadonlyMap<string, Swatch>;

/** Stable service → swatch map, in service-name order. */
export function buildServiceColors(services: ReadonlyArray<{ id: string; name: string }>): ServiceColorMap {
  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const map = new Map<string, Swatch>();
  sorted.forEach((service, index) => map.set(service.id, SERVICE_PALETTE[index % SERVICE_PALETTE.length]));
  return map;
}

export function jobSwatch(colors: ServiceColorMap, serviceId: string | null): Swatch {
  return (serviceId && colors.get(serviceId)) || OTHER_SWATCH;
}

/** A service colour wins; otherwise the colour picked in the dialog; otherwise grey. */
export function eventSwatch(colors: ServiceColorMap, event: { serviceId: string | null; color: string | null }): Swatch {
  if (event.serviceId) {
    const swatch = colors.get(event.serviceId);
    if (swatch) return swatch;
  }
  return (event.color && CUSTOM_SWATCHES[event.color]) || OTHER_SWATCH;
}

/**
 * Staff dot colours (sidebar dots and the initial badge on cards). All take
 * white text at WCAG AA. Assigned in name order so a person keeps their colour.
 */
export const STAFF_PALETTE: readonly string[] = [
  "#1e40af", // blue-800
  "#047857", // emerald-700
  "#7e22ce", // purple-700
  "#be123c", // rose-700
  "#0e7490", // cyan-700
  "#4d7c0f", // lime-700
  "#9d174d", // pink-800
  "#c2410c", // orange-700
  "#4338ca", // indigo-700
  "#115e59", // teal-800
];

export function buildStaffColors(people: ReadonlyArray<{ id: string; name: string | null; email: string }>): ReadonlyMap<string, string> {
  const sorted = [...people].sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email) || a.id.localeCompare(b.id));
  const map = new Map<string, string>();
  sorted.forEach((person, index) => map.set(person.id, STAFF_PALETTE[index % STAFF_PALETTE.length]));
  return map;
}

export type LegendEntry = { key: string; name: string; swatch: Swatch };

const OTHER_KEY = "__other";

/** One legend entry per colour drawn for these jobs and appointments, sorted by name. */
export function legendEntries(
  colors: ServiceColorMap,
  jobs: ReadonlyArray<{ serviceId: string | null; serviceName: string }>,
  events: ReadonlyArray<{ serviceId: string | null; serviceName: string | null; color: string | null }>
): LegendEntry[] {
  const seen = new Map<string, LegendEntry>();
  const other = () => {
    if (!seen.has(OTHER_KEY)) seen.set(OTHER_KEY, { key: OTHER_KEY, name: "Other / no service", swatch: OTHER_SWATCH });
  };
  for (const job of jobs) {
    const swatch = job.serviceId ? colors.get(job.serviceId) : undefined;
    if (job.serviceId && swatch) {
      if (!seen.has(job.serviceId)) seen.set(job.serviceId, { key: job.serviceId, name: job.serviceName, swatch });
    } else other();
  }
  for (const event of events) {
    const swatch = event.serviceId ? colors.get(event.serviceId) : undefined;
    if (event.serviceId && swatch) {
      if (!seen.has(event.serviceId)) seen.set(event.serviceId, { key: event.serviceId, name: event.serviceName ?? "Service", swatch });
    } else if (event.color && CUSTOM_SWATCHES[event.color]) {
      const key = `custom:${event.color}`;
      if (!seen.has(key)) seen.set(key, { key, name: `Appointment (${event.color})`, swatch: CUSTOM_SWATCHES[event.color] });
    } else other();
  }
  return [...seen.values()].sort((a, b) => (a.key === OTHER_KEY ? 1 : b.key === OTHER_KEY ? -1 : a.name.localeCompare(b.name)));
}

function channel(value: number) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const raw = hex.replace("#", "");
  const r = parseInt(raw.slice(0, 2), 16);
  const g = parseInt(raw.slice(2, 4), 16);
  const b = parseInt(raw.slice(4, 6), 16);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2 contrast ratio between two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** "9–10 AM", "9:30–10:30 AM", "11 AM–12 PM". Inputs are Bangkok minutes after midnight. */
export function compactTimeRange(startMinutes: number, endMinutes: number): string {
  const part = (minutes: number) => {
    const wrapped = ((minutes % 1440) + 1440) % 1440;
    const hour = Math.floor(wrapped / 60);
    const minute = wrapped % 60;
    const h12 = hour % 12 || 12;
    return { text: minute ? `${h12}:${String(minute).padStart(2, "0")}` : `${h12}`, meridiem: hour < 12 ? "AM" : "PM" };
  };
  const start = part(startMinutes);
  const end = part(endMinutes);
  if (start.meridiem === end.meridiem) return `${start.text}–${end.text} ${end.meridiem}`;
  return `${start.text} ${start.meridiem}–${end.text} ${end.meridiem}`;
}
