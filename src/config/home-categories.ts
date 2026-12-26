/**
 * Homepage service category tiles — maps to real catalog slugs only.
 * Colors match the premium SiamEZ mobile/desktop concept.
 *
 * NOTE: Use hex `color` (applied via inline style), not dynamic Tailwind
 * `bg-[#…]` class strings — those can be purged and leave white/blank tiles.
 */

export type HomeCategoryTile = {
  id: string;
  /** i18n key under home.categories.* */
  labelKey: string;
  /** Lucide icon name */
  icon: string;
  /**
   * Tile background behind white 13–14px labels. Must keep ≥ 4.5:1 contrast with white
   * (WCAG 1.4.3) — the 700-shade of each hue; the 500-shades failed (2.2–4.5:1).
   */
  color: string;
  /** Link target: service detail, book flow, or directory */
  href: string;
  /** Optional service slug for analytics */
  slug?: string;
};

export const homeCategoryTiles: HomeCategoryTile[] = [
  {
    id: "driver-license",
    labelKey: "driverLicense",
    icon: "Car",
    color: "#C2410C",
    href: "/services/driver-license",
    slug: "driver-license",
  },
  {
    id: "vehicle-registration",
    labelKey: "vehicleServices",
    icon: "ClipboardList",
    color: "#BE185D",
    href: "/services/vehicle-registration",
    slug: "vehicle-registration",
  },
  {
    id: "marriage-registration",
    labelKey: "marriage",
    icon: "Heart",
    color: "#B91C1C",
    href: "/services/marriage-registration",
    slug: "marriage-registration",
  },
  {
    id: "translation-services",
    labelKey: "translation",
    icon: "Languages",
    color: "#7C3AED",
    href: "/services/translation-services",
    slug: "translation-services",
  },
  {
    id: "police-clearance",
    labelKey: "policeClearance",
    icon: "Shield",
    color: "#15803D",
    href: "/services/police-clearance",
    slug: "police-clearance",
  },
  {
    id: "visa-services",
    labelKey: "visa",
    icon: "Plane",
    color: "#0754E8",
    href: "/services/visa-services",
    slug: "visa-services",
  },
  {
    id: "real-estate-services",
    labelKey: "realEstate",
    icon: "Building2",
    color: "#0E7490",
    href: "/services/real-estate-services",
    slug: "real-estate-services",
  },
  {
    id: "construction-handyman",
    labelKey: "construction",
    icon: "Wrench",
    color: "#B45309",
    href: "/services/construction-handyman",
    slug: "construction-handyman",
  },
  {
    id: "car-motorbike-finder",
    labelKey: "vehicleFinder",
    icon: "Search",
    color: "#4F46E5",
    href: "/services/car-motorbike-finder-selling-service",
    slug: "car-motorbike-finder-selling-service",
  },
  {
    id: "teacher-support",
    labelKey: "teacherSupport",
    icon: "GraduationCap",
    color: "#0F766E",
    href: "/services/teacher-support",
    slug: "teacher-support",
  },
  {
    id: "more",
    labelKey: "more",
    icon: "LayoutGrid",
    color: "#1D4ED8",
    href: "/services",
  },
];
