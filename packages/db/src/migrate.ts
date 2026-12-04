import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createDb } from "./client.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function runMigrations(connectionString?: string): Promise<void> {
  const { db, pool } = createDb(
    connectionString ? (await import("./client.js")).createDbPool(connectionString) : undefined,
  );
  const migrationsFolder = path.resolve(__dirname, "../drizzle");

  try {
    console.log(`[@uef-planner/db] Running migrations from ${migrationsFolder}...`);
    await migrate(db, { migrationsFolder });
    console.log("[@uef-planner/db] Migrations completed successfully.");
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runMigrations().catch((err) => {
    console.error("[@uef-planner/db] Migration failed:", err);
    process.exit(1);
  });
}
