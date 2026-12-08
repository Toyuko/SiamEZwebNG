import { DRIVER_LICENSE_PRICES } from "@/config/driver-license-price-guide";
import {
  BANGKOK_PROVINCE_CODE,
  resolveProvinceCode,
  THAI_PROVINCES,
} from "@/lib/directory/provinces";
import { isThaiPublicHolidayYmd } from "@/config/thai-public-holidays";

export type LicenseServiceCategory = "conversion" | "renewal" | "apply_new" | "idp";
export type LicenseVehicleType = "bike" | "car" | "both";
export type ResidentialCertificatePlan = "self" | "need_help";
export type DriverLicenseServiceLocation = "bangkok" | "outside_bangkok";

/** Share of total due at booking; remaining 25% is due after you get your license. */
export const DRIVER_LICENSE_DEPOSIT_PERCENT = 75;

/** Bangkok is the default / standard rate when location is missing. */
export function resolveServiceLocation(value: unknown): DriverLicenseServiceLocation {
  return value === "outside_bangkok" ? "outside_bangkok" : "bangkok";
}

/** Derive Bangkok vs outside pricing from a province name or geocode. */
export function serviceLocationFromProvince(province: unknown): DriverLicenseServiceLocation {
  if (typeof province !== "string" || !province.trim()) return "bangkok";
  const code = resolveProvinceCode(province);
  if (!code) return "outside_bangkok";
  return code === BANGKOK_PROVINCE_CODE ? "bangkok" : "outside_bangkok";
}

export function driverLicenseProvinceOptions(): { value: string; label: string }[] {
  return [...THAI_PROVINCES]
    .sort((a, b) => a.nameEn.localeCompare(b.nameEn))
    .map((province) => ({ value: province.nameEn, label: province.nameEn }));
}

export function computeDepositThb(totalThb: number): number {
  return Math.round((Math.max(0, totalThb) * DRIVER_LICENSE_DEPOSIT_PERCENT) / 100);
}

export function isYesAnswer(value: unknown): boolean {
  return value === true || value === "yes" || value === "true";
}

export function isNoAnswer(value: unknown): boolean {
  return value === false || value === "no" || value === "false";
}

/** DLT needs a separate residential certificate paper per license type. */
export function residentialCertificateQty(
  vehicle: LicenseVehicleType | null | undefined
): number {
  return vehicle === "both" ? 2 : 1;
}

export function computeResidentialCertificateThb(
  vehicle: LicenseVehicleType | null | undefined
): number {
  return DRIVER_LICENSE_PRICES.addons.residentialCertificate * residentialCertificateQty(vehicle);
}

/**
 * Fill category / residential add-on from the quote questions so pricing rules
 * and nested booking payloads stay consistent.
 */
export function normalizeDriverLicenseRequirements(
  requirements: Record<string, unknown>
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...requirements };
  if (typeof next.province === "string" && next.province.trim()) {
    next.serviceLocation = serviceLocationFromProvince(next.province);
  } else {
    next.serviceLocation = resolveServiceLocation(next.serviceLocation);
  }

  const category = next.category;
  if (category !== "renewal" && category !== "idp" && category !== "lost_replacement") {
    if (isYesAnswer(next.hasForeignLicense)) next.category = "conversion";
    else if (isNoAnswer(next.hasForeignLicense)) next.category = "apply_new";
  }

  const effectiveCategory = next.category;
  const vehicle =
    effectiveCategory === "idp"
      ? null
      : ((next.vehicleType as LicenseVehicleType | undefined) ?? null);

  if (next.residentialCertificate === "need_help") {
    next.addonAddressCertificate = true;
    next.residentialCertificateQty = residentialCertificateQty(vehicle);
  } else if (next.residentialCertificate === "self") {
    next.addonAddressCertificate = false;
    next.residentialCertificateQty = 0;
  } else if (next.addonAddressCertificate) {
    next.residentialCertificateQty = residentialCertificateQty(vehicle);
  }

  // Translation letter is only offered for foreign-license conversion.
  if (effectiveCategory !== "conversion") {
    next.addonTranslationLetter = false;
  }

  return next;
}

export function computeBasePriceThb(
  category: LicenseServiceCategory,
  vehicle: LicenseVehicleType | null,
  location: DriverLicenseServiceLocation | unknown = "bangkok"
): number {
  const loc = resolveServiceLocation(location);
  const outside = loc === "outside_bangkok";
  if (category === "idp") {
    return outside ? DRIVER_LICENSE_PRICES.outsideBangkok.idp : DRIVER_LICENSE_PRICES.idp;
  }
  if (!vehicle) return 0;
  switch (category) {
    case "conversion":
      return outside
        ? DRIVER_LICENSE_PRICES.outsideBangkok.conversion[vehicle]
        : DRIVER_LICENSE_PRICES.conversion[vehicle];
    case "apply_new":
      return DRIVER_LICENSE_PRICES.newLicense[vehicle];
    case "renewal":
      return outside
        ? DRIVER_LICENSE_PRICES.outsideBangkok.renewal[vehicle]
        : DRIVER_LICENSE_PRICES.renewal[vehicle];
    default:
      return 0;
  }
}

export type LicenseAddons = {
  translationLetter: boolean;
  addressCertificate: boolean;
};

export function computeAddonsTotalThb(
  addons: LicenseAddons,
  vehicle?: LicenseVehicleType | null
): number {
  let t = 0;
  if (addons.translationLetter) t += DRIVER_LICENSE_PRICES.addons.translationLetter;
  if (addons.addressCertificate) t += computeResidentialCertificateThb(vehicle);
  return t;
}

function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 0 || day === 6;
}

function toYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isClosedBusinessDay(d: Date): boolean {
  return isWeekend(d) || isThaiPublicHolidayYmd(toYmd(d));
}

/** First selectable business day on or after (today + 3 calendar days), local time. */
export function getMinimumAppointmentDateString(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3);
  while (isClosedBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  return toYmd(d);
}

export function parseLocalDate(dateStr: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const da = Number(m[3]);
  const d = new Date(y, mo, da);
  if (d.getFullYear() !== y || d.getMonth() !== mo || d.getDate() !== da) return null;
  return d;
}

/** True when `YYYY-MM-DD` falls on Saturday or Sunday (local). */
export function isWeekendYmd(dateStr: string): boolean {
  const d = parseLocalDate(dateStr);
  return d ? isWeekend(d) : false;
}

/** True when `YYYY-MM-DD` is a weekend or Thai public holiday. */
export function isClosedAppointmentYmd(dateStr: string): boolean {
  const d = parseLocalDate(dateStr);
  if (!d) return false;
  return isClosedBusinessDay(d);
}

/**
 * Advance a local `YYYY-MM-DD` to the next weekday if it falls on a weekend.
 * Returns null for invalid input.
 */
export function toNearestWeekdayYmd(dateStr: string): string | null {
  return toNearestBusinessDayYmd(dateStr);
}

/**
 * Advance a local `YYYY-MM-DD` to the next open business day (skips weekends
 * and Thai public holidays). Returns null for invalid input.
 */
export function toNearestBusinessDayYmd(dateStr: string): string | null {
  const d = parseLocalDate(dateStr);
  if (!d) return null;
  while (isClosedBusinessDay(d)) {
    d.setDate(d.getDate() + 1);
  }
  return toYmd(d);
}

export type DriverLicenseAppointmentDateError =
  | "ok"
  | "required"
  | "weekend"
  | "holiday"
  | "too_soon";

export function isValidDriverLicenseAppointmentDate(
  dateStr: string,
  minYmd: string
): DriverLicenseAppointmentDateError {
  if (!dateStr.trim()) return "required";
  const picked = parseLocalDate(dateStr);
  if (!picked) return "weekend";
  if (isWeekend(picked)) return "weekend";
  if (isThaiPublicHolidayYmd(dateStr)) return "holiday";
  const min = parseLocalDate(minYmd);
  if (!min) return "too_soon";
  if (picked < min) return "too_soon";
  return "ok";
}
