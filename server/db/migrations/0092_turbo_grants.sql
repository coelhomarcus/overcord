CREATE TABLE "turbo_grants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" varchar(16) NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"granted_by" text,
	"reason" text DEFAULT '' NOT NULL,
	"external_ref" varchar(128),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turbo_grants_source_check" CHECK ("turbo_grants"."source" IN ('admin','payment')),
	CONSTRAINT "turbo_grants_period_check" CHECK ("turbo_grants"."ends_at" > "turbo_grants"."starts_at")
);
--> statement-breakpoint
ALTER TABLE "turbo_grants" ADD CONSTRAINT "turbo_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turbo_grants" ADD CONSTRAINT "turbo_grants_granted_by_users_id_fk" FOREIGN KEY ("granted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "turbo_grants_user_ends_idx" ON "turbo_grants" USING btree ("user_id","ends_at");--> statement-breakpoint
CREATE UNIQUE INDEX "turbo_grants_external_ref_key" ON "turbo_grants" USING btree ("external_ref") WHERE "turbo_grants"."external_ref" IS NOT NULL;