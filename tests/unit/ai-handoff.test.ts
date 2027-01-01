import { describe, expect, it } from "vitest";
import {
  buildEscalationReply,
  buildHandoffSummary,
  dedupeDeepLinks,
  detectHandoffReason,
  maskSensitiveNumbers,
} from "@/lib/ai/handoff";
import { escalateHumanTool } from "@/lib/ai/tools/escalate-human";
import { buildRuleBasedReply } from "@/lib/ai/rule-replies";

describe("human handoff (E6)", () => {
  it("detects reasons in English and Thai", () => {
    expect(detectHandoffReason("This is ridiculous!! NOBODY has contacted me")).toBe("frustrated");
    expect(detectHandoffReason("ไม่มีใครติดต่อกลับเลย ไม่พอใจมาก")).toBe("frustrated");
    expect(detectHandoffReason("Can I talk to a person please")).toBe("asked");
    expect(detectHandoffReason("ขอคุยกับเจ้าหน้าที่หน่อยค่ะ")).toBe("asked");
    expect(detectHandoffReason("I overstayed my visa by 20 days")).toBe("complex");
    expect(detectHandoffReason("ต้องแปลเอกสารด่วน")).toBe("urgent");
    expect(detectHandoffReason("How much is translation?")).toBeNull();
  });

  it("masks passport and Thai ID numbers but keeps booking references", () => {
    const masked = maskSensitiveNumbers("Passport AB1234567, ID 1-2345-67890-12-3, case SE-2026-00012");
    expect(masked).not.toContain("AB1234567");
    expect(masked).not.toContain("67890");
    expect(masked).toContain("SE-2026-00012");
    const url = escalateHumanTool({ context: "my passport is X12345678" }).whatsappUrl;
    expect(decodeURIComponent(url)).not.toContain("X12345678");
  });

  it("builds a staff summary with topic and reason", () => {
    expect(buildHandoffSummary({ message: "help!!", reason: "frustrated", serviceName: "Driver's License" }))
      .toMatch(/Topic: Driver's License · Reason: customer is upset/);
  });

  it("apologises to upset customers and never duplicates WhatsApp/LINE links", () => {
    const reply = buildRuleBasedReply(
      "This is ridiculous!! I paid 3 days ago and NOBODY has contacted me. Get me a real person NOW.",
      "en"
    );
    expect(reply.content).toMatch(/really sorry/);
    const hrefs = (reply.deepLinks ?? []).map((l) => l.href);
    expect(hrefs.filter((h) => h.includes("whatsapp")).length).toBe(1);

    const again = buildEscalationReply({
      message: "talk to a person",
      locale: "th",
      reason: "asked",
      base: { recommendations: [], deepLinks: reply.deepLinks, mode: "rule" },
    });
    expect(again.content).toContain("ผู้ประสานงาน");
    expect(dedupeDeepLinks(again.deepLinks)?.length).toBe(again.deepLinks?.length);
    expect((again.deepLinks ?? []).filter((l) => /whatsapp/.test(l.href)).length).toBe(1);
  });
});
