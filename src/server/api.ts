import { join } from "node:path";
import express, { type Request, type Response } from "express";
import type { NetworkDefinition, OverviewResponse } from "../shared/types.js";
import { MetricsDatabase } from "./database.js";
import { buildNetworkSummary } from "./metrics.js";

const ALLOWED_WINDOWS = new Set([1, 6, 24]);

function parseWindowHours(value: unknown): number {
  if (value === undefined) {
    return 6;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || !ALLOWED_WINDOWS.has(parsed)) {
    throw new Error("windowHours must be one of 1, 6, or 24.");
  }
  return parsed;
}

export function createApi(
  networks: NetworkDefinition[],
  database: MetricsDatabase,
  clientDirectory: string,
  pollIntervalMs: number,
  collection: { isPaused: () => boolean; setPaused: (paused: boolean) => void },
) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json());

  app.get("/api/health", (_request: Request, response: Response) => {
    response.json({ status: "ok", networksConfigured: networks.length });
  });

  app.get("/api/overview", (request: Request, response: Response, next) => {
    let windowHours: number;
    try {
      windowHours = parseWindowHours(request.query.windowHours);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid observation window.";
      response.status(400).json({ error: message });
      return;
    }

    try {
      const now = Math.floor(Date.now() / 1000);
      const networksSummary = networks.map((network) => {
        const status = database.getNetworkStatus(network.slug);
        const observations = database.getBlocksSince(network.slug, now - windowHours * 60 * 60);
        return buildNetworkSummary(network, status, observations, windowHours, now);
      });
      const payload: OverviewResponse = {
        generatedAt: now,
        windowHours,
        staleAfterSeconds: Math.ceil(pollIntervalMs * 3 / 1_000),
        collectionPaused: collection.isPaused(),
        networks: networksSummary,
      };
      response.json(payload);
    } catch (error) {
      next(error);
    }
  });

  app.post("/api/collection", (request: Request, response: Response) => {
    const paused = request.body?.paused;
    if (typeof paused !== "boolean") {
      response.status(400).json({ error: "paused must be a boolean." });
      return;
    }
    collection.setPaused(paused);
    response.json({ paused: collection.isPaused() });
  });

  app.use(express.static(clientDirectory, { index: false, maxAge: "1h" }));
  app.use((request: Request, response: Response, next) => {
    if (request.path.startsWith("/api/") || !request.accepts("html")) {
      next();
      return;
    }
    response.sendFile(join(clientDirectory, "index.html"), (error) => {
      if (error) {
        next(error);
      }
    });
  });

  app.use((error: unknown, _request: Request, response: Response, _next: express.NextFunction) => {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    console.error(`HTTP request failed: ${message}`);
    response.status(500).json({ error: "The server could not complete the request." });
  });

  return app;
}
