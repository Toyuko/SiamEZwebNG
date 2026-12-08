import { DRIVER_LICENSE_PRICES } from "@/config/driver-license-price-guide";
import { driverLicenseCountryOptions } from "@/config/driver-license-countries";
import {
  driverLicenseProvinceOptions,
  normalizeDriverLicenseRequirements,
} from "@/lib/driver-license-booking";
import type { WizardFieldConfig } from "@/config/wizards/types";
import type { ServicePricingConfig } from "@/lib/pricing/types";

export const driverLicenseQuoteQuestions: WizardFieldConfig[] = [
  {
    name: "province",
    type: "select",
    label: "Which province are you in?",
    description:
      "Bangkok uses standard rates. Other provinces are ฿6,000 for conversion, renewal, and IDP.",
    required: true,
    presentation: "native",
    options: driverLicenseProvinceOptions(),
  },
  {
    name: "city",
    type: "text",
    label: "City / district",
    placeholder: "e.g. Chiang Mai city, Bang Na, Pattaya",
    required: true,
  },
  {
    name: "hasForeignLicense",
    type: "select",
    label: "Do you have a valid foreign license?",
    required: true,
    presentation: "segmented",
    showWhen: { field: "category", notEquals: "idp" },
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No" },
    ],
  },
  {
    name: "vehicleType",
    type: "select",
    label: "Which license do you need?",
    required: true,
    presentation: "cards",
    showWhen: { field: "category", notEquals: "idp" },
    options: [
      { value: "car", label: "Car", description: "Private car license" },
      { value: "bike", label: "Motorcycle", description: "Motorbike license" },
      { value: "both", label: "Both", description: "Car and motorcycle" },
    ],
  },
  {
    name: "residentialCertificate",
    type: "select",
    label: "Residential certificate",
    description:
      "From your embassy or immigration — required for most applications. DLT needs a separate paper for each license type.",
    required: true,
    presentation: "cards",
    showWhen: { field: "category", notEquals: "idp" },
    options: [
      {
        value: "self",
        label: "I'll get it myself",
        description: "From embassy or immigration",
      },
      {
        value: "need_help",
        label: "Help me get one",
        description: "+฿2,000 per license (฿4,000 for both)",
      },
    ],
  },
  {
    name: "fitToDrive",
    type: "select",
    label: "Are you fit to drive (eyesight & health)?",
    required: true,
    presentation: "segmented",
    description:
      "DLT requires a health and vision check. If you're unsure, we can still quote — you may need a medical certificate later.",
    options: [
      { value: "yes", label: "Yes" },
      { value: "no", label: "No / not sure" },
    ],
  },
];

function locationServiceRules() {
  const bangkok = "bangkok" as const;
  const outside = "outside_bangkok" as const;
  const vehicles = ["bike", "car", "both"] as const;

  const conversionRenewal = (
    category: "conversion" | "renewal",
    location: typeof bangkok | typeof outside,
    amount: number
  ) =>
    vehicles.map((vehicle) => ({
      id: `${category}-${vehicle}-${location === bangkok ? "bkk" : "outside"}`,
      label:
        category === "conversion"
          ? `License conversion (${vehicle === "both" ? "car + bike" : vehicle === "bike" ? "motorcycle" : "car"})${location === outside ? " — outside Bangkok" : ""}`
          : `License renewal (${vehicle === "both" ? "car + bike" : vehicle === "bike" ? "motorcycle" : "car"})${location === outside ? " — outside Bangkok" : ""}`,
      category: "service" as const,
      amountThb: amount,
      when: {
        and: [
          { field: "category", equals: category },
          { field: "vehicleType", equals: vehicle },
          { field: "serviceLocation", equals: location },
        ],
      },
    }));

  return [
    ...conversionRenewal("conversion", bangkok, DRIVER_LICENSE_PRICES.conversion.car),
    ...conversionRenewal(
      "conversion",
      outside,
      DRIVER_LICENSE_PRICES.outsideBangkok.conversion.car
    ),
    ...conversionRenewal("renewal", bangkok, DRIVER_LICENSE_PRICES.renewal.car),
    ...conversionRenewal(
      "renewal",
      outside,
      DRIVER_LICENSE_PRICES.outsideBangkok.renewal.car
    ),
    {
      id: "idp-bkk",
      label: "International Driving Permit",
      category: "service" as const,
      amountThb: DRIVER_LICENSE_PRICES.idp,
      when: {
        and: [
          { field: "category", equals: "idp" },
          { field: "serviceLocation", equals: bangkok },
        ],
      },
    },
    {
      id: "idp-outside",
      label: "International Driving Permit — outside Bangkok",
      category: "service" as const,
      amountThb: DRIVER_LICENSE_PRICES.outsideBangkok.idp,
      when: {
        and: [
          { field: "category", equals: "idp" },
          { field: "serviceLocation", equals: outside },
        ],
      },
    },
  ];
}

/** Driver's license — mirrors src/lib/driver-license-booking.ts amounts (THB). */
export const driverLicensePricing: ServicePricingConfig = {
  serviceSlug: "driver-license",
  quoteMode: "calculated",
  validityDays: 14,
  normalizeRequirements: normalizeDriverLicenseRequirements,
  conciergeHint:
    "Ask which Thai province and city/district they are in first. Bangkok uses the standard rate (conversion, renewal, and IDP at 4,500 THB). Any other province is 6,000 THB for conversion, renewal, and IDP. New license prices stay the same everywhere: bike 10,000 / car 15,000 / both 20,000 THB. Then ask: valid foreign license, car vs motorcycle vs both, residential certificate (self vs we help — ฿2,000 per license / ฿4,000 for both), fitness/eyesight, and nationality. For foreign conversion also ask which country issued the license; translation letter (+฿1,500) is only for conversion and should be selected automatically for non-English-speaking countries. Deposit is 75% now and 25% after they get the license. Never invent prices.",
  questions: [
    {
      name: "category",
      type: "select",
      label: "License service",
      required: true,
      options: [
        { value: "conversion", label: "Foreign license conversion" },
        { value: "renewal", label: "Renewal" },
        { value: "apply_new", label: "Apply for new license" },
        { value: "idp", label: "International Driving Permit (IDP)" },
      ],
    },
    ...driverLicenseQuoteQuestions,
    {
      name: "foreignLicenseCountry",
      type: "select",
      label: "Which country issued your foreign license?",
      required: true,
      presentation: "native",
      showWhen: { field: "category", equals: "conversion" },
      options: driverLicenseCountryOptions(),
    },
    {
      name: "nationality",
      type: "text",
      label: "Nationality",
      required: true,
      placeholder: "e.g. Canadian",
    },
    {
      name: "addonTranslationLetter",
      type: "checkbox",
      label: "Translation letter (+฿1,500)",
      showWhen: { field: "category", equals: "conversion" },
    },
  ],
  rules: [
    ...locationServiceRules(),
    {
      id: "new-bike",
      label: "New license (motorcycle)",
      category: "service",
      amountThb: DRIVER_LICENSE_PRICES.newLicense.bike,
      when: {
        and: [
          { field: "category", equals: "apply_new" },
          { field: "vehicleType", equals: "bike" },
        ],
      },
    },
    {
      id: "new-car",
      label: "New license (car)",
      category: "service",
      amountThb: DRIVER_LICENSE_PRICES.newLicense.car,
      when: {
        and: [
          { field: "category", equals: "apply_new" },
          { field: "vehicleType", equals: "car" },
        ],
      },
    },
    {
      id: "new-both",
      label: "New license (car + bike)",
      category: "service",
      amountThb: DRIVER_LICENSE_PRICES.newLicense.both,
      when: {
        and: [
          { field: "category", equals: "apply_new" },
          { field: "vehicleType", equals: "both" },
        ],
      },
    },
    {
      id: "lost-replacement",
      label: "Lost licence / address update",
      category: "service",
      amountThb: DRIVER_LICENSE_PRICES.addons.lostLicenseAddressUpdate,
      when: { field: "category", equals: "lost_replacement" },
    },
    {
      id: "translation-letter",
      label: "Translation letter",
      category: "addon",
      amountThb: DRIVER_LICENSE_PRICES.addons.translationLetter,
      when: {
        and: [
          { field: "category", equals: "conversion" },
          { field: "addonTranslationLetter", truthy: true },
        ],
      },
    },
    {
      id: "address-certificate",
      label: "Residential certificate",
      category: "addon",
      perUnit: {
        field: "residentialCertificateQty",
        amountThb: DRIVER_LICENSE_PRICES.addons.residentialCertificate,
      },
      when: {
        or: [
          { field: "addonAddressCertificate", truthy: true },
          { field: "residentialCertificate", equals: "need_help" },
        ],
      },
    },
  ],
};
