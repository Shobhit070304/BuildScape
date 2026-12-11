import Link from "next/link";
import { ArrowRight, BookOpen, GitBranch, Layers3 } from "lucide-react";

const guideDetails = [
  { icon: BookOpen, title: "Read the project brief", body: "See the goal, prerequisites, and topics before you commit to a build." },
  { icon: Layers3, title: "Move through phases", body: "Each guide breaks the work into smaller steps with task checklists." },
  { icon: GitBranch, title: "Build in your own repository", body: "Use your own tools and decide how you want to publish your work." },
];

export function CurriculumMatrixSection() {
  return (
    <section className="relative border-b border-white/[0.06] py-20 sm:py-24">
      <div className="mb-10 max-w-2xl">
        <span className="pill-mono">PROJECT GUIDES</span>
        <h2 className="mb-2 mt-3 font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">A project path you can inspect before you start.</h2>
        <p className="text-sm leading-relaxed text-neutral-400">Choose from the existing project guides, or try the short Node.js sample without an account.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {guideDetails.map(({ icon: Icon, title, body }) => (
          <article key={title} className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-5">
            <Icon className="mb-4 h-5 w-5 text-neutral-300" />
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-400">{body}</p>
          </article>
        ))}
      </div>
      <Link href="/projects" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-neutral-300">Browse all projects <ArrowRight className="h-4 w-4" /></Link>
    </section>
  );
}
