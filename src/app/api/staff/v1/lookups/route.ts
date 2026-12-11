import { NextRequest } from "next/server";
import { loadCalendarLookups } from "@/data-access/company-calendar";
import { prisma } from "@/lib/db";
import { ok, withStaffApi } from "@/lib/staff-api/http";
import { satangToThb } from "@/lib/staff-api/money";
import { getServiceCatalogEntry } from "@/config/service-catalog";

export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const [lookups, services] = await Promise.all([
      loadCalendarLookups(),
      prisma.service.findMany({
        where: { active: true },
        select: {
          id: true,
          name: true,
          slug: true,
          priceAmount: true,
          priceCurrency: true,
          type: true,
        },
        orderBy: { sortOrder: "asc" },
      }),
    ]);

    return ok({
      staff: lookups.staff.map((s) => ({
        id: s.id,
        name: s.name ?? s.email,
        email: s.email,
        role: "staff" as const,
      })),
      freelancers: lookups.freelancers,
      // DB names are English only; Thai comes from the site catalog (same as the public site).
      services: services.map((s) => ({
        id: s.id,
        nameEn: s.name,
        nameTh: getServiceCatalogEntry(s.slug)?.name.th ?? s.name,
        slug: s.slug,
        defaultPriceThb: satangToThb(s.priceAmount),
        currency: s.priceCurrency ?? "THB",
        type: s.type,
      })),
    });
  });
}
