# Database Design — UEF Intelligent Course Planner

## 1. Engine & Conventions
- **Database:** PostgreSQL 16 (containerised, persistent Docker volume).
- **ORM & Migrations:** Drizzle ORM (`packages/db/src/schema/`), versioned SQL migrations in `packages/db/drizzle/`.
- **Primary Keys:** UUIDv7 / `uuid` default random.
- **Timestamps:** All stored as `timestamptz` (UTC) and projected to `Europe/Helsinki` at the domain/UI layer.
- **Provenance Columns:** Courses, teaching groups, sessions, and policy flags include `source_type` (`uef_verified`, `ics_import`, `manual`, `ai_suggestion`, `unverified_assumption`, `demo_data`), `source_ref`, and `last_synced_at`.

## 2. Entity Relationship Overview

```mermaid
erDiagram
    users ||--o{ sessions_auth : has
    users ||--o{ semesters : owns
    users ||--o{ calendar_feeds : subscribes
    users ||--o{ notifications : receives
    semesters ||--o{ courses : contains
    semesters ||--o{ scenarios : has
    courses ||--o{ teaching_groups : offers
    teaching_groups ||--o{ teaching_sessions : schedules
    scenarios ||--o{ scenario_selections : picks
    courses ||--o{ scenario_selections : referenced_by
    teaching_groups ||--o{ scenario_selections : selected_in
    calendar_feeds ||--o{ feed_sync_runs : logs
```

## 3. Core Tables

### `users` & `auth_sessions`
- `users`: `id`, `email` (unique, citext/lowercase), `password_hash` (Argon2id), `display_name`, `home_campus` (`joensuu` | `kuopio` | `online`), `major_programme`, `minor_programme`, `created_at`, `updated_at`.
- `auth_sessions`: `id`, `user_id` (FK), `token_hash` (SHA-256), `expires_at`, `created_at`.

### `semesters`
- `id`, `user_id` (FK), `name` (e.g., `Autumn 2026`), `academic_year` (`2026-2027`), `term` (`autumn` | `spring` | `summer`), `target_ects` (default `30`), `periods_json` (configurable UEF period start/end dates), `is_active`, `is_demo`, `created_at`.

### `courses`
- `id`, `semester_id` (FK), `user_id` (FK), `code` (e.g., `3513142`), `title`, `ects` (numeric), `role` (`major` | `minor` | `elective` | `general`), `programme_name`, `period_tags` (text[]), `campus` (`joensuu` | `kuopio` | `online` | `hybrid`), `colour_token`, `description`, `assessment_info`, `coordinator_name`, `coordinator_email`, `attendance_policy` (`compulsory` | `flexible` | `unknown`), `attendance_policy_source` (provenance enum), `recordings_available` (`yes` | `no` | `unknown`), `recordings_source` (provenance enum), `remote_available` (`yes` | `no` | `unknown`), `remote_source` (provenance enum), `source_type`, `source_ref`, `last_synced_at`, `is_demo`.

### `teaching_groups`
- `id`, `course_id` (FK), `name` (e.g., `Lectures`, `GIS Lab Group A`, `Exercise Group 2`), `group_code`, `activity_type` (`lecture` | `seminar` | `workshop` | `lab` | `field` | `exam` | `deadline` | `other`), `is_required_component` (boolean — e.g., student must pick 1 of the lab groups), `component_slot` (e.g., `lecture`, `lab`, `exercise`, `exam` — groups sharing a `component_slot` are mutually exclusive alternatives!), `source_type`, `source_ref`.

### `teaching_sessions`
- `id`, `teaching_group_id` (FK), `course_id` (FK), `title`, `activity_type`, `start_at` (`timestamptz`), `end_at` (`timestamptz`), `campus`, `building`, `room`, `is_online`, `is_cancelled`, `external_uid` (for ICS deduplication), `feed_id` (FK nullable), `content_hash` (for change detection), `source_type`, `last_synced_at`.

### `scenarios` & `scenario_selections`
- `scenarios`: `id`, `semester_id` (FK), `user_id` (FK), `name`, `description`, `is_active`, `is_baseline`, `created_at`, `updated_at`.
- `scenario_selections`: `id`, `scenario_id` (FK), `course_id` (FK), `teaching_group_id` (FK), `is_included` (boolean). Unique constraint on `(scenario_id, course_id, teaching_group_id)`.

### `calendar_feeds` & `feed_sync_runs`
- `calendar_feeds`: `id`, `user_id` (FK), `semester_id` (FK), `provider` (`uef_lukkarikone` | `uef_moodle` | `generic_ics`), `label`, `url_encrypted` (AES-256-GCM), `poll_interval_minutes` (default `60`), `status` (`active` | `paused` | `error`), `last_synced_at`, `last_error`.
- `feed_sync_runs`: `id`, `feed_id` (FK), `started_at`, `finished_at`, `status`, `events_added`, `events_updated`, `events_cancelled`, `conflicts_introduced`, `summary_json`.

### `notifications`
- `id`, `user_id` (FK), `semester_id` (FK), `type` (`session_rescheduled` | `session_cancelled` | `session_added` | `location_changed` | `new_conflict` | `feed_error`), `severity` (`info` | `warning` | `critical`), `title`, `body`, `metadata_json`, `is_read`, `created_at`.
