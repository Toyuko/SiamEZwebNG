export type AuthSocialProviders = {
  google: boolean;
  facebook: boolean;
  line: boolean;
};

/**
 * Server-only: which OAuth providers to offer on login/register and mobile OAuth.
 * Set AUTH_ENABLE_SOCIAL=true to show buttons again once credentials are ready.
 */
export function getConfiguredSocialProviders(): AuthSocialProviders {
  if (process.env.AUTH_ENABLE_SOCIAL !== "true") {
    return { google: false, facebook: false, line: false };
  }
  const enableFacebook = process.env.AUTH_ENABLE_FACEBOOK === "true";
  return {
    google: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET),
    facebook: Boolean(
      enableFacebook && process.env.AUTH_FACEBOOK_ID && process.env.AUTH_FACEBOOK_SECRET
    ),
    line: Boolean(process.env.AUTH_LINE_ID && process.env.AUTH_LINE_SECRET),
  };
}

export function hasAnySocialProvider(providers: AuthSocialProviders): boolean {
  return providers.google || providers.facebook || providers.line;
}
