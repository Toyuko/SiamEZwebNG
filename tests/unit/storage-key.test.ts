import { describe, expect, it } from "vitest";
import { isTrustedStorageKey } from "@/lib/documents/storage-key";

describe("isTrustedStorageKey (SEC-07)", () => {
  it("accepts Vercel Blob URLs", () => {
    expect(isTrustedStorageKey("https://abc123.public.blob.vercel-storage.com/documents/x/1-passport-AbC.pdf")).toBe(true);
  });
  it("rejects other hosts, schemes and look-alikes", () => {
    expect(isTrustedStorageKey("https://evil.example.com/passport.pdf")).toBe(false);
    expect(isTrustedStorageKey("http://abc.public.blob.vercel-storage.com/x.pdf")).toBe(false);
    expect(isTrustedStorageKey("https://public.blob.vercel-storage.com.evil.com/x.pdf")).toBe(false);
    expect(isTrustedStorageKey("javascript:alert(1)")).toBe(false);
    expect(isTrustedStorageKey("not a url")).toBe(false);
  });
});
