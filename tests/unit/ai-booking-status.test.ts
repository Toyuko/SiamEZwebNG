import { describe, expect, it, vi } from "vitest";
import { buildBookingStatusReply, isBookingStatusQuestion, type StatusCase } from "@/lib/ai/booking-status";

const mine: StatusCase[] = [
  {
    id: "c1",
    caseNumber: "SE-2026-00012",
    status: "pending_docs",
    updatedAt: new Date("2026-12-10T03:00:00Z"),
    service: { slug: "driver-license", name: "Driver's License" },
  },
  {
    id: "c2",
    caseNumber: "SE-2026-00007",
    status: "completed",
    updatedAt: new Date("2026-11-01T03:00:00Z"),
    service: { slug: "translation-services", name: "Translation" },
  },
];

describe("booking status in chat (E5)", () => {
  it("recognises status questions in EN and TH", () => {
    expect(isBookingStatusQuestion("What's the status of my booking SE-2026-00012?")).toBe(true);
    expect(isBookingStatusQuestion("Has my driver's license application been approved yet?")).toBe(true);
    expect(isBookingStatusQuestion("การจองของฉันถึงไหนแล้ว")).toBe(true);
    expect(isBookingStatusQuestion("How much is a driver's license?")).toBe(false);
  });

  it("never looks anything up for a guest, even with a case number", async () => {
    const load = vi.fn();
    const reply = await buildBookingStatusReply({
      message: "What's the status of my booking SE-2026-00012?",
      locale: "en",
      userId: null,
      loadUserCases: load,
    });
    expect(load).not.toHaveBeenCalled();
    expect(reply!.content).toMatch(/signed in/);
    expect(reply!.content).not.toMatch(/Pending|Driver/);
    expect(reply!.deepLinks?.map((l) => l.href)).toContain("/portal/cases");
    expect(reply!.deepLinks?.some((l) => l.href.includes("whatsapp"))).toBe(true);
  });

  it("shows only the signed-in user's own cases, loaded by session user id", async () => {
    const load = vi.fn(async () => mine);
    const reply = await buildBookingStatusReply({
      message: "Any update on my booking?",
      locale: "en",
      userId: "user-1",
      loadUserCases: load,
    });
    expect(load).toHaveBeenCalledWith("user-1");
    expect(reply!.content).toContain("SE-2026-00012 — Driver's License: Pending Documents");
    expect(reply!.content).not.toContain("SE-2026-00007"); // completed cases hidden when open ones exist
    expect(reply!.content).toMatch(/waiting on documents/);
    expect(reply!.deepLinks?.[0]?.href).toBe("/portal/cases/c1");
  });

  it("does not reveal a case number that isn't on the user's account", async () => {
    const reply = await buildBookingStatusReply({
      message: "status of SE-2026-99999",
      locale: "th",
      userId: "user-1",
      loadUserCases: async () => mine,
    });
    expect(reply!.content).toContain("ไม่พบ SE-2026-99999 ในบัญชีของคุณ");
    expect(reply!.content).not.toContain("SE-2026-00012");
  });
});
