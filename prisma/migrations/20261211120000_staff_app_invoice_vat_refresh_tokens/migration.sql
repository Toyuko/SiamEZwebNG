-- SiamEZ Staff mobile app (/api/staff/v1). Additive only: no existing column changes.
-- 1) Invoice discount and Thai VAT, in satang. `amount` stays the grand total, so
--    existing invoices (both default to 0) and all existing screens are unaffected.
-- 2) Rotating refresh tokens for staff mobile sign-in (hash only, never the token).
-- Rollback:
--   DROP TABLE IF EXISTS "staff_refresh_tokens";
--   ALTER TABLE "invoices" DROP COLUMN IF EXISTS "discount_amount", DROP COLUMN IF EXISTS "vat_amount";

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "discount_amount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vat_amount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "staff_refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_refresh_tokens_token_hash_key" ON "staff_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "staff_refresh_tokens_user_id_idx" ON "staff_refresh_tokens"("user_id");

-- AddForeignKey
ALTER TABLE "staff_refresh_tokens" ADD CONSTRAINT "staff_refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
