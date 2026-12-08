DROP TABLE "push_delivery_receipts" CASCADE;--> statement-breakpoint
DROP TABLE "push_subscriptions" CASCADE;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "push_show_content";--> statement-breakpoint
DELETE FROM "outbox_events" WHERE "type" = 'chat_message_push';
