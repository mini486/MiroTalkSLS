import { MonitorUp, RadioTower } from "lucide-react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { LocalVideo } from "./local-video";

interface VideoGridProps {
  media: LocalMediaController;
  displayName: string;
}

export function VideoGrid({ media, displayName }: VideoGridProps) {
  return (
    <div className="grid content-start gap-4 md:grid-cols-2" aria-label="Meeting video grid">
      <LocalVideo
        stream={media.stream}
        label={displayName.trim() || "You"}
        subtitle={media.isScreenSharing ? "Screen share · local preview" : "Local media · not transmitted"}
        mirror={!media.isScreenSharing}
        className="min-h-56"
      />
      <div className="relative flex aspect-video min-h-56 flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed bg-secondary/60 p-6 text-center">
        <span className="absolute left-3 top-3 rounded-md border bg-background/85 px-2.5 py-1 text-xs font-medium text-foreground">
          Remote video
        </span>
        <span className="absolute right-3 top-3 rounded-md bg-warning/15 px-2 py-1 text-xs font-medium text-warning">
          Demo placeholder
        </span>
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <MonitorUp className="h-7 w-7" />
        </span>
        <h2 className="mt-4 font-display text-lg font-semibold text-foreground">No remote stream</h2>
        <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
          This tile demonstrates the grid only. Peer discovery and remote media are not connected.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
          <RadioTower className="h-3.5 w-3.5" />
          Signaling scaffold
        </div>
      </div>
    </div>
  );
}