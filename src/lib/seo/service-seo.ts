import type { ServiceSlug } from "@/config/services";
import { serviceDisplayNames } from "@/config/services";

export type LocalizedCopy = { en: string; th: string };

export type ServiceFaq = {
  question: LocalizedCopy;
  answer: LocalizedCopy;
};

export type ServiceSeo = {
  slug: ServiceSlug;
  /** Title without `| SiamEZ` (layout template appends it). */
  title: LocalizedCopy;
  description: LocalizedCopy;
  /** Visible H1 if different from the service name. */
  h1?: LocalizedCopy;
  audience: LocalizedCopy;
  areaServed: LocalizedCopy;
  relatedSlugs: ServiceSlug[];
  /** Extra public paths (e.g. /sales) linked from this service. */
  relatedPaths?: Array<{ href: string; label: LocalizedCopy }>;
  faqs: ServiceFaq[];
};

function pick(copy: LocalizedCopy, locale: string): string {
  return locale === "th" ? copy.th : copy.en;
}

export const serviceSeoBySlug: Record<ServiceSlug, ServiceSeo> = {
  "driver-license": {
    slug: "driver-license",
    title: {
      en: "Thai Driver's License Service in Thailand",
      th: "บริการใบขับขี่ไทยในประเทศไทย",
    },
    description: {
      en: "Get a Thai driver's license with SiamEZ: conversion, renewal, new car or motorcycle licenses and IDP. Bilingual Bangkok coordinators guide you through DLT.",
      th: "ทำใบขับขี่ไทยกับ SiamEZ: แปลงใบขับขี่ต่างประเทศ ต่ออายุ ทำใบใหม่รถยนต์/มอเตอร์ไซค์ และ IDP ผู้ประสานงานสองภาษาในกรุงเทพฯ ช่วยเตรียมเอกสารและพาไป DLT จนเสร็จ",
    },
    audience: {
      en: "Foreigners, expats, and residents in Thailand who need a Thai driver's license — including first-time applicants, conversions of a foreign license, renewals, and International Driving Permits.",
      th: "ชาวต่างชาติ ชาวต่างถิ่น และผู้พักอาศัยในไทยที่ต้องการใบขับขี่ไทย รวมถึงผู้สมัครครั้งแรก แปลงใบต่างประเทศ ต่ออายุ และ IDP",
    },
    areaServed: {
      en: "Coordinated in Bangkok with bilingual support. Customers across Thailand can start online and complete DLT steps with our team.",
      th: "ประสานงานในกรุงเทพฯ พร้อมบริการสองภาษา ลูกค้าทั่วไทยเริ่มจองออนไลน์และดำเนินการที่ DLT กับทีมเราได้",
    },
    relatedSlugs: ["vehicle-registration", "car-motorbike-finder-selling-service"],
    relatedPaths: [
      { href: "/driving-licence/apply", label: { en: "Start online licence application", th: "เริ่มสมัครใบขับขี่ออนไลน์" } },
      { href: "/directory", label: { en: "Find DLT and government offices", th: "ค้นหา DLT และสำนักงานราชการ" } },
    ],
    faqs: [
      {
        question: {
          en: "Can foreigners get a Thai driver's license?",
          th: "ชาวต่างชาติทำใบขับขี่ไทยได้หรือไม่?",
        },
        answer: {
          en: "Yes. SiamEZ helps foreigners convert a valid foreign license, apply for a new car or motorcycle license, renew, or obtain an IDP under current DLT rules. You will need a passport, visa evidence, a medical certificate, and proof of address.",
          th: "ได้ SiamEZ ช่วยชาวต่างชาติแปลงใบขับขี่ต่างประเทศ สมัครใหม่ ต่ออายุ หรือขอ IDP ตามกฎ DLT โดยต้องมีพาสปอร์ต หลักฐานวีซ่า ใบรับรองแพทย์ และหลักฐานที่อยู่",
        },
      },
      {
        question: {
          en: "How long does a Thai driver's license take with SiamEZ?",
          th: "ใช้เวลานานแค่ไหนในการทำใบขับขี่ไทยกับ SiamEZ?",
        },
        answer: {
          en: "Most cases take 1–3 business days depending on the service (conversion, new license, or renewal) and DLT appointment availability. Fast-track options are available where the office allows.",
          th: "ส่วนใหญ่ใช้เวลา 1–3 วันทำการ ขึ้นกับประเภทบริการและคิว DLT มีตัวเลือกเร่งด่วนตามที่สำนักงานอนุญาต",
        },
      },
      {
        question: {
          en: "Where is the driver's license service provided?",
          th: "บริการใบขับขี่ให้ที่ไหน?",
        },
        answer: {
          en: "SiamEZ coordinates driver's license work in Bangkok. You can book online from anywhere in Thailand and we guide you through documents, medical checks, and the DLT visit.",
          th: "SiamEZ ประสานงานใบขับขี่ในกรุงเทพฯ จองออนไลน์จากที่ไหนในไทยก็ได้ แล้วเราจะพาเตรียมเอกสาร ตรวจสุขภาพ และเข้า DLT",
        },
      },
      {
        question: {
          en: "Can SiamEZ help with a residential certificate for a Thai driver's license?",
          th: "SiamEZ ช่วยเรื่องหนังสือรับรองที่อยู่สำหรับใบขับขี่ไทยได้หรือไม่?",
        },
        answer: {
          en: "Yes. A residential certificate is offered as an optional add-on when you need proof of address for your DLT application. Ask your coordinator when you book conversion, renewal, or a new licence.",
          th: "ได้ หนังสือรับรองที่อยู่เป็นบริการเสริมเมื่อต้องการหลักฐานที่อยู่สำหรับยื่น DLT แจ้งผู้ประสานงานตอนจองแปลงใบ ต่ออายุ หรือใบใหม่",
        },
      },
      {
        question: {
          en: "What is the difference between converting a foreign licence and getting a new Thai licence?",
          th: "แปลงใบต่างประเทศกับทำใบขับขี่ไทยใหม่ต่างกันอย่างไร?",
        },
        answer: {
          en: "Conversion is for applicants with a valid foreign licence that DLT can recognise. A new licence path is used when you do not convert, and usually includes more training or exam steps. Your coordinator confirms which path fits your documents before you pay.",
          th: "การแปลงใบใช้เมื่อมีใบต่างประเทศที่ DLT รับรองได้ ส่วนใบใหม่ใช้เมื่อไม่แปลง และมักมีขั้นตอนเรียนหรือสอบเพิ่ม ผู้ประสานงานยืนยันเส้นทางที่เหมาะกับเอกสารของคุณก่อนชำระเงิน",
        },
      },
    ],
  },
  "vehicle-registration": {
    slug: "vehicle-registration",
    title: {
      en: "Vehicle Registration Service in Thailand",
      th: "บริการจดทะเบียนรถในประเทศไทย",
    },
    description: {
      en: "Car and motorcycle registration in Bangkok: SiamEZ picks up at your home and goes to the DLT for you. Transfers, renewals, same-day BKK plates where eligible.",
      th: "จดทะเบียนรถยนต์และมอเตอร์ไซค์ในกรุงเทพฯ กับ SiamEZ รับรถถึงบ้านและไป DLT แทนคุณ รับโอนกรรมสิทธิ์ ต่อภาษี และป้าย กทม. วันเดียวตามสิทธิ์ ไม่ต้องต่อคิวเอง",
    },
    audience: {
      en: "Anyone buying, selling, or transferring a car or motorcycle in Thailand who wants DLT registration, plates, or tax renewal handled without the queue.",
      th: "ผู้ที่ซื้อ ขาย หรือโอนรถยนต์/มอเตอร์ไซค์ในไทย และต้องการให้ช่วยจดทะเบียน ป้าย หรือต่อภาษีโดยไม่ต้องต่อคิวเอง",
    },
    areaServed: {
      en: "Bangkok DLT offices for BKK plates, with document support for customers elsewhere in Thailand.",
      th: "สำนักงาน DLT กรุงเทพสำหรับป้าย กทม. พร้อมช่วยเอกสารสำหรับลูกค้าในจังหวัดอื่น",
    },
    relatedSlugs: ["driver-license", "car-motorbike-finder-selling-service"],
    relatedPaths: [
      { href: "/vehicle", label: { en: "Buy or sell a vehicle intake", th: "แบบฟอร์มซื้อหรือขายรถ" } },
      { href: "/sales", label: { en: "Browse vehicles for sale", th: "ดูรถขาย" } },
    ],
    faqs: [
      {
        question: {
          en: "Can SiamEZ register a car or motorcycle in Bangkok in one day?",
          th: "SiamEZ จดทะเบียนรถในกรุงเทพวันเดียวได้หรือไม่?",
        },
        answer: {
          en: "Bangkok (BKK) plates can often be completed the same day when documents are complete. Transfers, renewals, and out-of-province plates may take longer. We confirm the timeline after reviewing your vehicle book and ID.",
          th: "ป้าย กทม. มักทำวันเดียวได้ถ้าเอกสารครบ การโอน ต่อภาษี หรือป้ายต่างจังหวัดอาจนานกว่า เราจะยืนยันระยะเวลาหลังตรวจเล่มรถและบัตร/พาสปอร์ต",
        },
      },
      {
        question: {
          en: "What documents are needed for vehicle registration in Thailand?",
          th: "จดทะเบียนรถในไทยต้องใช้เอกสารอะไร?",
        },
        answer: {
          en: "Typically the vehicle book, your ID or passport, and the sale contract or transfer documents. We give you a checklist when you book.",
          th: "โดยทั่วไปใช้เล่มทะเบียนรถ บัตรประชาชนหรือพาสปอร์ต และสัญญาซื้อขายหรือเอกสารโอน เราจะส่งเช็กลิสต์เมื่อคุณจอง",
        },
      },
      {
        question: {
          en: "Do I have to go to the DLT myself?",
          th: "ต้องไปกรมการขนส่งทางบกด้วยตัวเองหรือไม่?",
        },
        answer: {
          en: "No. We pick up your car or motorcycle at your home, go to the DLT on your behalf, and return the vehicle when registration is complete.",
          th: "ไม่ต้อง เรารับรถยนต์หรือมอเตอร์ไซค์ถึงบ้าน ไปดำเนินการที่ DLT แทนคุณ และนำรถกลับเมื่อจดทะเบียนเสร็จ",
        },
      },
      {
        question: {
          en: "Can foreigners transfer motorcycle or car ownership in Thailand with SiamEZ?",
          th: "ชาวต่างชาติโอนรถมอเตอร์ไซค์หรือรถยนต์ในไทยกับ SiamEZ ได้หรือไม่?",
        },
        answer: {
          en: "Yes. Ownership transfers are a common request. Share the vehicle book and buyer/seller IDs so we can confirm eligibility, Bangkok plate timing, and any extra documents before pickup.",
          th: "ได้ การโอนเป็นคำขอที่พบบ่อย ส่งเล่มรถและบัตร/พาสปอร์ตผู้ซื้อ-ผู้ขาย แล้วเราจะยืนยันสิทธิ์ ระยะเวลาป้าย กทม. และเอกสารเพิ่มก่อนไปรับรถ",
        },
      },
    ],
  },
  "visa-services": {
    slug: "visa-services",
    title: {
      en: "Visa Services in Thailand",
      th: "บริการวีซ่าในประเทศไทย",
    },
    description: {
      en: "Visa applications, extensions and immigration guidance in Thailand. SiamEZ helps foreigners and expats prepare documents and stay compliant. Book online today.",
      th: "ยื่นวีซ่า ต่ออายุวีซ่า และคำแนะนำด้านตรวจคนเข้าเมืองในไทย SiamEZ ช่วยชาวต่างชาติเตรียมเอกสารให้ครบและถูกต้อง ให้บริการลูกค้าทั่วไทย ประสานงานจากสำนักงานกรุงเทพฯ",
    },
    audience: {
      en: "Foreigners living in or moving to Thailand who need visa applications, extensions, or immigration paperwork support.",
      th: "ชาวต่างชาติที่อาศัยหรือย้ายมาไทยและต้องการยื่นวีซ่า ต่ออายุ หรือเอกสารตรวจคนเข้าเมือง",
    },
    areaServed: {
      en: "Available to customers across Thailand. Work is coordinated from our Bangkok office.",
      th: "ให้บริการลูกค้าทั่วไทย ประสานงานจากสำนักงานกรุงเทพฯ",
    },
    relatedSlugs: ["police-clearance", "translation-services", "marriage-registration"],
    relatedPaths: [
      { href: "/contact", label: { en: "Ask about your visa situation", th: "สอบถามสถานะวีซ่าของคุณ" } },
    ],
    faqs: [
      {
        question: {
          en: "What visa help does SiamEZ provide?",
          th: "SiamEZ ช่วยเรื่องวีซ่าอะไรบ้าง?",
        },
        answer: {
          en: "We guide visa applications, extensions, and related immigration documents. The exact path depends on your passport, current stamp, and purpose of stay. Book a service or ask the AI Concierge to start.",
          th: "เราให้คำแนะนำการยื่นวีซ่า ต่ออายุ และเอกสารตรวจคนเข้าเมือง เส้นทางขึ้นกับพาสปอร์ต ตราประทับปัจจุบัน และวัตถุประสงค์การอยู่ เริ่มได้ด้วยการจองหรือถาม AI Concierge",
        },
      },
      {
        question: {
          en: "How long do visa services take?",
          th: "บริการวีซ่าใช้เวลานานแค่ไหน?",
        },
        answer: {
          en: "Typical cases take 3–10 business days depending on the visa type and government processing. We confirm a timeline after reviewing your documents.",
          th: "โดยทั่วไป 3–10 วันทำการ ขึ้นกับประเภทวีซ่าและระยะเวลาของหน่วยงาน เรายืนยันระยะเวลาหลังตรวจเอกสาร",
        },
      },
      {
        question: {
          en: "Can SiamEZ help with visa extensions in Thailand?",
          th: "SiamEZ ช่วยต่ออายุวีซ่าในไทยได้หรือไม่?",
        },
        answer: {
          en: "Yes. Extension support depends on your current stamp and eligibility. Share your passport bio page and latest entry/visa stamp so we can outline the correct next step.",
          th: "ได้ การต่ออายุขึ้นกับตราประทับปัจจุบันและคุณสมบัติ ส่งหน้าชีวประวัติพาสปอร์ตและตราเข้าเมือง/วีซ่าล่าสุด แล้วเราจะสรุปขั้นตอนที่ถูกต้อง",
        },
      },
      {
        question: {
          en: "Do I need certified translations for my visa paperwork?",
          th: "เอกสารวีซ่าต้องใช้คำแปลรับรองหรือไม่?",
        },
        answer: {
          en: "Some visa paths require certified translations or supporting certificates. If needed, we connect you to our translation and police-clearance services so the documents match immigration requirements.",
          th: "บางเส้นทางวีซ่าต้องใช้คำแปลรับรองหรือใบรับรองประกอบ หากจำเป็นเราเชื่อมไปบริการแปลและหนังสือรับรองความประพฤติให้เอกสารตรงตามข้อกำหนด",
        },
      },
    ],
  },
  "translation-services": {
    slug: "translation-services",
    title: {
      en: "Certified Translation & Legalization in Thailand",
      th: "แปลเอกสารรับรองและรับรองเอกสารในประเทศไทย",
    },
    description: {
      en: "Certified translations for visas, marriage, police clearance and government filings in Thailand, with MFA legalization coordination. Book online with SiamEZ.",
      th: "แปลเอกสารรับรองสำหรับวีซ่า จดทะเบียนสมรส หนังสือรับรองความประพฤติ และการยื่นหน่วยงานราชการในไทย พร้อมประสานงานรับรองเอกสารกระทรวงการต่างประเทศ จองกับ SiamEZ",
    },
    audience: {
      en: "Expats, couples, and businesses who need certified Thai/English translations accepted by Thai government offices, embassies, or the MFA.",
      th: "ชาวต่างชาติ คู่สมรส และธุรกิจที่ต้องการคำแปลรับรองไทย/อังกฤษที่หน่วยงานไทย สถานทูต หรือ MFA ยอมรับ",
    },
    areaServed: {
      en: "Nationwide. Documents can be submitted online; certified copies can be arranged in Bangkok.",
      th: "ทั่วประเทศ ส่งเอกสารออนไลน์ได้ และจัดสำเนารับรองในกรุงเทพฯ ได้",
    },
    relatedSlugs: ["marriage-registration", "police-clearance", "basic-translation", "visa-services"],
    relatedPaths: [
      { href: "/contact", label: { en: "Send documents for a translation quote", th: "ส่งเอกสารเพื่อขอใบเสนอราคาแปล" } },
    ],
    faqs: [
      {
        question: {
          en: "Are SiamEZ translations accepted by Thai government offices?",
          th: "คำแปลของ SiamEZ ใช้กับหน่วยงานราชการไทยได้หรือไม่?",
        },
        answer: {
          en: "We provide certified translations prepared for official use in Thailand, including visa, legal, and government submissions. MFA legalization can be coordinated when the receiving office requires it.",
          th: "เราจัดคำแปลรับรองสำหรับใช้งานราชการในไทย รวมถึงวีซ่า กฎหมาย และยื่นหน่วยงาน สามารถประสานงานรับรอง MFA ได้เมื่อหน่วยงานปลายทางต้องการ",
        },
      },
      {
        question: {
          en: "How fast is certified translation in Thailand?",
          th: "แปลเอกสารรับรองในไทยใช้เวลานานแค่ไหน?",
        },
        answer: {
          en: "Standard certified translation is typically 1–3 business days. Express options are available for urgent filings. Simple per-page work can also be booked as Basic Translation.",
          th: "แปลรับรองมาตรฐานโดยทั่วไป 1–3 วันทำการ มีบริการด่วน และงานต่อหน้าแบบเรียบง่ายจองเป็นแปลพื้นฐานได้",
        },
      },
      {
        question: {
          en: "What is MFA legalisation for documents in Thailand?",
          th: "การรับรองเอกสารที่ MFA ในไทยคืออะไร?",
        },
        answer: {
          en: "MFA legalisation is authentication by the Thai Ministry of Foreign Affairs so a document can be used for official purposes. Couples registering marriage often need it for embassy affirmations; other filings may require it too. Tell us the receiving office and we confirm whether legalisation is needed.",
          th: "การรับรอง MFA คือการยืนยันเอกสารที่กระทรวงการต่างประเทศเพื่อใช้ราชการ คู่สมรสมักต้องใช้สำหรับคำรับรองสถานทูต และบางงานอื่นก็ต้องการ บอกหน่วยงานปลายทางแล้วเราจะยืนยันว่าต้องรับรองหรือไม่",
        },
      },
      {
        question: {
          en: "Can you translate embassy and immigration documents?",
          th: "แปลเอกสารสถานทูตและตรวจคนเข้าเมืองได้หรือไม่?",
        },
        answer: {
          en: "Yes. Common requests include marriage documents, police clearance supporting papers, and immigration-related forms. Upload clear scans or book a consultation so we can confirm the certification level your office needs.",
          th: "ได้ คำขอที่พบบ่อย ได้แก่ เอกสารสมรส เอกสารประกอบหนังสือรับรองความประพฤติ และแบบฟอร์มตรวจคนเข้าเมือง อัปโหลดสแกนชัดหรือจองคำปรึกษาเพื่อยืนยันระดับการรับรองที่หน่วยงานต้องการ",
        },
      },
    ],
  },
  "police-clearance": {
    slug: "police-clearance",
    title: {
      en: "Police Clearance Certificate in Thailand",
      th: "หนังสือรับรองความประพฤติในประเทศไทย",
    },
    description: {
      en: "Police clearance and background-check help in Thailand for visas, work and immigration. SiamEZ handles the forms, translations and follow-up on your behalf.",
      th: "ช่วยขอหนังสือรับรองความประพฤติและตรวจสอบประวัติในไทยสำหรับวีซ่า การทำงาน และตรวจคนเข้าเมือง SiamEZ ดูแลแบบฟอร์ม คำแปล และติดตามผลให้จนเสร็จ จองออนไลน์ได้เลย",
    },
    audience: {
      en: "Foreigners who need a Thai police clearance certificate for a visa, work permit, residency, or overseas immigration.",
      th: "ชาวต่างชาติที่ต้องการหนังสือรับรองความประพฤติไทยสำหรับวีซ่า ใบอนุญาตทำงาน การพำนัก หรือตรวจคนเข้าเมืองต่างประเทศ",
    },
    areaServed: {
      en: "Serving customers across Thailand. Applications are coordinated with the relevant Thai authorities.",
      th: "ให้บริการทั่วไทย ประสานงานยื่นกับหน่วยงานที่เกี่ยวข้อง",
    },
    relatedSlugs: ["translation-services", "visa-services"],
    relatedPaths: [
      { href: "/directory", label: { en: "Find related government offices", th: "ค้นหาสำนักงานราชการที่เกี่ยวข้อง" } },
    ],
    faqs: [
      {
        question: {
          en: "What is a police clearance certificate in Thailand used for?",
          th: "หนังสือรับรองความประพฤติในไทยใช้ทำอะไร?",
        },
        answer: {
          en: "It is commonly required for visas, work applications, and immigration processes. SiamEZ helps you prepare the application, supporting documents, and any certified translations.",
          th: "มักใช้สำหรับวีซ่า สมัครงาน และตรวจคนเข้าเมือง SiamEZ ช่วยเตรียมคำขอ เอกสารประกอบ และคำแปลรับรองหากจำเป็น",
        },
      },
      {
        question: {
          en: "How long does Thai police clearance take?",
          th: "หนังสือรับรองความประพฤติใช้เวลานานแค่ไหน?",
        },
        answer: {
          en: "Timelines vary by office and completeness of documents. After we review your passport and visa page, we confirm a realistic schedule before you proceed.",
          th: "ระยะเวลาขึ้นกับหน่วยงานและความครบของเอกสาร หลังตรวจพาสปอร์ตและหน้าวีซ่า เราจะยืนยันตารางเวลาที่เป็นจริงก่อนดำเนินการ",
        },
      },
      {
        question: {
          en: "Do foreigners need fingerprints for a Thai police clearance?",
          th: "ชาวต่างชาติต้องพิมพ์ลายนิ้วมือสำหรับหนังสือรับรองความประพฤติหรือไม่?",
        },
        answer: {
          en: "Fingerprints are commonly part of the process. Your coordinator explains where and when they are taken for your case.",
          th: "ลายนิ้วมือมักเป็นส่วนหนึ่งของกระบวนการ ผู้ประสานงานจะอธิบายว่าพิมพ์ที่ไหนและเมื่อไหร่สำหรับเคสของคุณ",
        },
      },
      {
        question: {
          en: "What documents do I need before booking police clearance help?",
          th: "ก่อนจองช่วยหนังสือรับรองความประพฤติต้องมีเอกสารอะไร?",
        },
        answer: {
          en: "Prepare a valid passport, current visa evidence, and proof of address when available. If translations are required, we can coordinate them through our certified translation service.",
          th: "เตรียมพาสปอร์ตที่ใช้ได้ หลักฐานวีซ่าปัจจุบัน และหลักฐานที่อยู่ถ้ามี หากต้องแปลเอกสาร เราประสานผ่านบริการแปลรับรองได้",
        },
      },
    ],
  },
  "marriage-registration": {
    slug: "marriage-registration",
    title: {
      en: "Marriage Registration Service in Thailand",
      th: "บริการจดทะเบียนสมรสในประเทศไทย",
    },
    description: {
      en: "Thai marriage registration for foreigners: document prep, Embassy affirmation, MFA legalization and Amphur registration, coordinated end to end by SiamEZ.",
      th: "จดทะเบียนสมรสในไทยสำหรับชาวต่างชาติ: เตรียมและแปลเอกสาร คำรับรองจากสถานทูต รับรองเอกสารที่กระทรวงการต่างประเทศ และจดทะเบียนที่อำเภอ SiamEZ ดูแลครบทุกขั้นตอน",
    },
    audience: {
      en: "Couples where one or both partners are foreign nationals who want a legally registered marriage in Thailand that can be recognized abroad.",
      th: "คู่รักที่ฝ่ายหนึ่งหรือทั้งสองเป็นชาวต่างชาติและต้องการจดทะเบียนสมรสในไทยให้ถูกต้องและใช้ต่างประเทศได้",
    },
    areaServed: {
      en: "Available across Thailand. Embassy, MFA, and district-office (Amphur) steps are coordinated from Bangkok with nationwide document support.",
      th: "ให้บริการทั่วไทย ประสานงานสถานทูต MFA และอำเภอจากกรุงเทพฯ พร้อมช่วยเอกสารทั่วประเทศ",
    },
    relatedSlugs: ["translation-services", "visa-services"],
    relatedPaths: [
      { href: "/directory", label: { en: "Find Amphur and MFA-related offices", th: "ค้นหาอำเภอและสำนักงานที่เกี่ยวข้องกับ MFA" } },
      { href: "/gallery", label: { en: "See marriage registration gallery", th: "ดูแกลเลอรีจดทะเบียนสมรส" } },
    ],
    faqs: [
      {
        question: {
          en: "What is MFA legalization, and why do I need it for marriage registration?",
          th: "การรับรอง MFA คืออะไร และทำไมต้องใช้ตอนจดทะเบียนสมรส?",
        },
        answer: {
          en: "MFA legalization authenticates documents at the Thai Ministry of Foreign Affairs so they are accepted for official use. Your Embassy-issued Affirmation of Freedom to Marry must be legalized before Amphur registration.",
          th: "การรับรอง MFA คือการยืนยันเอกสารที่กระทรวงการต่างประเทศให้ใช้ราชการได้ คำรับรองสถานทูตว่ามีอิสระที่จะสมรสต้องได้รับการรับรองก่อนจดที่อำเภอ",
        },
      },
      {
        question: {
          en: "How long does marriage registration in Thailand take?",
          th: "จดทะเบียนสมรสในไทยใช้เวลานานแค่ไหน?",
        },
        answer: {
          en: "MFA legalization typically takes 2–5 business days. The full journey from documents to Amphur registration is often 2–4 weeks, depending on Embassy and MFA timing.",
          th: "รับรอง MFA โดยทั่วไป 2–5 วันทำการ กระบวนการทั้งหมดจากเอกสารถึงอำเภอมัก 2–4 สัปดาห์ ขึ้นกับสถานทูตและ MFA",
        },
      },
      {
        question: {
          en: "Do both partners need to be present at the Amphur?",
          th: "ทั้งสองฝ่ายต้องไปอำเภอด้วยกันหรือไม่?",
        },
        answer: {
          en: "Yes. Thai law requires both parties to appear in person. Two witnesses (typically Thai nationals with valid ID) must also attend. SiamEZ can help arrange witnesses and accompany you.",
          th: "ต้องไปทั้งสองฝ่ายตามกฎหมายไทย และต้องมีพยานสองคน (มักเป็นคนไทยที่มีบัตร) SiamEZ ช่วยจัดพยานและไปด้วยได้",
        },
      },
      {
        question: {
          en: "Can SiamEZ help if one partner is Thai and one is a foreigner?",
          th: "SiamEZ ช่วยได้ไหมถ้าฝ่ายหนึ่งเป็นคนไทยและอีกฝ่ายเป็นชาวต่างชาติ?",
        },
        answer: {
          en: "Yes. Mixed-nationality marriages are a common case. We help with embassy affirmation, translations, MFA legalisation, and Amphur registration support so both partners know each step.",
          th: "ได้ การสมรสคนไทยกับชาวต่างชาติเป็นเคสที่พบบ่อย เราช่วยคำรับรองสถานทูต คำแปล รับรอง MFA และการจดที่อำเภอให้ทั้งสองฝ่ายรู้ทุกขั้นตอน",
        },
      },
    ],
  },
  "basic-translation": {
    slug: "basic-translation",
    title: {
      en: "Fixed-Price Document Translation in Thailand",
      th: "แปลเอกสารราคาคงที่ในประเทศไทย",
    },
    description: {
      en: "Simple per-page document translation in Thailand at a fixed price. Book online with SiamEZ, send your pages and pay when you submit them. No quote needed.",
      th: "แปลเอกสารทั่วไปแบบคิดราคาต่อหน้า ราคาคงที่ ไม่ต้องรอใบเสนอราคา จองออนไลน์กับ SiamEZ ส่งหน้าเอกสาร แล้วชำระเงินเมื่อส่งงาน สะดวก รวดเร็ว และโปร่งใสตั้งแต่ต้น",
    },
    audience: {
      en: "Customers who need straightforward page-by-page translation with a clear fixed price, rather than a custom certified legalization package.",
      th: "ลูกค้าที่ต้องการแปลทีละหน้าในราคาคงที่ชัดเจน ไม่ใช่แพ็กเกจรับรองเอกสารแบบกำหนดเอง",
    },
    areaServed: {
      en: "Nationwide via online booking. Upload clear scans or photos of each page.",
      th: "ทั่วประเทศผ่านการจองออนไลน์ อัปโหลดสแกนหรือรูปแต่ละหน้าให้ชัด",
    },
    relatedSlugs: ["translation-services", "police-clearance"],
    faqs: [
      {
        question: {
          en: "When should I book Basic Translation instead of certified translation?",
          th: "เมื่อไหร่ควรจองแปลพื้นฐานแทนแปลรับรอง?",
        },
        answer: {
          en: "Use Basic Translation for simple per-page work with a fixed price. If a government office, embassy, or MFA requires certified or legalized documents, book Translation Services instead.",
          th: "ใช้แปลพื้นฐานสำหรับงานต่อหน้าราคาคงที่ หากหน่วยงาน สถานทูต หรือ MFA ต้องการเอกสารรับรอง ให้จองบริการแปลเอกสารแทน",
        },
      },
      {
        question: {
          en: "How fast is basic translation?",
          th: "แปลพื้นฐานใช้เวลานานแค่ไหน?",
        },
        answer: {
          en: "Same-day turnaround is typical when you upload clear scans. Complex or poor-quality images may take longer.",
          th: "โดยทั่วไปเสร็จวันเดียวหากอัปโหลดสแกนชัด รูปไม่ชัดหรือเอกสารซับซ้อนอาจนานกว่า",
        },
      },
    ],
  },
  "construction-handyman": {
    slug: "construction-handyman",
    title: {
      en: "Construction & Handyman Services in Thailand",
      th: "บริการก่อสร้างและช่างซ่อมในประเทศไทย",
    },
    description: {
      en: "Home repairs, renovations and construction support in Thailand. SiamEZ coordinates quotes and trusted local trades for houses and condos, in English or Thai.",
      th: "งานซ่อมแซมบ้าน ปรับปรุง และก่อสร้างในไทย SiamEZ ช่วยประสานใบเสนอราคาและหาช่างท้องถิ่นที่ไว้ใจได้ สำหรับบ้านและคอนโด สื่อสารได้ทั้งภาษาไทยและอังกฤษ ขอราคาได้เลย",
    },
    audience: {
      en: "Homeowners, landlords, and businesses who need repairs, renovations, or construction help without managing contractors alone.",
      th: "เจ้าของบ้าน ผู้ให้เช่า และธุรกิจที่ต้องการซ่อม ปรับปรุง หรือก่อสร้างโดยไม่ต้องจัดการช่างเอง",
    },
    areaServed: {
      en: "Home-service work is coordinated primarily in Bangkok, with quotes available after you share photos and access details.",
      th: "งานถึงบ้านประสานหลักในกรุงเทพฯ ประเมินราคาได้เมื่อส่งรูปและรายละเอียดการเข้าถึง",
    },
    relatedSlugs: ["real-estate-services"],
    faqs: [
      {
        question: {
          en: "Does SiamEZ do construction and handyman work in Bangkok?",
          th: "SiamEZ รับงานก่อสร้างและช่างซ่อมในกรุงเทพหรือไม่?",
        },
        answer: {
          en: "Yes. We coordinate repairs, renovations, and construction for residential and commercial properties. Send photos and your preferred schedule when you book to receive a quote.",
          th: "รับ ประสานงานซ่อม ปรับปรุง และก่อสร้างสำหรับที่อยู่อาศัยและเชิงพาณิชย์ ส่งรูปและตารางเวลาที่ต้องการตอนจองเพื่อรับใบเสนอราคา",
        },
      },
      {
        question: {
          en: "How does quoting work for repairs and renovations?",
          th: "การเสนอราคาสำหรับซ่อมและปรับปรุงทำอย่างไร?",
        },
        answer: {
          en: "Share photos, approximate measurements, and access notes. We confirm scope with a trusted trade, then send a quote before work starts. Materials and government permits (if required) are listed separately.",
          th: "ส่งรูป ขนาดโดยประมาณ และเงื่อนไขการเข้าถึง เราตรวจขอบเขตกับช่างที่ไว้ใจได้แล้วส่งใบเสนอราคาก่อนเริ่มงาน วัสดุและใบอนุญาต (ถ้ามี) แยกต่างหาก",
        },
      },
    ],
  },
  "real-estate-services": {
    slug: "real-estate-services",
    title: {
      en: "Real Estate Services in Thailand",
      th: "บริการอสังหาริมทรัพย์ในประเทศไทย",
    },
    description: {
      en: "Buy, sell, rent or invest in property in Thailand with SiamEZ. Local, bilingual support for foreigners looking for condos, houses and rentals across Thailand.",
      th: "ซื้อ ขาย เช่า หรือลงทุนอสังหาริมทรัพย์ในไทยกับ SiamEZ ทีมงานท้องถิ่นสองภาษาช่วยชาวต่างชาติหาคอนโด บ้าน และที่พักให้เช่า พร้อมดูแลขั้นตอนเอกสารให้ตั้งแต่ต้นจนจบ",
    },
    audience: {
      en: "Expats and investors who want to buy, sell, rent, or invest in Thai property with a local team handling viewings, paperwork, and next steps.",
      th: "ชาวต่างชาติและนักลงทุนที่ต้องการซื้อ ขาย เช่า หรือลงทุนอสังหาไทย โดยมีทีมท้องถิ่นช่วยดูห้อง เอกสาร และขั้นตอนถัดไป",
    },
    areaServed: {
      en: "Serving customers across Thailand. Browse live listings and request a property consultation.",
      th: "ให้บริการทั่วไทย ดูรายการประกาศและขอคำปรึกษาอสังหาได้",
    },
    relatedSlugs: ["construction-handyman"],
    relatedPaths: [
      { href: "/real-estate", label: { en: "Browse property listings", th: "ดูประกาศอสังหาริมทรัพย์" } },
    ],
    faqs: [
      {
        question: {
          en: "Can foreigners buy property in Thailand with SiamEZ?",
          th: "ชาวต่างชาติซื้ออสังหาในไทยกับ SiamEZ ได้หรือไม่?",
        },
        answer: {
          en: "SiamEZ helps foreigners buy, sell, rent, or invest. Ownership rules depend on the property type (for example condo vs land). We review your goal, budget, and area, then outline a safe next step.",
          th: "SiamEZ ช่วยชาวต่างชาติซื้อ ขาย เช่า หรือลงทุน กฎการถือครองขึ้นกับประเภททรัพย์ (เช่น คอนโดกับที่ดิน) เราดูเป้าหมาย งบ และพื้นที่ แล้วสรุปขั้นตอนที่ปลอดภัย",
        },
      },
      {
        question: {
          en: "Can I browse Thailand property listings before booking?",
          th: "ดูประกาศอสังหาในไทยก่อนจองได้หรือไม่?",
        },
        answer: {
          en: "Yes. Browse live listings on our real estate page, then book a consultation when you want viewings, paperwork help, or investment advice.",
          th: "ได้ ดูประกาศบนหน้ารายการอสังหา แล้วจองคำปรึกษาเมื่อต้องการดูห้อง ช่วยเอกสาร หรือคำแนะนำการลงทุน",
        },
      },
    ],
  },
  "car-motorbike-finder-selling-service": {
    slug: "car-motorbike-finder-selling-service",
    title: {
      en: "Car & Motorcycle Finder in Thailand",
      th: "บริการหารถยนต์และมอเตอร์ไซค์ในประเทศไทย",
    },
    description: {
      en: "Buy or sell a car or motorcycle in Thailand with SiamEZ. We help with the search, negotiation, paperwork and DLT registration, with bilingual support.",
      th: "ซื้อหรือขายรถยนต์และมอเตอร์ไซค์ในไทยกับ SiamEZ เราช่วยค้นหารถ ต่อรองราคา เตรียมเอกสาร และจดทะเบียนที่ DLT ให้ครบ สื่อสารได้ทั้งไทยและอังกฤษ เริ่มออนไลน์ได้เลย",
    },
    audience: {
      en: "Expats and residents who want to buy or sell a car or motorcycle in Thailand without handling dealers, paperwork, and DLT steps alone.",
      th: "ชาวต่างชาติและผู้พักอาศัยที่ต้องการซื้อหรือขายรถในไทยโดยไม่ต้องจัดการดีลเลอร์ เอกสาร และ DLT เอง",
    },
    areaServed: {
      en: "Nationwide vehicle search and selling support, with registration often completed in Bangkok.",
      th: "ค้นหาและขายรถทั่วประเทศ จดทะเบียนมักดำเนินการในกรุงเทพฯ",
    },
    relatedSlugs: ["vehicle-registration", "driver-license"],
    relatedPaths: [{ href: "/sales", label: { en: "Browse cars and motorcycles for sale", th: "ดูรถยนต์และมอเตอร์ไซค์ขาย" } }],
    faqs: [
      {
        question: {
          en: "Can SiamEZ help me buy a motorcycle or car in Thailand?",
          th: "SiamEZ ช่วยซื้อมอเตอร์ไซค์หรือรถยนต์ในไทยได้หรือไม่?",
        },
        answer: {
          en: "Yes. Tell us your budget and preferred make/model. We search, negotiate, and can continue into vehicle registration and a Thai driver's license if you need those next.",
          th: "ได้ บอกงบและยี่ห้อ/รุ่นที่ต้องการ เราค้นหา ต่อรอง และต่อด้วยจดทะเบียนหรือใบขับขี่ไทยได้หากต้องการ",
        },
      },
      {
        question: {
          en: "Do you also help sell a vehicle?",
          th: "ช่วยขายรถด้วยหรือไม่?",
        },
        answer: {
          en: "Yes. We support selling as well as buying, including paperwork and registration transfer when you are ready.",
          th: "ช่วยทั้งซื้อและขาย รวมเอกสารและโอนทะเบียนเมื่อพร้อม",
        },
      },
      {
        question: {
          en: "How much does the finder and selling service cost?",
          th: "บริการหารถและขายรถมีค่าใช้จ่ายเท่าไหร่?",
        },
        answer: {
          en: "Pricing is quote-based and depends on the vehicle, timeline, and whether you are buying, selling, or both. Vehicle purchase price, DLT fees, and optional extras are separate. Share your brief and we'll send a tailored quote.",
          th: "คิดค่าบริการตามเคส ขึ้นกับประเภทรถ ระยะเวลา และว่าต้องการซื้อ ขาย หรือทั้งสองอย่าง ราคารถ ค่า DLT และบริการเสริมแยกต่างหาก ส่งรายละเอียดมาแล้วเราจะเสนอราคาให้",
        },
      },
    ],
  },
  "transportation-services": {
    slug: "transportation-services",
    title: {
      en: "Airport Transfer & Transportation in Thailand",
      th: "บริการรับส่งสนามบินและการเดินทางในประเทศไทย",
    },
    description: {
      en: "Airport transfers, city trips and inter-city transportation in Thailand in comfortable vehicles. Book your ride online with SiamEZ and get bilingual support.",
      th: "บริการรับส่งสนามบิน เดินทางในเมือง และเดินทางระหว่างจังหวัดทั่วไทยด้วยรถที่สะดวกสบาย จองออนไลน์กับ SiamEZ ได้ง่ายๆ พร้อมทีมงานดูแลทั้งภาษาไทยและอังกฤษตลอดทาง",
    },
    audience: {
      en: "Travelers and residents who need reliable airport pickup, city transport, or inter-city trips rather than arranging ad-hoc taxis.",
      th: "นักเดินทางและผู้พักอาศัยที่ต้องการรับส่งสนามบิน ในเมือง หรือระหว่างจังหวัดอย่างแน่นอน",
    },
    areaServed: {
      en: "Same-day booking is common for Bangkok routes. Inter-city trips can be arranged when you share pickup, drop-off, date, and passenger count.",
      th: "จองวันเดียวได้บ่อยสำหรับเส้นทางกรุงเทพฯ เดินทางต่างจังหวัดจัดให้ได้เมื่อแจ้งจุดรับ-ส่ง วันที่ และจำนวนผู้โดยสาร",
    },
    relatedSlugs: ["private-driver-service"],
    faqs: [
      {
        question: {
          en: "Can I book an airport transfer in Bangkok with SiamEZ?",
          th: "จองรับส่งสนามบินกรุงเทพกับ SiamEZ ได้หรือไม่?",
        },
        answer: {
          en: "Yes. Share your flight details, pickup/drop-off, date, and passenger count. Same-day booking is often available for Bangkok routes.",
          th: "ได้ แจ้งเที่ยวบิน จุดรับ-ส่ง วันที่ และจำนวนผู้โดยสาร การจองวันเดียวมีบ่อยสำหรับเส้นทางกรุงเทพฯ",
        },
      },
      {
        question: {
          en: "Do you offer inter-city transportation in Thailand?",
          th: "มีบริการเดินทางระหว่างจังหวัดในไทยหรือไม่?",
        },
        answer: {
          en: "Yes. Inter-city trips can be arranged when you share pickup, drop-off, date, and passenger count. We confirm vehicle type and timing before you travel.",
          th: "มี จัดเดินทางต่างจังหวัดได้เมื่อแจ้งจุดรับ-ส่ง วันที่ และจำนวนผู้โดยสาร เรายืนยันประเภทรถและเวลาเดินทางก่อนออกเดินทาง",
        },
      },
    ],
  },
  "private-driver-service": {
    slug: "private-driver-service",
    title: {
      en: "Private Driver Service in Thailand",
      th: "บริการคนขับส่วนตัวในประเทศไทย",
    },
    description: {
      en: "Hire a professional private driver in Thailand for daily use, business trips or special occasions. Flexible packages and easy online booking with SiamEZ.",
      th: "จ้างคนขับรถส่วนตัวมืออาชีพในไทย สำหรับใช้งานประจำวัน เดินทางธุรกิจ หรือโอกาสพิเศษ เลือกแพ็กเกจได้ยืดหยุ่นตามความต้องการ จองออนไลน์กับ SiamEZ ได้ในไม่กี่นาที",
    },
    audience: {
      en: "Residents and visitors who want a dedicated driver for errands, business days, or events instead of driving themselves.",
      th: "ผู้พักอาศัยและผู้มาเยือนที่ต้องการคนขับประจำสำหรับธุระ วันทำงาน หรืออีเวนต์",
    },
    areaServed: {
      en: "Primarily Bangkok, with flexible hourly, daily, or monthly packages. Share your schedule and pickup address when you book.",
      th: "หลักในกรุงเทพฯ แพ็กเกจชั่วโมง รายวัน หรือรายเดือน แจ้งตารางและที่อยู่รับตอนจอง",
    },
    relatedSlugs: ["transportation-services", "driver-license"],
    faqs: [
      {
        question: {
          en: "What private driver packages does SiamEZ offer?",
          th: "SiamEZ มีแพ็กเกจคนขับส่วนตัวแบบใด?",
        },
        answer: {
          en: "Hourly, daily, and monthly options. After a short consultation we assign a driver familiar with your routes and preferred vehicle type.",
          th: "รายชั่วโมง รายวัน และรายเดือน หลังปรึกษาสั้นๆ เราจัดคนขับที่คุ้นเส้นทางและประเภทรถที่คุณต้องการ",
        },
      },
      {
        question: {
          en: "Is the private driver service available outside Bangkok?",
          th: "บริการคนขับส่วนตัวใช้ต่างจังหวัดได้หรือไม่?",
        },
        answer: {
          en: "The service is primarily Bangkok-based. Out-of-town days can be arranged when you share the schedule, destinations, and overnight needs in advance.",
          th: "บริการหลักอยู่ในกรุงเทพฯ วันต่างจังหวัดจัดได้เมื่อแจ้งตาราง จุดหมาย และความต้องการค้างคืนล่วงหน้า",
        },
      },
    ],
  },
  "event-planning-venue-services": {
    slug: "event-planning-venue-services",
    title: {
      en: "Event Planning & Venue Hire in Bangkok",
      th: "จัดงานและเช่าสถานที่ในกรุงเทพฯ",
    },
    description: {
      en: "Event planning and venue hire in Bangkok with SiamEZ and The Red Door Bkk: corporate events, private celebrations and VIP table bookings in a speakeasy setting.",
      th: "วางแผนจัดงานและเช่าสถานที่ในกรุงเทพฯ กับ SiamEZ และ The Red Door Bkk ทั้งงานองค์กร งานฉลองส่วนตัว และจองโต๊ะ VIP ในบรรยากาศสปีคอีซี ทีมงานดูแลทุกรายละเอียด",
    },
    audience: {
      en: "Companies and private hosts planning a Bangkok event who want venue hire and coordination in one place.",
      th: "บริษัทและเจ้าภาพที่วางแผนงานในกรุงเทพและต้องการเช่าสถานที่พร้อมประสานงานในที่เดียว",
    },
    areaServed: {
      en: "Bangkok, in partnership with The Red Door Bkk.",
      th: "กรุงเทพฯ ร่วมกับ The Red Door Bkk",
    },
    relatedSlugs: ["marriage-registration", "private-driver-service"],
    faqs: [
      {
        question: {
          en: "Where are SiamEZ event and venue services based?",
          th: "บริการจัดงานและสถานที่ของ SiamEZ อยู่ที่ไหน?",
        },
        answer: {
          en: "In Bangkok, in partnership with The Red Door Bkk. Share your event date, guest count, and style when you book.",
          th: "ในกรุงเทพฯ ร่วมกับ The Red Door Bkk แจ้งวันงาน จำนวนแขก และสไตล์ตอนจอง",
        },
      },
      {
        question: {
          en: "What kinds of events can SiamEZ help plan?",
          th: "SiamEZ ช่วยจัดงานประเภทใดได้บ้าง?",
        },
        answer: {
          en: "Corporate gatherings, private celebrations, and VIP venue bookings. Tell us the date, guest count, and atmosphere you want when you enquire.",
          th: "งานองค์กร งานฉลองส่วนตัว และการจองสถานที่ VIP แจ้งวันงาน จำนวนแขก และบรรยากาศที่ต้องการเมื่อสอบถาม",
        },
      },
    ],
  },
  "teacher-support": {
    slug: "teacher-support",
    title: {
      en: "Teacher Support in Thailand for Foreign Teachers",
      th: "บริการช่วยเหลือครูต่างชาติในประเทศไทย"
    },
    description: {
      en: "Support for foreign teachers and schools in Thailand: document checks, degree legalization, permit and visa paperwork, TEFL enrollment and exam preparation.",
      th: "SiamEZ ช่วยครูต่างชาติและโรงเรียนในไทย ตรวจเอกสาร แปลและรับรองปริญญาบัตร เตรียมเอกสารขออนุญาตสอน วีซ่า ใบอนุญาตทำงาน สมัครเรียน TEFL และเตรียมสอบ TOEIC, IELTS"
    },
    h1: {
      en: "Teacher Support by SiamEZ",
      th: "บริการช่วยเหลือครูต่างชาติ โดย SiamEZ"
    },
    audience: {
      en: "Foreign teachers who want to work in Thailand, and schools hiring them.",
      th: "ครูต่างชาติที่ต้องการทำงานในประเทศไทย และโรงเรียนที่ต้องการจ้างครูต่างชาติ"
    },
    areaServed: {
      en: "Start online from anywhere in Thailand. Our office is in Bang Na, Bangkok.",
      th: "เริ่มต้นออนไลน์ได้จากทุกที่ในประเทศไทย สำนักงานของเราอยู่ที่บางนา กรุงเทพฯ"
    },
    relatedSlugs: [
      "visa-services",
      "translation-services",
      "police-clearance"
    ],
    relatedPaths: [
      {
        href: "/contact",
        label: {
          en: "Ask about your situation",
          th: "สอบถามกรณีของคุณ"
        }
      }
    ],
    faqs: [
      {
        question: {
          en: "Can SiamEZ provide a degree or certificate?",
          th: "SiamEZ ออกปริญญาบัตรหรือใบรับรองให้ได้หรือไม่?"
        },
        answer: {
          en: "No. We only work with genuine documents. We can help you enroll in a course or prepare for an official exam.",
          th: "ไม่ได้ เราทำงานกับเอกสารจริงเท่านั้น แต่เราช่วยสมัครเรียนหลักสูตรหรือเตรียมตัวสอบกับศูนย์สอบทางการได้"
        }
      },
      {
        question: {
          en: "Do you guarantee approval?",
          th: "รับประกันว่าจะได้รับอนุมัติหรือไม่?"
        },
        answer: {
          en: "No. The relevant authority makes the decision.",
          th: "ไม่รับประกัน การพิจารณาอนุมัติเป็นอำนาจของหน่วยงานที่เกี่ยวข้อง"
        }
      },
      {
        question: {
          en: "Who applies for a temporary teaching permit?",
          th: "ใครเป็นผู้ยื่นขอหนังสืออนุญาตให้สอนชั่วคราว?"
        },
        answer: {
          en: "The school submits the request. We help prepare the paperwork.",
          th: "โรงเรียนเป็นผู้ยื่นคำขอ ส่วนเราช่วยเตรียมเอกสารให้"
        }
      },
      {
        question: {
          en: "What if I don't have a degree?",
          th: "หากไม่มีปริญญา ควรทำอย่างไร?"
        },
        answer: {
          en: "Your options may be more limited. Contact us before you spend money on courses or documents.",
          th: "ทางเลือกของคุณอาจมีจำกัดกว่า แนะนำให้ติดต่อเราก่อนเสียค่าใช้จ่ายไปกับหลักสูตรหรือเอกสารต่าง ๆ"
        }
      }
    ]
  },
};

export function getServiceSeo(slug: string, locale: string): {
  title: string;
  description: string;
  h1?: string;
  audience: string;
  areaServed: string;
  relatedSlugs: ServiceSlug[];
  relatedPaths: Array<{ href: string; label: string }>;
  faqs: Array<{ question: string; answer: string }>;
} | null {
  const entry = serviceSeoBySlug[slug as ServiceSlug];
  if (!entry) return null;
  return {
    title: pick(entry.title, locale),
    description: pick(entry.description, locale),
    h1: entry.h1 ? pick(entry.h1, locale) : undefined,
    audience: pick(entry.audience, locale),
    areaServed: pick(entry.areaServed, locale),
    relatedSlugs: entry.relatedSlugs,
    relatedPaths: (entry.relatedPaths ?? []).map((item) => ({
      href: item.href,
      label: pick(item.label, locale),
    })),
    faqs: entry.faqs.map((faq) => ({
      question: pick(faq.question, locale),
      answer: pick(faq.answer, locale),
    })),
  };
}

export function relatedServiceSlugs(slug: string): ServiceSlug[] {
  return serviceSeoBySlug[slug as ServiceSlug]?.relatedSlugs ?? [];
}

export function serviceSeoTitleFallback(slug: string): string {
  return serviceDisplayNames[slug as ServiceSlug] ?? slug;
}
