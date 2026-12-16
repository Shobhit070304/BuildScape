import type { Metadata } from "next";
import { fetchPublicProfilePageData } from "@/lib/serverApi";
import { PublicProfileView } from "@/components/PublicProfileView";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const { profile } = await fetchPublicProfilePageData(username);
  if (!profile) {
    return {
      title: `@${username} — BuildScape Profile`,
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${profile.name} (@${profile.username}) — BuildScape`,
    description: profile.bio || `Engineering portfolio and completed builds for ${profile.name} on BuildScape.`,
    alternates: { canonical: `/profile/${encodeURIComponent(profile.username)}` },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const { profile, stats, projects, activity } = await fetchPublicProfilePageData(username);

  return (
    <PublicProfileView
      username={username}
      initialProfile={profile}
      initialStats={stats}
      initialProjects={projects}
      initialActivity={activity}
    />
  );
}
