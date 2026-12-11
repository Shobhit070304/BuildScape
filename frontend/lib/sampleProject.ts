import type { Project } from "@/lib/projects";

export const SAMPLE_PROJECT_SLUG = "node-api-starter";

export const SAMPLE_PROJECT: Project = {
  id: SAMPLE_PROJECT_SLUG,
  slug: SAMPLE_PROJECT_SLUG,
  title: "Build a Bookmark API",
  tagline: "A complete, no-signup Node.js guide that takes you from an empty folder to a tested JSON API with validation and automated tests.",
  description:
    "A hands-on sample project built with zero external dependencies using Node.js 20+ built-ins (`node:http`, `node:crypto`, `node:test`). Progress is saved in this browser only.",
  category: "Backend",
  track: "Node.js",
  difficulty: "Beginner",
  estimatedHours: 2,
  techStack: ["Node.js", "JavaScript", "HTTP", "JSON", "node:test"],
  prerequisites: [
    "Basic JavaScript (functions, objects, async/await)",
    "A terminal and Node.js 20 or newer",
    "curl (or Postman / browser) to test endpoints",
  ],
  whatYouWillLearn: [
    "Structure an HTTP server cleanly by separating app wiring from process startup",
    "Read and safely bound streaming JSON request bodies in Node.js",
    "Validate titles and HTTP/HTTPS URLs and return structured 4xx errors",
    "Write fast, isolated integration tests using Node's built-in test runner",
  ],
  deliverable:
    "A runnable Bookmark API with health, list, and validated creation routes, backed by automated node:test checks and a README.",
  isPublished: true,
  phases: [
    {
      id: "phase-1",
      orderIndex: 1,
      title: "Start the server",
      summary: "Initialize a Node.js ESM project, separate app creation from server startup, and serve GET /health.",
      estimatedMinutes: 25,
      tasks: [
        { id: "task-1-1", title: "Create the project folder and configure package.json" },
        { id: "task-1-2", title: "Create the HTTP app and GET /health route" },
      ],
      content: `# Phase 1: Start the server

> **Time:** about 25 minutes  |  **Difficulty:** ★☆☆☆☆  |  **Theme:** *Clean foundations with zero dependencies.*

### Phase overview
Before adding routes or validation, we set up a clean ESM Node.js project and separate **app construction** (\`src/app.js\`) from **starting the TCP listener** (\`src/server.js\`). That single split lets our tests spin up the server on an ephemeral port later without port conflicts.

### Request lifecycle

\`\`\`mermaid
flowchart LR
    C[Client / curl] -->|HTTP Request| S["node:http Server (src/app.js)"]
    S -->|GET /health| H[Health Handler]
    S -->|Unknown Route| N[404 JSON Handler]
    H -->|200 OK + JSON| C
    N -->|404 + JSON| C
\`\`\`

---

### Task 1.1: Create the project folder and configure package.json

**What and why.** Native ES modules (\`"type": "module"\`) and Node's built-in \`--watch\` flag let you run modern JavaScript with zero extra packages.

**Build.** Run these commands in your terminal:

\`\`\`bash
mkdir bookmark-api
cd bookmark-api
mkdir src test
npm init -y
\`\`\`

Replace \`package.json\` with the configuration below:

\`\`\`json
{
  "name": "bookmark-api",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js",
    "test": "node --test"
  }
}
\`\`\`

**Try it.** Verify your Node version is 20+ and check the scripts:

\`\`\`bash
node -v
npm run
\`\`\`

---

### Task 1.2: Create the HTTP app and GET /health route

**What and why.** Every API needs a health endpoint for uptime checks and smoke testing, and a consistent JSON 404 fallback so clients never receive blank responses.

**Build.** Create \`src/app.js\`:

\`\`\`javascript
import http from "node:http";

export function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

export function createApp() {
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        uptimeSeconds: Math.floor(process.uptime()),
      });
    }

    return sendJson(res, 404, { error: "Route not found" });
  });
}
\`\`\`

Now create \`src/server.js\` to boot the server:

\`\`\`javascript
import { createApp } from "./app.js";

const PORT = Number(process.env.PORT) || 3000;
const server = createApp();

server.listen(PORT, () => {
  console.log(\`Bookmark API listening on http://localhost:\${PORT}\`);
});
\`\`\`

**Try it.** Start the dev server in one terminal and test \`/health\` and a missing route in a second terminal:

\`\`\`bash
# Terminal 1
npm run dev
\`\`\`

\`\`\`bash
# Terminal 2
curl -i http://localhost:3000/health
curl -i http://localhost:3000/missing
\`\`\`

You should see \`HTTP/1.1 200 OK\` with \`{"ok":true,"uptimeSeconds":...}\` and \`404\` with \`{"error":"Route not found"}\`.`,
    },
    {
      id: "phase-2",
      orderIndex: 2,
      title: "List bookmarks",
      summary: "Create an isolated in-memory bookmark store and expose GET /bookmarks.",
      estimatedMinutes: 25,
      tasks: [
        { id: "task-2-1", title: "Build the in-memory bookmark store" },
        { id: "task-2-2", title: "Return bookmarks from GET /bookmarks" },
      ],
      content: `# Phase 2: List bookmarks

> **Time:** about 25 minutes  |  **Difficulty:** ★☆☆☆☆  |  **Theme:** *Keep storage behind a small module boundary.*

### Phase overview
Instead of pushing directly to a global array inside route handlers, we put all bookmark state behind \`src/store.js\`. Later, swapping memory for SQLite or PostgreSQL only touches that one module.

### Task 2.1: Build the in-memory bookmark store

**What and why.** Returning shallow copies from the store prevents route handlers from mutating stored objects by accident, and \`crypto.randomUUID()\` generates collision-free IDs without a library.

**Build.** Create \`src/store.js\`:

\`\`\`javascript
import { randomUUID } from "node:crypto";

const bookmarks = [];

export function listBookmarks() {
  return bookmarks.map((item) => ({ ...item }));
}

export function addBookmark({ title, url }) {
  const record = {
    id: randomUUID(),
    title,
    url,
    createdAt: new Date().toISOString(),
  };
  bookmarks.unshift(record);
  return { ...record };
}

export function clearBookmarks() {
  bookmarks.length = 0;
}
\`\`\`

**Decision: object envelope vs bare array.** Returning \`{ bookmarks, count }\` instead of a bare \`[...]\` lets you add pagination metadata (\`nextCursor\`, \`total\`) later without breaking existing clients.

---

### Task 2.2: Return bookmarks from GET /bookmarks

**What and why.** Clients need a predictable read endpoint that returns an empty list cleanly before any bookmarks exist.

**Build.** Update \`src/app.js\` to import \`listBookmarks\` and handle \`GET /bookmarks\`:

\`\`\`javascript
import http from "node:http";
import { listBookmarks } from "./store.js";

export function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

export function createApp() {
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, {
        ok: true,
        uptimeSeconds: Math.floor(process.uptime()),
      });
    }

    if (req.method === "GET" && url.pathname === "/bookmarks") {
      const bookmarks = listBookmarks();
      return sendJson(res, 200, { bookmarks, count: bookmarks.length });
    }

    return sendJson(res, 404, { error: "Route not found" });
  });
}
\`\`\`

**Try it.** With \`npm run dev\` running, request the list endpoint:

\`\`\`bash
curl -s http://localhost:3000/bookmarks
\`\`\`

Expected response:

\`\`\`json
{"bookmarks":[],"count":0}
\`\`\``,
    },
    {
      id: "phase-3",
      orderIndex: 3,
      title: "Create and validate",
      summary: "Stream and bound JSON request bodies, validate title/URL inputs, and handle POST /bookmarks.",
      estimatedMinutes: 35,
      tasks: [
        { id: "task-3-1", title: "Parse and size-limit JSON request bodies" },
        { id: "task-3-2", title: "Validate title & URL and wire POST /bookmarks" },
      ],
      content: `# Phase 3: Create and validate

> **Time:** about 35 minutes  |  **Difficulty:** ★★☆☆☆  |  **Theme:** *Never trust raw network input.*

### Phase overview
Raw HTTP requests arrive as streams of \`Buffer\` chunks, not parsed objects. We write a bounded JSON body parser and a pure validation module so malformed payloads and unsafe URLs (like \`javascript:\`) are rejected with \`400\` instead of crashing the server.

### Task 3.1: Parse and size-limit JSON request bodies

**What and why.** Without a byte limit, a single client could stream gigabytes until Node runs out of memory. Bounding the stream to 64 KB protects the process.

**Build.** Create \`src/body.js\`:

\`\`\`javascript
export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const MAX_BODY_BYTES = 64 * 1024;

export async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new HttpError(413, "Request body exceeds 64 KB limit");
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    throw new HttpError(400, "Request body must be a JSON object");
  }

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new HttpError(400, "Request body must be a JSON object");
    }
    return parsed;
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(400, "Malformed JSON in request body");
  }
}
\`\`\`

---

### Task 3.2: Validate title & URL and wire POST /bookmarks

**What and why.** \`new URL(value)\` parses URLs strictly, and checking \`protocol\` ensures only \`http:\` and \`https:\` links are stored.

**Build.** Create \`src/validation.js\`:

\`\`\`javascript
import { HttpError } from "./body.js";

export function validateBookmarkInput(payload) {
  const rawTitle = payload?.title;
  const rawUrl = payload?.url;

  if (typeof rawTitle !== "string" || !rawTitle.trim()) {
    throw new HttpError(400, "title is required and must be a non-empty string");
  }

  const title = rawTitle.trim();
  if (title.length > 120) {
    throw new HttpError(400, "title must be 120 characters or fewer");
  }

  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new HttpError(400, "url is required");
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl.trim());
  } catch {
    throw new HttpError(400, "url must be a valid HTTP or HTTPS URL");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new HttpError(400, "url must start with http:// or https://");
  }

  return { title, url: parsedUrl.toString() };
}
\`\`\`

Now wire \`POST /bookmarks\` and error handling into \`src/app.js\`:

\`\`\`javascript
import http from "node:http";
import { addBookmark, listBookmarks } from "./store.js";
import { HttpError, readJsonBody } from "./body.js";
import { validateBookmarkInput } from "./validation.js";

export function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

export function createApp() {
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");

      if (req.method === "GET" && url.pathname === "/health") {
        return sendJson(res, 200, {
          ok: true,
          uptimeSeconds: Math.floor(process.uptime()),
        });
      }

      if (req.method === "GET" && url.pathname === "/bookmarks") {
        const bookmarks = listBookmarks();
        return sendJson(res, 200, { bookmarks, count: bookmarks.length });
      }

      if (req.method === "POST" && url.pathname === "/bookmarks") {
        const payload = await readJsonBody(req);
        const input = validateBookmarkInput(payload);
        const bookmark = addBookmark(input);
        return sendJson(res, 201, { bookmark });
      }

      return sendJson(res, 404, { error: "Route not found" });
    } catch (err) {
      if (err instanceof HttpError) {
        return sendJson(res, err.statusCode, { error: err.message });
      }
      console.error("Unhandled request error:", err);
      return sendJson(res, 500, { error: "Internal server error" });
    }
  });
}
\`\`\`

**Try it.** Test valid creation, validation failures, malformed JSON, and listing:

\`\`\`bash
# 1. Create a valid bookmark (201)
curl -i -X POST http://localhost:3000/bookmarks \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Node.js Docs","url":"https://nodejs.org/en/docs"}'

# 2. Reject empty title (400)
curl -i -X POST http://localhost:3000/bookmarks \\
  -H "Content-Type: application/json" \\
  -d '{"title":"   ","url":"https://nodejs.org"}'

# 3. Reject non-HTTP protocol (400)
curl -i -X POST http://localhost:3000/bookmarks \\
  -H "Content-Type: application/json" \\
  -d '{"title":"Bad link","url":"javascript:alert(1)"}'

# 4. Reject malformed JSON (400)
curl -i -X POST http://localhost:3000/bookmarks \\
  -H "Content-Type: application/json" \\
  -d '{not-valid-json'

# 5. List saved bookmarks (200)
curl -s http://localhost:3000/bookmarks
\`\`\``,
    },
    {
      id: "phase-4",
      orderIndex: 4,
      title: "Check the behavior",
      summary: "Write automated integration tests with node:test and document the API in README.md.",
      estimatedMinutes: 30,
      tasks: [
        { id: "task-4-1", title: "Write integration tests using node:test" },
        { id: "task-4-2", title: "Write setup and API instructions in README.md" },
      ],
      content: `# Phase 4: Check the behavior

> **Time:** about 30 minutes  |  **Difficulty:** ★★☆☆☆  |  **Theme:** *Verify contracts with repeatable tests.*

### Phase overview
Manual \`curl\` checks prove something worked once. An automated test suite proves it still works after your next edit. Because we split \`createApp()\` from \`server.listen()\`, our tests can boot the real HTTP server on an OS-assigned port (\`0\`) and test real network requests.

### Task 4.1: Write integration tests using node:test

**What and why.** Node's built-in \`node:test\` + \`node:assert/strict\` + global \`fetch\` require zero test frameworks and run in milliseconds.

**Build.** Create \`test/api.test.js\`:

\`\`\`javascript
import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { clearBookmarks } from "../src/store.js";

describe("Bookmark API", () => {
  let server;
  let baseUrl;

  before(async () => {
    server = createApp();
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    baseUrl = \`http://127.0.0.1:\${address.port}\`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    clearBookmarks();
  });

  it("GET /health returns ok: true", async () => {
    const res = await fetch(\`\${baseUrl}/health\`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
  });

  it("POST /bookmarks creates and GET /bookmarks returns it", async () => {
    const createRes = await fetch(\`\${baseUrl}/bookmarks\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "BuildScape",
        url: "https://buildscape.dev",
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.bookmark.title, "BuildScape");
    assert.ok(created.bookmark.id);

    const listRes = await fetch(\`\${baseUrl}/bookmarks\`);
    assert.equal(listRes.status, 200);
    const listed = await listRes.json();
    assert.equal(listed.count, 1);
    assert.equal(listed.bookmarks[0].url, "https://buildscape.dev/");
  });

  it("POST /bookmarks rejects invalid URLs and malformed JSON with 400", async () => {
    const badUrlRes = await fetch(\`\${baseUrl}/bookmarks\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Unsafe", url: "ftp://example.com" }),
    });
    assert.equal(badUrlRes.status, 400);

    const badJsonRes = await fetch(\`\${baseUrl}/bookmarks\`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(badJsonRes.status, 400);
  });
});
\`\`\`

**Try it.** Run the full test suite:

\`\`\`bash
npm test
\`\`\`

You should see all 3 tests pass with exit code \`0\`.

---

### Task 4.2: Write setup and API instructions in README.md

**What and why.** Clear setup commands and route examples make your project immediately runnable by anyone cloning your repository.

**Build.** Create \`README.md\`:

\`\`\`markdown
# Bookmark API

Zero-dependency Node.js 20+ JSON API for saving and listing bookmarks.

## Requirements
- Node.js 20 or newer

## Commands
- \`npm run dev\` — Start with file watching on port 3000
- \`npm start\` — Start production server
- \`npm test\` — Run built-in \`node:test\` integration suite

## Routes
- \`GET /health\` — Returns server status
- \`GET /bookmarks\` — Lists saved bookmarks
- \`POST /bookmarks\` — Validates \`{ title, url }\` and creates a bookmark

## Example
\`\`\`bash
curl -X POST http://localhost:3000/bookmarks \\
  -H "Content-Type: application/json" \\
  -d '{"title":"MDN Web Docs","url":"https://developer.mozilla.org"}'
\`\`\`
\`\`\`

### Finish
You now have a cleanly structured Node.js API with bounded body parsing, URL validation, and an integration test suite using only built-in Node modules. Sample progress checkboxes are self-reported and saved only in this browser.`,
    },
  ],
};
