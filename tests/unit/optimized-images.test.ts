import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cardImageSrc } from "@/lib/images/optimized";
import { serviceCatalog } from "@/config/service-catalog";

describe("cardImageSrc (PERF-01)", () => {
  it("maps known posters to existing WebP derivatives", () => {
    const out = cardImageSrc("/images/services/driver-license-poster.png");
    expect(out).toBe("/images/services/driver-license-poster-800.webp");
    expect(existsSync(path.join(process.cwd(), "public", out))).toBe(true);
  });
  it("leaves unknown paths untouched", () => {
    expect(cardImageSrc("/images/services/new-thing-poster.png")).toBe("/images/services/new-thing-poster.png");
    expect(cardImageSrc("https://x.public.blob.vercel-storage.com/a.png")).toBe("https://x.public.blob.vercel-storage.com/a.png");
  });
  it("every catalog thumbnail resolves to a file that exists", () => {
    for (const entry of serviceCatalog) {
      const thumb = (entry as { thumbnailImage?: string }).thumbnailImage;
      if (!thumb || !thumb.startsWith("/")) continue;
      expect(existsSync(path.join(process.cwd(), "public", cardImageSrc(thumb))), thumb).toBe(true);
    }
  });
});
