import { setRequestLocale } from "next-intl/server";
import { LicenceApplyForm } from "@/components/licence/LicenceApplyForm";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isThai = locale === "th";
  return buildPageMetadata({
    locale,
    path: "/driving-licence/apply",
    title: isThai
      ? "สมัครใบขับขี่ไทยออนไลน์สำหรับชาวต่างชาติ"
      : "Apply for a Thai Driving Licence Online",
    description: isThai
      ? "เริ่มคำขอใบขับขี่ไทยกับ SiamEZ ออนไลน์ — แปลงใบต่างประเทศ ต่ออายุ ใบใหม่ และ IDP พร้อมผู้ประสานงานสองภาษาในกรุงเทพฯ"
      : "Start your Thai driving licence application with SiamEZ online — conversion, renewal, new licences, and IDP support with bilingual coordinators in Bangkok.",
    keywords: [
      "Thai driving licence for foreigners",
      "Thailand driving licence service",
      "Convert foreign driving licence Thailand",
      "Thai driving licence renewal",
      "International driving permit Thailand",
    ],
  });
}

export default async function LicenceApplyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LicenceApplyForm locale={locale} />;
}
