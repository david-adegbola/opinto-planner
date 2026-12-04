CREATE INDEX IF NOT EXISTS "teaching_sessions_feed_id_idx" ON "teaching_sessions" USING btree ("feed_id") WHERE "feed_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "calendar_feeds_user_semester_idx" ON "calendar_feeds" USING btree ("user_id", "semester_id");
CREATE INDEX IF NOT EXISTS "teaching_groups_source_ref_idx" ON "teaching_groups" USING btree ("source_ref") WHERE "source_ref" IS NOT NULL;
