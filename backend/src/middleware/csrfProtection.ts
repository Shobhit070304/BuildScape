import { Request, Response, NextFunction } from "express";
import { getAllowedOrigins } from "../config/env";

const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Require same-origin requests for writes authenticated by the session cookie. */
export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const usesBearerToken = Boolean(req.headers.authorization?.startsWith("Bearer "));
  if (!unsafeMethods.has(req.method) || !req.cookies?.bs_token || usesBearerToken) {
    next();
    return;
  }

  const originHeader = req.get("origin") || req.get("referer");
  try {
    const allowedOrigins = getAllowedOrigins();
    if (originHeader && allowedOrigins.includes(new URL(originHeader).origin)) {
      next();
      return;
    }
  } catch {
    // Invalid/missing origins fail closed for cookie-authenticated writes.
  }

  res.status(403).json({ success: false, message: "Request origin is not allowed" });
}
