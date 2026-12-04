import { and, eq, inArray } from "drizzle-orm";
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
import {
  ActivityTypeSchema,
  AttendancePolicySchema,
  AvailabilityFlagSchema,
  CampusSchema,
  CourseRoleSchema,
  SourceTypeSchema,
  AcademicPeriodIdSchema,
  getInstitutionById,
} from "@uef-planner/domain";
import { createRequireAuth } from "../auth.js";
import { mapCourseRow, mapGroupRow, mapSessionRow } from "../mappers.js";

const SemesterIdParamsSchema = z.object({
  semesterId: z.string().uuid(),
});

const CourseIdParamsSchema = z.object({
  courseId: z.string().uuid(),
});

const GroupIdParamsSchema = z.object({
  groupId: z.string().uuid(),
});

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

const CreateCourseBodySchema = z.object({
  code: z.string().min(1).max(32),
  title: z.string().min(1).max(200),
  ects: z.number().nonnegative().max(60),
  role: CourseRoleSchema.optional().default("major"),
  institutionId: OptionalInstitutionIdSchema,
  programmeName: z.string().max(200).nullable().optional(),
  periodTags: z.array(AcademicPeriodIdSchema).optional().default([]),
  campus: CampusSchema.optional().default("joensuu"),
  colourToken: z.string().max(32).nullable().optional(),
  description: z.string().max(2000).nullable().optional(),
  assessmentInfo: z.string().max(1000).nullable().optional(),
  coordinatorName: z.string().max(120).nullable().optional(),
  coordinatorEmail: z.string().email().max(200).nullable().optional(),
  attendancePolicy: AttendancePolicySchema.optional().default("unknown"),
  attendancePolicySource: SourceTypeSchema.optional().default("manual"),
  recordingsAvailable: AvailabilityFlagSchema.optional().default("unknown"),
  recordingsSource: SourceTypeSchema.optional().default("manual"),
  remoteAvailable: AvailabilityFlagSchema.optional().default("unknown"),
  remoteSource: SourceTypeSchema.optional().default("manual"),
  sourceType: SourceTypeSchema.optional().default("manual"),
  sourceRef: z.string().max(255).nullable().optional(),
});

const UpdateCourseBodySchema = CreateCourseBodySchema.partial();

const SessionInputSchema = z
  .object({
    title: z.string().min(1).max(200),
    activityType: ActivityTypeSchema.optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    campus: CampusSchema.optional().default("joensuu"),
    building: z.string().max(100).nullable().optional(),
    room: z.string().max(64).nullable().optional(),
    isOnline: z.boolean().optional().default(false),
    isCancelled: z.boolean().optional().default(false),
  })
  .refine((s) => Date.parse(s.endAt) > Date.parse(s.startAt), {
    message: "Session endAt must be strictly after startAt",
    path: ["endAt"],
  });

const CreateGroupBodySchema = z.object({
  name: z.string().min(1).max(120),
  groupCode: z.string().max(32).nullable().optional(),
  activityType: ActivityTypeSchema,
  isRequiredComponent: z.boolean().optional().default(true),
  componentSlot: z.string().min(1).max(64),
  sourceType: SourceTypeSchema.optional().default("manual"),
  sourceRef: z.string().max(255).nullable().optional(),
  includeInActiveScenario: z.boolean().optional().default(false),
  sessions: z.array(SessionInputSchema).optional().default([]),
});

const UpdateGroupBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  groupCode: z.string().max(32).nullable().optional(),
  activityType: ActivityTypeSchema.optional(),
  isRequiredComponent: z.boolean().optional(),
  componentSlot: z.string().min(1).max(64).optional(),
  sessions: z.array(SessionInputSchema).optional(),
});

export interface CourseRoutesDeps {
  db: Database;
}

export async function registerCourseRoutes(app: FastifyInstance, deps: CourseRoutesDeps) {
  const { db } = deps;
  const requireAuth = createRequireAuth(db);

  app.get(
    "/api/semesters/:semesterId/courses",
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

      return {
        courses: courseRows.map(mapCourseRow),
        groups: groupRows.map(mapGroupRow),
        sessions: sessionRows.map(mapSessionRow),
      };
    },
  );

  app.post(
    "/api/semesters/:semesterId/courses",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { semesterId } = SemesterIdParamsSchema.parse(request.params);
      const body = CreateCourseBodySchema.parse(request.body);

      const [semesterRow] = await db
        .select({ id: semesters.id })
        .from(semesters)
        .where(and(eq(semesters.id, semesterId), eq(semesters.userId, userId)))
        .limit(1);

      if (!semesterRow) {
        return reply.code(404).send({ error: "NotFound", message: "Semester not found." });
      }

      const [created] = await db
        .insert(courses)
        .values({
          semesterId,
          userId,
          code: body.code.trim(),
          title: body.title.trim(),
          ects: body.ects.toFixed(1),
          role: body.role,
          institutionId: body.institutionId ?? null,
          programmeName: body.programmeName ?? null,
          periodTags: body.periodTags,
          campus: body.campus,
          colourToken: body.colourToken ?? null,
          description: body.description ?? null,
          assessmentInfo: body.assessmentInfo ?? null,
          coordinatorName: body.coordinatorName ?? null,
          coordinatorEmail: body.coordinatorEmail ?? null,
          attendancePolicy: body.attendancePolicy,
          attendancePolicySource: body.attendancePolicySource,
          recordingsAvailable: body.recordingsAvailable,
          recordingsSource: body.recordingsSource,
          remoteAvailable: body.remoteAvailable,
          remoteSource: body.remoteSource,
          sourceType: body.sourceType,
          sourceRef: body.sourceRef ?? null,
          isDemo: false,
        })
        .returning();

      if (!created) {
        return reply
          .code(500)
          .send({ error: "InternalError", message: "Failed to create course." });
      }

      return reply.code(201).send({ course: mapCourseRow(created) });
    },
  );

  app.patch("/api/courses/:courseId", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { courseId } = CourseIdParamsSchema.parse(request.params);
    const body = UpdateCourseBodySchema.parse(request.body);

    const updateValues: Partial<typeof courses.$inferInsert> = {};
    if (body.code !== undefined) updateValues.code = body.code.trim();
    if (body.title !== undefined) updateValues.title = body.title.trim();
    if (body.ects !== undefined) updateValues.ects = body.ects.toFixed(1);
    if (body.role !== undefined) updateValues.role = body.role;
    if (body.institutionId !== undefined) updateValues.institutionId = body.institutionId;
    if (body.programmeName !== undefined) updateValues.programmeName = body.programmeName;
    if (body.periodTags !== undefined) updateValues.periodTags = body.periodTags;
    if (body.campus !== undefined) updateValues.campus = body.campus;
    if (body.colourToken !== undefined) updateValues.colourToken = body.colourToken;
    if (body.description !== undefined) updateValues.description = body.description;
    if (body.assessmentInfo !== undefined) updateValues.assessmentInfo = body.assessmentInfo;
    if (body.coordinatorName !== undefined) updateValues.coordinatorName = body.coordinatorName;
    if (body.coordinatorEmail !== undefined) updateValues.coordinatorEmail = body.coordinatorEmail;
    if (body.attendancePolicy !== undefined) updateValues.attendancePolicy = body.attendancePolicy;
    if (body.attendancePolicySource !== undefined)
      updateValues.attendancePolicySource = body.attendancePolicySource;
    if (body.recordingsAvailable !== undefined)
      updateValues.recordingsAvailable = body.recordingsAvailable;
    if (body.recordingsSource !== undefined) updateValues.recordingsSource = body.recordingsSource;
    if (body.remoteAvailable !== undefined) updateValues.remoteAvailable = body.remoteAvailable;
    if (body.remoteSource !== undefined) updateValues.remoteSource = body.remoteSource;

    const [updated] = await db
      .update(courses)
      .set(updateValues)
      .where(and(eq(courses.id, courseId), eq(courses.userId, userId)))
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "NotFound", message: "Course not found." });
    }

    return { course: mapCourseRow(updated) };
  });

  app.delete("/api/courses/:courseId", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { courseId } = CourseIdParamsSchema.parse(request.params);

    const deleted = await db
      .delete(courses)
      .where(and(eq(courses.id, courseId), eq(courses.userId, userId)))
      .returning({ id: courses.id });

    if (deleted.length === 0) {
      return reply.code(404).send({ error: "NotFound", message: "Course not found." });
    }

    return { ok: true, id: courseId };
  });

  app.post("/api/courses/:courseId/groups", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { courseId } = CourseIdParamsSchema.parse(request.params);
    const body = CreateGroupBodySchema.parse(request.body);

    const [courseRow] = await db
      .select()
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.userId, userId)))
      .limit(1);

    if (!courseRow) {
      return reply.code(404).send({ error: "NotFound", message: "Course not found." });
    }

    const [group] = await db
      .insert(teachingGroups)
      .values({
        courseId,
        name: body.name.trim(),
        groupCode: body.groupCode ?? null,
        activityType: body.activityType,
        isRequiredComponent: body.isRequiredComponent,
        componentSlot: body.componentSlot.trim(),
        sourceType: body.sourceType,
        sourceRef: body.sourceRef ?? null,
      })
      .returning();

    if (!group) {
      return reply.code(500).send({ error: "InternalError", message: "Failed to create group." });
    }

    let insertedSessions: Array<typeof teachingSessions.$inferSelect> = [];
    if (body.sessions.length > 0) {
      insertedSessions = await db
        .insert(teachingSessions)
        .values(
          body.sessions.map((s) => ({
            teachingGroupId: group.id,
            courseId,
            title: s.title.trim(),
            activityType: s.activityType ?? body.activityType,
            startAt: new Date(s.startAt),
            endAt: new Date(s.endAt),
            campus: s.campus,
            building: s.building ?? null,
            room: s.room ?? null,
            isOnline: s.isOnline,
            isCancelled: s.isCancelled,
            sourceType: body.sourceType,
          })),
        )
        .returning();
    }

    if (body.includeInActiveScenario) {
      const [activeScenario] = await db
        .select()
        .from(scenarios)
        .where(
          and(
            eq(scenarios.semesterId, courseRow.semesterId),
            eq(scenarios.userId, userId),
            eq(scenarios.isActive, true),
          ),
        )
        .limit(1);

      if (activeScenario) {
        await db
          .insert(scenarioSelections)
          .values({
            scenarioId: activeScenario.id,
            courseId,
            teachingGroupId: group.id,
            isIncluded: true,
          })
          .onConflictDoNothing();
      }
    }

    return reply.code(201).send({
      group: mapGroupRow(group),
      sessions: insertedSessions.map(mapSessionRow),
    });
  });

  app.patch("/api/groups/:groupId", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { groupId } = GroupIdParamsSchema.parse(request.params);
    const body = UpdateGroupBodySchema.parse(request.body);

    const rows = await db
      .select({
        group: teachingGroups,
        course: courses,
      })
      .from(teachingGroups)
      .innerJoin(courses, eq(teachingGroups.courseId, courses.id))
      .where(and(eq(teachingGroups.id, groupId), eq(courses.userId, userId)))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return reply.code(404).send({ error: "NotFound", message: "Teaching group not found." });
    }

    const updateValues: Partial<typeof teachingGroups.$inferInsert> = {};
    if (body.name !== undefined) updateValues.name = body.name.trim();
    if (body.groupCode !== undefined) updateValues.groupCode = body.groupCode;
    if (body.activityType !== undefined) updateValues.activityType = body.activityType;
    if (body.isRequiredComponent !== undefined)
      updateValues.isRequiredComponent = body.isRequiredComponent;
    if (body.componentSlot !== undefined) updateValues.componentSlot = body.componentSlot.trim();

    let updatedGroup = existing.group;
    if (Object.keys(updateValues).length > 0) {
      const [row] = await db
        .update(teachingGroups)
        .set(updateValues)
        .where(eq(teachingGroups.id, groupId))
        .returning();
      if (row) updatedGroup = row;
    }

    let updatedSessions: Array<typeof teachingSessions.$inferSelect> | undefined;
    if (body.sessions !== undefined) {
      await db.delete(teachingSessions).where(eq(teachingSessions.teachingGroupId, groupId));
      if (body.sessions.length > 0) {
        updatedSessions = await db
          .insert(teachingSessions)
          .values(
            body.sessions.map((s) => ({
              teachingGroupId: groupId,
              courseId: existing.course.id,
              title: s.title.trim(),
              activityType: s.activityType ?? updatedGroup.activityType,
              startAt: new Date(s.startAt),
              endAt: new Date(s.endAt),
              campus: s.campus,
              building: s.building ?? null,
              room: s.room ?? null,
              isOnline: s.isOnline,
              isCancelled: s.isCancelled,
              sourceType: updatedGroup.sourceType,
            })),
          )
          .returning();
      } else {
        updatedSessions = [];
      }
    }

    return {
      group: mapGroupRow(updatedGroup),
      ...(updatedSessions !== undefined ? { sessions: updatedSessions.map(mapSessionRow) } : {}),
    };
  });
}
