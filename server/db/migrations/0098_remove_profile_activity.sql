DROP TABLE "activity_game_icons";--> statement-breakpoint
DROP TABLE "activity_games";--> statement-breakpoint
DROP TABLE "activity_history";--> statement-breakpoint
DROP TABLE "activity_sessions";--> statement-breakpoint
DROP TABLE "connection_sync_limits";--> statement-breakpoint
DROP TABLE "external_api_usage";--> statement-breakpoint
DROP TABLE "profile_wall_widgets";--> statement-breakpoint
DROP TABLE "profile_connections";--> statement-breakpoint
DROP TABLE "profile_games";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "profile_links";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "activity_sharing";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "hidden_activities";
