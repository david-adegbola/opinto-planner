import crypto from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt } from "drizzle-orm";
import type { FastifyReply, FastifyRequest } from "fastify";
import { auditLogs, authSessions, users, type Database } from "@uef-planner/db";
import type { HomeCampus } from "@uef-planner/domain";

export const SESSION_COOKIE_NAME = "opinto_session";
const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  role: "student" | "admin";
  accountStatus: "active" | "suspended";
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  homeInstitutionId: string;
  homeCampus: HomeCampus;
  majorProgramme: string | null;
  minorProgramme: string | null;
  createdAt: string;
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: AuthenticatedUser;
    authSessionId?: string;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, {
    algorithm: 2, // Algorithm.Argon2id (numeric literal for isolatedModules)
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(passwordHash: string, plain: string): Promise<boolean> {
  try {
    return await verify(passwordHash, plain);
  } catch {
    return false;
  }
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function toAuthenticatedUser(row: typeof users.$inferSelect): AuthenticatedUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    role: row.role,
    accountStatus: row.accountStatus,
    emailVerifiedAt: row.emailVerifiedAt ? row.emailVerifiedAt.toISOString() : null,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    homeInstitutionId: row.homeInstitutionId,
    homeCampus: row.homeCampus,
    majorProgramme: row.majorProgramme,
    minorProgramme: row.minorProgramme,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface SessionClientMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export function extractRequestMeta(request: FastifyRequest): SessionClientMeta {
  const rawUa = request.headers["user-agent"];
  return {
    userAgent: typeof rawUa === "string" ? rawUa.slice(0, 512) : null,
    ipAddress: request.ip ?? null,
  };
}

export async function createSessionForUser(
  db: Database,
  userId: string,
  reply: FastifyReply,
  cookieSecure: boolean,
  meta?: SessionClientMeta,
): Promise<{ sessionId: string; rawToken: string }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const [session] = await db
    .insert(authSessions)
    .values({
      userId,
      tokenHash,
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
      expiresAt,
    })
    .returning();

  if (!session) {
    throw new Error("Failed to create auth session");
  }

  reply.setCookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: cookieSecure,
    expires: expiresAt,
  });

  return { sessionId: session.id, rawToken };
}

export function clearSessionCookie(reply: FastifyReply, cookieSecure: boolean): void {
  reply.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: cookieSecure,
  });
}

export async function resolveAuthFromRequest(
  db: Database,
  request: FastifyRequest,
): Promise<{ user: AuthenticatedUser; sessionId: string } | null> {
  const rawToken = request.cookies[SESSION_COOKIE_NAME];
  if (!rawToken || typeof rawToken !== "string") {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();

  const rows = await db
    .select({
      session: authSessions,
      user: users,
    })
    .from(authSessions)
    .innerJoin(users, eq(authSessions.userId, users.id))
    .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, now)))
    .limit(1);

  const match = rows[0];
  if (!match) {
    return null;
  }

  return {
    user: toAuthenticatedUser(match.user),
    sessionId: match.session.id,
  };
}

export function createRequireAuth(db: Database) {
  return async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const resolved = await resolveAuthFromRequest(db, request);
    if (!resolved) {
      return reply.code(401).send({ error: "Unauthorized", message: "Authentication required." });
    }
    if (resolved.user.accountStatus === "suspended") {
      return reply.code(403).send({
        error: "AccountSuspended",
        message: "Your account has been suspended. Please contact an administrator.",
      });
    }
    request.authUser = resolved.user;
    request.authSessionId = resolved.sessionId;
  };
}

export function createRequireAdmin(db: Database) {
  const requireAuth = createRequireAuth(db);
  return async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    await requireAuth(request, reply);
    if (reply.sent) {
      return;
    }
    if (request.authUser?.role !== "admin") {
      return reply.code(403).send({
        error: "Forbidden",
        message: "Administrator privileges required.",
      });
    }
  };
}

export interface AuditLogEntry {
  actorUserId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function writeAuditLog(db: Database, entry: AuditLogEntry): Promise<void> {
  await db.insert(auditLogs).values({
    actorUserId: entry.actorUserId ?? null,
    action: entry.action,
    targetType: entry.targetType ?? null,
    targetId: entry.targetId ?? null,
    metadataJson: entry.metadata ?? {},
    ipAddress: entry.ipAddress ?? null,
  });
}

/**
 * Simple in-memory sliding-window rate limiter for auth endpoints.
 */
export function createAuthRateLimiter(maxRequests = 20, windowMs = 60_000) {
  const buckets = new Map<string, number[]>();

  return function checkRateLimit(key: string): boolean {
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(key) ?? []).filter((t) => t > cutoff);
    if (timestamps.length >= maxRequests) {
      buckets.set(key, timestamps);
      return false;
    }
    timestamps.push(now);
    buckets.set(key, timestamps);
    return true;
  };
}
