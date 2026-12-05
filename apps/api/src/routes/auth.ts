import crypto from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, ne } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  DEMO_USER_EMAIL,
  authSessions,
  authTokens,
  calendarFeeds,
  consentRecords,
  courses,
  notifications,
  platformAnnouncements,
  scenarios,
  scenarioSelections,
  seedDemoData,
  semesters,
  teachingGroups,
  teachingSessions,
  users,
  type Database,
} from "@uef-planner/db";
import { HomeCampusSchema, getInstitutionById } from "@uef-planner/domain";
import {
  clearSessionCookie,
  createAuthRateLimiter,
  createRequireAuth,
  createSessionForUser,
  extractRequestMeta,
  hashPassword,
  hashSessionToken,
  resolveAuthFromRequest,
  toAuthenticatedUser,
  verifyPassword,
  writeAuditLog,
} from "../auth.js";
import type { ApiConfig } from "../config.js";
import { ConsoleEmailSender, type EmailSender } from "../email.js";
import {
  mapCourseRow,
  mapFeedRowMasked,
  mapGroupRow,
  mapNotificationRow,
  mapScenarioRow,
  mapSemesterRow,
  mapSessionRow,
} from "../mappers.js";

const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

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
  acceptedTerms: z.boolean().optional().default(true),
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

const VerifyEmailConfirmBodySchema = z.object({
  token: z.string().min(10).max(256),
});

const PasswordResetRequestBodySchema = z.object({
  email: z.string().email().max(255),
});

const PasswordResetConfirmBodySchema = z.object({
  token: z.string().min(10).max(256),
  newPassword: z.string().min(8).max(128),
});

const ChangePasswordBodySchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

const SessionIdParamsSchema = z.object({
  sessionId: z.string().uuid(),
});

const DeleteAccountBodySchema = z.object({
  password: z.string().min(1).max(128),
});

const ConsentBodySchema = z.object({
  consentVersion: z.string().trim().min(1).max(64),
  preferences: z.boolean().optional().default(false),
  analytics: z.boolean().optional().default(false),
});

export interface AuthRoutesDeps {
  db: Database;
  config: ApiConfig;
  emailSender?: EmailSender;
}

async function createOneTimeToken(
  db: Database,
  userId: string,
  purpose: "email_verification" | "password_reset",
  ttlMs: number,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMs);

  await db.insert(authTokens).values({
    userId,
    purpose,
    tokenHash,
    expiresAt,
  });

  return { rawToken, expiresAt };
}

export async function registerAuthRoutes(app: FastifyInstance, deps: AuthRoutesDeps) {
  const { db, config } = deps;
  const emailSender = deps.emailSender ?? new ConsoleEmailSender();
  const requireAuth = createRequireAuth(db);
  const checkRateLimit = createAuthRateLimiter(30, 60_000);

  app.post("/api/auth/register", async (request, reply) => {
    if (config.enableRateLimit && !checkRateLimit(`register:${request.ip}`)) {
      return reply.code(429).send({ error: "TooManyRequests", message: "Rate limit exceeded." });
    }

    const body = RegisterBodySchema.parse(request.body);
    if (!body.acceptedTerms) {
      return reply.code(400).send({
        error: "TermsNotAccepted",
        message: "You must accept the terms of service to create an account.",
      });
    }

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
    const now = new Date();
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
        lastLoginAt: now,
      })
      .returning();

    if (!created) {
      return reply.code(500).send({ error: "InternalError", message: "Failed to create account." });
    }

    // Bootstrap a default active semester + baseline scenario so onboarding/feeds work immediately
    const [defaultSemester] = await db
      .insert(semesters)
      .values({
        userId: created.id,
        institutionId: created.homeInstitutionId,
        name: "Autumn 2026",
        academicYear: "2026-2027",
        term: "autumn",
        targetEcts: "30.0",
        periodsJson: [],
        isActive: true,
        isDemo: false,
      })
      .returning();

    if (defaultSemester) {
      await db.insert(scenarios).values({
        semesterId: defaultSemester.id,
        userId: created.id,
        name: "Current Plan",
        description: "Default baseline semester plan.",
        isActive: true,
        isBaseline: true,
      });
    }

    const { rawToken, expiresAt } = await createOneTimeToken(
      db,
      created.id,
      "email_verification",
      EMAIL_VERIFICATION_TTL_MS,
    );
    const emailResult = await emailSender.sendVerificationEmail({
      to: created.email,
      displayName: created.displayName,
      token: rawToken,
      expiresAt,
    });

    await createSessionForUser(
      db,
      created.id,
      reply,
      config.cookieSecure,
      extractRequestMeta(request),
    );

    await writeAuditLog(db, {
      actorUserId: created.id,
      action: "auth.register",
      targetType: "user",
      targetId: created.id,
      metadata: { homeInstitutionId: created.homeInstitutionId },
      ipAddress: request.ip ?? null,
    });

    return reply.code(201).send({
      user: toAuthenticatedUser(created),
      ...(emailResult.previewToken ? { verificationPreviewToken: emailResult.previewToken } : {}),
    });
  });

  app.post("/api/auth/login", async (request, reply) => {
    if (config.enableRateLimit && !checkRateLimit(`login:${request.ip}`)) {
      return reply.code(429).send({ error: "TooManyRequests", message: "Rate limit exceeded." });
    }

    const body = LoginBodySchema.parse(request.body);
    const normalizedEmail = body.email.trim().toLowerCase();

    const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);

    const user = rows[0];
    if (!user) {
      return reply.code(401).send({ error: "Unauthorized", message: "Invalid email or password." });
    }

    const valid = await verifyPassword(user.passwordHash, body.password);
    if (!valid) {
      return reply.code(401).send({ error: "Unauthorized", message: "Invalid email or password." });
    }

    if (user.accountStatus === "suspended") {
      return reply.code(403).send({
        error: "AccountSuspended",
        message: "Your account has been suspended. Please contact an administrator.",
      });
    }

    const now = new Date();
    const [updatedUser] = await db
      .update(users)
      .set({ lastLoginAt: now, updatedAt: now })
      .where(eq(users.id, user.id))
      .returning();

    await createSessionForUser(
      db,
      user.id,
      reply,
      config.cookieSecure,
      extractRequestMeta(request),
    );

    await writeAuditLog(db, {
      actorUserId: user.id,
      action: "auth.login",
      targetType: "user",
      targetId: user.id,
      ipAddress: request.ip ?? null,
    });

    return reply.send({ user: toAuthenticatedUser(updatedUser ?? user) });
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
    if (resolved.user.accountStatus === "suspended") {
      return reply.code(403).send({
        error: "AccountSuspended",
        message: "Your account has been suspended. Please contact an administrator.",
      });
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

  app.post(
    "/api/auth/verify-email/request",
    { preHandler: requireAuth },
    async (request, reply) => {
      const user = request.authUser!;
      const { rawToken, expiresAt } = await createOneTimeToken(
        db,
        user.id,
        "email_verification",
        EMAIL_VERIFICATION_TTL_MS,
      );

      const emailResult = await emailSender.sendVerificationEmail({
        to: user.email,
        displayName: user.displayName,
        token: rawToken,
        expiresAt,
      });

      return reply.send({
        ok: true,
        message: "Verification email sent.",
        ...(emailResult.previewToken ? { verificationPreviewToken: emailResult.previewToken } : {}),
      });
    },
  );

  app.post("/api/auth/verify-email/confirm", async (request, reply) => {
    const body = VerifyEmailConfirmBodySchema.parse(request.body);
    const tokenHash = hashSessionToken(body.token);
    const now = new Date();

    const rows = await db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.purpose, "email_verification"),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, now),
        ),
      )
      .limit(1);

    const tokenRow = rows[0];
    if (!tokenRow) {
      return reply.code(400).send({
        error: "InvalidToken",
        message: "Verification token is invalid or has expired.",
      });
    }

    await db.update(authTokens).set({ usedAt: now }).where(eq(authTokens.id, tokenRow.id));

    const [updatedUser] = await db
      .update(users)
      .set({ emailVerifiedAt: now, updatedAt: now })
      .where(eq(users.id, tokenRow.userId))
      .returning();

    if (!updatedUser) {
      return reply.code(404).send({ error: "NotFound", message: "User not found." });
    }

    await writeAuditLog(db, {
      actorUserId: updatedUser.id,
      action: "auth.email_verified",
      targetType: "user",
      targetId: updatedUser.id,
      ipAddress: request.ip ?? null,
    });

    return reply.send({ ok: true, user: toAuthenticatedUser(updatedUser) });
  });

  app.post("/api/auth/password-reset/request", async (request, reply) => {
    if (config.enableRateLimit && !checkRateLimit(`pwreset:${request.ip}`)) {
      return reply.code(429).send({ error: "TooManyRequests", message: "Rate limit exceeded." });
    }

    const body = PasswordResetRequestBodySchema.parse(request.body);
    const normalizedEmail = body.email.trim().toLowerCase();

    const rows = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);

    const user = rows[0];
    let resetPreviewToken: string | undefined;

    if (user && user.accountStatus !== "suspended") {
      const { rawToken, expiresAt } = await createOneTimeToken(
        db,
        user.id,
        "password_reset",
        PASSWORD_RESET_TTL_MS,
      );
      const emailResult = await emailSender.sendPasswordResetEmail({
        to: user.email,
        displayName: user.displayName,
        token: rawToken,
        expiresAt,
      });
      resetPreviewToken = emailResult.previewToken;

      await writeAuditLog(db, {
        actorUserId: user.id,
        action: "auth.password_reset_requested",
        targetType: "user",
        targetId: user.id,
        ipAddress: request.ip ?? null,
      });
    }

    return reply.send({
      ok: true,
      message: "If an account exists for this email, a reset link has been sent.",
      ...(resetPreviewToken ? { resetPreviewToken } : {}),
    });
  });

  app.post("/api/auth/password-reset/confirm", async (request, reply) => {
    const body = PasswordResetConfirmBodySchema.parse(request.body);
    const tokenHash = hashSessionToken(body.token);
    const now = new Date();

    const rows = await db
      .select()
      .from(authTokens)
      .where(
        and(
          eq(authTokens.tokenHash, tokenHash),
          eq(authTokens.purpose, "password_reset"),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, now),
        ),
      )
      .limit(1);

    const tokenRow = rows[0];
    if (!tokenRow) {
      return reply.code(400).send({
        error: "InvalidToken",
        message: "Password reset token is invalid or has expired.",
      });
    }

    const newPasswordHash = await hashPassword(body.newPassword);

    await db
      .update(users)
      .set({ passwordHash: newPasswordHash, updatedAt: now })
      .where(eq(users.id, tokenRow.userId));

    await db.update(authTokens).set({ usedAt: now }).where(eq(authTokens.id, tokenRow.id));

    // Revoke ALL existing sessions for this user
    await db.delete(authSessions).where(eq(authSessions.userId, tokenRow.userId));

    await writeAuditLog(db, {
      actorUserId: tokenRow.userId,
      action: "auth.password_reset",
      targetType: "user",
      targetId: tokenRow.userId,
      ipAddress: request.ip ?? null,
    });

    return reply.send({
      ok: true,
      message: "Password has been reset. Please sign in with your new password.",
    });
  });

  app.post("/api/auth/change-password", { preHandler: requireAuth }, async (request, reply) => {
    const userId = request.authUser!.id;
    const currentSessionId = request.authSessionId!;
    const body = ChangePasswordBodySchema.parse(request.body);

    const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = rows[0];
    if (!user) {
      return reply.code(404).send({ error: "NotFound", message: "User not found." });
    }

    const valid = await verifyPassword(user.passwordHash, body.currentPassword);
    if (!valid) {
      return reply.code(400).send({
        error: "InvalidPassword",
        message: "Current password is incorrect.",
      });
    }

    const newPasswordHash = await hashPassword(body.newPassword);
    const now = new Date();
    await db
      .update(users)
      .set({ passwordHash: newPasswordHash, updatedAt: now })
      .where(eq(users.id, userId));

    // Revoke all other sessions while keeping the current one active
    await db
      .delete(authSessions)
      .where(and(eq(authSessions.userId, userId), ne(authSessions.id, currentSessionId)));

    await writeAuditLog(db, {
      actorUserId: userId,
      action: "auth.password_changed",
      targetType: "user",
      targetId: userId,
      ipAddress: request.ip ?? null,
    });

    return reply.send({ ok: true, message: "Password updated successfully." });
  });

  app.get("/api/auth/sessions", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;
    const currentSessionId = request.authSessionId!;
    const now = new Date();

    const rows = await db
      .select()
      .from(authSessions)
      .where(and(eq(authSessions.userId, userId), gt(authSessions.expiresAt, now)))
      .orderBy(desc(authSessions.createdAt));

    return {
      sessions: rows.map((row) => ({
        id: row.id,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
        userAgent: row.userAgent,
        isCurrent: row.id === currentSessionId,
      })),
    };
  });

  app.delete(
    "/api/auth/sessions/:sessionId",
    { preHandler: requireAuth },
    async (request, reply) => {
      const userId = request.authUser!.id;
      const { sessionId } = SessionIdParamsSchema.parse(request.params);

      const deleted = await db
        .delete(authSessions)
        .where(and(eq(authSessions.id, sessionId), eq(authSessions.userId, userId)))
        .returning({ id: authSessions.id });

      if (deleted.length === 0) {
        return reply.code(404).send({ error: "NotFound", message: "Session not found." });
      }

      if (sessionId === request.authSessionId) {
        clearSessionCookie(reply, config.cookieSecure);
      }

      await writeAuditLog(db, {
        actorUserId: userId,
        action: "auth.session_revoked",
        targetType: "auth_session",
        targetId: sessionId,
        ipAddress: request.ip ?? null,
      });

      return reply.send({ ok: true, id: sessionId });
    },
  );

  app.get("/api/auth/export", { preHandler: requireAuth }, async (request) => {
    const userId = request.authUser!.id;

    const [userSemesters, userCourses, userScenarios, userFeeds, userNotifications, userConsents] =
      await Promise.all([
        db
          .select()
          .from(semesters)
          .where(eq(semesters.userId, userId))
          .orderBy(desc(semesters.createdAt)),
        db
          .select()
          .from(courses)
          .where(eq(courses.userId, userId))
          .orderBy(desc(courses.createdAt)),
        db
          .select()
          .from(scenarios)
          .where(eq(scenarios.userId, userId))
          .orderBy(desc(scenarios.createdAt)),
        db
          .select()
          .from(calendarFeeds)
          .where(eq(calendarFeeds.userId, userId))
          .orderBy(desc(calendarFeeds.createdAt)),
        db
          .select()
          .from(notifications)
          .where(eq(notifications.userId, userId))
          .orderBy(desc(notifications.createdAt)),
        db
          .select()
          .from(consentRecords)
          .where(eq(consentRecords.userId, userId))
          .orderBy(desc(consentRecords.createdAt)),
      ]);

    const courseIds = userCourses.map((c) => c.id);
    const scenarioIds = userScenarios.map((s) => s.id);

    const [userGroups, userSessions, userSelections] = await Promise.all([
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
    for (const sel of userSelections) {
      const list = selectionsByScenario.get(sel.scenarioId) ?? [];
      list.push(sel);
      selectionsByScenario.set(sel.scenarioId, list);
    }

    await writeAuditLog(db, {
      actorUserId: userId,
      action: "gdpr.data_exported",
      targetType: "user",
      targetId: userId,
      ipAddress: request.ip ?? null,
    });

    return {
      exportedAt: new Date().toISOString(),
      user: request.authUser!,
      semesters: userSemesters.map(mapSemesterRow),
      courses: userCourses.map(mapCourseRow),
      teachingGroups: userGroups.map(mapGroupRow),
      teachingSessions: userSessions.map(mapSessionRow),
      scenarios: userScenarios.map((s) => mapScenarioRow(s, selectionsByScenario.get(s.id) ?? [])),
      calendarFeeds: userFeeds.map((f) => mapFeedRowMasked(f, config.feedEncryptionKeyHex)),
      notifications: userNotifications.map(mapNotificationRow),
      consentRecords: userConsents.map((c) => ({
        id: c.id,
        consentVersion: c.consentVersion,
        necessary: c.necessary,
        preferences: c.preferences,
        analytics: c.analytics,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  });

  app.delete("/api/auth/account", { preHandler: requireAuth }, async (request, reply) => {
    const authUser = request.authUser!;
    const body = DeleteAccountBodySchema.parse(request.body);

    if (authUser.email === DEMO_USER_EMAIL) {
      return reply.code(400).send({
        error: "DemoAccountProtected",
        message: "The demonstration account cannot be deleted.",
      });
    }

    const rows = await db.select().from(users).where(eq(users.id, authUser.id)).limit(1);
    const userRow = rows[0];
    if (!userRow) {
      return reply.code(404).send({ error: "NotFound", message: "User not found." });
    }

    const valid = await verifyPassword(userRow.passwordHash, body.password);
    if (!valid) {
      return reply.code(401).send({
        error: "InvalidPassword",
        message: "Password verification failed.",
      });
    }

    await writeAuditLog(db, {
      actorUserId: authUser.id,
      action: "gdpr.account_deleted",
      targetType: "user",
      targetId: authUser.id,
      ipAddress: request.ip ?? null,
    });

    await db.delete(users).where(eq(users.id, authUser.id));
    clearSessionCookie(reply, config.cookieSecure);

    return reply.send({
      ok: true,
      message: "Your account and all associated data have been permanently deleted.",
    });
  });

  app.post("/api/auth/consent", async (request, reply) => {
    const body = ConsentBodySchema.parse(request.body);
    const resolved = await resolveAuthFromRequest(db, request);
    const userId = resolved && resolved.user.accountStatus === "active" ? resolved.user.id : null;

    const [created] = await db
      .insert(consentRecords)
      .values({
        userId,
        consentVersion: body.consentVersion,
        necessary: true,
        preferences: body.preferences,
        analytics: body.analytics,
        ipAddress: request.ip ?? null,
      })
      .returning();

    if (!created) {
      return reply.code(500).send({
        error: "InternalError",
        message: "Failed to record consent preferences.",
      });
    }

    return reply.code(201).send({
      consent: {
        id: created.id,
        consentVersion: created.consentVersion,
        necessary: created.necessary,
        preferences: created.preferences,
        analytics: created.analytics,
        createdAt: created.createdAt.toISOString(),
      },
    });
  });

  app.get("/api/announcements/active", async () => {
    const rows = await db
      .select()
      .from(platformAnnouncements)
      .where(eq(platformAnnouncements.isActive, true))
      .orderBy(desc(platformAnnouncements.createdAt));

    return {
      announcements: rows.map((row) => ({
        id: row.id,
        title: row.title,
        body: row.body,
        severity: row.severity,
        isActive: row.isActive,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      })),
    };
  });

  if (config.enableDemoMode) {
    app.post("/api/demo/login", async (request, reply) => {
      let rows = await db.select().from(users).where(eq(users.email, DEMO_USER_EMAIL)).limit(1);

      if (rows.length === 0) {
        await seedDemoData(config.databaseUrl);
        rows = await db.select().from(users).where(eq(users.email, DEMO_USER_EMAIL)).limit(1);
      }

      const demoUser = rows[0];
      if (!demoUser) {
        return reply
          .code(500)
          .send({ error: "DemoSeedError", message: "Failed to initialize demo account." });
      }

      const now = new Date();
      const [updatedDemo] = await db
        .update(users)
        .set({ lastLoginAt: now })
        .where(eq(users.id, demoUser.id))
        .returning();

      await createSessionForUser(
        db,
        demoUser.id,
        reply,
        config.cookieSecure,
        extractRequestMeta(request),
      );
      return reply.send({ user: toAuthenticatedUser(updatedDemo ?? demoUser) });
    });

    app.post("/api/demo/reset", { preHandler: requireAuth }, async (request, reply) => {
      if (request.authUser?.email !== DEMO_USER_EMAIL) {
        return reply.code(403).send({
          error: "Forbidden",
          message: "Only the demo account can reset demonstration data.",
        });
      }

      await seedDemoData(config.databaseUrl);

      const rows = await db.select().from(users).where(eq(users.email, DEMO_USER_EMAIL)).limit(1);

      const demoUser = rows[0];
      if (!demoUser) {
        return reply
          .code(500)
          .send({ error: "DemoResetError", message: "Failed to re-seed demo account." });
      }

      // Re-issue session cookie because seedDemoData recreates the demo user row
      await createSessionForUser(
        db,
        demoUser.id,
        reply,
        config.cookieSecure,
        extractRequestMeta(request),
      );
      return reply.send({ ok: true, user: toAuthenticatedUser(demoUser) });
    });
  }
}
