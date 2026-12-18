import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../src/app";
import { Project } from "../../src/models/Project";
import {
  buildSampleProjectInput,
  clearTestDb,
  createAuthenticatedUser,
  startTestDb,
  stopTestDb,
} from "../helpers/db";

const app = createApp();

describe("Discussions, comments, upvotes & accepted solutions", () => {
  beforeAll(async () => {
    await startTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  afterAll(async () => {
    await stopTestDb();
  });

  it("supports creating discussions on published projects, toggling upvotes, and accepting solutions", async () => {
    const author = await createAuthenticatedUser({ name: "Author User" });
    const helper = await createAuthenticatedUser({ name: "Helper User" });
    await Project.create(buildSampleProjectInput());

    const createRes = await request(app)
      .post("/api/discussions")
      .set("Authorization", author.bearerHeader)
      .send({
        title: "How should I buffer partial TCP packets?",
        content: "When reading from a net.Socket stream, chunks can split headers mid-line.",
        category: "question",
        projectSlug: "tiny-http-server",
        phaseId: "phase-1",
      });
    expect(createRes.status).toBe(201);
    const discussionId = String(createRes.body.discussion._id);

    // Toggle upvote on, then off
    const upvoteOn = await request(app)
      .post(`/api/discussions/${discussionId}/upvote`)
      .set("Authorization", helper.bearerHeader);
    expect(upvoteOn.status).toBe(200);
    expect(upvoteOn.body).toEqual({ hasUpvoted: true, upvoteCount: 1 });

    const upvoteOff = await request(app)
      .post(`/api/discussions/${discussionId}/upvote`)
      .set("Authorization", helper.bearerHeader);
    expect(upvoteOff.status).toBe(200);
    expect(upvoteOff.body).toEqual({ hasUpvoted: false, upvoteCount: 0 });

    // Helper comments
    const commentRes = await request(app)
      .post(`/api/discussions/${discussionId}/comments`)
      .set("Authorization", helper.bearerHeader)
      .send({ content: "Accumulate incoming Buffers until you see \\r\\n\\r\\n." });
    expect(commentRes.status).toBe(201);
    const commentId = String(commentRes.body.comment._id);

    // Non-author cannot accept a solution
    const unauthorizedAccept = await request(app)
      .post(`/api/discussions/${discussionId}/comments/${commentId}/accept`)
      .set("Authorization", helper.bearerHeader);
    expect(unauthorizedAccept.status).toBe(403);

    // Author accepts the solution
    const acceptRes = await request(app)
      .post(`/api/discussions/${discussionId}/comments/${commentId}/accept`)
      .set("Authorization", author.bearerHeader);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.isResolved).toBe(true);
    expect(acceptRes.body.acceptedCommentId).toBe(commentId);
  });
});
