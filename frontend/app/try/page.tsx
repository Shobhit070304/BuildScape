import type { Metadata } from "next";
import { ProjectWorkspaceView } from "@/components/ProjectWorkspaceView";
import { SAMPLE_PROJECT } from "@/lib/sampleProject";

export const metadata: Metadata = {
  title: "Try a Sample Build — BuildScape",
  description: "Follow a small Node.js project guide without creating an account. Progress stays in this browser.",
  alternates: { canonical: "/try" },
  robots: { index: true, follow: true },
};

export default function TryProjectPage() {
  return <ProjectWorkspaceView initialProject={SAMPLE_PROJECT} slug={SAMPLE_PROJECT.slug} guestPreview />;
}
