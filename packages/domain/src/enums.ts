import { z } from "zod";

export const FINLAND_TIMEZONE = "Europe/Helsinki" as const;

export const SourceTypeSchema = z.enum([
  "uef_verified",
  "ics_import",
  "manual",
  "ai_suggestion",
  "unverified_assumption",
  "demo_data",
]);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const DEMO_SOURCE_TYPE: SourceType = "demo_data";

export function isVerifiedSource(sourceType: SourceType): boolean {
  return sourceType === "uef_verified" || sourceType === "ics_import" || sourceType === "manual";
}

export function isDemoSource(sourceType: SourceType): boolean {
  return sourceType === "demo_data";
}

export const ProvenanceSchema = z.object({
  sourceType: SourceTypeSchema,
  sourceRef: z.string().nullable().optional(),
  lastSyncedAt: z.string().datetime().nullable().optional(),
});
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const ConflictSeveritySchema = z.enum(["CRITICAL", "HIGH", "MODERATE", "LOW"]);
export type ConflictSeverity = z.infer<typeof ConflictSeveritySchema>;

export const SEVERITY_RANK: Record<ConflictSeverity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MODERATE: 2,
  LOW: 1,
};

export const KNOWN_CAMPUSES = ["joensuu", "kuopio", "online", "hybrid", "other"] as const;

export const CampusSchema = z.string().trim().min(1).max(64);
export type Campus = z.infer<typeof CampusSchema>;

export const SessionCampusSchema = CampusSchema;
export type SessionCampus = Campus;

export const HomeCampusSchema = z.string().trim().min(1).max(64);
export type HomeCampus = z.infer<typeof HomeCampusSchema>;

export const AcademicTermSchema = z.enum(["autumn", "spring", "summer"]);
export type AcademicTerm = z.infer<typeof AcademicTermSchema>;

export const CourseRoleSchema = z.enum(["major", "minor", "elective", "general"]);
export type CourseRole = z.infer<typeof CourseRoleSchema>;

export const ActivityTypeSchema = z.enum([
  "lecture",
  "seminar",
  "workshop",
  "lab",
  "field",
  "exam",
  "deadline",
  "other",
]);
export type ActivityType = z.infer<typeof ActivityTypeSchema>;

export const AttendancePolicySchema = z.enum(["compulsory", "flexible", "unknown"]);
export type AttendancePolicy = z.infer<typeof AttendancePolicySchema>;

export const AvailabilityFlagSchema = z.enum(["yes", "no", "unknown"]);
export type AvailabilityFlag = z.infer<typeof AvailabilityFlagSchema>;

export const AcademicPeriodIdSchema = z.enum(["P1", "P2", "P3", "P4", "FULL_SEMESTER", "SUMMER"]);
export type AcademicPeriodId = z.infer<typeof AcademicPeriodIdSchema>;

export const CalendarFeedProviderSchema = z.enum([
  "uef_lukkarikone",
  "uef_moodle",
  "peppi_lukkarikone",
  "sisu_calendar",
  "timeedit",
  "moodle",
  "generic_ics",
]);
export type CalendarFeedProvider = z.infer<typeof CalendarFeedProviderSchema>;

export const CalendarFeedStatusSchema = z.enum(["active", "paused", "error"]);
export type CalendarFeedStatus = z.infer<typeof CalendarFeedStatusSchema>;

export const NotificationTypeSchema = z.enum([
  "session_rescheduled",
  "session_cancelled",
  "session_added",
  "location_changed",
  "new_conflict",
  "feed_error",
]);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const NotificationSeveritySchema = z.enum(["info", "warning", "critical"]);
export type NotificationSeverity = z.infer<typeof NotificationSeveritySchema>;
