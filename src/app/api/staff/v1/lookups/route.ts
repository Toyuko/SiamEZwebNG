import { NextRequest } from "next/server";
import { loadCalendarLookups } from "@/data-access/company-calendar";
import { prisma } from "@/lib/db";
import { ok, withStaffApi } from "@/lib/staff-api/http";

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
      services: services.map((s) => ({
        id: s.id,
        nameEn: s.name,
        nameTh: s.name,
        slug: s.slug,
        defaultPriceThb: Math.round((s.priceAmount ?? 0) / 100),
        currency: s.priceCurrency ?? "THB",
        type: s.type,
      })),
    });
  });
}
