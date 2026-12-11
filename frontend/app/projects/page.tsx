import { fetchProjectsFromDb } from "@/lib/projects";
import { ProjectsLibraryView } from "@/components/ProjectsLibraryView";

export const revalidate = 300;

export default async function ProjectsPage() {
  const initialProjects = await fetchProjectsFromDb();
  return <ProjectsLibraryView initialProjects={initialProjects} />;
}
