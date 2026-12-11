import { NextRequest } from "next/server";
import { setCalendarJobStatus } from "@/data-access/company-calendar";
import { getConfirmedJob } from "@/data-access/job-intake";
import { ok, fail, withStaffApi } from "@/lib/staff-api/http";
import { fromAppAppointmentStatus } from "@/lib/staff-api/status";
import { serializeJob } from "@/lib/staff-api/serializers";

type Ctx = { params: Promise<{ caseId: string }> };

export async function POST(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async (actor) => {
    const { caseId } = await context.params;
    const body = await request.json();
    const statusRaw = String(body.status ?? "");
    if (!statusRaw) return fail("status is required", 400);

    const status = fromAppAppointmentStatus(statusRaw);
    await setCalendarJobStatus({ id: actor.userId, email: actor.email }, caseId, status);
    const job = await getConfirmedJob(caseId);
    if (!job) return fail("Job not found", 404);
    return ok(serializeJob(job));
  });
}
