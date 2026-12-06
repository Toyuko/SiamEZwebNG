import { describe, expect, it } from "vitest";
import { serviceSlugs } from "@/config/services";
import { PRIVATE_PATHS } from "@/app/robots";
import { canonicalUrl, languageAlternates, normalizePath } from "@/lib/seo/urls";
import { getServiceSeo, serviceSeoBySlug } from "@/lib/seo/service-seo";
import { faqPageJsonLd, localBusinessJsonLd, organizationJsonLd } from "@/lib/seo/jsonld";
import { buildPageMetadata } from "@/lib/seo/metadata";

describe("SEO URL helpers", () => {
  it("builds locale canonical URLs without trailing slashes", () => {
    expect(normalizePath("/services/")).toBe("/services");
    expect(canonicalUrl("en", "/services/driver-license")).toMatch(
      /\/en\/services\/driver-license$/
    );
    expect(canonicalUrl("th", "")).toMatch(/\/th$/);
  });

  it("includes hreflang for en, th, and x-default", () => {
    const languages = languageAlternates("/services");
    expect(languages.en).toMatch(/\/en\/services$/);
    expect(languages.th).toMatch(/\/th\/services$/);
    expect(languages["x-default"]).toMatch(/\/en\/services$/);
  });
});

describe("service SEO catalog", () => {
  it("covers every public service slug with unique English titles", () => {
    const titles = serviceSlugs.map((slug) => serviceSeoBySlug[slug].title.en);
    expect(titles).toHaveLength(serviceSlugs.length);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("covers every public service slug with unique English descriptions", () => {
    const descriptions = serviceSlugs.map((slug) => serviceSeoBySlug[slug].description.en);
    expect(new Set(descriptions).size).toBe(descriptions.length);
  });

  it("returns localized FAQs and related services", () => {
    const seo = getServiceSeo("driver-license", "en");
    expect(seo?.relatedSlugs).toContain("vehicle-registration");
    expect(seo?.faqs.length).toBeGreaterThan(0);
    expect(seo?.title).toContain("Driver's License");
  });
});

describe("structured data", () => {
  it("does not invent ratings or reviews on Organization/LocalBusiness", () => {
    const org = JSON.stringify(organizationJsonLd());
    const local = JSON.stringify(localBusinessJsonLd());
    expect(org).not.toContain("aggregateRating");
    expect(org).not.toContain("review");
    expect(local).not.toContain("aggregateRating");
  });

  it("includes Bangkok office geo coordinates on LocalBusiness", () => {
    const local = localBusinessJsonLd();
    expect(local.geo).toMatchObject({
      "@type": "GeoCoordinates",
      latitude: 13.6823856,
      longitude: 100.6096155,
    });
    expect(String(local.hasMap)).toContain("query_place_id=ChIJoQi-v8JJA68RqRtvTftrbw8");
  });

  it("builds FAQPage JSON-LD only when FAQs exist", () => {
    expect(faqPageJsonLd([])).toBeNull();
    const json = faqPageJsonLd([{ question: "Q?", answer: "A." }]);
    expect(json?.["@type"]).toBe("FAQPage");
  });
});

describe("robots private paths", () => {
  it("disallows tokenised and utility routes", () => {
    const joined = PRIVATE_PATHS.join("\n");
    expect(joined).toContain("/licence-upload");
    expect(joined).toContain("/driving-licence/track");
    expect(joined).toContain("/directory/favorites");
    expect(joined).toContain("/directory/suggest");
    expect(joined).toContain("/jobs/");
    expect(joined).toContain("/calendar");
  });
});

describe("buildPageMetadata", () => {
  it("sets noindex and omits hreflang when requested", () => {
    const meta = buildPageMetadata({
      locale: "en",
      path: "/calendar",
      title: "Availability calendar",
      description: "Private availability view",
      noindex: true,
    });
    expect(meta.robots).toMatchObject({ index: false, follow: false });
    expect(meta.alternates?.languages).toBeUndefined();
    expect(String(meta.alternates?.canonical)).toMatch(/\/en\/calendar$/);
  });

  it("includes canonical and hreflang for indexable pages", () => {
    const meta = buildPageMetadata({
      locale: "th",
      path: "/services/driver-license",
      title: "ใบขับขี่",
      description: "บริการใบขับขี่",
    });
    expect(meta.robots).toMatchObject({ index: true });
    expect(meta.alternates?.languages?.en).toMatch(/\/en\/services\/driver-license$/);
    expect(meta.alternates?.languages?.th).toMatch(/\/th\/services\/driver-license$/);
    expect(meta.alternates?.languages?.["x-default"]).toMatch(/\/en\/services\/driver-license$/);
  });
});

describe("service FAQ coverage", () => {
  it("provides at least two FAQs for every service", () => {
    for (const slug of serviceSlugs) {
      expect(serviceSeoBySlug[slug].faqs.length).toBeGreaterThanOrEqual(2);
    }
  });
});
