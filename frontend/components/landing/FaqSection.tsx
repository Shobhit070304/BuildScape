"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";

interface FAQItemProps {
  q: string;
  a: string;
}

function FAQItem({ q, a }: FAQItemProps) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-white/[0.08] transition-colors last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full cursor-pointer items-center justify-between gap-4 py-4 sm:py-5 text-left group"
        aria-expanded={open}
      >
        <span className="text-sm sm:text-base font-semibold text-white transition-colors group-hover:text-neutral-200">
          {q}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-200 group-hover:text-white ${
            open ? "rotate-180 text-white" : ""
          }`}
        />
      </button>
      {open && (
        <p className="pb-5 text-xs sm:text-sm leading-relaxed text-neutral-400">
          {a}
        </p>
      )}
    </div>
  );
}

export function FaqSection() {
  const faqs = [
    {
      q: "Can I try BuildScape without signing up?",
      a: "Yes. Open the Node.js sample workspace and try its guided build. Your sample checklist stays in this browser.",
    },
    {
      q: "Do I need to sign up to start building?",
      a: "You can browse the project guides and use the sample workspace without an account. Sign in with Google or GitHub to save progress on the full projects.",
    },
    {
      q: "What skill level do I need?",
      a: "Projects are tagged by difficulty. Read each project's prerequisites before you begin.",
    },
    {
      q: "Can I put these projects on my resume?",
      a: "You build in your own repository and choose what to publish. Workspace checklists record your progress; they do not test or inspect your code.",
    },
    {
      q: "How long does a project take?",
      a: "Each project page gives an estimate. Actual time depends on your experience and the changes you make.",
    },
  ];

  return (
    <section id="faq" className="py-20 sm:py-24 border-b border-white/[0.08] scroll-mt-24">
      {/* Header — Centered & Scaled */}
      <div className="mb-10 text-center">
        <div className="mb-2.5 inline-flex">
          <span className="pill-mono">
            <HelpCircle className="h-3 w-3 text-white" />
            <span>FREQUENTLY ASKED QUESTIONS</span>
          </span>
        </div>
        <h2 className="font-sans text-2xl sm:text-3xl font-extrabold tracking-tight text-white mb-2">
          Everything you need to know
        </h2>
        <p className="mx-auto max-w-md text-xs sm:text-sm leading-relaxed text-neutral-400">
          Common questions about the curriculum, learning format, and portfolio deliverables.
        </p>
      </div>

      {/* Accordion Card */}
      <div className="mx-auto max-w-3xl rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6 sm:p-8 shadow-2xl shadow-black/80 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
        {faqs.map((f, i) => (
          <FAQItem key={i} q={f.q} a={f.a} />
        ))}
      </div>
    </section>
  );
}
