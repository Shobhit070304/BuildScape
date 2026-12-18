import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { env } from "../../src/config/env";
import { User } from "../../src/models/User";
import { sessionService, SESSION_TTL_SECONDS } from "../../src/services/session.service";

let mongoServer: MongoMemoryServer | null = null;

export async function startTestDb(): Promise<void> {
  mongoServer = await MongoMemoryServer.create({
    instance: { launchTimeout: 30_000 },
  });
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
}

export async function clearTestDb(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const collection of Object.values(collections)) {
    await collection.deleteMany({});
  }
}

export async function stopTestDb(): Promise<void> {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function createAuthenticatedUser(options?: {
  email?: string;
  name?: string;
  username?: string;
  role?: "user" | "admin";
}) {
  const suffix = Math.random().toString(36).slice(2, 8);
  const user = await User.create({
    googleId: `google-${suffix}`,
    email: options?.email ?? `user-${suffix}@example.com`,
    name: options?.name ?? "Test Builder",
    username: options?.username ?? `builder_${suffix}`,
    role: options?.role ?? "user",
  });

  const sessionId = await sessionService.createSession({
    userId: user._id.toString(),
    provider: "google",
    userAgent: "Vitest/1.0",
    ipAddress: "127.0.0.1",
  });

  const token = jwt.sign(
    {
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      jti: sessionId,
    },
    env.JWT_SECRET,
    { expiresIn: SESSION_TTL_SECONDS }
  );

  return {
    user,
    sessionId,
    token,
    cookieHeader: `bs_token=${token}`,
    bearerHeader: `Bearer ${token}`,
  };
}

export function buildSampleProjectInput(overrides: Record<string, unknown> = {}) {
  return {
    slug: "tiny-http-server",
    title: "Tiny HTTP Server",
    tagline: "Build an HTTP/1.1 server from raw TCP sockets",
    description: "Learn socket programming and HTTP parsing from scratch.",
    category: "Backend",
    track: "Node.js",
    difficulty: "Beginner",
    estimatedHours: 8,
    techStack: ["TypeScript", "Node.js"],
    isPublished: true,
    phases: [
      {
        id: "phase-1",
        orderIndex: 1,
        title: "TCP Socket Listener",
        summary: "Accept raw TCP connections and read incoming request bytes.",
        estimatedMinutes: 45,
        tasks: [
          { id: "task-1-1", title: "Bind TCP server on port 8080" },
          { id: "task-1-2", title: "Parse request line and headers" },
        ],
        content: "# Phase 1: TCP Socket Listener\n\n### Task 1.1: Bind TCP server\nListen on port 8080.",
      },
    ],
    ...overrides,
  };
}
