import { buildApp } from "./app.js";
import { loadApiConfig } from "./config.js";

async function main() {
  const config = loadApiConfig();
  const app = await buildApp({ config, logger: true });

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutting down API server...");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  await app.listen({ port: config.port, host: "0.0.0.0" });
  app.log.info(`[@uef-planner/api] listening on 0.0.0.0:${config.port}`);
}

main().catch((err) => {
  console.error("[@uef-planner/api] Fatal startup error:", err);
  process.exit(1);
});
