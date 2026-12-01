import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getCaseShellAction } from "@/actions/work-center";
import { CaseStatusBadge } from "@/components/admin/CaseStatusBadge";
import { CaseDriverLicenseFollowUpPanel } from "@/components/admin/CaseDriverLicenseFollowUpPanel";
import { CaseFinancialsPanelServer } from "@/components/admin/CaseFinancialsPanelServer";
import { CaseSalesPanelServer } from "@/components/admin/CaseSalesPanelServer";
import { PanelSkeleton } from "@/components/admin/work-center/PanelSkeleton";
import {
  CaseActionsColumn,
  CaseClientCard,
  CaseHeaderActions,
  CaseWorkspaceMain,
  CaseWorkspaceSecondary,
} from "@/components/admin/work-center/CaseWorkspace";
import { WorkCenterBackLink } from "@/components/admin/work-center/WorkCenterBackLink";
import { isDriverLicenseServiceSlug } from "@/lib/driver-license-renewal/constants";
import { logAdminTiming } from "@/lib/admin/perf";

export const dynamic = "force-dynamic";

export default async function WorkCenterDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const started = Date.now();
  const { id } = await params;
  const shell = await getCaseShellAction(id);
  logAdminTiming("case.open.shell", started, { found: shell ? 1 : 0 });
  if (!shell) notFound();

  const displayName = shell.user?.name ?? shell.guestName ?? "Unknown";
  const displayEmail = shell.user?.email ?? shell.guestEmail ?? "—";
  const displayPhone = shell.user?.phone ?? shell.guestPhone ?? "—";
  const serviceName = shell.service?.name ?? shell.otherServiceName ?? "Service";
  const assignee = shell.staffAssignments[0]?.user;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <WorkCenterBackLink />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-siam-ink">{displayName}</h1>
            <CaseStatusBadge status={shell.status} />
          </div>
          <p className="text-sm text-siam-ink-muted">
            {shell.caseNumber} · {serviceName}
            {assignee ? ` · ${assignee.name ?? assignee.email}` : " · Unassigned"}
            {shell.legacyJobId != null
              ? ` · Legacy #${shell.legacyJobId}${
                  shell.legacyOrderNumber ? ` (${shell.legacyOrderNumber})` : ""
                }`
              : ""}
          </p>
        </div>
        <CaseHeaderActions caseId={shell.id} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <CaseClientCard name={displayName} email={displayEmail} phone={displayPhone} />
          <Suspense fallback={<PanelSkeleton label="Loading case details" />}>
            <CaseWorkspaceMain id={shell.id} />
          </Suspense>
          <Suspense fallback={<PanelSkeleton label="Loading sales" />}>
            <CaseSalesPanelServer caseId={shell.id} />
          </Suspense>
          <Suspense fallback={<PanelSkeleton label="Loading financials" />}>
            <CaseFinancialsPanelServer caseId={shell.id} />
          </Suspense>
          <Suspense fallback={<PanelSkeleton label="Loading schedule" />}>
            <CaseWorkspaceSecondary id={shell.id} />
          </Suspense>
        </div>

        <div className="space-y-6">
          {shell.service && isDriverLicenseServiceSlug(shell.service.slug) ? (
            <CaseDriverLicenseFollowUpPanel
              caseId={shell.id}
              clientId={shell.userId}
              serviceName={serviceName}
            />
          ) : null}
          <Suspense fallback={<PanelSkeleton label="Loading actions" />}>
            <CaseActionsColumn id={shell.id} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
