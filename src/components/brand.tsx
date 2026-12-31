import { AudioLines } from "lucide-react";
import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <AudioLines className="h-5 w-5" strokeWidth={2.4} />
      </span>
      <span className="font-display text-lg font-semibold tracking-tight text-foreground">
        MiroTalk<span className="text-primary">SLS</span>
      </span>
    </div>
  );
}