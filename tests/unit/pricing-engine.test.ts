import { describe, expect, it } from "vitest";
import {
  calculateQuote,
  computeQuoteExpiry,
  isQuoteExpired,
  thbToSatang,
} from "@/lib/pricing/engine";
import {
  basicTranslationPricing,
  constructionHandymanPricing,
  driverLicensePricing,
  marriageRegistrationPricing,
} from "@/config/pricing";
import { QuoteRequirementsSchema } from "@/lib/ai/quote-extract";

describe("pricing engine", () => {
  it("calculates base service only (driver license conversion car)", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        category: "conversion",
        vehicleType: "car",
        serviceLocation: "bangkok",
      },
    });
    expect(result.quoteType).toBe("calculated");
    expect(result.total).toBe(thbToSatang(4_500));
    expect(result.addOnsTotal).toBe(0);
    expect(result.lineItems).toHaveLength(1);
  });

  it("adds multiple add-ons", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        category: "conversion",
        vehicleType: "car",
        serviceLocation: "bangkok",
        addonTranslationLetter: true,
        addonAddressCertificate: true,
      },
    });
    expect(result.total).toBe(thbToSatang(4_500 + 1500 + 2000));
    expect(result.addOnsTotal).toBe(thbToSatang(1500 + 2000));
  });

  it("prices conversion at 4,500 THB when the customer has a country license and residential certificate", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        hasForeignLicense: "yes",
        residentialCertificate: "self",
        fitToDrive: "yes",
        vehicleType: "car",
        serviceLocation: "bangkok",
      },
    });
    expect(result.total).toBe(thbToSatang(4_500));
    expect(result.lineItems.map((l) => l.id)).toEqual(["conversion-car-bkk"]);
  });

  it("prices conversion at 6,000 THB outside Bangkok", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        category: "conversion",
        vehicleType: "car",
        province: "Chiang Mai",
        city: "Mueang Chiang Mai",
      },
    });
    expect(result.total).toBe(thbToSatang(6_000));
    expect(result.lineItems.map((l) => l.id)).toEqual(["conversion-car-outside"]);
  });

  it("prices IDP and renewal at 6,000 THB outside Bangkok", () => {
    expect(
      calculateQuote({
        config: driverLicensePricing,
        requirements: { category: "idp", province: "Phuket", city: "Patong" },
      }).total
    ).toBe(thbToSatang(6_000));
    expect(
      calculateQuote({
        config: driverLicensePricing,
        requirements: {
          category: "renewal",
          vehicleType: "bike",
          province: "Chon Buri",
          city: "Pattaya",
        },
      }).total
    ).toBe(thbToSatang(6_000));
  });

  it("keeps new-license prices the same outside Bangkok", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        category: "apply_new",
        vehicleType: "car",
        province: "Chiang Mai",
        city: "Hang Dong",
      },
    });
    expect(result.total).toBe(thbToSatang(15_000));
  });

  it("adds the residential-certificate fee when help is needed", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        hasForeignLicense: "yes",
        residentialCertificate: "need_help",
        fitToDrive: "yes",
        vehicleType: "car",
        serviceLocation: "bangkok",
      },
    });
    expect(result.total).toBe(thbToSatang(4_500 + 2000));
    expect(result.addOnsTotal).toBe(thbToSatang(2000));
  });

  it("charges two residential certificates when both licenses need help", () => {
    const result = calculateQuote({
      config: driverLicensePricing,
      requirements: {
        hasForeignLicense: "yes",
        residentialCertificate: "need_help",
        fitToDrive: "yes",
        vehicleType: "both",
        serviceLocation: "bangkok",
      },
    });
    expect(result.total).toBe(thbToSatang(4_500 + 4000));
    expect(result.addOnsTotal).toBe(thbToSatang(4000));
  });

  it("applies conditional pricing (marriage foreign + translation)", () => {
    const result = calculateQuote({
      config: marriageRegistrationPricing,
      requirements: {
        marriageType: "thai_foreign",
        needsTranslation: true,
      },
    });
    expect(result.total).toBe(thbToSatang(8500 + 2500 + 2500));
  });

  it("supports quantity / per-page fixed translation", () => {
    const result = calculateQuote({
      config: basicTranslationPricing,
      requirements: { pageCount: 3 },
    });
    expect(result.quoteType).toBe("fixed");
    expect(result.total).toBe(thbToSatang(1500));
  });

  it("includes estimated government fees separately", () => {
    const result = calculateQuote({
      config: marriageRegistrationPricing,
      requirements: {
        marriageType: "thai_thai",
        needsLegalization: true,
      },
    });
    expect(result.governmentFees).toBe(thbToSatang(3000));
    expect(
      result.lineItems.find((l) => l.id === "legalization")?.feeGuarantee
    ).toBe("estimated");
  });

  it("returns range quotes for construction", () => {
    const result = calculateQuote({
      config: constructionHandymanPricing,
      requirements: { jobType: "renovation", location: "Bangkok" },
    });
    expect(result.quoteType).toBe("range");
    expect(result.rangeMin).toBe(thbToSatang(80000));
    expect(result.rangeMax).toBe(thbToSatang(120000));
  });

  it("throws for invalid service requirements with no matching rules", () => {
    expect(() =>
      calculateQuote({
        config: driverLicensePricing,
        requirements: { category: "unknown" },
      })
    ).toThrow(/no applicable rules/);
  });

  it("detects expired quotes", () => {
    const past = new Date(Date.now() - 60_000);
    expect(isQuoteExpired(past)).toBe(true);
    const future = computeQuoteExpiry(14);
    expect(isQuoteExpired(future)).toBe(false);
  });
});

describe("AI quote requirements schema", () => {
  it("accepts valid structured extraction", () => {
    const parsed = QuoteRequirementsSchema.parse({
      serviceId: "driver-license",
      requirements: { category: "conversion", vehicleType: "car" },
      missingQuestions: ["nationality"],
      confidence: "medium",
    });
    expect(parsed.missingQuestions).toEqual(["nationality"]);
  });

  it("rejects malformed AI responses", () => {
    expect(() =>
      QuoteRequirementsSchema.parse({
        serviceId: 123,
        requirements: "nope",
        missingQuestions: "x",
      })
    ).toThrow();
  });
});

describe("admin override math", () => {
  it("applies discount adjustment to calculated total", () => {
    const calculated = calculateQuote({
      config: driverLicensePricing,
      requirements: { category: "conversion", vehicleType: "car" },
    });
    const original = calculated.total;
    const adjustment = thbToSatang(-500);
    const finalAmount = Math.max(0, original + adjustment);
    expect(finalAmount).toBe(thbToSatang(4_000));
  });
});
