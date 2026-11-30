ALTER TABLE "users" ADD COLUMN "profile_style" jsonb;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "turbo_until" timestamp with time zone;--> statement-breakpoint
-- Grants chain without gaps (each starts where the last one ends), so an account holding Turbo now holds it
-- until the last live grant ends. turboChanged() keeps this current from here on.
UPDATE "users" SET "turbo_until" = live."ends_at"
FROM (
  SELECT "user_id", max("ends_at") AS "ends_at" FROM "turbo_grants"
  WHERE "revoked_at" IS NULL AND "ends_at" > now()
  GROUP BY "user_id"
  HAVING min("starts_at") <= now()
) AS live
WHERE live."user_id" = "users"."id";
