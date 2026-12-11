import { notFound } from "next/navigation";
import { fetchProjectsFromDb } from "@/lib/projects";
import { getTrackBySlug } from "@/lib/tracks";
import { TrackView } from "@/components/TrackView";

export const revalidate = 300;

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
