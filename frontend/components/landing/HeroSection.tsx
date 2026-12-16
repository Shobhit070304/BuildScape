import Link from "next/link";
import {
  ArrowRight,
  Layers,
  Code2,
  ListChecks,
} from "lucide-react";
import { TechIcon } from "@/components/TechBadge";

export function HeroSection() {

  return (
    <section
      id="hero"
      className="relative min-h-[calc(100vh-3.5rem)] w-full overflow-hidden flex flex-col justify-center items-center py-10 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-white/[0.08]"
    >
      {/* ── Atmospheric Full-Screen Radial Ambient Glow & Grid ── */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {/* Strong Primary Violet / Indigo Core Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[700px] w-[1200px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(99,102,241,0.20),rgba(147,51,234,0.12)_35%,rgba(56,189,248,0.06)_60%,transparent_75%)] animate-pulse-slow" />
        {/* Secondary Titanium Ambient Bloom */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[850px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.08),rgba(129,140,248,0.15)_45%,transparent_70%)]" />
        {/* Precision Background Dot Grid with Mask */}
        <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,#000_65%,transparent_100%)] opacity-80" />
      </div>

      {/* ── MAIN CONTENT CONTAINER FLANKED BY SIDE GRAPHICS ── */}
      <div className="relative z-10 mx-auto w-full max-w-7xl flex flex-col lg:flex-row items-center justify-between gap-8 lg:gap-12">
        {/* ───────────────── LEFT SIDE GRAPHICS CLUSTER (IMAGE 5) ───────────────── */}
        <div className="hidden lg:flex flex-col gap-4 w-72 shrink-0 select-none animate-float-slow">
          {/* Guided Workspace Preview Card */}
          <div className="rounded-2xl border border-white/10 bg-[#0A0A0E]/90 p-4 shadow-2xl shadow-black/80 backdrop-blur-md">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 mb-2.5">
              <div className="flex items-center gap-1.5">
                <div className="h-2 w-2 rounded-full bg-rose-500/80" />
                <div className="h-2 w-2 rounded-full bg-amber-500/80" />
                <div className="h-2 w-2 rounded-full bg-emerald-500/80" />
                <span className="font-mono text-[10px] text-neutral-400 ml-1.5">phase-1 · task-1.1</span>
              </div>
              <span className="font-mono text-[9px] text-neutral-400">GUIDE PREVIEW</span>
            </div>
            <div className="font-mono text-[11px] text-neutral-300 space-y-1">
              <p className="text-neutral-500">1. Read the architecture brief</p>
              <p className="text-neutral-300">2. Build &amp; test in your editor</p>
              <p className="text-neutral-300">3. Check off tasks &amp; take notes</p>
              <p className="text-neutral-400 text-[10px] pt-1">Your code runs on your machine.</p>
            </div>
          </div>

          {/* Real Language Track Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E14] px-3 py-1.5 text-xs font-mono text-neutral-300 shadow-lg">
              <TechIcon name="Go" className="h-3.5 w-3.5" />
              <span>Golang</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E14] px-3 py-1.5 text-xs font-mono text-neutral-300 shadow-lg">
              <TechIcon name="Rust" className="h-3.5 w-3.5" />
              <span>Rust</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E14] px-3 py-1.5 text-xs font-mono text-neutral-300 shadow-lg">
              <TechIcon name="TypeScript" className="h-3.5 w-3.5" />
              <span>TypeScript</span>
            </div>
          </div>

          {/* Progression Levels Card */}
          <div className="rounded-xl border border-white/10 bg-[#0A0A0E]/80 p-3 flex items-center justify-between font-mono text-[11px] text-neutral-400 shadow-md">
            <div className="flex items-center gap-2">
              <Layers className="h-3.5 w-3.5 text-emerald-400" />
              <span>Beginner → Advanced</span>
            </div>
            <span className="text-emerald-400 font-semibold">3 Tiers</span>
          </div>
        </div>

        {/* ───────────────── CENTER STUDIO HERO COPY (IMAGE 5) ───────────────── */}
        <div className="flex-1 max-w-3xl flex flex-col items-center text-center mx-auto">
          {/* Eyebrow Pill */}
          <div className="mb-5 inline-flex">
            <span className="inline-flex items-center gap-2 rounded-full border border-purple-500/25 bg-purple-950/40 px-3.5 py-1 text-xs font-mono font-semibold text-purple-200 shadow-sm shadow-purple-500/10 backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono text-[10px] font-semibold text-purple-200">
                GUIDED ENGINEERING WORKSPACE
              </span>
            </span>
          </div>

          {/* Massive, Crisp H1 Heading */}
          <h1 className="mb-5 font-sans text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.08] tracking-tight text-white">
            Learn by building real software{" "}
            <span className="gradient-text-violet">
              one clear step at a time.
            </span>
          </h1>

          {/* Scaled Clean Description */}
          <p className="mb-8 max-w-2xl text-sm sm:text-base leading-relaxed text-neutral-300 font-normal">
            Follow practical project guides, build in your own editor, and keep track of your progress as you go.
          </p>

          {/* Action CTAs Cluster */}
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              href="/try"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-xs sm:text-sm font-bold text-black shadow-xl shadow-white/10 transition-all hover:bg-neutral-200 hover:scale-105 cursor-pointer"
            >
              <span>TRY A SAMPLE BUILD</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/projects"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-xs sm:text-sm font-semibold text-white transition-all hover:bg-white/10 cursor-pointer"
            >
              <span>Browse project guides</span>
            </Link>
          </div>

          {/* Clear sample access; no unsupported social proof. */}
          <div className="inline-flex items-center gap-2 text-xs font-mono text-neutral-400">
            <span className="inline-block h-2 w-2 rounded-xs bg-emerald-400" />
            <span>Start the sample without an account</span>
          </div>

          <div className="mt-8 border-t border-white/[0.06] pt-6 text-xs text-neutral-400">
            Browse the existing project guides after you try the sample.
          </div>
        </div>

        {/* ───────────────── RIGHT SIDE GRAPHICS CLUSTER (IMAGE 5) ───────────────── */}
        <div className="hidden lg:flex flex-col gap-4 w-72 shrink-0 select-none animate-float-slow [animation-delay:3s]">
          {/* Real sample project preview */}
          <div className="rounded-2xl border border-white/10 bg-[#0E0E14] p-4 shadow-2xl shadow-black/80 backdrop-blur-md">
            <div className="mb-2 flex items-center gap-1.5 border-b border-white/10 pb-2 text-neutral-300">
              <Code2 className="h-4 w-4" />
              <span className="font-mono text-[10px] font-bold">NO-SIGNUP SAMPLE</span>
            </div>
            <p className="font-sans text-xs font-bold text-white">Build a Bookmark API</p>
            <p className="mt-0.5 font-mono text-[10px] text-neutral-400">Node.js · guided phases · local progress</p>
            <Link href="/try" className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-neutral-300">
              Open sample <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {/* Floating Technology Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E14] px-3 py-1.5 text-xs font-mono text-neutral-300 shadow-lg">
              <TechIcon name="Python" className="h-3.5 w-3.5" />
              <span>Python &amp; FastAPI</span>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E14] px-3 py-1.5 text-xs font-mono text-neutral-300 shadow-lg">
              <TechIcon name="React" className="h-3.5 w-3.5" />
              <span>React &amp; Next.js</span>
            </div>
          </div>

          {/* Project guide invitation */}
          <div className="rounded-xl border border-white/10 bg-[#0A0A0E]/80 p-3 flex items-center justify-between font-mono text-[11px] text-neutral-400 shadow-md">
            <div className="flex items-center gap-2">
              <ListChecks className="h-3.5 w-3.5 text-purple-400" />
              <span>Phase checklists &amp; notes</span>
            </div>
            <Link href="/projects" className="text-white font-semibold hover:text-neutral-300">Browse</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
