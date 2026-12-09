import { getTranslations } from "next-intl/server";

/**
 * WCAG 2.4.1 "Bypass Blocks": first focusable element on the page, visible only
 * on keyboard focus. Pair with `id="main-content"` + `tabIndex={-1}` on <main>.
 */
export async function SkipLink() {
  const t = await getTranslations("common");
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-siam-blue focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-siam-blue"
    >
      {t("skipToContent")}
    </a>
  );
}
