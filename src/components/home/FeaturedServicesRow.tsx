import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { cardImageSrc } from "@/lib/images/optimized";

export type FeaturedServiceCard = {
  slug: string;
  name: string;
  description: string;
  thumbnailImage?: string | null;
  priceAmount?: number | null;
  priceCurrency?: string | null;
};

type FeaturedServicesRowProps = {
  title: string;
  subtitle: string;
  viewAllLabel: string;
  learnMoreLabel: string;
  fromLabel: string;
  services: FeaturedServiceCard[];
};

/**
 * Each card is one link to the service page (which has its own "Book" CTA).
 * Cards used to carry "Book Now" + "Learn More" buttons each, which put eight
 * competing actions in one section (audit 2026-12-10, D1). The section's single
 * primary action is the booking promo panel beside it.
 */
export function FeaturedServicesRow({
  title,
  subtitle,
  viewAllLabel,
  learnMoreLabel,
  fromLabel,
  services,
}: FeaturedServicesRowProps) {
  const learnMore = learnMoreLabel.replace(/[→›»]/g, "").trim();

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-siam-ink sm:text-3xl">{title}</h2>
          <p className="mt-1 text-siam-ink-muted">{subtitle}</p>
        </div>
        <Link
          href="/services"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-siam-blue hover:text-siam-blue-mid"
        >
          {viewAllLabel}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2">
        {services.slice(0, 4).map((service) => (
          <li key={service.slug}>
            <Link
              href={`/services/${service.slug}`}
              className="group flex h-full flex-col overflow-hidden rounded-siam-xl border border-siam-surface-pale bg-white shadow-soft transition-all duration-premium hover:-translate-y-0.5 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-siam-blue focus-visible:ring-offset-2"
            >
              <div className="relative h-36 w-full bg-siam-surface">
                {service.thumbnailImage ? (
                  <Image
                    src={cardImageSrc(service.thumbnailImage)}
                    // The card's heading names the service; the photo is decorative.
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 40vw"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="font-bold text-siam-ink">{service.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-siam-ink-muted">
                  {service.description}
                </p>
                {service.priceAmount != null ? (
                  <p className="mt-2 text-sm font-semibold text-siam-blue">
                    {fromLabel}{" "}
                    {formatCurrency(service.priceAmount, service.priceCurrency ?? "THB")}
                  </p>
                ) : null}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-siam-blue group-hover:text-siam-blue-mid">
                  {learnMore}
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
