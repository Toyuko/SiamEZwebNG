import { describe, expect, it } from "vitest";
import { fileContentMatches } from "@/lib/security/magic-bytes";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");

describe("fileContentMatches (SEC-06)", () => {
  it("accepts real PDFs and images as documents", async () => {
    await expect(fileContentMatches(new File([PDF], "passport.pdf", { type: "application/pdf" }), "document")).resolves.toBe(true);
    await expect(fileContentMatches(new File([PNG], "licence.png", { type: "image/png" }), "document")).resolves.toBe(true);
  });

  it("rejects HTML disguised with a .pdf name and PDF MIME type", async () => {
    await expect(fileContentMatches(new File([HTML], "passport.pdf", { type: "application/pdf" }), "document")).resolves.toBe(false);
  });

  it("rejects a PDF where only images are allowed", async () => {
    await expect(fileContentMatches(new File([PDF], "x.jpg", { type: "image/jpeg" }), "image")).resolves.toBe(false);
  });
});
