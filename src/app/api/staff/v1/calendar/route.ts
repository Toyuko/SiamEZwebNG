import { NextRequest } from "next/server";
import { loadCompanyCalendar } from "@/data-access/company-calendar";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeCalendarJob, serializeManualEvent } from "@/lib/staff-api/serializers";

const MAX_RANGE_DAYS = 92;

export async function GET(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const { searchParams } = request.nextUrl;
    const fromRaw = searchParams.get("from");
    const toRaw = searchParams.get("to");
    if (!fromRaw || !toRaw) return fail("from and to query params are required (ISO)", 400);

    const start = new Date(fromRaw);
    const end = new Date(toRaw);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return fail("Invalid from/to dates", 400);
    }
    if (end < start) return fail("to must be after from", 400);
    if (end.getTime() - start.getTime() > MAX_RANGE_DAYS * 24 * 60 * 60 * 1000) {
      return fail(`Range cannot exceed ${MAX_RANGE_DAYS} days`, 400);
    }

    const mine = searchParams.get("mine") === "1";
    const staffId = mine ? actor.userId : searchParams.get("staffId") ?? "";
    const serviceId = searchParams.get("serviceId") ?? "";
    const status = searchParams.get("status") ?? "";
    const q = searchParams.get("q") ?? "";

    const calendar = await loadCompanyCalendar({
      start,
      end,
      filters: {
        provinces: [],
        staffId,
        serviceId,
        status,
        q,
      },
      includeHealth: false,
    });

    // Same feed the admin day view uses: Cases + manual Events.
    const manual = calendar.events.map(serializeManualEvent);
    const appointments = [...calendar.jobs.map(serializeCalendarJob), ...manual].sort((a, b) => {
      const as = a.scheduledAt ?? "";
      const bs = b.scheduledAt ?? "";
      return as.localeCompare(bs);
    });

    return ok({
      appointments,
      unscheduled: calendar.unscheduled.map(serializeCalendarJob),
      events: manual,
      summary: calendar.summary,
      truncated: calendar.truncated,
    });
  });
}
