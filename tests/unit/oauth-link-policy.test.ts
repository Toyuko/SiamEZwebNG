import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  prisma: { user: { findUnique: vi.fn() } },
}));

import { prisma } from "@/lib/db";
import { checkOAuthSignIn } from "@/lib/auth/oauth-link-policy";

const findUser = vi.mocked(prisma.user.findUnique);
const google = { provider: "google", type: "oidc" };
const line = { provider: "line", type: "oidc" };

describe("checkOAuthSignIn (SEC-03)", () => {
  beforeEach(() => findUser.mockReset());

  it("leaves credentials sign-ins alone", async () => {
    await expect(
      checkOAuthSignIn({ user: { email: "a@b.com" }, account: { provider: "credentials", type: "credentials" } })
    ).resolves.toBe(true);
    expect(findUser).not.toHaveBeenCalled();
  });

  it("refuses unverified Google emails", async () => {
    await expect(
      checkOAuthSignIn({ user: { email: "a@b.com" }, account: google, profile: { email_verified: false } })
    ).resolves.toBe(false);
  });

  it("allows brand-new users", async () => {
    findUser.mockResolvedValue(null);
    await expect(checkOAuthSignIn({ user: { email: "new@b.com" }, account: line })).resolves.toBe(true);
  });

  it("refuses first-time auto-link into an admin account", async () => {
    findUser.mockResolvedValue({ role: "admin", active: true, accounts: [] } as never);
    await expect(checkOAuthSignIn({ user: { email: "Admin@SiamEZ.com" }, account: line })).resolves.toBe(false);
    expect(findUser).toHaveBeenCalledWith(expect.objectContaining({ where: { email: "admin@siamez.com" } }));
  });

  it("allows staff whose provider is already linked", async () => {
    findUser.mockResolvedValue({ role: "staff", active: true, accounts: [{ id: "acc" }] } as never);
    await expect(checkOAuthSignIn({ user: { email: "s@b.com" }, account: google })).resolves.toBe(true);
  });

  it("still auto-links customers (existing convenience preserved)", async () => {
    findUser.mockResolvedValue({ role: "customer", active: true, accounts: [] } as never);
    await expect(checkOAuthSignIn({ user: { email: "c@b.com" }, account: google })).resolves.toBe(true);
  });

  it("refuses inactive users", async () => {
    findUser.mockResolvedValue({ role: "customer", active: false, accounts: [] } as never);
    await expect(checkOAuthSignIn({ user: { email: "c@b.com" }, account: google })).resolves.toBe(false);
  });
});
