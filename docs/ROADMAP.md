# SiamEZ — Product & Engineering Roadmap (post-audit, 2026-12)

Builds on the audit in [`docs/audits/FULL_STACK_AUDIT.md`](./audits/FULL_STACK_AUDIT.md). The phase plan in `docs/siamez-2.0/ROADMAP.md` remains the historical record; this file is the forward-looking priority list.

Complexity: **S** ≤ 1 day · **M** 2–5 days · **L** 1–3 weeks. Priority: **P1** do next · **P2** this quarter · **P3** when capacity allows.

---

## A. Security & privacy (finish what the audit started)

| # | Item | Priority | Complexity | Expected benefit |
|---|---|---|---|---|
| A1 | **Private identity-document storage (SEC-05).** Store passports/licences/registration docs in a private bucket; serve through `/api/documents/[id]/file` that checks ownership/staff role and redirects to a short-lived signed URL. Migrate existing keys in a background script. | P1 | M–L | Closes the largest remaining PDPA exposure; makes leaked links expire. |
| A2 | **Staff calendar access (PRIV-01).** Replace the open URL with a rotating link token (or staff login) and/or remove `location` from the public payload. | P1 | S | Stops publishing customer job addresses and schedules. |
| A3 | **Distributed rate limiting** (Upstash/Redis) behind the existing `checkRateLimit` interface; add a limiter (IP + email) to the Auth.js credentials callback and constant-time unknown-user handling (SEC-08/09). | P1 | S–M | Real brute-force and email-bombing protection across instances. |
| A4 | **Content-Security-Policy** in report-only mode, then enforce (allow-list GTM, Stripe, Pusher, Chatwoot, map tiles). | P2 | M | Contains any future XSS. |
| A5 | **zod v4 migration** (last high advisory). | P2 | M | Clears dependency audit; faster validation. |
| A6 | GTM: strip `token` query param from `page_location` on checkout pages (PRIV-02 remainder). GTM-side change. | P2 | S | Stops guest checkout tokens reaching Google. |
| A7 | Check job ownership before Blob `put()` in client job documents (SEC-11). | P3 | S | No orphan writes. |
| A8 | Email verification for all new credential accounts (reuse the guest-claim token flow). | P2 | S–M | Cleaner user base; enables trusted email-based features. |

## B. Performance

| # | Item | Priority | Complexity | Expected benefit |
|---|---|---|---|---|
| B1 | **Measure first:** Lighthouse CI on `/en`, `/en/services`, `/en/book/driver-license`, `/en/portal` + Vercel Speed Insights for field CWV. | P1 | S | Baseline to prove LCP ≤ 2.5 s / INP ≤ 200 ms / CLS ≤ 0.1. |
| B2 | **Image pipeline:** either enable Vercel Image Optimization (paid) or generate WebP/AVIF derivatives at build/upload time for remaining large assets (hero PNGs 170–230 KB, gallery and vehicle JPGs up to 1.1 MB, user-uploaded listing photos). | P1 | M | Largest remaining LCP and data-cost win on mobile. |
| B3 | Cache the per-request session user lookup (short TTL / `unstable_cache` keyed by user id with invalidation on role/active change). | P2 | S | Removes one DB round-trip from every authenticated page. |
| B4 | Recompress the 15 MB promo MP4 (H.264 720p ~2–3 MB) and add a WebM. | P3 | S | Faster video start on mobile. |

## C. Quality & platform

| # | Item | Priority | Complexity | Expected benefit |
|---|---|---|---|---|
| C1 | Fix the remaining 46 lint problems, then add `npm run lint` to `qa-gates.yml`. | P1 | S | Lint becomes a real gate. |
| C2 | **E2E smoke suite** (Playwright): guest booking → checkout, register → claim email link, portal booking view, admin Work Center status change, document upload. Run on preview deployments. | P1 | M | Booking regressions caught before customers see them. |
| C3 | Error tracking (Sentry or Vercel observability) with PII scrubbing. | P2 | S | Production errors become visible. |
| C4 | Converge API responses on `lib/api-response` (`ok`/`fail`), consistent status codes; generate an OpenAPI doc for the mobile API. | P2 | M | Predictable mobile client behaviour. |
| C5 | Align `prisma` CLI with `@prisma/client`; upgrade `eslint-config-next` to 16. | P2 | S | Removes generate/lint drift. |
| C6 | Baseline/squash legacy MySQL-syntax migrations so fresh environments can `migrate deploy`. | P3 | M | Reliable new environments and DR. |
| C7 | Design-token sweep: replace raw hex colours (`#F4F8FF`, `#2c54c6`, `#DCE6F5`, …) with `siam-*` tokens; contrast-check tokens. | P3 | M | Consistent brand and AA contrast. |

## D. Customer experience

| # | Item | Priority | Complexity | Expected benefit |
|---|---|---|---|---|
| D1 | **Per-service document checklists** in the portal with upload status per item ("Passport ✓, TM30 ✗"). | P1 | M | Fewer back-and-forth messages; faster case completion. |
| D2 | Status-change notifications (email + LINE) driven by Work Center transitions, with customer preferences. | P2 | M | Customers stop asking "any update?". |
| D3 | Booking reminders for scheduled appointments (24 h / 2 h) via existing cron infrastructure. | P2 | S | Fewer no-shows. |
| D4 | Consolidate `/book/*` and `/booking/*` entry points (UX-03). | P3 | M | One funnel to optimise and measure. |

## E. Business operations & growth

| # | Item | Priority | Complexity | Expected benefit |
|---|---|---|---|---|
| E1 | **Booking funnel analytics:** `trackEvent` at each wizard stage (service → details → confirm → paid) with drop-off dashboard in admin. | P1 | S–M | Shows exactly where customers abandon. |
| E2 | Staff performance view (cases closed, median time per status, overdue) from existing case data. | P2 | M | Operational visibility. |
| E3 | Referral codes (customer shares link, both get a discount) using existing invoice line items. | P3 | M | Low-cost acquisition. |
| E4 | Post-completion review request → feeds testimonials page (with consent). | P3 | S | Fresh social proof for SEO and conversion. |

---

### Suggested next sprint

A1 (private documents), A2 (staff calendar), A3 (rate limiting), B1 (measurement), C1 + C2 (lint gate + booking E2E), E1 (funnel events).
