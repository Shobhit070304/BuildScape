import { Router } from "express";

const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "BuildScape API",
    version: "1.1.0",
    description: "Guided software engineering workspace, progress tracking, discussions, and AI task tutor API.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "bs_token" },
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/health": {
      get: { tags: ["Health"], summary: "Liveness check", responses: { "200": { description: "Service is alive" } } },
    },
    "/health/ready": {
      get: {
        tags: ["Health"],
        summary: "Readiness check (MongoDB + Upstash Redis)",
        responses: { "200": { description: "Ready" }, "503": { description: "Dependency unavailable" } },
      },
    },
    "/api/projects": {
      get: {
        tags: ["Projects"],
        summary: "List published projects (summary metadata without phase markdown)",
        responses: { "200": { description: "Published projects list" } },
      },
      post: {
        tags: ["Projects (Admin)"],
        summary: "Create a project (Zod-validated)",
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { "201": { description: "Created" }, "400": { description: "Validation error" }, "403": { description: "Admin required" } },
      },
    },
    "/api/projects/{slug}": {
      get: {
        tags: ["Projects"],
        summary: "Get published project overview & phase metadata",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: { "200": { description: "Project metadata" }, "404": { description: "Not found" } },
      },
      put: {
        tags: ["Projects (Admin)"],
        summary: "Update project & split phase contents",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Updated" }, "404": { description: "Not found" } },
      },
      delete: {
        tags: ["Projects (Admin)"],
        summary: "Delete project & learner data",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Deleted" } },
      },
    },
    "/api/projects/{slug}/phases/{phaseId}": {
      get: {
        tags: ["Projects"],
        summary: "Fetch markdown guide content for a single phase (L1 + Redis cached)",
        parameters: [
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
          { name: "phaseId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "200": { description: "Phase markdown content" }, "404": { description: "Not found" } },
      },
    },
    "/api/projects/{slug}/phases/{phaseId}/verify": {
      post: {
        tags: ["Progress"],
        summary: "Submit a short reflection to verify understanding and complete a phase",
        parameters: [
          { name: "slug", in: "path", required: true, schema: { type: "string" } },
          { name: "phaseId", in: "path", required: true, schema: { type: "string" } },
        ],
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Verification outcome & updated progress" } },
      },
    },
    "/api/projects/{slug}/enroll": {
      post: { tags: ["Progress"], summary: "Enroll authenticated user", security: [{ cookieAuth: [] }], responses: { "200": { description: "Enrolled" } } },
    },
    "/api/discussions": {
      get: { tags: ["Discussions"], summary: "List or full-text search discussions", responses: { "200": { description: "Paginated discussions" } } },
      post: { tags: ["Discussions"], summary: "Create a discussion", security: [{ cookieAuth: [] }], responses: { "201": { description: "Created" } } },
    },
    "/api/reviews": {
      get: { tags: ["Reviews"], summary: "Get public platform reviews and aggregate rating", responses: { "200": { description: "Reviews + stats" } } },
      post: { tags: ["Reviews"], summary: "Create or update own review", security: [{ cookieAuth: [] }], responses: { "200": { description: "Saved" } } },
    },
    "/api/assistant/chat": {
      post: { tags: ["AI Tutor"], summary: "Stream SSE guidance for an enrolled task", security: [{ cookieAuth: [] }], responses: { "200": { description: "text/event-stream" } } },
    },
    "/api/admin/metrics": {
      get: { tags: ["Admin"], summary: "HTTP latency, cache hit rate, AI fallback & outbox queue metrics", security: [{ cookieAuth: [] }], responses: { "200": { description: "Metrics snapshot" } } },
    },
    "/api/admin/jobs/{jobId}/retry": {
      post: { tags: ["Admin"], summary: "Re-queue a dead-letter outbox job", security: [{ cookieAuth: [] }], responses: { "200": { description: "Re-queued" } } },
    },
  },
};

const docsHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>BuildScape API Reference</title>
    <style>
      body{margin:0;padding:32px;background:#050507;color:#e4e4e7;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif;line-height:1.5}
      main{max-width:900px;margin:0 auto}
      h1{margin:0 0 8px;color:#fff;font-size:24px}
      p{margin:0 0 24px;color:#a1a1aa;font-size:14px}
      a{color:#60a5fa}
      .card{border:1px solid #27272a;background:#0a0a0e;border-radius:12px;padding:16px;margin-bottom:12px}
      .row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .method{font-family:ui-monospace,monospace;font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;background:#18181b;color:#34d399;text-transform:uppercase}
      .path{font-family:ui-monospace,monospace;font-size:13px;color:#fff}
      .tag{margin-left:auto;font-size:11px;color:#a1a1aa;border:1px solid #27272a;border-radius:999px;padding:2px 8px}
      .desc{margin-top:6px;font-size:13px;color:#a1a1aa}
    </style>
  </head>
  <body>
    <main>
      <h1>BuildScape API Reference</h1>
      <p>Machine-readable OpenAPI 3.0.3 schema: <a href="/api/docs/openapi.json">/api/docs/openapi.json</a></p>
      ${Object.entries(openApiSpec.paths)
        .flatMap(([path, methods]) =>
          Object.entries(methods).map(
            ([method, op]) => `<div class="card"><div class="row"><span class="method">${method}</span><span class="path">${path}</span><span class="tag">${op.tags?.[0] ?? "API"}</span></div><div class="desc">${op.summary}</div></div>`
          )
        )
        .join("")}
    </main>
  </body>
</html>`;

const router = Router();

router.get("/openapi.json", (_req, res) => {
  res.json(openApiSpec);
});

router.get("/", (_req, res) => {
  res.type("html").send(docsHtml);
});

export default router;
