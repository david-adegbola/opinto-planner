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
  Scenario,
  ScenarioSelection,
  Semester,
  SourceType,
  TeachingGroup,
  TeachingSession,
  UefPeriodId,
} from "@uef-planner/domain";
import type {
  ScenarioComparison,
  ScheduleEvaluationResult,
} from "@uef-planner/scheduling-engine";

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  homeInstitutionId: string;
  homeCampus: HomeCampus;
  majorProgramme: string | null;
  minorProgramme: string | null;
  isDemo?: boolean;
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
  periodTags: UefPeriodId[];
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
  periodTags?: UefPeriodId[];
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

export interface ImportIcsPreviewResult {
  dryRun?: boolean;
  eventsFound: number;
  coursesCreated?: number;
  sessionsCreated?: number;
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
    const errObj = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
    const msg =
      (errObj && typeof errObj.message === "string" && errObj.message) ||
      (errObj && typeof errObj.error === "string" && errObj.error) ||
      `Request failed (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data as T;
}

export const api = {
  // Institutions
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
    homeInstitutionId?: string;
    homeCampus: HomeCampus;
    majorProgramme?: string;
    minorProgramme?: string;
  }): Promise<AuthUser> {
    const res = await request<{ user: AuthUser } | AuthUser>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return "user" in res ? res.user : res;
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

  async getSemesterOverview(
    semesterId: string,
    scenarioId?: string,
  ): Promise<SemesterOverviewDto> {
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
    const res = await request<{ course: Course } | Course>(
      `/api/semesters/${semesterId}/courses`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    );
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

  async createFeed(payload: {
    semesterId: string;
    institutionId?: string | null;
    provider: CalendarFeedProvider;
    label: string;
    url: string;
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

  async deleteFeed(feedId: string): Promise<void> {
    await request<void>(`/api/feeds/${feedId}`, { method: "DELETE" });
  },

  async importIcs(payload: {
    semesterId: string;
    institutionId?: string | null;
    provider?: CalendarFeedProvider;
    icsContent: string;
    label?: string;
    dryRun?: boolean;
  }): Promise<ImportIcsPreviewResult> {
    return request<ImportIcsPreviewResult>("/api/feeds/import-ics", {
      method: "POST",
      body: JSON.stringify(payload),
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
};
