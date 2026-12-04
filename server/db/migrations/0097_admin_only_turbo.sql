ALTER TABLE "turbo_grants" DROP CONSTRAINT "turbo_grants_source_check";--> statement-breakpoint
DROP INDEX "turbo_grants_external_ref_key";--> statement-breakpoint
ALTER TABLE "turbo_grants" DROP COLUMN "source";--> statement-breakpoint
ALTER TABLE "turbo_grants" DROP COLUMN "external_ref";