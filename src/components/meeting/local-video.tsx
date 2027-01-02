import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { getAvatarInitials, getAvatarStyle } from "@/lib/avatar";
import { Icon } from "./icon";
import { useLanguage } from "@/lib/language";

interface LocalVideoProps {
  presenter?: boolean;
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
  connectionQuality?: "good" | "fair" | "poor" | "unknown";
  rttMs?: number;
  handRaised?: boolean;
  screenSharing?: boolean;
  onTogglePin?: (() => void) | undefined;
  className?: string;
}

export function LocalVideo({
  presenter = false,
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
  connectionQuality,
  rttMs,
  handRaised = false,
  screenSharing = false,
  onTogglePin,
  className,
}: LocalVideoProps) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const [flipped, setFlipped] = useState(false);
  // Until a first frame arrives a video element is just black, so keep the avatar up.
  const [hasFrames, setHasFrames] = useState(false);
  const showVideo = Boolean(stream) && !cameraOff && hasFrames;

  useEffect(() => {
    const video = videoRef.current;
    setHasFrames(false);
    if (!video) return;
    video.srcObject = stream;
    const update = () => setHasFrames(video.videoWidth > 0);
    // Some phones block autoplay with sound; retry on the next tap.
    const play = () => {
      if (video.paused) void video.play()?.catch(() => undefined);
    };
    const events = ["loadedmetadata", "resize", "playing"] as const;
    events.forEach((name) => video.addEventListener(name, update));
    video.addEventListener("loadedmetadata", play);
    document.addEventListener("pointerdown", play);
    update();
    play();
    return () => {
      events.forEach((name) => video.removeEventListener(name, update));
      video.removeEventListener("loadedmetadata", play);
      document.removeEventListener("pointerdown", play);
    };
  }, [stream]);

  return (
    <div ref={tileRef} className={cn("mt-tile", pinned && "is-pinned", activeSpeaker && "is-speaking", handRaised && "has-raised-hand", className)}>
      {/* The video stays mounted when the camera is off so remote audio keeps playing. */}
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          aria-label={t("{name} video", { name: label })}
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
          aria-label={t("Camera is off")}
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
            aria-label={t(pinned ? "Unpin video" : "Pin video")}
            aria-pressed={pinned}
          >
            <Icon name="pin" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setFlipped((value) => !value)}
          aria-label={t("Mirror video")}
        >
          <Icon name="mirror" />
        </button>
        <button
          type="button"
          aria-label={t("Full screen")}
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void tileRef.current?.requestFullscreen?.();
          }}
        >
          <Icon name="expand" />
        </button>
      </div>
      {connectionQuality ? (
        <span
          className={cn("mt-quality-badge", `is-${connectionQuality}`)}
          title={rttMs !== undefined ? t("Round-trip time: {n} ms", { n: rttMs }) : t("Connection quality is being measured")}
        >
          <span className="mt-quality-dot" />
          {t(connectionQuality === "good" ? "Good" : connectionQuality === "fair" ? "Fair" : connectionQuality === "poor" ? "Unstable" : "Measuring")}
        </span>
      ) : null}
      {handRaised ? <span className="mt-hand-raised" title={t("Raised hand")} aria-label={t("Raised hand")}><Icon name="hand" /></span> : null}
      {screenSharing ? <span className="mt-share-badge"><Icon name="screen" /> {t("Screen share")}</span> : null}
      {micOff ? (
        <span className="mt-badge" title={t("Microphone off")}>
          <Icon name="mic-off" />
        </span>
      ) : null}
      <span className="mt-name">{presenter ? <span className="mt-crown" title={t("Presenter")}><Icon name="crown" /></span> : null}{label}{activeSpeaker ? <span className="mt-speaking-indicator" > · {t("Speaking")}</span> : null}</span>
    </div>
  );
}
