import { randomUUID } from "node:crypto";
import { Request, Response, NextFunction } from "express";
import { logger } from "../lib/logger";
import { metricsService } from "../services/metrics.service";

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
    }
  }
}

const VALID_REQUEST_ID = /^[a-zA-Z0-9_-]{8,64}$/;

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const incomingId = req.get("x-request-id")?.trim();
  const requestId = incomingId && VALID_REQUEST_ID.test(incomingId) ? incomingId : randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    const roundedMs = Math.round(durationMs * 10) / 10;
    metricsService.recordRequest(res.statusCode, roundedMs);

    const logFields = {
      requestId,
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: roundedMs,
      userId: req.user?.userId,
    };

    if (res.statusCode >= 500) {
      logger.error(logFields, "http_request_error");
    } else if (res.statusCode >= 400) {
      logger.warn(logFields, "http_request_client_error");
    } else {
      logger.info(logFields, "http_request");
    }
  });

  next();
}
