import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Engineering Log — BuildScape",
  description:
    "Architecture notes, engineering build logs, and lessons from building real production systems on BuildScape.",
  alternates: { canonical: "/blog" },
};

export default function BlogLayout({ children }: { children: ReactNode }) {
  return children;
}
