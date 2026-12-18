import type { IProject } from "../models/Project";
import { parseWithZod } from "../lib/validation";
import { projectInputSchema } from "../schemas";

/** Validate the complete project shape used by the admin editor before persistence. */
export function validateProjectInput(value: unknown): asserts value is IProject {
  parseWithZod(projectInputSchema, value);
}
