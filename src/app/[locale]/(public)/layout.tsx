import { LazyAiConciergeShell } from "@/components/ai/LazyAiConciergeShell";
import { PublicHeaderWithAuth } from "@/components/layout/PublicHeaderWithAuth";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { isChatwootConfigured } from "@/lib/chatwoot";
import { getConciergeSettings } from "@/lib/concierge-settings";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { SkipLink } from "@/components/ui/skip-link";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, flagEnabled] = await Promise.all([
    getConciergeSettings(),
    isFeatureEnabled("concierge_enabled"),
  ]);
  const showConcierge = settings.enabled && flagEnabled;
  // Sit above Chatwoot when the live-chat bubble shares the bottom-right corner.
  const conciergePlacement = isChatwootConfigured() ? "stacked" : "default";

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <PublicHeaderWithAuth />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <PublicFooter />
      {showConcierge ? <LazyAiConciergeShell placement={conciergePlacement} /> : null}
    </div>
  );
}
