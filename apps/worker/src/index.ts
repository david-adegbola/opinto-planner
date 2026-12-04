import { Queue, Worker } from "bullmq";
import { eq } from "drizzle-orm";
import { Redis } from "ioredis";
import { calendarFeeds, createDb, createDbPool } from "@uef-planner/db";
import { syncCalendarFeed } from "./sync.js";

const FEED_SYNC_QUEUE_NAME = "feed-sync";

interface FeedSyncJobPayload {
  feedId?: string;
  userId?: string;
  trigger?: "manual" | "scheduled" | "created";
}

async function main() {
  const redisUrl = process.env["REDIS_URL"] ?? "redis://redis:6379";
  const pollCheckIntervalMinutes = Math.max(
    5,
    Number(process.env["FEED_POLL_INTERVAL_MINUTES"] ?? 60),
  );

  const { db, pool } = createDb(createDbPool(process.env["DATABASE_URL"]));
  const queueConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const workerConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });

  const feedQueue = new Queue<FeedSyncJobPayload>(FEED_SYNC_QUEUE_NAME, {
    connection: queueConnection,
  });

  // Register repeatable polling job to discover due active calendar feeds
  await feedQueue.upsertJobScheduler(
    "poll-due-feeds-scheduler",
    { every: pollCheckIntervalMinutes * 60 * 1000 },
    {
      name: "poll-due-feeds",
      data: { trigger: "scheduled" },
    },
  );

  const worker = new Worker<FeedSyncJobPayload>(
    FEED_SYNC_QUEUE_NAME,
    async (job) => {
      if (job.name === "poll-due-feeds") {
        const activeFeeds = await db
          .select()
          .from(calendarFeeds)
          .where(eq(calendarFeeds.status, "active"));

        const nowMs = Date.now();
        let enqueued = 0;

        for (const feed of activeFeeds) {
          const intervalMs = Math.max(15, feed.pollIntervalMinutes) * 60 * 1000;
          const lastSyncedMs = feed.lastSyncedAt ? feed.lastSyncedAt.getTime() : 0;
          if (nowMs - lastSyncedMs >= intervalMs) {
            await feedQueue.add(
              "sync-feed",
              { feedId: feed.id, userId: feed.userId, trigger: "scheduled" },
              { jobId: `scheduled-${feed.id}-${Math.floor(nowMs / 60_000)}` },
            );
            enqueued += 1;
          }
        }

        console.log(
          `[@uef-planner/worker] poll-due-feeds checked ${activeFeeds.length} feeds, enqueued ${enqueued}.`,
        );
        return { checked: activeFeeds.length, enqueued };
      }

      if (job.name === "sync-feed" && job.data.feedId) {
        const result = await syncCalendarFeed(db, job.data.feedId);
        console.log(
          `[@uef-planner/worker] Synced feed ${result.feedId}: +${result.eventsAdded} / ~${result.eventsUpdated} / -${result.eventsCancelled}, newConflicts=${result.conflictsIntroduced}`,
        );
        return result;
      }

      return { skipped: true };
    },
    {
      connection: workerConnection,
      concurrency: 4,
    },
  );

  worker.on("failed", (job, err) => {
    console.error(`[@uef-planner/worker] Job ${job?.id ?? "unknown"} failed:`, err.message);
  });

  console.log(
    `[@uef-planner/worker] Listening on queue "${FEED_SYNC_QUEUE_NAME}" (poll interval: ${pollCheckIntervalMinutes}m).`,
  );

  const shutdown = async (signal: string) => {
    console.log(`[@uef-planner/worker] Received ${signal}, shutting down...`);
    await worker.close();
    await feedQueue.close();
    await workerConnection.quit();
    await queueConnection.quit();
    await pool.end();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("[@uef-planner/worker] Fatal error:", err);
  process.exit(1);
});
