import type {
  ActivityType,
  AttendancePolicy,
  AvailabilityFlag,
  CalendarFeedProvider,
  CalendarFeedStatus,
  Campus,
  Course,
  CourseRole,
  FinnishInstitution,
  HomeCampus,
  InstitutionSector,
  NotificationSeverity,
  NotificationType,
  PublicReleaseEntry,
  Scenario,
  ScenarioSelection,
  Semester,
  SourceType,
  TeachingGroup,
  TeachingSession,
  AcademicPeriodId,
} from "@uef-planner/domain";
import type { ScenarioComparison, ScheduleEvaluationResult } from "@uef-planner/scheduling-engine";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  homeInstitutionId: string;
  homeCampus: HomeCampus;
  majorProgramme: string | null;
  minorProgramme: string | null;
  role: "student" | "admin";
  accountStatus: "active" | "suspended";
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  isDemo?: boolean;
}

export interface AuthSessionDto {
  id: string;
  createdAt: string;
  expiresAt: string;
  userAgent: string | null;
  isCurrent: boolean;
}

export interface ConsentRecordDto {
  id: string;
  consentVersion: string;
  necessary: boolean;
  preferences: boolean;
  analytics: boolean;
  createdAt: string;
}

export type AnnouncementSeverity = "info" | "warning" | "maintenance";

export interface PlatformAnnouncementDto {
  id: string;
  title: string;
  body: string;
  severity: AnnouncementSeverity;
  isActive: boolean;
  createdByUserId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewDto {
  totalUsers: number;
  verifiedUsers: number;
  suspendedUsers: number;
  activeUsers7d: number;
  activeSessions: number;
  totalSemesters: number;
  totalCourses: number;
  totalSessions: number;
  totalFeeds: number;
  feedSyncStats: {
    total: number;
    success: number;
    error: number;
  };
  registrationsByDay: Array<{ date: string; count: number }>;
  institutionBreakdown: Array<{ institutionId: string; count: number }>;
  systemHealth: {
    db: "ok";
    uptimeSeconds: number;
    nodeVersion: string;
  };
}

export interface AdminUserRowDto extends AuthUser {
  coursesCount: number;
  feedsCount: number;
}

export interface AdminAuditLogDto {
  id: string;
  actorUserId: string | null;
  actorEmail: string | null;
  actorDisplayName: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface AdminFeedSyncRunDto {
  id: string;
  feedId: string;
  feedLabel: string | null;
  feedProvider: string | null;
  startedAt: string;
  finishedAt: string | null;
  status: string;
  eventsAdded: number;
  eventsUpdated: number;
  eventsCancelled: number;
  conflictsIntroduced: number;
}

export interface AdminActivityDto {
  auditLogs: AdminAuditLogDto[];
  feedSyncRuns: AdminFeedSyncRunDto[];
}

export interface CalendarFeedDto {
  id: string;
  semesterId: string;
  institutionId: string | null;
  provider: CalendarFeedProvider;
  label: string;
  maskedUrl: string;
  pollIntervalMinutes: number;
  status: CalendarFeedStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  createdAt: string;
}

export interface NotificationDto {
  id: string;
  semesterId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  body: string;
  metadataJson?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

export interface SemesterOverviewDto {
  semester: Semester;
  courses: Course[];
  teachingGroups: TeachingGroup[];
  sessions: TeachingSession[];
  scenarios: Scenario[];
  activeScenarioId: string;
  evaluation: ScheduleEvaluationResult;
}

export interface CreateCoursePayload {
  code: string;
  title: string;
  ects: number;
  role: CourseRole;
  institutionId?: string | null;
  programmeName?: string | null;
  periodTags: AcademicPeriodId[];
  campus: Campus;
  coordinatorName?: string | null;
  coordinatorEmail?: string | null;
  attendancePolicy?: AttendancePolicy;
  attendancePolicySource?: SourceType;
  recordingsAvailable?: AvailabilityFlag;
  recordingsSource?: SourceType;
  remoteAvailable?: AvailabilityFlag;
  remoteSource?: SourceType;
  groups?: Array<{
    name: string;
    groupCode?: string;
    activityType: ActivityType;
    componentSlot: string;
    isRequiredComponent?: boolean;
    sessions?: Array<{
      title: string;
      activityType: ActivityType;
      startAt: string;
      endAt: string;
      campus: Campus;
      building?: string | null;
      room?: string | null;
      isOnline?: boolean;
    }>;
  }>;
}

export interface UpdateCoursePayload {
  title?: string;
  ects?: number;
  role?: CourseRole;
  institutionId?: string | null;
  programmeName?: string | null;
  periodTags?: AcademicPeriodId[];
  campus?: Campus;
  coordinatorName?: string | null;
  coordinatorEmail?: string | null;
  attendancePolicy?: AttendancePolicy;
  attendancePolicySource?: SourceType;
  recordingsAvailable?: AvailabilityFlag;
  recordingsSource?: SourceType;
  remoteAvailable?: AvailabilityFlag;
  remoteSource?: SourceType;
}

export interface UploadedIcsImportDto {
  sourceRef: string;
  label: string;
  coursesCount: number;
  sessionsCount: number;
  importedAt: string | null;
}

export interface FeedPreviewCourse {
  code: string;
  title: string;
  campus: Campus;
  sessionsCount: number;
  estimatedEcts: number;
  firstSessionAt: string | null;
  lastSessionAt: string | null;
}

export interface FeedPreviewResult {
  detectedInstitutionId: string | null;
  provider: CalendarFeedProvider;
  coursesCount: number;
  sessionsCount: number;
  courses: FeedPreviewCourse[];
  warnings: string[];
}

export interface ImportIcsPreviewResult {
  dryRun?: boolean;
  eventsFound?: number;
  coursesCount?: number;
  sessionsCount?: number;
  coursesCreated?: number;
  sessionsCreated?: number;
  courses?: Array<{ code: string; title: string; campus: Campus }>;
  sessions?: Array<{ courseCode: string; startAt: string; endAt: string }>;
  warnings?: string[];
  previewEvents?: Array<{
    summary: string;
    startAt: string;
    endAt: string;
    location?: string | null;
    courseCode?: string | null;
  }>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!res.ok) {
    const errObj =
      typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
    const msg =
      (errObj && typeof errObj.message === "string" && errObj.message) ||
      (errObj && typeof errObj.error === "string" && errObj.error) ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

let cachedReleasesPromise: Promise<{
  latestVersion: string;
  releases: PublicReleaseEntry[];
}> | null = null;

export const api = {
  // Institutions & Releases
  async listReleases(): Promise<{ latestVersion: string; releases: PublicReleaseEntry[] }> {
    if (!cachedReleasesPromise) {
      cachedReleasesPromise = request<{ latestVersion: string; releases: PublicReleaseEntry[] }>(
        "/api/releases",
      ).catch((err) => {
        cachedReleasesPromise = null;
        throw err;
      });
    }
    return cachedReleasesPromise;
  },

  async listInstitutions(params?: {
    q?: string;
    sector?: InstitutionSector;
  }): Promise<{ institutions: FinnishInstitution[]; total: number }> {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.sector) search.set("sector", params.sector);
    const qs = search.toString();
    return request<{ institutions: FinnishInstitution[]; total: number }>(
      `/api/institutions${qs ? `?${qs}` : ""}`,
    );
  },

  // Auth & Demo
  async me(): Promise<AuthUser | null> {
    try {
      const res = await request<{ user: AuthUser } | AuthUser>("/api/auth/me");
      if (!res) return null;
      return "user" in res ? res.user : res;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async login(payload: { email: string; password: string }): Promise<AuthUser> {
    const res = await request<{ user: AuthUser } | AuthUser>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return "user" in res ? res.user : res;
  },

  async register(payload: {
    email: string;
    password: string;
    displayName: string;
    acceptedTerms?: boolean;
    homeInstitutionId?: string;
    homeCampus: HomeCampus;
    majorProgramme?: string;
    minorProgramme?: string;
  }): Promise<AuthUser & { verificationPreviewToken?: string }> {
    const res = await request<{ user: AuthUser; verificationPreviewToken?: string } | AuthUser>(
      "/api/auth/register",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    if ("user" in res) {
      return {
        ...res.user,
        ...(res.verificationPreviewToken
          ? { verificationPreviewToken: res.verificationPreviewToken }
          : {}),
      };
    }
    return res;
  },

  async updateProfile(payload: {
    displayName?: string;
    homeInstitutionId?: string;
    homeCampus?: HomeCampus;
    majorProgramme?: string | null;
    minorProgramme?: string | null;
  }): Promise<AuthUser> {
    const res = await request<{ user: AuthUser } | AuthUser>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return "user" in res ? res.user : res;
  },

  async logout(): Promise<void> {
    await request<void>("/api/auth/logout", { method: "POST" });
  },

  async demoLogin(): Promise<AuthUser> {
    const res = await request<{ user: AuthUser } | AuthUser>("/api/demo/login", {
      method: "POST",
    });
    return "user" in res ? res.user : res;
  },

  async demoReset(): Promise<{ ok?: boolean }> {
    return request<{ ok?: boolean }>("/api/demo/reset", { method: "POST" });
  },

  // Semesters & Overview
  async listSemesters(): Promise<Semester[]> {
    const res = await request<{ semesters: Semester[] } | Semester[]>("/api/semesters");
    return Array.isArray(res) ? res : res.semesters;
  },

  async createSemester(payload: {
    name: string;
    academicYear: string;
    term: "autumn" | "spring" | "summer";
    institutionId?: string;
    targetEcts?: number;
  }): Promise<Semester> {
    const res = await request<{ semester: Semester } | Semester>("/api/semesters", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return "semester" in res ? res.semester : res;
  },

  async getSemesterOverview(semesterId: string, scenarioId?: string): Promise<SemesterOverviewDto> {
    const query = scenarioId ? `?scenarioId=${encodeURIComponent(scenarioId)}` : "";
    const res = await request<SemesterOverviewDto & { groups?: TeachingGroup[] }>(
      `/api/semesters/${semesterId}/overview${query}`,
    );
    return {
      ...res,
      teachingGroups: res.teachingGroups ?? res.groups ?? [],
    };
  },

  // Courses
  async createCourse(semesterId: string, payload: CreateCoursePayload): Promise<Course> {
    const res = await request<{ course: Course } | Course>(`/api/semesters/${semesterId}/courses`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return "course" in res ? res.course : res;
  },

  async updateCourse(courseId: string, payload: UpdateCoursePayload): Promise<Course> {
    const res = await request<{ course: Course } | Course>(`/api/courses/${courseId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
    return "course" in res ? res.course : res;
  },

  async deleteCourse(courseId: string): Promise<void> {
    await request<void>(`/api/courses/${courseId}`, { method: "DELETE" });
  },

  // Scenarios
  async createScenario(
    semesterId: string,
    payload: {
      name: string;
      description?: string;
      cloneFromScenarioId?: string;
      selections?: ScenarioSelection[];
    },
  ): Promise<Scenario> {
    const res = await request<{ scenario: Scenario } | Scenario>(
      `/api/semesters/${semesterId}/scenarios`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return "scenario" in res ? res.scenario : res;
  },

  async updateScenarioSelections(
    scenarioId: string,
    selections: ScenarioSelection[],
  ): Promise<Scenario> {
    const res = await request<{ scenario: Scenario } | Scenario>(
      `/api/scenarios/${scenarioId}/selections`,
      {
        method: "PATCH",
        body: JSON.stringify({ selections }),
      },
    );
    return "scenario" in res ? res.scenario : res;
  },

  async activateScenario(scenarioId: string): Promise<{ ok?: boolean }> {
    return request<{ ok?: boolean }>(`/api/scenarios/${scenarioId}/activate`, {
      method: "POST",
    });
  },

  async compareScenarios(
    semesterId: string,
    ids: string[],
  ): Promise<{ comparisons: ScenarioComparison[]; evaluations?: ScheduleEvaluationResult[] }> {
    const query = encodeURIComponent(ids.join(","));
    return request<{ comparisons: ScenarioComparison[]; evaluations?: ScheduleEvaluationResult[] }>(
      `/api/semesters/${semesterId}/scenarios/compare?ids=${query}`,
    );
  },

  // Feeds
  async listFeeds(): Promise<CalendarFeedDto[]> {
    const res = await request<{ feeds: CalendarFeedDto[] } | CalendarFeedDto[]>("/api/feeds");
    return Array.isArray(res) ? res : res.feeds;
  },

  async previewFeedUrl(payload: {
    url: string;
    institutionId?: string | null;
    provider?: CalendarFeedProvider;
  }): Promise<FeedPreviewResult> {
    return request<FeedPreviewResult>("/api/feeds/preview-url", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async createFeed(payload: {
    semesterId: string;
    institutionId?: string | null;
    provider: CalendarFeedProvider;
    label: string;
    url: string;
    selectedCourseCodes?: string[];
    pollIntervalMinutes?: number;
  }): Promise<CalendarFeedDto> {
    const res = await request<{ feed: CalendarFeedDto } | CalendarFeedDto>("/api/feeds", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return "feed" in res ? res.feed : res;
  },

  async syncFeed(feedId: string): Promise<{ ok?: boolean; queued?: boolean; summary?: unknown }> {
    return request<{ ok?: boolean; queued?: boolean; summary?: unknown }>(
      `/api/feeds/${feedId}/sync`,
      { method: "POST" },
    );
  },

  async deleteFeed(feedId: string): Promise<{
    ok: boolean;
    id: string;
    deletedSessionsCount?: number;
    deletedCoursesCount?: number;
  }> {
    return request<{
      ok: boolean;
      id: string;
      deletedSessionsCount?: number;
      deletedCoursesCount?: number;
    }>(`/api/feeds/${feedId}`, { method: "DELETE" });
  },

  async importIcs(payload: {
    semesterId: string;
    institutionId?: string | null;
    provider?: CalendarFeedProvider;
    icsContent: string;
    label?: string;
    dryRun?: boolean;
    selectedCourseCodes?: string[];
  }): Promise<ImportIcsPreviewResult> {
    return request<ImportIcsPreviewResult>("/api/feeds/import-ics", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async listUploadedImports(): Promise<UploadedIcsImportDto[]> {
    const res = await request<{ imports: UploadedIcsImportDto[] }>("/api/feeds/imports");
    return res.imports;
  },

  async deleteUploadedImport(sourceRef: string): Promise<{
    ok: boolean;
    sourceRef: string;
    deletedCoursesCount: number;
    deletedSessionsCount: number;
  }> {
    return request<{
      ok: boolean;
      sourceRef: string;
      deletedCoursesCount: number;
      deletedSessionsCount: number;
    }>("/api/feeds/imports", {
      method: "DELETE",
      body: JSON.stringify({ sourceRef }),
    });
  },

  // Notifications
  async listNotifications(): Promise<NotificationDto[]> {
    const res = await request<{ notifications: NotificationDto[] } | NotificationDto[]>(
      "/api/notifications",
    );
    return Array.isArray(res) ? res : res.notifications;
  },

  async markNotificationRead(id: string): Promise<void> {
    await request<void>(`/api/notifications/${id}/read`, { method: "PATCH" });
  },

  // Account Security, Verification, Password Reset & GDPR
  async requestEmailVerification(): Promise<{
    ok: boolean;
    message: string;
    verificationPreviewToken?: string;
  }> {
    return request<{ ok: boolean; message: string; verificationPreviewToken?: string }>(
      "/api/auth/verify-email/request",
      { method: "POST" },
    );
  },

  async confirmEmailVerification(token: string): Promise<{ ok: boolean; user: AuthUser }> {
    return request<{ ok: boolean; user: AuthUser }>("/api/auth/verify-email/confirm", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  },

  async requestPasswordReset(email: string): Promise<{
    ok: boolean;
    message: string;
    resetPreviewToken?: string;
  }> {
    return request<{ ok: boolean; message: string; resetPreviewToken?: string }>(
      "/api/auth/password-reset/request",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      },
    );
  },

  async confirmPasswordReset(
    token: string,
    newPassword: string,
  ): Promise<{ ok: boolean; message: string }> {
    return request<{ ok: boolean; message: string }>("/api/auth/password-reset/confirm", {
      method: "POST",
      body: JSON.stringify({ token, newPassword }),
    });
  },

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ ok: boolean; message: string }> {
    return request<{ ok: boolean; message: string }>("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async listSessions(): Promise<AuthSessionDto[]> {
    const res = await request<{ sessions: AuthSessionDto[] }>("/api/auth/sessions");
    return res.sessions;
  },

  async revokeSession(sessionId: string): Promise<{ ok: boolean; id: string }> {
    return request<{ ok: boolean; id: string }>(`/api/auth/sessions/${sessionId}`, {
      method: "DELETE",
    });
  },

  async exportAccountData(): Promise<Record<string, unknown>> {
    return request<Record<string, unknown>>("/api/auth/export");
  },

  async deleteAccount(password: string): Promise<{ ok: boolean; message: string }> {
    return request<{ ok: boolean; message: string }>("/api/auth/account", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    });
  },

  async recordConsent(payload: {
    consentVersion: string;
    preferences: boolean;
    analytics: boolean;
  }): Promise<{ consent: ConsentRecordDto }> {
    return request<{ consent: ConsentRecordDto }>("/api/auth/consent", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  // Public Announcements
  async listActiveAnnouncements(): Promise<PlatformAnnouncementDto[]> {
    const res = await request<{ announcements: PlatformAnnouncementDto[] }>(
      "/api/announcements/active",
    );
    return res.announcements;
  },

  // Admin
  async adminOverview(): Promise<AdminOverviewDto> {
    return request<AdminOverviewDto>("/api/admin/overview");
  },

  async adminUsers(params?: {
    q?: string;
    role?: "student" | "admin";
    status?: "active" | "suspended";
  }): Promise<{ total: number; users: AdminUserRowDto[] }> {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.role) search.set("role", params.role);
    if (params?.status) search.set("status", params.status);
    const qs = search.toString();
    return request<{ total: number; users: AdminUserRowDto[] }>(
      `/api/admin/users${qs ? `?${qs}` : ""}`,
    );
  },

  async adminUpdateUser(
    userId: string,
    payload: { role?: "student" | "admin"; accountStatus?: "active" | "suspended" },
  ): Promise<{ user: AuthUser }> {
    return request<{ user: AuthUser }>(`/api/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  async adminActivity(): Promise<AdminActivityDto> {
    return request<AdminActivityDto>("/api/admin/activity");
  },

  async adminListAnnouncements(): Promise<PlatformAnnouncementDto[]> {
    const res = await request<{ announcements: PlatformAnnouncementDto[] }>(
      "/api/admin/announcements",
    );
    return res.announcements;
  },

  async adminCreateAnnouncement(payload: {
    title: string;
    body: string;
    severity?: AnnouncementSeverity;
    isActive?: boolean;
  }): Promise<PlatformAnnouncementDto> {
    const res = await request<{ announcement: PlatformAnnouncementDto }>(
      "/api/admin/announcements",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
    return res.announcement;
  },

  async adminUpdateAnnouncement(
    id: string,
    payload: {
      title?: string;
      body?: string;
      severity?: AnnouncementSeverity;
      isActive?: boolean;
    },
  ): Promise<PlatformAnnouncementDto> {
    const res = await request<{ announcement: PlatformAnnouncementDto }>(
      `/api/admin/announcements/${id}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    );
    return res.announcement;
  },

  async adminDeleteAnnouncement(id: string): Promise<{ ok: boolean; id: string }> {
    return request<{ ok: boolean; id: string }>(`/api/admin/announcements/${id}`, {
      method: "DELETE",
    });
  },
};
