-- Auto-approve freelancer sign-ups as verified.
-- Existing pending profiles are approved once; staff can still reject later.
-- Rejected profiles are left unchanged.

ALTER TABLE "freelancer_profiles"
  ALTER COLUMN "verification_status" SET DEFAULT 'verified';

UPDATE "freelancer_profiles"
SET "verification_status" = 'verified'
WHERE "verification_status" = 'pending';
