import { describe, expect, it } from "vitest";
import { TOKEN_PATH_PATTERN_SOURCE } from "@/components/seo/AnalyticsScripts";

const re = new RegExp(TOKEN_PATH_PATTERN_SOURCE);

describe("analytics token-path exclusion (PRIV-02)", () => {
  it("matches secret-token pages", () => {
    expect(re.test("/en/licence-upload/abc123")).toBe(true);
    expect(re.test("/th/driving-licence/track/abc123")).toBe(true);
    expect(re.test("/en/jobs/saved/abc123")).toBe(true);
  });
  it("does not match normal marketing or booking pages", () => {
    expect(re.test("/en/services/driver-license")).toBe(false);
    expect(re.test("/en/book/driver-license")).toBe(false);
    expect(re.test("/en/driving-licence")).toBe(false);
    expect(re.test("/en/jobs/saved")).toBe(false);
  });
});
