"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface PaperPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rotation: number;
  vRot: number;
  color: string;
  tilt: number;
  vTilt: number;
  opacity: number;
}

const COLORS = [
  "#ffffff",
  "#a5b4fc",
  "#c4b5fd",
  "#6ee7b7",
  "#fde68a",
  "#93c5fd",
];

export function PaperBurstCelebration() {
  const { user, showWelcomeBurst, dismissWelcomeBurst } = useAuth();
  const [urlTriggered, setUrlTriggered] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!user) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("welcome") === "1") {
      params.delete("welcome");
      const query = params.toString();
      const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
      const timer = setTimeout(() => setUrlTriggered(true), 0);
      return () => clearTimeout(timer);
    }
  }, [user]);

  const active = Boolean(user && (showWelcomeBurst || urlTriggered));

  const handleDismiss = () => {
    setUrlTriggered(false);
    dismissWelcomeBurst();
  };

  useEffect(() => {
    if (!active) return;

    const autoDismiss = setTimeout(() => {
      setUrlTriggered(false);
      dismissWelcomeBurst();
    }, 5200);

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const canvas = canvasRef.current;
    if (reducedMotion || !canvas) {
      return () => clearTimeout(autoDismiss);
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return () => clearTimeout(autoDismiss);
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const pieces: PaperPiece[] = [];
    const origins = [
      { x: window.innerWidth * 0.28, y: window.innerHeight * 0.45 },
      { x: window.innerWidth * 0.5, y: window.innerHeight * 0.38 },
      { x: window.innerWidth * 0.72, y: window.innerHeight * 0.45 },
    ];

    for (const origin of origins) {
      for (let i = 0; i < 40; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
        const speed = 4 + Math.random() * 9.5;
        pieces.push({
          x: origin.x + (Math.random() - 0.5) * 24,
          y: origin.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          w: 6 + Math.random() * 6,
          h: 8 + Math.random() * 7,
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.18,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          tilt: Math.random() * Math.PI,
          vTilt: 0.08 + Math.random() * 0.1,
          opacity: 1,
        });
      }
    }

    let rafId = 0;
    const startTime = performance.now();
    let prevTime = startTime;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const dtScale = Math.min(2.5, Math.max(0.25, (now - prevTime) / (1000 / 60)));
      prevTime = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      let alive = false;
      for (const p of pieces) {
        p.vy += 0.22 * dtScale; // gravity normalized to 60fps
        p.vx *= Math.pow(0.99, dtScale); // air drag
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.rotation += p.vRot * dtScale;
        p.tilt += p.vTilt * dtScale;

        if (elapsed > 2400) {
          p.opacity = Math.max(0, p.opacity - 0.025 * dtScale);
        }

        if (p.opacity > 0.01 && p.y < window.innerHeight + 40) {
          alive = true;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.scale(1, Math.cos(p.tilt));
          ctx.globalAlpha = p.opacity;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive && elapsed < 4800) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      clearTimeout(autoDismiss);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [active, dismissWelcomeBurst]);

  if (!active) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[190] h-full w-full"
      />
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-5 right-5 z-[200] flex max-w-sm items-center gap-3 rounded-2xl border border-white/15 bg-[#0A0A0E]/95 px-4 py-3 text-xs text-white shadow-2xl shadow-black/80 backdrop-blur-md"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-950/50 text-emerald-400">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">Welcome to BuildScape!</p>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Your account is ready. Pick any project guide to start building.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss welcome message"
          className="shrink-0 rounded-lg p-1 text-neutral-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </>
  );
}
