import { z } from "zod";

export const projectCategories = ["Frontend", "Backend", "Full-Stack", "AI", "Systems"] as const;
export const projectDifficulties = ["Beginner", "Intermediate", "Advanced"] as const;
export const discussionCategories = ["general", "question", "showcase", "architecture", "tip"] as const;
export const issueCategories = ["outdated", "broken", "unclear", "other"] as const;
export const issueStatuses = ["open", "in_review", "resolved"] as const;

const nonEmptyItemSchema = z
  .string({ message: "List items must be text" })
  .trim()
  .min(1, "List items cannot be empty")
  .max(200, "List items must be at most 200 characters");

export const projectTaskSchema = z.object({
  id: z.string({ message: "Task ID is required" }).trim().min(1, "Task ID is required").max(64),
  title: z.string({ message: "Task title is required" }).trim().min(1, "Task title is required").max(200),
});

export const projectPhaseSchema = z.object({
  id: z
    .string({ message: "Phase ID is required" })
    .regex(/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/, "Phase ID must use letters, numbers, and hyphens")
    .max(64),
  orderIndex: z.number({ message: "Phase orderIndex must be a number" }).int().min(1),
  title: z.string({ message: "Phase title is required" }).trim().min(1, "Phase title is required").max(160),
  summary: z.string({ message: "Phase summary is required" }).trim().min(1, "Phase summary is required").max(2000),
  estimatedMinutes: z
    .number()
    .finite()
    .min(1, "Estimated minutes must be between 1 and 10000")
    .max(10000, "Estimated minutes must be between 1 and 10000")
    .optional(),
  tasks: z.array(projectTaskSchema).max(40, "Phase tasks must contain at most 40 items").optional(),
  content: z
    .string({ message: "Phase content is required" })
    .trim()
    .min(1, "Phase content is required")
    .max(100_000, "Phase content must be at most 100000 characters"),
});

export const projectInputSchema = z
  .object({
    slug: z
      .string({ message: "Slug is required" })
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must use lowercase letters, numbers, and single hyphens")
      .max(64),
    title: z.string({ message: "Title is required" }).trim().min(1, "Title is required").max(120),
    tagline: z.string({ message: "Tagline is required" }).trim().min(1, "Tagline is required").max(240),
    track: z.string({ message: "Track is required" }).trim().min(1, "Track is required").max(80),
    category: z.enum(projectCategories, { message: "Choose a valid project category" }),
    difficulty: z.enum(projectDifficulties, { message: "Choose a valid project difficulty" }),
    estimatedHours: z
      .number({ message: "Estimated hours must be a number" })
      .finite()
      .min(1, "Estimated hours must be between 1 and 5000")
      .max(5000, "Estimated hours must be between 1 and 5000"),
    description: z.string().max(20_000, "Description must be at most 20000 characters").optional(),
    deliverable: z.string().max(2000, "Deliverable must be at most 2000 characters").optional(),
    isPublished: z.boolean({ message: "Published status must be a boolean" }).optional(),
    whatYouWillLearn: z.array(nonEmptyItemSchema).optional(),
    prerequisites: z.array(nonEmptyItemSchema).optional(),
    techStack: z
      .array(nonEmptyItemSchema, { message: "Add between 1 and 30 technologies" })
      .min(1, "Add between 1 and 30 technologies")
      .max(30, "Add between 1 and 30 technologies"),
    phases: z
      .array(projectPhaseSchema, { message: "Add between 1 and 40 phases" })
      .min(1, "Add between 1 and 40 phases")
      .max(40, "Add between 1 and 40 phases"),
  })
  .superRefine((data, ctx) => {
    const phaseIds = new Set<string>();
    data.phases.forEach((phase, index) => {
      if (phaseIds.has(phase.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Phase ${index + 1} ID must be unique and use letters, numbers, and hyphens`,
          path: ["phases", index, "id"],
        });
      }
      phaseIds.add(phase.id);
      if (phase.orderIndex !== index + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Phase ${index + 1} order must be ${index + 1}`,
          path: ["phases", index, "orderIndex"],
        });
      }
      const taskIds = new Set<string>();
      (phase.tasks ?? []).forEach((task, taskIdx) => {
        if (taskIds.has(task.id)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Phase ${index + 1} has duplicate task ID "${task.id}"`,
            path: ["phases", index, "tasks", taskIdx, "id"],
          });
        }
        taskIds.add(task.id);
      });
    });
  });

export const createDiscussionSchema = z.object({
  title: z
    .string({ message: "Discussion title is required" })
    .trim()
    .min(5, "Title must be between 5 and 200 characters")
    .max(200, "Title must be between 5 and 200 characters"),
  content: z
    .string({ message: "Discussion content is required" })
    .trim()
    .min(10, "Content must be between 10 and 20,000 characters")
    .max(20_000, "Content must be between 10 and 20,000 characters"),
  category: z.enum(discussionCategories).optional().catch("general"),
  projectSlug: z.string().trim().optional(),
  phaseId: z.string().trim().optional(),
});

export const createCommentSchema = z.object({
  content: z
    .string({ message: "Comment content cannot be blank" })
    .trim()
    .min(2, "Comment must be between 2 and 10,000 characters")
    .max(10_000, "Comment must be between 2 and 10,000 characters"),
  parentId: z.string().trim().optional(),
});

export const reviewInputSchema = z.object({
  rating: z.coerce
    .number({ message: "Rating must be an integer between 1 and 5" })
    .int("Rating must be an integer between 1 and 5")
    .min(1, "Rating must be an integer between 1 and 5")
    .max(5, "Rating must be an integer between 1 and 5"),
  headline: z.string().trim().max(100).optional().default(""),
  comment: z
    .string({ message: "Review comment must be at least 10 characters long" })
    .trim()
    .min(10, "Review comment must be at least 10 characters long")
    .max(1000, "Review comment must be 1000 characters or fewer"),
});

export const supportInquirySchema = z.object({
  name: z.string().trim().min(2, "Please enter your name (2–80 characters).").max(80, "Please enter your name (2–80 characters)."),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address.").max(160, "Please enter a valid email address."),
  subject: z.string().trim().min(3, "Please enter a short subject (3–140 characters).").max(140, "Please enter a short subject (3–140 characters)."),
  message: z.string().trim().min(10, "Please enter your message (10–3,000 characters).").max(3000, "Please enter your message (10–3,000 characters)."),
});

export const analyticsEventSchema = z.object({
  name: z.enum(["sample_opened", "sample_task_completed", "sample_tour_completed", "phase_completed"], {
    message: "Unsupported event",
  }),
  projectSlug: z.string().regex(/^[a-z0-9-]{1,120}$/).optional(),
});

export const reportIssueSchema = z.object({
  category: z.enum(issueCategories, { message: "Choose a valid issue category" }),
  message: z.string().trim().min(1, "Describe the issue in 1–2,000 characters").max(2000, "Describe the issue in 1–2,000 characters"),
});

export const updateIssueStatusSchema = z.enum(issueStatuses, { message: "Choose a valid issue status" });

export const verifyPhaseSchema = z.object({
  summary: z
    .string({ message: "Explain what you built or learned (at least 30 characters)." })
    .trim()
    .min(30, "Explain what you built or learned in at least 30 characters.")
    .max(1500, "Verification summary must be 1,500 characters or fewer."),
});
