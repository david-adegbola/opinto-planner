import { and, desc, eq } from "drizzle-orm";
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
  icsContent: z.string().min(10).max(5 * 1024 * 1024),
  provider: CalendarFeedProviderSchema.optional().default("uef_lukkarikone"),
  dryRun: z.boolean().optional().default(false),
  selectedCourseCodes: z.array(z.string().trim().min(1).max(64)).max(200).optional(),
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
    const effectiveProvider =
      body.provider ?? detectedInst?.defaultFeedProvider ?? "generic_ics";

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
          err instanceof Error
            ? err.message
            : "Could not fetch or parse this calendar feed URL.",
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

    const deleted = await db
      .delete(calendarFeeds)
      .where(and(eq(calendarFeeds.id, feedId), eq(calendarFeeds.userId, userId)))
      .returning({ id: calendarFeeds.id });

    if (deleted.length === 0) {
      return reply.code(404).send({ error: "NotFound", message: "Calendar feed not found." });
    }

    return { ok: true, id: feedId };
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

    let parsed;
    try {
      parsed = adapter.parseIcs(body.icsContent, {
        institutionId: effectiveInstitutionId,
        provider: body.provider,
        sourceType: "ics_import",
        sourceRef: `ics-upload:${body.provider}`,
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
              sourceRef: `ics-upload:${body.provider}`,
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
