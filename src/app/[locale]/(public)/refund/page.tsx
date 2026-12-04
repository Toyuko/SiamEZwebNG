import { setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/sections/PageHero";
import { buildPageMetadata } from "@/lib/seo/metadata";
import { site } from "@/config/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return buildPageMetadata({
    locale,
    path: "/refund",
    title: "Refund Policy",
    description:
      "SiamEZ refunds payments when we are unable to provide the agreed service. Customer-initiated cancellations and changes of mind are non-refundable, subject to applicable law.",
  });
}

type Section = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

function RefundSections({ sections }: { sections: Section[] }) {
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

export default async function RefundPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isThai = locale === "th";
  const lastUpdated = isThai ? "4 ธันวาคม 2026" : "December 4, 2026";

  const sectionsEn: Section[] = [
    {
      heading: "Refund Eligibility",
      paragraphs: [
        "SiamEZ operates a service-based business where staff, administrative resources, appointments, and third-party arrangements are allocated in advance to fulfil customer bookings.",
        "Refunds are only considered in circumstances where SiamEZ is unable to provide the service that the customer has paid for.",
        "This policy applies once a booking is confirmed or a service is purchased. Please review it carefully before you confirm and pay.",
      ],
    },
    {
      heading: "Customer Cancellations and Withdrawals",
      paragraphs: [
        "Once a customer confirms a booking or purchases a service, the customer is committing to the agreed service.",
        "If a customer subsequently decides to cancel, withdraw, change their mind, or no longer wishes to proceed, payments are non-refundable.",
        "This applies even if the service has not yet reached its final stage, as SiamEZ may have already allocated staff, reserved appointments, performed administrative work, or committed resources to the booking.",
      ],
      bullets: [
        "Customer-initiated cancellations of a confirmed booking or service are non-refundable.",
        "Changes of mind, decisions not to proceed, or no longer requiring the service do not entitle the customer to a refund.",
        "Once resources, staff, appointments, or administrative arrangements have been allocated, customer cancellations remain non-refundable.",
      ],
    },
    {
      heading: "Failure to Provide Service",
      paragraphs: [
        "If SiamEZ is unable to deliver the agreed service due to circumstances within its responsibility, the customer may be eligible for a refund for the service that was not provided.",
        "Where only part of a multi-stage engagement has not been delivered by SiamEZ, any refund consideration relates only to the portion of the service that SiamEZ failed to provide.",
      ],
    },
    {
      heading: "Partially Completed Services",
      paragraphs: [
        "Where work has already commenced, no refund will be provided for work already performed or resources already committed.",
        "Refunds are not assessed as a percentage of remaining work or as an automatic entitlement simply because a customer cancels before a later stage begins.",
      ],
    },
    {
      heading: "Government and Third-Party Expenses",
      paragraphs: [
        "Government fees, official charges, external service fees, and other third-party payments already made on behalf of the customer cannot be refunded by SiamEZ.",
      ],
    },
    {
      heading: "Customer Responsibilities",
      paragraphs: [
        "Customers are responsible for providing accurate information, submitting the required documents, meeting eligibility requirements, and attending scheduled appointments.",
        "If a service cannot proceed because the customer fails to provide the required documents, provides incorrect information, does not meet the requirements, or fails to attend scheduled appointments, no refund will be provided.",
        "Failure to fulfil these responsibilities does not automatically entitle the customer to a refund.",
      ],
    },
    {
      heading: "Legal Requirements",
      paragraphs: [
        "Nothing in this Refund Policy limits any mandatory rights you may have under applicable Thai consumer protection laws or other mandatory legal requirements.",
        "Where the law requires a refund or other remedy, SiamEZ will comply with those requirements.",
      ],
    },
    {
      heading: "Contact",
      paragraphs: [
        `Questions about this Refund Policy or a specific booking: ${site.email} · ${site.phone}.`,
        `Postal: ${site.legal.companyName}, ${site.address.full}.`,
      ],
    },
  ];

  const sectionsTh: Section[] = [
    {
      heading: "เงื่อนไขการคืนเงิน",
      paragraphs: [
        "SiamEZ เป็นธุรกิจที่ให้บริการ โดยมีการจัดสรรพนักงาน ทรัพยากรด้านธุรการ นัดหมาย และการประสานงานกับบุคคลที่สามล่วงหน้า เพื่อดำเนินการตามการจองของลูกค้า",
        "การคืนเงินจะพิจารณาเฉพาะในกรณีที่ SiamEZ ไม่สามารถให้บริการตามที่ลูกค้าได้ชำระเงินไว้",
        "นโยบายนี้มีผลเมื่อมีการยืนยันการจองหรือซื้อบริการแล้ว โปรดอ่านอย่างละเอียดก่อนยืนยันและชำระเงิน",
      ],
    },
    {
      heading: "การยกเลิกและการถอนตัวโดยลูกค้า",
      paragraphs: [
        "เมื่อลูกค้ายืนยันการจองหรือซื้อบริการแล้ว ถือว่าลูกค้าได้ตกลงรับบริการตามที่ระบุ",
        "หากลูกค้าตัดสินใจยกเลิก ถอนตัว เปลี่ยนใจ หรือไม่ประสงค์จะดำเนินการต่อ การชำระเงินจะไม่สามารถขอคืนได้",
        "หลักการนี้ใช้แม้บริการยังไม่ถึงขั้นตอนสุดท้าย เนื่องจาก SiamEZ อาจได้จัดสรรพนักงาน จองนัดหมาย ดำเนินการด้านธุรการ หรือผูกพันทรัพยากรไว้กับการจองนั้นแล้ว",
      ],
      bullets: [
        "การยกเลิกการจองหรือบริการที่ยืนยันแล้วโดยลูกค้า ไม่สามารถขอคืนเงินได้",
        "การเปลี่ยนใจ การตัดสินใจไม่ดำเนินการต่อ หรือไม่ต้องการบริการอีกต่อไป ไม่ทำให้ลูกค้ามีสิทธิได้รับเงินคืน",
        "เมื่อได้จัดสรรทรัพยากร พนักงาน นัดหมาย หรือการดำเนินการด้านธุรการแล้ว การยกเลิกโดยลูกค้ายังคงไม่สามารถขอคืนเงินได้",
      ],
    },
    {
      heading: "กรณีที่ SiamEZ ไม่สามารถให้บริการได้",
      paragraphs: [
        "หาก SiamEZ ไม่สามารถให้บริการตามที่ตกลงได้ อันเนื่องมาจากเหตุที่อยู่ในความรับผิดชอบของ SiamEZ ลูกค้าอาจมีสิทธิได้รับเงินคืนสำหรับบริการที่ไม่ได้จัดให้",
        "ในกรณีที่เป็นบริการหลายขั้นตอนและ SiamEZ ไม่ได้จัดให้เพียงบางส่วน การพิจารณาคืนเงินจะเกี่ยวข้องเฉพาะส่วนที่ SiamEZ ไม่สามารถให้บริการได้เท่านั้น",
      ],
    },
    {
      heading: "บริการที่ดำเนินการไปแล้วบางส่วน",
      paragraphs: [
        "หากงานได้เริ่มดำเนินการแล้ว จะไม่มีการคืนเงินสำหรับงานที่ได้ทำไปแล้ว หรือทรัพยากรที่ได้จัดสรรไปแล้ว",
        "การคืนเงินจะไม่ถูกประเมินเป็นเปอร์เซ็นต์ของงานที่เหลือ และไม่ถือเป็นสิทธิอัตโนมัติเพียงเพราะลูกค้ายกเลิกก่อนถึงขั้นตอนถัดไป",
      ],
    },
    {
      heading: "ค่าธรรมเนียมหน่วยงานรัฐและค่าใช้จ่ายบุคคลที่สาม",
      paragraphs: [
        "ค่าธรรมเนียมหน่วยงานรัฐ ค่าใช้จ่ายทางการ ค่าบริการภายนอก และการชำระเงินแก่บุคคลที่สามที่ได้จ่ายแทนลูกค้าไปแล้ว ไม่สามารถขอคืนจาก SiamEZ ได้",
      ],
    },
    {
      heading: "ความรับผิดชอบของลูกค้า",
      paragraphs: [
        "ลูกค้ามีหน้าที่ให้ข้อมูลที่ถูกต้อง ส่งเอกสารที่จำเป็น มีคุณสมบัติตามเงื่อนไข และเข้าร่วมตามนัดหมายที่กำหนด",
        "หากบริการไม่สามารถดำเนินการต่อได้เพราะลูกค้าไม่ส่งเอกสารที่จำเป็น ให้ข้อมูลไม่ถูกต้อง ไม่มีคุณสมบัติตามเงื่อนไข หรือไม่มาตามนัด จะไม่มีการคืนเงิน",
        "การไม่ปฏิบัติตามความรับผิดชอบเหล่านี้ไม่ได้ทำให้ลูกค้ามีสิทธิได้รับเงินคืนโดยอัตโนมัติ",
      ],
    },
    {
      heading: "ข้อกำหนดทางกฎหมาย",
      paragraphs: [
        "นโยบายการคืนเงินนี้ไม่มีผลจำกัดสิทธิใด ๆ ที่กฎหมายคุ้มครองผู้บริโภคของประเทศไทยหรือกฎหมายบังคับอื่นกำหนดไว้",
        "ในกรณีที่กฎหมายกำหนดให้ต้องคืนเงินหรือเยียวยาอย่างอื่น SiamEZ จะปฏิบัติตามข้อกำหนดดังกล่าว",
      ],
    },
    {
      heading: "ติดต่อเรา",
      paragraphs: [
        `สอบถามเกี่ยวกับนโยบายการคืนเงินหรือการจองเฉพาะรายการ: ${site.email} · ${site.phone}`,
        `ไปรษณีย์: ${site.legal.companyName}, ${site.address.full}`,
      ],
    },
  ];

  return (
    <>
      <PageHero
        title={isThai ? "นโยบายการคืนเงิน" : "Refund Policy"}
        description={
          isThai
            ? "คืนเงินเมื่อ SiamEZ ไม่สามารถให้บริการตามที่ตกลง — การยกเลิกโดยลูกค้าไม่สามารถขอคืนเงินได้"
            : "Refunds apply when SiamEZ cannot deliver the agreed service. Customer cancellations are non-refundable."
        }
      />
      <section className="container mx-auto max-w-4xl space-y-6 px-4 py-12 text-sm leading-7 text-foreground sm:py-16">
        <p className="text-muted-foreground">
          {isThai ? `อัปเดตล่าสุด: ${lastUpdated}` : `Last updated: ${lastUpdated}`}
        </p>

        <RefundSections sections={isThai ? sectionsTh : sectionsEn} />

        <p>
          <a
            href={`/${locale}/terms`}
            className="font-medium text-siam-blue hover:underline"
          >
            {isThai ? "ข้อกำหนดการให้บริการ" : "Terms of Service"}
          </a>
          {" · "}
          <a
            href={`/${locale}/contact`}
            className="font-medium text-siam-blue hover:underline"
          >
            {isThai ? "ติดต่อเรา" : "Contact us"}
          </a>
        </p>
      </section>
    </>
  );
}
