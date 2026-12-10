import Script from "next/script";
import { getGtmId } from "@/lib/gtm";

/**
 * Pages whose URL path contains a secret access token (licence upload links,
 * licence tracking links, saved job links). Third-party tags must not load there,
 * or the token is sent to Google as page_location (audit 2026-12, finding PRIV-02).
 * Kept as a source string because it is inlined into the GTM bootstrap script.
 */
export const TOKEN_PATH_PATTERN_SOURCE =
  "^/(?:en|th)/(?:licence-upload|driving-licence/track|jobs/saved)/[^/]+";

function envId(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

/**
 * Initializes `dataLayer` so `trackEvent()` always has a sink.
 * Loads GTM (default GTM-T6C7CWGM) as a native head script unless disabled.
 * Loads gtag GA4/Ads only when GTM is NOT loaded, to avoid duplicate tags.
 */
export function AnalyticsScripts() {
  const gtmId = getGtmId();
  const gaId = envId("NEXT_PUBLIC_GA_MEASUREMENT_ID");
  const adsId = envId("NEXT_PUBLIC_GOOGLE_ADS_ID");

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];`,
        }}
      />
      {gtmId ? (
        // lazyOnload (not afterInteractive): GTM + its GA4/Ads tags blocked the main
        // thread ~450-800 ms on throttled mobile and delayed the hero paint. Tags still
        // fire on every page, just after the load event (audit 2026-12-10). Container
        // configuration and the dataLayer contract are unchanged.
        <Script id="siamez-gtm" strategy="lazyOnload">
          {`if(!new RegExp(${JSON.stringify(TOKEN_PATH_PATTERN_SOURCE)}).test(location.pathname))(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      ) : null}
      {!gtmId && gaId ? (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="siamez-gtag" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}if(!new RegExp(${JSON.stringify(TOKEN_PATH_PATTERN_SOURCE)}).test(location.pathname)){gtag('js',new Date());gtag('config','${gaId}');${adsId ? `gtag('config','${adsId}');` : ""}}`}
          </Script>
        </>
      ) : null}
    </>
  );
}

export function GtmNoscript() {
  const gtmId = getGtmId();
  if (!gtmId) return null;
  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
