import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ success: false, message: "Invalid resource identifier" });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const firstIssue = Object.values(err.errors)[0]?.message || "Validation failed";
    res.status(400).json({ success: false, message: firstIssue });
    return;
  }

  if (err?.code === 11000) {
    res.status(409).json({ success: false, message: "A record with that value already exists" });
    return;
  }

  const candidateStatus = Number(err.statusCode ?? err.status);
  const status = Number.isInteger(candidateStatus) && candidateStatus >= 400 && candidateStatus <= 599
    ? candidateStatus
    : 500;
  // Only log server errors (5xx); 4xx are user errors, not system failures.
  if (status >= 500) {
    console.error("[ERROR]", err);
  }
  res.status(status).json({
    success: false,
    message: status >= 500 ? "Internal Server Error" : (err.message ?? "An error occurred"),
  });
}
