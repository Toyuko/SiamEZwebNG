import { setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/sections/PageHero";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { site } from "@/config/site";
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
    path: "/terms",
    title: isThai ? "ข้อกำหนดการให้บริการ" : "Terms of Service",
    description: isThai
      ? "ข้อกำหนดการให้บริการของเว็บไซต์ SiamEZ และการขอใช้บริการในประเทศไทย"
      : "Terms of service for the SiamEZ website and professional service requests in Thailand.",
  });
}

type Section = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

function TermsSections({ sections }: { sections: Section[] }) {
  return (
    <div className="space-y-8">
      {sections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">{section.heading}</h2>
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{paragraph}</p>
          ))}
          {section.bullets && section.bullets.length > 0 ? (
            <ul className="list-disc space-y-1 pl-5">
              {section.bullets.map((item) => (
                <li key={item.slice(0, 48)}>{item}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isThai = locale === "th";
  const lastUpdated = isThai ? "6 เมษายน 2026" : "April 6, 2026";

  const sectionsEn: Section[] = [
    {
      heading: "1. Agreement to these terms",
      paragraphs: [
        `By using ${site.name} websites, customer portal, booking flows, and related apps (the “Services”), you agree to these Terms of Service. If you disagree, please stop using the Services.`,
        `The Services are operated by ${site.legal.companyName}, located at ${site.address.full}. Contact: ${site.email} · ${site.phone}.`,
      ],
    },
    {
      heading: "2. What SiamEZ provides",
      paragraphs: [
        "SiamEZ provides professional assistance for life and administrative needs in Thailand, including (without limitation) driver's licence support, vehicle registration, marriage registration coordination, certified translation, visa guidance, and related concierge services.",
        "Content on this site is for general information. Service availability, timelines, and pricing may change. A booking, quote, or invoice confirms the specific scope for your case.",
      ],
    },
    {
      heading: "3. Independent private company",
      paragraphs: [
        "SiamEZ operates as an independent private company and is not affiliated with, endorsed by, or an official channel of Thai government agencies, embassies, or the Ministry of Foreign Affairs.",
        "Government decisions, appointment slots, and official fees remain outside our control. We coordinate and support; we do not replace government authority.",
      ],
    },
    {
      heading: "4. Accounts, bookings, and documents",
      paragraphs: [
        "You are responsible for providing accurate information and lawful documents. Uploading forged or altered documents may result in refusal of service and reporting where required by law.",
      ],
      bullets: [
        "Keep login credentials confidential.",
        "Only upload documents you are authorised to share.",
        "Pay applicable service fees according to the checkout or invoice instructions.",
        "Government fees (for example DLT, MFA, Amphur) are usually separate unless a quote states otherwise.",
      ],
    },
    {
      heading: "5. Payments, cancellations, and refunds",
      paragraphs: [
        "Payment terms are shown at booking or on your invoice. Card payments may be processed by a third-party provider such as Stripe.",
        `Refund eligibility is described in our Refund Policy at ${site.legal.refundUrl}.`,
      ],
    },
    {
      heading: "6. Acceptable use",
      paragraphs: [
        "You may not misuse the Services, attempt unauthorised access, scrape private data, spam, or use the platform for illegal activity.",
      ],
    },
    {
      heading: "7. Limitation of liability",
      paragraphs: [
        "To the fullest extent permitted by law, SiamEZ is not liable for indirect, incidental, or consequential damages arising from use of the Services, government delays, or third-party actions outside our reasonable control.",
        "Our total liability for a paid engagement is limited to the service fees you paid to SiamEZ for that engagement, excluding government fees paid to authorities.",
      ],
    },
    {
      heading: "8. Privacy",
      paragraphs: [
        `How we handle personal data is described in our Privacy Policy at ${site.legal.privacyUrl}.`,
      ],
    },
    {
      heading: "9. Changes",
      paragraphs: [
        "We may update these terms from time to time. The “Last updated” date at the top of this page will change when we do. Continued use after changes means you accept the updated terms.",
      ],
    },
    {
      heading: "10. Contact",
      paragraphs: [
        `Questions about these terms: ${site.email} · ${site.phone} · LINE ${site.line}.`,
      ],
    },
  ];

  const sectionsTh: Section[] = [
    {
      heading: "1. การยอมรับข้อกำหนด",
      paragraphs: [
        `การใช้เว็บไซต์ พอร์ทัลลูกค้า การจอง และแอปที่เกี่ยวข้องของ ${site.name} (“บริการ”) ถือว่าคุณยอมรับข้อกำหนดเหล่านี้ หากไม่เห็นด้วยโปรดหยุดใช้งาน`,
        `บริการดำเนินการโดย ${site.legal.companyName} ที่อยู่ ${site.address.full} ติดต่อ: ${site.email} · ${site.phone}`,
      ],
    },
    {
      heading: "2. สิ่งที่ SiamEZ ให้บริการ",
      paragraphs: [
        "SiamEZ ให้ความช่วยเหลือด้านชีวิตและการดำเนินการในไทย รวมถึงใบขับขี่ จดทะเบียนรถ จดทะเบียนสมรส แปลเอกสาร คำแนะนำวีซ่า และบริการคอนเซียร์จที่เกี่ยวข้อง",
        "ข้อมูลบนเว็บไซต์มีวัตถุประสงค์เพื่อให้ข้อมูลทั่วไป บริการ ระยะเวลา และราคาอาจเปลี่ยนแปลง การจอง ใบเสนอราคา หรือใบแจ้งหนี้จะยืนยันขอบเขตงานของเคสคุณ",
      ],
    },
    {
      heading: "3. บริษัทเอกชนอิสระ",
      paragraphs: [
        "SiamEZ เป็นบริษัทเอกชนอิสระ และไม่มีความเกี่ยวข้องหรือได้รับการรับรองจากหน่วยงานราชการไทย สถานทูต หรือกระทรวงการต่างประเทศ",
        "การตัดสินใจของหน่วยงานราชการ คิวนัดหมาย และค่าธรรมเนียมทางการอยู่นอกเหนือการควบคุมของเรา เราประสานงานและสนับสนุน ไม่ใช่หน่วยงานรัฐ",
      ],
    },
    {
      heading: "4. บัญชี การจอง และเอกสาร",
      paragraphs: [
        "คุณรับผิดชอบในการให้ข้อมูลและเอกสารที่ถูกต้องตามกฎหมาย การอัปโหลดเอกสารปลอมหรือแก้ไขอาจถูกปฏิเสธบริการและรายงานตามกฎหมายหากจำเป็น",
      ],
      bullets: [
        "เก็บข้อมูลเข้าสู่ระบบเป็นความลับ",
        "อัปโหลดเฉพาะเอกสารที่คุณมีสิทธิ์แชร์",
        "ชำระค่าบริการตามที่ระบุในขั้นตอนชำระเงินหรือใบแจ้งหนี้",
        "ค่าธรรมเนียมราชการ (เช่น DLT, MFA, อำเภอ) มักคิดแยก เว้นแต่ใบเสนอราคาจะระบุไว้",
      ],
    },
    {
      heading: "5. การชำระเงิน การยกเลิก และคืนเงิน",
      paragraphs: [
        "เงื่อนไขการชำระเงินแสดงตอนจองหรือบนใบแจ้งหนี้ การชำระด้วยบัตรอาจผ่านผู้ให้บริการภายนอก เช่น Stripe",
        `เงื่อนไขการคืนเงินดูได้ที่นโยบายคืนเงิน ${site.legal.refundUrl}`,
      ],
    },
    {
      heading: "6. การใช้งานที่ยอมรับได้",
      paragraphs: [
        "ห้ามใช้บริการในทางที่ผิด พยายามเข้าถึงโดยไม่ได้รับอนุญาต ดึงข้อมูลส่วนตัว สแปม หรือใช้เพื่อกิจกรรมผิดกฎหมาย",
      ],
    },
    {
      heading: "7. ข้อจำกัดความรับผิด",
      paragraphs: [
        "ภายใต้ขอบเขตที่กฎหมายอนุญาต SiamEZ ไม่รับผิดต่อความเสียหายทางอ้อม บังเอิญ หรือสืบเนื่องจากการใช้บริการ ความล่าช้าของหน่วยงานรัฐ หรือการกระทำของบุคคลภายนอกที่อยู่นอกการควบคุมตามสมควร",
        "ความรับผิดรวมสำหรับงานที่ชำระเงินแล้วจำกัดอยู่ที่ค่าบริการที่คุณชำระให้ SiamEZ สำหรับงานนั้น โดยไม่รวมค่าธรรมเนียมราชการ",
      ],
    },
    {
      heading: "8. ความเป็นส่วนตัว",
      paragraphs: [
        `การจัดการข้อมูลส่วนบุคคลอธิบายไว้ในนโยบายความเป็นส่วนตัวที่ ${site.legal.privacyUrl}`,
      ],
    },
    {
      heading: "9. การเปลี่ยนแปลง",
      paragraphs: [
        "เราอาจอัปเดตข้อกำหนดเป็นครั้งคราว วันที่ “อัปเดตล่าสุด” จะเปลี่ยนเมื่อมีการแก้ไข การใช้งานต่อหลังการเปลี่ยนแปลงถือว่าคุณยอมรับข้อกำหนดที่อัปเดต",
      ],
    },
    {
      heading: "10. ติดต่อ",
      paragraphs: [
        `สอบถามเกี่ยวกับข้อกำหนด: ${site.email} · ${site.phone} · LINE ${site.line}`,
      ],
    },
  ];

  return (
    <>
      <PageHero
        title={isThai ? "ข้อกำหนดการให้บริการ" : "Terms of Service"}
        description={
          isThai
            ? "ข้อกำหนดทั่วไปสำหรับการใช้งานเว็บไซต์ SiamEZ และการส่งคำขอบริการ"
            : "General terms for using the SiamEZ website and submitting service requests."
        }
      />
      <section className="container mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-7 text-foreground sm:py-16">
        <p className="text-muted-foreground">
          {isThai ? "อัปเดตล่าสุด" : "Last updated"}: {lastUpdated}
        </p>
        <TermsSections sections={isThai ? sectionsTh : sectionsEn} />
        <p>
          <Link href="/privacy" className="text-siam-blue hover:underline">
            {isThai ? "นโยบายความเป็นส่วนตัว" : "Privacy Policy"}
          </Link>
          {" · "}
          <Link href="/refund" className="text-siam-blue hover:underline">
            {isThai ? "นโยบายคืนเงิน" : "Refund Policy"}
          </Link>
          {" · "}
          <Link href="/contact" className="text-siam-blue hover:underline">
            {isThai ? "ติดต่อเรา" : "Contact"}
          </Link>
        </p>
      </section>
    </>
  );
}
