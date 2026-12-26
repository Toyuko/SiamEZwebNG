/**
 * Seed services from siam-ez.com content and optional admin user.
 * Run: npm run db:seed (requires DATABASE_URL and prisma migrate/deploy or db push).
 */

import { Prisma, PrismaClient } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import {
  BENELLI_TRK_502X_IMAGE_URLS,
  BENELLI_TRK_502X_SLUG,
  benelliTrk502xListingDescription,
  benelliTrk502xSpecifications,
} from "./benelli-trk-502x-listing";
import {
  KAWASAKI_NINJA_ZX636R_2003_IMAGE_URLS,
  KAWASAKI_NINJA_ZX636R_2003_SLUG,
  kawasakiNinjaZx636r2003Description,
  kawasakiNinjaZx636r2003Specifications,
} from "./kawasaki-ninja-zx636r-2003-listing";
import {
  DUCATI_PANIGALE_R_2015_IMAGE_URLS,
  DUCATI_PANIGALE_R_2015_SLUG,
  ducatiPanigaleR2015Description,
  ducatiPanigaleR2015Specifications,
} from "./ducati-panigale-r-2015-listing";
import {
  HONDA_CB650F_2013_IMAGE_URLS,
  HONDA_CB650F_2013_SLUG,
  hondaCb650f2013Description,
  hondaCb650f2013Specifications,
} from "./honda-cb650f-2013-listing";
import {
  MAZDA_2_SEDAN_2017_IMAGE_URLS,
  MAZDA_2_SEDAN_2017_SLUG,
  mazda2Sedan2017Description,
  mazda2Sedan2017Specifications,
} from "./mazda-2-sedan-2017-listing";
import { SUNSET_SCOOTERS_BATCH_LISTINGS } from "./sunset-scooters-batch-listings";

const prisma = new PrismaClient();

function assertSeedAllowed(): void {
  const vercelEnv = process.env.VERCEL_ENV;
  const allow =
    process.env.ALLOW_PRODUCTION_SEED === "true" ||
    process.env.ALLOW_PRODUCTION_SEED === "1";
  if ((vercelEnv === "production" || vercelEnv === "preview") && !allow) {
    throw new Error(
      "Refusing to seed on Vercel production/preview. Set ALLOW_PRODUCTION_SEED=true only if intentional."
    );
  }
  if (process.env.NODE_ENV === "production" && vercelEnv === "production" && !allow) {
    throw new Error(
      "Refusing to seed production database. Set ALLOW_PRODUCTION_SEED=true only if intentional."
    );
  }
}

const services = [
  {
    slug: "marriage-registration",
    name: "Marriage Registration",
    shortDescription: "Complete assistance with Thai marriage registration, documentation, and legal requirements.",
    description: "We provide full support for marriage registration in Thailand, including documentation preparation, translation of required documents, and guidance through the legal process at the district office (Amphur).",
    type: "quote" as const,
    sortOrder: 1,
  },
  {
    slug: "translation-services",
    name: "Translation Services",
    shortDescription: "Certified translations for official documents, legal paperwork, and government submissions.",
    description: "Certified translation services for official documents, legal paperwork, and government submissions. Our translations are accepted by Thai authorities and embassies.",
    type: "quote" as const,
    sortOrder: 2,
  },
  {
    slug: "driver-license",
    name: "Driver's License",
    shortDescription:
      "Thai driver's license under 2026 DLT rules: conversion, renewal, new car/bike, IDP, and bilingual coordinators in Bangkok.",
    description:
      "Fast-track appointments, exam prep, and escorted DLT visits for conversion, renewal, new licenses, and IDP — updated for 2026 health, address, and theory requirements.",
    type: "quote" as const,
    sortOrder: 3,
  },
  {
    slug: "police-clearance",
    name: "Police Clearance",
    shortDescription: "Assistance with police clearance certificates and background checks for visas.",
    description: "Assistance with police clearance certificates and background checks required for visa applications and other official purposes in Thailand.",
    type: "quote" as const,
    sortOrder: 4,
  },
  {
    slug: "visa-services",
    name: "Visa Services",
    shortDescription: "Professional guidance on visa applications, extensions, and immigration matters.",
    description: "Professional guidance on visa applications, extensions, and immigration matters. We help with tourist visas, long-term stays, retirement visas, and business-related immigration.",
    type: "quote" as const,
    sortOrder: 5,
  },
  {
    slug: "construction-handyman",
    name: "Construction & Handyman",
    shortDescription: "Professional home repairs, renovations, and construction services for residential and commercial properties.",
    description: "Professional home repairs, renovations, and construction services for residential and commercial properties in Thailand.",
    type: "quote" as const,
    sortOrder: 6,
  },
  {
    slug: "real-estate-services",
    name: "Real Estate Services",
    shortDescription:
      "Buy, sell, rent, or invest in property across Thailand — simple, safe, and stress-free with a trusted local team.",
    description:
      "SiamEZ Real Estate Services helps you buy, sell, rent, or invest in property across Thailand. From finding the right home or condo to viewing, negotiation, and transfer, we make property simple, safe, and stress-free with a bilingual Thai & English speaking team.",
    type: "quote" as const,
    sortOrder: 7,
  },
  {
    slug: "car-motorbike-finder-selling-service",
    name: "Car & Motorbike Finding and Selling Service",
    shortDescription:
      "Buy or sell cars and motorcycles in Thailand with full negotiation, paperwork, and registration support — quote-based pricing.",
    description:
      "SiamEZ Auto & Bike Finder helps you buy or sell cars, motorcycles, vans, and big bikes in Thailand. We handle sourcing, negotiation, paperwork, and registration with transparent support for locals and expats. Service fees are quoted per vehicle and request.",
    type: "quote" as const,
    priceAmount: null,
    priceCurrency: "THB",
    sortOrder: 8,
  },
  {
    slug: "vehicle-registration",
    name: "Vehicle Registration",
    shortDescription:
      "Professional car and motorcycle registration in Bangkok — 1-day process for BKK plates; DLT paperwork and renewals handled for you.",
    description:
      "Professional vehicle registration assistance across Thailand: ownership transfers, tax and insurance renewals, plate changes, book updates, and lost book replacement. Bangkok one-day processing for qualifying BKK-plated cars and motorcycles; other provinces quoted on inquiry.",
    type: "quote" as const,
    sortOrder: 9,
  },
  {
    slug: "transportation-services",
    name: "Transportation Services",
    shortDescription: "Reliable airport transfers, city tours, and inter-city transportation with comfortable vehicles.",
    description: "Reliable airport transfers, city tours, and inter-city transportation with comfortable vehicles. Book for a single trip or regular transfers.",
    type: "quote" as const,
    sortOrder: 10,
  },
  {
    slug: "private-driver-service",
    name: "Private Driver Service",
    shortDescription: "Professional private drivers for daily use, business trips, or special occasions with flexible packages.",
    description: "Professional private drivers for daily use, business trips, or special occasions. Flexible hourly, daily, or monthly packages available.",
    type: "quote" as const,
    sortOrder: 11,
  },
  {
    slug: "basic-translation",
    name: "Basic Translation (Fixed Price)",
    shortDescription: "Simple document translation with fixed pricing per page.",
    description: "Simple certified translation for standard documents. Fixed price per page - pay immediately upon booking.",
    type: "fixed" as const,
    priceAmount: 50000, // 500 THB in satang (smallest unit)
    priceCurrency: "THB",
    sortOrder: 12,
  },
  {
    slug: "event-planning-venue-services",
    name: "Event Planning and Venue Services",
    shortDescription:
      "Event planning and venue services in partnership with The Red Door Bkk.",
    description:
      "We have partnered with The Red Door Bkk to bring you exceptional event planning and venue services.",
    type: "quote" as const,
    sortOrder: 13,
  },
  {
    slug: "teacher-support",
    name: "Teacher Support",
    shortDescription:
      "Document checks, degree legalization, and permit, visa, and work permit paperwork for foreign teachers and the schools hiring them.",
    description:
      "Support for foreign teachers who want to work in Thailand and for the schools hiring them. We work with genuine documents only.",
    type: "quote" as const,
    sortOrder: 14,
  },
];

async function main() {
  assertSeedAllowed();

  for (const s of services) {
    await prisma.service.upsert({
      where: { slug: s.slug },
      create: s,
      update: {
        name: s.name,
        shortDescription: s.shortDescription,
        description: s.description,
        type: s.type,
        sortOrder: s.sortOrder,
        ...("priceAmount" in s
          ? { priceAmount: s.priceAmount ?? null, priceCurrency: s.priceCurrency ?? "THB" }
          : {}),
      },
    });
  }
  console.log("Seeded", services.length, "services.");

  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@siamez.com").toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMeInProduction!";
  const hash = await bcrypt.hash(adminPassword, 10);
  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      name: "Admin",
      role: "admin",
      passwordHash: hash,
      active: true,
    },
    update: {
      name: "Admin",
      role: "admin",
      passwordHash: hash,
      active: true,
    },
  });
  console.log("Admin user ensured:", adminEmail);

  // Common typo / brand-style email (same password as SEED_ADMIN_PASSWORD)
  const brandAdminEmail = "siam@siamez.com";
  if (brandAdminEmail !== adminEmail) {
    await prisma.user.upsert({
      where: { email: brandAdminEmail },
      create: {
        email: brandAdminEmail,
        name: "Admin",
        role: "admin",
        passwordHash: hash,
        active: true,
      },
      update: {
        name: "Admin",
        role: "admin",
        passwordHash: hash,
        active: true,
      },
    });
    console.log("Admin user ensured:", brandAdminEmail);
  }

  const inquiriesAdminEmail = "inquiries@siam-ez.com";
  if (inquiriesAdminEmail !== adminEmail) {
    await prisma.user.upsert({
      where: { email: inquiriesAdminEmail },
      create: {
        email: inquiriesAdminEmail,
        name: "SiamEZ Inquiries",
        role: "admin",
        passwordHash: hash,
        active: true,
      },
      update: {
        name: "SiamEZ Inquiries",
        role: "admin",
        active: true,
      },
    });
    console.log("Admin user ensured:", inquiriesAdminEmail);
  }

  const customerEmail = (process.env.SEED_CUSTOMER_EMAIL ?? "customer@example.com").toLowerCase();
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD ?? "Customer123!";
  const customerHash = await bcrypt.hash(customerPassword, 10);
  await prisma.user.upsert({
    where: { email: customerEmail },
    create: {
      email: customerEmail,
      name: "Alex Thompson",
      role: "customer",
      passwordHash: customerHash,
      active: true,
    },
    update: {
      name: "Alex Thompson",
      role: "customer",
      passwordHash: customerHash,
      active: true,
    },
  });
  console.log("Customer user ensured:", customerEmail);

  const customerUser = await prisma.user.findUnique({
    where: { email: customerEmail },
    select: { id: true },
  });

  const freelancerEmail = (process.env.SEED_FREELANCER_EMAIL ?? "freelancer@example.com").toLowerCase();
  const freelancerPassword = process.env.SEED_FREELANCER_PASSWORD ?? "Freelancer123!";
  const freelancerHash = await bcrypt.hash(freelancerPassword, 10);
  const freelancerProfileData = {
    slug: "sam-freelancer",
    isPublic: true,
    title: "Thailand Relocation Specialist",
    skills: ["Translation", "Visa support", "Document prep"],
    bio: "Experienced Thailand relocation specialist helping expats with visas, documents, and settling in.",
    hourlyRate: 80_000,
    services: [
      {
        title: "Marriage Registration Assistance",
        description: "Full support for marriage registration at the district office.",
        price: 500_000,
        currency: "THB",
      },
      {
        title: "Document Translation (EN ↔ TH)",
        description: "Certified translation for official documents.",
        price: 150_000,
        currency: "THB",
      },
    ],
    verificationStatus: "verified" as const,
    averageRating: 4.8,
  };
  const freelancerUser = await prisma.user.upsert({
    where: { email: freelancerEmail },
    create: {
      email: freelancerEmail,
      name: "Sam Freelancer",
      role: "freelancer",
      passwordHash: freelancerHash,
      active: true,
    },
    update: {
      name: "Sam Freelancer",
      role: "freelancer",
      passwordHash: freelancerHash,
      active: true,
    },
    select: { id: true },
  });
  await prisma.freelancerProfile.upsert({
    where: { userId: freelancerUser.id },
    create: { userId: freelancerUser.id, ...freelancerProfileData },
    update: freelancerProfileData,
  });
  console.log("Freelancer user ensured:", freelancerEmail);

  const companyEmail = (process.env.SEED_COMPANY_EMAIL ?? "company@example.com").toLowerCase();
  const companyPassword = process.env.SEED_COMPANY_PASSWORD ?? "Company123!";
  const companyHash = await bcrypt.hash(companyPassword, 10);
  const companyUser = await prisma.user.upsert({
    where: { email: companyEmail },
    create: {
      email: companyEmail,
      name: "Bangkok Legal Partners",
      role: "company",
      passwordHash: companyHash,
      active: true,
    },
    update: {
      name: "Bangkok Legal Partners",
      role: "company",
      passwordHash: companyHash,
      active: true,
    },
    select: { id: true },
  });
  const companyProfileData = {
    slug: "bangkok-legal-partners",
    companyName: "Bangkok Legal Partners",
    website: "https://example.com",
    description:
      "Full-service corporate and immigration support for foreign businesses operating in Thailand.",
    industry: "Legal Services",
    companySize: "11-50",
    taxId: "0105551234567",
    address: "Sukhumvit Rd, Bangkok, Thailand",
    isVerified: true,
  };
  const company = await prisma.company.upsert({
    where: { userId: companyUser.id },
    create: { userId: companyUser.id, ...companyProfileData },
    update: companyProfileData,
  });
  const existingPosting = await prisma.jobPosting.findFirst({
    where: { companyId: company.id, title: "Thai-English legal translator (contract)" },
  });
  if (!existingPosting) {
    await prisma.jobPosting.create({
      data: {
        companyId: company.id,
        title: "Thai-English legal translator (contract)",
        description:
          "Translate and certify corporate contracts for a Bangkok-based foreign investment firm. Remote-friendly with occasional in-person meetings.",
        budget: 250_000,
        currency: "THB",
        requiredSkills: ["Translation", "Legal", "Thai", "English"],
        status: "OPEN",
      },
    });
  }
  const existingAd = await prisma.adCampaign.findFirst({
    where: { companyId: company.id, title: "Hire verified freelancers with BLP" },
  });
  if (!existingAd) {
    await prisma.adCampaign.create({
      data: {
        companyId: company.id,
        title: "Hire verified freelancers with BLP",
        imageUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1200",
        targetUrl: "https://example.com/careers",
        budget: 50_000,
        dailyLimit: 5_000,
        impressions: 120,
        clicks: 8,
        status: "ACTIVE",
      },
    });
  }
  console.log("Company user ensured:", companyEmail);

  if (customerUser) {
    const sampleJobs = [
      {
        title: "Company registration document review",
        description:
          "Review Thai company registration documents and prepare an English summary for foreign directors.",
        amount: 450_000,
      },
      {
        title: "Work permit application support",
        description:
          "Assist a Bangkok-based company with work permit paperwork and BOI liaison.",
        amount: 850_000,
      },
      {
        title: "Thai-English contract translation",
        description:
          "Translate a 12-page service agreement between a Thai vendor and EU buyer.",
        amount: 120_000,
      },
    ];

    for (const job of sampleJobs) {
      const existing = await prisma.job.findFirst({
        where: { title: job.title, postedById: customerUser.id },
      });
      if (!existing) {
        await prisma.job.create({
          data: {
            ...job,
            currency: "THB",
            postedById: customerUser.id,
            status: "open",
          },
        });
      }
    }
    console.log("Sample freelancer jobs ensured for customer:", customerEmail);
  }

  const adminForListings = await prisma.user.findFirst({
    where: { role: "admin" },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });

  // Sales upserts: heroMediaType / heroImageUrl / heroVideoUrl are set only on create so
  // re-seeding refreshes catalog copy and galleries without overwriting admin "Set hero" picks.
  const heroUrl = BENELLI_TRK_502X_IMAGE_URLS[0];
  if (!heroUrl) {
    console.warn("Benelli TRK 502X seed skipped: no image URLs.");
  } else {
    await prisma.salesVehicle.upsert({
      where: { slug: BENELLI_TRK_502X_SLUG },
      create: {
        slug: BENELLI_TRK_502X_SLUG,
        title: "2022 Benelli TRK 502X ABS",
        make: "Benelli",
        model: "TRK 502X ABS",
        year: 2022,
        mileageKm: 6898,
        priceAmount: 149_800,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: heroUrl,
        heroVideoUrl: null,
        imageUrls: BENELLI_TRK_502X_IMAGE_URLS,
        videoUrls: [],
        description: benelliTrk502xListingDescription,
        specifications: benelliTrk502xSpecifications,
        published: true,
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: "2022 Benelli TRK 502X ABS",
        make: "Benelli",
        model: "TRK 502X ABS",
        year: 2022,
        mileageKm: 6898,
        priceAmount: 149_800,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        imageUrls: BENELLI_TRK_502X_IMAGE_URLS,
        videoUrls: [],
        description: benelliTrk502xListingDescription,
        specifications: benelliTrk502xSpecifications,
        published: true,
      },
    });
    console.log("Sales listing upserted:", BENELLI_TRK_502X_SLUG, `(${BENELLI_TRK_502X_IMAGE_URLS.length} photos)`);
  }

  const kawasakiHeroUrl = KAWASAKI_NINJA_ZX636R_2003_IMAGE_URLS[0];
  if (!kawasakiHeroUrl) {
    console.warn("Kawasaki Ninja ZX-636R seed skipped: no image URLs.");
  } else {
    await prisma.salesVehicle.upsert({
      where: { slug: KAWASAKI_NINJA_ZX636R_2003_SLUG },
      create: {
        slug: KAWASAKI_NINJA_ZX636R_2003_SLUG,
        title: "2003 Kawasaki Ninja ZX-636R",
        make: "Kawasaki",
        model: "Ninja ZX-636R",
        year: 2003,
        mileageKm: 41_000,
        priceAmount: 109_000,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: kawasakiHeroUrl,
        heroVideoUrl: null,
        imageUrls: KAWASAKI_NINJA_ZX636R_2003_IMAGE_URLS,
        videoUrls: [],
        description: kawasakiNinjaZx636r2003Description,
        specifications: kawasakiNinjaZx636r2003Specifications,
        published: true,
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: "2003 Kawasaki Ninja ZX-636R",
        make: "Kawasaki",
        model: "Ninja ZX-636R",
        year: 2003,
        mileageKm: 41_000,
        priceAmount: 109_000,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        imageUrls: KAWASAKI_NINJA_ZX636R_2003_IMAGE_URLS,
        videoUrls: [],
        description: kawasakiNinjaZx636r2003Description,
        specifications: kawasakiNinjaZx636r2003Specifications,
        published: true,
      },
    });
    console.log(
      "Sales listing upserted:",
      KAWASAKI_NINJA_ZX636R_2003_SLUG,
      `(${KAWASAKI_NINJA_ZX636R_2003_IMAGE_URLS.length} photos)`
    );
  }

  const ducatiHeroUrl = DUCATI_PANIGALE_R_2015_IMAGE_URLS[0];
  if (!ducatiHeroUrl) {
    console.warn("Ducati Panigale R seed skipped: no image URLs.");
  } else {
    await prisma.salesVehicle.upsert({
      where: { slug: DUCATI_PANIGALE_R_2015_SLUG },
      create: {
        slug: DUCATI_PANIGALE_R_2015_SLUG,
        title: "2015 Ducati Panigale R",
        make: "Ducati",
        model: "Panigale R",
        year: 2015,
        mileageKm: 17_200,
        priceAmount: 450_000,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: ducatiHeroUrl,
        heroVideoUrl: null,
        imageUrls: DUCATI_PANIGALE_R_2015_IMAGE_URLS,
        videoUrls: [],
        description: ducatiPanigaleR2015Description,
        specifications: ducatiPanigaleR2015Specifications,
        published: true,
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: "2015 Ducati Panigale R",
        make: "Ducati",
        model: "Panigale R",
        year: 2015,
        mileageKm: 17_200,
        priceAmount: 450_000,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        imageUrls: DUCATI_PANIGALE_R_2015_IMAGE_URLS,
        videoUrls: [],
        description: ducatiPanigaleR2015Description,
        specifications: ducatiPanigaleR2015Specifications,
        published: true,
      },
    });
    console.log(
      "Sales listing upserted:",
      DUCATI_PANIGALE_R_2015_SLUG,
      `(${DUCATI_PANIGALE_R_2015_IMAGE_URLS.length} photos)`
    );
  }

  const hondaCbHeroUrl = HONDA_CB650F_2013_IMAGE_URLS[0];
  if (!hondaCbHeroUrl) {
    console.warn("Honda CB650F 2013 seed skipped: no image URLs.");
  } else {
    await prisma.salesVehicle.upsert({
      where: { slug: HONDA_CB650F_2013_SLUG },
      create: {
        slug: HONDA_CB650F_2013_SLUG,
        title: "2013 Honda CB650F — Black & Gold Custom",
        make: "Honda",
        model: "CB650F",
        year: 2013,
        mileageKm: 30_000,
        priceAmount: 0,
        priceCurrency: "THB",
        category: "motorcycle",
        sellerKind: "private",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: hondaCbHeroUrl,
        heroVideoUrl: null,
        imageUrls: HONDA_CB650F_2013_IMAGE_URLS,
        videoUrls: [],
        description: hondaCb650f2013Description,
        specifications: hondaCb650f2013Specifications,
        published: true,
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: "2013 Honda CB650F — Black & Gold Custom",
        make: "Honda",
        model: "CB650F",
        year: 2013,
        mileageKm: 30_000,
        priceAmount: 0,
        priceCurrency: "THB",
        category: "motorcycle",
        sellerKind: "private",
        status: "available",
        imageUrls: HONDA_CB650F_2013_IMAGE_URLS,
        videoUrls: [],
        description: hondaCb650f2013Description,
        specifications: hondaCb650f2013Specifications,
        published: true,
      },
    });
    console.log(
      "Sales listing upserted:",
      HONDA_CB650F_2013_SLUG,
      `(${HONDA_CB650F_2013_IMAGE_URLS.length} photos)`
    );
  }

  const mazdaHeroUrl = MAZDA_2_SEDAN_2017_IMAGE_URLS[0];
  if (!mazdaHeroUrl) {
    console.warn("Mazda 2 Sedan 2017 seed skipped: no image URLs.");
  } else {
    await prisma.salesVehicle.upsert({
      where: { slug: MAZDA_2_SEDAN_2017_SLUG },
      create: {
        slug: MAZDA_2_SEDAN_2017_SLUG,
        title: "2017 Mazda 2 Sedan 1.3 Skyactiv Auto",
        make: "Mazda",
        model: "2 Sedan",
        year: 2017,
        mileageKm: 105_360,
        priceAmount: 285_000,
        priceCurrency: "THB",
        category: "car",
        sellerKind: "private",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: mazdaHeroUrl,
        heroVideoUrl: null,
        imageUrls: MAZDA_2_SEDAN_2017_IMAGE_URLS,
        videoUrls: [],
        description: mazda2Sedan2017Description,
        specifications: mazda2Sedan2017Specifications,
        published: true,
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: "2017 Mazda 2 Sedan 1.3 Skyactiv Auto",
        make: "Mazda",
        model: "2 Sedan",
        year: 2017,
        mileageKm: 105_360,
        priceAmount: 285_000,
        priceCurrency: "THB",
        category: "car",
        sellerKind: "private",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: mazdaHeroUrl,
        heroVideoUrl: null,
        imageUrls: MAZDA_2_SEDAN_2017_IMAGE_URLS,
        videoUrls: [],
        description: mazda2Sedan2017Description,
        specifications: mazda2Sedan2017Specifications,
        published: true,
      },
    });
    console.log(
      "Sales listing upserted:",
      MAZDA_2_SEDAN_2017_SLUG,
      `(${MAZDA_2_SEDAN_2017_IMAGE_URLS.length} photos)`
    );
  }

  for (const listing of SUNSET_SCOOTERS_BATCH_LISTINGS) {
    const hero = listing.imageUrls[0];
    if (!hero) {
      console.warn("Sunset batch listing skipped (no images):", listing.slug);
      continue;
    }
    await prisma.salesVehicle.upsert({
      where: { slug: listing.slug },
      create: {
        slug: listing.slug,
        title: listing.title,
        make: listing.make,
        model: listing.model,
        year: listing.year,
        mileageKm: listing.mileageKm,
        priceAmount: listing.priceAmount,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        heroMediaType: "image",
        heroImageUrl: hero,
        heroVideoUrl: null,
        imageUrls: listing.imageUrls,
        videoUrls: [],
        description: listing.description,
        specifications: listing.specifications,
        published: true,
        sellerKind: "dealer",
        createdById: adminForListings?.id ?? null,
      },
      update: {
        title: listing.title,
        make: listing.make,
        model: listing.model,
        year: listing.year,
        mileageKm: listing.mileageKm,
        priceAmount: listing.priceAmount,
        priceCurrency: "THB",
        category: "motorcycle",
        status: "available",
        imageUrls: listing.imageUrls,
        videoUrls: [],
        description: listing.description,
        specifications: listing.specifications,
        published: true,
        sellerKind: "dealer",
      },
    });
    console.log("Sales listing upserted:", listing.slug, `(${listing.imageUrls.length} photos)`);
  }

  // Platform Wave M4 — example life event journey (admin-editable after seed).
  await seedMovingToThailandLifeEvent();

  // Platform Wave M7 — universal workflow templates (inspection + viewing).
  await seedWorkflowTemplates();

  // Driver's license renewal follow-up demo records.
  await seedDriverLicenseRenewals();

  // Generalized follow-up templates + cross-service examples.
  await seedFollowUpSystem();

  // Financial management demo cases + operating expenses.
  await seedFinancialDemoData();

  // Platform 2.0 — configurable recommendation graph defaults.
  await seedRecommendationEdges();
}

/**
 * "Moving to Thailand" checklist:
 * property → translation → driver license → vehicle finder → vehicle registration
 * Links existing service slugs / marketplace directories (cuid listing URLs when listingId set).
 */
/** Demo driver's license renewal follow-ups for local/dev. */
async function seedDriverLicenseRenewals() {
  const admin = await prisma.user.findFirst({
    where: { role: "admin" },
    select: { id: true },
  });
  const dlService = await prisma.service.findUnique({
    where: { slug: "driver-license" },
    select: { id: true },
  });

  const customers = [
    {
      email: "dl-customer-a@example.com",
      name: "Customer A (2→5 future)",
      phone: "+66811110001",
    },
    {
      email: "dl-customer-b@example.com",
      name: "Customer B (reminder due)",
      phone: "+66811110002",
    },
    {
      email: "dl-customer-c@example.com",
      name: "Customer C (reminder sent)",
      phone: "+66811110003",
    },
    {
      email: "dl-customer-d@example.com",
      name: "Customer D (renewed)",
      phone: "+66811110004",
    },
    {
      email: "dl-no-email@invalid.local",
      name: "Customer E (no usable email path)",
      phone: "+66811110005",
    },
  ];

  const ids: string[] = [];
  for (const c of customers) {
    const user = await prisma.user.upsert({
      where: { email: c.email },
      create: {
        email: c.email,
        name: c.name,
        phone: c.phone,
        role: "customer",
        active: true,
      },
      update: {
        name: c.name,
        phone: c.phone,
        role: "customer",
        active: true,
      },
    });
    ids.push(user.id);
  }

  // Also attach a sample renewal to the primary seed customer when present
  const primary = await prisma.user.findUnique({
    where: { email: (process.env.SEED_CUSTOMER_EMAIL ?? "customer@example.com").toLowerCase() },
    select: { id: true },
  });

  const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

  const samples: Array<{
    clientId: string;
    renewalType: "DRIVER_LICENSE_2_TO_5" | "DRIVER_LICENSE_5_TO_5";
    issueDate: Date;
    expiryDate: Date;
    nextRenewalDate: Date;
    reminderDate: Date;
    status: "UPCOMING" | "REMINDER_DUE" | "REMINDER_SENT" | "RENEWED";
    reminderSentAt?: Date | null;
    notes: string;
  }> = [
    {
      clientId: ids[0]!,
      renewalType: "DRIVER_LICENSE_2_TO_5",
      issueDate: utc(2026, 9, 15),
      expiryDate: utc(2031, 9, 15),
      nextRenewalDate: utc(2031, 9, 15),
      reminderDate: utc(2031, 8, 15),
      status: "UPCOMING",
      notes: "Seed: 2→5 renewed recently, future reminder",
    },
    {
      clientId: ids[1]!,
      renewalType: "DRIVER_LICENSE_5_TO_5",
      issueDate: utc(2021, 9, 20),
      expiryDate: utc(2026, 9, 20),
      nextRenewalDate: utc(2026, 9, 20),
      reminderDate: utc(2026, 8, 20),
      status: "REMINDER_DUE",
      notes: "Seed: reminder due soon / overdue for demo",
    },
    {
      clientId: ids[2]!,
      renewalType: "DRIVER_LICENSE_5_TO_5",
      issueDate: utc(2021, 3, 10),
      expiryDate: utc(2026, 3, 10),
      nextRenewalDate: utc(2026, 3, 10),
      reminderDate: utc(2026, 2, 10),
      status: "REMINDER_SENT",
      reminderSentAt: utc(2026, 2, 10),
      notes: "Seed: reminder already sent",
    },
    {
      clientId: ids[3]!,
      renewalType: "DRIVER_LICENSE_2_TO_5",
      issueDate: utc(2020, 1, 5),
      expiryDate: utc(2025, 1, 5),
      nextRenewalDate: utc(2025, 1, 5),
      reminderDate: utc(2024, 12, 5),
      status: "RENEWED",
      reminderSentAt: utc(2024, 12, 5),
      notes: "Seed: already renewed",
    },
    {
      clientId: ids[4]!,
      renewalType: "DRIVER_LICENSE_5_TO_5",
      issueDate: utc(2021, 6, 1),
      expiryDate: utc(2026, 6, 1),
      nextRenewalDate: utc(2026, 6, 1),
      reminderDate: utc(2026, 5, 1),
      status: "REMINDER_DUE",
      notes: "Seed: customer with odd email for missing-email cron path",
    },
  ];

  if (primary?.id) {
    samples.push({
      clientId: primary.id,
      renewalType: "DRIVER_LICENSE_2_TO_5",
      issueDate: utc(2026, 9, 1),
      expiryDate: utc(2031, 9, 1),
      nextRenewalDate: utc(2031, 9, 1),
      reminderDate: utc(2031, 8, 1),
      status: "UPCOMING",
      notes: "Seed: primary demo customer license",
    });
  }

  // Clear previous seed samples for these clients then recreate (idempotent-ish)
  const clientIds = [...ids, ...(primary?.id ? [primary.id] : [])];
  await prisma.driverLicenseRenewal.deleteMany({
    where: { clientId: { in: clientIds } },
  });
  await prisma.followUp.deleteMany({
    where: {
      clientId: { in: clientIds },
      followUpType: "RENEWAL",
      metadata: { path: ["seed"], equals: true },
    },
  });

  for (const s of samples) {
    const followUp = await prisma.followUp.create({
      data: {
        clientId: s.clientId,
        serviceId: dlService?.id ?? null,
        title: "Driver's License Renewal Reminder",
        description: s.notes,
        followUpType: "RENEWAL",
        dueDate: s.reminderDate,
        status:
          s.status === "RENEWED"
            ? "COMPLETED"
            : s.status === "REMINDER_DUE" || s.status === "REMINDER_SENT"
              ? "DUE"
              : "PENDING",
        priority: "HIGH",
        assignedStaffId: admin?.id ?? null,
        emailReminderEnabled: true,
        emailReminderDate: s.reminderDate,
        reminderSentAt: s.reminderSentAt ?? null,
        reminderStatus: s.reminderSentAt ? "SENT" : "SCHEDULED",
        reminderSendMethod: s.reminderSentAt ? "AUTOMATIC" : null,
        completedAt: s.status === "RENEWED" ? s.reminderSentAt ?? new Date() : null,
        notes: s.notes,
        createdById: admin?.id ?? null,
        metadata: {
          domain: "driver_license_renewal",
          renewalType: s.renewalType,
          seed: true,
        },
      },
    });

    const created = await prisma.driverLicenseRenewal.create({
      data: {
        clientId: s.clientId,
        assignedStaffId: admin?.id ?? null,
        followUpId: followUp.id,
        renewalType: s.renewalType,
        issueDate: s.issueDate,
        expiryDate: s.expiryDate,
        nextRenewalDate: s.nextRenewalDate,
        reminderDate: s.reminderDate,
        status: s.status,
        reminderSentAt: s.reminderSentAt ?? null,
        reminderSendMethod: s.reminderSentAt ? "AUTOMATIC" : null,
        notes: s.notes,
      },
    });
    await prisma.driverLicenseRenewalActivity.create({
      data: {
        renewalId: created.id,
        type: "CREATED",
        toStatus: s.status,
        actorId: admin?.id ?? null,
        note: "Seeded development record",
      },
    });
    await prisma.followUpActivity.create({
      data: {
        followUpId: followUp.id,
        type: "CREATED",
        toStatus: followUp.status,
        actorId: admin?.id ?? null,
        note: "Seeded DL renewal follow-up",
      },
    });
  }


  console.log("Driver's license renewals seeded:", samples.length);
}

/** Generalized follow-up templates and sample follow-ups across services. */
async function seedFollowUpSystem() {
  const admin = await prisma.user.findFirst({
    where: { role: "admin" },
    select: { id: true },
  });
  const customer = await prisma.user.findUnique({
    where: { email: (process.env.SEED_CUSTOMER_EMAIL ?? "customer@example.com").toLowerCase() },
    select: { id: true, name: true },
  });

  const bySlug = async (slug: string) =>
    prisma.service.findUnique({ where: { slug }, select: { id: true, name: true, slug: true } });

  const [dl, vehicleReg, vehicleRepair, translation, realEstate] = await Promise.all([
    bySlug("driver-license"),
    bySlug("vehicle-registration"),
    bySlug("construction-handyman"),
    bySlug("translation-services"),
    bySlug("real-estate-services"),
  ]);

  const templates: Array<{
    name: string;
    serviceSlug: string | null;
    serviceId: string | null;
    followUpType: "RENEWAL" | "CHECK_IN" | "SALES" | "QUOTE" | "DOCUMENT_REQUEST" | "REVIEW";
    delayValue: number;
    delayUnit: "DAYS" | "MONTHS";
    delayDirection: "BEFORE" | "AFTER";
    triggerEvent: "CASE_COMPLETED" | "QUOTE_SENT" | "EXPIRY_DATE" | "MANUAL" | "SERVICE_COMPLETED";
    autoApply: boolean;
    priority: "NORMAL" | "HIGH";
    emailSubject: string;
    emailBody: string;
    description: string;
  }> = [
    {
      name: "Driver's license renewal (30 days before expiry)",
      serviceSlug: "driver-license",
      serviceId: dl?.id ?? null,
      followUpType: "RENEWAL",
      delayValue: 30,
      delayUnit: "DAYS",
      delayDirection: "BEFORE",
      triggerEvent: "EXPIRY_DATE",
      autoApply: false,
      priority: "HIGH",
      emailSubject: "Your Thai Driver's License Renewal is Coming Up – SiamEZ",
      emailBody:
        "Hello [Customer Name],\n\nThis is a friendly reminder that your Thai driver's license renewal is coming up.\n\nIf you would like SiamEZ to assist, please contact us.\n\nSiamEZ",
      description: "Remind customer 30 days before license expiry",
    },
    {
      name: "Vehicle registration / tax renewal",
      serviceSlug: "vehicle-registration",
      serviceId: vehicleReg?.id ?? null,
      followUpType: "RENEWAL",
      delayValue: 30,
      delayUnit: "DAYS",
      delayDirection: "BEFORE",
      triggerEvent: "EXPIRY_DATE",
      autoApply: false,
      priority: "HIGH",
      emailSubject: "SiamEZ Follow-Up – Vehicle registration renewal",
      emailBody:
        "Hello [Customer Name],\n\nYour vehicle registration / tax renewal is coming up. SiamEZ can help with the paperwork.\n\nSiamEZ",
      description: "30 days before registration/tax renewal",
    },
    {
      name: "Vehicle / project check-in",
      serviceSlug: "construction-handyman",
      serviceId: vehicleRepair?.id ?? null,
      followUpType: "CHECK_IN",
      delayValue: 7,
      delayUnit: "DAYS",
      delayDirection: "AFTER",
      triggerEvent: "CASE_COMPLETED",
      autoApply: true,
      priority: "NORMAL",
      emailSubject: "SiamEZ Follow-Up – How did everything go?",
      emailBody:
        "Hello [Customer Name],\n\nThis is a friendly check-in from SiamEZ after your recent service. Is everything working as expected?\n\nSiamEZ",
      description: "7 days after completion (repair / construction / handyman)",
    },
    {
      name: "Check customer satisfaction",
      serviceSlug: null,
      serviceId: null,
      followUpType: "REVIEW",
      delayValue: 7,
      delayUnit: "DAYS",
      delayDirection: "AFTER",
      triggerEvent: "SERVICE_COMPLETED",
      autoApply: false,
      priority: "NORMAL",
      emailSubject: "SiamEZ Follow-Up – How was your experience?",
      emailBody:
        "Hello [Customer Name],\n\nThank you for choosing SiamEZ. We would love to know how your recent service went.\n\nSiamEZ",
      description: "7 days after any service completion",
    },
    {
      name: "Quote follow-up",
      serviceSlug: null,
      serviceId: null,
      followUpType: "QUOTE",
      delayValue: 3,
      delayUnit: "DAYS",
      delayDirection: "AFTER",
      triggerEvent: "QUOTE_SENT",
      autoApply: true,
      priority: "HIGH",
      emailSubject: "SiamEZ Follow-Up – Your quote",
      emailBody:
        "Hello [Customer Name],\n\nJust checking in on the quote we sent. Happy to answer any questions.\n\nSiamEZ",
      description: "3 days after quote sent",
    },
    {
      name: "Translation document follow-up",
      serviceSlug: "translation-services",
      serviceId: translation?.id ?? null,
      followUpType: "DOCUMENT_REQUEST",
      delayValue: 3,
      delayUnit: "DAYS",
      delayDirection: "AFTER",
      triggerEvent: "CASE_COMPLETED",
      autoApply: false,
      priority: "NORMAL",
      emailSubject: "SiamEZ Follow-Up – Additional documents",
      emailBody:
        "Hello [Customer Name],\n\nFollowing up regarding your translation / legalization request. Please let us know if additional documents are needed.\n\nSiamEZ",
      description: "Document completion follow-up",
    },
    {
      name: "Real estate lead follow-up",
      serviceSlug: "real-estate-services",
      serviceId: realEstate?.id ?? null,
      followUpType: "SALES",
      delayValue: 2,
      delayUnit: "DAYS",
      delayDirection: "AFTER",
      triggerEvent: "MANUAL",
      autoApply: false,
      priority: "HIGH",
      emailSubject: "SiamEZ Follow-Up – Property viewing",
      emailBody:
        "Hello [Customer Name],\n\nFollowing up after your property enquiry / viewing. How can we help with next steps?\n\nSiamEZ",
      description: "2 days after contact or viewing",
    },
  ];

  for (const t of templates) {
    const existing = await prisma.followUpTemplate.findFirst({
      where: { name: t.name },
      select: { id: true },
    });
    const data = {
      name: t.name,
      description: t.description,
      serviceId: t.serviceId,
      serviceSlug: t.serviceSlug,
      followUpType: t.followUpType,
      priority: t.priority,
      delayValue: t.delayValue,
      delayUnit: t.delayUnit,
      delayDirection: t.delayDirection,
      triggerEvent: t.triggerEvent,
      reminderEnabled: true,
      reminderOffsetValue: 0,
      reminderOffsetUnit: "DAYS" as const,
      reminderOffsetDirection: "BEFORE" as const,
      emailEnabled: true,
      emailSubject: t.emailSubject,
      emailBody: t.emailBody,
      defaultAssigneeId: admin?.id ?? null,
      autoApply: t.autoApply,
      active: true,
      createdById: admin?.id ?? null,
    };
    if (existing) {
      await prisma.followUpTemplate.update({ where: { id: existing.id }, data });
    } else {
      await prisma.followUpTemplate.create({ data });
    }
  }

  if (customer?.id) {
    const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
    const examples = [
      {
        title: "Vehicle registration tax renewal",
        serviceId: vehicleReg?.id ?? null,
        followUpType: "RENEWAL" as const,
        dueDate: utc(2026, 10, 12),
        priority: "NORMAL" as const,
        description: "Follow up about annual vehicle tax / registration renewal.",
      },
      {
        title: "Project / repair check-in",
        serviceId: vehicleRepair?.id ?? null,
        followUpType: "CHECK_IN" as const,
        dueDate: utc(2026, 9, 20),
        priority: "NORMAL" as const,
        description: "Confirm everything is operating correctly after the service.",
      },
      {
        title: "Translation — additional documents",
        serviceId: translation?.id ?? null,
        followUpType: "DOCUMENT_REQUEST" as const,
        dueDate: utc(2026, 9, 16),
        priority: "HIGH" as const,
        description: "Request remaining source documents for legalization.",
      },
      {
        title: "Quote follow-up",
        serviceId: null,
        followUpType: "QUOTE" as const,
        dueDate: utc(2026, 9, 16),
        priority: "HIGH" as const,
        description: "Follow up on the quote sent 3 days ago.",
      },
      {
        title: "Real estate viewing follow-up",
        serviceId: realEstate?.id ?? null,
        followUpType: "SALES" as const,
        dueDate: utc(2026, 9, 15),
        priority: "NORMAL" as const,
        description: "Follow up after property viewing.",
      },
    ];

    await prisma.followUp.deleteMany({
      where: {
        clientId: customer.id,
        metadata: { path: ["seedExample"], equals: true },
      },
    });

    for (const ex of examples) {
      await prisma.followUp.create({
        data: {
          clientId: customer.id,
          serviceId: ex.serviceId,
          title: ex.title,
          description: ex.description,
          followUpType: ex.followUpType,
          dueDate: ex.dueDate,
          status: "PENDING",
          priority: ex.priority,
          assignedStaffId: admin?.id ?? null,
          emailReminderEnabled: true,
          emailReminderDate: ex.dueDate,
          reminderStatus: "SCHEDULED",
          createdById: admin?.id ?? null,
          metadata: { seedExample: true },
        },
      });
    }
    console.log("Follow-up examples seeded for", customer.name);
  }

  console.log("Follow-up templates seeded:", templates.length);
}

async function seedMovingToThailandLifeEvent() {
  const key = "moving-to-thailand";
  const event = await prisma.lifeEvent.upsert({
    where: { key },
    create: {
      key,
      titleEn: "Moving to Thailand",
      titleTh: "ย้ายมาอยู่ประเทศไทย",
      descriptionEn:
        "A guided checklist for settling in: find a home, translate documents, get a Thai driver's license, source a vehicle, and complete registration.",
      descriptionTh:
        "เช็กลิสต์สำหรับตั้งถิ่นฐาน: หาที่อยู่ แปลเอกสาร ทำใบขับขี่ไทย หารถ และจดทะเบียน",
      active: true,
      sortOrder: 1,
    },
    update: {
      titleEn: "Moving to Thailand",
      titleTh: "ย้ายมาอยู่ประเทศไทย",
      descriptionEn:
        "A guided checklist for settling in: find a home, translate documents, get a Thai driver's license, source a vehicle, and complete registration.",
      descriptionTh:
        "เช็กลิสต์สำหรับตั้งถิ่นฐาน: หาที่อยู่ แปลเอกสาร ทำใบขับขี่ไทย หารถ และจดทะเบียน",
      active: true,
      sortOrder: 1,
    },
  });

  const steps: Array<{
    titleEn: string;
    titleTh: string;
    descriptionEn: string;
    descriptionTh: string;
    sortOrder: number;
    target: Prisma.InputJsonValue;
  }> = [
    {
      titleEn: "Find a place to live",
      titleTh: "หาที่อยู่อาศัย",
      descriptionEn: "Browse property listings for sale or rent.",
      descriptionTh: "ค้นหารายการอสังหาริมทรัพย์เพื่อซื้อหรือเช่า",
      sortOrder: 1,
      target: {
        listingType: "property",
        listingFilters: { listingType: "rent" },
        serviceSlug: "real-estate-services",
      },
    },
    {
      titleEn: "Translate official documents",
      titleTh: "แปลเอกสารราชการ",
      descriptionEn: "Book certified translation for visas, contracts, and DLT paperwork.",
      descriptionTh: "จองบริการแปลเอกสารรับรองสำหรับวีซ่า สัญญา และเอกสารกรมขนส่ง",
      sortOrder: 2,
      target: { serviceSlug: "translation-services" },
    },
    {
      titleEn: "Get a Thai driver's license",
      titleTh: "ทำใบขับขี่ไทย",
      descriptionEn: "Conversion, renewal, or new license with DLT support.",
      descriptionTh: "เปลี่ยนใบขับขี่ ต่ออายุ หรือทำใหม่พร้อมช่วยเหลือที่กรมขนส่ง",
      sortOrder: 3,
      target: { serviceSlug: "driver-license" },
    },
    {
      titleEn: "Find a car or motorbike",
      titleTh: "หารถยนต์หรือมอเตอร์ไซค์",
      descriptionEn: "Browse marketplace vehicles or book the finder service.",
      descriptionTh: "ค้นหารถในตลาด หรือจองบริการหาซื้อรถ",
      sortOrder: 4,
      target: {
        listingType: "vehicle",
        serviceSlug: "car-motorbike-finder-selling-service",
      },
    },
    {
      titleEn: "Register your vehicle",
      titleTh: "จดทะเบียนรถ",
      descriptionEn: "Ownership transfer, plates, and tax renewals.",
      descriptionTh: "โอนกรรมสิทธิ์ ป้ายทะเบียน และต่อภาษี",
      sortOrder: 5,
      target: { serviceSlug: "vehicle-registration" },
    },
  ];

  const existing = await prisma.lifeEventStep.findMany({
    where: { lifeEventId: event.id },
    select: { id: true, sortOrder: true },
  });

  // Upsert by sortOrder within this event (seed-stable).
  for (const step of steps) {
    const match = existing.find((e) => e.sortOrder === step.sortOrder);
    if (match) {
      await prisma.lifeEventStep.update({
        where: { id: match.id },
        data: {
          titleEn: step.titleEn,
          titleTh: step.titleTh,
          descriptionEn: step.descriptionEn,
          descriptionTh: step.descriptionTh,
          target: step.target,
        },
      });
    } else {
      await prisma.lifeEventStep.create({
        data: {
          lifeEventId: event.id,
          titleEn: step.titleEn,
          titleTh: step.titleTh,
          descriptionEn: step.descriptionEn,
          descriptionTh: step.descriptionTh,
          sortOrder: step.sortOrder,
          target: step.target,
        },
      });
    }
  }

  console.log("Life event seeded:", key, `(${steps.length} steps)`);
}

/**
 * Platform Wave M7 — seed reusable workflow templates:
 * 1) Vehicle inspection booking-style
 * 2) Real-estate viewing booking-style
 * Deep links use cuid helpers when listingId is set; directories use /sales and /real-estate.
 */
async function seedWorkflowTemplates() {
  await seedOneWorkflowTemplate({
    key: "vehicle-inspection-booking",
    titleEn: "Vehicle inspection booking",
    titleTh: "จองตรวจสภาพรถ",
    descriptionEn:
      "Browse a vehicle, book related registration/inspection support, and wait for staff confirmation.",
    descriptionTh:
      "เลือกรถ จองบริการที่เกี่ยวข้องกับการจดทะเบียน/ตรวจสภาพ และรอเจ้าหน้าที่ยืนยัน",
    sortOrder: 1,
    steps: [
      {
        key: "browse-vehicle",
        titleEn: "Choose a vehicle listing",
        titleTh: "เลือกรายการรถ",
        descriptionEn: "Open the sales marketplace (cuid deep links when a specific listing is attached).",
        descriptionTh: "เปิดตลาดรถ (ลิงก์ cuid เมื่อระบุรายการเฉพาะ)",
        sortOrder: 1,
        kind: "action" as const,
        requiresApproval: false,
        target: { listingType: "vehicle" },
      },
      {
        key: "book-inspection-support",
        titleEn: "Book inspection / registration support",
        titleTh: "จองบริการตรวจสภาพ / จดทะเบียน",
        descriptionEn: "Book the vehicle-registration service for inspection-related paperwork.",
        descriptionTh: "จองบริการจดทะเบียนรถสำหรับเอกสารที่เกี่ยวข้องกับการตรวจสภาพ",
        sortOrder: 2,
        kind: "booking" as const,
        requiresApproval: false,
        target: { serviceSlug: "vehicle-registration" },
      },
      {
        key: "staff-confirm-inspection",
        titleEn: "Staff confirm inspection slot",
        titleTh: "เจ้าหน้าที่ยืนยันคิวตรวจสภาพ",
        descriptionEn: "Staff review and approve the inspection booking before completion.",
        descriptionTh: "เจ้าหน้าที่ตรวจสอบและอนุมัติการจองตรวจสภาพก่อนเสร็จสิ้น",
        sortOrder: 3,
        kind: "approval" as const,
        requiresApproval: true,
        target: {},
      },
    ],
  });

  await seedOneWorkflowTemplate({
    key: "property-viewing-booking",
    titleEn: "Property viewing booking",
    titleTh: "จองชมทรัพย์",
    descriptionEn:
      "Browse properties, book real-estate support for a viewing, and wait for staff confirmation.",
    descriptionTh:
      "เลือกอสังหาฯ จองบริการอสังหาฯ สำหรับนัดชม และรอเจ้าหน้าที่ยืนยัน",
    sortOrder: 2,
    steps: [
      {
        key: "browse-property",
        titleEn: "Choose a property listing",
        titleTh: "เลือกรายการอสังหาฯ",
        descriptionEn: "Browse real-estate listings (cuid deep links when a specific listing is attached).",
        descriptionTh: "ค้นหารายการอสังหาฯ (ลิงก์ cuid เมื่อระบุรายการเฉพาะ)",
        sortOrder: 1,
        kind: "action" as const,
        requiresApproval: false,
        target: {
          listingType: "property",
          listingFilters: { listingType: "sale" },
        },
      },
      {
        key: "book-viewing-support",
        titleEn: "Book viewing support",
        titleTh: "จองบริการนัดชม",
        descriptionEn: "Book real-estate-services to arrange a property viewing.",
        descriptionTh: "จองบริการอสังหาฯ เพื่อจัดนัดชมทรัพย์",
        sortOrder: 2,
        kind: "booking" as const,
        requiresApproval: false,
        target: { serviceSlug: "real-estate-services" },
      },
      {
        key: "staff-confirm-viewing",
        titleEn: "Staff confirm viewing appointment",
        titleTh: "เจ้าหน้าที่ยืนยันนัดชม",
        descriptionEn: "Staff approve the viewing appointment before the workflow completes.",
        descriptionTh: "เจ้าหน้าที่อนุมัตินัดชมก่อนเวิร์กโฟลว์เสร็จสิ้น",
        sortOrder: 3,
        kind: "approval" as const,
        requiresApproval: true,
        target: {},
      },
    ],
  });
}

async function seedOneWorkflowTemplate(input: {
  key: string;
  titleEn: string;
  titleTh: string;
  descriptionEn: string;
  descriptionTh: string;
  sortOrder: number;
  steps: Array<{
    key: string;
    titleEn: string;
    titleTh: string;
    descriptionEn: string;
    descriptionTh: string;
    sortOrder: number;
    kind: "info" | "action" | "booking" | "approval";
    requiresApproval: boolean;
    target: Prisma.InputJsonValue;
  }>;
}) {
  const template = await prisma.workflowTemplate.upsert({
    where: { key: input.key },
    create: {
      key: input.key,
      titleEn: input.titleEn,
      titleTh: input.titleTh,
      descriptionEn: input.descriptionEn,
      descriptionTh: input.descriptionTh,
      active: true,
      sortOrder: input.sortOrder,
    },
    update: {
      titleEn: input.titleEn,
      titleTh: input.titleTh,
      descriptionEn: input.descriptionEn,
      descriptionTh: input.descriptionTh,
      active: true,
      sortOrder: input.sortOrder,
    },
  });

  const existing = await prisma.workflowTemplateStep.findMany({
    where: { templateId: template.id },
    select: { id: true, sortOrder: true, key: true },
  });

  for (const step of input.steps) {
    const match =
      existing.find((e) => e.key === step.key) ??
      existing.find((e) => e.sortOrder === step.sortOrder);
    if (match) {
      await prisma.workflowTemplateStep.update({
        where: { id: match.id },
        data: {
          key: step.key,
          titleEn: step.titleEn,
          titleTh: step.titleTh,
          descriptionEn: step.descriptionEn,
          descriptionTh: step.descriptionTh,
          sortOrder: step.sortOrder,
          kind: step.kind,
          requiresApproval: step.requiresApproval,
          target: step.target,
        },
      });
    } else {
      await prisma.workflowTemplateStep.create({
        data: {
          templateId: template.id,
          key: step.key,
          titleEn: step.titleEn,
          titleTh: step.titleTh,
          descriptionEn: step.descriptionEn,
          descriptionTh: step.descriptionTh,
          sortOrder: step.sortOrder,
          kind: step.kind,
          requiresApproval: step.requiresApproval,
          target: step.target,
        },
      });
    }
  }

  console.log("Workflow template seeded:", input.key, `(${input.steps.length} steps)`);
}

/** Configurable recommendation graph — matches src/config/recommendation-graph.ts defaults. */
async function seedRecommendationEdges() {
  const edges: Array<{
    key: string;
    triggerKey: string;
    targetKind: string;
    targetKey: string;
    score: number;
    reasonEn: string;
    reasonTh: string;
    sortOrder: number;
  }> = [
    {
      key: "motorcycle-registration",
      triggerKey: "motorcycle",
      targetKind: "service",
      targetKey: "vehicle-registration",
      score: 100,
      reasonEn: "You viewed a motorcycle — register or transfer ownership with DLT support.",
      reasonTh: "คุณกำลังดูมอเตอร์ไซค์ — จดทะเบียนหรือโอนกรรมสิทธิ์พร้อมช่วยเหลือที่กรมขนส่ง",
      sortOrder: 0,
    },
    {
      key: "motorcycle-finder",
      triggerKey: "motorcycle",
      targetKind: "service",
      targetKey: "car-motorbike-finder-selling-service",
      score: 99,
      reasonEn: "Need help buying or selling a bike? Our Auto & Bike Finder handles paperwork.",
      reasonTh: "ต้องการซื้อ/ขายมอเตอร์ไซค์? บริการหาซื้อรถช่วยเจรจาและเอกสาร",
      sortOrder: 1,
    },
    {
      key: "motorcycle-license",
      triggerKey: "motorcycle",
      targetKind: "service",
      targetKey: "driver-license",
      score: 98,
      reasonEn: "A Thai driver's license (including motorcycle classes) pairs well with a new bike.",
      reasonTh: "ใบขับขี่ไทย (รวมรถจักรยานยนต์) เหมาะกับรถคันใหม่ของคุณ",
      sortOrder: 2,
    },
    {
      key: "vehicle-registration",
      triggerKey: "vehicle",
      targetKind: "service",
      targetKey: "vehicle-registration",
      score: 92,
      reasonEn: "Complete registration, plates, and tax renewals for your vehicle.",
      reasonTh: "จดทะเบียน ป้ายทะเบียน และต่อภาษีรถให้ครบ",
      sortOrder: 0,
    },
    {
      key: "vehicle-finder",
      triggerKey: "vehicle",
      targetKind: "service",
      targetKey: "car-motorbike-finder-selling-service",
      score: 91,
      reasonEn: "Source, negotiate, and transfer vehicles with SiamEZ support.",
      reasonTh: "หา เจรจา และโอนรถพร้อมสนับสนุนจาก SiamEZ",
      sortOrder: 1,
    },
    {
      key: "property-services",
      triggerKey: "property",
      targetKind: "service",
      targetKey: "real-estate-services",
      score: 90,
      reasonEn: "Property viewing, contracts, and buyer/seller support.",
      reasonTh: "ช่วยดูบ้าน สัญญา และสนับสนุนผู้ซื้อ/ผู้ขาย",
      sortOrder: 0,
    },
    {
      key: "property-translation",
      triggerKey: "property",
      targetKind: "service",
      targetKey: "translation-services",
      score: 89,
      reasonEn: "Certified translation for leases, title deeds, and contracts.",
      reasonTh: "แปลเอกสารรับรองสำหรับสัญญาเช่า โฉนด และสัญญา",
      sortOrder: 1,
    },
    {
      key: "property-moving-event",
      triggerKey: "property",
      targetKind: "life_event",
      targetKey: "moving-to-thailand",
      score: 88,
      reasonEn: "Settling in? Follow the Moving to Thailand checklist (home → docs → vehicle).",
      reasonTh: "กำลังย้ายมาอยู่ไทย? ตามเช็กลิสต์ย้ายมาอยู่ประเทศไทย",
      sortOrder: 2,
    },
  ];

  for (const edge of edges) {
    await prisma.recommendationEdge.upsert({
      where: { key: edge.key },
      create: { ...edge, active: true },
      update: {
        triggerKey: edge.triggerKey,
        targetKind: edge.targetKind,
        targetKey: edge.targetKey,
        score: edge.score,
        reasonEn: edge.reasonEn,
        reasonTh: edge.reasonTh,
        sortOrder: edge.sortOrder,
        active: true,
      },
    });
  }
  console.log("Recommendation edges seeded:", edges.length);
}

/**
 * Demo financial data: 5 cases with payments, staff costs, expenses + operating costs.
 * Idempotent via fixed case numbers SE-FIN-DEMO-*.
 */
async function seedFinancialDemoData() {
  const customerEmail = (process.env.SEED_CUSTOMER_EMAIL ?? "customer@example.com").toLowerCase();
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? "admin@siamez.com").toLowerCase();
  const freelancerEmail = (
    process.env.SEED_FREELANCER_EMAIL ?? "freelancer@example.com"
  ).toLowerCase();

  const [customer, admin, freelancer, staffGrace] = await Promise.all([
    prisma.user.findUnique({ where: { email: customerEmail } }),
    prisma.user.findUnique({ where: { email: adminEmail } }),
    prisma.user.findUnique({ where: { email: freelancerEmail } }),
    prisma.user.upsert({
      where: { email: "grace@siamez.com" },
      create: {
        email: "grace@siamez.com",
        name: "Grace",
        role: "staff",
        passwordHash: await bcrypt.hash("Staff123!", 10),
        active: true,
      },
      update: { name: "Grace", role: "staff", active: true },
    }),
  ]);

  if (!customer || !admin) {
    console.log("Skipping financial demo seed (missing customer/admin).");
    return;
  }

  const somchai =
    freelancer ??
    (await prisma.user.upsert({
      where: { email: "somchai@example.com" },
      create: {
        email: "somchai@example.com",
        name: "Somchai",
        role: "freelancer",
        passwordHash: await bcrypt.hash("Freelancer123!", 10),
        active: true,
      },
      update: { name: "Somchai", active: true },
    }));

  const demos: {
    caseNumber: string;
    serviceSlug: string;
    paidSatang: number;
    invoiceSatang: number;
    staff: { userId: string; amount: number; category: string; status: "PAID" | "UNPAID" | "APPROVED" }[];
    expenses: { amount: number; category: string; description: string }[];
  }[] = [
    {
      caseNumber: "SE-FIN-DEMO-001",
      serviceSlug: "driver-license",
      paidSatang: 500_000,
      invoiceSatang: 500_000,
      staff: [
        {
          userId: staffGrace.id,
          amount: 100_000,
          category: "service_handling",
          status: "PAID",
        },
        {
          userId: somchai.id,
          amount: 50_000,
          category: "transportation",
          status: "UNPAID",
        },
      ],
      expenses: [
        { amount: 80_000, category: "government_fee", description: "DLT fee" },
      ],
    },
    {
      caseNumber: "SE-FIN-DEMO-002",
      serviceSlug: "marriage-registration",
      paidSatang: 1_500_000,
      invoiceSatang: 2_000_000,
      staff: [
        {
          userId: staffGrace.id,
          amount: 400_000,
          category: "coordination",
          status: "PAID",
        },
      ],
      expenses: [
        { amount: 200_000, category: "translation_fee", description: "Document translation" },
        { amount: 150_000, category: "mfa_fee", description: "MFA legalization" },
      ],
    },
    {
      caseNumber: "SE-FIN-DEMO-003",
      serviceSlug: "vehicle-registration",
      paidSatang: 800_000,
      invoiceSatang: 800_000,
      staff: [
        {
          userId: somchai.id,
          amount: 200_000,
          category: "service_handling",
          status: "PAID",
        },
      ],
      expenses: [
        { amount: 120_000, category: "government_fee", description: "Registration tax" },
        { amount: 30_000, category: "parking", description: "Parking at DLT" },
      ],
    },
    {
      caseNumber: "SE-FIN-DEMO-004",
      serviceSlug: "translation-services",
      paidSatang: 350_000,
      invoiceSatang: 350_000,
      staff: [
        {
          userId: somchai.id,
          amount: 150_000,
          category: "translation",
          status: "APPROVED",
        },
      ],
      expenses: [
        { amount: 20_000, category: "printing", description: "Certified copies" },
      ],
    },
    {
      caseNumber: "SE-FIN-DEMO-005",
      serviceSlug: "police-clearance",
      paidSatang: 600_000,
      invoiceSatang: 600_000,
      staff: [
        {
          userId: staffGrace.id,
          amount: 120_000,
          category: "service_handling",
          status: "PAID",
        },
        {
          userId: somchai.id,
          amount: 80_000,
          category: "courier",
          status: "UNPAID",
        },
      ],
      expenses: [
        { amount: 100_000, category: "government_fee", description: "Police clearance fee" },
        { amount: 40_000, category: "courier", description: "Document courier" },
      ],
    },
  ];

  const now = new Date();

  for (const demo of demos) {
    const service = await prisma.service.findUnique({
      where: { slug: demo.serviceSlug },
    });
    if (!service) continue;

    let caseRow = await prisma.case.findUnique({
      where: { caseNumber: demo.caseNumber },
    });

    if (!caseRow) {
      caseRow = await prisma.case.create({
        data: {
          caseNumber: demo.caseNumber,
          userId: customer.id,
          serviceId: service.id,
          status: demo.paidSatang >= demo.invoiceSatang ? "completed" : "in_progress",
          completedAt: demo.paidSatang >= demo.invoiceSatang ? now : null,
        },
      });
    }

    await prisma.staffAssignment.upsert({
      where: {
        caseId_userId: { caseId: caseRow.id, userId: staffGrace.id },
      },
      create: { caseId: caseRow.id, userId: staffGrace.id, role: "primary" },
      update: {},
    });
    if (somchai.id !== staffGrace.id) {
      await prisma.staffAssignment.upsert({
        where: {
          caseId_userId: { caseId: caseRow.id, userId: somchai.id },
        },
        create: { caseId: caseRow.id, userId: somchai.id, role: "support" },
        update: {},
      });
    }

    let invoice = await prisma.invoice.findFirst({
      where: { caseId: caseRow.id },
    });
    if (!invoice) {
      invoice = await prisma.invoice.create({
        data: {
          caseId: caseRow.id,
          userId: customer.id,
          amount: demo.invoiceSatang,
          currency: "THB",
          status: demo.paidSatang >= demo.invoiceSatang ? "paid" : "unpaid",
          kind: "full",
          dueDate: new Date(now.getTime() + 7 * 86_400_000),
          paidAt: demo.paidSatang >= demo.invoiceSatang ? now : null,
        },
      });
    }

    const existingPayment = await prisma.payment.findFirst({
      where: { caseId: caseRow.id, status: "approved" },
    });
    if (!existingPayment && demo.paidSatang > 0) {
      await prisma.payment.create({
        data: {
          invoiceId: invoice.id,
          caseId: caseRow.id,
          amount: demo.paidSatang,
          currency: "THB",
          method: "qr",
          status: "approved",
          approvedAt: now,
          kind: "full",
        },
      });
    }

    const existingTx = await prisma.financialTransaction.count({
      where: { caseId: caseRow.id },
    });
    if (existingTx === 0) {
      for (const s of demo.staff) {
        await prisma.financialTransaction.create({
          data: {
            caseId: caseRow.id,
            clientId: customer.id,
            staffId: s.userId,
            serviceId: service.id,
            type: "STAFF_PAYMENT",
            category: s.category,
            description: `${s.category} for ${demo.caseNumber}`,
            amount: s.amount,
            currency: "THB",
            transactionDate: now,
            paymentStatus: s.status,
            paymentMethod: "bank",
            createdById: admin.id,
            paidAt: s.status === "PAID" ? now : null,
          },
        });
      }
      for (const e of demo.expenses) {
        await prisma.financialTransaction.create({
          data: {
            caseId: caseRow.id,
            clientId: customer.id,
            serviceId: service.id,
            type: "CASE_EXPENSE",
            category: e.category,
            description: e.description,
            amount: e.amount,
            currency: "THB",
            transactionDate: now,
            paymentStatus: "PAID",
            paymentMethod: "cash",
            createdById: admin.id,
            paidAt: now,
          },
        });
      }
    }
  }

  const opExKey = "SEED_OP_EX_RENT";
  const existingOp = await prisma.financialTransaction.findFirst({
    where: { reference: opExKey },
  });
  if (!existingOp) {
    const operating = [
      {
        category: "office_rent",
        description: "Office rent — September",
        amount: 2_500_000,
        reference: opExKey,
      },
      {
        category: "internet",
        description: "Office internet",
        amount: 89_000,
        reference: "SEED_OP_EX_NET",
      },
      {
        category: "software",
        description: "SaaS subscriptions",
        amount: 150_000,
        reference: "SEED_OP_EX_SOFT",
      },
      {
        category: "facebook_ads",
        description: "Meta Ads",
        amount: 500_000,
        reference: "SEED_OP_EX_ADS",
      },
    ];
    for (const o of operating) {
      await prisma.financialTransaction.create({
        data: {
          type: "OPERATING_EXPENSE",
          category: o.category,
          description: o.description,
          amount: o.amount,
          currency: "THB",
          transactionDate: now,
          paymentStatus: "PAID",
          paymentMethod: "bank",
          reference: o.reference,
          isRecurring: o.category === "office_rent" || o.category === "internet",
          createdById: admin.id,
          paidAt: now,
          vendor: "Various",
        },
      });
    }
  }

  console.log("Financial demo data seeded:", demos.length, "cases + operating expenses");

  const { ensureDirectoryStarterData } = await import("../src/data-access/directory");
  await ensureDirectoryStarterData();
  await prisma.user.updateMany({
    where: { email: freelancerEmail, role: "freelancer" },
    data: { directoryAccess: true },
  });
  console.log("Government office directory starter data ensured.");
}


main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
