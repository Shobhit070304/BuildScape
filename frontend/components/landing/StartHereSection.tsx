import Link from "next/link";
import { ArrowRight, Check, Clock3, HardDrive, Terminal } from "lucide-react";

const details = [
  { icon: Clock3, title: "Short guided steps", body: "Build one small part at a time." },
  { icon: Terminal, title: "Use your own editor", body: "Run the commands on your machine." },
  { icon: HardDrive, title: "No account needed", body: "Sample progress stays in this browser." },
];

export function StartHereSection() {
  return (
    <section className="relative border-b border-white/[0.06] py-16 sm:py-20">
      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <span className="pill-mono">START WITH A SAMPLE</span>
          <h2 className="mt-4 font-sans text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Try a real build before you sign up.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-400">
            Build a small Node.js bookmark API, follow the workspace tour, and see how the project guides work. You can start without creating an account.
          </p>
          <Link href="/try" className="btn-primary mt-5 inline-flex items-center gap-2 text-xs">
            Try the sample build <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
          {details.map(({ icon: Icon, title, body }) => (
            <div key={title} className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#0A0A0E] p-4">
              <Icon className="mt-0.5 h-4 w-4 shrink-0 text-neutral-300" />
              <div>
                <p className="text-sm font-semibold text-white">{title}</p>
                <p className="mt-1 text-xs text-neutral-400">{body}</p>
              </div>
              <Check className="ml-auto mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-500" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
