import crypto from "node:crypto";
import { and, desc, eq, inArray, like } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  calendarFeeds,
  courses,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
  type Database,
} from "@uef-planner/db";
import { CalendarFeedProviderSchema, getInstitutionById } from "@uef-planner/domain";
import {
  FeedSecurityError,
  detectInstitutionFromUrl,
  encryptFeedUrl,
  resolveAdapter,
  validateFeedUrl,
  type DnsLookupFn,
} from "@uef-planner/uef-connectors";
import { createRequireAuth } from "../auth.js";
import type { ApiConfig } from "../config.js";
import { mapFeedRowMasked } from "../mappers.js";
import type { EnqueueFeedSyncFn } from "../queue.js";

const OptionalInstitutionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .transform((v) => v.toLowerCase())
  .refine((id) => Boolean(getInstitutionById(id)), {
    message: "Unknown Finnish higher education institution ID.",
  })
  .nullable()
  .optional();

const CreateFeedBodySchema = z.object({
  semesterId: z.string().uuid(),
  institutionId: OptionalInstitutionIdSchema,
  provider: CalendarFeedProviderSchema.optional().default("uef_lukkarikone"),
  label: z.string().min(1).max(120),
  url: z.string().url().max(2048),
  selectedCourseCodes: z.array(z.string().trim().min(1).max(64)).max(200).optional(),
  pollIntervalMinutes: z.number().int().min(15).max(1440).optional().default(60),
});

const PreviewFeedUrlBodySchema = z.object({
  url: z.string().url().max(2048),
  institutionId: OptionalInstitutionIdSchema,
  provider: CalendarFeedProviderSchema.optional(),
});

const FeedIdParamsSchema = z.object({
  feedId: z.string().uuid(),
});

const ImportIcsBodySchema = z.object({
  semesterId: z.string().uuid(),
  institutionId: OptionalInstitutionIdSchema,
  icsContent: z
    .string()
    .min(10)
    .max(5 * 1024 * 1024),
  provider: CalendarFeedProviderSchema.optional().default("uef_lukkarikone"),
  label: z.string().trim().min(1).max(120).optional(),
  dryRun: z.boolean().optional().default(false),
  selectedCourseCodes: z.array(z.string().trim().min(1).max(64)).max(200).optional(),
});

const DeleteImportBodySchema = z.object({
  sourceRef: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((v) => v.startsWith("ics-upload:"), {
      message: "Invalid imported calendar reference.",
    }),
});

export interface FeedRoutesDeps {
  db: Database;
  config: ApiConfig;
  enqueueFeedSync: EnqueueFeedSyncFn;
  dnsLookup?: DnsLookupFn;
}

export async function registerFeedRoutes(app: FastifyInstance, deps: FeedRoutesDeps) {
  const { db, config, enqueueFeedSync, dnsLookup } = deps;
  const requireAuth = createRequireAuth(db);

  app.get("/api/feeds", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const rows = await db
      .select()
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, userId))
      .orderBy(desc(calendarFeeds.createdAt));

    return {
      feeds: rows.map((row) => mapFeedRowMasked(row, config.feedEncryptionKeyHex)),
    };
  });

  app.post("/api/feeds/preview-url", { preHandler: requireAuth }, async (request, reply) => {
    const body = PreviewFeedUrlBodySchema.parse(request.body);

    try {
      await validateFeedUrl(body.url, { lookup: dnsLookup });
    } catch (err) {
      if (err instanceof FeedSecurityError) {
        return reply.code(400).send({ error: err.code, message: err.message });
      }
      throw err;
    }

    const detectedInst = detectInstitutionFromUrl(body.url);
    const effectiveInstitutionId = body.institutionId ?? detectedInst?.id ?? undefined;
    const effectiveProvider = body.provider ?? detectedInst?.defaultFeedProvider ?? "generic_ics";

    const adapter = resolveAdapter({
      institutionId: effectiveInstitutionId,
      provider: effectiveProvider,
      url: body.url,
    });

    let parsed;
    try {
      parsed = await adapter.fetchAndParse({
        url: body.url,
        institutionId: effectiveInstitutionId,
        provider: effectiveProvider,
        sourceType: "ics_import",
        sourceRef: `preview:${effectiveProvider}`,
        fetchOptions: dnsLookup ? { lookup: dnsLookup } : undefined,
      });
    } catch (err) {
      if (err instanceof FeedSecurityError) {
        return reply.code(400).send({ error: err.code, message: err.message });
      }
      return reply.code(400).send({
        error: "FeedPreviewFailed",
        message:
          err instanceof Error ? err.message : "Could not fetch or parse this calendar feed URL.",
      });
    }

    const sessionMetaByCode = new Map<
      string,
      { count: number; firstAt: string | null; lastAt: string | null }
    >();
    for (const s of parsed.sessions) {
      const codeKey = s.courseCode.trim().toUpperCase();
      const prev = sessionMetaByCode.get(codeKey) ?? {
        count: 0,
        firstAt: null,
        lastAt: null,
      };
      prev.count += 1;
      if (!prev.firstAt || s.startAt < prev.firstAt) prev.firstAt = s.startAt;
      if (!prev.lastAt || s.endAt > prev.lastAt) prev.lastAt = s.endAt;
      sessionMetaByCode.set(codeKey, prev);
    }

    const previewCourses = parsed.courses
      .map((c) => {
        const meta = sessionMetaByCode.get(c.code.trim().toUpperCase());
        return {
          code: c.code,
          title: c.title,
          campus: c.campus,
          sessionsCount: meta?.count ?? 0,
          estimatedEcts: 5,
          firstSessionAt: meta?.firstAt ?? null,
          lastSessionAt: meta?.lastAt ?? null,
        };
      })
      .sort((a, b) => b.sessionsCount - a.sessionsCount || a.code.localeCompare(b.code));

    return {
      detectedInstitutionId: detectedInst?.id ?? null,
      provider: effectiveProvider,
      coursesCount: previewCourses.length,
      sessionsCount: parsed.sessions.length,
      courses: previewCourses,
      warnings: parsed.warnings,
    };
  });

  app.post("/api/feeds", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const body = CreateFeedBodySchema.parse(request.body);

    const [semesterRow] = await db
      .select({ id: semesters.id })
      .from(semesters)
      .where(and(eq(semesters.id, body.semesterId), eq(semesters.userId, userId)))
      .limit(1);

    if (!semesterRow) {
      return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
    }

    try {
      await validateFeedUrl(body.url, { lookup: dnsLookup });
    } catch (err) {
      if (err instanceof FeedSecurityError) {
        return reply.code(400).send({ error: err.code, message: err.message });
      }
      throw err;
    }

    const urlEncrypted = encryptFeedUrl(body.url, config.feedEncryptionKeyHex);
    const resolvedInstitutionId =
      body.institutionId ?? detectInstitutionFromUrl(body.url)?.id ?? null;

    const normalizedSelectedCodes =
      body.selectedCourseCodes && body.selectedCourseCodes.length > 0
        ? Array.from(new Set(body.selectedCourseCodes.map((c) => c.trim())))
        : null;

    const [created] = await db
      .insert(calendarFeeds)
      .values({
        userId,
        semesterId: body.semesterId,
        institutionId: resolvedInstitutionId,
        provider: body.provider,
        label: body.label.trim(),
        urlEncrypted,
        selectedCourseCodes: normalizedSelectedCodes,
        pollIntervalMinutes: body.pollIntervalMinutes,
        status: "active",
      })
      .returning();

    if (!created) {
      return reply.code(500).send({ error: "InternalError", message: "Failed to create feed." });
    }

    let syncJobId: string | null = null;
    try {
      syncJobId = await enqueueFeedSync({
        feedId: created.id,
        userId,
        trigger: "created",
      });
    } catch {
      // Feed is persisted even if Redis is temporarily unavailable
    }

    return reply.code(201).send({
      feed: mapFeedRowMasked(created, config.feedEncryptionKeyHex),
      syncJobId,
    });
  });

  app.post("/api/feeds/:feedId/sync", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { feedId } = FeedIdParamsSchema.parse(request.params);

    const [feed] = await db
      .select()
      .from(calendarFeeds)
      .where(and(eq(calendarFeeds.id, feedId), eq(calendarFeeds.userId, userId)))
      .limit(1);

    if (!feed) {
      return reply.code(404).send({ error: "NotFound", message: "Calendar feed not found." });
    }

    const jobId = await enqueueFeedSync({
      feedId: feed.id,
      userId,
      trigger: "manual",
    });

    return reply.code(202).send({
      ok: true,
      feedId: feed.id,
      jobId,
    });
  });

  app.delete("/api/feeds/:feedId", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { feedId } = FeedIdParamsSchema.parse(request.params);
    const feedSourceRef = `feed:${feedId}`;

    const result = await db.transaction(async (tx) => {
      const [existingFeed] = await tx
        .select({ id: calendarFeeds.id, semesterId: calendarFeeds.semesterId })
        .from(calendarFeeds)
        .where(and(eq(calendarFeeds.id, feedId), eq(calendarFeeds.userId, userId)))
        .limit(1);

      if (!existingFeed) {
        return null;
      }

      // 1. Delete all teaching sessions imported by this specific feed.
      //    Sessions with feed_id IS NULL (manual) or feed_id != feedId (other feeds) are untouched.
      const deletedSessions = await tx
        .delete(teachingSessions)
        .where(eq(teachingSessions.feedId, feedId))
        .returning({
          id: teachingSessions.id,
          teachingGroupId: teachingSessions.teachingGroupId,
          courseId: teachingSessions.courseId,
        });

      const affectedGroupIds = Array.from(new Set(deletedSessions.map((s) => s.teachingGroupId)));
      const affectedCourseIds = Array.from(new Set(deletedSessions.map((s) => s.courseId)));

      // 2. Clean up teaching groups created exclusively by this feed that now have zero sessions.
      let deletedGroupsCount = 0;
      const candidateGroups = await tx
        .select({ id: teachingGroups.id, courseId: teachingGroups.courseId })
        .from(teachingGroups)
        .where(
          affectedGroupIds.length > 0
            ? and(
                eq(teachingGroups.sourceRef, feedSourceRef),
                inArray(teachingGroups.id, affectedGroupIds),
              )
            : eq(teachingGroups.sourceRef, feedSourceRef),
        );

      if (candidateGroups.length > 0) {
        const candidateGroupIds = candidateGroups.map((g) => g.id);
        const remainingGroupSessions = await tx
          .select({ teachingGroupId: teachingSessions.teachingGroupId })
          .from(teachingSessions)
          .where(inArray(teachingSessions.teachingGroupId, candidateGroupIds));
        const groupsWithSessions = new Set(remainingGroupSessions.map((r) => r.teachingGroupId));

        const emptyGroupIds = candidateGroupIds.filter((id) => !groupsWithSessions.has(id));
        if (emptyGroupIds.length > 0) {
          const deletedGroups = await tx
            .delete(teachingGroups)
            .where(inArray(teachingGroups.id, emptyGroupIds))
            .returning({ id: teachingGroups.id });
          deletedGroupsCount = deletedGroups.length;
        }
      }

      // 3. Clean up courses created exclusively by this feed that now have zero sessions & groups.
      let deletedCoursesCount = 0;
      const candidateCourses = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(
          and(
            eq(courses.userId, userId),
            eq(courses.sourceType, "ics_import"),
            eq(courses.sourceRef, feedSourceRef),
          ),
        );

      const candidateCourseIds = Array.from(
        new Set([...candidateCourses.map((c) => c.id), ...affectedCourseIds]),
      );

      if (candidateCourseIds.length > 0) {
        // Restrict strictly to courses created exclusively by this feed
        const feedOwnedCourses = await tx
          .select({ id: courses.id })
          .from(courses)
          .where(
            and(
              eq(courses.userId, userId),
              eq(courses.sourceType, "ics_import"),
              eq(courses.sourceRef, feedSourceRef),
              inArray(courses.id, candidateCourseIds),
            ),
          );
        const feedOwnedCourseIds = feedOwnedCourses.map((c) => c.id);

        if (feedOwnedCourseIds.length > 0) {
          const [remainingCourseSessions, remainingCourseGroups] = await Promise.all([
            tx
              .select({ courseId: teachingSessions.courseId })
              .from(teachingSessions)
              .where(inArray(teachingSessions.courseId, feedOwnedCourseIds)),
            tx
              .select({ courseId: teachingGroups.courseId })
              .from(teachingGroups)
              .where(inArray(teachingGroups.courseId, feedOwnedCourseIds)),
          ]);

          const occupiedCourseIds = new Set([
            ...remainingCourseSessions.map((r) => r.courseId),
            ...remainingCourseGroups.map((r) => r.courseId),
          ]);

          const emptyCourseIds = feedOwnedCourseIds.filter((id) => !occupiedCourseIds.has(id));
          if (emptyCourseIds.length > 0) {
            const deletedCourses = await tx
              .delete(courses)
              .where(and(eq(courses.userId, userId), inArray(courses.id, emptyCourseIds)))
              .returning({ id: courses.id });
            deletedCoursesCount = deletedCourses.length;
          }
        }
      }

      // 4. Delete the feed record itself (cascades feed_sync_runs).
      await tx
        .delete(calendarFeeds)
        .where(and(eq(calendarFeeds.id, feedId), eq(calendarFeeds.userId, userId)));

      return {
        deletedSessionsCount: deletedSessions.length,
        deletedGroupsCount,
        deletedCoursesCount,
      };
    });

    if (!result) {
      return reply.code(404).send({ error: "NotFound", message: "Calendar feed not found." });
    }

    return {
      ok: true,
      id: feedId,
      ...result,
    };
  });

  app.get("/api/feeds/imports", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const importedCourses = await db
      .select({
        id: courses.id,
        sourceRef: courses.sourceRef,
        lastSyncedAt: courses.lastSyncedAt,
      })
      .from(courses)
      .where(
        and(
          eq(courses.userId, userId),
          eq(courses.sourceType, "ics_import"),
          like(courses.sourceRef, "ics-upload:%"),
        ),
      );

    if (importedCourses.length === 0) {
      return { imports: [] };
    }

    const courseIds = importedCourses.map((c) => c.id);
    const importedSessions = await db
      .select({ courseId: teachingSessions.courseId })
      .from(teachingSessions)
      .where(inArray(teachingSessions.courseId, courseIds));

    const sessionsByCourse = new Map<string, number>();
    for (const s of importedSessions) {
      sessionsByCourse.set(s.courseId, (sessionsByCourse.get(s.courseId) ?? 0) + 1);
    }

    const batches = new Map<
      string,
      {
        sourceRef: string;
        label: string;
        coursesCount: number;
        sessionsCount: number;
        importedAt: string | null;
      }
    >();

    for (const c of importedCourses) {
      const ref = c.sourceRef ?? "ics-upload:imported";
      const existing = batches.get(ref);
      const parts = ref.split(":");
      const label =
        parts.length >= 3 ? parts.slice(2).join(":") : parts[1] || "Uploaded .ics Calendar";
      const iso = c.lastSyncedAt ? c.lastSyncedAt.toISOString() : null;
      if (existing) {
        existing.coursesCount += 1;
        existing.sessionsCount += sessionsByCourse.get(c.id) ?? 0;
        if (iso && (!existing.importedAt || iso > existing.importedAt)) {
          existing.importedAt = iso;
        }
      } else {
        batches.set(ref, {
          sourceRef: ref,
          label,
          coursesCount: 1,
          sessionsCount: sessionsByCourse.get(c.id) ?? 0,
          importedAt: iso,
        });
      }
    }

    const sorted = Array.from(batches.values()).sort((a, b) =>
      (b.importedAt ?? "").localeCompare(a.importedAt ?? ""),
    );
    return { imports: sorted };
  });

  app.delete("/api/feeds/imports", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const { sourceRef } = DeleteImportBodySchema.parse(request.body);

    const result = await db.transaction(async (tx) => {
      const batchCourses = await tx
        .select({ id: courses.id })
        .from(courses)
        .where(
          and(
            eq(courses.userId, userId),
            eq(courses.sourceType, "ics_import"),
            eq(courses.sourceRef, sourceRef),
          ),
        );

      const batchCourseIds = batchCourses.map((c) => c.id);
      let deletedSessionsCount = 0;
      let deletedCoursesCount = 0;

      const batchGroups = await tx
        .select({ id: teachingGroups.id })
        .from(teachingGroups)
        .where(eq(teachingGroups.sourceRef, sourceRef));
      const batchGroupIds = batchGroups.map((g) => g.id);

      if (batchGroupIds.length > 0) {
        const delSessions = await tx
          .delete(teachingSessions)
          .where(inArray(teachingSessions.teachingGroupId, batchGroupIds))
          .returning({ id: teachingSessions.id });
        deletedSessionsCount += delSessions.length;
        await tx.delete(teachingGroups).where(inArray(teachingGroups.id, batchGroupIds));
      }

      if (batchCourseIds.length > 0) {
        const delCourses = await tx
          .delete(courses)
          .where(and(eq(courses.userId, userId), inArray(courses.id, batchCourseIds)))
          .returning({ id: courses.id });
        deletedCoursesCount = delCourses.length;
      }

      return { deletedCoursesCount, deletedSessionsCount };
    });

    return { ok: true, sourceRef, ...result };
  });

  app.post("/api/feeds/import-ics", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const body = ImportIcsBodySchema.parse(request.body);

    const [semesterRow] = await db
      .select({ id: semesters.id, institutionId: semesters.institutionId })
      .from(semesters)
      .where(and(eq(semesters.id, body.semesterId), eq(semesters.userId, userId)))
      .limit(1);

    if (!semesterRow) {
      return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
    }

    const effectiveInstitutionId = body.institutionId ?? semesterRow.institutionId ?? undefined;
    const adapter = resolveAdapter({
      institutionId: effectiveInstitutionId,
      provider: body.provider,
    });

    const cleanLabel = (body.label ?? "Uploaded .ics").replace(/[\r\n]/g, " ").trim();
    const uploadSourceRef = body.dryRun
      ? `ics-upload:${body.provider}`
      : `ics-upload:${crypto.randomBytes(4).toString("hex")}:${cleanLabel}`;

    let parsed;
    try {
      parsed = adapter.parseIcs(body.icsContent, {
        institutionId: effectiveInstitutionId,
        provider: body.provider,
        sourceType: "ics_import",
        sourceRef: uploadSourceRef,
      });
    } catch (err) {
      return reply.code(400).send({
        error: "InvalidIcs",
        message: err instanceof Error ? err.message : "Failed to parse ICS content.",
      });
    }

    if (body.dryRun) {
      return {
        dryRun: true,
        coursesCount: parsed.courses.length,
        sessionsCount: parsed.sessions.length,
        courses: parsed.courses,
        sessions: parsed.sessions,
        warnings: parsed.warnings,
      };
    }

    const selectedCodeSet =
      body.selectedCourseCodes && body.selectedCourseCodes.length > 0
        ? new Set(body.selectedCourseCodes.map((c) => c.trim().toUpperCase()))
        : null;

    const filteredCourses = selectedCodeSet
      ? parsed.courses.filter((c) => selectedCodeSet.has(c.code.trim().toUpperCase()))
      : parsed.courses;

    const filteredSessions = selectedCodeSet
      ? parsed.sessions.filter(
          (s) => s.courseCode && selectedCodeSet.has(s.courseCode.trim().toUpperCase()),
        )
      : parsed.sessions;

    const syncedAt = new Date();
    const existingCourses = await db
      .select()
      .from(courses)
      .where(and(eq(courses.semesterId, body.semesterId), eq(courses.userId, userId)));

    const courseByCode = new Map(existingCourses.map((c) => [c.code, c]));
    let coursesCreated = 0;

    for (const c of filteredCourses) {
      if (!courseByCode.has(c.code)) {
        const [inserted] = await db
          .insert(courses)
          .values({
            semesterId: body.semesterId,
            userId,
            code: c.code,
            title: c.title,
            ects: "5.0",
            role: "elective",
            institutionId: body.institutionId ?? null,
            campus: c.campus,
            sourceType: "ics_import",
            sourceRef: c.sourceRef,
            lastSyncedAt: syncedAt,
            isDemo: false,
          })
          .returning();

        if (inserted) {
          courseByCode.set(inserted.code, inserted);
          coursesCreated += 1;
        }
      }
    }

    // Find active scenario to auto-include newly imported teaching groups
    const [activeScenario] = await db
      .select()
      .from(scenarios)
      .where(
        and(
          eq(scenarios.semesterId, body.semesterId),
          eq(scenarios.userId, userId),
          eq(scenarios.isActive, true),
        ),
      )
      .limit(1);

    const groupCache = new Map<string, string>();
    let sessionsImported = 0;

    for (const s of filteredSessions) {
      const courseRow = courseByCode.get(s.courseCode);
      if (!courseRow) continue;

      const groupKey = `${courseRow.id}:${s.componentSlot}:${s.groupName}`;
      let groupId = groupCache.get(groupKey);

      if (!groupId) {
        const existingGroups = await db
          .select()
          .from(teachingGroups)
          .where(eq(teachingGroups.courseId, courseRow.id));

        const matchedGroup = existingGroups.find(
          (g) => g.componentSlot === s.componentSlot && g.name === s.groupName,
        );

        if (matchedGroup) {
          groupId = matchedGroup.id;
        } else {
          const [createdGroup] = await db
            .insert(teachingGroups)
            .values({
              courseId: courseRow.id,
              name: s.groupName,
              activityType: s.activityType,
              isRequiredComponent: true,
              componentSlot: s.componentSlot,
              sourceType: "ics_import",
              sourceRef: uploadSourceRef,
            })
            .returning();

          if (createdGroup) {
            groupId = createdGroup.id;
            if (activeScenario) {
              await db
                .insert(scenarioSelections)
                .values({
                  scenarioId: activeScenario.id,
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

      await db.insert(teachingSessions).values({
        teachingGroupId: groupId,
        courseId: courseRow.id,
        title: s.title,
        activityType: s.activityType,
        startAt: new Date(s.startAt),
        endAt: new Date(s.endAt),
        campus: s.campus,
        building: s.building,
        room: s.room,
        isOnline: s.isOnline,
        isCancelled: s.isCancelled,
        externalUid: s.recurrenceKey,
        contentHash: s.contentHash,
        sourceType: "ics_import",
        lastSyncedAt: syncedAt,
      });
      sessionsImported += 1;
    }

    return reply.code(201).send({
      dryRun: false,
      coursesCreated,
      sessionsImported,
      warnings: parsed.warnings,
    });
  });
}
