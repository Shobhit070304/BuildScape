import { fetchInitialDiscussionsFromDb } from "@/lib/serverApi";
import { DiscussionsView } from "@/components/DiscussionsView";

export const revalidate = 60;

export default async function DiscussionsPage() {
  const { discussions, projects } = await fetchInitialDiscussionsFromDb();
  return (
    <DiscussionsView
      initialDiscussions={discussions}
      initialProjects={projects}
    />
  );
}
