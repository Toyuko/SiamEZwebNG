import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import th from "../../messages/th.json";
import { serviceSlugs } from "@/config/services";
import { serviceSeoBySlug } from "@/lib/seo/service-seo";
import { organizationJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata, clampDescription, indexRobots, noindexRobots } from "@/lib/seo/metadata";

/** Code points, so Thai combining marks count the way the length guideline was set. */
const len = (s: string) => [...s].length;

/** Rendered titles get " | SiamEZ" from the root template (9 chars). */
const TITLE_SUFFIX = 9;

type Messages = Record<string, Record<string, unknown>>;

/** Public-page meta copy kept at 150–160 chars (audit 2026-12-10, S1). */
const DESCRIPTION_KEYS = [
  "home.metaDescription",
  "services.metaDescription",
  "about.metaDescription",
  "contact.metaDescription",
  "gallery.metaDescription",
  "testimonials.metaDescription",
  "driverLicensePage.metaDescription",
  "eventPlanningVenuePage.metaDescription",
  "freelancersPublic.metaDescription",
  "vehicleIntake.metaDescription",
  "vehicleIntake.sellMetaDescription",
  "vehicleIntake.buyMetaDescription",
] as const;

const TITLE_KEYS = [
  "home.metaTitle",
  "services.metaTitle",
  "about.metaTitle",
  "contact.metaTitle",
  "gallery.metaTitle",
  "testimonials.metaTitle",
  "vehicleIntake.metaTitle",
  "vehicleIntake.sellMetaTitle",
  "vehicleIntake.buyMetaTitle",
] as const;

function message(messages: Messages, path: string): string {
  const [ns, key] = path.split(".");
  const value = messages[ns]?.[key];
  if (typeof value !== "string") throw new Error(`missing message ${path}`);
  return value;
}

describe("meta description and title lengths", () => {
  for (const [locale, messages] of [
    ["en", en],
    ["th", th],
  ] as const) {
    it.each(DESCRIPTION_KEYS)(`${locale} %s is 150–160 chars`, (key) => {
      const n = len(message(messages as Messages, key));
      expect(n).toBeGreaterThanOrEqual(150);
      expect(n).toBeLessThanOrEqual(160);
    });

    it.each(TITLE_KEYS)(`${locale} %s fits 60 chars with the suffix`, (key) => {
      expect(len(message(messages as Messages, key)) + TITLE_SUFFIX).toBeLessThanOrEqual(60);
    });
  }

  it.each(serviceSlugs)("service %s descriptions are 150–160 chars in both locales", (slug) => {
    const { description, title } = serviceSeoBySlug[slug];
    for (const text of [description.en, description.th]) {
      expect(len(text)).toBeGreaterThanOrEqual(150);
      expect(len(text)).toBeLessThanOrEqual(160);
    }
    for (const text of [title.en, title.th]) {
      expect(len(text) + TITLE_SUFFIX).toBeLessThanOrEqual(60);
    }
  });

  it("does not repeat the brand in titles that already get the suffix", () => {
    for (const messages of [en, th] as Messages[]) {
      for (const key of TITLE_KEYS) {
        expect(message(messages, key)).not.toMatch(/-\s*SiamEZ$/);
      }
    }
  });
});

describe("clampDescription", () => {
  it("leaves short text alone and normalises whitespace", () => {
    expect(clampDescription("  Short   text. ")).toBe("Short text.");
  });

  it("cuts long text at a word boundary within the limit", () => {
    const long = "Certified translation for visas and marriage ".repeat(8);
    const out = clampDescription(long);
    expect(len(out)).toBeLessThanOrEqual(160);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
    expect(long.startsWith(out.slice(0, -1))).toBe(true);
  });
});

describe("Organization JSON-LD", () => {
  it("has a logo and the site's social profiles as sameAs", () => {
    const org = organizationJsonLd();
    expect(String(org.logo)).toMatch(/\/images\/logo\.png$/);
    expect(org.sameAs).toEqual(expect.arrayContaining([expect.stringContaining("facebook.com")]));
  });
});

describe("robots metadata", () => {
  it("emits a single robots directive set (no duplicate googlebot tag)", () => {
    expect(indexRobots).not.toHaveProperty("googleBot");
    expect(noindexRobots).not.toHaveProperty("googleBot");
    expect(indexRobots).toMatchObject({ index: true, follow: true, "max-image-preview": "large" });
    expect(noindexRobots).toMatchObject({ index: false, follow: false });
  });

  it("does not emit meta keywords", () => {
    const meta = buildPageMetadata({ locale: "en", path: "/about", title: "About", description: "x" });
    expect(meta).not.toHaveProperty("keywords");
  });
});
