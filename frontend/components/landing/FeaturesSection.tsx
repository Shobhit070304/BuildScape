import { BookOpenCheck, Bot, CheckSquare, GitBranch } from "lucide-react";

const features = [
  { icon: BookOpenCheck, title: "Project guides", body: "Read practical, phase-by-phase instructions for the existing project guides." },
  { icon: CheckSquare, title: "Progress tracking", body: "Save task and phase progress for full projects after signing in. Checklists reflect your own updates." },
  { icon: Bot, title: "Focused project help", body: "Ask the assistant about a project's current phase, its technologies, or an implementation problem." },
  { icon: GitBranch, title: "Your code stays yours", body: "Build locally in your editor. The workspace does not run or inspect code on your computer." },
];

export function FeaturesSection() {
  return (
    <section id="features" className="border-b border-white/[0.08] py-20 sm:py-24">
      <div className="mb-12 text-center">
        <span className="pill-mono">A CLEAR PLACE TO BUILD</span>
        <h2 className="mb-2 mt-3 font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Useful structure, without taking over your editor.</h2>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-neutral-400">Browse the guide, build locally, and use the workspace to keep your place.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {features.map(({ icon: Icon, title, body }) => (
          <article key={title} className="flex gap-4 rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-5 sm:p-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"><Icon className="h-5 w-5 text-neutral-200" /></span>
            <div><h3 className="text-sm font-semibold text-white">{title}</h3><p className="mt-1.5 text-sm leading-relaxed text-neutral-400">{body}</p></div>
          </article>
        ))}
      </div>
    </section>
  );
}
