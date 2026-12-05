import crypto from "node:crypto";

export interface ApiConfig {
  port: number;
  cookieSecure: boolean;
  feedEncryptionKeyHex: string;
  corsOrigin: string | boolean;
  redisUrl: string;
  databaseUrl: string;
  enableRateLimit: boolean;
  enableDemoMode: boolean;
}

export function resolveFeedEncryptionKey(rawKey?: string): string {
  const candidate = (rawKey ?? process.env["FEED_ENCRYPTION_KEY"] ?? "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(candidate)) {
    return candidate;
  }
  if (process.env["NODE_ENV"] === "production") {
    throw new Error(
      "FEED_ENCRYPTION_KEY must be a 64-character hex string (32 bytes) in production.",
    );
  }
  // Deterministic dev/test fallback derived via SHA-256 so local dev never crashes on placeholder .env
  return crypto
    .createHash("sha256")
    .update(candidate || "opinto-planner-local-dev-feed-encryption-key")
    .digest("hex");
}

export function loadApiConfig(): ApiConfig {
  return {
    port: Number(process.env["API_PORT"] ?? 4000),
    cookieSecure: process.env["COOKIE_SECURE"] === "true",
    feedEncryptionKeyHex: resolveFeedEncryptionKey(process.env["FEED_ENCRYPTION_KEY"]),
    corsOrigin: process.env["CORS_ORIGIN"] ?? true,
    redisUrl: process.env["REDIS_URL"] ?? "redis://redis:6379",
    databaseUrl:
      process.env["DATABASE_URL"] ??
      "postgresql://uef_planner:uef_planner_dev@postgres:5432/uef_planner",
    enableRateLimit: process.env["NODE_ENV"] !== "test",
    enableDemoMode: process.env["NODE_ENV"] !== "production",
  };
}
