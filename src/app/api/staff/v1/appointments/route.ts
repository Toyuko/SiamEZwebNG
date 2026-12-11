import { NextRequest } from "next/server";
import { createConfirmedJob } from "@/data-access/job-intake";
import { ok, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";
import { appointmentCreateSchema, parseBody } from "@/lib/staff-api/schemas";
import { bangkokScheduleParts } from "@/lib/staff-api/schedule";

/**
 * New appointment = the admin's "new job" (createConfirmedJob): Case, numbered invoice,
 * staff assignment, calendar event and customer notices, exactly as the admin does it.
 * The customer's email is required, as in the admin form.
 */
export async function POST(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const body = await parseBody(request, appointmentCreateSchema);
    const schedule = bangkokScheduleParts(body);

    const job = await createConfirmedJob(
      { id: actor.userId, email: actor.email },
      {
        customerName: body.clientName,
        customerEmail: body.email,
        customerPhone: body.phone,
        customerChoice: body.customerChoice ?? null,
        existingCustomerId: body.existingCustomerId,
        leadSource: body.lineId ? "line" : body.leadSource,
        leadSourceDetail: body.lineId ? `LINE: ${body.lineId}` : null,
        closedByStaffId: actor.userId,
        assignedStaffId: body.assignedStaffId ?? actor.userId,
        ...schedule,
        serviceId: body.serviceId,
        otherServiceName: body.otherServiceName,
        jobDescription: body.notes,
        totalPrice: body.totalThb,
        depositAmount: body.depositThb ?? null,
        location: body.location,
        province: body.province,
        idempotencyKey: body.idempotencyKey,
        showOnCalendar: true,
      },
    );

    return ok(serializeJob(job), 201);
  });
}
