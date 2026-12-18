import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { Project } from "../../src/models/Project";
import { invalidateProjectCache, invalidateStatsCache } from "../../src/services/cache.service";
import {
  buildSampleProjectInput,
  clearTestDb,
  createAuthenticatedUser,
  startTestDb,
  stopTestDb,
} from "../helpers/db";

const app = createApp();

describe("Project publishing visibility & student progress", () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
    await invalidateProjectCache("draft-guide", "tiny-http-server");
    await invalidateStatsCache();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  it("hides unpublished draft projects from public endpoints and blocks non-admins from admin routes", async () => {
    const learner = await createAuthenticatedUser({ role: "user" });
    const admin = await createAuthenticatedUser({ role: "admin" });

    await Project.create(buildSampleProjectInput({ slug: "draft-guide", title: "Draft Guide", isPublished: false }));
    await Project.create(buildSampleProjectInput({ slug: "tiny-http-server", isPublished: true }));

    const publicList = await request(app).get("/api/projects");
    expect(publicList.status).toBe(200);
    expect(publicList.body.projects.map((p: { slug: string }) => p.slug)).toEqual(["tiny-http-server"]);

    const draftDetail = await request(app).get("/api/projects/draft-guide");
    expect(draftDetail.status).toBe(404);

    const draftEnroll = await request(app)
      .post("/api/projects/draft-guide/enroll")
      .set("Authorization", learner.bearerHeader);
    expect(draftEnroll.status).toBe(404);

    const stats = await request(app).get("/api/projects/stats/public");
    expect(stats.status).toBe(200);
    expect(stats.body.stats.totalProjects).toBe(1);

    const forbiddenAdmin = await request(app)
      .get("/api/admin/projects")
      .set("Authorization", learner.bearerHeader);
    expect(forbiddenAdmin.status).toBe(403);

    const adminList = await request(app)
      .get("/api/admin/projects")
      .set("Authorization", admin.bearerHeader);
    expect(adminList.status).toBe(200);
    expect(adminList.body.projects).toHaveLength(2);

    const publishRes = await request(app)
      .put("/api/projects/draft-guide")
      .set("Authorization", admin.bearerHeader)
      .send(buildSampleProjectInput({ slug: "draft-guide", title: "Draft Guide", isPublished: true }));
    expect(publishRes.status).toBe(200);

    const publicDetailAfterPublish = await request(app).get("/api/projects/draft-guide");
    expect(publicDetailAfterPublish.status).toBe(200);
    expect(publicDetailAfterPublish.body.project.slug).toBe("draft-guide");
  });

  it("tracks enrollment, task toggles, automatic phase completion, and reset cleanly", async () => {
    const learner = await createAuthenticatedUser({ role: "user" });
    await Project.create(buildSampleProjectInput());

    const beforeEnroll = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/complete")
      .set("Authorization", learner.bearerHeader);
    expect(beforeEnroll.status).toBe(403);

    const enrollRes = await request(app)
      .post("/api/projects/tiny-http-server/enroll")
      .set("Authorization", learner.bearerHeader);
    expect(enrollRes.status).toBe(200);

    const t1 = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/tasks/task-1-1/toggle")
      .set("Authorization", learner.bearerHeader)
      .send({ completed: true });
    expect(t1.status).toBe(200);
    expect(t1.body.phaseCompleted).toBe(false);

    const t2 = await request(app)
      .post("/api/projects/tiny-http-server/phases/phase-1/tasks/task-1-2/toggle")
      .set("Authorization", learner.bearerHeader)
      .send({ completed: true });
    expect(t2.status).toBe(200);
    expect(t2.body.phaseCompleted).toBe(true);

    const progress = await request(app)
      .get("/api/projects/tiny-http-server/progress")
      .set("Authorization", learner.bearerHeader);
    expect(progress.status).toBe(200);
    expect(progress.body.enrolled).toBe(true);
    expect(progress.body.completedPhases).toHaveLength(1);
    expect(progress.body.completedTasks["phase-1"]).toEqual(["task-1-1", "task-1-2"]);

    const uncomplete = await request(app)
      .delete("/api/projects/tiny-http-server/phases/phase-1/complete")
      .set("Authorization", learner.bearerHeader);
    expect(uncomplete.status).toBe(200);

    const progressAfter = await request(app)
      .get("/api/projects/tiny-http-server/progress")
      .set("Authorization", learner.bearerHeader);
    expect(progressAfter.body.completedPhases).toHaveLength(0);
  });
});
