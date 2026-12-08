import { describe, expect, it } from "vitest";
import { DRIVER_LICENSE_PRICES } from "@/config/driver-license-price-guide";
import {
  computeAddonsTotalThb,
  computeBasePriceThb,
  computeDepositThb,
  computeResidentialCertificateThb,
  DRIVER_LICENSE_DEPOSIT_PERCENT,
  isClosedAppointmentYmd,
  isValidDriverLicenseAppointmentDate,
  normalizeDriverLicenseRequirements,
  residentialCertificateQty,
  serviceLocationFromProvince,
  toNearestBusinessDayYmd,
} from "@/lib/driver-license-booking";

describe("driver license quote answers", () => {
  it("uses a 75% deposit", () => {
    expect(DRIVER_LICENSE_DEPOSIT_PERCENT).toBe(75);
    expect(computeDepositThb(4_500)).toBe(3_375);
    expect(computeDepositThb(15_000)).toBe(11_250);
  });

  it("applies flat conversion pricing for any vehicle type", () => {
    expect(computeBasePriceThb("conversion", "car")).toBe(DRIVER_LICENSE_PRICES.conversion.car);
    expect(computeBasePriceThb("conversion", "bike")).toBe(DRIVER_LICENSE_PRICES.conversion.bike);
    expect(computeBasePriceThb("conversion", "both")).toBe(DRIVER_LICENSE_PRICES.conversion.both);
  });

  it("raises conversion, renewal, and IDP outside Bangkok to 6,000 THB", () => {
    expect(computeBasePriceThb("conversion", "car", "outside_bangkok")).toBe(6_000);
    expect(computeBasePriceThb("renewal", "bike", "outside_bangkok")).toBe(6_000);
    expect(computeBasePriceThb("idp", null, "outside_bangkok")).toBe(6_000);
    expect(computeBasePriceThb("apply_new", "car", "outside_bangkok")).toBe(
      DRIVER_LICENSE_PRICES.newLicense.car
    );
  });

  it("derives Bangkok vs outside pricing from province", () => {
    expect(serviceLocationFromProvince("Bangkok")).toBe("bangkok");
    expect(serviceLocationFromProvince("Chiang Mai")).toBe("outside_bangkok");
    expect(serviceLocationFromProvince("Phuket")).toBe("outside_bangkok");
    expect(
      normalizeDriverLicenseRequirements({
        province: "Chon Buri",
        category: "conversion",
      }).serviceLocation
    ).toBe("outside_bangkok");
    expect(
      normalizeDriverLicenseRequirements({
        province: "Bangkok",
        category: "conversion",
      }).serviceLocation
    ).toBe("bangkok");
  });

  it("prices residential certificates per license paper", () => {
    expect(DRIVER_LICENSE_PRICES.addons.residentialCertificate).toBe(2_000);
    expect(residentialCertificateQty("car")).toBe(1);
    expect(residentialCertificateQty("bike")).toBe(1);
    expect(residentialCertificateQty("both")).toBe(2);
    expect(computeResidentialCertificateThb("car")).toBe(2_000);
    expect(computeResidentialCertificateThb("both")).toBe(4_000);
    expect(
      computeAddonsTotalThb({ translationLetter: false, addressCertificate: true }, "both")
    ).toBe(4_000);
  });

  it("derives conversion vs new license from the foreign-license question", () => {
    const converted = normalizeDriverLicenseRequirements({
      hasForeignLicense: "yes",
      residentialCertificate: "self",
      vehicleType: "car",
    });
    expect(converted.category).toBe("conversion");
    expect(converted.addonAddressCertificate).toBe(false);

    const fresh = normalizeDriverLicenseRequirements({
      hasForeignLicense: "no",
      residentialCertificate: "need_help",
      vehicleType: "bike",
    });
    expect(fresh.category).toBe("apply_new");
    expect(fresh.addonAddressCertificate).toBe(true);
    expect(fresh.residentialCertificateQty).toBe(1);
  });

  it("sets residential certificate qty to 2 when both licenses need help", () => {
    const both = normalizeDriverLicenseRequirements({
      category: "conversion",
      residentialCertificate: "need_help",
      vehicleType: "both",
    });
    expect(both.residentialCertificateQty).toBe(2);
  });

  it("clears translation letter unless converting a foreign license", () => {
    expect(
      normalizeDriverLicenseRequirements({
        category: "renewal",
        addonTranslationLetter: true,
      }).addonTranslationLetter
    ).toBe(false);
  });

  it("does not override renewal or IDP from the foreign-license question", () => {
    expect(
      normalizeDriverLicenseRequirements({
        category: "renewal",
        hasForeignLicense: "yes",
        residentialCertificate: "self",
      }).category
    ).toBe("renewal");
    expect(computeBasePriceThb("renewal", "car")).toBe(DRIVER_LICENSE_PRICES.renewal.car);
    expect(computeBasePriceThb("idp", null)).toBe(DRIVER_LICENSE_PRICES.idp);
  });
});

describe("driver license appointment dates", () => {
  it("blocks weekends and Thai public holidays", () => {
    expect(isClosedAppointmentYmd("2026-12-05")).toBe(true); // Saturday + Father's Day
    expect(isClosedAppointmentYmd("2026-12-07")).toBe(true); // Father's Day substitute
    expect(isClosedAppointmentYmd("2026-12-10")).toBe(true); // Constitution Day (Thu)
    expect(isClosedAppointmentYmd("2026-12-09")).toBe(false); // Wednesday
    expect(isValidDriverLicenseAppointmentDate("2026-12-10", "2026-12-09")).toBe("holiday");
    expect(isValidDriverLicenseAppointmentDate("2026-12-12", "2026-12-09")).toBe("weekend");
    expect(toNearestBusinessDayYmd("2026-12-05")).toBe("2026-12-08");
  });
});
