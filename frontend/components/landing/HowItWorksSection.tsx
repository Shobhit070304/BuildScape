import { BookOpen, Code2, ListChecks } from "lucide-react";

const steps = [
  { icon: BookOpen, title: "Choose a project", body: "Preview the goal, tools, and prerequisites before you begin." },
  { icon: Code2, title: "Build in your editor", body: "Follow a project guide and write the code on your own machine." },
  { icon: ListChecks, title: "Track your progress", body: "Mark tasks as you finish. For full projects, sign in to keep progress with your account." },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="relative border-b border-white/[0.08] py-20 sm:py-24">
      <div className="mb-12 text-center">
        <span className="pill-mono">HOW BUILDSCAPE WORKS</span>
        <h2 className="mb-2 mt-3 font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">A guide for the work you do yourself.</h2>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-neutral-400">BuildScape gives you a clear path and a place to keep track of it. Your code runs in your own environment.</p>
      </div>
      <div className="grid gap-5 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, body }, index) => (
          <article key={title} className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6 sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]"><Icon className="h-5 w-5 text-white" /></span>
              <span className="font-mono text-xl font-bold text-neutral-600">0{index + 1}</span>
            </div>
            <h3 className="mb-2 text-base font-bold text-white">{title}</h3>
            <p className="text-sm leading-relaxed text-neutral-400">{body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
