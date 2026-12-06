DROP TABLE "user_badges";--> statement-breakpoint
DELETE FROM "admin_audit_logs" WHERE "action" IN ('user.grant_badge', 'user.revoke_badge');
