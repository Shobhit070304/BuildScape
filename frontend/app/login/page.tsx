import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { LoginContent } from "./LoginContent";

export const metadata: Metadata = {
  title: "Sign In — BuildScape | Build Real Production Software",
  description:
    "Sign in to BuildScape with Google or GitHub to access your interactive engineering workspaces, guided roadmaps, and progress tracking.",
  alternates: {
    canonical: "/login",
  },
};

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen w-full items-center justify-center bg-[#050507]">
          <div className="flex items-center gap-2.5 text-xs text-neutral-400 font-mono">
            <Loader2 className="h-4 w-4 animate-spin text-white" />
            <span>Loading BuildScape authentication...</span>
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
