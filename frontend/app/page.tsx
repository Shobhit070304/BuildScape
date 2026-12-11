import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/landing/HeroSection";
import { SkillsMarquee } from "@/components/landing/SkillsMarquee";
import { StartHereSection } from "@/components/landing/StartHereSection";
import { FeaturedProjectsSection } from "@/components/landing/FeaturedProjectsSection";
import { HowItWorksSection } from "@/components/landing/HowItWorksSection";
import { CurriculumMatrixSection } from "@/components/landing/CurriculumMatrixSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { VerificationEngineSection } from "@/components/landing/VerificationEngineSection";
import { ComparisonSection } from "@/components/landing/ComparisonSection";
import { ReviewsSection } from "@/components/landing/ReviewsSection";
import { FaqSection } from "@/components/landing/FaqSection";
import { FooterSection } from "@/components/landing/FooterSection";
import { ScrollSectionTracker } from "@/components/landing/ScrollSectionTracker";

import { fetchGlobalReviewsFromDb } from "@/lib/serverApi";

export const revalidate = 300;

async function ReviewsSectionLoader() {
  const initialReviews = await fetchGlobalReviewsFromDb();
  return <ReviewsSection initialReviews={initialReviews} />;
}

export const metadata: Metadata = {
  title: "BuildScape — Build Real Production Software | Escape Tutorial Hell",
  description:
    "Stop watching tutorials. Build real-world distributed architectures, cache engines, and streaming systems with phase-by-phase project guides and a portfolio of completed projects.",
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return (
    <>
      <Navbar />
      <ScrollSectionTracker />
      <main className="w-full bg-bg overflow-x-hidden relative">
        {/* Rich Ambient Atmospheric Radial Gradients (pure gradients, no heavy CSS blur filters) */}
        <div
          className="pointer-events-none absolute left-1/2 top-0 h-150 w-full max-w-7xl -translate-x-1/2 bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(99,102,241,0.18),rgba(147,51,234,0.08)_40%,transparent_75%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-[-10%] top-[25%] h-150 w-150 rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.07)_0%,transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[-10%] top-[40%] h-175 w-175 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.06)_0%,transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute left-[15%] top-[65%] h-162.5 w-162.5 rounded-full bg-[radial-gradient(circle,rgba(139,92,246,0.07)_0%,transparent_70%)]"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute right-[10%] top-[82%] h-150 w-150 rounded-full bg-[radial-gradient(circle,rgba(245,158,11,0.05)_0%,transparent_70%)]"
          aria-hidden="true"
        />

        {/* Full-width Screen Studio Hero Section */}
        <HeroSection />

        {/* Slow Horizontally Scrolling Skills Marquee (Pauses on Hover, Boxless) */}
        <SkillsMarquee />

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative">
          <StartHereSection />
          <FeaturedProjectsSection />
          <HowItWorksSection />
          <CurriculumMatrixSection />
          <FeaturesSection />
          <VerificationEngineSection />
          <ComparisonSection />
          <ReviewsSectionLoader />
          <FaqSection />
        </div>
      </main>
      <FooterSection />
    </>
  );
}
