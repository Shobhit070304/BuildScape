import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import {
  clearTestDb,
  createAuthenticatedUser,
  startTestDb,
  stopTestDb,
} from "../helpers/db";

const app = createApp();

describe("Auth & session revocation", () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  it("rejects unauthenticated requests to /api/auth/me with 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("authenticates an active session and immediately invalidates it on revocation", async () => {
    const { user, sessionId, bearerHeader } = await createAuthenticatedUser();

    const meBefore = await request(app)
      .get("/api/auth/me")
      .set("Authorization", bearerHeader);
    expect(meBefore.status).toBe(200);
    expect(meBefore.body.user.id).toBe(user._id.toString());

    const listRes = await request(app)
      .get("/api/auth/sessions")
      .set("Authorization", bearerHeader);
    expect(listRes.status).toBe(200);
    expect(listRes.body.sessions).toHaveLength(1);
    expect(listRes.body.sessions[0].isCurrent).toBe(true);

    const revokeRes = await request(app)
      .delete(`/api/auth/sessions/${sessionId}`)
      .set("Authorization", bearerHeader);
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.revokedCurrent).toBe(true);

    const meAfter = await request(app)
      .get("/api/auth/me")
      .set("Authorization", bearerHeader);
    expect(meAfter.status).toBe(401);
  });

  it("invalidates all active sessions via POST /api/auth/logout-all", async () => {
    const { bearerHeader } = await createAuthenticatedUser();

    const logoutAllRes = await request(app)
      .post("/api/auth/logout-all")
      .set("Authorization", bearerHeader);
    expect(logoutAllRes.status).toBe(200);

    const meAfter = await request(app)
      .get("/api/auth/me")
      .set("Authorization", bearerHeader);
    expect(meAfter.status).toBe(401);
  });
});
