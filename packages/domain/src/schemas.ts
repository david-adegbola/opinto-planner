import { z } from "zod";
import {
  AcademicTermSchema,
  ActivityTypeSchema,
  AttendancePolicySchema,
  AvailabilityFlagSchema,
  CalendarFeedProviderSchema,
  CalendarFeedStatusSchema,
  CampusSchema,
  ConflictSeveritySchema,
  CourseRoleSchema,
  HomeCampusSchema,
  SourceTypeSchema,
  AcademicPeriodIdSchema,
} from "./enums.js";

export const UserProfileSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  displayName: z.string().min(1),
  homeInstitutionId: z.string().optional(),
  homeCampus: HomeCampusSchema.default("joensuu"),
  majorProgramme: z.string().nullable().optional(),
  minorProgramme: z.string().nullable().optional(),
});
export type UserProfile = z.infer<typeof UserProfileSchema>;

export const PeriodDefinitionSchema = z.object({
  id: AcademicPeriodIdSchema,
  label: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD"),
});
export type PeriodDefinition = z.infer<typeof PeriodDefinitionSchema>;

export const SemesterSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  academicYear: z.string().min(4),
  term: AcademicTermSchema,
  institutionId: z.string().nullable().optional(),
  targetEcts: z.number().positive().default(30),
  periods: z.array(PeriodDefinitionSchema).default([]),
  isActive: z.boolean().default(true),
  isDemo: z.boolean().default(false),
});
export type Semester = z.infer<typeof SemesterSchema>;

export const CourseSchema = z.object({
  id: z.string().min(1),
  code: z.string().min(1),
  title: z.string().min(1),
  ects: z.number().nonnegative(),
  role: CourseRoleSchema,
  institutionId: z.string().nullable().optional(),
  programmeName: z.string().nullable().optional(),
  periodTags: z.array(AcademicPeriodIdSchema).default([]),
  campus: CampusSchema,
  colourToken: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  assessmentInfo: z.string().nullable().optional(),
  coordinatorName: z.string().nullable().optional(),
  coordinatorEmail: z.string().email().nullable().optional(),
  attendancePolicy: AttendancePolicySchema.default("unknown"),
  attendancePolicySource: SourceTypeSchema.default("unverified_assumption"),
  recordingsAvailable: AvailabilityFlagSchema.default("unknown"),
  recordingsSource: SourceTypeSchema.default("unverified_assumption"),
  remoteAvailable: AvailabilityFlagSchema.default("unknown"),
  remoteSource: SourceTypeSchema.default("unverified_assumption"),
  sourceType: SourceTypeSchema,
  sourceRef: z.string().nullable().optional(),
  lastSyncedAt: z.string().datetime().nullable().optional(),
  isDemo: z.boolean().default(false),
});
export type Course = z.infer<typeof CourseSchema>;

export const TeachingGroupSchema = z.object({
  id: z.string().min(1),
  courseId: z.string().min(1),
  name: z.string().min(1),
  groupCode: z.string().nullable().optional(),
  activityType: ActivityTypeSchema,
  isRequiredComponent: z.boolean().default(true),
  /**
   * Groups sharing the same componentSlot within a course are mutually exclusive
   * alternatives (e.g., "exercise", "lab", "seminar").
   */
  componentSlot: z.string().min(1),
  sourceType: SourceTypeSchema,
  sourceRef: z.string().nullable().optional(),
});
export type TeachingGroup = z.infer<typeof TeachingGroupSchema>;

export const TeachingSessionSchema = z
  .object({
    id: z.string().min(1),
    teachingGroupId: z.string().min(1),
    courseId: z.string().min(1),
    title: z.string().min(1),
    activityType: ActivityTypeSchema,
    /** ISO-8601 UTC timestamp string */
    startAt: z.string().datetime(),
    /** ISO-8601 UTC timestamp string */
    endAt: z.string().datetime(),
    campus: CampusSchema,
    building: z.string().nullable().optional(),
    room: z.string().nullable().optional(),
    isOnline: z.boolean().default(false),
    isCancelled: z.boolean().default(false),
    externalUid: z.string().nullable().optional(),
    contentHash: z.string().nullable().optional(),
    sourceType: SourceTypeSchema,
    lastSyncedAt: z.string().datetime().nullable().optional(),
  })
  .refine((s) => Date.parse(s.endAt) > Date.parse(s.startAt), {
    message: "Session endAt must be strictly after startAt",
    path: ["endAt"],
  });
export type TeachingSession = z.infer<typeof TeachingSessionSchema>;

export const ScenarioSelectionSchema = z.object({
  courseId: z.string().min(1),
  teachingGroupId: z.string().min(1),
  isIncluded: z.boolean().default(true),
});
export type ScenarioSelection = z.infer<typeof ScenarioSelectionSchema>;

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable().optional(),
  isActive: z.boolean().default(false),
  isBaseline: z.boolean().default(false),
  selections: z.array(ScenarioSelectionSchema),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const ConflictTypeSchema = z.enum([
  "complete_overlap",
  "partial_overlap",
  "multi_way_collision",
  "exam_conflict",
  "cross_campus_travel",
  "tight_building_transition",
]);
export type ConflictType = z.infer<typeof ConflictTypeSchema>;

export const ConflictReasonCodeSchema = z.enum([
  "EXAM_OVERLAP",
  "CROSS_CAMPUS_IMPOSSIBLE_TRAVEL",
  "BOTH_VERIFIED_COMPULSORY_NO_ALT",
  "RECURRING_COMPLETE_OVERLAP",
  "RECURRING_LAB_OR_SEMINAR_CLASH",
  "PARTIAL_OVERLAP",
  "SINGLE_INSTANCE_OVERLAP",
  "ALTERNATIVE_GROUP_EXISTS",
  "MINOR_EDGE_OVERLAP",
  "TIGHT_SAME_CAMPUS_TRANSITION",
  "VERIFIED_FLEXIBLE_OR_RECORDED",
  "MULTI_WAY_COLLISION",
]);
export type ConflictReasonCode = z.infer<typeof ConflictReasonCodeSchema>;

export const EvidenceItemSchema = z.object({
  fact: z.string(),
  verified: z.boolean(),
  sourceType: SourceTypeSchema,
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const CompromiseActionTypeSchema = z.enum([
  "switch_teaching_group",
  "use_verified_recording",
  "use_verified_remote",
  "split_attendance",
  "prioritise_course",
  "contact_coordinator",
]);
export type CompromiseActionType = z.infer<typeof CompromiseActionTypeSchema>;

export const CompromiseOptionSchema = z.object({
  id: z.string(),
  actionType: CompromiseActionTypeSchema,
  title: z.string(),
  targetCourseId: z.string(),
  fromTeachingGroupId: z.string().optional(),
  toTeachingGroupId: z.string().optional(),
  resultingConflictsCount: z.number().int().nonnegative(),
  missedSessionsCount: z.number().int().nonnegative(),
  score: z.number(),
  reasoning: z.string(),
  benefits: z.array(z.string()),
  disadvantages: z.array(z.string()),
  academicConsequences: z.string(),
  evidenceBasis: z.array(EvidenceItemSchema),
});
export type CompromiseOption = z.infer<typeof CompromiseOptionSchema>;

export const ConflictInstanceSchema = z.object({
  id: z.string(),
  type: ConflictTypeSchema,
  severity: ConflictSeveritySchema,
  reasonCodes: z.array(ConflictReasonCodeSchema),
  sessionAId: z.string(),
  sessionBId: z.string(),
  courseAId: z.string(),
  courseBId: z.string(),
  teachingGroupAId: z.string(),
  teachingGroupBId: z.string(),
  /** Overlap window in UTC ISO strings (null for travel-time conflicts) */
  overlapStartAt: z.string().datetime().nullable(),
  overlapEndAt: z.string().datetime().nullable(),
  overlapMinutes: z.number().nonnegative(),
  /** Gap in minutes between consecutive sessions for travel conflicts */
  gapMinutes: z.number().nullable(),
  requiredTravelMinutes: z.number().nullable(),
  /** Local Europe/Helsinki date (YYYY-MM-DD) */
  helsinkiDate: z.string(),
  /** ISO week key in Europe/Helsinki (e.g., 2026-W37) */
  helsinkiIsoWeek: z.string(),
});
export type ConflictInstance = z.infer<typeof ConflictInstanceSchema>;

export const ConflictGroupSchema = z.object({
  id: z.string(),
  type: ConflictTypeSchema,
  severity: ConflictSeveritySchema,
  reasonCodes: z.array(ConflictReasonCodeSchema),
  courseAId: z.string(),
  courseBId: z.string(),
  teachingGroupAId: z.string(),
  teachingGroupBId: z.string(),
  occurrencesCount: z.number().int().positive(),
  affectedWeeksCount: z.number().int().positive(),
  totalOverlapMinutes: z.number().nonnegative(),
  hasAlternativeGroup: z.boolean(),
  instances: z.array(ConflictInstanceSchema),
  evidenceBasis: z.array(EvidenceItemSchema),
  compromises: z.array(CompromiseOptionSchema),
});
export type ConflictGroup = z.infer<typeof ConflictGroupSchema>;

export const MultiWayCollisionSchema = z.object({
  id: z.string(),
  sessionIds: z.array(z.string()).min(3),
  courseIds: z.array(z.string()),
  overlapStartAt: z.string().datetime(),
  overlapEndAt: z.string().datetime(),
  overlapMinutes: z.number().positive(),
  helsinkiDate: z.string(),
});
export type MultiWayCollision = z.infer<typeof MultiWayCollisionSchema>;

export const CalendarFeedSchema = z.object({
  id: z.string().min(1),
  semesterId: z.string().min(1),
  institutionId: z.string().nullable().optional(),
  provider: CalendarFeedProviderSchema,
  label: z.string().min(1),
  maskedUrl: z.string().min(1),
  pollIntervalMinutes: z.number().int().positive().default(60),
  status: CalendarFeedStatusSchema.default("active"),
  lastSyncedAt: z.string().datetime().nullable().optional(),
  lastError: z.string().nullable().optional(),
  createdAt: z.string().datetime(),
});
export type CalendarFeed = z.infer<typeof CalendarFeedSchema>;

export const DataQualityWarningSchema = z.object({
  code: z.enum([
    "COURSE_NO_SESSIONS",
    "UNKNOWN_ATTENDANCE_POLICY",
    "UNKNOWN_RECORDINGS_POLICY",
    "UNKNOWN_REMOTE_POLICY",
  ]),
  courseId: z.string(),
  message: z.string(),
});
export type DataQualityWarning = z.infer<typeof DataQualityWarningSchema>;
