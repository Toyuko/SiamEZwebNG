import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { createConfirmedJob } from "@/data-access/job-intake";
import { bangkokDateInputValue } from "@/lib/jobs/intake";
import { ok, withStaffApi } from "@/lib/staff-api/http";
import { serializeJob } from "@/lib/staff-api/serializers";

function guestEmailFromPhone(phone?: string | null) {
  const digits = (phone ?? "").replace(/\D/g, "") || String(Date.now());
  return `guest.${digits}@clients.siam-ez.com`;
}

function bangkokTimeInputValue(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

export async function POST(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const body = await request.json();

    const clientName = String(body.clientName ?? body.customerName ?? "").trim();
    const phone = String(body.phone ?? body.customerPhone ?? "").trim() || null;
    const email =
      String(body.email ?? body.customerEmail ?? "").trim().toLowerCase() ||
      guestEmailFromPhone(phone);
    const scheduledAt = body.scheduledAt ? new Date(String(body.scheduledAt)) : null;
    const scheduledDate =
      scheduledAt && !Number.isNaN(scheduledAt.getTime())
        ? bangkokDateInputValue(scheduledAt)
        : body.scheduledDate
          ? String(body.scheduledDate)
          : null;
    const scheduledTime =
      scheduledAt && !Number.isNaN(scheduledAt.getTime())
        ? bangkokTimeInputValue(scheduledAt)
        : body.scheduledTime
          ? String(body.scheduledTime)
          : null;

    const totalPrice =
      body.totalPrice ??
      body.totalThb ??
      (Array.isArray(body.lineItems)
        ? body.lineItems.reduce(
            (sum: number, li: { quantity?: number; unitAmountThb?: number }) =>
              sum + Number(li.quantity ?? 1) * Number(li.unitAmountThb ?? 0),
            0,
          )
        : 0);

    const job = await createConfirmedJob(
      { id: actor.userId, email: actor.email },
      {
        customerName: clientName,
        customerEmail: email,
        customerPhone: phone,
        leadSource: String(body.leadSource ?? "other"),
        leadSourceDetail: body.lineId ? `LINE: ${body.lineId}` : body.leadSourceDetail ?? null,
        closedByStaffId: String(body.closedByStaffId ?? actor.userId),
        assignedStaffId: String(body.assignedStaffId ?? actor.userId),
        scheduledDate,
        scheduledTime,
        timeTbd: Boolean(body.timeTbd),
        serviceId: body.serviceId ?? null,
        otherServiceName: body.otherServiceName ?? body.serviceLabel ?? null,
        jobDescription: body.notes ?? body.jobDescription ?? null,
        totalPrice: totalPrice || 0,
        depositAmount: body.depositThb ?? body.depositAmount ?? null,
        location: body.location ?? null,
        province: body.province ?? null,
        documentsRequired: body.documentsRequired ?? null,
        idempotencyKey: String(body.idempotencyKey ?? randomUUID()),
        showOnCalendar: body.showOnCalendar !== false,
      },
    );

    return ok(serializeJob(job), 201);
  });
}
