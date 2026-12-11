import { describe, expect, it } from "vitest";
import { groundSuggestionReasons } from "@/lib/ai/ground-reasons";
import type { RecommendationSuggestion } from "@/lib/recommendations";

const viewed = {
  kind: "service",
  id: "vehicle-registration",
  title: "Vehicle Registration",
  href: "/book/vehicle-registration",
  reason: "You viewed a motorcycle — register or transfer ownership with DLT support.",
  score: 100,
} as RecommendationSuggestion;

describe("no invented personalisation (E8)", () => {
  it("replaces view-history claims when the customer viewed nothing", () => {
    const [out] = groundSuggestionReasons([viewed], "en", false);
    expect(out!.reason).not.toMatch(/viewed/i);
    expect(out!.reason.length).toBeGreaterThan(0);
    const [th] = groundSuggestionReasons(
      [{ ...viewed, reason: "คุณกำลังดูมอเตอร์ไซค์ — จดทะเบียน" }],
      "th",
      false
    );
    expect(th!.reason).not.toContain("คุณกำลังดู");
  });

  it("keeps the reason when the customer really viewed a listing", () => {
    expect(groundSuggestionReasons([viewed], "en", true)[0]).toBe(viewed);
  });
});
