import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import Fastify, { type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { createDb, createDbPool, type Database } from "@uef-planner/db";
import type { DnsLookupFn } from "@uef-planner/uef-connectors";
import { loadApiConfig, type ApiConfig } from "./config.js";
import type { EmailSender } from "./email.js";
import { createFeedSyncProducer, type EnqueueFeedSyncFn } from "./queue.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerCourseRoutes } from "./routes/courses.js";
import { registerFeedRoutes } from "./routes/feeds.js";
import { registerInstitutionRoutes } from "./routes/institutions.js";
import { registerNotificationRoutes } from "./routes/notifications.js";
import { registerReleaseRoutes } from "./routes/releases.js";
import { registerScenarioRoutes } from "./routes/scenarios.js";
import { registerSemesterRoutes } from "./routes/semesters.js";

export interface BuildAppOptions {
  db?: Database;
  config?: Partial<ApiConfig>;
  enqueueFeedSync?: EnqueueFeedSyncFn;
  dnsLookup?: DnsLookupFn;
  emailSender?: EmailSender;
  logger?: boolean;
}

export async function buildApp(options?: BuildAppOptions): Promise<FastifyInstance> {
  const baseConfig = loadApiConfig();
  const config: ApiConfig = { ...baseConfig, ...options?.config };

  const ownedDb = options?.db ? null : createDb(createDbPool(config.databaseUrl));
  const db = options?.db ?? ownedDb!.db;

  const ownedProducer = options?.enqueueFeedSync
    ? null
    : createFeedSyncProducer(config.redisUrl);
  const enqueueFeedSync: EnqueueFeedSyncFn =
    options?.enqueueFeedSync ?? ownedProducer!.enqueueFeedSync;

  const app = Fastify({
    logger: options?.logger ?? false,
    bodyLimit: 6 * 1024 * 1024, // allow 5 MB ICS payloads
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: config.corsOrigin,
    credentials: true,
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: "ValidationError",
        message: "Request validation failed.",
        issues: error.issues,
      });
    }

    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode >= 500) {
      app.log.error(error);
      return reply.code(statusCode).send({
        error: "InternalServerError",
        message: "An unexpected internal error occurred.",
      });
    }

    const errName = error instanceof Error ? error.name : "Error";
    const errMessage = error instanceof Error ? error.message : String(error);
    return reply.code(statusCode).send({
      error: errName || "Error",
      message: errMessage,
    });
  });

  app.get("/health", async () => {
    return { status: "ok", service: "api" };
  });

  await registerInstitutionRoutes(app);
  await registerReleaseRoutes(app);
  await registerAuthRoutes(app, { db, config, emailSender: options?.emailSender });
  await registerAdminRoutes(app, { db });
  await registerSemesterRoutes(app, { db, config });
  await registerCourseRoutes(app, { db });
  await registerScenarioRoutes(app, { db });
  await registerFeedRoutes(app, {
    db,
    config,
    enqueueFeedSync,
    dnsLookup: options?.dnsLookup,
  });
  await registerNotificationRoutes(app, { db });

  app.addHook("onClose", async () => {
    if (ownedProducer) {
      await ownedProducer.close();
    }
    if (ownedDb) {
      await ownedDb.pool.end();
    }
  });

  return app;
}
