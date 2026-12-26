import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { getServiceBySlug, publicPriceAmountForSlug } from "@/data-access/service";
import { ServiceDetailHero } from "@/components/sections/ServiceDetailHero";
import { ServiceDetailTabs } from "@/components/sections/ServiceDetailTabs";
import { ServiceDetailSidebar } from "@/components/sections/ServiceDetailSidebar";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Clock, Shield, FileText, Car, Plane, Wrench, Handshake, ClipboardList, Bus, User, Award, Zap, CheckCircle, Landmark, CalendarCheck, Building2, Key, MapPin, TrendingUp, Users } from "lucide-react";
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

type ServiceDetailContent = {
  subtitle: string;
  overview: string;
  features: Array<{ icon: React.ComponentType<{ className?: string }>; title: string; description: string }>;
  requirements: string[];
  processSteps: Array<{ title: string; description: string }>;
  documents: {
    foreigner: string[];
    thaiPartner?: string[];
  };
  processingTime?: string;
  visaDuration?: string;
  pricingSections?: Array<{
    title: string;
    rows: Array<{ label: string; price: string }>;
    vehicleRequirements?: string;
    footnote?: string;
  }>;
  additionalServicesTable?: Array<{ service: string; price: string; notes: string }>;
  legalDisclaimer?: string;
  galleryVideoSrc?: string;
  galleryVideoAriaLabel?: string;
  galleryImages?: Array<{ src: string; alt: string; width: number; height: number }>;
  galleryTitle?: string;
  galleryDescription?: string;
};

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

// Service-specific content (can be moved to database or config files later)
const getServiceContent = (slug: string): ServiceDetailContent => {
  const content: Record<string, ServiceDetailContent> = {
    "marriage-registration": {
      subtitle:
        "Navigate Thai bureaucracy with confidence—from document preparation to district office registration—so you can focus on what matters most.",
      overview:
        "Thai marriage registration for foreigners involves multiple government agencies, certified translations, and strict documentation. SiamEZ acts as your legal concierge: we handle logistics so you avoid costly delays and rejections. Trusted by couples worldwide, we specialize in international marriages in Thailand, helping ensure your union is recognized in the Kingdom and abroad.",
      features: [
        {
          icon: FileText,
          title: "Document preparation",
          description:
            "Expert translation and certification of passports, affirmations, and supporting documents for Embassy, MFA, and Amphur submission.",
        },
        {
          icon: Landmark,
          title: "Embassy & MFA liaison",
          description:
            "We coordinate with your Embassy and the Thai Ministry of Foreign Affairs to secure attestations and MFA legalization.",
        },
        {
          icon: CalendarCheck,
          title: "Appointment & registration",
          description:
            "We help schedule your Amphur appointment and accompany you for a smooth registration experience.",
        },
      ],
      requirements: [
        "Both parties must meet Thai legal requirements to marry (including minimum age and legal capacity).",
        "Thai law requires both partners to appear in person at the District Office (Amphur) for registration.",
        "Two witnesses (typically Thai nationals) with valid ID must be present; we can help arrange witnesses and accompany you on the day.",
        "Your Embassy-issued Affirmation of Freedom to Marry must be translated into Thai and legalized by the MFA before Amphur registration.",
        "If previously married or widowed, certified divorce or death certificates with official Thai translation are required where applicable.",
        "Need a marriage visa (Non-O) after registration? Ask us—timing and financial rules differ from the registration process itself.",
      ],
      processSteps: [
        {
          title: "Document preparation & translation",
          description:
            "Gather passports, birth certificates, and any divorce or death certificates. Certified Thai translations are prepared for submission.",
        },
        {
          title: "Embassy affirmation (freedom to marry)",
          description:
            "Your Embassy issues an Affirmation of Freedom to Marry certifying you are legally eligible—required by Thai law before MFA and Amphur steps.",
        },
        {
          title: "MFA authentication",
          description:
            "The Ministry of Foreign Affairs authenticates your Embassy-issued documents. Processing typically takes 2–5 business days.",
        },
        {
          title: "District Office (Amphur) registration",
          description:
            "Final registration at the Amphur with both parties in person. You receive your official Thai marriage certificate.",
        },
      ],
      documents: {
        foreigner: [
          "Valid passport—original plus copy of the biographical page",
          "Affirmation of Freedom to Marry from your Embassy or Consulate in Thailand",
          "Divorce decree (if applicable)—certified copy with official Thai translation",
          "Death certificate of former spouse (if widowed)—certified copy with official Thai translation",
          "MFA-stamped / legalized documents as required before Amphur registration",
        ],
        thaiPartner: [
          "Thai National ID card",
          "House registration (Tabien Baan)—original copy 1 as required by the office",
          "Two witnesses (Thai nationals with valid ID) must attend the Amphur—we can help arrange",
        ],
      },
      processingTime: "MFA ~2–5 business days; full journey often 2–4 weeks (expedited options with Premium)",
    },
    "translation-services": {
      subtitle: "Certified translations for official documents, legal paperwork, and government submissions with accuracy and speed.",
      overview:
        "Whether you need documents translated for visa applications, marriage registration, police clearance, legal filings, business contracts, or personal matters, SiamEZ provides certified translation services prepared for Thai government and embassy use.\n\nOur bilingual team reviews the receiving office requirements first — Amphur, MFA, immigration, embassy, or employer — then prepares the translation format and certification level that office expects. When MFA legalisation is required, we coordinate that step so your paperwork stays in one workflow instead of bouncing between vendors.\n\nYou can start online with clear scans, or send originals for in-person handling in Bangkok. For simple per-page work without certification, see our Basic Translation service.",
      features: [
        {
          icon: Award,
          title: "Certified for official use",
          description: "Translations prepared for Thai government, embassy, and immigration submissions.",
        },
        {
          icon: Landmark,
          title: "MFA legalisation coordination",
          description: "When the receiving office requires Ministry of Foreign Affairs authentication, we manage that step with your translation package.",
        },
        {
          icon: Zap,
          title: "Fast turnaround options",
          description: "Standard certified work is typically 1–3 business days; express options are available for urgent filings.",
        },
        {
          icon: FileText,
          title: "Marriage, visa, and police paperwork",
          description: "Common packages cover embassy affirmations, immigration forms, and police-clearance supporting documents.",
        },
      ],
      requirements: [
        "Original document(s) to be translated, or clear readable scans of every page",
        "Purpose of translation (visa, marriage, police clearance, legal, business, etc.)",
        "Name of the receiving office when known (Amphur, MFA, embassy, immigration, employer)",
        "Preferred delivery format (digital, hard copy, or both)",
        "Valid identification for the applicant when certification is required",
      ],
      processSteps: [
        {
          title: "Step 1: Document submission",
          description: "Send clear scans online or deliver originals. Tell us which office will receive the translation.",
        },
        {
          title: "Step 2: Translation and review",
          description: "Professional translators prepare the text; a second review checks accuracy and formatting for official use.",
        },
        {
          title: "Step 3: Certification and optional MFA",
          description: "Documents are certified as required. If MFA legalisation is needed, we coordinate authentication before delivery.",
        },
        {
          title: "Step 4: Delivery",
          description: "Receive digital and/or hard copies. We can align delivery with marriage, visa, or police-clearance appointments when those services are booked together.",
        },
      ],
      documents: {
        foreigner: [
          "Original document(s) to be translated",
          "Clear photocopies or scans of all pages",
          "Valid identification (passport or ID card)",
          "Receiving-office instructions when available",
          "Any supporting context (names spellings, prior stamps, case references)",
        ],
      },
      processingTime: "1 - 3 Business Days (express available)",
    },
    "police-clearance": {
      subtitle: "Professional assistance obtaining police clearance certificates and background checks required for visas and work permits.",
      overview:
        "Police clearance certificates are often required for visa applications, work permits, overseas immigration, and other official filings involving foreigners in Thailand.\n\nSiamEZ helps you prepare the application pack, coordinate fingerprints where required, and follow the process through to certificate collection. If supporting documents need certified translation, we can connect that step so your file stays consistent.\n\nTimelines depend on the office and document completeness. After we review your passport and visa evidence, we confirm a realistic schedule before you proceed — no guesswork after you book.",
      features: [
        {
          icon: Shield,
          title: "Official certificate pathway",
          description: "Assistance with applications handled through the relevant Thai police authority process.",
        },
        {
          icon: CheckCircle,
          title: "End-to-end coordination",
          description: "Document checklist, fingerprints guidance, submission support, and collection follow-up.",
        },
        {
          icon: FileText,
          title: "Translation when required",
          description: "If supporting papers need certified translation, we route them through our translation team.",
        },
        {
          icon: Clock,
          title: "Timeline confirmed after review",
          description: "We confirm processing expectations after checking your passport, visa, and address evidence.",
        },
      ],
      requirements: [
        "Valid passport with current visa evidence",
        "Residence certificate or other proof of address when required",
        "Completed application form (we guide you)",
        "Fingerprints when the process requires them",
        "Passport-sized photos if requested by the office",
      ],
      processSteps: [
        {
          title: "Step 1: Document collection",
          description: "Gather passport, visa evidence, and proof of address. We confirm what your case needs before you travel.",
        },
        {
          title: "Step 2: Fingerprint collection",
          description: "When fingerprints are required, your coordinator explains where and when they are taken.",
        },
        {
          title: "Step 3: Application submission",
          description: "Submit the application with our assistance and keep a clear record of the reference for tracking.",
        },
        {
          title: "Step 4: Certificate collection",
          description: "Collect the police clearance certificate once processing is complete, then proceed with visa or work filings as needed.",
        },
      ],
      documents: {
        foreigner: [
          "Valid Passport",
          "Current Visa",
          "Residence Certificate or proof of address (when required)",
          "Completed Application Form",
          "Fingerprint Records (when required)",
          "Passport-sized Photos",
        ],
      },
      processingTime: "Confirmed after document review",
    },
    "visa-services": {
      subtitle: "Comprehensive visa assistance including applications, extensions, and conversions for all visa types in Thailand.",
      overview:
        "Thailand's visa rules change often and differ by passport, purpose of stay, and current stamp. SiamEZ helps foreigners and expats understand the correct path, prepare documents, and submit applications or extensions with fewer surprises.\n\nWe commonly assist with tourist, business, retirement, education, and family-related visa situations. When police clearance or certified translations are required, those services can be booked alongside so your file is complete before immigration or embassy appointments.\n\nStart with a consultation or the AI Concierge: share your passport bio page and latest entry/visa stamp, and we outline the next step before you pay for the wrong process.",
      features: [
        {
          icon: Shield,
          title: "Case-based guidance",
          description: "Advice matched to your passport, current stamp, and purpose of stay — not a one-size checklist.",
        },
        {
          icon: Clock,
          title: "Extensions and renewals",
          description: "Support for extension timing and document packs so you submit while still eligible.",
        },
        {
          icon: FileText,
          title: "Supporting documents",
          description: "Coordination with certified translation and police clearance when those papers are required.",
        },
        {
          icon: CheckCircle,
          title: "Clear next steps",
          description: "You get a practical sequence — what to prepare, where to submit, and what to expect after filing.",
        },
      ],
      requirements: [
        "Valid passport with sufficient remaining validity",
        "Current entry stamp or visa evidence",
        "Completed application forms for your visa type",
        "Supporting documents specific to the visa path (financial proof, medical certificate, etc.)",
        "Contact channel for updates (LINE, WhatsApp, phone, or email)",
      ],
      processSteps: [
        {
          title: "Step 1: Visa consultation",
          description: "We review your situation and identify the correct visa or extension path before gathering paperwork.",
        },
        {
          title: "Step 2: Document preparation",
          description: "Prepare forms and supporting documents. Translations or police clearance are added only when required.",
        },
        {
          title: "Step 3: Application submission",
          description: "Submit at the appropriate immigration office or embassy with a clear appointment plan.",
        },
        {
          title: "Step 4: Follow-up and collection",
          description: "Track the application, handle follow-up requests, and assist with collection or next-status steps.",
        },
      ],
      documents: {
        foreigner: [
          "Valid Passport",
          "Visa Application Forms",
          "Financial Proof (bank statements, income proof) when required",
          "Medical Certificate (if required)",
          "Supporting Documents (varies by visa type)",
        ],
      },
      processingTime: "1 - 4 Weeks (varies by visa type)",
    },
    "construction-handyman": {
      subtitle: "Professional home repairs, renovations, and construction services for residential and commercial properties in Thailand.",
      overview: "From minor repairs to major renovations, SiamEZ connects you with skilled, licensed contractors and handymen. We handle everything from finding the right professionals to project management, ensuring quality workmanship and timely completion. Our network includes electricians, plumbers, carpenters, painters, and general contractors.",
      features: [
        {
          icon: Shield,
          title: "Licensed Professionals",
          description: "All contractors are licensed and insured for your peace of mind.",
        },
        {
          icon: CheckCircle,
          title: "Quality Guaranteed",
          description: "We ensure quality workmanship and follow-up on all projects.",
        },
      ],
      requirements: [
        "Clear description of work needed",
        "Property address and access details",
        "Preferred timeline and budget",
        "Any specific requirements or preferences",
      ],
      processSteps: [
        {
          title: "Step 1: Project Consultation",
          description: "Discuss your project needs, timeline, and budget. We assess the scope of work.",
        },
        {
          title: "Step 2: Contractor Matching",
          description: "We match you with qualified contractors suited to your specific project.",
        },
        {
          title: "Step 3: Quote & Agreement",
          description: "Receive detailed quotes and agree on terms, timeline, and payment schedule.",
        },
        {
          title: "Step 4: Project Execution",
          description: "Contractors complete the work with our project management and quality oversight.",
        },
      ],
      documents: {
        foreigner: [
          "Property Ownership or Rental Agreement",
          "Project Description & Requirements",
          "Budget Estimate",
          "Access Permissions",
        ],
      },
      processingTime: "Varies by Project",
    },
    "real-estate-services": {
      subtitle: "Your property, our priority — buy, sell, rent, or invest with a trusted real estate partner in Thailand.",
      overview:
        "SiamEZ Real Estate Services makes property simple, safe, and stress-free. Whether you want to buy, sell, rent, or invest, our bilingual Thai & English speaking team guides you from first viewing through negotiation and transfer. We cover Bangkok and properties nationwide, with transparent service and local know-how so you can find your next dream property with confidence.",
      features: [
        {
          icon: Building2,
          title: "Property Sales",
          description: "Find the perfect property for you — homes, condos, and more matched to your goals and budget.",
        },
        {
          icon: Key,
          title: "Property Rentals",
          description: "Wide selection of homes and condos for rent, with viewing support and lease guidance.",
        },
        {
          icon: TrendingUp,
          title: "Investment Advice",
          description: "Smart guidance for high-return opportunities across Bangkok and Thailand.",
        },
        {
          icon: Handshake,
          title: "Full Support",
          description: "From viewing to transfer, we handle the process so you avoid stress and costly missteps.",
        },
        {
          icon: MapPin,
          title: "Nationwide Coverage",
          description: "Properties in Bangkok and all over Thailand — local reach with one trusted partner.",
        },
        {
          icon: Shield,
          title: "Trusted & Reliable",
          description: "Professional, transparent service from a team that puts your satisfaction first.",
        },
        {
          icon: Users,
          title: "Local Team You Can Trust",
          description: "Friendly Thai & English speaking coordinators who negotiate the best deals for you.",
        },
      ],
      requirements: [
        "Tell us whether you want to buy, sell, rent, or invest — and your preferred timeline.",
        "Share budget range, preferred areas (Bangkok or other provinces), and property type.",
        "For sellers/landlords: property details, photos, ownership or lease documents, and target price.",
        "Valid contact details (phone / LINE @siamez / WhatsApp) for viewings and offers.",
        "Be ready for property viewings or document checks when needed.",
      ],
      processSteps: [
        {
          title: "Step 1: Share your property goals",
          description:
            "Tell us if you want to buy, sell, rent, or invest, plus budget, location preferences, and timeline.",
        },
        {
          title: "Step 2: Shortlist and viewings",
          description:
            "We match suitable listings or qualified buyers/tenants, then arrange viewings and market feedback.",
        },
        {
          title: "Step 3: Negotiation and paperwork",
          description:
            "We negotiate on your behalf and coordinate contracts, deposits, and transfer preparation.",
        },
        {
          title: "Step 4: Completion and handover",
          description:
            "From final checks to key handover or transfer day, we stay with you until the deal is done.",
        },
      ],
      documents: {
        foreigner: [
          "Passport / ID and contact details",
          "Budget and preferred areas / property type",
          "For buyers/investors: proof of funds when requested",
          "For sellers/landlords: title deed (Chanote) or ownership documents, floor plans, and photos",
          "Any existing listing agreements or agency paperwork",
        ],
      },
      processingTime: "Quote within 24 hours",
    },
    "car-motorbike-finder-selling-service": {
      subtitle:
        "Buy or sell your car or motorcycle in Thailand with one trusted team handling the full journey from search to handover.",
      overview:
        "At SiamEZ Auto & Bike Finder, we make buying and selling vehicles in Thailand simple, fast, and stress-free. Whether you are upgrading, relocating, or want a hassle-free deal, we handle everything from matching and negotiation to paperwork and registration.\n\nStart with our buy or sell form — no account needed — or book online and we'll send a custom quote. For buyers, we help you find the right car, motorcycle, van, or big bike based on your budget and needs. For sellers, we position your vehicle, screen serious buyers, and push for a fast sale at the best possible price.\n\nOur team has supported locals and expats for over 10 years. With transparent communication and start-to-finish support, you can move forward confidently without dealing with confusing steps alone.",
      features: [
        {
          icon: Car,
          title: "Find your dream vehicle",
          description:
            "We source cars, motorcycles, vans, and big bikes that match your goals, budget, and preferred specs.",
        },
        {
          icon: Handshake,
          title: "Best-price negotiation",
          description:
            "We negotiate on your behalf to secure better value when buying and stronger returns when selling.",
        },
        {
          icon: FileText,
          title: "Paperwork and registration handled",
          description:
            "Transfer documents, registrations, and process steps are managed for you from start to finish.",
        },
      ],
      requirements: [
        "Tell us whether you want to buy or sell (or both), and your timeline.",
        "For buyers: share budget, preferred vehicle type, brand/model, and must-have features.",
        "For sellers: share your vehicle details, photos, ownership documents, and target price.",
        "Provide valid contact details (phone/LINE/WhatsApp) for fast updates and offers.",
        "Be ready for vehicle inspection or appointment scheduling when needed.",
      ],
      processSteps: [
        {
          title: "Share your buy/sell brief",
          description:
            "Start with our buy or sell form (or contact us on LINE/WhatsApp). Tell us your budget, vehicle, and timeline so we can map the right approach.",
        },
        {
          title: "Market matching and negotiation",
          description:
            "We shortlist suitable options or qualified buyers, then negotiate to get the best practical deal for you.",
        },
        {
          title: "Verification and paperwork",
          description:
            "Our team coordinates key checks, transfer documents, and registration requirements to reduce risk and delays.",
        },
        {
          title: "Handover and completion",
          description:
            "We support final payment and handover steps, keeping the process smooth and transparent until complete.",
        },
      ],
      documents: {
        foreigner: [
          "Valid passport or Thai ID (for identity verification)",
          "Phone number and preferred contact channel (LINE/WhatsApp)",
          "Buyer brief (budget, type, and requirements) or seller brief (vehicle details and asking price)",
          "Vehicle ownership documents for sellers (registration book and related records)",
          "Additional transfer documents as required by the specific transaction",
        ],
      },
      processingTime:
        "Varies by vehicle availability and buyer/seller readiness",
      legalDisclaimer:
        "SiamEZ provides independent vehicle sourcing and selling assistance services. We are not connected to or endorsed by any government authority.",
      galleryImages: [
        {
          src: "/images/services/car-motorbike-finder-selling-poster.png",
          alt: "SiamEZ Auto and Bike Finder and Selling Service promotional poster",
          width: 682,
          height: 1024,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/other-bikes-cars-01.jpg",
          alt: "SiamEZ car and motorbike service customer vehicle showcase",
          width: 2048,
          height: 1536,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/other-bikes-cars-02.jpg",
          alt: "SiamEZ matched motorcycle and customer delivery photo",
          width: 1108,
          height: 1477,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/other-bikes-cars-03.jpg",
          alt: "SiamEZ bike finding and handover success photo",
          width: 1536,
          height: 2048,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/other-bikes-cars-04.jpg",
          alt: "SiamEZ car and bike sourcing support in Thailand",
          width: 1477,
          height: 1108,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/royal-enfield-01.jpg",
          alt: "Royal Enfield bike support case by SiamEZ",
          width: 720,
          height: 540,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/royal-enfield-02.jpg",
          alt: "Royal Enfield customer handover with SiamEZ assistance",
          width: 960,
          height: 1280,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/royal-enfield-03.jpg",
          alt: "Royal Enfield buy or sell service result from SiamEZ",
          width: 1536,
          height: 2048,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/triputh-01.jpg",
          alt: "Triputh vehicle matching and selling service photo by SiamEZ",
          width: 1108,
          height: 1477,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/triputh-02.jpg",
          alt: "Triputh motorcycle and car finding support by SiamEZ",
          width: 2048,
          height: 1536,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/new-bike-01.png",
          alt: "Black street motorcycle listing supported by SiamEZ",
          width: 960,
          height: 720,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/new-bike-02.png",
          alt: "Honda street motorcycle front side photo for buy or sell service",
          width: 960,
          height: 720,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/new-bike-03.png",
          alt: "Motorbike side profile prepared for SiamEZ sales support",
          width: 960,
          height: 720,
        },
        {
          src: "/images/services/car-motorbike-finder-selling/new-bike-04.png",
          alt: "Motorcycle front angle image for SiamEZ vehicle finder service",
          width: 960,
          height: 720,
        },
      ],
      galleryTitle: "SiamEZ Auto & Bike Finder service",
      galleryDescription:
        "Cars, motorcycles, vans, and big bikes — buy or sell with full support from negotiation to paperwork.",
    },
    "vehicle-registration": {
      subtitle:
        "We collect your car or motorcycle at home, go to the DLT on your behalf, and handle Bangkok registration — often in one day for BKK plates.",
      overview:
        "SiamEZ provides professional vehicle registration assistance across Thailand. We come to pick up your car or motorcycle at your home, go to the Department of Land Transport (DLT) on your behalf, and return the vehicle when the work is done — so you do not have to queue at the office.\n\nWhether you need to transfer ownership, renew your tax and insurance, change plates, or update your registration book, our team handles the paperwork and DLT process. We specialize in Bangkok one-day processing for both cars and motorcycles. For BKK-plated vehicles, we can often complete your registration within a single working day. Vehicles from other provinces may require additional time, and our team will provide a clear timeline when you inquire.\n\nWhat we handle: ownership transfers; tax and insurance renewals; plate changes; color or engine updates in the book; lost book replacement; and documentation for modified vehicles. Contact us with your specific situation — we will advise on the process.\n\nContact us via LINE, email, or phone to get started, ask about other provinces, or submit documents for online inspection.",
      features: [
        {
          icon: MapPin,
          title: "Home pickup, DLT on your behalf",
          description:
            "We collect your car or motorcycle at your home, complete the DLT visit for you, and bring it back when registration is finished.",
        },
        {
          icon: Car,
          title: "Bangkok one-day processing",
          description:
            "For BKK plates, we can often complete registration in one working day when the vehicle meets requirements.",
        },
        {
          icon: Shield,
          title: "DLT paperwork handled",
          description:
            "We manage forms, submissions, and coordination with the Department of Land Transport on your behalf.",
        },
        {
          icon: FileText,
          title: "Online document inspection",
          description:
            "Submit your documents for review before pickup so we can confirm everything is in order.",
        },
      ],
      requirements: [
        "Cars: vehicle must be original, with no modifications, and no excessive black smoke.",
        "Motorcycles: vehicle must be original, with no loud or illegal exhaust.",
        "Cases with missing documents or non-standard modifications may require staff inspection — we will advise after review.",
      ],
      processSteps: [
        {
          title: "Contact us",
          description:
            "Reach us on LINE, email, or phone. You can submit documents for online inspection before pickup.",
        },
        {
          title: "Home pickup",
          description:
            "We come to your home to collect your car or motorcycle (and the documents we confirmed) so you do not need to drive to the DLT.",
        },
        {
          title: "DLT on your behalf",
          description:
            "We go to the Department of Land Transport for you, prepare the file, and complete the agreed registration, transfer, or renewal.",
        },
        {
          title: "Vehicle returned, registration complete",
          description:
            "We return your car or motorcycle with updated registration, plates, or renewals as applicable, plus clear next steps for tax and insurance where needed.",
        },
      ],
      documents: {
        foreigner: [
          "Vehicle ownership or purchase documents (as applicable)",
          "Valid passport or ID",
          "Proof of address or residence where required by DLT",
          "Compulsory motor insurance (Por Ror Bor) and prior registration book for transfers or renewals",
          "Invoice from a registered dealer (required for engine changes)",
          "Existing plates, tax stickers, and any prior DLT correspondence",
          "Power of attorney so we can go to the DLT on your behalf (we will tell you if this is needed)",
        ],
      },
      processingTime: "Bangkok (BKK plates): often 1 business day; other provinces: timeline on inquiry",
      legalDisclaimer:
        "SiamEZ offers professional assistance and consultancy services as an independent company. We are not connected to or endorsed by the Thai government.",
      galleryVideoSrc: "/images/services/vehicle-registration/registration-video.mp4",
      galleryImages: [
        {
          src: "/images/services/vehicle-registration-poster.png",
          alt: "SiamEZ vehicle registration service — we pick up your car or motorcycle and handle DLT paperwork",
          width: 682,
          height: 1024,
        },
        {
          src: "/images/services/vehicle-registration/registration-honda-click.png",
          alt: "Customer with Thai vehicle tax sticker for year 2570 next to a white Honda Click motorcycle",
          width: 619,
          height: 1024,
        },
        {
          src: "/images/services/vehicle-registration/registration-honda-crv.png",
          alt: "Customer holding vehicle registration document next to a gray Honda CR-V with hood open",
          width: 1024,
          height: 768,
        },
        {
          src: "/images/services/vehicle-registration/registration-kawasaki-ninja.png",
          alt: "Customer with green registration card next to a lime green Kawasaki Ninja motorcycle",
          width: 1024,
          height: 768,
        },
        {
          src: "/images/services/vehicle-registration/registration-minivan.png",
          alt: "Customer holding blue Thai vehicle registration booklet in front of a silver minivan",
          width: 768,
          height: 1024,
        },
        {
          src: "/images/services/vehicle-registration/registration-bmw.png",
          alt: "Customer with vehicle registration document next to a dark BMW SUV",
          width: 768,
          height: 1024,
        },
      ],
    },
    "transportation-services": {
      subtitle: "Reliable airport transfers, city tours, and inter-city transportation with comfortable, well-maintained vehicles.",
      overview: "SiamEZ provides professional transportation services throughout Thailand. From airport pickups to city tours and inter-city travel, we offer comfortable vehicles with experienced drivers. Our fleet includes sedans, SUVs, vans, and buses to accommodate any group size.",
      features: [
        {
          icon: Shield,
          title: "Safe & Reliable",
          description: "All vehicles are well-maintained and drivers are licensed and experienced.",
        },
        {
          icon: Clock,
          title: "Punctual Service",
          description: "On-time pickups and drop-offs guaranteed.",
        },
      ],
      requirements: [
        "Pickup and destination addresses",
        "Date and time of service",
        "Number of passengers",
        "Luggage requirements",
        "Special requests (if any)",
      ],
      processSteps: [
        {
          title: "Step 1: Booking Request",
          description: "Contact us with your transportation needs including dates, times, and locations.",
        },
        {
          title: "Step 2: Quote & Confirmation",
          description: "Receive a quote for your trip and confirm the booking with payment details.",
        },
        {
          title: "Step 3: Vehicle Assignment",
          description: "We assign an appropriate vehicle and driver for your trip.",
        },
        {
          title: "Step 4: Service Delivery",
          description: "Enjoy your comfortable ride with our professional driver.",
        },
      ],
      documents: {
        foreigner: [
          "Contact Information",
          "Pickup/Destination Details",
          "Flight Information (for airport transfers)",
          "Special Requirements",
        ],
      },
      processingTime: "Same Day - Advance Booking",
    },
    "private-driver-service": {
      subtitle: "Professional private drivers for daily use, business trips, or special occasions with flexible packages.",
      overview: "Need a reliable driver for daily commutes, business meetings, or special events? SiamEZ offers private driver services with flexible packages. Our professional drivers are experienced, punctual, and familiar with Bangkok and surrounding areas. Choose from hourly, daily, or monthly packages.",
      features: [
        {
          icon: Shield,
          title: "Professional Drivers",
          description: "All drivers are licensed, experienced, and background-checked.",
        },
        {
          icon: Clock,
          title: "Flexible Packages",
          description: "Hourly, daily, or monthly packages to suit your needs.",
        },
      ],
      requirements: [
        "Service duration and schedule",
        "Preferred vehicle type",
        "Regular routes or destinations",
        "Special requirements",
      ],
      processSteps: [
        {
          title: "Step 1: Service Consultation",
          description: "Discuss your driving needs, schedule, and preferred vehicle type.",
        },
        {
          title: "Step 2: Package Selection",
          description: "Choose from hourly, daily, or monthly packages that best fit your needs.",
        },
        {
          title: "Step 3: Driver Assignment",
          description: "We assign a professional driver familiar with your routes and requirements.",
        },
        {
          title: "Step 4: Service Commencement",
          description: "Begin your private driver service with regular updates and support.",
        },
      ],
      documents: {
        foreigner: [
          "Contact Information",
          "Service Schedule",
          "Vehicle Preferences",
          "Route Information",
        ],
      },
      processingTime: "1 - 3 Business Days",
    },
    "basic-translation": {
      subtitle:
        "Simple per-page document translation with a fixed price — book online and pay when you submit your pages.",
      overview:
        "Basic Translation is for straightforward page-by-page work when you already know how many pages you need. Upload clear scans or photos, pay the fixed per-page rate, and receive your translation — without waiting for a custom certified package quote.\n\nUse this service for personal or internal documents where a government office, embassy, or the MFA does not require certification. If your receiving office needs certified translation or MFA legalisation, book Translation Services instead so the certification level matches the filing.\n\nSame-day turnaround is typical when scans are clear. Poor photos or complex layouts may take longer; your confirmation email notes the expected delivery.",
      features: [
        {
          icon: Zap,
          title: "Fixed per-page pricing",
          description: "Know the cost before you book. Pay online when you submit your pages.",
        },
        {
          icon: Clock,
          title: "Same-day turnaround",
          description: "Clear scans are typically completed the same day.",
        },
        {
          icon: FileText,
          title: "Online upload",
          description: "No office visit required — attach clear scans or photos at booking.",
        },
        {
          icon: Award,
          title: "Upgrade path when needed",
          description: "If an office later requires certification or MFA legalisation, move to Translation Services without starting from scratch.",
        },
      ],
      requirements: [
        "Clear scan or photo of each page to translate",
        "Source and target language",
        "Intended use (personal, internal, or official — official filings may need certified translation)",
        "Exact spelling notes for names, dates, and stamps that must stay unchanged",
      ],
      processSteps: [
        {
          title: "Upload your pages",
          description: "Book online and attach a clear scan or photo of each page.",
        },
        {
          title: "Pay the fixed rate",
          description: "Confirm the page count and pay when you submit.",
        },
        {
          title: "Receive your translation",
          description: "We return the translated pages. Ask us if you later need certification or MFA legalization.",
        },
        {
          title: "Optional certification upgrade",
          description: "If a receiving office rejects uncertified pages, book Translation Services for the certified or legalised version.",
        },
      ],
      documents: {
        foreigner: [
          "Clear scan or photo of each page",
          "Notes on names, dates, or stamps that must stay exact",
          "Receiving-office rules if you are unsure whether certification is required",
        ],
      },
      processingTime: "Same day",
    },
  };

  return content[slug] || {
    subtitle: "Professional assistance for your needs in Thailand.",
    overview: "We provide comprehensive support to help you navigate the process smoothly and efficiently.",
    features: [
      {
        icon: Shield,
        title: "Expert Guidance",
        description: "Professional support at every step.",
      },
      {
        icon: Clock,
        title: "Fast Service",
        description: "Quick turnaround times.",
      },
    ],
    requirements: [
      "Valid identification documents",
      "Completed application forms",
      "Required supporting documents",
    ],
    processSteps: [
      {
        title: "Step 1: Consultation",
        description: "Initial consultation to understand your needs.",
      },
      {
        title: "Step 2: Document Preparation",
        description: "We help prepare all necessary documents.",
      },
      {
        title: "Step 3: Submission",
        description: "Submit your application with our assistance.",
      },
      {
        title: "Step 4: Follow-up",
        description: "We track your application and keep you updated.",
      },
    ],
    documents: {
      foreigner: [
        "Valid Passport",
        "Application Forms",
        "Supporting Documents",
      ],
    },
  };
};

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
