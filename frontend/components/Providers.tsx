"use client";

import { AuthProvider } from "@/context/AuthContext";
import { PaperBurstCelebration } from "@/components/PaperBurstCelebration";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      {children}
      <PaperBurstCelebration />
    </AuthProvider>
  );
}
