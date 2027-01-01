import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getConfiguredSocialProviders,
  hasAnySocialProvider,
} from "@/lib/auth-providers";

describe("getConfiguredSocialProviders", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hides every social provider unless AUTH_ENABLE_SOCIAL is true", () => {
    vi.stubEnv("AUTH_ENABLE_SOCIAL", "");
    vi.stubEnv("AUTH_GOOGLE_ID", "google-id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "google-secret");
    vi.stubEnv("AUTH_LINE_ID", "line-id");
    vi.stubEnv("AUTH_LINE_SECRET", "line-secret");
    vi.stubEnv("AUTH_ENABLE_FACEBOOK", "true");
    vi.stubEnv("AUTH_FACEBOOK_ID", "facebook-id");
    vi.stubEnv("AUTH_FACEBOOK_SECRET", "facebook-secret");

    const providers = getConfiguredSocialProviders();
    expect(providers).toEqual({ google: false, facebook: false, line: false });
    expect(hasAnySocialProvider(providers)).toBe(false);
  });

  it("returns configured providers when social login is enabled", () => {
    vi.stubEnv("AUTH_ENABLE_SOCIAL", "true");
    vi.stubEnv("AUTH_GOOGLE_ID", "google-id");
    vi.stubEnv("AUTH_GOOGLE_SECRET", "google-secret");
    vi.stubEnv("AUTH_LINE_ID", "line-id");
    vi.stubEnv("AUTH_LINE_SECRET", "line-secret");
    vi.stubEnv("AUTH_ENABLE_FACEBOOK", "false");
    vi.stubEnv("AUTH_FACEBOOK_ID", "facebook-id");
    vi.stubEnv("AUTH_FACEBOOK_SECRET", "facebook-secret");

    expect(getConfiguredSocialProviders()).toEqual({
      google: true,
      facebook: false,
      line: true,
    });
  });
});
