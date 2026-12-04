import { and, count, desc, eq, gte, gt, ilike, isNotNull, or, sql } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  auditLogs,
  authSessions,
  calendarFeeds,
  courses,
  feedSyncRuns,
  platformAnnouncements,
  semesters,
  teachingSessions,
  users,
  type Database,
} from "@uef-planner/db";
import { createRequireAdmin, toAuthenticatedUser, writeAuditLog } from "../auth.js";

const AdminUsersQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  role: z.enum(["student", "admin"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

const UserIdParamsSchema = z.object({
  userId: z.string().uuid(),
});

const UpdateAdminUserBodySchema = z
  .object({
    role: z.enum(["student", "admin"]).optional(),
    accountStatus: z.enum(["active", "suspended"]).optional(),
  })
  .refine((v) => v.role !== undefined || v.accountStatus !== undefined, {
    message: "At least one of role or accountStatus must be provided.",
  });

const AnnouncementIdParamsSchema = z.object({
  id: z.string().uuid(),
});

const CreateAnnouncementBodySchema = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(2000),
  severity: z.enum(["info", "warning", "maintenance"]).optional().default("info"),
  isActive: z.boolean().optional().default(true),
});

const UpdateAnnouncementBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  body: z.string().trim().min(1).max(2000).optional(),
  severity: z.enum(["info", "warning", "maintenance"]).optional(),
  isActive: z.boolean().optional(),
});

export interface AdminRoutesDeps {
  db: Database;
}

function mapAnnouncementRow(row: typeof platformAnnouncements.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    severity: row.severity,
    isActive: row.isActive,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function registerAdminRoutes(app: FastifyInstance, deps: AdminRoutesDeps) {
  const { db } = deps;
  const requireAdmin = createRequireAdmin(db);

  app.get("/api/admin/overview", { preHandler: requireAdmin }, async () => {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
    fourteenDaysAgo.setUTCHours(0, 0, 0, 0);

    const [
      totalUsersRow,
      verifiedUsersRow,
      suspendedUsersRow,
      activeUsers7dRow,
      activeSessionsRow,
      totalSemestersRow,
      totalCoursesRow,
      totalSessionsRow,
      totalFeedsRow,
      feedSyncRows,
      regByDayRows,
      institutionRows,
    ] = await Promise.all([
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(users).where(isNotNull(users.emailVerifiedAt)),
      db.select({ value: count() }).from(users).where(eq(users.accountStatus, "suspended")),
      db.select({ value: count() }).from(users).where(gte(users.lastLoginAt, sevenDaysAgo)),
      db.select({ value: count() }).from(authSessions).where(gt(authSessions.expiresAt, now)),
      db.select({ value: count() }).from(semesters),
      db.select({ value: count() }).from(courses),
      db.select({ value: count() }).from(teachingSessions),
      db.select({ value: count() }).from(calendarFeeds),
      db
        .select({
          status: feedSyncRuns.status,
          value: count(),
        })
        .from(feedSyncRuns)
        .groupBy(feedSyncRuns.status),
      db
        .select({
          day: sql<string>`to_char(${users.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`,
          value: count(),
        })
        .from(users)
        .where(gte(users.createdAt, fourteenDaysAgo))
        .groupBy(sql`to_char(${users.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`),
      db
        .select({
          institutionId: users.homeInstitutionId,
          value: count(),
        })
        .from(users)
        .groupBy(users.homeInstitutionId)
        .orderBy(desc(count()))
        .limit(10),
    ]);

    let syncTotal = 0;
    let syncSuccess = 0;
    let syncError = 0;
    for (const row of feedSyncRows) {
      const c = Number(row.value);
      syncTotal += c;
      if (row.status === "success" || row.status === "ok" || row.status === "completed") {
        syncSuccess += c;
      } else if (row.status === "error" || row.status === "failed") {
        syncError += c;
      }
    }

    const regCountByDay = new Map(regByDayRows.map((r) => [r.day, Number(r.value)]));
    const registrationsByDay: Array<{ date: string; count: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const isoDate = d.toISOString().slice(0, 10);
      registrationsByDay.push({
        date: isoDate,
        count: regCountByDay.get(isoDate) ?? 0,
      });
    }

    return {
      totalUsers: Number(totalUsersRow[0]?.value ?? 0),
      verifiedUsers: Number(verifiedUsersRow[0]?.value ?? 0),
      suspendedUsers: Number(suspendedUsersRow[0]?.value ?? 0),
      activeUsers7d: Number(activeUsers7dRow[0]?.value ?? 0),
      activeSessions: Number(activeSessionsRow[0]?.value ?? 0),
      totalSemesters: Number(totalSemestersRow[0]?.value ?? 0),
      totalCourses: Number(totalCoursesRow[0]?.value ?? 0),
      totalSessions: Number(totalSessionsRow[0]?.value ?? 0),
      totalFeeds: Number(totalFeedsRow[0]?.value ?? 0),
      feedSyncStats: {
        total: syncTotal,
        success: syncSuccess,
        error: syncError,
      },
      registrationsByDay,
      institutionBreakdown: institutionRows.map((r) => ({
        institutionId: r.institutionId,
        count: Number(r.value),
      })),
      systemHealth: {
        db: "ok" as const,
        uptimeSeconds: Math.floor(process.uptime()),
        nodeVersion: process.version,
      },
    };
  });

  app.get("/api/admin/users", { preHandler: requireAdmin }, async (request) => {
    const query = AdminUsersQuerySchema.parse(request.query);
    const conditions = [];

    if (query.q && query.q.length > 0) {
      const pattern = `%${query.q}%`;
      conditions.push(or(ilike(users.email, pattern), ilike(users.displayName, pattern)));
    }
    if (query.role) {
      conditions.push(eq(users.role, query.role));
    }
    if (query.status) {
      conditions.push(eq(users.accountStatus, query.status));
    }

    const [userRows, courseCounts, feedCounts] = await Promise.all([
      conditions.length > 0
        ? db
            .select()
            .from(users)
            .where(and(...conditions))
            .orderBy(desc(users.createdAt))
        : db.select().from(users).orderBy(desc(users.createdAt)),
      db
        .select({ userId: courses.userId, value: count() })
        .from(courses)
        .groupBy(courses.userId),
      db
        .select({ userId: calendarFeeds.userId, value: count() })
        .from(calendarFeeds)
        .groupBy(calendarFeeds.userId),
    ]);

    const courseCountMap = new Map(courseCounts.map((r) => [r.userId, Number(r.value)]));
    const feedCountMap = new Map(feedCounts.map((r) => [r.userId, Number(r.value)]));

    return {
      total: userRows.length,
      users: userRows.map((u) => ({
        ...toAuthenticatedUser(u),
        coursesCount: courseCountMap.get(u.id) ?? 0,
        feedsCount: feedCountMap.get(u.id) ?? 0,
      })),
    };
  });

  app.patch("/api/admin/users/:userId", { preHandler: requireAdmin }, async (request, reply) => {
    const { userId } = UserIdParamsSchema.parse(request.params);
    const body = UpdateAdminUserBodySchema.parse(request.body);
    const actor = request.authUser!;

    if (userId === actor.id && (body.role === "student" || body.accountStatus === "suspended")) {
      return reply.code(400).send({
        error: "SelfModificationNotAllowed",
        message: "Administrators cannot demote or suspend their own account.",
      });
    }

    const updateValues: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (body.role !== undefined) updateValues.role = body.role;
    if (body.accountStatus !== undefined) updateValues.accountStatus = body.accountStatus;

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "NotFound", message: "User not found." });
    }

    if (body.accountStatus === "suspended") {
      await db.delete(authSessions).where(eq(authSessions.userId, userId));
    }

    await writeAuditLog(db, {
      actorUserId: actor.id,
      action: "admin.user_updated",
      targetType: "user",
      targetId: userId,
      metadata: {
        role: body.role,
        accountStatus: body.accountStatus,
      },
      ipAddress: request.ip ?? null,
    });

    return reply.send({ user: toAuthenticatedUser(updated) });
  });

  app.get("/api/admin/activity", { preHandler: requireAdmin }, async () => {
    const [recentAuditRows, recentSyncRows] = await Promise.all([
      db
        .select({
          log: auditLogs,
          actorEmail: users.email,
          actorDisplayName: users.displayName,
        })
        .from(auditLogs)
        .leftJoin(users, eq(auditLogs.actorUserId, users.id))
        .orderBy(desc(auditLogs.createdAt))
        .limit(50),
      db
        .select({
          run: feedSyncRuns,
          feedLabel: calendarFeeds.label,
          feedProvider: calendarFeeds.provider,
        })
        .from(feedSyncRuns)
        .leftJoin(calendarFeeds, eq(feedSyncRuns.feedId, calendarFeeds.id))
        .orderBy(desc(feedSyncRuns.startedAt))
        .limit(30),
    ]);

    return {
      auditLogs: recentAuditRows.map((r) => ({
        id: r.log.id,
        actorUserId: r.log.actorUserId,
        actorEmail: r.actorEmail ?? null,
        actorDisplayName: r.actorDisplayName ?? null,
        action: r.log.action,
        targetType: r.log.targetType,
        targetId: r.log.targetId,
        metadata: r.log.metadataJson ?? {},
        ipAddress: r.log.ipAddress,
        createdAt: r.log.createdAt.toISOString(),
      })),
      feedSyncRuns: recentSyncRows.map((r) => ({
        id: r.run.id,
        feedId: r.run.feedId,
        feedLabel: r.feedLabel ?? null,
        feedProvider: r.feedProvider ?? null,
        startedAt: r.run.startedAt.toISOString(),
        finishedAt: r.run.finishedAt ? r.run.finishedAt.toISOString() : null,
        status: r.run.status,
        eventsAdded: r.run.eventsAdded,
        eventsUpdated: r.run.eventsUpdated,
        eventsCancelled: r.run.eventsCancelled,
        conflictsIntroduced: r.run.conflictsIntroduced,
      })),
    };
  });

  app.get("/api/admin/announcements", { preHandler: requireAdmin }, async () => {
    const rows = await db
      .select()
      .from(platformAnnouncements)
      .orderBy(desc(platformAnnouncements.createdAt));

    return {
      announcements: rows.map(mapAnnouncementRow),
    };
  });

  app.post("/api/admin/announcements", { preHandler: requireAdmin }, async (request, reply) => {
    const body = CreateAnnouncementBodySchema.parse(request.body);
    const actor = request.authUser!;

    const [created] = await db
      .insert(platformAnnouncements)
      .values({
        title: body.title,
        body: body.body,
        severity: body.severity,
        isActive: body.isActive,
        createdByUserId: actor.id,
      })
      .returning();

    if (!created) {
      return reply
        .code(500)
        .send({ error: "InternalError", message: "Failed to create announcement." });
    }

    await writeAuditLog(db, {
      actorUserId: actor.id,
      action: "admin.announcement_created",
      targetType: "platform_announcement",
      targetId: created.id,
      metadata: { title: created.title, severity: created.severity, isActive: created.isActive },
      ipAddress: request.ip ?? null,
    });

    return reply.code(201).send({ announcement: mapAnnouncementRow(created) });
  });

  app.patch(
    "/api/admin/announcements/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = AnnouncementIdParamsSchema.parse(request.params);
      const body = UpdateAnnouncementBodySchema.parse(request.body);
      const actor = request.authUser!;

      const updateValues: Partial<typeof platformAnnouncements.$inferInsert> = {
        updatedAt: new Date(),
      };
      if (body.title !== undefined) updateValues.title = body.title;
      if (body.body !== undefined) updateValues.body = body.body;
      if (body.severity !== undefined) updateValues.severity = body.severity;
      if (body.isActive !== undefined) updateValues.isActive = body.isActive;

      const [updated] = await db
        .update(platformAnnouncements)
        .set(updateValues)
        .where(eq(platformAnnouncements.id, id))
        .returning();

      if (!updated) {
        return reply.code(404).send({ error: "NotFound", message: "Announcement not found." });
      }

      await writeAuditLog(db, {
        actorUserId: actor.id,
        action: "admin.announcement_updated",
        targetType: "platform_announcement",
        targetId: updated.id,
        metadata: { title: updated.title, severity: updated.severity, isActive: updated.isActive },
        ipAddress: request.ip ?? null,
      });

      return reply.send({ announcement: mapAnnouncementRow(updated) });
    },
  );

  app.delete(
    "/api/admin/announcements/:id",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id } = AnnouncementIdParamsSchema.parse(request.params);
      const actor = request.authUser!;

      const deleted = await db
        .delete(platformAnnouncements)
        .where(eq(platformAnnouncements.id, id))
        .returning({ id: platformAnnouncements.id, title: platformAnnouncements.title });

      const removed = deleted[0];
      if (!removed) {
        return reply.code(404).send({ error: "NotFound", message: "Announcement not found." });
      }

      await writeAuditLog(db, {
        actorUserId: actor.id,
        action: "admin.announcement_deleted",
        targetType: "platform_announcement",
        targetId: removed.id,
        metadata: { title: removed.title },
        ipAddress: request.ip ?? null,
      });

      return reply.send({ ok: true, id: removed.id });
    },
  );
}
