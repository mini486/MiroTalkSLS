import { cn } from "@/lib/utils";

export function Brand({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <img
        src="/mirotalk-sls-logo.svg"
        alt=""
        aria-hidden="true"
        className="h-9 w-9 rounded-lg object-contain"
      />
      <span className="font-display text-lg font-semibold tracking-tight text-foreground">
        MiroTalk<span className="text-primary">SLS</span>
      </span>
    </div>
  );
}
