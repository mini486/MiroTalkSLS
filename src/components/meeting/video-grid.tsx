import { MonitorUp, RadioTower } from "lucide-react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import type { MeshPeer } from "@/lib/signaling/webtorrent-mesh";
import { LocalVideo } from "./local-video";

interface VideoGridProps {
  media: LocalMediaController;
  displayName: string;
  peers: MeshPeer[];
}

export function VideoGrid({ media, displayName, peers }: VideoGridProps) {
  const connectedPeers = peers.filter((peer) => peer.state === "connected");
  return (
    <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Meeting video grid">
      <LocalVideo
        stream={media.stream}
        label={displayName.trim() || "You"}
        subtitle={media.isScreenSharing ? "Screen share" : "Your device"}
        mirror={!media.isScreenSharing}
        className="min-h-56 overflow-hidden rounded-2xl border border-white/10 shadow-lg shadow-black/20"
      />
      {connectedPeers.map((peer) => (
        <LocalVideo
          key={peer.id}
          stream={peer.stream}
          label={peer.name}
          subtitle="Connected participant"
          muted={false}
          className="min-h-56"
        />
      ))}
      {connectedPeers.length === 0 ? (
        <div className="relative flex aspect-video min-h-56 flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed bg-secondary/60 p-6 text-center">
          <span className="absolute left-3 top-3 rounded-md border bg-background/85 px-2.5 py-1 text-xs font-medium text-foreground">
            Remote participants
          </span>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <MonitorUp className="h-7 w-7" />
          </span>
          <h2 className="mt-4 font-display text-lg font-semibold text-foreground">Waiting for peers</h2>
          <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">
            Share this room code. Peers using the same room and a compatible public tracker can discover one another.
          </p>
          <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
            <RadioTower className="h-3.5 w-3.5" />
            Distributed tracker rendezvous
          </div>
        </div>
      ) : null}
    </div>
  );
}
