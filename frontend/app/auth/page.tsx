import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { LoginContent } from "@/app/login/LoginContent";

export const metadata: Metadata = {
  title: "Sign In — BuildScape | Build Real Production Software",
  description:
    "Sign in with Google or GitHub to save progress, notes, and workspace state on BuildScape project guides.",
  alternates: {
    canonical: "/auth",
  },
};

export default function AuthPage() {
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
