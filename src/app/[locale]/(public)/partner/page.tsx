import { setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/sections/PageHero";
import { site } from "@/config/site";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { JsonLdScript } from "@/components/seo/JsonLd";
import { breadcrumbListJsonLd, webPageJsonLd } from "@/lib/seo/jsonld";
import { canonicalUrl } from "@/lib/seo/urls";
import { Link } from "@/i18n/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isThai = locale === "th";
  return buildPageMetadata({
    locale,
    path: "/partner",
    title: isThai ? "โปรแกรมพันธมิตร SiamEZ" : "SiamEZ Partner Program",
    description: isThai
      ? "ร่วมเป็นพันธมิตรกับ SiamEZ สำหรับการแนะนำลูกค้าและการร่วมให้บริการในประเทศไทย ทั้งใบขับขี่ จดทะเบียนสมรส แปลเอกสาร และบริการอื่นๆ อีกมากมาย สมัครได้เลยวันนี้"
      : "Partner with SiamEZ for client referrals and service collaborations in Thailand: driver's licence, marriage registration, translation and more. Apply today.",
  });
}

export default async function PartnerPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isThai = locale === "th";
  const title = isThai ? "โปรแกรมพันธมิตร" : "Partner Program";
  const description = isThai
    ? "ร่วมงานกับ SiamEZ สำหรับการแนะนำลูกค้าและความร่วมมือทางธุรกิจ"
    : "Collaborate with SiamEZ on referrals and service partnerships.";

  return (
    <>
      <JsonLdScript
        data={[
          webPageJsonLd({
            url: canonicalUrl(locale, "/partner"),
            name: title,
            description,
            locale,
          }),
          breadcrumbListJsonLd([
            { name: "SiamEZ", url: canonicalUrl(locale, "") },
            { name: title, url: canonicalUrl(locale, "/partner") },
          ]),
        ]}
      />
      <PageHero title={title} description={description} />
      <section className="container mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-7 text-foreground sm:py-16">
        <h2 className="text-lg font-semibold">
          {isThai ? "พันธมิตรแบบใดที่เราเปิดรับ" : "Who this program is for"}
        </h2>
        <p>
          {isThai
            ? "เรายินดีร่วมงานกับบริษัท ที่ปรึกษาอพยพ บริษัทอสังหา ตัวแทนประกัน และที่ปรึกษาที่ต้องการส่งต่อบริการให้ลูกค้าชาวต่างชาติในประเทศไทย"
            : "We welcome collaboration with businesses, relocation advisors, real-estate firms, insurance agents, and consultants who refer foreign clients needing support in Thailand."}
        </p>
        <h2 className="text-lg font-semibold">
          {isThai ? "บริการที่มักถูกแนะนำ" : "Services partners commonly refer"}
        </h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <Link href="/services/driver-license" className="text-siam-blue hover:underline dark:text-siam-blue-on-dark">
              {isThai ? "ใบขับขี่ไทยสำหรับชาวต่างชาติ" : "Thai driver's licence for foreigners"}
            </Link>
          </li>
          <li>
            <Link href="/services/marriage-registration" className="text-siam-blue hover:underline dark:text-siam-blue-on-dark">
              {isThai ? "จดทะเบียนสมรสในไทย" : "Marriage registration in Thailand"}
            </Link>
          </li>
          <li>
            <Link href="/services/translation-services" className="text-siam-blue hover:underline dark:text-siam-blue-on-dark">
              {isThai ? "แปลเอกสารรับรองและรับรอง MFA" : "Certified translation and MFA legalization"}
            </Link>
          </li>
          <li>
            <Link href="/services/vehicle-registration" className="text-siam-blue hover:underline dark:text-siam-blue-on-dark">
              {isThai ? "จดทะเบียนรถและการหารถ" : "Vehicle registration and vehicle finder"}
            </Link>
          </li>
        </ul>
        <h2 className="text-lg font-semibold">
          {isThai ? "รูปแบบความร่วมมือ" : "How partnerships work"}
        </h2>
        <p>
          {isThai
            ? "ทีมงานสามารถจัดแพ็กเกจร่วม แผนค่าตอบแทน และขั้นตอนการทำงานที่ชัดเจนตามลักษณะความร่วมมือ โดยไม่เปิดเผยข้อมูลลูกค้าโดยไม่ได้รับอนุญาต"
            : "Our team can define collaboration scope, referral terms, and service workflows for your use case. Client information is only shared with consent."}
        </p>
        <p>
          {isThai
            ? `ติดต่อเราเพื่อคุยรายละเอียดได้ที่ ${site.email} หรือ LINE ${site.line}`
            : `Contact us at ${site.email} or LINE ${site.line} to discuss partnership details.`}
        </p>
        <p>
          <Link href="/contact" className="font-semibold text-siam-blue hover:underline dark:text-siam-blue-on-dark">
            {isThai ? "ไปที่หน้าติดต่อ" : "Go to the contact page"}
          </Link>
        </p>
      </section>
    </>
  );
}
