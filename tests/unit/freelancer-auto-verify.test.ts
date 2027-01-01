import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FREELANCER_VERIFICATION_STATUS } from "@/lib/freelancer-profile";

const upsert = vi.fn();
const findUniqueUser = vi.fn();
const updateUser = vi.fn();
const upsertProfile = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    freelancerProfile: {
      upsert: (...args: unknown[]) => upsert(...args),
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        user: {
          findUnique: (...args: unknown[]) => findUniqueUser(...args),
          update: (...args: unknown[]) => updateUser(...args),
        },
        freelancerProfile: {
          upsert: (...args: unknown[]) => upsertProfile(...args),
        },
      }),
  },
}));

describe("freelancer auto-verify on signup", () => {
  beforeEach(() => {
    upsert.mockReset();
    findUniqueUser.mockReset();
    updateUser.mockReset();
    upsertProfile.mockReset();
    upsert.mockResolvedValue({ id: "profile-1" });
    upsertProfile.mockResolvedValue({ id: "profile-1", slug: "sam-translator" });
    findUniqueUser.mockResolvedValue({ id: "user-1", role: "freelancer", active: true });
  });

  it("defaults new freelancer profiles to verified", () => {
    expect(DEFAULT_FREELANCER_VERIFICATION_STATUS).toBe("verified");
  });

  it("creates signup profiles as verified", async () => {
    const { ensureFreelancerProfile } = await import("@/data-access/freelancer");
    await ensureFreelancerProfile("user-1");

    expect(upsert).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      create: { userId: "user-1", verificationStatus: "verified" },
      update: {},
    });
  });

  it("creates a public listing profile as verified", async () => {
    const { upsertFreelancerPublicProfile } = await import("@/data-access/freelancer");
    await upsertFreelancerPublicProfile("user-1", {
      slug: "sam-translator",
      isPublic: true,
      title: "Translator",
      bio: "Certified translator",
      skills: ["Translation"],
      hourlyRate: 80000,
      services: [],
    });

    expect(upsertProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: "user-1",
          verificationStatus: "verified",
        }),
        update: expect.not.objectContaining({
          verificationStatus: expect.anything(),
        }),
      })
    );
  });
});
