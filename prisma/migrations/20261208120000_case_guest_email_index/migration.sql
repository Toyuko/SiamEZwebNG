-- Audit 2026-12 (PERF-03 / SEC-04): guest-booking claim looks up cases by
-- (guest_email, is_guest) on every registration and claim link.
-- Additive and idempotent. Rollback: DROP INDEX IF EXISTS "Case_guest_email_is_guest_idx";
CREATE INDEX IF NOT EXISTS "Case_guest_email_is_guest_idx" ON "Case"("guest_email", "is_guest");
