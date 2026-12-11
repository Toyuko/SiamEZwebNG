# Staff mobile API (`/api/staff/v1`)

Bearer JWT staff layer for the **SiamEZ Staff** Expo app. Reuses existing data-access (`createConfirmedJob`, `loadCompanyCalendar`, `setCalendarJobStatus`, `settleManualInvoicePayment`, Vercel Blob uploads, `FinancialTransaction` expenses). Does not change admin Server Actions.

## Auth

| Method | Path | Notes |
|--------|------|--------|
| POST | `/api/staff/v1/auth/login` | Staff/admin only; rejects inactive & non-staff. Returns `{ token, accessToken, user }` |
| GET | `/api/staff/v1/me` | Profile |

Middleware protects `/api/staff/*` except the login route.

## Resources

| Method | Path | Wraps |
|--------|------|--------|
| GET | `/lookups` | Staff + services |
| GET | `/calendar?from&to` | `loadCompanyCalendar` (max 92 days) |
| POST | `/appointments` | `createConfirmedJob` |
| GET | `/appointments/:caseId` | `getConfirmedJob` + notes/media/checklist |
| POST | `/appointments/:caseId/status` | `setCalendarJobStatus` |
| POST | `/appointments/:caseId/notes` | `CaseNote` |
| PATCH | `/appointments/:caseId/checklist` | `Case.formData.staffChecklistProgress` |
| POST | `/appointments/:caseId/media` | Document / Blob |
| GET/POST | `/invoices` | Prisma + shared `INV-YYYY-NNNNN` numbering |
| GET/PATCH | `/invoices/:id` | |
| POST | `/invoices/:id/send` | → `unpaid` + `sentAt` |
| POST | `/invoices/:id/mark-paid` | `settleManualInvoicePayment` |
| POST | `/invoices/:id/slip` | attach slip + mark paid |
| GET/POST | `/expenses` | `FinancialTransaction` CASE/OPERATING_EXPENSE |
| GET | `/settings/payments` | `getPaymentSettings` |
| POST | `/uploads` | `uploadAndCreateDocument` (Vercel Blob) |

## Money & dates

- API money fields for mobile are **THB**; server stores **satang**.
- Datetimes are UTC ISO; schedule create uses Asia/Bangkok date/time parts.

## Mobile env

```env
EXPO_PUBLIC_API_BASE_URL=https://siam-ez.com/api/staff/v1
EXPO_PUBLIC_USE_MOCK_API=false
```
