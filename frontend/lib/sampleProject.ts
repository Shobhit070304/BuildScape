import type { Project } from "@/lib/projects";

export const SAMPLE_PROJECT_SLUG = "node-api-starter";

export const SAMPLE_PROJECT: Project = {
  id: SAMPLE_PROJECT_SLUG,
  slug: SAMPLE_PROJECT_SLUG,
  title: "Build a Bookmark API",
  tagline: "A short, no-signup Node.js guide that takes you from an empty folder to a working JSON API.",
  description: "A guided sample project. Progress is saved in this browser only.",
  category: "Backend",
  track: "Node.js",
  difficulty: "Beginner",
  estimatedHours: 1,
  techStack: ["Node.js", "JavaScript", "HTTP", "JSON"],
  prerequisites: ["Basic JavaScript", "Node.js 20 or newer"],
  whatYouWillLearn: ["Handle HTTP requests", "Validate input", "Return useful errors", "Write a small API test"],
  deliverable: "A small bookmark API with health, list, create, and input validation routes.",
  isPublished: true,
  phases: [
    {
      id: "phase-1", orderIndex: 1, title: "Start the server", summary: "Create a Node.js project and return a health response.", estimatedMinutes: 15,
      tasks: [
        { id: "task-1-1", title: "Create a project and add a start script" },
        { id: "task-1-2", title: "Return JSON from a health route" },
      ],
      content: `## Your goal\nCreate a small HTTP server that responds with JSON. Work in your own editor; this workspace is your guide.\n\n### Task 1.1: Create a project and add a start script\nMake a new folder, run \`npm init -y\`, then add a start script that runs your server file with Node.\n\n**Check your work:** Run \`npm start\` and confirm the process starts without an error.\n\n### Task 1.2: Return JSON from a health route\nCreate an HTTP server using Node's built-in \`node:http\` module. Add \`GET /health\` and return status 200 with \`{ "ok": true }\` as JSON.\n\n**Check your work:** Open \`http://localhost:3000/health\` or use \`curl http://localhost:3000/health\`. You should receive JSON, not an HTML page.\n\n### If you get stuck\nSet the response content type to \`application/json\`, then serialize the object with \`JSON.stringify\`.`,
    },
    {
      id: "phase-2", orderIndex: 2, title: "List bookmarks", summary: "Add a simple in-memory collection and a list route.", estimatedMinutes: 15,
      tasks: [
        { id: "task-2-1", title: "Keep bookmark records in an array" },
        { id: "task-2-2", title: "Return the collection from GET /bookmarks" },
      ],
      content: `## Your goal\nAdd a read route and return a consistent response shape. Data can live in memory for this short sample.\n\n### Task 2.1: Keep bookmark records in an array\nCreate an array for bookmark objects. Each bookmark should have an \`id\`, \`title\`, and \`url\`. Start with an empty array.\n\n### Task 2.2: Return the collection from GET /bookmarks\nAdd \`GET /bookmarks\`. Respond with status 200 and a JSON array. An empty array is a valid response before any bookmarks are added.\n\n**Check your work:** Request \`/bookmarks\` and confirm the body is valid JSON.\n\n### Design choice\nIn-memory data disappears when the server restarts. That keeps this starter small; a later project can add durable storage.`,
    },
    {
      id: "phase-3", orderIndex: 3, title: "Create and validate", summary: "Accept a bookmark and reject incomplete input clearly.", estimatedMinutes: 20,
      tasks: [
        { id: "task-3-1", title: "Parse a JSON request body" },
        { id: "task-3-2", title: "Validate title and URL before saving" },
      ],
      content: `## Your goal\nAdd \`POST /bookmarks\` and handle invalid input without crashing the server.\n\n### Task 3.1: Parse a JSON request body\nRead the request body, parse it as JSON, and return a clear 400 response if it is missing or malformed.\n\n### Task 3.2: Validate title and URL before saving\nRequire a non-empty title and a valid HTTP or HTTPS URL. Return status 201 and the created bookmark when valid. Return status 400 with a short error message when invalid.\n\n**Check your work:** Send a valid JSON body with curl. Then try an empty title and a malformed URL; both should return 400.\n\n### If you get stuck\nUse \`new URL(value)\` inside a try/catch, then allow only the \`http:\` and \`https:\` protocols.`,
    },
    {
      id: "phase-4", orderIndex: 4, title: "Check the behavior", summary: "Add a built-in Node test and document how to run the API.", estimatedMinutes: 20,
      tasks: [
        { id: "task-4-1", title: "Add a Node test for the health route" },
        { id: "task-4-2", title: "Write setup and route instructions" },
      ],
      content: `## Your goal\nAdd one repeatable check and leave a short README so another person can run your build.\n\n### Task 4.1: Add a Node test for the health route\nUse Node's built-in \`node:test\` and \`fetch\` (or your preferred test client) to check that the health route returns status 200 and \`ok: true\`. Add a \`test\` script using \`node --test\`.\n\n**Check your work:** Run \`npm test\` and confirm it exits successfully. The workspace does not run your code or inspect your repository.\n\n### Task 4.2: Write setup and route instructions\nAdd a README with the Node version, install/start/test commands, and the routes your API supports. Include one example request for creating a bookmark.\n\n### Finish\nYou now have a small API, input checks, and a repeatable local test. Progress checkboxes are self-reported and saved only in this browser.`,
    },
  ],
};
