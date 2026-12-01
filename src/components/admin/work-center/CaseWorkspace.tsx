import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getStaffUsers, getUnassignedDocuments } from "@/actions/admin";
import { getCaseWorkspaceAction } from "@/actions/work-center";
import { CaseAiSummaryPanel } from "@/components/admin/CaseAiSummaryPanel";
import { CaseTimeline, type TimelineItem } from "@/components/admin/CaseTimeline";
import { CaseDocumentsPanel } from "@/components/admin/CaseDocumentsPanel";
import { CaseSchedulePanel } from "@/components/admin/CaseSchedulePanel";
import { CaseDetailClient } from "@/app/[locale]/(admin)/admin/cases/[id]/CaseDetailClient";
import { AttachUnassignedDocument } from "@/app/[locale]/(admin)/admin/cases/[id]/AttachUnassignedDocument";
import { formatCurrency } from "@/lib/utils";

function formDataKeys(formData: unknown): string[] {
  if (!formData || typeof formData !== "object" || Array.isArray(formData)) return [];
  return Object.keys(formData as Record<string, unknown>);
}

async function UnassignedDocuments({ caseId }: { caseId: string }) {
  const unassigned = await getUnassignedDocuments();
  return <AttachUnassignedDocument caseId={caseId} unassigned={unassigned} />;
}

type WorkspaceRecord = NonNullable<Awaited<ReturnType<typeof getCaseWorkspaceAction>>>;

function buildTimeline(
  caseData: WorkspaceRecord,
  t: Awaited<ReturnType<typeof getTranslations>>
): TimelineItem[] {
  return [
    {
      id: `created-${caseData.id}`,
      at: caseData.createdAt,
      kind: "created",
      title: t("timelineCreated"),
      detail: caseData.service?.name ?? caseData.otherServiceName ?? "Service",
    },
    ...caseData.staffAssignments.map((assignment) => ({
      id: `assign-${assignment.id}`,
      at: assignment.assignedAt,
      kind: "assignment" as const,
      title: t("timelineAssigned", { name: assignment.user.name ?? assignment.user.email }),
      detail: assignment.role,
    })),
    ...caseData.caseNotes.map((note) => ({
      id: `note-${note.id}`,
      at: note.createdAt,
      kind: "note" as const,
      title: t("timelineNote", { name: note.user.name ?? note.user.email }),
      detail: note.content.slice(0, 160) + (note.content.length > 160 ? "…" : ""),
    })),
    ...caseData.documents.map((document) => ({
      id: `doc-${document.id}`,
      at: document.createdAt,
      kind: "document" as const,
      title: t("timelineDocument", { name: document.name }),
      detail: document.documentType,
    })),
    ...caseData.invoices.map((invoice) => ({
      id: `inv-${invoice.id}`,
      at: invoice.createdAt,
      kind: "invoice" as const,
      title: t("timelineInvoice", {
        amount: formatCurrency(invoice.amount, invoice.currency),
        status: invoice.status,
      }),
      detail: null,
    })),
    ...caseData.payments.map((payment) => ({
      id: `pay-${payment.id}`,
      at: payment.submittedAt ?? payment.createdAt,
      kind: "payment" as const,
      title: t("timelinePayment", {
        amount: formatCurrency(payment.amount, payment.currency),
        status: payment.status,
      }),
      detail: payment.method,
    })),
    ...caseData.quotes.map((quote) => ({
      id: `quote-${quote.id}`,
      at: quote.createdAt,
      kind: "quote" as const,
      title: t("timelineQuote", {
        amount: formatCurrency(quote.amount, quote.currency),
        status: quote.status,
      }),
      detail: quote.notes,
    })),
    ...caseData.events.map((event) => ({
      id: `event-${event.id}`,
      at: event.start,
      kind: "event" as const,
      title: t("timelineEvent", { title: event.title }),
      detail: `${event.type} · ${new Date(event.start).toLocaleString()}`,
    })),
  ];
}

export async function CaseWorkspaceMain({ id }: { id: string }) {
  const [caseData, t, locale] = await Promise.all([
    getCaseWorkspaceAction(id),
    getTranslations("adminCase"),
    getLocale(),
  ]);
  if (!caseData) return null;

  const displayName = caseData.user?.name ?? caseData.guestName ?? "Unknown";
  const displayEmail = caseData.user?.email ?? caseData.guestEmail ?? null;
  const summaryLocale = locale === "th" ? "th" : "en";
  const latestNote = caseData.caseNotes[0];

  return (
    <>
      <CaseAiSummaryPanel
        input={{
          caseNumber: caseData.caseNumber,
          status: caseData.status,
          serviceName: caseData.service?.name ?? caseData.otherServiceName ?? "Service",
          clientName: displayName,
          clientEmail: displayEmail,
          isGuest: caseData.isGuest,
          documentCount: caseData.documents.length,
          noteCount: caseData.caseNotes.length,
          invoiceCount: caseData.invoices.length,
          paymentCount: caseData.payments.length,
          quoteCount: caseData.quotes.length,
          eventCount: caseData.events.length,
          staffNames: caseData.staffAssignments.map(
            (assignment) => assignment.user.name ?? assignment.user.email
          ),
          latestNotePreview: latestNote
            ? latestNote.content.slice(0, 120) + (latestNote.content.length > 120 ? "…" : "")
            : null,
          formDataKeys: formDataKeys(caseData.formData),
          locale: summaryLocale,
        }}
        labels={{
          title: t("aiTitle"),
          stubHint: t("aiStubHint"),
          attention: t("aiAttention"),
          regenerate: t("aiRegenerate"),
          hide: t("aiHide"),
          show: t("aiShow"),
        }}
      />

      <CaseDocumentsPanel
        documents={caseData.documents}
        labels={{
          title: t("documentsTitle"),
          empty: t("documentsEmpty"),
          type: t("documentsType"),
          size: t("documentsSize"),
          uploaded: t("documentsUploaded"),
          open: t("documentsOpen"),
          reviewHint: t("documentsReviewHint"),
        }}
        footer={
          <Suspense fallback={null}>
            <UnassignedDocuments caseId={caseData.id} />
          </Suspense>
        }
      />
    </>
  );
}

export async function CaseWorkspaceSecondary({ id }: { id: string }) {
  const [caseData, t] = await Promise.all([
    getCaseWorkspaceAction(id),
    getTranslations("adminCase"),
  ]);
  if (!caseData) return null;

  return (
    <>
      <CaseSchedulePanel
        caseId={caseData.id}
        events={caseData.events}
        labels={{
          title: t("scheduleTitle"),
          empty: t("scheduleEmpty"),
          schedule: t("scheduleTask"),
          openCalendar: t("openCalendar"),
          upcoming: t("scheduleUpcoming"),
          past: t("schedulePast"),
        }}
      />
      <CaseTimeline
        items={buildTimeline(caseData, t)}
        title={t("timelineTitle")}
        empty={t("timelineEmpty")}
      />
    </>
  );
}

export async function CaseActionsColumn({ id }: { id: string }) {
  const [caseData, staffUsers, t] = await Promise.all([
    getCaseWorkspaceAction(id),
    getStaffUsers(),
    getTranslations("adminCase"),
  ]);
  if (!caseData) return null;

  return (
    <CaseDetailClient
      caseId={caseData.id}
      caseNotes={caseData.caseNotes}
      staffUsers={staffUsers}
      caseData={caseData}
      labels={{
        actions: t("actions"),
        status: t("status"),
        assignStaff: t("assignStaff"),
        selectStaff: t("selectStaff"),
        createInvoiceQuick: t("createInvoiceQuick"),
        createInvoiceWizard: t("createInvoiceWizard"),
        payments: t("payments"),
        noPayments: t("noPayments"),
        invoices: t("invoices"),
        noInvoices: t("noInvoices"),
        notes: t("notes"),
        noNotes: t("noNotes"),
        addNoteAs: t("addNoteAs"),
        notePlaceholder: t("notePlaceholder"),
        addNote: t("addNote"),
        noStaffNotes: t("noStaffNotes"),
        quotes: t("quotes"),
        noQuotes: t("noQuotes"),
      }}
    />
  );
}

export async function CaseClientCard({
  name,
  email,
  phone,
}: {
  name: string;
  email: string;
  phone: string;
}) {
  const t = await getTranslations("adminCase");
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("clientInfo")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p>
          <span className="font-medium">{t("name")}:</span> {name}
        </p>
        <p>
          <span className="font-medium">{t("email")}:</span> {email}
        </p>
        <p>
          <span className="font-medium">{t("phone")}:</span> {phone}
        </p>
      </CardContent>
    </Card>
  );
}

export async function CaseHeaderActions({ caseId }: { caseId: string }) {
  const t = await getTranslations("adminCase");
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" asChild>
        <Link href={`/admin/jobs/${caseId}`}>Edit job details</Link>
      </Button>
      <Button variant="outline" size="sm" asChild>
        <Link href={`/admin/invoices/new?caseId=${encodeURIComponent(caseId)}`}>
          {t("createInvoiceWizard")}
        </Link>
      </Button>
      <Button size="sm" asChild>
        <Link href={`/admin/calendar/new?caseId=${encodeURIComponent(caseId)}`}>
          {t("scheduleTask")}
        </Link>
      </Button>
    </div>
  );
}
