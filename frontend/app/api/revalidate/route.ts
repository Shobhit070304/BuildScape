import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: "Revalidation is not configured" }, { status: 503 });
  }

  const provided = request.headers.get("x-revalidate-secret")?.trim() || "";
  if (!provided || !secretsMatch(provided, secret)) {
    return NextResponse.json({ error: "Invalid revalidation secret" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as { slug?: unknown; tags?: unknown };
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === "string" && t.length > 0 && t.length <= 120)
    : ["projects"];

  for (const tag of tags) {
    revalidateTag(tag, "max");
  }
  revalidatePath("/");
  revalidatePath("/projects");

  if (typeof body.slug === "string" && /^[a-z0-9-]+$/.test(body.slug)) {
    revalidatePath(`/projects/${body.slug}`);
    revalidatePath(`/projects/${body.slug}/workspace`);
  }

  return NextResponse.json({ revalidated: true, tags });
}
