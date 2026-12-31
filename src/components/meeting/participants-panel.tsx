import { Mic, MicOff, MonitorUp, UserRound, Users, Video, VideoOff } from "lucide-react";
import type { LocalMediaController } from "@/hooks/use-local-media";

interface ParticipantsPanelProps {
  displayName: string;
  media: LocalMediaController;
}

export function ParticipantsPanel({ displayName, media }: ParticipantsPanelProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-sm font-semibold">Participants</h2>
          <span className="rounded-full bg-secondary px-2 py-1 text-[11px] text-muted-foreground">1 local</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">No remote participants are connected.</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <div className="rounded-xl border bg-secondary p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{displayName.trim() || "You"}</p>
              <p className="text-xs text-muted-foreground">You · local device</p>
            </div>
            <span className="rounded-full bg-primary/10 px-2 py-1 text-[11px] text-primary">Host</span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-muted-foreground">
            {media.audioEnabled ? <Mic className="h-4 w-4 text-primary" /> : <MicOff className="h-4 w-4" />}
            {media.videoEnabled ? <Video className="h-4 w-4 text-primary" /> : <VideoOff className="h-4 w-4" />}
            {media.isScreenSharing ? <MonitorUp className="h-4 w-4 text-primary" /> : null}
            <span className="ml-auto text-[11px]">{media.stream ? "Preview active" : "No media"}</span>
          </div>
        </div>
        <div className="rounded-xl border border-dashed p-4 text-center">
          <Users className="mx-auto h-5 w-5 text-muted-foreground" />
          <p className="mt-3 text-sm font-medium">Waiting for remote peers</p>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Multi-peer discovery is not implemented or tested in this build.</p>
        </div>
      </div>
    </div>
  );
}