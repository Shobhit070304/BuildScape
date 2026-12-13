import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { FooterSection } from "@/components/landing/FooterSection";

export const metadata: Metadata = {
  title: "Privacy Policy — BuildScape",
  description: "How BuildScape collects, stores, and protects your account and learning data.",
  alternates: { canonical: "/privacy" },
};

const SUPPORT_EMAIL = "sharmashobhit1000@gmail.com";

export default function PrivacyPolicyPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen w-full bg-[#050507] text-neutral-200 pb-24 pt-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="border-b border-white/[0.08] pb-6 mb-8">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-neutral-400">
              LEGAL · PRIVACY
            </span>
            <h1 className="mt-2 font-sans text-3xl font-extrabold tracking-tight text-white">
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs font-mono text-neutral-500">
              Last updated: December 13, 2026
            </p>
          </div>

          <div className="space-y-8 text-sm leading-relaxed text-neutral-300">
            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">1. Information We Collect</h2>
              <p>
                When you sign in to BuildScape using Google or GitHub OAuth, we receive your name,
                verified email address, profile avatar, and provider ID. We also store the profile
                details you choose to add (username, bio, location, social links, skills), your
                enrolled projects, phase/task progress, private phase notes, discussions, comments,
                reviews, and active login session metadata (browser type and IP address).
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">2. How We Use Your Data</h2>
              <ul className="list-disc pl-5 space-y-1.5 text-neutral-300">
                <li>Authenticate your account and protect active sessions.</li>
                <li>Save your project progress, bookmarks, and private phase notes.</li>
                <li>Display public developer profiles and community discussions you choose to post.</li>
                <li>Send transactional emails (welcome messages, discussion replies, accepted solutions, and resolved issue updates) via Resend. You can pause non-essential emails anytime in your profile settings.</li>
                <li>Power the scoped AI task assistant using Groq when you send a question in a project workspace.</li>
              </ul>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">3. Cookies &amp; Analytics</h2>
              <p>
                We use an essential <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">httpOnly</code> session
                cookie (<code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">bs_token</code>) to keep you signed in securely.
                Product analytics record only high-level allow-listed events (such as opening the sample build
                or enrolling in a project) without collecting names, emails, code, or AI chat messages.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">4. Infrastructure &amp; Third-Party Services</h2>
              <p>
                BuildScape stores data in MongoDB and caches session/assistant state in Upstash Redis.
                AI assistant questions are processed via Groq, and transactional emails are delivered via Resend.
                We do not sell your personal information to third parties.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">5. Your Rights: Export &amp; Deletion</h2>
              <p>
                You can export a complete JSON copy of your personal data or permanently delete your account
                and associated data anytime from <Link href="/profile" className="text-white underline underline-offset-4">your profile settings</Link> under
                &ldquo;Security, Sessions &amp; Data&rdquo;.
              </p>
            </section>

            <section className="space-y-2.5">
              <h2 className="text-base font-bold text-white">6. Contact Us</h2>
              <p>
                If you have questions about your privacy or data, email{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="text-white underline underline-offset-4">
                  {SUPPORT_EMAIL}
                </a>{" "}
                or visit our <Link href="/contact" className="text-white underline underline-offset-4">Support page</Link>.
              </p>
            </section>
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  );
}
