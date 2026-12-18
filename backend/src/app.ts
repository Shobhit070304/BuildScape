import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { getAllowedOrigins } from "./config/env";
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
import docsRouter from "./routes/docs";

/** Build the Express application instance without binding a listening port. */
export function createApp() {
  const app = express();
  // Backend hosting platforms terminate TLS at one trusted reverse proxy.
  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    })
  );
  const allowedOrigins = new Set(getAllowedOrigins());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(csrfProtection);

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));
  app.use(compressionMiddleware);
  app.use(requestLogger);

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
  app.use("/api/docs", docsRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
