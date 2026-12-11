import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { getCanonicalHostRedirect } from "@/config/site-url";
import { isAdminAuthBypassEnabled } from "@/lib/auth/admin-bypass";
import { routing } from "./i18n/routing";

// Auth.js (NextAuth v5) session cookie names
const SESSION_COOKIES = ["authjs.session-token", "__Secure-authjs.session-token"];
const LOCALES = routing.locales;

/** Matches /:locale/portal/* (client portal) */
function isPortalRoute(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  return parts.length >= 2 && LOCALES.includes(parts[0] as "en" | "th") && parts[1] === "portal";
}

function isAdminRoute(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  return parts.length >= 2 && LOCALES.includes(parts[0] as "en" | "th") && parts[1] === "admin";
}

const intlMiddleware = createMiddleware(routing);
const PROTECTED_API_PREFIXES = [
  "/api/cases",
  "/api/invoices",
  "/api/documents",
  "/api/payments",
  "/api/staff",
];

const PUBLIC_STAFF_AUTH_PATHS = new Set([
  "/api/staff/v1/auth/login",
  "/api/staff/v1/auth/refresh",
  "/api/staff/v1/auth/logout",
  "/api/staff/auth/login",
]);

function b64UrlToBytes(input: string) {
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob(padded);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    bytes[i] = raw.charCodeAt(i);
  }
  return bytes;
}

async function verifyApiJwtInMiddleware(token: string) {
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid token");
  }
  const [header, payload, signature] = parts;
  const secret = process.env.API_JWT_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (!secret) {
    throw new Error("Unauthorized");
  }

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    b64UrlToBytes(signature),
    new TextEncoder().encode(`${header}.${payload}`)
  );
  if (!valid) {
    throw new Error("Invalid signature");
  }

  const payloadData = JSON.parse(new TextDecoder().decode(b64UrlToBytes(payload))) as {
    sub?: string;
    exp?: number;
  };
  if (!payloadData.sub || !payloadData.exp || payloadData.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Invalid token payload");
  }
  return payloadData.sub;
}

export default async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = request.headers.get("host") || request.nextUrl.host;
  const canonicalRedirect = getCanonicalHostRedirect(
    host,
    pathname,
    request.nextUrl.search
  );
  if (canonicalRedirect) {
    return NextResponse.redirect(canonicalRedirect, 308);
  }

  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));

  // Staff mobile auth must stay public: login issues the Bearer, and refresh/logout
  // run when the access token has expired (they authenticate with the refresh token).
  const isPublicStaffAuth = PUBLIC_STAFF_AUTH_PATHS.has(pathname);

  if (
    !isPublicStaffAuth &&
    PROTECTED_API_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  ) {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    try {
      const userId = await verifyApiJwtInMiddleware(authHeader.slice("Bearer ".length).trim());
      const headers = new Headers(request.headers);
      headers.set("x-api-user-id", userId);
      return NextResponse.next({ request: { headers } });
    } catch {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  // Keep non-protected API routes out of locale middleware.
  // Without this, next-intl can rewrite `/api/*` into `/:locale/api/*`,
  // which breaks endpoints like `/api/auth/login` for mobile clients.
  if (pathname.startsWith("/api/")) {
    // Defense in depth: never forward a client-supplied identity header.
    if (request.headers.has("x-api-user-id")) {
      const headers = new Headers(request.headers);
      headers.delete("x-api-user-id");
      return NextResponse.next({ request: { headers } });
    }
    return NextResponse.next();
  }

  // Mobile OAuth bridge (Expo AuthSession) — must stay unlocalized:
  // `/auth/{provider}?redirect_uri=siamez://…` and `/auth/mobile/complete`.
  if (pathname.startsWith("/auth/")) {
    return NextResponse.next();
  }

  // Universal Links / App Links association files (no locale prefix).
  if (pathname.startsWith("/.well-known/")) {
    return NextResponse.next();
  }

  // Booking gate: /book/* – allow guests; /checkout/* – allow guests with valid token (verified in page)
  // Only portal requires auth for booking-related routes

  // Portal gate: /portal/* – require auth (layout also validates)
  if (isPortalRoute(pathname) && !hasSession) {
    const locale = pathname.split("/")[1] ?? "en";
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Admin gate: /admin/* – require auth (role check in layout)
  // Bypass: local/dev only via isAdminAuthBypassEnabled()
  if (!isAdminAuthBypassEnabled() && isAdminRoute(pathname) && !hasSession) {
    const locale = pathname.split("/")[1] ?? "en";
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/api/:path*", "/((?!api|_next|_vercel|.*\\..*).*)"],
};
