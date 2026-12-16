import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Discussion Thread — BuildScape",
  description: "Engineering Q&A, architecture tradeoffs, and project troubleshooting on BuildScape.",
};

export default function DiscussionThreadLayout({ children }: { children: ReactNode }) {
  return children;
}
