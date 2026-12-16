import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { sessionService } from "../services/session.service";

export interface AuthPayload {
  userId: string;
  email: string;
  name: string;
  role?: "user" | "admin";
  jti?: string;
  iat?: number;
}

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

function extractToken(req: Request): string | null {
  const bearer = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7).trim()
    : null;
  return bearer || req.cookies?.bs_token || null;
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);

  if (!token) {
    res.status(401).json({ success: false, message: "Authentication required" });
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
    const valid = await sessionService.verifySession(payload.jti, payload.userId, payload.iat);
    if (!valid) {
      res.status(401).json({ success: false, message: "Session expired or revoked. Please sign in again." });
      return;
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ success: false, message: "Invalid or expired token" });
  }
}

export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);

  if (token) {
    try {
      const payload = jwt.verify(token, env.JWT_SECRET) as AuthPayload;
      const valid = await sessionService.verifySession(payload.jti, payload.userId, payload.iat);
      if (valid) {
        req.user = payload;
      }
    } catch {
      // Ignore invalid or revoked token on optional auth
    }
  }
  next();
}
