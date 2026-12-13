import Link from "next/link";
import { Logo } from "@/components/Logo";

const NAV = [
  { label: "Projects", href: "/projects" },
  { label: "Blog", href: "/blog" },
  { label: "Changelog", href: "/changelog" },
  { label: "Support", href: "/contact" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

export function FooterSection() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#050507] py-14">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Logo size="sm" />

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-6 sm:gap-7">
            {NAV.map(({ label, href }) => (
              <Link
                key={label}
                href={href}
                className="text-xs font-medium text-neutral-400 transition-colors hover:text-white"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.06] pt-6 text-xs text-neutral-500">
          <span className="font-mono">
            Engineered for developers who learn through building
          </span>
          <span>
            Help &amp; support:{" "}
            <a
              href="mailto:sharmashobhit1000@gmail.com"
              className="font-mono text-neutral-300 underline underline-offset-4 hover:text-white"
            >
              sharmashobhit1000@gmail.com
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
