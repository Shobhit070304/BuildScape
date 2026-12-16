import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { env, validateEnv } from "./config/env";
import { connectDB } from "./config/db";
import { requestLogger } from "./middleware/requestLogger";
import { compressionMiddleware } from "./middleware/compression";
import { csrfProtection } from "./middleware/csrfProtection";
import { errorHandler } from "./middleware/errorHandler";
import { notFound } from "./middleware/notFound";
import healthRouter from "./routes/health";
import authRouter from "./routes/auth";
import projectsRouter from "./routes/projects";
import adminRouter from "./routes/admin";
import assistantRouter from "./routes/assistant";
import usersRouter from "./routes/users";
import discussionsRouter from "./routes/discussions";
import reviewsRouter from "./routes/reviews";
import analyticsRouter from "./routes/analytics";
import notificationsRouter from "./routes/notifications";
import supportRouter from "./routes/support";

validateEnv();

const app = express();
// Backend hosting platforms terminate TLS at one trusted reverse proxy.
app.set("trust proxy", 1);

// Core middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(cookieParser());
app.use(csrfProtection);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(compressionMiddleware);
app.use(requestLogger);

// Routes
app.use("/health", healthRouter);
app.use("/api/auth", authRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/assistant", assistantRouter);
app.use("/api/users", usersRouter);
app.use("/api/discussions", discussionsRouter);
app.use("/api/reviews", reviewsRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/notifications", notificationsRouter);
app.use("/api/support", supportRouter);

// Error handling (must be last)
app.use(notFound);
app.use(errorHandler);

// Keep liveness available during a database outage; readiness stays false until MongoDB connects.
const server = app.listen(env.PORT, () => {
  console.log(`🚀 Server listening on port ${env.PORT}`);
});

let retryTimer: ReturnType<typeof setTimeout> | null = null;
let shuttingDown = false;

async function connectWithRetry(): Promise<void> {
  if (shuttingDown) return;
  try {
    await connectDB();
  } catch (error) {
    console.error("❌ MongoDB connection failed; retrying in 5 seconds:", error);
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
  console.log(`Received ${signal}; shutting down gracefully...`);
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

