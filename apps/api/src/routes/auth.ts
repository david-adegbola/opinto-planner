import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  DEMO_USER_EMAIL,
  authSessions,
  seedDemoData,
  users,
  type Database,
} from "@uef-planner/db";
import { HomeCampusSchema, getInstitutionById } from "@uef-planner/domain";
import {
  clearSessionCookie,
  createAuthRateLimiter,
  createRequireAuth,
  createSessionForUser,
  hashPassword,
  resolveAuthFromRequest,
  toAuthenticatedUser,
  verifyPassword,
} from "../auth.js";
import type { ApiConfig } from "../config.js";

const InstitutionIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .transform((v) => v.toLowerCase())
  .refine((id) => Boolean(getInstitutionById(id)), {
    message: "Unknown Finnish higher education institution ID.",
  });

const RegisterBodySchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(1).max(120),
  homeInstitutionId: InstitutionIdSchema.optional().default("uef"),
  homeCampus: HomeCampusSchema.optional().default("joensuu"),
  majorProgram: z.string().max(200).nullable().optional(),
  minorProgram: z.string().max(200).nullable().optional(),
  majorProgramme: z.string().max(200).nullable().optional(),
  minorProgramme: z.string().max(200).nullable().optional(),
});

const UpdateProfileBodySchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  homeInstitutionId: InstitutionIdSchema.optional(),
  homeCampus: HomeCampusSchema.optional(),
  majorProgram: z.string().max(200).nullable().optional(),
  minorProgram: z.string().max(200).nullable().optional(),
  majorProgramme: z.string().max(200).nullable().optional(),
  minorProgramme: z.string().max(200).nullable().optional(),
});

const LoginBodySchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});

export interface AuthRoutesDeps {
  db: Database;
  config: ApiConfig;
}

export async function registerAuthRoutes(app: FastifyInstance, deps: AuthRoutesDeps) {
  const { db, config } = deps;
  const requireAuth = createRequireAuth(db);
  const checkRateLimit = createAuthRateLimiter(30, 60_000);

  app.post("/api/auth/register", async (request, reply) => {
    if (config.enableRateLimit && !checkRateLimit(`register:${request.ip}`)) {
      return reply.code(429).send({ error: "TooManyRequests", message: "Rate limit exceeded." });
    }

    const body = RegisterBodySchema.parse(request.body);
    const normalizedEmail = body.email.trim().toLowerCase();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return reply.code(409).send({
        error: "Conflict",
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await hashPassword(body.password);
    const [created] = await db
      .insert(users)
      .values({
        email: normalizedEmail,
        passwordHash,
        displayName: body.displayName.trim(),
        homeInstitutionId: body.homeInstitutionId,
        homeCampus: body.homeCampus,
        majorProgramme: body.majorProgram ?? body.majorProgramme ?? null,
        minorProgramme: body.minorProgram ?? body.minorProgramme ?? null,
      })
      .returning();

    if (!created) {
      return reply.code(500).send({ error: "InternalError", message: "Failed to create account." });
    }

    await createSessionForUser(db, created.id, reply, config.cookieSecure);
    return reply.code(201).send({ user: toAuthenticatedUser(created) });
  });

  app.post("/api/auth/login", async (request, reply) => {
    if (config.enableRateLimit && !checkRateLimit(`login:${request.ip}`)) {
      return reply.code(429).send({ error: "TooManyRequests", message: "Rate limit exceeded." });
    }

    const body = LoginBodySchema.parse(request.body);
    const normalizedEmail = body.email.trim().toLowerCase();

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    const user = rows[0];
    if (!user) {
      return reply.code(401).send({ error: "Unauthorized", message: "Invalid email or password." });
    }

    const valid = await verifyPassword(user.passwordHash, body.password);
    if (!valid) {
      return reply.code(401).send({ error: "Unauthorized", message: "Invalid email or password." });
    }

    await createSessionForUser(db, user.id, reply, config.cookieSecure);
    return reply.send({ user: toAuthenticatedUser(user) });
  });

  app.post("/api/auth/logout", async (request, reply) => {
    const resolved = await resolveAuthFromRequest(db, request);
    if (resolved) {
      await db.delete(authSessions).where(eq(authSessions.id, resolved.sessionId));
    }
    clearSessionCookie(reply, config.cookieSecure);
    return reply.send({ ok: true });
  });

  app.get("/api/auth/me", async (request, reply) => {
    const resolved = await resolveAuthFromRequest(db, request);
    if (!resolved) {
      return reply.code(401).send({ error: "Unauthorized", message: "Not authenticated." });
    }
    return reply.send({ user: resolved.user });
  });

  app.patch("/api/auth/profile", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const body = UpdateProfileBodySchema.parse(request.body);

    const updateValues: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (body.displayName !== undefined) updateValues.displayName = body.displayName;
    if (body.homeInstitutionId !== undefined) {
      updateValues.homeInstitutionId = body.homeInstitutionId;
    }
    if (body.homeCampus !== undefined) updateValues.homeCampus = body.homeCampus;
    if (body.majorProgram !== undefined || body.majorProgramme !== undefined) {
      updateValues.majorProgramme = body.majorProgram ?? body.majorProgramme ?? null;
    }
    if (body.minorProgram !== undefined || body.minorProgramme !== undefined) {
      updateValues.minorProgramme = body.minorProgram ?? body.minorProgramme ?? null;
    }

    const [updated] = await db
      .update(users)
      .set(updateValues)
      .where(eq(users.id, userId))
      .returning();

    if (!updated) {
      return reply.code(404).send({ error: "NotFound", message: "User not found." });
    }

    return reply.send({ user: toAuthenticatedUser(updated) });
  });

  app.post("/api/demo/login", async (_request, reply) => {
    let rows = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_USER_EMAIL))
      .limit(1);

    if (rows.length === 0) {
      await seedDemoData(config.databaseUrl);
      rows = await db
        .select()
        .from(users)
        .where(eq(users.email, DEMO_USER_EMAIL))
        .limit(1);
    }

    const demoUser = rows[0];
    if (!demoUser) {
      return reply
        .code(500)
        .send({ error: "DemoSeedError", message: "Failed to initialize demo account." });
    }

    await createSessionForUser(db, demoUser.id, reply, config.cookieSecure);
    return reply.send({ user: toAuthenticatedUser(demoUser) });
  });

  app.post("/api/demo/reset", { preHandler: requireAuth }, async (request, reply) => {
    if (request.authUser?.email !== DEMO_USER_EMAIL) {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Only the demo account can reset demonstration data.",
      });
    }

    await seedDemoData(config.databaseUrl);

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, DEMO_USER_EMAIL))
      .limit(1);

    const demoUser = rows[0];
    if (!demoUser) {
      return reply
        .code(500)
        .send({ error: "DemoResetError", message: "Failed to re-seed demo account." });
    }

    // Re-issue session cookie because seedDemoData recreates the demo user row
    await createSessionForUser(db, demoUser.id, reply, config.cookieSecure);
    return reply.send({ ok: true, user: toAuthenticatedUser(demoUser) });
  });
}
