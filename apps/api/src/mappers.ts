import type {
  calendarFeeds,
  courses,
  notifications,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
} from "@uef-planner/db";
import type {
  Course,
  Scenario,
  Semester,
  TeachingGroup,
  TeachingSession,
  AcademicPeriodId,
} from "@uef-planner/domain";
import { decryptFeedUrl, maskFeedUrl } from "@uef-planner/uef-connectors";

export function mapSemesterRow(row: typeof semesters.$inferSelect): Semester {
  return {
    id: row.id,
    name: row.name,
    academicYear: row.academicYear,
    term: row.term,
    institutionId: row.institutionId,
    targetEcts: Number(row.targetEcts),
    periods: row.periodsJson ?? [],
    isActive: row.isActive,
    isDemo: row.isDemo,
  };
}

export function mapCourseRow(row: typeof courses.$inferSelect): Course {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    ects: Number(row.ects),
    role: row.role,
    institutionId: row.institutionId,
    programmeName: row.programmeName,
    periodTags: (row.periodTags ?? []) as AcademicPeriodId[],
    campus: row.campus,
    colourToken: row.colourToken,
    description: row.description,
    assessmentInfo: row.assessmentInfo,
    coordinatorName: row.coordinatorName,
    coordinatorEmail: row.coordinatorEmail,
    attendancePolicy: row.attendancePolicy,
    attendancePolicySource: row.attendancePolicySource,
    recordingsAvailable: row.recordingsAvailable,
    recordingsSource: row.recordingsSource,
    remoteAvailable: row.remoteAvailable,
    remoteSource: row.remoteSource,
    sourceType: row.sourceType,
    sourceRef: row.sourceRef,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    isDemo: row.isDemo,
  };
}

export function mapGroupRow(row: typeof teachingGroups.$inferSelect): TeachingGroup {
  return {
    id: row.id,
    courseId: row.courseId,
    name: row.name,
    groupCode: row.groupCode,
    activityType: row.activityType,
    isRequiredComponent: row.isRequiredComponent,
    componentSlot: row.componentSlot,
    sourceType: row.sourceType,
    sourceRef: row.sourceRef,
  };
}

export function mapSessionRow(row: typeof teachingSessions.$inferSelect): TeachingSession {
  return {
    id: row.id,
    teachingGroupId: row.teachingGroupId,
    courseId: row.courseId,
    title: row.title,
    activityType: row.activityType,
    startAt: row.startAt.toISOString(),
    endAt: row.endAt.toISOString(),
    campus: row.campus,
    building: row.building,
    room: row.room,
    isOnline: row.isOnline,
    isCancelled: row.isCancelled,
    externalUid: row.externalUid,
    contentHash: row.contentHash,
    sourceType: row.sourceType,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
  };
}

export function mapScenarioRow(
  row: typeof scenarios.$inferSelect,
  selections: Array<typeof scenarioSelections.$inferSelect>,
): Scenario {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isActive: row.isActive,
    isBaseline: row.isBaseline,
    selections: selections.map((s) => ({
      courseId: s.courseId,
      teachingGroupId: s.teachingGroupId,
      isIncluded: s.isIncluded,
    })),
  };
}

export interface MaskedCalendarFeedDto {
  id: string;
  semesterId: string;
  institutionId: string | null;
  provider: (typeof calendarFeeds.$inferSelect)["provider"];
  label: string;
  maskedUrl: string;
  pollIntervalMinutes: number;
  status: (typeof calendarFeeds.$inferSelect)["status"];
  lastSyncedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export function mapFeedRowMasked(
  row: typeof calendarFeeds.$inferSelect,
  encryptionKeyHex: string,
): MaskedCalendarFeedDto {
  let maskedUrl = "https://••••";
  try {
    const plain = decryptFeedUrl(row.urlEncrypted, encryptionKeyHex);
    maskedUrl = maskFeedUrl(plain);
  } catch {
    maskedUrl = "https://••••";
  }

  return {
    id: row.id,
    semesterId: row.semesterId,
    institutionId: row.institutionId,
    provider: row.provider,
    label: row.label,
    maskedUrl,
    pollIntervalMinutes: row.pollIntervalMinutes,
    status: row.status,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    lastError: row.lastError,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapNotificationRow(row: typeof notifications.$inferSelect) {
  return {
    id: row.id,
    semesterId: row.semesterId,
    type: row.type,
    severity: row.severity,
    title: row.title,
    body: row.body,
    metadata: row.metadataJson ?? null,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}
