# Staff mobile API (`/api/staff/v1`)

Bearer-token API for the **SiamEZ Staff** Expo app. It wraps the admin's own server functions (`createConfirmedJob`, `updateConfirmedJob`, `rescheduleJob`, `loadCompanyCalendar`, `setCalendarJobStatus`, `settleManualInvoicePayment`, `renderInvoicePdf`), so the app and the admin write the same rows. Admin server actions are unchanged.

Every route except `auth/*` requires an **active admin or staff** token: no/invalid token → 401, non-staff → 403 (`tests/unit/staff-api-auth-guards.test.ts` checks every route automatically). Bodies are validated with zod; invalid input → 422 with `fieldErrors`.

## Auth

| Method | Path | Notes |
|--------|------|-------|
| POST | `/auth/login` | `{email,password}` → `{accessToken, token, refreshToken, expiresIn, user}`. Staff/admin only; rejects inactive users. Access token lasts **1 hour**. |
| POST | `/auth/refresh` | `{refreshToken}` → new pair. Refresh tokens last 30 days and **rotate**: each is single-use. Re-using an old one revokes all of that user's tokens. |
| POST | `/auth/logout` | `{refreshToken}` → revokes it. |
| GET | `/me` | Profile |

Refresh tokens are stored as SHA-256 hashes in `staff_refresh_tokens`. The middleware lets `auth/*` through without a Bearer.

## Resources

| Method | Path | Notes |
|--------|------|-------|
| GET | `/lookups` | Staff, freelancers, services (`nameEn`, `nameTh` from `config/service-catalog.ts`) |
| GET | `/calendar?from&to[&mine=1&staffId&serviceId&status&q]` | `loadCompanyCalendar`, max 92 days |
| POST | `/appointments` | Same as the admin's new job: Case + numbered invoice + assignment + calendar event + notices. `email` required. `idempotencyKey` required. 409 `customer_choice_required` with `candidates` when the phone matches an existing customer. |
| GET / PATCH | `/appointments/:caseId` | PATCH uses `updateConfirmedJob`; omitted fields stay as they are. |
| POST | `/appointments/:caseId/reschedule` | 409 `schedule_warnings` (double-booking / travel) unless `acknowledge: true` |
| POST | `/appointments/:caseId/status` | `scheduled`/`in_progress`/`completed`/`cancelled` or a raw `CaseStatus`; transition-checked (409 if not allowed) |
| GET / POST | `/customers` | Search `?q=` (name, email, phone); quick-add (email required, 409 `email_taken`) |
| GET | `/customers/:id` | Customer + appointments + invoices |
| GET / POST | `/invoices` | `?status=all|draft|sent|paid|overdue&q=`; create a numbered draft |
| GET / PATCH | `/invoices/:id` | Edit while unpaid; `status: draft|sent|paid` (`paid` records a real payment) |
| POST | `/invoices/:id/send` | → `unpaid` + `sentAt` |
| POST | `/invoices/:id/mark-paid` | `{method?: bank|qr|wise|cash}` → Payment + receipt via `settleManualInvoicePayment` |
| GET | `/invoices/:id/pdf` | The admin's PDF (`application/pdf`) |
| … | `notes`, `checklist`, `media`, `slip`, `expenses`, `uploads`, `settings/payments` | From the first version; unchanged |

## Money

- The database stores integer **satang**; the API sends **THB with up to 2 decimals** (`1234.5` = ฿1,234.50). Inputs with more than 2 decimals are rejected.
- Invoice totals are computed on the server only: `subtotal = Σ qty × unit`, `VAT = 7% × (subtotal − discount)` rounded to the satang, `amount = subtotal − discount + VAT`. `discount_amount` and `vat_amount` are stored next to `amount` (migration `20261211120000_staff_app_invoice_vat_refresh_tokens`).
- Invoice numbers come from `src/lib/invoices/numbering.ts` (`INV-YYYY-NNNNN`, shared with admin job intake), allocated inside the create transaction and retried on a unique-index clash.
- "Overdue" is not stored: it is an `unpaid` invoice whose due date (end of that Bangkok day) has passed.

## Dates

Datetimes are UTC ISO. Schedule inputs take either `scheduledAt` (UTC) or `scheduledDate` + `scheduledTime` in Asia/Bangkok.

## Mobile env

```env
EXPO_PUBLIC_API_BASE_URL=https://siam-ez.com/api/staff/v1
```
