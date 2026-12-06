/**
 * Thai public / bank holidays used to block DLT appointment dates.
 * 2026–2027 lists follow Bank of Thailand notifications (with civic holidays).
 * Later years use fixed civic dates plus weekend substitution.
 */

const HOLIDAYS_2026 = [
  "2026-01-01", // New Year's Day
  "2026-01-02", // Additional special holiday
  "2026-03-03", // Makha Bucha Day
  "2026-04-06", // Chakri Memorial Day
  "2026-04-13", // Songkran
  "2026-04-14", // Songkran
  "2026-04-15", // Songkran
  "2026-05-01", // National Labour Day
  "2026-05-04", // Coronation Day
  "2026-06-01", // Substitution for Visakha Bucha Day
  "2026-06-03", // Queen Suthida's Birthday
  "2026-07-28", // King's Birthday
  "2026-07-29", // Asarnha Bucha Day
  "2026-08-12", // Queen Mother's Birthday / Mother's Day
  "2026-10-13", // King Bhumibol Memorial Day
  "2026-10-23", // King Chulalongkorn Memorial Day
  "2026-12-05", // Father's Day / National Day (observed)
  "2026-12-07", // Substitution for Father's Day
  "2026-12-10", // Constitution Day
  "2026-12-31", // New Year's Eve
] as const;

const HOLIDAYS_2027 = [
  "2027-01-01", // New Year's Day
  "2027-02-22", // Substitution for Makha Bucha Day
  "2027-04-06", // Chakri Memorial Day
  "2027-04-13", // Songkran
  "2027-04-14", // Songkran
  "2027-04-15", // Songkran
  "2027-05-03", // Substitution for National Labour Day
  "2027-05-04", // Coronation Day
  "2027-05-20", // Visakha Bucha Day
  "2027-06-03", // Queen Suthida's Birthday
  "2027-07-19", // Substitution for Asarnha Bucha / Khao Phansa
  "2027-07-28", // King's Birthday
  "2027-08-12", // Queen Mother's Birthday / Mother's Day
  "2027-10-13", // King Bhumibol Memorial Day
  "2027-10-25", // Substitution for King Chulalongkorn Memorial Day
  "2027-12-05", // Father's Day / National Day (observed)
  "2027-12-06", // Substitution for Father's Day
  "2027-12-10", // Constitution Day
  "2027-12-31", // New Year's Eve
] as const;

const KNOWN_HOLIDAYS = new Set<string>([...HOLIDAYS_2026, ...HOLIDAYS_2027]);

/** Fixed civic holidays (month/day). Buddhist holidays are year-specific only. */
const FIXED_CIVIC: ReadonlyArray<readonly [number, number]> = [
  [1, 1],
  [4, 6],
  [4, 13],
  [4, 14],
  [4, 15],
  [5, 1],
  [5, 4],
  [6, 3],
  [7, 28],
  [8, 12],
  [10, 13],
  [10, 23],
  [12, 5],
  [12, 10],
  [12, 31],
];

function ymd(y: number, month: number, day: number): string {
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function nextWeekdayYmd(y: number, month: number, day: number): string {
  const d = new Date(y, month - 1, day);
  while (d.getDay() === 0 || d.getDay() === 6) {
    d.setDate(d.getDate() + 1);
  }
  return ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function civicHolidaysForYear(year: number): Set<string> {
  const out = new Set<string>();
  for (const [month, day] of FIXED_CIVIC) {
    out.add(ymd(year, month, day));
    out.add(nextWeekdayYmd(year, month, day));
  }
  return out;
}

/** True when `YYYY-MM-DD` is a Thai public holiday (or substitute weekday). */
export function isThaiPublicHolidayYmd(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  if (KNOWN_HOLIDAYS.has(dateStr)) return true;
  const year = Number(dateStr.slice(0, 4));
  if (year === 2026 || year === 2027) return false;
  return civicHolidaysForYear(year).has(dateStr);
}
