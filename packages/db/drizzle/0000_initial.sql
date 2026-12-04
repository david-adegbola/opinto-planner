CREATE TYPE "public"."source_type" AS ENUM('uef_verified', 'ics_import', 'manual', 'ai_suggestion', 'unverified_assumption', 'demo_data');
--> statement-breakpoint
CREATE TYPE "public"."home_campus" AS ENUM('joensuu', 'kuopio', 'online');
--> statement-breakpoint
CREATE TYPE "public"."campus" AS ENUM('joensuu', 'kuopio', 'online', 'hybrid');
--> statement-breakpoint
CREATE TYPE "public"."academic_term" AS ENUM('autumn', 'spring', 'summer');
--> statement-breakpoint
CREATE TYPE "public"."course_role" AS ENUM('major', 'minor', 'elective', 'general');
--> statement-breakpoint
CREATE TYPE "public"."activity_type" AS ENUM('lecture', 'seminar', 'workshop', 'lab', 'field', 'exam', 'deadline', 'other');
--> statement-breakpoint
CREATE TYPE "public"."attendance_policy" AS ENUM('compulsory', 'flexible', 'unknown');
--> statement-breakpoint
CREATE TYPE "public"."availability_flag" AS ENUM('yes', 'no', 'unknown');
--> statement-breakpoint
CREATE TYPE "public"."calendar_feed_provider" AS ENUM('uef_lukkarikone', 'uef_moodle', 'generic_ics');
--> statement-breakpoint
CREATE TYPE "public"."calendar_feed_status" AS ENUM('active', 'paused', 'error');
--> statement-breakpoint
CREATE TYPE "public"."notification_type" AS ENUM('session_rescheduled', 'session_cancelled', 'session_added', 'location_changed', 'new_conflict', 'feed_error');
--> statement-breakpoint
CREATE TYPE "public"."notification_severity" AS ENUM('info', 'warning', 'critical');
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"home_campus" "home_campus" DEFAULT 'joensuu' NOT NULL,
	"major_programme" text,
	"minor_programme" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "semesters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"academic_year" text NOT NULL,
	"term" "academic_term" NOT NULL,
	"target_ects" numeric(4, 1) DEFAULT '30.0' NOT NULL,
	"periods_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "courses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"ects" numeric(4, 1) NOT NULL,
	"role" "course_role" DEFAULT 'major' NOT NULL,
	"programme_name" text,
	"period_tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"campus" "campus" DEFAULT 'joensuu' NOT NULL,
	"colour_token" text,
	"description" text,
	"assessment_info" text,
	"coordinator_name" text,
	"coordinator_email" text,
	"attendance_policy" "attendance_policy" DEFAULT 'unknown' NOT NULL,
	"attendance_policy_source" "source_type" DEFAULT 'unverified_assumption' NOT NULL,
	"recordings_available" "availability_flag" DEFAULT 'unknown' NOT NULL,
	"recordings_source" "source_type" DEFAULT 'unverified_assumption' NOT NULL,
	"remote_available" "availability_flag" DEFAULT 'unknown' NOT NULL,
	"remote_source" "source_type" DEFAULT 'unverified_assumption' NOT NULL,
	"source_type" "source_type" DEFAULT 'manual' NOT NULL,
	"source_ref" text,
	"last_synced_at" timestamp with time zone,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teaching_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"course_id" uuid NOT NULL,
	"name" text NOT NULL,
	"group_code" text,
	"activity_type" "activity_type" NOT NULL,
	"is_required_component" boolean DEFAULT true NOT NULL,
	"component_slot" text NOT NULL,
	"source_type" "source_type" DEFAULT 'manual' NOT NULL,
	"source_ref" text
);
--> statement-breakpoint
CREATE TABLE "calendar_feeds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"provider" "calendar_feed_provider" NOT NULL,
	"label" text NOT NULL,
	"url_encrypted" text NOT NULL,
	"poll_interval_minutes" integer DEFAULT 60 NOT NULL,
	"status" "calendar_feed_status" DEFAULT 'active' NOT NULL,
	"last_synced_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teaching_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"teaching_group_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"title" text NOT NULL,
	"activity_type" "activity_type" NOT NULL,
	"start_at" timestamp with time zone NOT NULL,
	"end_at" timestamp with time zone NOT NULL,
	"campus" "campus" DEFAULT 'joensuu' NOT NULL,
	"building" text,
	"room" text,
	"is_online" boolean DEFAULT false NOT NULL,
	"is_cancelled" boolean DEFAULT false NOT NULL,
	"external_uid" text,
	"feed_id" uuid,
	"content_hash" text,
	"source_type" "source_type" DEFAULT 'manual' NOT NULL,
	"last_synced_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "scenarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semester_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT false NOT NULL,
	"is_baseline" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scenario_selections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"scenario_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"teaching_group_id" uuid NOT NULL,
	"is_included" boolean DEFAULT true NOT NULL,
	CONSTRAINT "scenario_selections_unique_group" UNIQUE("scenario_id","course_id","teaching_group_id")
);
--> statement-breakpoint
CREATE TABLE "feed_sync_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"feed_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text NOT NULL,
	"events_added" integer DEFAULT 0 NOT NULL,
	"events_updated" integer DEFAULT 0 NOT NULL,
	"events_cancelled" integer DEFAULT 0 NOT NULL,
	"conflicts_introduced" integer DEFAULT 0 NOT NULL,
	"summary_json" jsonb
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"semester_id" uuid NOT NULL,
	"type" "notification_type" NOT NULL,
	"severity" "notification_severity" DEFAULT 'info' NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"metadata_json" jsonb,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "courses" ADD CONSTRAINT "courses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "teaching_groups" ADD CONSTRAINT "teaching_groups_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "calendar_feeds" ADD CONSTRAINT "calendar_feeds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "calendar_feeds" ADD CONSTRAINT "calendar_feeds_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ADD CONSTRAINT "teaching_sessions_teaching_group_id_teaching_groups_id_fk" FOREIGN KEY ("teaching_group_id") REFERENCES "public"."teaching_groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ADD CONSTRAINT "teaching_sessions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "teaching_sessions" ADD CONSTRAINT "teaching_sessions_feed_id_calendar_feeds_id_fk" FOREIGN KEY ("feed_id") REFERENCES "public"."calendar_feeds"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "scenarios" ADD CONSTRAINT "scenarios_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "scenarios" ADD CONSTRAINT "scenarios_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "scenario_selections" ADD CONSTRAINT "scenario_selections_scenario_id_scenarios_id_fk" FOREIGN KEY ("scenario_id") REFERENCES "public"."scenarios"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "scenario_selections" ADD CONSTRAINT "scenario_selections_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "scenario_selections" ADD CONSTRAINT "scenario_selections_teaching_group_id_teaching_groups_id_fk" FOREIGN KEY ("teaching_group_id") REFERENCES "public"."teaching_groups"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "feed_sync_runs" ADD CONSTRAINT "feed_sync_runs_feed_id_calendar_feeds_id_fk" FOREIGN KEY ("feed_id") REFERENCES "public"."calendar_feeds"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "auth_sessions_user_id_idx" ON "auth_sessions" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "semesters_user_id_idx" ON "semesters" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "courses_user_semester_idx" ON "courses" USING btree ("user_id","semester_id");
--> statement-breakpoint
CREATE INDEX "courses_code_idx" ON "courses" USING btree ("code");
--> statement-breakpoint
CREATE INDEX "teaching_groups_course_id_idx" ON "teaching_groups" USING btree ("course_id");
--> statement-breakpoint
CREATE INDEX "calendar_feeds_user_id_idx" ON "calendar_feeds" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "teaching_sessions_group_id_idx" ON "teaching_sessions" USING btree ("teaching_group_id");
--> statement-breakpoint
CREATE INDEX "teaching_sessions_course_id_idx" ON "teaching_sessions" USING btree ("course_id");
--> statement-breakpoint
CREATE INDEX "teaching_sessions_start_at_idx" ON "teaching_sessions" USING btree ("start_at");
--> statement-breakpoint
CREATE INDEX "scenarios_user_semester_idx" ON "scenarios" USING btree ("user_id","semester_id");
--> statement-breakpoint
CREATE INDEX "scenario_selections_scenario_id_idx" ON "scenario_selections" USING btree ("scenario_id");
--> statement-breakpoint
CREATE INDEX "feed_sync_runs_feed_id_idx" ON "feed_sync_runs" USING btree ("feed_id");
--> statement-breakpoint
CREATE INDEX "notifications_user_semester_idx" ON "notifications" USING btree ("user_id","semester_id");
