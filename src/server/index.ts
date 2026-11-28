import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApi } from "./api.js";
import { Collector } from "./collector.js";
import { loadConfig } from "./config.js";
import { MetricsDatabase } from "./database.js";

const config = loadConfig();
const database = new MetricsDatabase(config.databasePath);
const collector = new Collector(
  config.networks,
  config.apiKey,
  database,
  config.initialBlocks,
  config.maxBlocksPerPoll,
);
const clientDirectory = resolve(fileURLToPath(new URL("../../dist/client/", import.meta.url)));
const app = createApi(config.networks, database, clientDirectory, config.pollIntervalMs, {
  isPaused: () => collector.isPaused(),
  setPaused: (paused) => {
    collector.setPaused(paused);
    if (!paused) {
      void collector.pollAll().catch((error: unknown) => {
        console.error(`Resumed collection failed: ${error instanceof Error ? error.message : "Unknown error."}`);
      });
    }
  },
});
const server = app.listen(config.port, "127.0.0.1", () => {
  console.log(`Chain Pulse API ready at http://127.0.0.1:${config.port}`);
  console.log(`Monitoring ${config.networks.length} configured networks.`);
  void collector.pollAll().catch((error: unknown) => {
    console.error(`Initial collection failed: ${error instanceof Error ? error.message : "Unknown error."}`);
  });
});

const pollTimer = setInterval(() => {
  void collector.pollAll().catch((error: unknown) => {
    console.error(`Scheduled collection failed: ${error instanceof Error ? error.message : "Unknown error."}`);
  });
}, config.pollIntervalMs);

function shutdown(): void {
  clearInterval(pollTimer);
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
