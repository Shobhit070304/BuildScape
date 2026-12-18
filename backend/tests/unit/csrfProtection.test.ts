import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { csrfProtection } from "../../src/middleware/csrfProtection";

function buildCsrfTestApp() {
  const app = express();
  app.use(cookieParser());
  app.use(csrfProtection);
  app.get("/ping", (_req, res) => res.json({ ok: true }));
  app.post("/write", (_req, res) => res.json({ ok: true }));
  return app;
}

describe("csrfProtection middleware", () => {
  it("allows safe GET requests even with a session cookie and no Origin", async () => {
    const res = await request(buildCsrfTestApp())
      .get("/ping")
      .set("Cookie", "bs_token=dummy-jwt");

    expect(res.status).toBe(200);
  });

  it("blocks cookie-authenticated POST when Origin is missing or cross-site", async () => {
    const app = buildCsrfTestApp();

    const missingOrigin = await request(app)
      .post("/write")
      .set("Cookie", "bs_token=dummy-jwt");
    expect(missingOrigin.status).toBe(403);

    const evilOrigin = await request(app)
      .post("/write")
      .set("Cookie", "bs_token=dummy-jwt")
      .set("Origin", "https://evil.example");
    expect(evilOrigin.status).toBe(403);
  });

  it("allows cookie-authenticated POST when Origin matches CORS_ORIGIN", async () => {
    const res = await request(buildCsrfTestApp())
      .post("/write")
      .set("Cookie", "bs_token=dummy-jwt")
      .set("Origin", "http://localhost:3000");

    expect(res.status).toBe(200);
  });

  it("allows Bearer-authenticated POST without an Origin header", async () => {
    const res = await request(buildCsrfTestApp())
      .post("/write")
      .set("Authorization", "Bearer some-token");

    expect(res.status).toBe(200);
  });
});
