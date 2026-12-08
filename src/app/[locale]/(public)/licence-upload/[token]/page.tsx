import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getSession } from "@/lib/auth";
import { LicenceUploadClient } from "@/components/licence/LicenceUploadClient";
import { loadPublicUploadLink } from "@/lib/licence-verification/upload-request";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  return buildPageMetadata({
    locale,
    path: `/licence-upload/${token}`,
    title: "Licence document upload",
    description: "Secure private upload link for SiamEZ licence verification documents.",
    noindex: true,
  });
}

export default async function LicenceUploadPage({
  params,
}: {
  params: Promise<{ locale: string; token: string }>;
}) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const session = await getSession();
  const view = await loadPublicUploadLink(
    token,
    session ? { id: session.user.id, role: session.user.role } : null,
    locale
  );
  if (!view) notFound();
  return <LicenceUploadClient locale={locale} token={token} initial={view} />;
}
