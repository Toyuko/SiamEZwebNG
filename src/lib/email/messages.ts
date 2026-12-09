import { site } from "@/config/site";
import { getAppBaseUrl, getOpsInboxes } from "@/lib/email/config";
import {
  ctaButton,
  detailTable,
  EMAIL_BRAND,
  emailLayout,
  escapeHtml,
  heading,
  paragraph,
} from "@/lib/email/layout";
import { sendEmail, sendEmailBackground, type SendEmailResult } from "@/lib/email/send";

async function postOptionalWebhook(payload: Record<string, unknown>): Promise<void> {
  const url = process.env.CONTACT_FORM_WEBHOOK_URL?.trim();
  if (!url) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, receivedAt: new Date().toISOString() }),
    });
  } catch (e) {
    console.warn("[email] webhook bridge failed:", e);
  }
}

function portalUrl(path: string): string {
  const base = getAppBaseUrl();
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}/en${clean}`;
}

export async function sendContactFormEmails(input: {
  name: string;
  email: string;
  phone?: string;
  service: string;
  message?: string;
}): Promise<SendEmailResult> {
  const opsHtml = emailLayout({
    title: "New contact request",
    preheader: `${input.name} — ${input.service}`,
    bodyHtml: [
      heading("New website contact"),
      detailTable([
        { label: "Name", value: input.name },
        { label: "Email", value: input.email },
        ...(input.phone ? [{ label: "Phone", value: input.phone }] : []),
        { label: "Service", value: input.service },
      ]),
      input.message
        ? `<p style="margin:0;font-size:15px;line-height:1.55;color:#334155;white-space:pre-wrap;">${escapeHtml(input.message)}</p>`
        : "",
    ].join(""),
  });

  const ackHtml = emailLayout({
    title: "We received your message",
    preheader: "Thanks for contacting SiamEZ",
    bodyHtml: [
      heading("Thanks for reaching out"),
      paragraph(`Hi ${input.name},`),
      paragraph(
        `We received your request about ${input.service}. Our team will reply to this email shortly.`
      ),
      paragraph(`If you need faster help, message us on LINE (${site.line}) or call ${site.phone}.`),
      ctaButton(portalUrl("/contact"), "Visit SiamEZ"),
    ].join(""),
  });

  void postOptionalWebhook({
    source: "website-contact-form",
    ...input,
  });

  const [ops] = await Promise.all([
    sendEmail({
      to: getOpsInboxes(),
      subject: `[SiamEZ] Contact: ${input.service} — ${input.name}`,
      html: opsHtml,
      replyTo: input.email,
      tags: [{ name: "type", value: "contact-form" }],
    }),
    sendEmail({
      to: input.email,
      subject: "We received your message — SiamEZ",
      html: ackHtml,
      tags: [{ name: "type", value: "contact-ack" }],
    }),
  ]);

  return ops;
}

export async function sendFreelancerInquiryEmails(input: {
  freelancerName: string | null;
  freelancerEmail: string | null | undefined;
  freelancerSlug: string;
  fromName: string;
  fromEmail: string;
  fromPhone?: string;
  message: string;
}): Promise<SendEmailResult> {
  void postOptionalWebhook({
    type: "freelancer-inquiry",
    ...input,
  });

  if (!input.freelancerEmail) {
    return sendEmail({
      to: getOpsInboxes(),
      subject: `[SiamEZ] Freelancer inquiry (no owner email): ${input.freelancerSlug}`,
      html: emailLayout({
        title: "Freelancer inquiry",
        bodyHtml: [
          heading("Freelancer inquiry"),
          paragraph("The freelancer profile has no email on file — routing to ops."),
          detailTable([
            { label: "Freelancer", value: input.freelancerName ?? input.freelancerSlug },
            { label: "From", value: `${input.fromName} <${input.fromEmail}>` },
            ...(input.fromPhone ? [{ label: "Phone", value: input.fromPhone }] : []),
          ]),
          `<p style="white-space:pre-wrap;">${escapeHtml(input.message)}</p>`,
        ].join(""),
      }),
      replyTo: input.fromEmail,
      tags: [{ name: "type", value: "freelancer-inquiry-ops" }],
    });
  }

  return sendEmail({
    to: input.freelancerEmail,
    subject: `New inquiry via SiamEZ — ${input.fromName}`,
    html: emailLayout({
      title: "New inquiry",
      preheader: `Message from ${input.fromName}`,
      bodyHtml: [
        heading("Someone wants to work with you"),
        paragraph(`Hi ${input.freelancerName ?? "there"},`),
        paragraph("You received a new inquiry from your public SiamEZ profile."),
        detailTable([
          { label: "From", value: input.fromName },
          { label: "Email", value: input.fromEmail },
          ...(input.fromPhone ? [{ label: "Phone", value: input.fromPhone }] : []),
        ]),
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#334155;white-space:pre-wrap;">${escapeHtml(input.message)}</p>`,
        ctaButton(portalUrl("/portal"), "Open portal"),
      ].join(""),
    }),
    replyTo: input.fromEmail,
    tags: [{ name: "type", value: "freelancer-inquiry" }],
  });
}

export function sendBookingConfirmationEmail(input: {
  to: string;
  name: string | null;
  caseNumber: string;
  caseId: string;
  serviceName: string;
  isGuest: boolean;
  isFixed: boolean;
  payAtOffice?: boolean;
  guestCheckoutToken?: string;
}): void {
  const checkoutPath =
    input.isGuest && input.guestCheckoutToken
      ? `/checkout/${input.caseId}?token=${encodeURIComponent(input.guestCheckoutToken)}`
      : `/portal/cases/${input.caseId}`;

  const nextStep = input.payAtOffice
    ? `Bring cash for your deposit when you visit our Bangkok office (${site.address.line1}). Your case is reserved.`
    : input.isFixed
      ? "Complete payment when ready so we can start your case."
      : "Our team will review your request and send a quote.";

  sendEmailBackground({
    to: input.to,
    subject: `Booking received — ${input.caseNumber}`,
    html: emailLayout({
      title: "Booking confirmation",
      preheader: `${input.serviceName} · ${input.caseNumber}`,
      bodyHtml: [
        heading("We received your booking"),
        paragraph(`Hi ${input.name?.trim() || "there"},`),
        paragraph(`Thanks for choosing ${site.name}. Your case is on file.`),
        detailTable([
          { label: "Case", value: input.caseNumber },
          { label: "Service", value: input.serviceName },
          {
            label: "Type",
            value: input.payAtOffice
              ? "Office cash deposit"
              : input.isFixed
                ? "Fixed price"
                : "Custom quote",
          },
          ...(input.payAtOffice
            ? [{ label: "Office", value: site.address.full }]
            : []),
        ]),
        paragraph(nextStep),
        ctaButton(
          portalUrl(checkoutPath),
          input.payAtOffice ? "View case" : input.isFixed ? "View checkout" : "View case"
        ),
      ].join(""),
    }),
    tags: [{ name: "type", value: "booking-confirmation" }],
  });

  void postOptionalWebhook({
    source: "booking-confirmation",
    caseNumber: input.caseNumber,
    serviceName: input.serviceName,
    to: input.to,
  });
}

export function sendAdminNewBookingEmail(input: {
  caseNumber: string;
  caseId: string;
  serviceName: string;
  customerName: string | null;
  customerEmail: string;
  customerPhone?: string | null;
  isGuest: boolean;
  isFixed: boolean;
  payAtOffice?: boolean;
}): void {
  sendEmailBackground({
    to: getOpsInboxes(),
    subject: `[SiamEZ] New booking — ${input.caseNumber} — ${input.serviceName}`,
    html: emailLayout({
      title: "New booking",
      preheader: `${input.serviceName} · ${input.caseNumber}`,
      bodyHtml: [
        heading("New booking received"),
        detailTable([
          { label: "Case", value: input.caseNumber },
          { label: "Service", value: input.serviceName },
          {
            label: "Type",
            value: input.payAtOffice
              ? "Office cash deposit"
              : input.isFixed
                ? "Fixed price"
                : "Custom quote",
          },
          { label: "Customer", value: input.customerName?.trim() || "—" },
          { label: "Email", value: input.customerEmail },
          ...(input.customerPhone
            ? [{ label: "Phone", value: input.customerPhone }]
            : []),
          { label: "Guest", value: input.isGuest ? "Yes" : "No" },
        ]),
        ctaButton(portalUrl(`/admin/cases/${input.caseId}`), "Open in admin"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "admin-new-booking" }],
  });
}

export function sendWelcomeEmail(input: {
  to: string;
  name: string | null;
  role: string;
}): void {
  sendAdminNewUserEmail({
    email: input.to,
    name: input.name,
    role: input.role,
  });

  sendEmailBackground({
    to: input.to,
    subject: `Welcome to ${site.name}`,
    html: emailLayout({
      title: "Welcome",
      preheader: "Your account is ready",
      bodyHtml: [
        heading(`Welcome${input.name ? `, ${input.name.split(" ")[0]}` : ""}`),
        paragraph("Your SiamEZ account is ready."),
        paragraph("Sign in anytime to book services, track bookings, and ask SiamEZ for help."),
        ctaButton(portalUrl("/portal"), "Open my account"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "welcome" }],
  });
}

export function sendAdminNewUserEmail(input: {
  email: string;
  name: string | null;
  role: string;
}): void {
  sendEmailBackground({
    to: getOpsInboxes(),
    subject: `[SiamEZ] New user — ${input.email}`,
    html: emailLayout({
      title: "New user",
      preheader: `${input.email} registered`,
      bodyHtml: [
        heading("New user registered"),
        detailTable([
          { label: "Name", value: input.name?.trim() || "—" },
          { label: "Email", value: input.email },
          { label: "Role", value: input.role },
        ]),
        ctaButton(portalUrl("/admin/clients"), "Open clients"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "admin-new-user" }],
  });
}

export function sendPasswordResetEmail(input: {
  to: string;
  name: string | null;
  resetUrl: string;
}): Promise<SendEmailResult> {
  return sendEmail({
    to: input.to,
    subject: "Reset your SiamEZ password",
    html: emailLayout({
      title: "Password reset",
      preheader: "Reset link expires in 1 hour",
      bodyHtml: [
        heading("Reset your password"),
        paragraph(`Hi ${input.name?.trim() || "there"},`),
        paragraph("We received a request to reset your SiamEZ password. This link expires in 1 hour."),
        ctaButton(input.resetUrl, "Choose a new password"),
        paragraph("If you did not request this, you can ignore this email."),
      ].join(""),
    }),
    tags: [{ name: "type", value: "password-reset" }],
  });
}

/** SEC-04: proves email ownership before guest bookings are attached to a new account. */
export function sendGuestBookingClaimEmail(input: {
  to: string;
  name: string | null;
  claimUrl: string;
  count: number;
}): void {
  const plural = input.count === 1 ? "booking" : "bookings";
  sendEmailBackground({
    to: input.to,
    subject: `Add your ${input.count} earlier SiamEZ ${plural} to your account`,
    html: emailLayout({
      title: "Confirm your email",
      preheader: "Link expires in 72 hours",
      bodyHtml: [
        heading("Add your earlier bookings"),
        paragraph(`Hi ${escapeHtml(input.name?.trim() || "there")},`),
        paragraph(
          `We found ${input.count} ${plural} made with this email address before you created your account. Confirm it's you to see ${input.count === 1 ? "it" : "them"} in your SiamEZ portal.`
        ),
        ctaButton(input.claimUrl, "Add bookings to my account"),
        paragraph("This link expires in 72 hours. If you did not create a SiamEZ account, you can ignore this email — nothing will change."),
      ].join(""),
    }),
    tags: [{ name: "type", value: "guest-booking-claim" }],
  });
}

export function sendJobCompletedEmail(input: {
  clientEmail: string;
  clientName: string | null;
  jobTitle: string;
  jobId: string;
  freelancerName: string | null;
}): void {
  sendEmailBackground({
    to: input.clientEmail,
    subject: `Job marked complete — ${input.jobTitle}`,
    html: emailLayout({
      title: "Job completed",
      bodyHtml: [
        heading("Work marked complete"),
        paragraph(`Hi ${input.clientName?.trim() || "there"},`),
        paragraph(
          `${input.freelancerName ?? "Your freelancer"} marked “${input.jobTitle}” as done. Auto-approval runs in 60 minutes unless you review sooner.`
        ),
        ctaButton(portalUrl(`/portal/jobs/${input.jobId}`), "Review job"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "job-completed" }],
  });
  void postOptionalWebhook({
    source: "freelancer-job-completed",
    ...input,
    message: `Freelancer marked "${input.jobTitle}" as done.`,
  });
}

export function sendJobChatEmail(input: {
  recipientEmail: string;
  recipientName: string | null;
  jobTitle: string;
  jobId: string;
  senderName: string | null;
  messagePreview: string;
}): void {
  const preview = input.messagePreview.slice(0, 280);
  sendEmailBackground({
    to: input.recipientEmail,
    subject: `New message — ${input.jobTitle}`,
    html: emailLayout({
      title: "New chat message",
      bodyHtml: [
        heading("New message on your job"),
        paragraph(`Hi ${input.recipientName?.trim() || "there"},`),
        paragraph(
          `${input.senderName ?? "Your coordinator"} wrote on “${input.jobTitle}”:`
        ),
        `<blockquote style="margin:0 0 16px;padding:12px 14px;border-left:4px solid #ffce2d;background:#f7f9ff;color:#334155;font-size:14px;line-height:1.55;border-radius:0 8px 8px 0;">${escapeHtml(preview)}</blockquote>`,
        ctaButton(portalUrl(`/portal/jobs/${input.jobId}`), "Open chat"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "job-chat" }],
  });
  void postOptionalWebhook({
    source: "job-chat-message",
    ...input,
    messagePreview: preview,
  });
}

export function sendPayoutEmail(input: {
  freelancerEmail: string;
  freelancerName: string | null;
  jobTitle: string;
  payoutAmount: number;
  currency: string;
}): void {
  const amount = (input.payoutAmount / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  sendEmailBackground({
    to: input.freelancerEmail,
    subject: `Payout released — ${input.jobTitle}`,
    html: emailLayout({
      title: "Payout released",
      bodyHtml: [
        heading("Payout released"),
        paragraph(`Hi ${input.freelancerName?.trim() || "there"},`),
        paragraph(`A payout for “${input.jobTitle}” is ready.`),
        detailTable([
          { label: "Amount", value: `${amount} ${input.currency}` },
          { label: "Job", value: input.jobTitle },
        ]),
        ctaButton(portalUrl("/portal"), "Open portal"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "payout" }],
  });
  void postOptionalWebhook({
    source: "freelancer-job-payout",
    ...input,
    message: `Payout released for job "${input.jobTitle}".`,
  });
}

export function sendSalesBoostPendingEmail(input: {
  vehicleId: string;
  make: string;
  model: string;
  year: number;
  boostTier: string;
  priceThb: number;
}): void {
  sendEmailBackground({
    to: getOpsInboxes(),
    subject: `[SiamEZ] Sales boost bank slip — ${input.make} ${input.model}`,
    html: emailLayout({
      title: "Sales boost pending",
      bodyHtml: [
        heading("Bank transfer boost submitted"),
        detailTable([
          { label: "Vehicle", value: `${input.year} ${input.make} ${input.model}` },
          { label: "Tiers", value: input.boostTier },
          { label: "Price", value: `฿${input.priceThb.toLocaleString()}` },
          { label: "Vehicle ID", value: input.vehicleId },
        ]),
        ctaButton(portalUrl("/admin/sales"), "Review in admin"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "sales-boost" }],
  });
  void postOptionalWebhook({
    source: "sales-boost-pending-bank-transfer",
    ...input,
  });
}

export function sendListingEnquiryEmail(input: {
  ownerEmail: string;
  ownerName: string | null;
  listingType: string;
  listingTitle: string;
  fromName: string;
  fromEmail: string;
  fromPhone?: string | null;
  message: string;
}): void {
  sendEmailBackground({
    to: input.ownerEmail,
    subject: `New listing enquiry — ${input.listingTitle}`,
    html: emailLayout({
      title: "Listing enquiry",
      bodyHtml: [
        heading("New enquiry on your listing"),
        paragraph(`Hi ${input.ownerName?.trim() || "there"},`),
        paragraph(`Someone asked about your ${input.listingType} listing.`),
        detailTable([
          { label: "Listing", value: input.listingTitle },
          { label: "From", value: input.fromName },
          { label: "Email", value: input.fromEmail },
          ...(input.fromPhone ? [{ label: "Phone", value: input.fromPhone }] : []),
        ]),
        `<p style="white-space:pre-wrap;">${escapeHtml(input.message)}</p>`,
        ctaButton(portalUrl("/portal"), "Open portal"),
      ].join(""),
    }),
    replyTo: input.fromEmail,
    tags: [{ name: "type", value: "listing-enquiry" }],
  });
}

export function sendMarketplaceJobEmails(input: {
  jobId: string;
  recipients: { email: string; name: string | null }[];
  budgetLabel: string;
}): void {
  for (const r of input.recipients) {
    sendEmailBackground({
      to: r.email,
      subject: "New marketplace job on SiamEZ",
      html: emailLayout({
        title: "New marketplace job",
        bodyHtml: [
          heading("A new job is open"),
          paragraph(`Hi ${r.name?.trim() || "there"},`),
          paragraph("A new marketplace job was posted that may match your profile."),
          detailTable([{ label: "Budget", value: input.budgetLabel }]),
          ctaButton(portalUrl("/portal/freelancer"), "Browse jobs"),
        ].join(""),
      }),
      tags: [{ name: "type", value: "marketplace-job" }],
    });
  }
}

export function sendVehicleLeadNotification(input: {
  leadId: string;
  leadNumber: string;
  type: "sell" | "buy";
  displayTitle: string;
  year?: number | null;
  mileageKm?: number | null;
  province?: string | null;
  askingPrice?: number | null;
  aiRangeMin?: number | null;
  aiRangeMax?: number | null;
  leadScore?: string | null;
  customerName: string;
  customerEmail?: string | null;
}): void {
  const format = (n: number | null | undefined) =>
    n == null ? "—" : `฿${n.toLocaleString("en-US")}`;
  const adminPath = `/admin/vehicle-leads/${input.leadId}`;
  const range =
    input.aiRangeMin != null && input.aiRangeMax != null
      ? `${format(input.aiRangeMin)}–${format(input.aiRangeMax)} (estimate)`
      : "Not estimated";

  sendEmailBackground({
    to: getOpsInboxes(),
    subject: `[SiamEZ] NEW VEHICLE LEAD — ${input.type.toUpperCase()} — ${input.displayTitle}`,
    html: emailLayout({
      title: "New vehicle lead",
      preheader: `${input.type.toUpperCase()} · ${input.displayTitle}`,
      bodyHtml: [
        heading("NEW VEHICLE LEAD"),
        detailTable([
          { label: "Lead", value: input.leadNumber },
          { label: "Type", value: input.type.toUpperCase() },
          { label: "Vehicle", value: input.displayTitle },
          ...(input.year ? [{ label: "Year", value: String(input.year) }] : []),
          ...(input.mileageKm != null
            ? [{ label: "Mileage", value: `${input.mileageKm.toLocaleString("en-US")} km` }]
            : []),
          { label: "Location", value: input.province ?? "—" },
          { label: "Customer asking price", value: format(input.askingPrice) },
          { label: "AI estimated range", value: range },
          { label: "Lead score", value: input.leadScore ?? "—" },
          { label: "Customer", value: input.customerName },
        ]),
        paragraph("AI price figures are internal estimates only — not guaranteed market values."),
        ctaButton(portalUrl(adminPath), "Open lead"),
      ].join(""),
    }),
    tags: [{ name: "type", value: "vehicle-lead" }],
  });

  void postOptionalWebhook({
    source: "vehicle-lead",
    ...input,
  });

  if (input.customerEmail?.trim()) {
    sendEmailBackground({
      to: input.customerEmail.trim(),
      subject: `We received your vehicle request — ${input.leadNumber}`,
      html: emailLayout({
        title: "Vehicle request received",
        preheader: input.leadNumber,
        bodyHtml: [
          heading("Thank you"),
          paragraph(`Hi ${input.customerName},`),
          paragraph(
            `SiamEZ has received your vehicle request (${input.leadNumber}) for ${input.displayTitle}. Our team will review the details and follow up with next steps.`
          ),
          paragraph(`If you need faster help, message us on LINE (${site.line}) or call ${site.phone}.`),
          ctaButton(portalUrl("/vehicle"), "Visit SiamEZ"),
        ].join(""),
      }),
      tags: [{ name: "type", value: "vehicle-lead-ack" }],
    });
  }
}

export async function sendTestEmail(to: string): Promise<SendEmailResult> {
  return sendEmail({
    to,
    subject: `[SiamEZ] Email test ${new Date().toISOString()}`,
    html: emailLayout({
      title: "Email test",
      bodyHtml: [
        heading("Email pipeline OK"),
        paragraph("If you can read this, Resend delivery is working for SiamEZ."),
        detailTable([
          { label: "Sent at", value: new Date().toISOString() },
          { label: "App", value: getAppBaseUrl() },
        ]),
      ].join(""),
    }),
    tags: [{ name: "type", value: "test" }],
  });
}

function formatEmailDate(date: Date, locale: "en" | "th"): string {
  return new Intl.DateTimeFormat(locale === "th" ? "th-TH" : "en-GB", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/** Customer's Thai driver's license renewal reminder (1 calendar month before expiry). */
export async function sendDriverLicenseRenewalReminderEmail(input: {
  to: string;
  customerName: string;
  expiryDate: Date;
  renewalDate: Date;
  isTest?: boolean;
  locale?: "en" | "th";
}): Promise<SendEmailResult> {
  const locale = input.locale ?? "en";
  const expiry = formatEmailDate(input.expiryDate, locale);
  const renewal = formatEmailDate(input.renewalDate, locale);
  const testPrefix = input.isTest ? "[TEST] " : "";

  const enBody = [
    heading("Driver's license renewal reminder"),
    paragraph(`Hello ${escapeHtml(input.customerName)},`),
    paragraph(
      "This is a friendly reminder from SiamEZ that your Thai driver's license is coming up for renewal."
    ),
    detailTable([
      { label: "Current license expiry", value: expiry },
      { label: "Next renewal due around", value: renewal },
    ]),
    paragraph(
      "If you would like SiamEZ to assist you with your driver's license renewal, please contact us."
    ),
    paragraph(
      `SiamEZ — Thailand Driver's License Services<br/>Phone: ${escapeHtml(site.phone)} · LINE: ${escapeHtml(site.line)} · <a href="${escapeHtml(site.url)}" style="color:${EMAIL_BRAND.blue};">${escapeHtml(site.url.replace(/^https?:\/\//, ""))}</a>`
    ),
    ctaButton(portalUrl("/contact"), "Contact SiamEZ"),
  ];

  const thBody = [
    heading("แจ้งเตือนต่ออายุใบขับขี่"),
    paragraph(`สวัสดีคุณ ${escapeHtml(input.customerName)}`),
    paragraph(
      "นี่คือการแจ้งเตือนจาก SiamEZ ว่าใบขับขี่ไทยของคุณใกล้ถึงกำหนดต่ออายุแล้ว"
    ),
    detailTable([
      { label: "วันหมดอายุใบขับขี่ปัจจุบัน", value: expiry },
      { label: "กำหนดต่ออายุโดยประมาณ", value: renewal },
    ]),
    paragraph("หากต้องการให้ SiamEZ ช่วยดำเนินการต่ออายุใบขับขี่ กรุณาติดต่อเรา"),
    paragraph(
      `SiamEZ — บริการใบขับขี่ไทย<br/>โทร: ${escapeHtml(site.phone)} · LINE: ${escapeHtml(site.line)} · <a href="${escapeHtml(site.url)}" style="color:${EMAIL_BRAND.blue};">${escapeHtml(site.url.replace(/^https?:\/\//, ""))}</a>`
    ),
    ctaButton(portalUrl("/contact"), "ติดต่อ SiamEZ"),
  ];

  const bodyHtml =
    locale === "th"
      ? [...thBody, `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />`, ...enBody].join("")
      : [...enBody, `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0;" />`, ...thBody].join("");

  return sendEmail({
    to: input.to,
    subject: `${testPrefix}Your Thai Driver's License Renewal is Coming Up – SiamEZ`,
    html: emailLayout({
      title: input.isTest
        ? "TEST — Driver's license renewal reminder"
        : "Driver's license renewal reminder",
      preheader: input.isTest
        ? `TEST email — renewal around ${renewal}`
        : `Your license renews around ${renewal}`,
      bodyHtml: [
        input.isTest
          ? `<p style="margin:0 0 16px;padding:10px 14px;background:#fef3c7;border-radius:8px;font-size:13px;color:#92400e;"><strong>TEST EMAIL</strong> — This does not mark the production reminder as sent.</p>`
          : "",
        bodyHtml,
      ].join(""),
    }),
    tags: [
      { name: "type", value: input.isTest ? "dl-renewal-reminder-test" : "dl-renewal-reminder" },
    ],
  });
}

/** Generalized client follow-up reminder email. */
export async function sendFollowUpReminderEmail(input: {
  to: string;
  customerName: string;
  title: string;
  description?: string | null;
  serviceName?: string | null;
  emailSubject?: string | null;
  emailBody?: string | null;
  dueDate?: Date | null;
  locale?: "en" | "th";
}): Promise<SendEmailResult> {
  const locale = input.locale ?? "en";
  const due = input.dueDate ? formatEmailDate(input.dueDate, locale) : null;

  const defaultSubject = `SiamEZ Follow-Up – ${input.title}`;
  const subject = input.emailSubject?.trim() || defaultSubject;

  if (input.emailBody?.trim()) {
    const customHtml = emailLayout({
      title: input.title,
      preheader: input.title,
      bodyHtml: [
        paragraph(`Hello ${escapeHtml(input.customerName)},`),
        `<div style="margin:0;font-size:15px;line-height:1.55;color:#334155;white-space:pre-wrap;">${escapeHtml(input.emailBody.trim())}</div>`,
        paragraph(
          `SiamEZ<br/>Phone: ${escapeHtml(site.phone)} · LINE: ${escapeHtml(site.line)} · <a href="${escapeHtml(site.url)}" style="color:#2c54c6;">${escapeHtml(site.url)}</a>`
        ),
      ].join(""),
    });
    return sendEmail({
      to: input.to,
      subject,
      html: customHtml,
      tags: [{ name: "type", value: "follow-up-reminder" }],
    });
  }

  const enBody = [
    heading("Follow-up from SiamEZ"),
    paragraph(`Hello ${escapeHtml(input.customerName)},`),
    paragraph("This is a friendly follow-up from SiamEZ regarding:"),
    detailTable([
      ...(input.serviceName
        ? [{ label: "Service", value: input.serviceName }]
        : []),
      { label: "Follow-up", value: input.title },
      ...(due ? [{ label: "Due", value: due }] : []),
    ]),
    input.description
      ? `<p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#334155;white-space:pre-wrap;">${escapeHtml(input.description)}</p>`
      : "",
    paragraph("If you need assistance, please contact us."),
    paragraph(
      `SiamEZ<br/>Phone: ${escapeHtml(site.phone)} · LINE: ${escapeHtml(site.line)} · <a href="${escapeHtml(site.url)}" style="color:#2c54c6;">${escapeHtml(site.url)}</a>`
    ),
    ctaButton(portalUrl("/contact"), "Contact SiamEZ"),
  ];

  return sendEmail({
    to: input.to,
    subject,
    html: emailLayout({
      title: input.title,
      preheader: `Follow-up: ${input.title}`,
      bodyHtml: enBody.join(""),
    }),
    tags: [{ name: "type", value: "follow-up-reminder" }],
  });
}

export async function sendAccountDeletionRequestReceivedEmail(input: {
  to: string;
  processingDays: number;
  locale?: string;
}): Promise<SendEmailResult> {
  const isThai = input.locale === "th";
  const days = String(input.processingDays);
  const html = emailLayout({
    title: isThai ? "ได้รับคำขอลบบัญชีแล้ว" : "Account deletion request received",
    preheader: isThai
      ? `คำขอของคุณจะดำเนินการภายในประมาณ ${days} วัน`
      : `Your request will normally be processed within ${days} days`,
    bodyHtml: [
      heading(isThai ? "เราได้รับคำขอของคุณแล้ว" : "We've received your request"),
      paragraph(
        isThai
          ? "หากมีบัญชีที่เชื่อมโยงกับอีเมลนี้ เราจะดำเนินการลบบัญชีและข้อมูลส่วนบุคคลที่เกี่ยวข้องตามนโยบายการลบบัญชีของเรา"
          : "If an account associated with this email exists, we will process deletion of the account and associated personal data according to our account deletion policy."
      ),
      paragraph(
        isThai
          ? `โดยปกติจะดำเนินการภายใน ${days} วัน ข้อมูลบางส่วนอาจถูกเก็บไว้ตามที่กฎหมายหรือข้อกำหนดทางบัญชี ความปลอดภัย หรือการระงับข้อพิพาทกำหนด`
          : `Requests are normally processed within ${days} days. Certain information may be retained where required by law or where reasonably necessary for legitimate legal, accounting, security, fraud-prevention, or dispute-resolution purposes.`
      ),
      paragraph(
        isThai
          ? `หากต้องการความช่วยเหลือ ติดต่อ ${site.email} หรือโทร ${site.phone}`
          : `Need help? Contact ${site.email} or call ${site.phone}.`
      ),
      ctaButton(portalUrl("/delete-account"), isThai ? "ดูรายละเอียดการลบบัญชี" : "Account deletion info"),
    ].join(""),
  });

  return sendEmail({
    to: input.to,
    subject: isThai
      ? "ได้รับคำขอลบบัญชี SiamEZ แล้ว"
      : "SiamEZ account deletion request received",
    html,
    tags: [{ name: "type", value: "account-deletion-request" }],
  });
}

export async function sendAccountDeletionCompletedEmail(input: {
  to: string;
  processingDays: number;
}): Promise<SendEmailResult> {
  const html = emailLayout({
    title: "Account deletion completed",
    preheader: "Your SiamEZ account deletion has been processed",
    bodyHtml: [
      heading("Account deletion completed"),
      paragraph(
        "Your SiamEZ account deletion request has been processed. Personal profile and account access data associated with this email have been removed where applicable."
      ),
      paragraph(
        "Certain information may be retained where required by law or where reasonably necessary for legitimate legal, accounting, security, fraud-prevention, or dispute-resolution purposes."
      ),
      paragraph(`Questions? Contact ${site.email} or call ${site.phone}.`),
      ctaButton(portalUrl("/"), "Visit SiamEZ"),
    ].join(""),
  });

  return sendEmail({
    to: input.to,
    subject: "SiamEZ account deletion completed",
    html,
    tags: [{ name: "type", value: "account-deletion-completed" }],
  });
}

export async function sendAccountDeletionOpsAlert(input: {
  requestId: string;
  email: string;
  source: string;
  processingDays: number;
}): Promise<SendEmailResult> {
  const html = emailLayout({
    title: "Account deletion request",
    preheader: `Request ${input.requestId}`,
    bodyHtml: [
      heading("New account deletion request"),
      detailTable([
        { label: "Request ID", value: input.requestId },
        { label: "Source", value: input.source },
        { label: "Processing window", value: `${input.processingDays} days` },
      ]),
      paragraph("Review and process in Admin → Account Deletion Requests."),
      ctaButton(portalUrl("/admin/account-deletion-requests"), "Open admin queue"),
    ].join(""),
  });

  return sendEmail({
    to: getOpsInboxes(),
    subject: `[SiamEZ] Account deletion request ${input.requestId}`,
    html,
    tags: [{ name: "type", value: "account-deletion-ops" }],
  });
}
