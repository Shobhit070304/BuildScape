"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { GithubIcon } from "@/components/icons/SocialIcons";
import { api } from "@/lib/api";

interface GitHubSignInButtonProps {
  nextPath?: string;
  mode?: "login" | "link";
  label?: string;
  onError?: (message: string) => void;
  className?: string;
}

export function GitHubSignInButton({
  nextPath = "/profile",
  mode = "login",
  label = "Continue with GitHub",
  onError,
  className = "",
}: GitHubSignInButtonProps) {
  const [checking, setChecking] = useState(false);

  const handleClick = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const { providers } = await api.getAuthProviders();
      if (!providers.github) {
        onError?.(
          "GitHub sign-in is not configured on the server yet. Add GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET to enable it."
        );
        setChecking(false);
        return;
      }
      window.location.assign(api.getGitHubAuthUrl(nextPath, mode));
    } catch (err) {
      onError?.(err instanceof Error ? err.message : "Could not reach authentication server.");
      setChecking(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={checking}
      className={`inline-flex items-center justify-center gap-2.5 rounded-full border border-white/15 bg-[#121218] px-5 py-2.5 text-xs font-semibold text-white transition-all hover:border-white/30 hover:bg-[#191922] disabled:opacity-60 cursor-pointer ${className}`}
    >
      {checking ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <GithubIcon className="h-4 w-4" />
      )}
      <span>{checking ? "Connecting..." : label}</span>
    </button>
  );
}
