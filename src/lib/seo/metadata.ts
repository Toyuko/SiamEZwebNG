import type { Metadata } from "next";
import { site } from "@/config/site";
import { canonicalUrl, languageAlternates, ogLocale } from "@/lib/seo/urls";

export type BuildPageMetadataInput = {
  locale: string;
  /** Path without locale prefix, e.g. `/services/driver-license` or `""` for home. */
  path: string;
  /** Title without the `| SiamEZ` suffix (root layout template adds it). */
  title: string;
  description: string;
  ogImage?: string;
  noindex?: boolean;
  ogType?: "website" | "article";
};

const DEFAULT_OG_IMAGE = "/opengraph-image";

/**
 * Robots directives live in a single `<meta name="robots">`. A separate
 * `googlebot` tag only duplicated it (Google reads `robots` too), and
 * `<meta name="keywords">` is ignored by search engines, so neither is emitted.
 */
export const noindexRobots: Metadata["robots"] = {
  index: false,
  follow: false,
  nocache: true,
  noimageindex: true,
};

export const indexRobots: Metadata["robots"] = {
  index: true,
  follow: true,
  "max-image-preview": "large",
  "max-snippet": -1,
  "max-video-preview": -1,
};

/**
 * Fit free text into a meta description without cutting a word in half.
 * Used only as a fallback when a page has no hand-written description.
 */
export function clampDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if ([...clean].length <= max) return clean;
  const cut = [...clean].slice(0, max - 1).join("");
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s,;:.–—-]+$/, "")}…`;
}

export function buildPageMetadata({
  locale,
  path,
  title,
  description,
  ogImage,
  noindex = false,
  ogType = "website",
}: BuildPageMetadataInput): Metadata {
  const url = canonicalUrl(locale, path);
  const image = ogImage || DEFAULT_OG_IMAGE;
  const absoluteImage = image.startsWith("http") ? image : image;

  return {
    title,
    description,
    robots: noindex ? noindexRobots : indexRobots,
    alternates: {
      canonical: url,
      languages: noindex ? undefined : languageAlternates(path),
    },
    openGraph: {
      title: `${title} | ${site.name}`,
      description,
      url,
      siteName: site.name,
      locale: ogLocale(locale),
      type: ogType,
      images: [{ url: absoluteImage, alt: `${title} | ${site.name}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${site.name}`,
      description,
      images: [absoluteImage],
    },
  };
}
