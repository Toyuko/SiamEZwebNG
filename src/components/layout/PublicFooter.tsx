/**
 * ⚠️ FOOTER DESIGN IS LOCKED - DO NOT MODIFY ⚠️
 *
 * This footer design is locked and must not be changed.
 * The design specifications are:
 * - Dark blue background (bg-siam-blue-dark) with white text
 * - 4-column grid layout (responsive)
 * - Columns: Branding, Contact, Quick Links, Legal
 * - Social media: Facebook, Instagram, LinkedIn, YouTube
 *
 * Owner-approved non-visual changes (2026-12-10, AUDIT.md §4): rendered as a server
 * component (click tracking lives in the TrackedContactLink island), so the footer
 * no longer hydrates on every page; column headings are h2 (were h4, skipping levels);
 * copyright no longer prints "Ltd.."; social icons have 44px hit areas.
 *
 * If you need to restore the original design:
 * git checkout HEAD -- src/components/layout/PublicFooter.tsx
 *
 * See .cursor/rules/footer-protection.mdc for full protection rules.
 */

import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { Mail, Phone, MessageCircle, Facebook, Instagram, Linkedin, Youtube } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { site } from "@/config/site";
import { TrackedContactLink } from "@/components/seo/TrackedContactLink";

const footerQuickLinks = [
  { href: "/services" },
  { href: "/about" },
  { href: "/gallery" },
  { href: "/testimonials" },
  { href: "/contact" },
] as const;

const footerLegal = [
  { href: "/terms", key: "termsOfService" as const },
  { href: "/privacy", key: "privacyPolicy" as const },
  { href: "/refund", key: "refundPolicy" as const },
  { href: "/partner", key: "partnerProgram" as const },
] as const;

export async function PublicFooter() {
  const [t, tNav, tSite] = await Promise.all([
    getTranslations("footer"),
    getTranslations("nav"),
    getTranslations("site"),
  ]);

  const quickLinkLabels = [tNav("services"), tNav("about"), tNav("gallery"), tNav("testimonials"), tNav("contact")];

  return (
    <footer className="border-t border-gray-200 bg-siam-blue-dark text-white">
      <div className="container mx-auto px-4 py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link href="/" className="inline-block">
              <Image
                src="/images/logo-240.webp"
                alt={site.name}
                width={100}
                height={36}
                className="h-8 w-auto brightness-0 invert opacity-95"
              />
            </Link>
            <p className="text-sm leading-relaxed text-white/85">
              {tSite("tagline")}. {tSite("taglineFull")}
            </p>
            <div className="flex flex-wrap gap-1">
              <a
                href={site.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Facebook"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <Facebook className="h-5 w-5" aria-hidden />
              </a>
              <a
                href={site.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <Instagram className="h-5 w-5" aria-hidden />
              </a>
              <a
                href={site.social.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <Linkedin className="h-5 w-5" aria-hidden />
              </a>
              <a
                href={site.social.youtube}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="YouTube"
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <Youtube className="h-5 w-5" aria-hidden />
              </a>
              {site.social.tiktok && (
                <a
                  href={site.social.tiktok}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
                >
                  <svg
                    aria-hidden
                    className="h-5 w-5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                  </svg>
                </a>
              )}
              <TrackedContactLink
                href="https://api.whatsapp.com/send/?phone=66643438768&text&type=phone_number&app_absent=0"
                target="_blank"
                rel="noopener noreferrer"
                ariaLabel="WhatsApp"
                event="whatsapp_clicked"
                source="footer"
                includeHref={false}
                className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <MessageCircle className="h-5 w-5" aria-hidden />
              </TrackedContactLink>
            </div>
          </div>
          <div>
            <h2 className="mb-4 text-base font-semibold text-white">{t("contact")}</h2>
            <ul className="space-y-3">
              <li>
                <TrackedContactLink
                  href={`mailto:${site.email}`}
                  event="email_clicked"
                  source="footer"
                  includeHref={false}
                  className="flex items-center gap-2 text-sm text-white/85 transition hover:text-siam-yellow"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden />
                  {site.email}
                </TrackedContactLink>
              </li>
              <li>
                <TrackedContactLink
                  href={`tel:${site.phone.replace(/\s/g, "")}`}
                  event="phone_clicked"
                  source="footer"
                  includeHref={false}
                  className="flex items-center gap-2 text-sm text-white/85 transition hover:text-siam-yellow"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden />
                  {site.phone}
                </TrackedContactLink>
              </li>
              <li>
                <TrackedContactLink
                  href={site.lineUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  event="line_clicked"
                  source="footer"
                  includeHref={false}
                  className="flex items-center gap-2 text-sm text-white/85 transition hover:text-siam-yellow"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden />
                  LINE: {site.line}
                </TrackedContactLink>
              </li>
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-base font-semibold text-white">{t("quickLinks")}</h2>
            <ul className="space-y-2">
              {footerQuickLinks.map((link, i) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-white/85 transition hover:text-siam-yellow"
                  >
                    {quickLinkLabels[i]}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-4 text-base font-semibold text-white">{t("legal")}</h2>
            <ul className="space-y-2">
              {footerLegal.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-white/85 transition hover:text-siam-yellow"
                  >
                    {t(link.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-white/20 pt-8 text-center text-sm text-white/70">
          {/* companyName already ends in "Ltd." — no extra period (was "Ltd.."). */}
          © {new Date().getFullYear()} {site.legal.companyName} {tSite("allRightsReserved")}
        </div>
      </div>
    </footer>
  );
}
