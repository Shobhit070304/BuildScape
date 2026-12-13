"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, LifeBuoy, Loader2, Mail, Send } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { FooterSection } from "@/components/landing/FooterSection";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

const SUPPORT_EMAIL = "sharmashobhit1000@gmail.com";

export default function ContactPage() {
  const { user } = useAuth();
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [emailDraft, setEmailDraft] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const name = nameDraft ?? user?.name ?? "";
  const email = emailDraft ?? user?.email ?? "";

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await api.submitSupport({
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
      });
      setSuccess(res.message);
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Could not send message right now. Email ${SUPPORT_EMAIL} directly.`
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen w-full bg-[#050507] text-white pb-24 pt-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="border-b border-white/[0.08] pb-6 mb-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-neutral-300 mb-3">
              <LifeBuoy className="h-3.5 w-3.5 text-emerald-400" />
              <span>Help &amp; Support</span>
            </div>
            <h1 className="font-sans text-3xl font-extrabold tracking-tight text-white">
              Need help with BuildScape?
            </h1>
            <p className="mt-2 text-sm text-neutral-400 leading-relaxed">
              Send a message using the form below or email directly at{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-mono text-white underline underline-offset-4 hover:text-neutral-200"
              >
                {SUPPORT_EMAIL}
              </a>
              .
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Mail className="h-4 w-4 text-neutral-300" />
                  <span>Direct Email</span>
                </div>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  For account help, bug reports, feedback, or privacy requests:
                </p>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="block break-all font-mono text-xs text-white underline underline-offset-4 hover:text-neutral-200"
                >
                  {SUPPORT_EMAIL}
                </a>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-5 space-y-2 text-xs text-neutral-400">
                <p className="font-semibold text-white">Quick Links</p>
                <ul className="space-y-1.5">
                  <li>
                    <Link href="/discussions" className="hover:text-white transition-colors">
                      Community Discussions →
                    </Link>
                  </li>
                  <li>
                    <Link href="/privacy" className="hover:text-white transition-colors">
                      Privacy Policy →
                    </Link>
                  </li>
                  <li>
                    <Link href="/terms" className="hover:text-white transition-colors">
                      Terms of Service →
                    </Link>
                  </li>
                </ul>
              </div>
            </div>

            <div className="md:col-span-2 rounded-2xl border border-white/[0.08] bg-[#0A0A0E] p-6">
              <h2 className="text-base font-bold text-white mb-4">Send a Support Message</h2>

              {success && (
                <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 text-xs text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>{success}</span>
                </div>
              )}

              {error && (
                <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Name</label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-lg border border-white/10 bg-[#050507] px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-300 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      maxLength={160}
                      value={email}
                      onChange={(e) => setEmailDraft(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-lg border border-white/10 bg-[#050507] px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Subject</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={140}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="What do you need help with?"
                    className="w-full rounded-lg border border-white/10 bg-[#050507] px-3 py-2 text-xs text-white outline-none focus:border-white/30"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Message</label>
                  <textarea
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={5}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share details so we can help quickly..."
                    className="w-full rounded-lg border border-white/10 bg-[#050507] p-3 text-xs text-white outline-none focus:border-white/30 resize-y"
                  />
                </div>

                <div className="flex items-center justify-end">
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-black hover:bg-neutral-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    <span>{sending ? "Sending..." : "Send Message"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>
      <FooterSection />
    </>
  );
}
