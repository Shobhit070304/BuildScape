import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { FooterSection } from "@/components/landing/FooterSection";

export const metadata: Metadata = {
  title: "Changelog — BuildScape",
  description: "Recent platform improvements, security updates, and workspace features in BuildScape.",
  alternates: { canonical: "/changelog" },
};

const RELEASES = [
  {
    date: "Dec 2026",
    version: "v1.4",
    title: "GitHub Sign-In, Session Controls, Notifications & Support",
    items: [
      "Added GitHub OAuth sign-in and account linking alongside Google OAuth.",
      "Added active session tracking, per-device revocation, sign out of all devices, JSON data export, and permanent account deletion.",
      "Added an in-app notification center and Resend transactional emails for welcome, discussion replies, accepted solutions, and resolved curriculum reports.",
      "Added Markdown preview and .md export for private workspace phase notes, plus a celebratory signup welcome animation.",
      "Published Privacy Policy, Terms of Service, Support Center, and Changelog pages.",
    ],
  },
  {
    date: "Apr 2026",
    version: "v1.3",
    title: "Scoped AI Task Assistant & Sample Workspace",
    items: [
      "Added a no-signup Node.js sample workspace at /try with a guided tour.",
      "Added a task-scoped AI assistant inside the project workspace with Redis history and rate limiting.",
      "Added curriculum issue reporting directly inside each project phase.",
    ],
  },
  {
    date: "Mar 2026",
    version: "v1.2",
    title: "Community Discussions, Activity Heatmap & Public Profiles",
    items: [
      "Launched threaded Community Discussions with upvotes and accepted solutions.",
      "Added a 365-day coding streak and activity heatmap on private and public developer profiles.",
      "Added interactive Mermaid architecture diagram zoom, pan, and PNG/SVG export.",
    ],
  },
];

export default function ChangelogPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen w-full bg-[#050507] text-white pb-24 pt-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="border-b border-white/[0.08] pb-6 mb-10">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-neutral-300 mb-3">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>Product Updates</span>
            </div>
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-white">
              Changelog
            </h1>
            <p className="mt-2 text-sm text-neutral-400">
              A clear log of platform improvements and new capabilities shipped to BuildScape.
            </p>
          </div>

          <div className="space-y-8">
            {RELEASES.map((release) => (
              <article
                key={release.version}
                className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="rounded-md border border-white/15 bg-white/[0.05] px-2.5 py-0.5 font-mono text-xs font-semibold text-white">
                    {release.version}
                  </span>
                  <span className="font-mono text-xs text-neutral-500">{release.date}</span>
                </div>
                <h2 className="text-lg font-bold text-white mb-3">{release.title}</h2>
                <ul className="list-disc pl-5 space-y-2 text-xs sm:text-sm text-neutral-300 leading-relaxed">
                  {release.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  );
}
