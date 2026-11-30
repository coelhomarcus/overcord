CREATE TABLE "pending_registrations" (
	"id" text PRIMARY KEY NOT NULL,
	"email" varchar(320) NOT NULL,
	"username" varchar(20) NOT NULL,
	"display_name" varchar(32) DEFAULT '' NOT NULL,
	"password_hash" text NOT NULL,
	"link_hashes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"code_hash" text NOT NULL,
	"code_attempts" integer DEFAULT 0 NOT NULL,
	"ticket_hashes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"reserved_until" timestamp with time zone NOT NULL,
	"confirmed_at" timestamp with time zone,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "pending_registrations" ADD CONSTRAINT "pending_registrations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pending_registrations_link_hashes_idx" ON "pending_registrations" USING gin ("link_hashes");--> statement-breakpoint
CREATE INDEX "pending_registrations_ticket_hashes_idx" ON "pending_registrations" USING gin ("ticket_hashes");--> statement-breakpoint
CREATE INDEX "pending_registrations_email_idx" ON "pending_registrations" USING btree ("email");--> statement-breakpoint
CREATE INDEX "pending_registrations_username_lower_idx" ON "pending_registrations" USING btree (lower("username"));--> statement-breakpoint
CREATE INDEX "pending_registrations_reserved_until_idx" ON "pending_registrations" USING btree ("reserved_until");