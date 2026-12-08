import { createHash } from "crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: {
    case: { count: vi.fn() },
    user: { findUnique: vi.fn(), update: vi.fn() },
    verificationToken: { deleteMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
  },
}));
vi.mock("@/data-access/case", () => ({ linkGuestCasesToUser: vi.fn() }));
vi.mock("@/lib/email/messages", () => ({ sendGuestBookingClaimEmail: vi.fn() }));
vi.mock("@/lib/email/config", () => ({ getAppBaseUrl: () => "https://siam-ez.com" }));

import { prisma } from "@/lib/db";
import { linkGuestCasesToUser } from "@/data-access/case";
import { sendGuestBookingClaimEmail } from "@/lib/email/messages";
import { consumeGuestCaseClaim, requestGuestCaseClaim } from "@/lib/auth/guest-case-claim";

const p = vi.mocked(prisma, true);
const link = vi.mocked(linkGuestCasesToUser);
const sendMail = vi.mocked(sendGuestBookingClaimEmail);

describe("guest booking claim (SEC-04)", () => {
  beforeEach(() => vi.resetAllMocks());

  it("sends nothing and links nothing when there are no guest bookings", async () => {
    p.case.count.mockResolvedValue(0);
    await expect(
      requestGuestCaseClaim({ userId: "u1", email: "a@b.com", name: null })
    ).resolves.toBe(0);
    expect(sendMail).not.toHaveBeenCalled();
    expect(link).not.toHaveBeenCalled();
  });

  it("emails a claim link instead of linking on registration", async () => {
    p.case.count.mockResolvedValue(2);
    const n = await requestGuestCaseClaim({ userId: "u1", email: "A@B.com", name: "Ann" });
    expect(n).toBe(2);
    expect(link).not.toHaveBeenCalled();
    const stored = p.verificationToken.create.mock.calls[0][0].data;
    expect(stored.identifier).toBe("guest-claim:u1");
    const mail = sendMail.mock.calls[0][0];
    expect(mail.to).toBe("A@B.com");
    const raw = new URL(mail.claimUrl).searchParams.get("token")!;
    // Only the hash is persisted.
    expect(stored.token).toBe(createHash("sha256").update(raw).digest("hex"));
    expect(stored.token).not.toBe(raw);
  });

  it("rejects malformed and unknown tokens", async () => {
    await expect(consumeGuestCaseClaim("nope")).resolves.toEqual({ ok: false, error: "invalid_or_expired" });
    p.verificationToken.findFirst.mockResolvedValue(null);
    await expect(consumeGuestCaseClaim("a".repeat(64))).resolves.toEqual({ ok: false, error: "invalid_or_expired" });
    expect(link).not.toHaveBeenCalled();
  });

  it("links bookings to the token's user and verifies the email", async () => {
    p.verificationToken.findFirst.mockResolvedValue({ identifier: "guest-claim:u1" } as never);
    p.user.findUnique.mockResolvedValue({ id: "u1", email: "a@b.com", active: true } as never);
    p.case.count.mockResolvedValue(3);
    await expect(consumeGuestCaseClaim("b".repeat(64))).resolves.toEqual({ ok: true, linked: 3 });
    expect(p.verificationToken.deleteMany).toHaveBeenCalledWith({ where: { identifier: "guest-claim:u1" } });
    expect(link).toHaveBeenCalledWith("a@b.com", "u1");
    expect(p.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "u1" }, data: { emailVerified: expect.any(Date) } })
    );
  });

  it("refuses to link for an inactive user", async () => {
    p.verificationToken.findFirst.mockResolvedValue({ identifier: "guest-claim:u1" } as never);
    p.user.findUnique.mockResolvedValue({ id: "u1", email: "a@b.com", active: false } as never);
    await expect(consumeGuestCaseClaim("c".repeat(64))).resolves.toEqual({ ok: false, error: "invalid_or_expired" });
    expect(link).not.toHaveBeenCalled();
  });
});
