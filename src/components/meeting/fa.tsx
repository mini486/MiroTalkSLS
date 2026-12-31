import { cn } from "@/lib/utils";

/** Font Awesome icon, the icon set MiroTalk uses. */
export function Fa({ icon, className }: { icon: string; className?: string }) {
  return <i className={cn("fa-solid", `fa-${icon}`, className)} aria-hidden="true" />;
}
