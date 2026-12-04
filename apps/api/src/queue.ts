import { Queue } from "bullmq";
import { Redis } from "ioredis";

export const FEED_SYNC_QUEUE_NAME = "feed-sync";

export interface FeedSyncJobPayload {
  feedId: string;
  userId: string;
  trigger: "manual" | "scheduled" | "created";
}

export type EnqueueFeedSyncFn = (payload: FeedSyncJobPayload) => Promise<string>;

export function createFeedSyncProducer(redisUrl: string): {
  enqueueFeedSync: EnqueueFeedSyncFn;
  close: () => Promise<void>;
} {
  const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });
  const queue = new Queue<FeedSyncJobPayload>(FEED_SYNC_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 100,
    },
  });

  return {
    enqueueFeedSync: async (payload) => {
      const job = await queue.add("sync-feed", payload, {
        jobId: `sync-${payload.feedId}-${Date.now()}`,
      });
      return job.id ?? `sync-${payload.feedId}`;
    },
    close: async () => {
      await queue.close();
      await connection.quit();
    },
  };
}
