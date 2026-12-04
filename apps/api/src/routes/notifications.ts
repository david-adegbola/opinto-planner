import { and, desc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { notifications, type Database } from "@uef-planner/db";
import { createRequireAuth } from "../auth.js";
import { mapNotificationRow } from "../mappers.js";

const NotificationsQuerySchema = z.object({
  semesterId: z.string().uuid().optional(),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

const NotificationIdParamsSchema = z.object({
  id: z.string().uuid(),
});

export interface NotificationRoutesDeps {
  db: Database;
}

export async function registerNotificationRoutes(
  app: FastifyInstance,
  deps: NotificationRoutesDeps,
) {
  const { db } = deps;
  const requireAuth = createRequireAuth(db);

  app.get("/api/notifications", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const query = NotificationsQuerySchema.parse(request.query);

    const conditions = [eq(notifications.userId, userId)];
    if (query.semesterId) {
      conditions.push(eq(notifications.semesterId, query.semesterId));
    }
    if (query.unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    const rows = await db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(100);

    return { notifications: rows.map(mapNotificationRow) };
  });

  app.patch("/api/notifications/:id/read", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const { id } = NotificationIdParamsSchema.parse(request.params);

    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "NotFound", message: "Notification not found." });
    }

    return { notification: mapNotificationRow(updated) };
  });
}
