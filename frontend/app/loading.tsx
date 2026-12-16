import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-[70vh] w-full items-center justify-center bg-[#050507]">
      <div className="flex items-center gap-2.5 text-xs text-neutral-400 font-mono">
        <Loader2 className="h-4 w-4 animate-spin text-white" />
        <span>Loading BuildScape...</span>
      </div>
    </div>
  );
}
