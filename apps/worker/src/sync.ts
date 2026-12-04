import crypto from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import {
  calendarFeeds,
  courses,
  feedSyncRuns,
  notifications,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
  type Database,
} from "@uef-planner/db";
import type {
  Course,
  Scenario,
  TeachingGroup,
  TeachingSession,
  AcademicPeriodId,
} from "@uef-planner/domain";
import {
  diffTimetableChange,
  type ScheduleEvaluationInput,
  type TimetableChangeReport,
} from "@uef-planner/scheduling-engine";
import {
  decryptFeedUrl,
  resolveAdapter,
  type FetchIcsOptions,
} from "@uef-planner/uef-connectors";

export function resolveWorkerEncryptionKey(rawKey?: string): string {
  const candidate = (rawKey ?? process.env["FEED_ENCRYPTION_KEY"] ?? "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(candidate)) {
    return candidate;
  }
  if (process.env["NODE_ENV"] === "production") {
    throw new Error(
      "FEED_ENCRYPTION_KEY must be a 64-character hex string (32 bytes) in production.",
    );
  }
  return crypto
    .createHash("sha256")
    .update(candidate || "opinto-planner-local-dev-feed-encryption-key")
    .digest("hex");
}

function toDomainCourse(row: typeof courses.$inferSelect): Course {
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

function toDomainGroup(row: typeof teachingGroups.$inferSelect): TeachingGroup {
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

function toDomainSession(row: typeof teachingSessions.$inferSelect): TeachingSession {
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

export interface SyncCalendarFeedOptions {
  encryptionKeyHex?: string;
  fetchOptions?: FetchIcsOptions;
  /** Optional ICS payload override for deterministic tests without network I/O */
  icsContentOverride?: string;
}

export interface SyncCalendarFeedResult {
  feedId: string;
  syncRunId: string;
  eventsAdded: number;
  eventsUpdated: number;
  eventsCancelled: number;
  conflictsIntroduced: number;
  changeReport: TimetableChangeReport | null;
}

async function loadSemesterSnapshot(
  db: Database,
  userId: string,
  semesterId: string,
): Promise<{
  semester: typeof semesters.$inferSelect;
  courses: Course[];
  groups: TeachingGroup[];
  sessions: TeachingSession[];
  activeScenario: Scenario | null;
} | null> {
  const [semester] = await db
    .select()
    .from(semesters)
    .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
    .limit(1);

  if (!semester) return null;

  const courseRows = await db
    .select()
    .from(courses)
    .where(and(eq(courses.semesterId, semesterId), eq(courses.userId, userId)));
  const courseIds = courseRows.map((c) => c.id);

  const groupRows =
    courseIds.length > 0
      ? await db
          .select()
          .from(teachingGroups)
          .where(inArray(teachingGroups.courseId, courseIds))
      : [];

  const sessionRows =
    courseIds.length > 0
      ? await db
          .select()
          .from(teachingSessions)
          .where(inArray(teachingSessions.courseId, courseIds))
      : [];

  const scenarioRows = await db
    .select()
    .from(scenarios)
    .where(and(eq(scenarios.semesterId, semesterId), eq(scenarios.userId, userId)));

  const activeScenarioRow = scenarioRows.find((s) => s.isActive) ?? scenarioRows[0] ?? null;
  let activeScenario: Scenario | null = null;
  if (activeScenarioRow) {
    const selRows = await db
      .select()
      .from(scenarioSelections)
      .where(eq(scenarioSelections.scenarioId, activeScenarioRow.id));

    activeScenario = {
      id: activeScenarioRow.id,
      name: activeScenarioRow.name,
      description: activeScenarioRow.description,
      isActive: activeScenarioRow.isActive,
      isBaseline: activeScenarioRow.isBaseline,
      selections: selRows.map((s) => ({
        courseId: s.courseId,
        teachingGroupId: s.teachingGroupId,
        isIncluded: s.isIncluded,
      })),
    };
  }

  return {
    semester,
    courses: courseRows.map(toDomainCourse),
    groups: groupRows.map(toDomainGroup),
    sessions: sessionRows.map(toDomainSession),
    activeScenario,
  };
}

/**
 * Fetches, parses, reconciles, and diffs a single user's calendar feed, persisting
 * updated sessions, `feed_sync_runs`, and deterministic `notifications`.
 */
export async function syncCalendarFeed(
  db: Database,
  feedId: string,
  options?: SyncCalendarFeedOptions,
): Promise<SyncCalendarFeedResult> {
  const [feed] = await db
    .select()
    .from(calendarFeeds)
    .where(eq(calendarFeeds.id, feedId))
    .limit(1);

  if (!feed) {
    throw new Error(`Calendar feed ${feedId} not found.`);
  }

  const [syncRun] = await db
    .insert(feedSyncRuns)
    .values({
      feedId: feed.id,
      status: "running",
    })
    .returning();

  if (!syncRun) {
    throw new Error("Failed to create feed_sync_runs record.");
  }

  const encryptionKeyHex = resolveWorkerEncryptionKey(options?.encryptionKeyHex);

  try {
    const beforeSnapshot = await loadSemesterSnapshot(db, feed.userId, feed.semesterId);
    if (!beforeSnapshot) {
      throw new Error(`Semester ${feed.semesterId} not found for feed ${feed.id}.`);
    }

    const plainUrl = decryptFeedUrl(feed.urlEncrypted, encryptionKeyHex);
    const effectiveInstitutionId =
      feed.institutionId ?? beforeSnapshot.semester.institutionId ?? undefined;
    const adapter = resolveAdapter({
      institutionId: effectiveInstitutionId,
      provider: feed.provider,
      url: plainUrl,
    });
    const parsed = await adapter.fetchAndParse({
      url: options?.icsContentOverride ? undefined : plainUrl,
      icsContent: options?.icsContentOverride,
      institutionId: effectiveInstitutionId,
      provider: feed.provider,
      sourceType: "ics_import",
      sourceRef: `feed:${feed.id}`,
      fetchOptions: options?.fetchOptions,
    });

    const selectedCodeSet =
      Array.isArray(feed.selectedCourseCodes) && feed.selectedCourseCodes.length > 0
        ? new Set(feed.selectedCourseCodes.map((code) => code.trim().toUpperCase()))
        : null;

    const filteredParsedCourses = selectedCodeSet
      ? parsed.courses.filter((c) => selectedCodeSet.has(c.code.trim().toUpperCase()))
      : parsed.courses;

    const filteredParsedSessions = selectedCodeSet
      ? parsed.sessions.filter(
          (s) => s.courseCode && selectedCodeSet.has(s.courseCode.trim().toUpperCase()),
        )
      : parsed.sessions;

    const syncedAt = new Date();

    // Index existing courses by code
    const existingCourseRows = await db
      .select()
      .from(courses)
      .where(and(eq(courses.semesterId, feed.semesterId), eq(courses.userId, feed.userId)));
    const courseByCode = new Map(existingCourseRows.map((c) => [c.code, c]));

    for (const c of filteredParsedCourses) {
      if (!courseByCode.has(c.code)) {
        const [inserted] = await db
          .insert(courses)
          .values({
            semesterId: feed.semesterId,
            userId: feed.userId,
            code: c.code,
            title: c.title,
            ects: "5.0",
            role: "elective",
            institutionId: feed.institutionId ?? null,
            campus: c.campus,
            sourceType: "ics_import",
            sourceRef: c.sourceRef,
            lastSyncedAt: syncedAt,
            isDemo: false,
          })
          .returning();
        if (inserted) {
          courseByCode.set(inserted.code, inserted);
        }
      }
    }

    // Index existing sessions owned by this feed by externalUid
    const existingFeedSessions = await db
      .select()
      .from(teachingSessions)
      .where(eq(teachingSessions.feedId, feed.id));

    const existingByExternalUid = new Map<string, typeof teachingSessions.$inferSelect>();
    for (const s of existingFeedSessions) {
      if (s.externalUid) {
        existingByExternalUid.set(s.externalUid, s);
      }
    }

    const seenExternalUids = new Set<string>();
    const groupCache = new Map<string, string>();
    let eventsAdded = 0;
    let eventsUpdated = 0;
    let eventsCancelled = 0;

    for (const parsedSession of filteredParsedSessions) {
      const courseRow = courseByCode.get(parsedSession.courseCode);
      if (!courseRow) continue;

      const groupKey = `${courseRow.id}:${parsedSession.componentSlot}:${parsedSession.groupName}`;
      let groupId = groupCache.get(groupKey);

      if (!groupId) {
        const existingGroups = await db
          .select()
          .from(teachingGroups)
          .where(eq(teachingGroups.courseId, courseRow.id));

        const matchedGroup = existingGroups.find(
          (g) =>
            g.componentSlot === parsedSession.componentSlot &&
            g.name === parsedSession.groupName,
        );

        if (matchedGroup) {
          groupId = matchedGroup.id;
        } else {
          const [createdGroup] = await db
            .insert(teachingGroups)
            .values({
              courseId: courseRow.id,
              name: parsedSession.groupName,
              activityType: parsedSession.activityType,
              isRequiredComponent: true,
              componentSlot: parsedSession.componentSlot,
              sourceType: "ics_import",
              sourceRef: `feed:${feed.id}`,
            })
            .returning();

          if (createdGroup) {
            groupId = createdGroup.id;
            if (beforeSnapshot.activeScenario) {
              await db
                .insert(scenarioSelections)
                .values({
                  scenarioId: beforeSnapshot.activeScenario.id,
                  courseId: courseRow.id,
                  teachingGroupId: createdGroup.id,
                  isIncluded: true,
                })
                .onConflictDoNothing();
            }
          }
        }

        if (groupId) {
          groupCache.set(groupKey, groupId);
        }
      }

      if (!groupId) continue;

      // Match by stable externalUid (exact recurrenceKey or base externalUid for single-event reschedules)
      const existing =
        existingByExternalUid.get(parsedSession.recurrenceKey) ??
        existingByExternalUid.get(parsedSession.externalUid);

      const storedUid = existing?.externalUid ?? parsedSession.externalUid;
      seenExternalUids.add(storedUid);

      if (!existing) {
        await db.insert(teachingSessions).values({
          teachingGroupId: groupId,
          courseId: courseRow.id,
          title: parsedSession.title,
          activityType: parsedSession.activityType,
          startAt: new Date(parsedSession.startAt),
          endAt: new Date(parsedSession.endAt),
          campus: parsedSession.campus,
          building: parsedSession.building,
          room: parsedSession.room,
          isOnline: parsedSession.isOnline,
          isCancelled: parsedSession.isCancelled,
          externalUid: parsedSession.externalUid,
          feedId: feed.id,
          contentHash: parsedSession.contentHash,
          sourceType: "ics_import",
          lastSyncedAt: syncedAt,
        });
        eventsAdded += 1;
      } else if (existing.contentHash !== parsedSession.contentHash) {
        await db
          .update(teachingSessions)
          .set({
            title: parsedSession.title,
            activityType: parsedSession.activityType,
            startAt: new Date(parsedSession.startAt),
            endAt: new Date(parsedSession.endAt),
            campus: parsedSession.campus,
            building: parsedSession.building,
            room: parsedSession.room,
            isOnline: parsedSession.isOnline,
            isCancelled: parsedSession.isCancelled,
            contentHash: parsedSession.contentHash,
            lastSyncedAt: syncedAt,
          })
          .where(eq(teachingSessions.id, existing.id));

        if (!existing.isCancelled && parsedSession.isCancelled) {
          eventsCancelled += 1;
        } else {
          eventsUpdated += 1;
        }
      }
    }

    // Mark previously synced sessions that disappeared from the feed as cancelled
    for (const existing of existingFeedSessions) {
      if (existing.externalUid && !seenExternalUids.has(existing.externalUid) && !existing.isCancelled) {
        await db
          .update(teachingSessions)
          .set({ isCancelled: true, lastSyncedAt: syncedAt })
          .where(eq(teachingSessions.id, existing.id));
        eventsCancelled += 1;
      }
    }

    const afterSnapshot = await loadSemesterSnapshot(db, feed.userId, feed.semesterId);
    let changeReport: TimetableChangeReport | null = null;
    let conflictsIntroduced = 0;

    if (beforeSnapshot.activeScenario && afterSnapshot?.activeScenario) {
      const beforeEvalInput: ScheduleEvaluationInput = {
        scenario: beforeSnapshot.activeScenario,
        courses: beforeSnapshot.courses,
        teachingGroups: beforeSnapshot.groups,
        sessions: beforeSnapshot.sessions,
        periods: beforeSnapshot.semester.periodsJson ?? [],
        targetEcts: Number(beforeSnapshot.semester.targetEcts),
      };
      const afterEvalInput: ScheduleEvaluationInput = {
        scenario: afterSnapshot.activeScenario,
        courses: afterSnapshot.courses,
        teachingGroups: afterSnapshot.groups,
        sessions: afterSnapshot.sessions,
        periods: afterSnapshot.semester.periodsJson ?? [],
        targetEcts: Number(afterSnapshot.semester.targetEcts),
      };

      changeReport = diffTimetableChange(beforeEvalInput, afterEvalInput);
      conflictsIntroduced = changeReport.newlyIntroducedConflicts.length;

      if (changeReport.notifications.length > 0) {
        await db.insert(notifications).values(
          changeReport.notifications.map((n) => ({
            userId: feed.userId,
            semesterId: feed.semesterId,
            type: n.type,
            severity: n.severity,
            title: n.title,
            body: n.body,
            metadataJson: {
              feedId: feed.id,
              syncRunId: syncRun.id,
              sessionId: n.sessionId ?? null,
              conflictGroupId: n.conflictGroupId ?? null,
            },
            isRead: false,
          })),
        );
      }
    }

    await db
      .update(calendarFeeds)
      .set({
        lastSyncedAt: syncedAt,
        status: "active",
        lastError: null,
      })
      .where(eq(calendarFeeds.id, feed.id));

    await db
      .update(feedSyncRuns)
      .set({
        finishedAt: new Date(),
        status: "success",
        eventsAdded,
        eventsUpdated,
        eventsCancelled,
        conflictsIntroduced,
        summaryJson: {
          warnings: parsed.warnings,
          addedSessionIds: changeReport?.addedSessionIds ?? [],
          rescheduledSessionIds: changeReport?.rescheduledSessionIds ?? [],
          cancelledSessionIds: changeReport?.cancelledSessionIds ?? [],
          locationChangedSessionIds: changeReport?.locationChangedSessionIds ?? [],
        },
      })
      .where(eq(feedSyncRuns.id, syncRun.id));

    return {
      feedId: feed.id,
      syncRunId: syncRun.id,
      eventsAdded,
      eventsUpdated,
      eventsCancelled,
      conflictsIntroduced,
      changeReport,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    await db
      .update(calendarFeeds)
      .set({
        status: "error",
        lastError: errorMessage.slice(0, 500),
      })
      .where(eq(calendarFeeds.id, feed.id));

    await db
      .update(feedSyncRuns)
      .set({
        finishedAt: new Date(),
        status: "error",
        summaryJson: { error: errorMessage },
      })
      .where(eq(feedSyncRuns.id, syncRun.id));

    await db.insert(notifications).values({
      userId: feed.userId,
      semesterId: feed.semesterId,
      type: "feed_error",
      severity: "warning",
      title: `Calendar feed sync failed: ${feed.label}`,
      body: errorMessage.slice(0, 400),
      metadataJson: { feedId: feed.id, syncRunId: syncRun.id },
      isRead: false,
    });

    throw err;
  }
}
