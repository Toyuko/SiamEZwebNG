import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { getServiceBySlug, publicPriceAmountForSlug } from "@/data-access/service";
import { ServiceDetailHero } from "@/components/sections/ServiceDetailHero";
import { ServiceDetailTabs } from "@/components/sections/ServiceDetailTabs";
import { ServiceDetailSidebar } from "@/components/sections/ServiceDetailSidebar";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";
import { serviceDisplayNames, serviceShortDescriptions, serviceSlugs, serviceThumbnailImages, serviceThumbnailObjectPosition } from "@/config/services";
import type { ServiceSlug } from "@/config/services";
import { MarriageRegistrationSections } from "@/components/sections/MarriageRegistrationSections";
import { DriverLicenseExtras } from "@/components/sections/DriverLicenseExtras";
import { VehicleFinderCtas } from "@/components/sections/VehicleFinderCtas";
import { buildDriverLicenseServiceContent } from "@/lib/driver-license-service";
import { buildEventPlanningServiceContent } from "@/lib/event-planning-service";
import { buildTeacherSupportServiceContent } from "@/lib/teacher-support-service";
import { TeacherSupportSections } from "@/components/sections/TeacherSupportSections";
import { TeacherSupportHeroActions } from "@/components/sections/TeacherSupportHeroActions";
import { EventPlanningVenueSections } from "@/components/sections/EventPlanningVenueSections";
import { RedDoorVenueGallery } from "@/components/sections/RedDoorVenueGallery";
import { PublicImage } from "@/components/ui/public-image";
import { buildPageMetadata, clampDescription } from "@/lib/seo/metadata";
import { getServiceSeo } from "@/lib/seo/service-seo";
import { JsonLdScript } from "@/components/seo/JsonLd";
import { ServicePageExtras } from "@/components/seo/ServicePageExtras";
import { ConversionBeacon } from "@/components/seo/ConversionBeacon";
import { breadcrumbListJsonLd, serviceJsonLd, webPageJsonLd } from "@/lib/seo/jsonld";
import { canonicalUrl } from "@/lib/seo/urls";
import { site } from "@/config/site";
import { MobileBookBar, MobileBookBarSpacer } from "@/components/home/MobileBookBar";
import { getServiceContent, type ServiceDetailContent } from "@/config/service-content";


export function generateStaticParams() {
  return serviceSlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug, locale } = await params;
  const seo = getServiceSeo(slug, locale);
  const service = await getServiceBySlug(slug).catch(() => null);
  const t = await getTranslations("services");
  const poster = serviceThumbnailImages[slug as ServiceSlug];

  if (seo) {
    return buildPageMetadata({
      locale,
      path: `/services/${slug}`,
      title: seo.title,
      description: seo.description,
      ogImage: poster,
    });
  }

  if (slug === "driver-license") {
    const tDl = await getTranslations({ locale, namespace: "driverLicensePage" });
    const title = service?.name ?? serviceDisplayNames["driver-license"];
    return buildPageMetadata({
      locale,
      path: `/services/${slug}`,
      title,
      description: tDl("metaDescription"),
      ogImage: poster,
    });
  }

  if (slug === "event-planning-venue-services") {
    const tEv = await getTranslations({ locale, namespace: "eventPlanningVenuePage" });
    return buildPageMetadata({
      locale,
      path: `/services/${slug}`,
      title: tEv("heroTitle"),
      description: tEv("metaDescription"),
      ogImage: poster,
    });
  }

  if (!service) {
    const displayName = serviceDisplayNames[slug as ServiceSlug];
    if (!displayName) return { title: t("serviceMetaTitle") };
    return buildPageMetadata({
      locale,
      path: `/services/${slug}`,
      title: displayName,
      description: serviceShortDescriptions[slug as ServiceSlug] || "",
      ogImage: poster,
    });
  }

  return buildPageMetadata({
    locale,
    path: `/services/${slug}`,
    title: service.name,
    description: clampDescription(service.shortDescription ?? service.description),
    ogImage: poster,
  });
}


export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  
  // Validate slug exists in config
  if (!serviceSlugs.includes(slug as ServiceSlug)) {
    notFound();
  }
  
  const [service, t, tCommon, tDriverLicense, tEventPlanning, tTeacher, tSeo, tNav] = await Promise.all([
    getServiceBySlug(slug).catch(() => null),
    getTranslations("services"),
    getTranslations("common"),
    slug === "driver-license"
      ? getTranslations({ locale, namespace: "driverLicensePage" })
      : Promise.resolve(null),
    slug === "event-planning-venue-services"
      ? getTranslations({ locale, namespace: "eventPlanningVenuePage" })
      : Promise.resolve(null),
    slug === "teacher-support"
      ? getTranslations({ locale, namespace: "teacherSupportPage" })
      : Promise.resolve(null),
    getTranslations("seo"),
    getTranslations("nav"),
  ]);
  // Breadcrumb label for /services: the short nav label ("Services"), not the
  // services page hero headline that `services.title` holds.
  const servicesCrumb = tNav("services");

  const content: ServiceDetailContent = tEventPlanning
    ? buildEventPlanningServiceContent(tEventPlanning)
    : tDriverLicense
      ? buildDriverLicenseServiceContent(tDriverLicense)
      : tTeacher
        ? buildTeacherSupportServiceContent(tTeacher)
        : getServiceContent(slug);
  const displayName =
    tTeacher?.("name") ?? (serviceDisplayNames[slug as ServiceSlug] || service?.name || slug);
  const poster = serviceThumbnailImages[slug as ServiceSlug];

  // Create fallback service object if database unavailable
  // Basic package from siam-ez.com; formatCurrency divides by 100 (satang).
  // Driver license, vehicle registration, and vehicle finder do not publish a starting price.
  const defaultPrice = slug === "marriage-registration" ? 850000 : null;

  const serviceData = service
    ? {
        ...service,
        priceAmount: publicPriceAmountForSlug(slug, service.priceAmount ?? defaultPrice),
      }
    : {
        name: displayName,
        shortDescription: serviceShortDescriptions[slug as ServiceSlug] || null,
        description: content.overview,
        priceAmount: publicPriceAmountForSlug(slug, defaultPrice),
        priceCurrency: "THB" as const,
        slug,
      };

  // Breadcrumbs
  const breadcrumbs = [
    { label: tCommon("home") || "Home", href: "/" },
    { label: servicesCrumb, href: "/services" },
    { label: displayName, href: `/services/${slug}` },
  ];

  const vehicleRegistrationMediaTab =
    content.galleryVideoSrc || (content.galleryImages && content.galleryImages.length > 0) ? (
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {content.galleryTitle ?? "Recent registrations"}
          </h2>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {content.galleryDescription ??
              (content.galleryVideoSrc
                ? "Short clip from our Bangkok registration work, plus photos of real customers we have helped with car and motorcycle registration."
                : "Photos from real customers we have helped with car and motorcycle registration in Bangkok.")}
          </p>
        </div>
        {content.galleryVideoSrc ? (
          <div className="flex justify-center overflow-hidden rounded-lg border border-gray-200 bg-black shadow-sm dark:border-gray-700">
            <video
              className="aspect-[9/16] h-auto max-h-[70vh] w-full max-w-md object-contain"
              controls
              playsInline
              preload="metadata"
              poster={content.galleryImages?.[0]?.src}
              aria-label={
                content.galleryVideoAriaLabel ??
                "SiamEZ vehicle registration services — recent registrations video"
              }
            >
              <source src={content.galleryVideoSrc} type="video/mp4" />
            </video>
          </div>
        ) : null}
        {(content.galleryImages?.length ?? 0) > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {(content.galleryImages ?? []).map((img, idx) => (
              <figure
                key={`${img.src}-${idx}`}
                className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50 shadow-sm dark:border-gray-700 dark:bg-gray-800/50"
              >
                <PublicImage
                  src={img.src}
                  alt={img.alt}
                  width={img.width}
                  height={img.height}
                  className="h-auto w-full object-cover"
                />
              </figure>
            ))}
          </div>
        ) : null}
      </div>
    ) : undefined;

  const serviceMediaTab =
    slug === "event-planning-venue-services" ? <RedDoorVenueGallery /> : vehicleRegistrationMediaTab;

  const resolvedMediaTabLabel =
    slug === "event-planning-venue-services" && tEventPlanning
      ? tEventPlanning("galleryTabLabel")
      : vehicleRegistrationMediaTab
        ? t("mediaTab")
        : undefined;

  const seo = getServiceSeo(slug, locale);
  const pageUrl = canonicalUrl(locale, `/services/${slug}`);
  const heroTitle =
    slug === "event-planning-venue-services" && tEventPlanning
      ? tEventPlanning("heroTitle")
      : seo?.h1 || serviceData.name;

  return (
    <>
      <ConversionBeacon event="service_viewed" payload={{ slug, locale }} />
      <JsonLdScript
        data={[
          webPageJsonLd({
            url: pageUrl,
            name: seo?.title ?? displayName,
            description: seo?.description ?? content.overview,
            locale,
          }),
          serviceJsonLd({
            name: displayName,
            description: seo?.description ?? content.overview,
            url: pageUrl,
            priceAmount: serviceData.priceAmount,
            priceCurrency: serviceData.priceCurrency,
          }),
          breadcrumbListJsonLd([
            { name: tCommon("home") || "Home", url: canonicalUrl(locale, "") },
            { name: servicesCrumb, url: canonicalUrl(locale, "/services") },
            { name: displayName, url: pageUrl },
          ]),
        ]}
      />
      <ServiceDetailHero
        title={heroTitle}
        subtitle={content.subtitle}
        breadcrumbs={breadcrumbs}
        imageUrl={poster}
        imagePosition={serviceThumbnailObjectPosition[slug as ServiceSlug]}
        showPremiumTag={slug === "marriage-registration"}
        badge={
          tDriverLicense
            ? tDriverLicense("heroBadge")
            : tEventPlanning
              ? tEventPlanning("heroBadge")
              : undefined
        }
        actions={
          tTeacher ? (
            <TeacherSupportHeroActions bookLabel={tTeacher("heroBookCta")} lineLabel={tTeacher("lineCta")} />
          ) : undefined
        }
      />

      <div className="bg-white dark:bg-gray-900">
        <div className="container mx-auto px-4 py-8 lg:grid lg:grid-cols-3 lg:gap-8 lg:px-6">
          {/* Main Content */}
          <div className="lg:col-span-2">
            <ServiceDetailTabs
              tabLabels={{
                overview: t("overview"),
                requirements: t("requirements"),
                process: t("processSteps"),
                documents: t("requiredDocuments"),
              }}
              media={serviceMediaTab}
              mediaTabLabel={resolvedMediaTabLabel}
              overview={
                <div className="space-y-8">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                      {locale === "th" ? "ภาพรวมบริการ" : "Service Overview"}
                    </h2>
                    <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-gray-700 dark:text-gray-300">
                      {content.overview}
                    </p>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {content.features.map((feature, idx) => {
                      const Icon = feature.icon;
                      return (
                        <Card key={idx} className="border-0 bg-gray-50 shadow-sm dark:bg-gray-800/50">
                          <CardContent className="p-6">
                            <div className="flex items-start gap-4">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-siam-blue text-white">
                                <Icon className="h-6 w-6" />
                              </div>
                              <div>
                                <h3 className="font-bold text-gray-900 dark:text-gray-100">{feature.title}</h3>
                                <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{feature.description}</p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                  {slug === "driver-license" ? <DriverLicenseExtras /> : null}
                  {slug === "car-motorbike-finder-selling-service" ? <VehicleFinderCtas /> : null}
                  {tTeacher ? <TeacherSupportSections /> : null}
                  {slug === "event-planning-venue-services" ? (
                    <EventPlanningVenueSections locale={locale} />
                  ) : null}
                  {content.pricingSections && content.pricingSections.length > 0 ? (
                    <div className="space-y-10 border-t border-gray-200 pt-10 dark:border-gray-700">
                      <div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                          {locale === "th" ? "ค่าบริการ" : "Service fees"}
                        </h2>
                        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                          {locale === "th"
                            ? "อัตราค่าบริการชัดเจน ค่าธรรมเนียมหน่วยงานราชการคิดแยก"
                            : "Transparent service rates. DLT government fees are separate."}
                        </p>
                      </div>
                      {content.pricingSections.map((section, sIdx) => (
                        <div key={sIdx}>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{section.title}</h3>
                          <ul className="mt-4 divide-y divide-gray-200 rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                            {section.rows.map((row, rIdx) => (
                              <li
                                key={rIdx}
                                className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <span className="text-gray-700 dark:text-gray-300">{row.label}</span>
                                <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                                  {row.price}
                                </span>
                              </li>
                            ))}
                          </ul>
                          {section.vehicleRequirements ? (
                            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
                              <span className="font-medium text-gray-800 dark:text-gray-200">Vehicle requirements: </span>
                              {section.vehicleRequirements}
                            </p>
                          ) : null}
                          {section.footnote ? (
                            <p className="mt-2 text-sm text-gray-500 dark:text-gray-500">{section.footnote}</p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {content.additionalServicesTable && content.additionalServicesTable.length > 0 ? (
                    <div className="space-y-4 border-t border-gray-200 pt-10 dark:border-gray-700">
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Additional services</h2>
                      <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                        <table className="w-full min-w-[280px] text-left text-sm">
                          <thead className="bg-gray-50 dark:bg-gray-800/80">
                            <tr>
                              <th className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">Service</th>
                              <th className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">Price</th>
                              <th className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {content.additionalServicesTable.map((row, i) => (
                              <tr key={i} className="bg-white dark:bg-gray-900/40">
                                <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{row.service}</td>
                                <td className="px-4 py-3 font-medium tabular-nums text-gray-900 dark:text-gray-100">
                                  {row.price}
                                </td>
                                <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{row.notes}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
                  {content.legalDisclaimer ? (
                    <p className="border-t border-gray-200 pt-8 text-sm italic text-gray-500 dark:border-gray-700 dark:text-gray-500">
                      {content.legalDisclaimer}
                    </p>
                  ) : null}
                </div>
              }
              requirements={
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {tTeacher?.("requirementsHeading") ?? "Requirements"}
                  </h2>
                  <ul className="space-y-4">
                    {content.requirements.map((req, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />
                        <span className="text-base text-gray-700 dark:text-gray-300">{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              }
              process={
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {tTeacher?.("howItWorksTitle") ?? "Process Steps"}
                  </h2>
                  <div className="space-y-6">
                    {content.processSteps.map((step, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-siam-blue text-base font-semibold text-white">
                          {idx + 1}
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900 dark:text-gray-100">{step.title}</h3>
                          <p className="mt-1 text-base text-gray-700 dark:text-gray-300">{step.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              }
              documents={
                <div className="space-y-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                    {tTeacher?.("documentsHeading") ?? "Required Documents"}
                  </h2>
                  <Card className="border-0 bg-gray-50 shadow-sm dark:bg-gray-800/50">
                    <CardContent className="p-6">
                      <div className="grid gap-8 sm:grid-cols-2">
                        <div>
                          <div className="mb-4 flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-siam-blue/10 text-siam-blue dark:bg-siam-blue/20">
                              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                              </svg>
                            </div>
                            <h3 className="font-semibold text-siam-blue dark:text-siam-blue-light">
                              {tTeacher?.("documentsTeacherHeading") ?? "For the Foreigner"}
                            </h3>
                          </div>
                          <ul className="space-y-3">
                            {content.documents.foreigner.map((doc, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-base text-gray-700 dark:text-gray-300">
                                <span className="text-gray-400 dark:text-gray-500 font-semibold">›</span>
                                <span>{doc}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        {content.documents.thaiPartner && (
                          <div>
                            <div className="mb-4 flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-siam-blue/10 text-siam-blue dark:bg-siam-blue/20">
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                              </div>
                              <h3 className="font-semibold text-siam-blue dark:text-siam-blue-light">
                                {tTeacher?.("documentsSchoolHeading") ?? "For the Thai Partner"}
                              </h3>
                            </div>
                            <ul className="space-y-3">
                              {content.documents.thaiPartner.map((doc, idx) => (
                                <li key={idx} className="flex items-start gap-2 text-base text-gray-700 dark:text-gray-300">
                                  <span className="text-gray-400 dark:text-gray-500 font-semibold">›</span>
                                  <span>{doc}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              }
            />

            {slug === "marriage-registration" ? <MarriageRegistrationSections /> : null}

            {seo ? (
              <ServicePageExtras
                locale={locale}
                slug={slug}
                audience={seo.audience}
                areaServed={seo.areaServed}
                relatedSlugs={seo.relatedSlugs}
                relatedPaths={seo.relatedPaths}
                faqs={seo.faqs}
                showFaq={slug !== "marriage-registration"}
                labels={{
                  whoFor: tSeo("whoFor"),
                  whereAvailable: tSeo("whereAvailable"),
                  related: tSeo("relatedServices"),
                  faq: tSeo("faqTitle"),
                  conciergeTitle: tTeacher?.("finalCtaTitle") ?? tSeo("conciergeCtaTitle"),
                  conciergeBody: tTeacher?.("finalCtaBody") ?? tSeo("conciergeCtaBody"),
                  conciergeButton: tSeo("conciergeCtaButton"),
                  bookRelated: t("bookThisService"),
                  lineCta: tTeacher?.("lineCta") ?? `LINE ${site.line}`,
                }}
              />
            ) : null}

            {tTeacher ? (
              <p className="mt-8 text-sm text-gray-600 dark:text-gray-400">{tTeacher("disclaimer")}</p>
            ) : null}
          </div>

          {/* Sidebar */}
          <div className="mt-8 lg:mt-0">
            <ServiceDetailSidebar
              priceAmount={serviceData.priceAmount}
              priceCurrency={serviceData.priceCurrency ?? "THB"}
              processingTime={content.processingTime}
              visaDuration={content.visaDuration}
              serviceSlug={serviceData.slug}
              showBestValue={slug === "marriage-registration"}
              helpDescription={
                slug === "marriage-registration"
                  ? t("marriageHelpBlurb")
                  : slug === "vehicle-registration"
                    ? t("vehicleRegistrationHelpBlurb")
                    : slug === "driver-license"
                      ? t("driverLicenseHelpBlurb")
                      : slug === "translation-services" || slug === "basic-translation"
                        ? t("translationHelpBlurb")
                        : slug === "police-clearance"
                          ? t("policeClearanceHelpBlurb")
                          : slug === "car-motorbike-finder-selling-service"
                            ? t("vehicleFinderHelpBlurb")
                            : tTeacher
                              ? tTeacher("helpBlurb")
                              : t("defaultHelpBlurb")
              }
            />
          </div>
        </div>
      </div>

      {/* Mobile: keep Book + LINE in reach on the highest-intent pages. */}
      <MobileBookBarSpacer />
      <MobileBookBar
        label={t("bookThisService")}
        href={`/book/${serviceData.slug}`}
        source="service"
        slug={serviceData.slug}
      />
    </>
  );
}
