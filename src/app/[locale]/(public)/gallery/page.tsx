import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { PageHero } from "@/components/sections/PageHero";
import { PhotoGallery } from "@/components/sections/PhotoGallery";
import { DisclaimerBanner } from "@/components/sections/DisclaimerBanner";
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
  const t = await getTranslations({ locale, namespace: "gallery" });
  return buildPageMetadata({
    locale,
    path: "/gallery",
    title: t("metaTitle"),
    description: t("metaDescription"),
  });
}

export default async function GalleryPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, tDisclaimer] = await Promise.all([
    getTranslations("gallery"),
    getTranslations("disclaimer"),
  ]);

  const tNav = await getTranslations("nav");
  return (
    <>
      <JsonLdScript
        data={[
          breadcrumbListJsonLd([
            { name: tNav("home"), url: canonicalUrl(locale, "") },
            { name: tNav("gallery"), url: canonicalUrl(locale, "/gallery") },
          ]),
        ]}
      />
      <PageHero
        title={t("title")}
        description={t("description")}
      />
      <PhotoGallery />
      <DisclaimerBanner text={tDisclaimer("text")} />
    </>
  );
}
