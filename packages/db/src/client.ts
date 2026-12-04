import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema/index.js";

const { Pool } = pg;

export function createDbPool(connectionString?: string): pg.Pool {
  const url =
    connectionString ??
    process.env["DATABASE_URL"] ??
    "postgresql://uef_planner:uef_planner_dev@postgres:5432/uef_planner";

  return new Pool({ connectionString: url });
}

export function createDb(pool?: pg.Pool) {
  const activePool = pool ?? createDbPool();
  return {
    db: drizzle(activePool, { schema }),
    pool: activePool,
  };
}

export type Database = ReturnType<typeof createDb>["db"];
