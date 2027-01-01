import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import type { MeshPeer } from "@/lib/signaling/webtorrent-mesh";
import { LocalVideo } from "./local-video";

interface VideoGridProps {
  media: LocalMediaController;
  displayName: string;
  profileAvatar?: string | null;
  peers: MeshPeer[];
}

const GAP = 8;

/** Largest 16:9 tile that lets `count` tiles fit in the area, as MiroTalk's grid does. */
export function fitTiles(width: number, height: number, count: number) {
  let best = 0;
  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const tile = Math.min(
      (width - GAP * (columns - 1)) / columns,
      ((height - GAP * (rows - 1)) / rows) * (16 / 9),
    );
    best = Math.max(best, tile);
  }
  return Math.max(0, Math.floor(best) - 1);
}

export function VideoGrid({ media, displayName, profileAvatar = null, peers }: VideoGridProps) {
  const connected = peers.filter((peer) => peer.state === "connected");
  const count = connected.length + 1;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pinned, setPinned] = useState<string | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const active =
    pinned && (pinned === "local" || connected.some((peer) => peer.id === pinned)) ? pinned : null;
  // One person alone on a tall phone screen fills the stage.
  const solo = count === 1 && size.height > size.width;
  const width = fitTiles(size.width, size.height, count);
  const style = {
    "--tile-w": solo ? "100%" : `${width}px`,
    "--tile-h": solo ? "100%" : `${Math.floor((width * 9) / 16)}px`,
  } as CSSProperties;
  const togglePin = (id: string) =>
    count > 1 ? () => setPinned(active === id ? null : id) : undefined;

  return (
    <div
      ref={ref}
      className={active ? "mt-grid has-pin" : "mt-grid"}
      style={style}
      aria-label="Meeting video grid"
    >
      <LocalVideo
        stream={media.stream}
        label={displayName.trim() || "You"}
        avatarUrl={profileAvatar}
        mirror={!media.isScreenSharing}
        contain={media.isScreenSharing}
        cameraOff={!media.videoEnabled && !media.isScreenSharing}
        micOff={!media.stream || !media.audioEnabled}
        pinned={active === "local"}
        onTogglePin={togglePin("local")}
      />
      {connected.map((peer) => (
        <LocalVideo
          key={peer.id}
          stream={peer.stream}
          label={peer.name}
          avatarUrl={peer.avatar ?? null}
          muted={false}
          pinned={active === peer.id}
          onTogglePin={togglePin(peer.id)}
        />
      ))}
    </div>
  );
}
