DROP TABLE "feedback";--> statement-breakpoint
DELETE FROM "admin_audit_logs" WHERE "target_type" = 'feedback' OR "action" = 'feedback.review';
