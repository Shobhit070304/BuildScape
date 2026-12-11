import Link from "next/link";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";

const facts = [
  "Task and phase checkboxes record learner-reported progress.",
  "Build and run commands are shown in the project guide.",
  "A repository submission is separate from a completed checklist.",
];

export function VerificationEngineSection() {
  return (
    <section className="relative border-b border-white/[0.06] py-20 sm:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <span className="pill-mono"><Info className="h-3 w-3" /> HONEST PROGRESS</span>
          <h2 className="mb-3 mt-3 font-sans text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">You stay in control of your code.</h2>
          <p className="text-sm leading-relaxed text-neutral-400">BuildScape provides instructions and progress tracking. You run your project and its tests locally; a checked box does not mean BuildScape has inspected your code.</p>
        </div>
        <div className="space-y-3 lg:col-span-7">
          {facts.map((fact) => (
            <div key={fact} className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0A0A0E] p-4 text-sm leading-relaxed text-neutral-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400" />{fact}
            </div>
          ))}
          <Link href="/try" className="inline-flex items-center gap-2 px-1 pt-2 text-sm font-semibold text-white hover:text-neutral-300">See the sample workspace <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </div>
    </section>
  );
}
