import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/sections/PageHero";
import { BuyVehicleForm } from "@/components/vehicle-intake/BuyVehicleForm";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { JsonLdScript } from "@/components/seo/JsonLd";
import { breadcrumbListJsonLd } from "@/lib/seo/jsonld";
import { canonicalUrl } from "@/lib/seo/urls";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "vehicleIntake" });
  return buildPageMetadata({
    locale,
    path: "/vehicle/buy",
    title: t("buyMetaTitle"),
    description: t("buyMetaDescription"),
  });
}

export default async function BuyVehiclePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("vehicleIntake");
  const tNav = await getTranslations("nav");
  return (
    <>
      <JsonLdScript
        data={[
          breadcrumbListJsonLd([
            { name: tNav("home"), url: canonicalUrl(locale, "") },
            { name: t("metaTitle"), url: canonicalUrl(locale, "/vehicle") },
            { name: t("buyMetaTitle"), url: canonicalUrl(locale, "/vehicle/buy") },
          ]),
        ]}
      />
      <PageHero title={t("buyTitle")} description={t("buyBlurb")} />
      <section className="container mx-auto px-4 py-8 sm:py-12">
        <Suspense>
          <BuyVehicleForm />
        </Suspense>
      </section>
    </>
  );
}
