import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { getAvatarInitials, getAvatarStyle } from "@/lib/avatar";
import { Fa } from "./fa";

interface LocalVideoProps {
  stream: MediaStream | null;
  label: string;
  avatarUrl?: string | null;
  mirror?: boolean;
  muted?: boolean;
  cameraOff?: boolean;
  micOff?: boolean;
  contain?: boolean;
  pinned?: boolean;
  activeSpeaker?: boolean;
  onTogglePin?: (() => void) | undefined;
  className?: string;
}

export function LocalVideo({
  stream,
  label,
  avatarUrl = null,
  mirror = false,
  muted = true,
  cameraOff = false,
  micOff = false,
  contain = false,
  pinned = false,
  activeSpeaker = false,
  onTogglePin,
  className,
}: LocalVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  const showVideo = Boolean(stream) && !cameraOff;

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  return (
    <div ref={tileRef} className={cn("mt-tile", pinned && "is-pinned", activeSpeaker && "is-speaking", className)}>
      {/* The video stays mounted when the camera is off so remote audio keeps playing. */}
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          aria-label={`${label} video`}
          className={cn(
            !showVideo && "is-hidden",
            mirror !== flipped && "-scale-x-100",
            contain && "!object-contain",
          )}
        />
      ) : null}
      {!showVideo ? (
        <div
          className="mt-avatar"
          aria-label="Camera is off"
          style={!avatarUrl ? getAvatarStyle(label) : undefined}
        >
          {avatarUrl ? <img src={avatarUrl} alt="" /> : getAvatarInitials(label)}
        </div>
      ) : null}
      <div className="mt-tile-bar">
        {onTogglePin ? (
          <button
            type="button"
            onClick={onTogglePin}
            aria-label={pinned ? "Unpin video" : "Pin video"}
            aria-pressed={pinned}
          >
            <Fa icon="map-pin" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setFlipped((value) => !value)}
          aria-label="Mirror video"
        >
          <Fa icon="arrow-right-arrow-left" />
        </button>
        <button
          type="button"
          aria-label="Full screen"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void tileRef.current?.requestFullscreen?.();
          }}
        >
          <Fa icon="expand" />
        </button>
      </div>
      {micOff ? (
        <span className="mt-badge" title="Microphone off">
          <Fa icon="microphone-slash" />
        </span>
      ) : null}
      <span className="mt-name">{label}{activeSpeaker ? <span className="mt-speaking-indicator" aria-label="Speaking"> · Speaking</span> : null}</span>
    </div>
  );
}
