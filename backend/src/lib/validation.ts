import { z } from "zod";
import { HttpError } from "../services/httpError";

/** Validate unknown input with a Zod schema and raise a clean 400 HttpError on failure. */
export function parseWithZod<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new HttpError(400, firstIssue?.message || "Invalid request data");
  }
  return result.data;
}
