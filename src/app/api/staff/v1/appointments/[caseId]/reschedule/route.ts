import { NextRequest, NextResponse } from "next/server";
import { rescheduleJob } from "@/data-access/company-calendar";
import { getConfirmedJob } from "@/data-access/job-intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";
import { parseBody, rescheduleSchema } from "@/lib/staff-api/schemas";
import { bangkokScheduleParts } from "@/lib/staff-api/schedule";

type Ctx = { params: Promise<{ caseId: string }> };

/**
 * Reschedule, using the admin calendar's rules. If the assigned staff member is already
 * booked (or travel time looks tight) nothing is saved and 409 returns the warnings; the
 * app shows them and re-sends with `acknowledge: true` to save anyway.
 */
export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { caseId } = await context.params;
    const body = await parseBody(request, rescheduleSchema);
    const schedule = bangkokScheduleParts(body);
    if (!schedule.scheduledDate) return fail("Choose a date", 422);

    const { warnings } = await rescheduleJob({ id: actor.userId, email: actor.email }, caseId, {
      date: schedule.scheduledDate,
      time: schedule.scheduledTime,
      timeTbd: schedule.timeTbd,
      acknowledge: body.acknowledge,
    });
    if (warnings.length > 0) {
      return NextResponse.json(
        { success: false, error: "Scheduling conflict", code: "schedule_warnings", warnings },
        { status: 409 },
      );
    }
    const job = await getConfirmedJob(caseId);
    if (!job) return fail("Job not found", 404);
    return ok(serializeJob(job));
  });
}
