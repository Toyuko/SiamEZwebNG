import { z } from "zod";

/**
 * Request bodies for /api/staff/v1. Field names match the first version of this API so
 * existing clients keep working; money is THB with at most two decimals.
 */

const thb = z
  .number({ invalid_type_error: "Must be a number" })
  .finite()
  .nonnegative()
  .max(100_000_000)
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "At most 2 decimals");

/**
 * Optional text. Absent stays `undefined` ("leave unchanged" in PATCH bodies); an empty
 * string or null becomes `null` ("clear it").
 */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => (value === undefined ? undefined : value || null));

/** YYYY-MM-DD (a Bangkok calendar day). */
const bangkokDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
/** HH:mm (24h, Bangkok). */
const bangkokTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm");
const isoDateTime = z.string().datetime({ offset: true });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(200),
});

const scheduleFields = {
  /** UTC instant. Either this, or scheduledDate (+ scheduledTime) in Bangkok time. */
  scheduledAt: isoDateTime.optional().nullable(),
  scheduledDate: bangkokDate.optional().nullable(),
  scheduledTime: bangkokTime.optional().nullable(),
  timeTbd: z.boolean().optional().default(false),
};

export const appointmentCreateSchema = z.object({
  clientName: z.string().trim().min(1, "Enter the customer's name").max(200),
  /** Required, like the admin's new-job form (User.email is required and unique). */
  email: z.string().trim().toLowerCase().email("Enter the customer's email"),
  phone: optionalText(40),
  lineId: optionalText(100),
  existingCustomerId: optionalText(64),
  customerChoice: z.enum(["use_existing", "create_new"]).optional().nullable(),
  serviceId: optionalText(64),
  otherServiceName: optionalText(200),
  notes: optionalText(5000),
  location: optionalText(500),
  province: optionalText(100),
  assignedStaffId: optionalText(64),
  totalThb: thb,
  depositThb: thb.optional().nullable(),
  leadSource: z.string().trim().max(40).optional().default("other"),
  idempotencyKey: z.string().trim().min(8).max(100),
  ...scheduleFields,
});
export type AppointmentCreateBody = z.infer<typeof appointmentCreateSchema>;

export const appointmentUpdateSchema = appointmentCreateSchema
  .omit({ idempotencyKey: true, customerChoice: true, existingCustomerId: true, leadSource: true })
  .partial();
export type AppointmentUpdateBody = z.infer<typeof appointmentUpdateSchema>;

export const rescheduleSchema = z.object({
  ...scheduleFields,
  /** Send true after the user has seen and accepted the double-booking warnings. */
  acknowledge: z.boolean().optional().default(false),
});

export const appointmentStatusSchema = z.object({
  status: z.string().trim().min(1).max(40),
});

const lineItemSchema = z.object({
  description: z.string().trim().min(1).max(500),
  quantity: z.number().finite().positive().max(10_000),
  unitAmountThb: thb,
});

const invoiceAmountFields = {
  lineItems: z.array(lineItemSchema).min(1, "Add at least one line item").max(50),
  discountThb: thb.optional().default(0),
  vatEnabled: z.boolean().optional().default(false),
  depositThb: thb.optional().nullable(),
  dueDate: bangkokDate.optional().nullable(),
  notes: optionalText(2000),
};

export const invoiceCreateSchema = z
  .object({
    appointmentId: z.string().trim().min(1).max(64).optional(),
    caseId: z.string().trim().min(1).max(64).optional(),
    paymentMethods: z.array(z.string().max(40)).max(10).optional().default([]),
    ...invoiceAmountFields,
  })
  .refine((body) => Boolean(body.appointmentId ?? body.caseId), {
    message: "appointmentId is required",
    path: ["appointmentId"],
  });
export type InvoiceCreateBody = z.infer<typeof invoiceCreateSchema>;

export const invoiceUpdateSchema = z.object({
  lineItems: invoiceAmountFields.lineItems.optional(),
  discountThb: thb.optional(),
  vatEnabled: z.boolean().optional(),
  depositThb: thb.optional().nullable(),
  dueDate: bangkokDate.optional().nullable(),
  notes: optionalText(2000),
  status: z.enum(["draft", "sent", "paid"]).optional(),
});
export type InvoiceUpdateBody = z.infer<typeof invoiceUpdateSchema>;

export const markPaidSchema = z.object({
  method: z.enum(["bank", "qr", "wise", "cash"]).optional().default("bank"),
});

export const customerCreateSchema = z.object({
  name: z.string().trim().min(1, "Enter the customer's name").max(200),
  email: z.string().trim().toLowerCase().email("Enter the customer's email"),
  phone: optionalText(40),
});

/** Parses JSON and validates it, throwing `StaffValidationError` (→ 422) on failure. */
export async function parseBody<T extends z.ZodTypeAny>(request: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new StaffValidationError("Request body must be JSON", {});
  }
  const result = schema.safeParse(raw ?? {});
  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join(".") || "body";
      fieldErrors[key] ??= issue.message;
    }
    throw new StaffValidationError("Check the highlighted fields.", fieldErrors);
  }
  return result.data;
}

export class StaffValidationError extends Error {
  fieldErrors: Record<string, string>;
  constructor(message: string, fieldErrors: Record<string, string>) {
    super(message);
    this.name = "StaffValidationError";
    this.fieldErrors = fieldErrors;
  }
}
