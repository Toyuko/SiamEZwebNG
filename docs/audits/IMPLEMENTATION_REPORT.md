# SiamEZ WebNG — Implementation Report

**Date:** 2026-12-08 · **Branch:** `claude-version` (uncommitted working tree on top of `e218b4f`)
**Audit:** [FULL_STACK_AUDIT.md](./FULL_STACK_AUDIT.md) · **Roadmap:** [../ROADMAP.md](../ROADMAP.md)

Nothing was committed, pushed, deployed or run against a production database.

---

## 1. Changes implemented (by priority)

### Priority 1 — Critical security / data integrity

| ID | Change | Files |
|---|---|---|
| SEC-01 | `getApiUser` no longer trusts `x-api-user-id`; always verifies the Bearer JWT. Middleware strips any inbound `x-api-user-id` on non-protected `/api/*` paths. | `src/lib/auth/getApiUser.ts`, `src/middleware.ts` |
| SEC-02 | Web sessions of inactive/deleted users are dropped on the next request (session callback). Per-request user lookup narrowed to 5 columns. | `src/auth.ts` |
| SEC-04 | Guest bookings are no longer auto-attached at signup. Signup emails a one-time claim link (SHA-256-hashed token in `verification_tokens`, 72 h, bound to user id). The link links the bookings and sets `emailVerified`. Portal shows "check your email" / "N bookings added" banners (en + th). | `src/lib/auth/guest-case-claim.ts` (new), `src/app/api/auth/claim-guest-cases/route.ts` (new), `src/actions/auth.ts`, `src/app/api/auth/register/route.ts`, `src/lib/email/messages.ts`, `src/components/auth/ConversationalRegister.tsx`, `src/app/[locale]/(portal)/portal/page.tsx`, `messages/{en,th}.json` |
| SEC-03 | OAuth sign-in policy: refuse unverified Google emails, inactive users, and *first-time* auto-link into admin/staff accounts. Customer auto-linking preserved. | `src/lib/auth/oauth-link-policy.ts` (new), `src/auth.ts` |
| DEP-01 | `npm audit fix` (semver-compatible only; `package.json` unchanged): next 16.1.6 → 16.5.1, next-auth beta.30 → beta.32, @auth/core → 0.41.3, next-intl → 4.17.1, undici and others. | `package-lock.json` |

### Priority 2 — High

| ID | Change | Files |
|---|---|---|
| SEC-06 | Magic-byte content check (`fileContentMatches`) on all upload paths that lacked it: booking-wizard documents, mobile document upload (had **no** type check), chat (×2), job tracking, client job documents. | `src/lib/security/magic-bytes.ts`, `src/actions/document.ts`, `src/app/api/documents/upload/route.ts`, `src/app/api/chat/upload/route.ts`, `src/app/api/upload/route.ts`, `src/app/api/client/jobs/[id]/documents/route.ts` |
| SEC-07 | `POST /api/documents` accepts only Vercel Blob HTTPS `storageKey`s (`mock://` in dev); generic 500 messages on document and register routes. | `src/lib/documents/storage-key.ts` (new), `src/app/api/documents/route.ts`, `src/app/api/documents/upload/route.ts`, `src/app/api/auth/register/route.ts` |
| BE-07 | Expired/invalid Bearer tokens now yield 401 (were 500) across all mobile API routes. | `src/lib/auth/getApiUser.ts`, `src/lib/auth/requireBearerApiUser.ts` |
| SEC-08 | Rate limiter evicts expired buckets (+ 50k hard cap). Registration limited to 10/hour/IP. | `src/lib/security/rate-limit.ts`, `src/app/api/auth/register/route.ts` |
| PERF-01 | Right-sized WebP logos: header/footer/sidebars 529 KB → 13 KB, hero 529 KB → 43 KB, booking wizard 718 KB → 4 KB. Originals kept (email, JSON-LD). | `public/images/logo-240.webp`, `logo-640.webp`, `brand/logo-circle-128.webp` (new); 6 layout components |
| PERF-02 | 800 px WebP service-card posters: 5.4 MB → 1.3 MB for the services grid. | `public/images/services/*-poster-800.webp` (12 new), `src/lib/images/optimized.ts` (new), `ServiceCard.tsx`, `FeaturedServicesRow.tsx` |
| BE-01 | ESLint now ignores `.next/`, `node_modules/`, etc. `npm run lint`: 43,846 problems → 46 real ones. | `eslint.config.mjs` |

### Priority 3 — Medium

| ID | Change | Files |
|---|---|---|
| SEO-01 / PRIV-02 | `noindex, nofollow` + `private, no-store` on licence-upload, licence-tracking, saved-job and checkout routes. GTM/GA no longer load on the three secret-token path routes. | `next.config.ts`, `src/components/seo/AnalyticsScripts.tsx` |
| PERF-03 | Index `Case(guest_email, is_guest)` — additive `CREATE INDEX IF NOT EXISTS` migration (not applied anywhere; runs on next deploy via `migrate-deploy.sh`). Rollback statement in the file. | `prisma/schema.prisma`, `prisma/migrations/20261208120000_case_guest_email_index/` |
| A11Y-01 | "Skip to main content" link (en/th) on public, portal and admin shells; `<main id="main-content" tabIndex={-1}>`. | `src/components/ui/skip-link.tsx` (new), 3 layouts, `AdminChrome.tsx`, `PortalLayoutClient.tsx` |
| A11Y-02 | Framer Motion honours `prefers-reduced-motion` (global `skipAnimations`, live-updating). | `src/components/ui/motion.ts` |
| Lint | Renamed misleading `useCustomer` handler (rules-of-hooks); removed dead `isBookingRoute`; annotated two API download `<a>` links. | `LicenceRequestPanel.tsx`, `middleware.ts`, `PortalSettings.tsx`, `licence-verification/sales/page.tsx` |

## 2. Dependencies

- **Added:** none. **Removed:** none. `package.json` is unchanged.
- **Updated (lockfile only, within existing ranges):** see DEP-01. `sharp` (already present via Next) was used once, offline, to generate images.
- **Backups (per global rules):** `package-lock.json.bak-20261208`, `eslint.config.mjs.bak-20261208` — delete before committing.

## 3. Tests

New test files (all passing): `oauth-link-policy`, `guest-case-claim`, `storage-key`, `upload-content-check`, `analytics-token-paths`, `optimized-images`. Extended: `get-api-user` (SEC-01 attack + BE-07 mapping), `rate-limit` (eviction). Updated: `document-upload-api-authz` (fixtures now real PDF bytes — `[1,2,3]` named `passport.pdf` is exactly what SEC-06 rejects), `ai-concierge` (asserted the pre-rebrand word "concierge"; assistant is "Ask SiamEZ" since `ec3989b`).

## 4. Test results

| Check | Before | After |
|---|---|---|
| `npm run typecheck` | pass | **pass** |
| `npm test` (vitest) | 72/73 files, 583/584 tests (1 stale assertion) | **79/79 files, 610/610 tests** |
| `npm run lint` | 43,846 problems (linting `.next/`) | **46 problems (36 errors, 10 warnings)** — all pre-existing in untouched code |
| `npm audit --omit=dev` | 24 vulns (4 critical, 15 high) | **1 high** (zod v3) |
| `npm run build` | — | **pass** (328 pages) |
| Runtime smoke (`next start` on the build, local DB) | — | Home + services render; no server errors; optimized logo preloaded; zero PNG posters rendered; skip link present; token pages `noindex`/`no-store`; home still indexable; `/api/auth/me` with bad token → 401; `x-api-user-id` without token → 401 |

**Not tested:** end-to-end browser flows (no E2E suite exists), real email delivery of the claim link (Resend not configured locally), OAuth providers (not configured locally), Lighthouse/CWV field data. The live SEC-01 probe used a fabricated user id, so it shows rejection but not the before/after contrast — the unit test reproduces the original attack.

## 5. Behaviour changes to communicate

1. **Customers who booked as guests** now receive an email after signing up and must click it to see earlier bookings (previously instant). If `RESEND_API_KEY` is unset, the email is skipped and bookings stay as guest cases (staff can still see them). Check email delivery in production before deploying.
2. **Admin/staff** can no longer link a new Google/Facebook/LINE login to their account automatically; they sign in with their password. Existing links keep working.
3. **Deactivating a user** in admin now logs them out of the web app immediately.
4. **Mobile app:** expired tokens now return 401 instead of 500 — confirm the app's 401 handler triggers re-login (it should be the intended path).
5. **Uploads** with mismatched content (e.g. a renamed `.heic` or Word file saved as `.pdf`) are now rejected with a clear message.

## 6. Remaining issues (see roadmap for detail)

- **SEC-05 (High):** identity documents stored on public Blob URLs — needs a storage decision.
- **PRIV-01 (High):** public staff calendar exposes job locations — needs an owner decision.
- **SEC-08/09 (Medium):** distributed rate limiting; limiter on web credentials sign-in.
- **SEC-10 (Medium):** Content-Security-Policy.
- **DEP-01 remainder (High):** zod v3 → v4 migration.
- **PRIV-02 remainder:** strip `token` from checkout `page_location` in GTM.
- 46 lint problems; lint not yet in CI.
