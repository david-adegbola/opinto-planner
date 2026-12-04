import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  CalendarFeedProvider,
  Campus,
  HomeCampus,
  PeriodDefinition,
} from "@uef-planner/domain";

// PostgreSQL enums matching docs/DATABASE.md & @uef-planner/domain
export const sourceTypeEnum = pgEnum("source_type", [
  "uef_verified",
  "ics_import",
  "manual",
  "ai_suggestion",
  "unverified_assumption",
  "demo_data",
]);

export const homeCampusEnum = pgEnum("home_campus", ["joensuu", "kuopio", "online"]);

export const campusEnum = pgEnum("campus", ["joensuu", "kuopio", "online", "hybrid"]);

export const academicTermEnum = pgEnum("academic_term", ["autumn", "spring", "summer"]);

export const courseRoleEnum = pgEnum("course_role", ["major", "minor", "elective", "general"]);

export const activityTypeEnum = pgEnum("activity_type", [
  "lecture",
  "seminar",
  "workshop",
  "lab",
  "field",
  "exam",
  "deadline",
  "other",
]);

export const attendancePolicyEnum = pgEnum("attendance_policy", [
  "compulsory",
  "flexible",
  "unknown",
]);

export const availabilityFlagEnum = pgEnum("availability_flag", ["yes", "no", "unknown"]);

export const calendarFeedProviderEnum = pgEnum("calendar_feed_provider", [
  "uef_lukkarikone",
  "uef_moodle",
  "peppi_lukkarikone",
  "sisu_calendar",
  "timeedit",
  "moodle",
  "generic_ics",
]);

export const calendarFeedStatusEnum = pgEnum("calendar_feed_status", ["active", "paused", "error"]);

export const notificationTypeEnum = pgEnum("notification_type", [
  "session_rescheduled",
  "session_cancelled",
  "session_added",
  "location_changed",
  "new_conflict",
  "feed_error",
]);

export const notificationSeverityEnum = pgEnum("notification_severity", [
  "info",
  "warning",
  "critical",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  role: text("role").$type<"student" | "admin">().notNull().default("student"),
  accountStatus: text("account_status").$type<"active" | "suspended">().notNull().default("active"),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  homeInstitutionId: text("home_institution_id").notNull().default("uef"),
  homeCampus: text("home_campus").$type<HomeCampus>().notNull().default("joensuu"),
  majorProgramme: text("major_programme"),
  minorProgramme: text("minor_programme"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("auth_sessions_user_id_idx").on(table.userId)],
);

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").$type<"email_verification" | "password_reset">().notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("auth_tokens_user_id_idx").on(table.userId)],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_logs_actor_user_id_idx").on(table.actorUserId),
    index("audit_logs_created_at_idx").on(table.createdAt),
    index("audit_logs_action_idx").on(table.action),
  ],
);

export const platformAnnouncements = pgTable("platform_announcements", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  severity: text("severity").$type<"info" | "warning" | "maintenance">().notNull().default("info"),
  isActive: boolean("is_active").notNull().default(true),
  createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    consentVersion: text("consent_version").notNull(),
    necessary: boolean("necessary").notNull().default(true),
    preferences: boolean("preferences").notNull().default(false),
    analytics: boolean("analytics").notNull().default(false),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("consent_records_user_id_idx").on(table.userId)],
);

export const semesters = pgTable(
  "semesters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    academicYear: text("academic_year").notNull(),
    term: academicTermEnum("term").notNull(),
    institutionId: text("institution_id").notNull().default("uef"),
    targetEcts: numeric("target_ects", { precision: 4, scale: 1 }).notNull().default("30.0"),
    periodsJson: jsonb("periods_json").$type<PeriodDefinition[]>().notNull().default([]),
    isActive: boolean("is_active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("semesters_user_id_idx").on(table.userId)],
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    ects: numeric("ects", { precision: 4, scale: 1 }).notNull(),
    role: courseRoleEnum("role").notNull().default("major"),
    institutionId: text("institution_id"),
    programmeName: text("programme_name"),
    periodTags: text("period_tags").array().notNull().default([]),
    campus: text("campus").$type<Campus>().notNull().default("joensuu"),
    colourToken: text("colour_token"),
    description: text("description"),
    assessmentInfo: text("assessment_info"),
    coordinatorName: text("coordinator_name"),
    coordinatorEmail: text("coordinator_email"),
    attendancePolicy: attendancePolicyEnum("attendance_policy").notNull().default("unknown"),
    attendancePolicySource: sourceTypeEnum("attendance_policy_source")
      .notNull()
      .default("unverified_assumption"),
    recordingsAvailable: availabilityFlagEnum("recordings_available").notNull().default("unknown"),
    recordingsSource: sourceTypeEnum("recordings_source")
      .notNull()
      .default("unverified_assumption"),
    remoteAvailable: availabilityFlagEnum("remote_available").notNull().default("unknown"),
    remoteSource: sourceTypeEnum("remote_source").notNull().default("unverified_assumption"),
    sourceType: sourceTypeEnum("source_type").notNull().default("manual"),
    sourceRef: text("source_ref"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("courses_user_semester_idx").on(table.userId, table.semesterId),
    index("courses_code_idx").on(table.code),
  ],
);

export const teachingGroups = pgTable(
  "teaching_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    groupCode: text("group_code"),
    activityType: activityTypeEnum("activity_type").notNull(),
    isRequiredComponent: boolean("is_required_component").notNull().default(true),
    componentSlot: text("component_slot").notNull(),
    sourceType: sourceTypeEnum("source_type").notNull().default("manual"),
    sourceRef: text("source_ref"),
  },
  (table) => [
    index("teaching_groups_course_id_idx").on(table.courseId),
    index("teaching_groups_source_ref_idx").on(table.sourceRef),
  ],
);

export const calendarFeeds = pgTable(
  "calendar_feeds",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    institutionId: text("institution_id"),
    provider: text("provider").$type<CalendarFeedProvider>().notNull(),
    label: text("label").notNull(),
    urlEncrypted: text("url_encrypted").notNull(),
    selectedCourseCodes: text("selected_course_codes").array(),
    pollIntervalMinutes: integer("poll_interval_minutes").notNull().default(60),
    status: calendarFeedStatusEnum("status").notNull().default("active"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("calendar_feeds_user_id_idx").on(table.userId),
    index("calendar_feeds_user_semester_idx").on(table.userId, table.semesterId),
  ],
);

export const teachingSessions = pgTable(
  "teaching_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    teachingGroupId: uuid("teaching_group_id")
      .notNull()
      .references(() => teachingGroups.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    activityType: activityTypeEnum("activity_type").notNull(),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    endAt: timestamp("end_at", { withTimezone: true }).notNull(),
    campus: text("campus").$type<Campus>().notNull().default("joensuu"),
    building: text("building"),
    room: text("room"),
    isOnline: boolean("is_online").notNull().default(false),
    isCancelled: boolean("is_cancelled").notNull().default(false),
    externalUid: text("external_uid"),
    feedId: uuid("feed_id").references(() => calendarFeeds.id, { onDelete: "set null" }),
    contentHash: text("content_hash"),
    sourceType: sourceTypeEnum("source_type").notNull().default("manual"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  },
  (table) => [
    index("teaching_sessions_group_id_idx").on(table.teachingGroupId),
    index("teaching_sessions_course_id_idx").on(table.courseId),
    index("teaching_sessions_start_at_idx").on(table.startAt),
    index("teaching_sessions_feed_id_idx").on(table.feedId),
  ],
);

export const scenarios = pgTable(
  "scenarios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(false),
    isBaseline: boolean("is_baseline").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("scenarios_user_semester_idx").on(table.userId, table.semesterId)],
);

export const scenarioSelections = pgTable(
  "scenario_selections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    scenarioId: uuid("scenario_id")
      .notNull()
      .references(() => scenarios.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    teachingGroupId: uuid("teaching_group_id")
      .notNull()
      .references(() => teachingGroups.id, { onDelete: "cascade" }),
    isIncluded: boolean("is_included").notNull().default(true),
  },
  (table) => [
    unique("scenario_selections_unique_group").on(
      table.scenarioId,
      table.courseId,
      table.teachingGroupId,
    ),
    index("scenario_selections_scenario_id_idx").on(table.scenarioId),
  ],
);

export const feedSyncRuns = pgTable(
  "feed_sync_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    feedId: uuid("feed_id")
      .notNull()
      .references(() => calendarFeeds.id, { onDelete: "cascade" }),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").notNull(),
    eventsAdded: integer("events_added").notNull().default(0),
    eventsUpdated: integer("events_updated").notNull().default(0),
    eventsCancelled: integer("events_cancelled").notNull().default(0),
    conflictsIntroduced: integer("conflicts_introduced").notNull().default(0),
    summaryJson: jsonb("summary_json").$type<Record<string, unknown>>(),
  },
  (table) => [index("feed_sync_runs_feed_id_idx").on(table.feedId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    semesterId: uuid("semester_id")
      .notNull()
      .references(() => semesters.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").notNull(),
    severity: notificationSeverityEnum("severity").notNull().default("info"),
    title: text("title").notNull(),
    body: text("body").notNull(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>(),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_user_semester_idx").on(table.userId, table.semesterId)],
);
