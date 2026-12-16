import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchProjectsFromDb } from "@/lib/projects";
import { getTrackBySlug } from "@/lib/tracks";
import { TrackView } from "@/components/TrackView";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ track: string }>;
}): Promise<Metadata> {
  const { track } = await params;
  const meta = getTrackBySlug(track.toLowerCase());
  if (!meta) return { title: "Track Not Found | BuildScape" };
  return {
    title: `${meta.name} Engineering Track — BuildScape`,
    description: meta.shortDescription,
    alternates: { canonical: `/tracks/${meta.slug}` },
  };
}

export default async function DedicatedTrackPage({
  params,
}: {
  params: Promise<{ track: string }>;
}) {
  const { track } = await params;
  const trackSlug = track.toLowerCase();
  if (!getTrackBySlug(trackSlug)) {
    notFound();
  }

  const initialProjects = await fetchProjectsFromDb();
  return <TrackView trackSlug={trackSlug} initialProjects={initialProjects} />;
}
