import { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";
import { fetchProjectsFromDb } from "@/lib/projects";
import { fetchInitialDiscussionsFromDb } from "@/lib/serverApi";
import { getAllBlogPosts } from "@/lib/blog";
import { TRACKS_DATA } from "@/lib/tracks";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  let projectSlugs: string[] = [];
  let discussionIds: string[] = [];
  try {
    const [projects, discResult] = await Promise.all([
      fetchProjectsFromDb(),
      fetchInitialDiscussionsFromDb(),
    ]);
    if (projects && projects.length > 0) {
      projectSlugs = Array.from(new Set(projects.map((p) => p.slug)));
    }
    if (discResult?.discussions?.length) {
      discussionIds = discResult.discussions.map((d) => d.id);
    }
  } catch (err) {
    console.warn("Sitemap: using fallback routes due to DB API error", err);
  }

  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}`, lastModified: now, changeFrequency: "daily", priority: 1.0 },
    { url: `${siteUrl}/projects`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/try`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${siteUrl}/blog`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/discussions`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${siteUrl}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.5 },
    { url: `${siteUrl}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${siteUrl}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  const trackRoutes: MetadataRoute.Sitemap = Object.keys(TRACKS_DATA).map((track) => ({
    url: `${siteUrl}/tracks/${track}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.85,
  }));

  const projectRoutes: MetadataRoute.Sitemap = projectSlugs.map((slug) => ({
    url: `${siteUrl}/projects/${slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const blogRoutes: MetadataRoute.Sitemap = getAllBlogPosts().map((post) => ({
    url: `${siteUrl}/blog/${post.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.65,
  }));

  const discussionRoutes: MetadataRoute.Sitemap = discussionIds.map((id) => ({
    url: `${siteUrl}/discussions/${id}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.6,
  }));

  return [...staticRoutes, ...trackRoutes, ...projectRoutes, ...blogRoutes, ...discussionRoutes];
}
