import {
  serviceSlugs,
  serviceDisplayNames,
  serviceShortDescriptions,
  type ServiceSlug,
} from "@/config/services";
import {
  PUBLIC_CACHE_TAGS,
  PUBLIC_CATALOG_REVALIDATE_SECONDS,
} from "@/lib/cache/public";
import { prisma } from "@/lib/db";
import { unstable_cache } from "next/cache";

/** Shape used by public services grid / homepage (DB row or config fallback). */
export type PublicServiceListItem = {
  id?: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  priceAmount: number | null;
  priceCurrency: string | null;
};

/**
 * Merges DB services with `serviceSlugs` from config: any canonical slug missing
 * in the database still appears (copy from config). DB-only rows (e.g. extra
 * admin-created services, or slugs not in config) are appended after, by sortOrder.
 */
export function buildPublicServicesList(
  dbServices: Awaited<ReturnType<typeof getServicesList>>,
): PublicServiceListItem[] {
  const dbBySlug = new Map(dbServices.map((s) => [s.slug, s]));
  const canonical = new Set<string>(serviceSlugs);

  const list: PublicServiceListItem[] = [];

  for (const slug of serviceSlugs) {
    const row = dbBySlug.get(slug);
    if (row) {
      list.push({
        id: row.id,
        slug: row.slug,
        name: row.name,
        shortDescription: row.shortDescription,
        description: row.description,
        priceAmount: publicPriceAmountForSlug(row.slug, row.priceAmount),
        priceCurrency: row.priceCurrency,
      });
    } else {
      list.push({
        slug,
        name: serviceDisplayNames[slug],
        shortDescription: serviceShortDescriptions[slug],
        description: null,
        priceAmount: null,
        priceCurrency: null,
      });
    }
  }

  const extras = dbServices
    .filter((s) => !canonical.has(s.slug))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      shortDescription: row.shortDescription,
      description: row.description,
      priceAmount: row.priceAmount,
      priceCurrency: row.priceCurrency,
    }));

  return [...list, ...extras];
}

const getCachedActivePublicServicesList = unstable_cache(
  async () => {
    const db = await getServicesList(true).catch(() => []);
    return buildPublicServicesList(db);
  },
  ["public-services-list-active"],
  {
    revalidate: PUBLIC_CATALOG_REVALIDATE_SECONDS,
    tags: [PUBLIC_CACHE_TAGS.services],
  },
);

/** Public-facing service list: DB when available, plus config fallbacks for new canonical slugs. */
export async function getPublicServicesList(activeOnly = true) {
  if (activeOnly) {
    return getCachedActivePublicServicesList();
  }
  const db = await getServicesList(false).catch(() => []);
  return buildPublicServicesList(db);
}

const VEHICLE_FINDER_SLUG = "car-motorbike-finder-selling-service";

/** Slugs that must not publish a starting price (quote after intake). */
const QUOTE_BASED_PUBLIC_SLUGS = new Set([
  VEHICLE_FINDER_SLUG,
  "driver-license",
  "vehicle-registration",
  "teacher-support",
]);

export function publicPriceAmountForSlug(slug: string, priceAmount: number | null): number | null {
  if (QUOTE_BASED_PUBLIC_SLUGS.has(slug)) return null;
  return priceAmount;
}

export async function getServiceBySlug(slug: string) {
  try {
    return await prisma.service.findFirst({
      where: { slug, active: true },
    });
  } catch (error) {
    // If database is not available, return null to allow fallback to config
    console.warn("Database unavailable, falling back to config:", error);
    return null;
  }
}

/**
 * For booking and other flows that require a real `Service` row (with `id`).
 * If the slug is canonical (see `serviceSlugs`) but missing from the DB — e.g.
 * after adding a new service in code before re-seeding — upsert from config.
 */
export async function getOrEnsureServiceBySlug(slug: string) {
  const existing = await getServiceBySlug(slug);
  if (existing) {
    return existing;
  }

  if (!serviceSlugs.includes(slug as ServiceSlug)) {
    return null;
  }

  const canonical = slug as ServiceSlug;
  const name = serviceDisplayNames[canonical];
  const shortDesc = serviceShortDescriptions[canonical];
  const description = shortDesc;
  const sortOrder = serviceSlugs.indexOf(canonical);

  try {
    return await prisma.service.upsert({
      where: { slug },
      create: {
        slug,
        name,
        shortDescription: shortDesc,
        description,
        type: "quote",
        priceCurrency: "THB",
        sortOrder,
        active: true,
      },
      update: {
        name,
        shortDescription: shortDesc,
        description,
        active: true,
        ...(slug === VEHICLE_FINDER_SLUG ? { type: "quote" as const, priceAmount: null } : {}),
      },
    });
  } catch (error) {
    console.warn("getOrEnsureServiceBySlug failed:", error);
    return null;
  }
}

export async function getServicesList(activeOnly = true) {
  try {
    return await prisma.service.findMany({
      where: activeOnly ? { active: true } : undefined,
      orderBy: { sortOrder: "asc" },
    });
  } catch (error) {
    // If database is not available, return empty array to allow fallback to config
    console.warn("Database unavailable, falling back to config:", error);
    return [];
  }
}

export async function getServiceById(id: string) {
  return prisma.service.findUnique({
    where: { id },
  });
}
