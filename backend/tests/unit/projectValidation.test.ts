import { describe, expect, it } from "vitest";
import { validateProjectInput } from "../../src/services/projectValidation";
import { HttpError } from "../../src/services/httpError";
import { buildSampleProjectInput } from "../helpers/db";

describe("validateProjectInput", () => {
  it("accepts a valid published or draft project", () => {
    expect(() => validateProjectInput(buildSampleProjectInput())).not.toThrow();
    expect(() => validateProjectInput(buildSampleProjectInput({ isPublished: false }))).not.toThrow();
  });

  it("rejects uppercase or malformed slugs", () => {
    expect(() => validateProjectInput(buildSampleProjectInput({ slug: "Bad_Slug!" }))).toThrow(HttpError);
  });

  it("rejects non-boolean isPublished flags", () => {
    expect(() => validateProjectInput(buildSampleProjectInput({ isPublished: "true" }))).toThrow(HttpError);
  });

  it("rejects duplicate phase IDs or wrong orderIndex", () => {
    const base = buildSampleProjectInput();
    const duplicated = buildSampleProjectInput({
      phases: [
        base.phases[0],
        { ...base.phases[0], orderIndex: 2 },
      ],
    });
    expect(() => validateProjectInput(duplicated)).toThrow(/unique/i);

    const wrongOrder = buildSampleProjectInput({
      phases: [{ ...base.phases[0], orderIndex: 3 }],
    });
    expect(() => validateProjectInput(wrongOrder)).toThrow(/order must be 1/i);
  });
});
