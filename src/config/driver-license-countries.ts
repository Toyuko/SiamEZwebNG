export type DriverLicenseCountry = {
  value: string;
  label: string;
  /** Licenses from these countries are typically issued in English. */
  englishSpeaking: boolean;
};

/**
 * Countries commonly seen for Thai DLT foreign-license conversion.
 * Non-English-speaking countries auto-select the translation letter add-on.
 */
export const DRIVER_LICENSE_COUNTRIES: DriverLicenseCountry[] = [
  { value: "AU", label: "Australia", englishSpeaking: true },
  { value: "AT", label: "Austria", englishSpeaking: false },
  { value: "BE", label: "Belgium", englishSpeaking: false },
  { value: "BR", label: "Brazil", englishSpeaking: false },
  { value: "CA", label: "Canada", englishSpeaking: true },
  { value: "CN", label: "China", englishSpeaking: false },
  { value: "DK", label: "Denmark", englishSpeaking: false },
  { value: "FI", label: "Finland", englishSpeaking: false },
  { value: "FR", label: "France", englishSpeaking: false },
  { value: "DE", label: "Germany", englishSpeaking: false },
  { value: "HK", label: "Hong Kong", englishSpeaking: false },
  { value: "IN", label: "India", englishSpeaking: true },
  { value: "ID", label: "Indonesia", englishSpeaking: false },
  { value: "IE", label: "Ireland", englishSpeaking: true },
  { value: "IL", label: "Israel", englishSpeaking: false },
  { value: "IT", label: "Italy", englishSpeaking: false },
  { value: "JP", label: "Japan", englishSpeaking: false },
  { value: "KR", label: "South Korea", englishSpeaking: false },
  { value: "MY", label: "Malaysia", englishSpeaking: false },
  { value: "NL", label: "Netherlands", englishSpeaking: false },
  { value: "NZ", label: "New Zealand", englishSpeaking: true },
  { value: "NO", label: "Norway", englishSpeaking: false },
  { value: "PH", label: "Philippines", englishSpeaking: true },
  { value: "PL", label: "Poland", englishSpeaking: false },
  { value: "PT", label: "Portugal", englishSpeaking: false },
  { value: "RU", label: "Russia", englishSpeaking: false },
  { value: "SA", label: "Saudi Arabia", englishSpeaking: false },
  { value: "SG", label: "Singapore", englishSpeaking: true },
  { value: "ZA", label: "South Africa", englishSpeaking: true },
  { value: "ES", label: "Spain", englishSpeaking: false },
  { value: "SE", label: "Sweden", englishSpeaking: false },
  { value: "CH", label: "Switzerland", englishSpeaking: false },
  { value: "TW", label: "Taiwan", englishSpeaking: false },
  { value: "AE", label: "United Arab Emirates", englishSpeaking: false },
  { value: "GB", label: "United Kingdom", englishSpeaking: true },
  { value: "US", label: "United States", englishSpeaking: true },
  { value: "VN", label: "Vietnam", englishSpeaking: false },
  { value: "OTHER", label: "Other / not listed", englishSpeaking: false },
];

const BY_VALUE = new Map(DRIVER_LICENSE_COUNTRIES.map((c) => [c.value, c]));

export function isEnglishSpeakingLicenseCountry(countryCode: unknown): boolean {
  if (typeof countryCode !== "string" || !countryCode) return false;
  return BY_VALUE.get(countryCode)?.englishSpeaking === true;
}

export function driverLicenseCountryOptions(): { value: string; label: string }[] {
  return DRIVER_LICENSE_COUNTRIES.map(({ value, label }) => ({ value, label }));
}
