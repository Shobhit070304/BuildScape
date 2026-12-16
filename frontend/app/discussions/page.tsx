import type { Metadata } from "next";
import { fetchInitialDiscussionsFromDb } from "@/lib/serverApi";
import { DiscussionsView } from "@/components/DiscussionsView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Community Discussions — BuildScape",
  description:
    "Ask architecture questions, share project showcases, and debug engineering phases with fellow BuildScape builders.",
  alternates: { canonical: "/discussions" },
};

export default async function DiscussionsPage({
  searchParams,
}: {
  searchParams: Promise<{ projectSlug?: string }>;
}) {
  const { projectSlug } = await searchParams;
  const { discussions, projects } = await fetchInitialDiscussionsFromDb();
  return (
    <DiscussionsView
      initialDiscussions={discussions}
      initialProjects={projects}
      initialProjectSlug={projectSlug || ""}
    />
  );
}
