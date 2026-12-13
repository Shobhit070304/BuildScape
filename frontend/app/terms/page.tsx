import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { FooterSection } from "@/components/landing/FooterSection";

export const metadata: Metadata = {
  title: "Terms of Service — BuildScape",
  description: "Terms and conditions for using BuildScape project guides and workspaces.",
  alternates: { canonical: "/terms" },
};

const SUPPORT_EMAIL = "sharmashobhit1000@gmail.com";

export default function TermsOfServicePage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen w-full bg-[#050507] text-neutral-200 pb-24 pt-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="border-b border-white/[0.08] pb-6 mb-8">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-neutral-400">
              LEGAL · TERMS
            </span>
            <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-white">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs font-mono text-neutral-500">
              Last updated: December 13, 2026
            </p>
          </div>

          <div className="space-y-8 text-sm leading-relaxed text-neutral-300">
            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">1. Using BuildScape</h2>
              <p>
                By accessing or using BuildScape, you agree to these Terms. BuildScape provides guided
                software project instructions, task checklists, private notes, community discussions, and
                a scoped AI assistant to help you learn while building software in your own local editor.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">2. Your Code &amp; Self-Reported Progress</h2>
              <p>
                You write, run, and test your projects on your own machine. You retain full ownership of
                any code you write while following BuildScape guides. Task and phase checklists reflect
                your own updates; BuildScape does not execute or audit your local code.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">3. Accounts &amp; Security</h2>
              <p>
                You are responsible for maintaining access to your connected Google or GitHub login
                account. You can view and revoke active sessions or permanently delete your account at any
                time from your <Link href="/profile" className="text-white underline underline-offset-4">profile page</Link>.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">4. Community Conduct</h2>
              <p>
                When posting in discussions or submitting platform reviews, keep content respectful,
                honest, and helpful. Do not post spam, harassment, malicious links, or automated abuse.
                We may remove content or suspend accounts that violate these rules or attempt to abuse
                rate limits or API endpoints.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">5. Curriculum Content &amp; Availability</h2>
              <p>
                Project guides, diagrams, and AI tutor responses are provided for educational purposes
                &ldquo;as is&rdquo; without warranties of uninterrupted availability. We may update or
                improve project guides over time.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">6. Contact</h2>
              <p>
                For any questions about these Terms or help with your account, contact{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="text-white underline underline-offset-4">
                  {SUPPORT_EMAIL}
                </a>{" "}
                or use our <Link href="/contact" className="text-white underline underline-offset-4">Support page</Link>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  );
}
