"use client";

import { Suspense, useState, useEffect } from "react";
import { LazyAiConciergeShell } from "@/components/ai";
import { PortalSidebar } from "@/components/layout/PortalSidebar";
import { PortalTopBar } from "@/components/portal/PortalTopBar";
import { usePathname } from "@/i18n/navigation";
import { isChatwootConfigured } from "@/lib/chatwoot";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import type { SessionUser } from "@/lib/auth";

export function PortalLayoutClient({
  children,
  user,
  showConcierge = true,
  showDirectory = false,
}: {
  children: React.ReactNode;
  user: SessionUser;
  showConcierge?: boolean;
  showDirectory?: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const t = useTranslations("portal");

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  return (
    <div className="flex h-screen overflow-hidden lg:flex-row">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed left-0 top-0 z-50 h-screen w-64 transform transition-transform duration-300 lg:relative lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <Suspense
          fallback={
            <aside className="flex h-screen w-64 shrink-0 flex-col bg-siam-navy" />
          }
        >
          <PortalSidebar
            isFreelancer={user.role === "freelancer"}
            isCompany={user.role === "company"}
            showDirectory={showDirectory}
            showAskSiamEz={showConcierge}
          />
        </Suspense>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden lg:ml-0">
        <div className="flex h-14 items-center gap-4 border-b border-[#DCE6F5] bg-white px-4 lg:hidden dark:border-gray-800 dark:bg-gray-900">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
          <span className="text-sm font-semibold text-siam-ink dark:text-white">
            SiamEZ
          </span>
        </div>

        <PortalTopBar
          userName={user.name || user.email}
          userRole={
            user.role === "freelancer"
              ? t("roleFreelancer")
              : user.role === "company"
                ? t("roleCompany")
                : t("roleCustomer")
          }
          userAvatar={user.image ?? undefined}
        />

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto bg-[#F4F8FF] p-4 focus:outline-none md:p-6 lg:p-8 dark:bg-gray-950">
          {children}
        </main>
      </div>
      {showConcierge ? (
        <LazyAiConciergeShell
          placement={isChatwootConfigured() ? "stacked" : "default"}
        />
      ) : null}
    </div>
  );
}
