CREATE TABLE "external_api_usage" (
	"hour" timestamp with time zone NOT NULL,
	"service" varchar(16) NOT NULL,
	"purpose" varchar(8) NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL,
	"rate_limited" integer DEFAULT 0 NOT NULL,
	"bytes" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "external_api_usage_hour_service_purpose_pk" PRIMARY KEY("hour","service","purpose")
);
