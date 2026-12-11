import { fetchPublicProfilePageData } from "@/lib/serverApi";
import { PublicProfileView } from "@/components/PublicProfileView";

export const revalidate = 60;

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
