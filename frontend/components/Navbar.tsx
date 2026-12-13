"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "@/components/Logo";
import { NotificationBell } from "@/components/NotificationBell";

const NAV_LINKS = [
  { href: "/projects", label: "Projects", match: (p: string) => p.startsWith("/projects") },
  { href: "/tracks/golang", label: "Tracks", match: (p: string) => p.startsWith("/tracks") },
  { href: "/blog", label: "Blog", match: (p: string) => p.startsWith("/blog") },
  { href: "/discussions", label: "Discussions", match: (p: string) => p.startsWith("/discussions") },
];

export function Navbar() {
  const { user, isLoading } = useAuth();
  const pathname = usePathname() || "/";
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 border-b ${
        isScrolled
          ? "border-white/[0.08] bg-[#050507]/85 backdrop-blur-md shadow-lg shadow-black/50"
          : "border-white/[0.04] bg-[#050507]/70 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand Logo */}
        <div className="flex shrink-0 items-center">
          <Logo size="md" />
        </div>

        {/* Center: Clean Flat SaaS Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7"
        >
          {NAV_LINKS.map((item) => {
            const active = item.match(pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap text-[13px] font-medium transition-colors ${
                  active ? "text-white" : "text-neutral-400 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Sample CTA & Account */}
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <Link
            href="/try"
            className={`hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              pathname === "/try"
                ? "border-white/20 bg-white/10 text-white"
                : "border-white/10 bg-white/[0.03] text-neutral-200 hover:border-white/20 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
            <span>Try sample</span>
          </Link>

          {isLoading ? (
            <div className="h-8 w-20 animate-pulse rounded-lg bg-white/[0.06]" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <NotificationBell />
              <Link
                href="/profile"
                className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] pl-1.5 pr-3 py-1 transition-all hover:border-white/25 hover:bg-white/[0.08]"
                title="Profile & Settings"
              >
                {user.avatar ? (
                  <Image
                    src={user.avatar}
                    alt={user.name}
                    width={22}
                    height={22}
                    className="rounded-full object-cover ring-1 ring-white/15"
                  />
                ) : (
                  <div className="flex h-5.5 w-5.5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-black">
                    {user.name[0]?.toUpperCase()}
                  </div>
                )}
                <span className="max-w-24 truncate text-xs font-medium text-neutral-200">
                  {user.name.split(" ")[0]}
                </span>
              </Link>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center whitespace-nowrap rounded-lg bg-white px-3.5 py-1.5 text-xs font-semibold text-black transition-colors hover:bg-neutral-200"
            >
              Sign in
            </Link>
          )}

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-neutral-300 transition-colors hover:border-white/20 hover:text-white cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#07070A]/95 backdrop-blur-md px-4 py-3">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-white/10 text-white"
                      : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/try"
              onClick={() => setMobileMenuOpen(false)}
              className={`sm:hidden flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                pathname === "/try"
                  ? "bg-white/10 text-white"
                  : "text-neutral-200 hover:bg-white/[0.05] hover:text-white"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span>Try sample</span>
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
