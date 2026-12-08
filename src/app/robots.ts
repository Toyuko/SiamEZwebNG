import type { MetadataRoute } from "next";
import { getSiteOrigin } from "@/lib/seo/urls";

/** Locale-prefixed and bare paths that must not be crawled. */
export const PRIVATE_PATHS = [
  "/admin",
  "/admin/",
  "/en/admin",
  "/en/admin/",
  "/th/admin",
  "/th/admin/",
  "/portal",
  "/portal/",
  "/en/portal",
  "/en/portal/",
  "/th/portal",
  "/th/portal/",
  "/api/",
  "/book/",
  "/en/book/",
  "/th/book/",
  "/booking/",
  "/en/booking/",
  "/th/booking/",
  "/checkout/",
  "/en/checkout/",
  "/th/checkout/",
  "/login",
  "/en/login",
  "/th/login",
  "/register",
  "/en/register",
  "/th/register",
  "/forgot-password",
  "/en/forgot-password",
  "/th/forgot-password",
  "/reset-password",
  "/en/reset-password",
  "/th/reset-password",
  "/vehicle/confirmation",
  "/en/vehicle/confirmation",
  "/th/vehicle/confirmation",
  "/staff-calendar",
  "/en/staff-calendar",
  "/th/staff-calendar",
  "/api/public-calendar",
  "/licence-upload",
  "/en/licence-upload",
  "/th/licence-upload",
  "/driving-licence/track",
  "/en/driving-licence/track",
  "/th/driving-licence/track",
  "/jobs/",
  "/en/jobs/",
  "/th/jobs/",
  "/directory/favorites",
  "/en/directory/favorites",
  "/th/directory/favorites",
  "/directory/suggest",
  "/en/directory/suggest",
  "/th/directory/suggest",
  "/calendar",
  "/en/calendar",
  "/th/calendar",
] as const;

function shouldNoindexAll(): boolean {
  if (process.env.NEXT_PUBLIC_NOINDEX === "true") return true;
  // Preview / non-production Vercel deployments must not enter the index.
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return true;
  return false;
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteOrigin();

  if (shouldNoindexAll()) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
      sitemap: `${baseUrl}/sitemap.xml`,
      host: baseUrl,
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [...PRIVATE_PATHS],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
