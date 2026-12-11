import { describe, expect, it } from "vitest";
import {
  formatServiceFactsForPrompt,
  formatServiceFactsReply,
  getServiceFacts,
} from "@/lib/ai/service-knowledge";
import { DRIVER_LICENSE_PRICES } from "@/config/driver-license-price-guide";
import { getServiceContent } from "@/config/service-content";

describe("service knowledge (single source of truth)", () => {
  it("reads driver's licence facts from the page messages in both languages", () => {
    const en = getServiceFacts("driver-license", "en")!;
    const th = getServiceFacts("driver-license", "th")!;
    expect(en.detailsLocale).toBe("en");
    expect(th.detailsLocale).toBe("th");
    expect(en.documents[0]?.items.some((d) => /medical certificate/i.test(d))).toBe(true);
    expect(th.documents[0]?.items.some((d) => d.includes("ใบรับรองแพทย์"))).toBe(true);
    // Prices must match the price guide constants the booking engine uses.
    const allRows = en.prices.flatMap((s) => s.rows.map((r) => r.price));
    expect(allRows).toContain("15,000 THB");
    expect(en.priceFromThb).toBe(DRIVER_LICENSE_PRICES.conversion.car);
    expect(en.disclaimer).toMatch(/not connected to or endorsed by the Thai government/);
  });

  it("uses the service page content for other services", () => {
    const facts = getServiceFacts("marriage-registration", "en")!;
    const page = getServiceContent("marriage-registration");
    expect(facts.documents[0]?.items).toEqual(page.documents.foreigner);
    expect(facts.documents[1]?.label).toBe("Thai partner");
    expect(facts.prices[0]?.rows.some((r) => r.price === "8,500 THB")).toBe(true);
  });

  it("does not surface the generic handyman range as a price", () => {
    const facts = getServiceFacts("construction-handyman", "en")!;
    expect(facts.prices).toEqual([]);
    expect(facts.priceFromThb).toBeNull();
    expect(formatServiceFactsForPrompt([facts])).toContain("Prices: not published");
  });

  it("answers the asked part in catalog mode, in the customer's language", () => {
    const en = formatServiceFactsReply(
      getServiceFacts("driver-license", "en")!,
      "en",
      "How much is a Thai driver's license if I've never had one? Car only."
    );
    expect(en).toContain("New license — Car: 15,000 THB");
    expect(en).not.toContain("Conversion —");

    const th = formatServiceFactsReply(
      getServiceFacts("marriage-registration", "th")!,
      "th",
      "จดทะเบียนสมรสกับชาวต่างชาติ ค่าบริการเท่าไหร่คะ"
    );
    expect(th).toContain("เริ่มต้น 8,500 บาท");
    expect(th).not.toMatch(/[A-Za-z]{4,} [A-Za-z]{4,}/); // no English sentences mixed in

    const translation = formatServiceFactsReply(
      getServiceFacts("translation-services", "en")!,
      "en",
      "How much does certified translation cost?"
    );
    expect(translation).toContain("Translation (per page): 500 THB per page");
  });
});

import { matchCatalogServices } from "@/lib/ai/recommend";
import { extractReplyTags } from "@/lib/ai/sanitize-reply";

describe("service matching (E3)", () => {
  const top = (m: string, l: "en" | "th" = "en") => matchCatalogServices(m, l, 4)[0]?.slug;
  it("routes whole sentences to the right service", () => {
    expect(top("I have a UK driving license, how do I get a Thai one?")).toBe("driver-license");
    expect(top("How much is a Thai driver's license for a car if I've never had one?")).toBe("driver-license");
    expect(top("My bathroom has a leak, can you help fix it?")).toBe("construction-handyman");
    expect(top("I want to transfer ownership of my car")).toBe("vehicle-registration");
    expect(top("What documents do I need to get married to my Thai girlfriend?")).toBe("marriage-registration");
    expect(top("ต้องใช้เอกสารอะไรบ้างในการต่อวีซ่า", "th")).toBe("visa-services");
  });
  it("strips the model's reply tags", () => {
    const t = extractReplyTags("Here you go.\n[[service:driver-license]] [[handoff]]");
    expect(t).toEqual({ text: "Here you go.", serviceSlug: "driver-license", handoff: true });
  });
});
