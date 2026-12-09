import { describe, expect, it, beforeEach, vi } from "vitest";
import {
  checkRateLimit,
  resetRateLimitBucketsForTests,
} from "@/lib/security/rate-limit";
import {
  isAllowedUploadKind,
  sniffMagicBytes,
} from "@/lib/security/magic-bytes";

describe("rate limit", () => {
  beforeEach(() => {
    resetRateLimitBucketsForTests();
  });

  it("allows under the limit and blocks when exceeded", () => {
    expect(checkRateLimit("t:1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("t:1", 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit("t:1", 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});

describe("magic bytes", () => {
  it("sniffs jpeg and pdf headers", () => {
    expect(sniffMagicBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "jpeg"
    );
    expect(
      sniffMagicBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))
    ).toBe("pdf");
    expect(isAllowedUploadKind("jpeg", "media")).toBe(true);
    expect(isAllowedUploadKind("unknown", "media")).toBe(false);
  });
});

describe("rate limiter memory (audit 2026-12)", () => {
  it("evicts expired buckets instead of growing forever", async () => {
    const { checkRateLimit: check, __rateLimitBucketCount } = await import("@/lib/security/rate-limit");
    const start = Date.now();
    const spy = vi.spyOn(Date, "now").mockReturnValue(start);
    for (let i = 0; i < 400; i++) check(`evict-test:${i}`, 5, 1000);
    const before = __rateLimitBucketCount();
    spy.mockReturnValue(start + 5000); // every bucket above has expired
    for (let i = 0; i < 600; i++) check("evict-test:same", 1000, 60_000);
    expect(__rateLimitBucketCount()).toBeLessThan(before);
  });
});
