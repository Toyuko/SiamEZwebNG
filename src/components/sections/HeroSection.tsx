import { Link } from "@/i18n/navigation";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { AskSiamEzButton } from "@/components/ai/AskSiamEzButton";
import { site } from "@/config/site";

/** Must stay in sync with `.hero-slide` animation duration in `globals.css` (15s). */
const HERO_SLIDESHOW_DURATION_S = 15;

/** Keep the slideshow short: 10 full-bleed layers (~1.5MB) dominated LCP/bandwidth. */
const heroSlideshowImages = [
  "/images/gallery/hero-home/hero-01.png",
  "/images/gallery/hero-home/hero-03.png",
  "/images/gallery/hero-home/hero-07.png",
];

type HeroCta = {
  label: string;
  href: string;
  /** Open in a new tab (WhatsApp / LINE / external). */
  external?: boolean;
};

interface HeroSectionProps {
  /** Optional overrides; defaults to site tagline and standard headline */
  badge?: string;
  headline?: string;
  subline?: string;
  primaryCta?: HeroCta;
  /** Secondary CTA — prefer WhatsApp / contact over competing product funnels. */
  secondaryCta?: HeroCta;
  /** Opens the AI Concierge chat (tertiary; less prominent than Book / WhatsApp). */
  askCta?: { label: string; prompt?: string };
  showLogo?: boolean;
  className?: string;
}

function HeroCtaLink({
  cta,
  children,
}: {
  cta: HeroCta;
  children: React.ReactNode;
}) {
  if (cta.external) {
    return (
      <a href={cta.href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    );
  }
  return <Link href={cta.href}>{children}</Link>;
}

export function HeroSection({
  badge = "Professional Thai Services",
  headline = "Expert Thai Services",
  subline = "Your trusted partner for marriage registration, translations, driver's licenses, police clearance, and more",
  primaryCta = { label: "Get Started", href: "/contact" },
  secondaryCta = { label: "Learn More", href: "/services" },
  askCta,
  showLogo = true,
  className = "",
}: HeroSectionProps) {
  return (
    <section
      className={`relative overflow-hidden bg-gradient-to-br from-siam-blue via-siam-blue-light/90 to-siam-blue text-white ${className}`}
    >
      <div className="pointer-events-none absolute inset-0">
        {heroSlideshowImages.map((src, index) => (
          <div
            key={src}
            className="hero-slide absolute inset-0"
            style={{
              animationDelay: `${(index * HERO_SLIDESHOW_DURATION_S) / heroSlideshowImages.length}s`,
            }}
          >
            <Image
              src={src}
              alt={index === 0 ? `${site.name} — Thailand services` : ""}
              fill
              sizes="100vw"
              className="object-cover contrast-110 saturate-125 brightness-95"
              priority={index === 0}
            />
          </div>
        ))}
        <div className="absolute inset-0 bg-siam-blue/50" />
        <div className="absolute inset-0 bg-gradient-to-br from-siam-blue/62 via-siam-blue-light/50 to-siam-blue/62" />
      </div>

      <div className="container relative mx-auto px-4 py-12 sm:py-16 md:py-20 lg:py-24">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl lg:max-w-2xl">
            {badge && (
              <span
                className="inline-block rounded-full bg-siam-yellow/20 px-4 py-1.5 text-sm font-medium text-siam-yellow opacity-0 animate-fade-in-up"
                style={{ animationDelay: "0.1s" }}
              >
                {badge}
              </span>
            )}
            <h1
              className="mt-4 text-display-lg font-bold leading-tight tracking-tight text-white opacity-0 animate-fade-in-up"
              style={{ animationDelay: "0.2s" }}
            >
              {headline}
            </h1>
            <p
              className="mt-4 text-lg leading-relaxed text-white/90 sm:text-xl opacity-0 animate-fade-in-up"
              style={{ animationDelay: "0.35s" }}
            >
              {subline}
            </p>
            <div
              className="mt-6 flex flex-wrap gap-3 sm:mt-8 sm:gap-4 opacity-0 animate-fade-in-up"
              style={{ animationDelay: "0.5s" }}
            >
              <Button
                asChild
                size="lg"
                variant="primary"
                className="min-w-[140px] text-siam-blue-dark"
              >
                <HeroCtaLink cta={primaryCta}>{primaryCta.label}</HeroCtaLink>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-w-[140px] border-white/70 text-white hover:bg-white/10 hover:text-white"
              >
                <HeroCtaLink cta={secondaryCta}>{secondaryCta.label}</HeroCtaLink>
              </Button>
              {askCta ? (
                <AskSiamEzButton
                  label={askCta.label}
                  prompt={askCta.prompt}
                  size="lg"
                  variant="outline"
                  className="min-w-[140px] border-white/40 text-white/90 hover:bg-white/10 hover:text-white"
                />
              ) : null}
            </div>
          </div>
          {showLogo && (
            <div
              className="relative hidden shrink-0 opacity-0 animate-slide-in-right lg:block lg:w-72 xl:w-80"
              style={{ animationDelay: "0.3s" }}
            >
              <div className="absolute inset-0 -z-10 rounded-3xl bg-white/10 backdrop-blur-sm shadow-2xl" />
              <div className="absolute inset-0 -z-10 rounded-3xl bg-gradient-to-br from-white/20 to-white/5" />
              <Image
                src="/images/logo-640.webp"
                alt={site.name}
                width={320}
                height={280}
                className="relative object-contain drop-shadow-[0_0_20px_rgba(255,255,255,0.3)] brightness-110 contrast-110"
                priority
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
