import { describe, expect, it } from "vitest";
import { ensureBookingNextStep, hasBookingIntent } from "@/lib/ai/next-step";
import type { ConciergeReply } from "@/lib/ai/types";

const base = (over: Partial<ConciergeReply> = {}): ConciergeReply => ({
  content: "Pick a service below.",
  recommendations: [],
  mode: "rule",
  ...over,
});

describe("booking next step (E4)", () => {
  it("detects booking intent in EN and TH", () => {
    expect(hasBookingIntent("I want to book translation for Friday")).toBe(true);
    expect(hasBookingIntent("อยากจองแปลเอกสาร")).toBe(true);
    expect(hasBookingIntent("How much is a licence?")).toBe(false);
  });

  it("adds a human handoff when no service matched", () => {
    const out = ensureBookingNextStep(base(), "Can I book something for my cat?", "en", false);
    expect(out.deepLinks?.some((l) => l.href.includes("whatsapp.com"))).toBe(true);
    expect(out.content).toMatch(/couldn't tell which service/);
  });

  it("keeps the reply when the matched service's Book chip is present", () => {
    const reply = base({
      recommendations: [{ slug: "translation-services", name: "Translation", href: "/book/translation-services" } as ConciergeReply["recommendations"][number]],
    });
    expect(ensureBookingNextStep(reply, "book translation", "en", true)).toBe(reply);
  });

  it("does not duplicate an existing handoff", () => {
    const reply = base({ deepLinks: [{ href: "https://line.me/x", label: "LINE", kind: "search" }] });
    expect(ensureBookingNextStep(reply, "book please", "th", false)).toBe(reply);
  });

  it("leaves non-booking messages alone", () => {
    const reply = base();
    expect(ensureBookingNextStep(reply, "hello", "en", false)).toBe(reply);
  });
});

describe("booking intent vs status questions", () => {
  it("does not treat a status question as a new booking", () => {
    expect(hasBookingIntent("What's the status of my booking SE-2026-00012?")).toBe(false);
  });
});
