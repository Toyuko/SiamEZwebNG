-- Trigram indexes for the admin search paths that use case-insensitive contains.
-- Equality and prefix lookups already use the unique btree indexes on case_number,
-- invoice_number, and email. These GIN indexes match the ILIKE queries actually issued
-- by Work Center search and the header autocomplete.
-- CONCURRENTLY cannot run inside a Prisma migration transaction.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Case_guest_name_trgm_idx"
  ON "Case" USING gin ("guest_name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Case_guest_email_trgm_idx"
  ON "Case" USING gin ("guest_email" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Case_guest_phone_trgm_idx"
  ON "Case" USING gin ("guest_phone" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Case_case_number_trgm_idx"
  ON "Case" USING gin ("case_number" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Case_other_service_name_trgm_idx"
  ON "Case" USING gin ("other_service_name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "User_name_trgm_idx"
  ON "User" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_email_trgm_idx"
  ON "User" USING gin ("email" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "User_phone_trgm_idx"
  ON "User" USING gin ("phone" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Service_name_trgm_idx"
  ON "Service" USING gin ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "invoices_invoice_number_trgm_idx"
  ON invoices USING gin ("invoice_number" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "invoices_case_id_created_at_idx"
  ON invoices ("case_id", "created_at" DESC);

CREATE INDEX IF NOT EXISTS "companies_company_name_trgm_idx"
  ON companies USING gin ("company_name" gin_trgm_ops);
