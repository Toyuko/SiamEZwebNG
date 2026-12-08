/**
 * Auth.js (NextAuth v5) configuration for SiamEZ.
 * Supports: Credentials, Google, Facebook, LINE.
 */
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Facebook from "next-auth/providers/facebook";
import Line from "next-auth/providers/line";
import { PrismaAdapter } from "@auth/prisma-adapter";
import * as bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { authConfig } from "./auth.config";
import { sendWelcomeEmail } from "@/lib/email/messages";
import { checkOAuthSignIn } from "@/lib/auth/oauth-link-policy";

/** Required by Auth.js assertConfig; env vars may be unset in minimal .env files. */
const authSecret =
  process.env.AUTH_SECRET ??
  process.env.NEXTAUTH_SECRET ??
  (process.env.NODE_ENV !== "production"
    ? "local-dev-only-auth-secret-not-for-production"
    : undefined);

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  ...authConfig,
  secret: authSecret,
  adapter: PrismaAdapter(prisma),
  // JWT required for Credentials; OAuth still uses the adapter for User/Account.
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = String(credentials.email).toLowerCase();
        const user = await prisma.user.findUnique({
          where: { email },
        });
        if (!user?.passwordHash) return null;
        const valid = await bcrypt.compare(String(credentials.password), user.passwordHash);
        if (!valid) return null;
        if (!user.active) return null;
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    ...(process.env.AUTH_FACEBOOK_ID && process.env.AUTH_FACEBOOK_SECRET
      ? [
          Facebook({
            clientId: process.env.AUTH_FACEBOOK_ID,
            clientSecret: process.env.AUTH_FACEBOOK_SECRET,
            allowDangerousEmailAccountLinking: true,
            // Some Meta app configurations reject "email" scope in development.
            // Request only public_profile and rely on fallback email when needed.
            authorization: {
              params: { scope: "public_profile" },
            },
            profile(profile) {
              const id = String(profile.id);
              return {
                id,
                name: profile.name ?? undefined,
                email:
                  profile.email ??
                  `facebook-${id}@users.noreply.siamez.vercel.app`,
                image: profile.picture?.data?.url,
              };
            },
          }),
        ]
      : []),
    ...(process.env.AUTH_LINE_ID && process.env.AUTH_LINE_SECRET
      ? [
          Line({
            clientId: process.env.AUTH_LINE_ID,
            clientSecret: process.env.AUTH_LINE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      return checkOAuthSignIn({ user, account, profile });
    },
    async jwt({ token, user }) {
      if (user?.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
        });
        token.role = dbUser?.role ?? "customer";
        token.picture = dbUser?.image ?? user.image ?? undefined;
      }
      return token;
    },
    // OAuth: link by email or providerId via allowDangerousEmailAccountLinking
    // New users created by adapter; role set in createUser event
    async session({ session, token }) {
      const userId = token.sub;
      if (session.user && userId) {
        // Narrow select: this runs on every authenticated request, so never load passwordHash etc.
        const dbUser = await prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, email: true, role: true, image: true, active: true },
        });
        // SEC-02: a deactivated or deleted user must lose web access immediately,
        // not when their 7-day JWT expires. Returning a session without `user`
        // makes getSession()/auth() treat the request as signed out.
        if (!dbUser || !dbUser.active) {
          return { expires: session.expires } as typeof session;
        }
        session.user.id = userId;
        if (dbUser?.name != null) session.user.name = dbUser.name;
        if (dbUser?.email) session.user.email = dbUser.email;
        (session.user as { role?: string }).role =
          dbUser?.role ?? (typeof token.role === "string" ? token.role : "customer");
        (session.user as { image?: string | null }).image =
          dbUser?.image ?? (typeof token.picture === "string" ? token.picture : null) ?? session.user.image;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (user?.id) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });
        // Wave M2: best-effort anonymous marketplace cookie → user merge
        try {
          const { cookies } = await import("next/headers");
          const { MARKETPLACE_ANON_COOKIE } = await import(
            "@/lib/marketplace-engagement/constants"
          );
          const { mergeAnonymousEngagementToUser } = await import(
            "@/lib/marketplace-engagement/merge"
          );
          const jar = await cookies();
          const anonId = jar.get(MARKETPLACE_ANON_COOKIE)?.value?.trim();
          if (anonId) {
            await mergeAnonymousEngagementToUser(prisma, {
              userId: user.id,
              anonymousSessionId: anonId,
            });
          }
        } catch {
          // never block sign-in
        }
      }
    },
    async createUser({ user }) {
      // New OAuth user: ensure role = customer (default in schema, but explicit here)
      await prisma.user.update({
        where: { id: user.id! },
        data: { role: "customer" },
      });
      if (user.email) {
        sendWelcomeEmail({
          to: user.email,
          name: user.name ?? null,
          role: "customer",
        });
      }
    },
  },
});
