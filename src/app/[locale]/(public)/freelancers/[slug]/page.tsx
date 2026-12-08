import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getTranslations } from "next-intl/server";
import { getPublicFreelancerBySlug } from "@/data-access/freelancer";
import { FreelancerPublicProfileClient } from "./FreelancerPublicProfileClient";
import { Link } from "@/i18n/navigation";
import { buildPageMetadata } from "@/lib/seo/metadata";

/** Always read the database so a profile saved in the app shows up here immediately. */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const profile = await getPublicFreelancerBySlug(slug);
  const t = await getTranslations({ locale, namespace: "freelancersPublic" });

  if (!profile) {
    return { title: t("notFoundTitle") };
  }

  const name = profile.user.name ?? profile.slug;
  const title = profile.title
    ? `${name} — ${profile.title}`
    : t("profileMetaTitle", { name });
  const description =
    profile.bio?.slice(0, 160) ||
    t("profileMetaDescription", { name, title: profile.title ?? t("freelancerBadge") });

  return buildPageMetadata({
    locale,
    path: `/freelancers/${profile.slug}`,
    title,
    description,
    ogImage: profile.user.image || undefined,
  });
}

export default async function FreelancerPublicProfilePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("freelancersPublic");

  const profile = await getPublicFreelancerBySlug(slug);
  if (!profile) notFound();

  return (
    <div className="container mx-auto px-4 py-10 sm:py-14">
      <nav className="mb-6 text-sm text-gray-500">
        <Link href="/freelancers" className="hover:text-siam-blue hover:underline">
          {t("title")}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-gray-700 dark:text-gray-300">
          {profile.user.name ?? profile.slug}
        </span>
      </nav>
      <FreelancerPublicProfileClient
        profile={{
          slug: profile.slug,
          title: profile.title,
          bio: profile.bio,
          skills: profile.skills,
          hourlyRate: profile.hourlyRate,
          averageRating: profile.averageRating,
          totalReviews: profile.totalReviews,
          verificationStatus: profile.verificationStatus,
          isSpecialMember: profile.isSpecialMember,
          services: profile.services,
          user: profile.user,
        }}
      />
    </div>
  );
}
