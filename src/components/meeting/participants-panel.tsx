import { Mic, MicOff, MonitorUp, UserRound, Users, Video, VideoOff } from "lucide-react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import type { MeshPeer } from "@/lib/signaling/webtorrent-mesh";

interface ParticipantsPanelProps {
  displayName: string;
  media: LocalMediaController;
  peers: MeshPeer[];
}

export function ParticipantsPanel({ displayName, media, peers }: ParticipantsPanelProps) {
  const connected = peers.filter((peer) => peer.state === "connected");
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold">Participants</h2>
          <span className="rounded-full bg-secondary px-2 py-1 text-[11px] text-muted-foreground">{connected.length + 1} connected</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Peers discovered through public WebTorrent trackers.</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="rounded-xl border bg-secondary p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{displayName.trim() || "You"}</p>
              <p className="text-xs text-muted-foreground">You · this browser</p>
            </div>
            <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] text-primary">You</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-muted-foreground">
            {media.audioEnabled ? <Mic className="h-4 w-4 text-primary" /> : <MicOff className="h-4 w-4" />}
            {media.videoEnabled ? <Video className="h-4 w-4 text-primary" /> : <VideoOff className="h-4 w-4" />}
            {media.isScreenSharing ? <MonitorUp className="h-4 w-4 text-primary" /> : null}
            <span className="ml-auto text-[11px]">{media.stream ? "Media ready" : "No local media"}</span>
          </div>
        </div>
        {connected.map((peer) => (
          <div key={peer.id} className="rounded-xl border bg-secondary p-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{peer.name}</p>
                <p className="text-xs text-muted-foreground">Remote · direct WebRTC</p>
              </div>
              <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] text-primary">Peer</span>
            </div>
            <p className="mt-3 font-mono text-[11px] text-muted-foreground">{peer.id.slice(0, 12)}</p>
          </div>
        ))}
        {connected.length === 0 ? (
          <div className="rounded-xl border border-dashed p-4 text-center">
            <Users className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Waiting for remote peers</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Share the room URL with another browser. Both browsers must use the same room code and a reachable tracker.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
