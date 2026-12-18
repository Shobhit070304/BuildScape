import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { logger } from "../lib/logger";

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ success: false, message: "Invalid resource identifier", requestId: req.requestId });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const firstIssue = Object.values(err.errors)[0]?.message || "Validation failed";
    res.status(400).json({ success: false, message: firstIssue, requestId: req.requestId });
    return;
  }

  if (err?.code === 11000) {
    res.status(409).json({ success: false, message: "A record with that value already exists", requestId: req.requestId });
    return;
  }

  const candidateStatus = Number(err.statusCode ?? err.status);
  const status = Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus <= 599
    ? candidateStatus
    : 500;
  // Only log server errors (5xx); 4xx are user errors, not system failures.
  if (status >= 500) {
    logger.error({ requestId: req.requestId, method: req.method, path: req.originalUrl, err }, "unhandled_server_error");
  }
  res.status(status).json({
    success: false,
    message: status >= 500 ? "Internal Server Error" : (err.message ?? "An error occurred"),
    requestId: req.requestId,
  });
}
