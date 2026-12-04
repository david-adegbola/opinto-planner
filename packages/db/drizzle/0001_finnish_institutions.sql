ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "home_institution_id" text DEFAULT 'uef' NOT NULL;
--> statement-breakpoint
ALTER TABLE "semesters" ADD COLUMN IF NOT EXISTS "institution_id" text DEFAULT 'uef' NOT NULL;
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN IF NOT EXISTS "institution_id" text;
--> statement-breakpoint
ALTER TABLE "calendar_feeds" ADD COLUMN IF NOT EXISTS "institution_id" text;
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "home_campus" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "home_campus" TYPE text USING "home_campus"::text;
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "home_campus" SET DEFAULT 'joensuu';
--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "campus" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "campus" TYPE text USING "campus"::text;
--> statement-breakpoint
ALTER TABLE "courses" ALTER COLUMN "campus" SET DEFAULT 'joensuu';
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ALTER COLUMN "campus" DROP DEFAULT;
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ALTER COLUMN "campus" TYPE text USING "campus"::text;
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ALTER COLUMN "campus" SET DEFAULT 'joensuu';
--> statement-breakpoint
ALTER TABLE "calendar_feeds" ALTER COLUMN "provider" TYPE text USING "provider"::text;
