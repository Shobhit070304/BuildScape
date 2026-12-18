import "dotenv/config";
import mongoose from "mongoose";
import { env, validateEnv } from "./config/env";
import { connectDB } from "./config/db";
import { createApp } from "./app";
import { logger } from "./lib/logger";
import { jobQueueService } from "./services/jobQueue.service";

validateEnv();

const app = createApp();

// Keep liveness available during a database outage; readiness stays false until MongoDB connects.
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT }, "server_listening");
});

jobQueueService.startWorker();

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let shuttingDown = false;

async function connectWithRetry(): Promise<void> {
  if (shuttingDown) return;
  try {
    await connectDB();
  } catch (error) {
    logger.error({ err: error }, "mongodb_connection_failed_retrying");
    if (!shuttingDown) {
      retryTimer = setTimeout(() => void connectWithRetry(), 5000);
      retryTimer.unref();
    }
  }
}

void connectWithRetry();

async function gracefulShutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "graceful_shutdown_started");
  jobQueueService.stopWorker();
  if (retryTimer) clearTimeout(retryTimer);

  const forceExit = setTimeout(() => {
    console.error("Forced shutdown after 10s timeout");
    process.exit(1);
  }, 10_000);
  forceExit.unref();

  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  await mongoose.disconnect().catch(() => undefined);
  process.exit(0);
}

process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

export default app;

