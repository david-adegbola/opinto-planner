import { and, desc, eq, inArray } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  courses,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
  type Database,
} from "@uef-planner/db";
import { compareScenarios } from "@uef-planner/scheduling-engine";
import { createRequireAuth } from "../auth.js";
import {
  mapCourseRow,
  mapGroupRow,
  mapScenarioRow,
  mapSemesterRow,
  mapSessionRow,
} from "../mappers.js";

const SemesterIdParamsSchema = z.object({
  semesterId: z.string().uuid(),
});

const ScenarioIdParamsSchema = z.object({
  scenarioId: z.string().uuid(),
});

const SelectionItemSchema = z.object({
  courseId: z.string().uuid(),
  teachingGroupId: z.string().uuid(),
  isIncluded: z.boolean().default(true),
});

const CreateScenarioBodySchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(1000).nullable().optional(),
  cloneFromScenarioId: z.string().uuid().optional(),
  selections: z.array(SelectionItemSchema).optional(),
  isActive: z.boolean().optional().default(false),
});

const PatchSelectionsBodySchema = z.object({
  selections: z.array(SelectionItemSchema),
  replaceAll: z.boolean().optional().default(true),
});

const CompareQuerySchema = z.object({
  ids: z.string().min(1),
});

export interface ScenarioRoutesDeps {
  db: Database;
}

export async function registerScenarioRoutes(app: FastifyInstance, deps: ScenarioRoutesDeps) {
  const { db } = deps;
  const requireAuth = createRequireAuth(db);

  app.get(
    "/api/semesters/:semesterId/scenarios",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { semesterId } = SemesterIdParamsSchema.parse(request.params);

      const [semesterRow] = await db
        .select({ id: semesters.id })
        .from(semesters)
        .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
        .limit(1);

      if (!semesterRow) {
        return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
      }

      const scenarioRows = await db
        .select()
        .from(scenarios)
        .where(and(eq(scenarios.semesterId, semesterId), eq(scenarios.userId, userId)))
        .orderBy(desc(scenarios.isActive), desc(scenarios.createdAt));

      const ids = scenarioRows.map((s) => s.id);
      const selectionRows =
        ids.length > 0
          ? await db
              .select()
              .from(scenarioSelections)
              .where(inArray(scenarioSelections.scenarioId, ids))
          : [];

      const byScenario = new Map<string, Array<typeof scenarioSelections.$inferSelect>>();
      for (const sel of selectionRows) {
        const arr = byScenario.get(sel.scenarioId) ?? [];
        arr.push(sel);
        byScenario.set(sel.scenarioId, arr);
      }

      return {
        scenarios: scenarioRows.map((s) => mapScenarioRow(s, byScenario.get(s.id) ?? [])),
      };
    },
  );

  app.post(
    "/api/semesters/:semesterId/scenarios",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { semesterId } = SemesterIdParamsSchema.parse(request.params);
      const body = CreateScenarioBodySchema.parse(request.body);

      const [semesterRow] = await db
        .select({ id: semesters.id })
        .from(semesters)
        .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
        .limit(1);

      if (!semesterRow) {
        return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
      }

      if (body.isActive) {
        await db
          .update(scenarios)
          .set({ isActive: false, updatedAt: new Date() })
          .where(and(eq(scenarios.semesterId, semesterId), eq(scenarios.userId, userId)));
      }

      const [created] = await db
        .insert(scenarios)
        .values({
          semesterId,
          userId,
          name: body.name.trim(),
          description: body.description ?? null,
          isActive: body.isActive,
          isBaseline: false,
        })
        .returning();

      if (!created) {
        return reply.code(500).send({ error: "InternalError", message: "Failed to create scenario." });
      }

      let selectionsToInsert: Array<{
        courseId: string;
        teachingGroupId: string;
        isIncluded: boolean;
      }> = [];

      if (body.selections && body.selections.length > 0) {
        selectionsToInsert = body.selections;
      } else if (body.cloneFromScenarioId) {
        const [sourceScenario] = await db
          .select({ id: scenarios.id })
          .from(scenarios)
          .where(
            and(
              eq(scenarios.id, body.cloneFromScenarioId),
              eq(scenarios.semesterId, semesterId),
              eq(scenarios.userId, userId),
            ),
          )
          .limit(1);

        if (sourceScenario) {
          const sourceSelections = await db
            .select()
            .from(scenarioSelections)
            .where(eq(scenarioSelections.scenarioId, sourceScenario.id));

          selectionsToInsert = sourceSelections.map((s) => ({
            courseId: s.courseId,
            teachingGroupId: s.teachingGroupId,
            isIncluded: s.isIncluded,
          }));
        }
      }

      let insertedSelections: Array<typeof scenarioSelections.$inferSelect> = [];
      if (selectionsToInsert.length > 0) {
        insertedSelections = await db
          .insert(scenarioSelections)
          .values(
            selectionsToInsert.map((s) => ({
              scenarioId: created.id,
              courseId: s.courseId,
              teachingGroupId: s.teachingGroupId,
              isIncluded: s.isIncluded,
            })),
          )
          .returning();
      }

      return reply.code(201).send({
        scenario: mapScenarioRow(created, insertedSelections),
      });
    },
  );

  app.patch(
    "/api/scenarios/:scenarioId/selections",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { scenarioId } = ScenarioIdParamsSchema.parse(request.params);
      const body = PatchSelectionsBodySchema.parse(request.body);

      const [scenarioRow] = await db
        .select()
        .from(scenarios)
        .where(and(eq(scenarios.id, scenarioId), eq(scenarios.userId, userId)))
        .limit(1);

      if (!scenarioRow) {
        return reply.code(404).send({ error: "NotFound", message: "Scenario not found." });
      }

      // Verify all referenced courses belong to this user and semester
      if (body.selections.length > 0) {
        const requestedCourseIds = Array.from(new Set(body.selections.map((s) => s.courseId)));
        const ownedCourses = await db
          .select({ id: courses.id })
          .from(courses)
          .where(
            and(
              inArray(courses.id, requestedCourseIds),
              eq(courses.userId, userId),
              eq(courses.semesterId, scenarioRow.semesterId),
            ),
          );

        if (ownedCourses.length !== requestedCourseIds.length) {
          return reply.code(400).send({
            error: "InvalidSelection",
            message: "One or more courses do not belong to this semester.",
          });
        }
      }

      if (body.replaceAll) {
        await db.delete(scenarioSelections).where(eq(scenarioSelections.scenarioId, scenarioId));
        if (body.selections.length > 0) {
          await db.insert(scenarioSelections).values(
            body.selections.map((s) => ({
              scenarioId,
              courseId: s.courseId,
              teachingGroupId: s.teachingGroupId,
              isIncluded: s.isIncluded,
            })),
          );
        }
      } else {
        for (const s of body.selections) {
          await db
            .insert(scenarioSelections)
            .values({
              scenarioId,
              courseId: s.courseId,
              teachingGroupId: s.teachingGroupId,
              isIncluded: s.isIncluded,
            })
            .onConflictDoUpdate({
              target: [
                scenarioSelections.scenarioId,
                scenarioSelections.courseId,
                scenarioSelections.teachingGroupId,
              ],
              set: { isIncluded: s.isIncluded },
            });
        }
      }

      await db
        .update(scenarios)
        .set({ updatedAt: new Date() })
        .where(eq(scenarios.id, scenarioId));

      const updatedSelections = await db
        .select()
        .from(scenarioSelections)
        .where(eq(scenarioSelections.scenarioId, scenarioId));

      return {
        scenario: mapScenarioRow(scenarioRow, updatedSelections),
      };
    },
  );

  app.post(
    "/api/scenarios/:scenarioId/activate",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { scenarioId } = ScenarioIdParamsSchema.parse(request.params);

      const [scenarioRow] = await db
        .select()
        .from(scenarios)
        .where(and(eq(scenarios.id, scenarioId), eq(scenarios.userId, userId)))
        .limit(1);

      if (!scenarioRow) {
        return reply.code(404).send({ error: "NotFound", message: "Scenario not found." });
      }

      await db
        .update(scenarios)
        .set({ isActive: false, updatedAt: new Date() })
        .where(
          and(eq(scenarios.semesterId, scenarioRow.semesterId), eq(scenarios.userId, userId)),
        );

      const [activated] = await db
        .update(scenarios)
        .set({ isActive: true, updatedAt: new Date() })
        .where(eq(scenarios.id, scenarioId))
        .returning();

      const selections = await db
        .select()
        .from(scenarioSelections)
        .where(eq(scenarioSelections.scenarioId, scenarioId));

      return {
        scenario: mapScenarioRow(activated ?? scenarioRow, selections),
      };
    },
  );

  app.get(
    "/api/semesters/:semesterId/scenarios/compare",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { semesterId } = SemesterIdParamsSchema.parse(request.params);
      const { ids } = CompareQuerySchema.parse(request.query);

      const scenarioIds = ids
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean);

      if (scenarioIds.length < 2) {
        return reply.code(400).send({
          error: "BadRequest",
          message: "Provide at least two scenario IDs in `ids=id1,id2`.",
        });
      }

      const [semesterRow] = await db
        .select()
        .from(semesters)
        .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
        .limit(1);

      if (!semesterRow) {
        return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
      }

      const scenarioRows = await db
        .select()
        .from(scenarios)
        .where(
          and(
            eq(scenarios.semesterId, semesterId),
            eq(scenarios.userId, userId),
            inArray(scenarios.id, scenarioIds),
          ),
        );

      const scenarioById = new Map(scenarioRows.map((s) => [s.id, s]));
      const orderedRows = scenarioIds
        .map((id) => scenarioById.get(id))
        .filter((s): s is typeof scenarios.$inferSelect => Boolean(s));

      if (orderedRows.length < 2) {
        return reply.code(404).send({
          error: "NotFound",
          message: "One or more requested scenarios were not found.",
        });
      }

      const baseRow = orderedRows.find((s) => s.isBaseline) ?? orderedRows[0]!;
      const candidateRows = orderedRows.filter((s) => s.id !== baseRow.id);

      const selectionRows = await db
        .select()
        .from(scenarioSelections)
        .where(
          inArray(
            scenarioSelections.scenarioId,
            orderedRows.map((s) => s.id),
          ),
        );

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

      const mappedSemester = mapSemesterRow(semesterRow);
      const mappedCourses = courseRows.map(mapCourseRow);
      const mappedGroups = groupRows.map(mapGroupRow);
      const mappedSessions = sessionRows.map(mapSessionRow);

      const baseScenario = mapScenarioRow(
        baseRow,
        selectionRows.filter((s) => s.scenarioId === baseRow.id),
      );

      const comparisons = candidateRows.map((candRow) => {
        const candScenario = mapScenarioRow(
          candRow,
          selectionRows.filter((s) => s.scenarioId === candRow.id),
        );
        return compareScenarios(
          {
            scenario: baseScenario,
            courses: mappedCourses,
            teachingGroups: mappedGroups,
            sessions: mappedSessions,
            periods: mappedSemester.periods,
            targetEcts: mappedSemester.targetEcts,
          },
          {
            scenario: candScenario,
            courses: mappedCourses,
            teachingGroups: mappedGroups,
            sessions: mappedSessions,
            periods: mappedSemester.periods,
            targetEcts: mappedSemester.targetEcts,
          },
        );
      });

      return { comparison: comparisons[0], comparisons };
    },
  );
}
