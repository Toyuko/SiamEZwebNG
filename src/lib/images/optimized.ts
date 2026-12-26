/**
 * Pre-sized WebP derivatives for heavy static images.
 *
 * `next.config.ts` sets `images.unoptimized: true` (Vercel Image Optimization
 * returned 402 without the paid add-on), so next/image serves originals as-is.
 * The service posters are 0.3–1 MB PNGs; cards render them ~160 px tall. These
 * 800 px WebP copies (generated with sharp, audit 2026-12 PERF-01) cut the
 * services grid from ~5.4 MB to ~1.3 MB. Originals stay for email/OG/JSON-LD.
 *
 * To add one: `sharp(src).resize({ width: 800 }).webp({ quality: 82 })` →
 * `public/images/services/{slug}-poster-800.webp`, then add the slug below.
 */
const POSTER_800_WEBP = new Set([
  "car-motorbike-finder-selling",
  "construction-handyman",
  "driver-license",
  "event-planning-venue-services",
  "marriage-registration",
  "police-clearance",
  "private-driver-service",
  "real-estate-services",
  "teacher-support",
  "translation-services",
  "transportation-services",
  "vehicle-registration",
  "visa-services",
]);

const POSTER_RE = /^\/images\/services\/([a-z0-9-]+)-poster\.png$/;

/** Card-sized image for a service thumbnail; falls back to the original path. */
export function cardImageSrc(src: string): string {
  const match = POSTER_RE.exec(src);
  if (match && POSTER_800_WEBP.has(match[1])) {
    return `/images/services/${match[1]}-poster-800.webp`;
  }
  return src;
}
