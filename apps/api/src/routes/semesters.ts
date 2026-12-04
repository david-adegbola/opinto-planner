import { and, desc, eq, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  calendarFeeds,
  courses,
  notifications,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
  type Database,
} from "@uef-planner/db";
import {
  AcademicTermSchema,
  PeriodDefinitionSchema,
  getInstitutionById,
} from "@uef-planner/domain";
import { evaluateScenario } from "@uef-planner/scheduling-engine";
import { createRequireAuth } from "../auth.js";
import type { ApiConfig } from "../config.js";
import {
  mapCourseRow,
  mapFeedRowMasked,
  mapGroupRow,
  mapNotificationRow,
  mapScenarioRow,
  mapSemesterRow,
  mapSessionRow,
} from "../mappers.js";

const CreateSemesterBodySchema = z.object({
  name: z.string().min(1).max(120),
  academicYear: z.string().min(4).max(32),
  term: AcademicTermSchema,
  institutionId: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .transform((v) => v.toLowerCase())
    .refine((id) => Boolean(getInstitutionById(id)), {
      message: "Unknown Finnish higher education institution ID.",
    })
    .optional(),
  targetEcts: z.number().positive().max(120).optional().default(30),
  periods: z.array(PeriodDefinitionSchema).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const SemesterIdParamsSchema = z.object({
  semesterId: z.string().uuid(),
});

const OverviewQuerySchema = z.object({
  scenarioId: z.string().uuid().optional(),
});

export interface SemesterRoutesDeps {
  db: Database;
  config: ApiConfig;
}

export async function registerSemesterRoutes(app: FastifyInstance, deps: SemesterRoutesDeps) {
  const { db, config } = deps;
  const requireAuth = createRequireAuth(db);

  app.get("/api/semesters", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const rows = await db
      .select()
      .from(semesters)
      .where(eq(semesters.userId, userId))
      .orderBy(desc(semesters.createdAt));

    return { semesters: rows.map(mapSemesterRow) };
  });

  app.post("/api/semesters", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const body = CreateSemesterBodySchema.parse(request.body);

    const [created] = await db
      .insert(semesters)
      .values({
        userId,
        name: body.name.trim(),
        academicYear: body.academicYear.trim(),
        term: body.term,
        institutionId: body.institutionId ?? request.authUser!.homeInstitutionId ?? "uef",
        targetEcts: body.targetEcts.toFixed(1),
        periodsJson: body.periods,
        isActive: body.isActive,
        isDemo: false,
      })
      .returning();

    if (!created) {
      return reply
        .code(500)
        .send({ error: "InternalError", message: "Failed to create semester." });
    }

    // Create default baseline scenario for the new semester
    await db.insert(scenarios).values({
      semesterId: created.id,
      userId,
      name: "Current Plan",
      description: "Default baseline semester plan.",
      isActive: true,
      isBaseline: true,
    });

    return reply.code(201).send({ semester: mapSemesterRow(created) });
  });

  app.get(
    "/api/semesters/:semesterId/overview",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { semesterId } = SemesterIdParamsSchema.parse(request.params);
      const { scenarioId } = OverviewQuerySchema.parse(request.query);

      // Wave 1: Fetch semester, courses, and scenarios in parallel (1 DB round-trip instead of 3)
      const [[semesterRow], courseRows, scenarioRows] = await Promise.all([
        db
          .select()
          .from(semesters)
          .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
          .limit(1),
        db
          .select()
          .from(courses)
          .where(and(eq(courses.semesterId, semesterId), eq(courses.userId, userId))),
        db
          .select()
          .from(scenarios)
          .where(and(eq(scenarios.semesterId, semesterId), eq(scenarios.userId, userId))),
      ]);

      if (!semesterRow) {
        return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
      }

      const courseIds = courseRows.map((c) => c.id);
      const scenarioIds = scenarioRows.map((s) => s.id);

      // Wave 2: Fetch teaching groups, sessions, and scenario selections in parallel (1 DB round-trip instead of 3)
      const [groupRows, sessionRows, selectionRows] = await Promise.all([
        courseIds.length > 0
          ? db.select().from(teachingGroups).where(inArray(teachingGroups.courseId, courseIds))
          : Promise.resolve([]),
        courseIds.length > 0
          ? db.select().from(teachingSessions).where(inArray(teachingSessions.courseId, courseIds))
          : Promise.resolve([]),
        scenarioIds.length > 0
          ? db
              .select()
              .from(scenarioSelections)
              .where(inArray(scenarioSelections.scenarioId, scenarioIds))
          : Promise.resolve([]),
      ]);

      const selectionsByScenario = new Map<string, Array<typeof scenarioSelections.$inferSelect>>();
      for (const sel of selectionRows) {
        const list = selectionsByScenario.get(sel.scenarioId) ?? [];
        list.push(sel);
        selectionsByScenario.set(sel.scenarioId, list);
      }

      const mappedSemester = mapSemesterRow(semesterRow);
      const mappedCourses = courseRows.map(mapCourseRow);
      const mappedGroups = groupRows.map(mapGroupRow);
      const mappedSessions = sessionRows.map(mapSessionRow);
      const mappedScenarios = scenarioRows.map((s) =>
        mapScenarioRow(s, selectionsByScenario.get(s.id) ?? []),
      );

      const activeScenario =
        (scenarioId ? mappedScenarios.find((s) => s.id === scenarioId) : undefined) ??
        mappedScenarios.find((s) => s.isActive) ??
        mappedScenarios[0] ??
        null;

      const evaluation = activeScenario
        ? evaluateScenario({
            scenario: activeScenario,
            courses: mappedCourses,
            teachingGroups: mappedGroups,
            sessions: mappedSessions,
            periods: mappedSemester.periods,
            targetEcts: mappedSemester.targetEcts,
          })
        : null;

      const notificationRows = await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.userId, userId), eq(notifications.semesterId, semesterId)))
        .orderBy(desc(notifications.createdAt))
        .limit(50);

      const feedRows = await db
        .select()
        .from(calendarFeeds)
        .where(and(eq(calendarFeeds.userId, userId), eq(calendarFeeds.semesterId, semesterId)))
        .orderBy(desc(calendarFeeds.createdAt));

      return {
        semester: mappedSemester,
        courses: mappedCourses,
        groups: mappedGroups,
        teachingGroups: mappedGroups,
        sessions: mappedSessions,
        scenarios: mappedScenarios,
        activeScenarioId: activeScenario?.id ?? null,
        evaluation,
        notifications: notificationRows.map(mapNotificationRow),
        feeds: feedRows.map((f) => mapFeedRowMasked(f, config.feedEncryptionKeyHex)),
      };
    },
  );
}
