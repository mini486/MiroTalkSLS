import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import type { MeshPeer } from "@/lib/signaling/webtorrent-mesh";
import { LocalVideo } from "./local-video";
import { useLanguage } from "@/lib/language";

interface VideoGridProps {
  media: LocalMediaController;
  displayName: string;
  profileAvatar?: string | null;
  peers: MeshPeer[];
  handRaised: boolean;
  presenters: string[];
  selfId: string;
  onActiveSpeakerChange: (peerId: string | null) => void;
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

export function VideoGrid({ media, displayName, profileAvatar = null, peers, handRaised, presenters, selfId, onActiveSpeakerChange }: VideoGridProps) {
  const { t } = useLanguage();
  // Keep a tile visible while ICE/DTLS is connecting or temporarily disconnected.
  // Hiding every non-connected peer made remote participants appear to vanish entirely.
  const visiblePeers = peers.filter((peer) => peer.state !== "failed" && peer.state !== "closed");
  const connected = visiblePeers.filter((peer) => peer.state === "connected");
  const count = visiblePeers.length + 1;
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [pinned, setPinned] = useState<string | null>(null);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);

  // Measure audio energy locally in the browser; no audio is uploaded or recorded.
  useEffect(() => {
    const sources = [
      { id: "local", stream: media.stream },
      ...connected.map((peer) => ({ id: peer.id, stream: peer.stream })),
    ].filter((item) => item.stream?.getAudioTracks().some((track) => track.readyState === "live"));
    if (sources.length === 0 || typeof window === "undefined") {
      setActiveSpeaker(null);
      return;
    }

    const AudioContextClass = window.AudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const meters = sources.map(({ id, stream }) => {
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      const source = context.createMediaStreamSource(stream as MediaStream);
      source.connect(analyser);
      return { id, analyser, data: new Uint8Array(analyser.fftSize) };
    });
    let frame = 0;
    let lastSpeaker = "";
    let lastHeardAt = 0;
    let lastUpdateAt = 0;
    const sample = () => {
      const now = performance.now();
      let loudest: { id: string; level: number } | null = null;
      for (const meter of meters) {
        meter.analyser.getByteTimeDomainData(meter.data);
        let sum = 0;
        for (const value of meter.data) {
          const normalized = (value - 128) / 128;
          sum += normalized * normalized;
        }
        const level = Math.sqrt(sum / meter.data.length);
        if (level > 0.035 && (!loudest || level > loudest.level)) loudest = { id: meter.id, level };
      }
      if (loudest) {
        lastSpeaker = loudest.id;
        lastHeardAt = now;
      }
      const next = now - lastHeardAt < 650 ? lastSpeaker : null;
      if (next !== activeSpeakerRef.current && now - lastUpdateAt > 120) {
        activeSpeakerRef.current = next;
        lastUpdateAt = now;
        setActiveSpeaker(next);
      }
      frame = window.requestAnimationFrame(sample);
    };
    const activeSpeakerRef = { current: activeSpeaker };
    void context.resume().catch(() => undefined);
    frame = window.requestAnimationFrame(sample);
    return () => {
      window.cancelAnimationFrame(frame);
      meters.forEach(({ analyser }) => analyser.disconnect());
      void context.close().catch(() => undefined);
    };
  }, [media.stream, peers]);

  useEffect(() => {
    onActiveSpeakerChange(activeSpeaker);
  }, [activeSpeaker, onActiveSpeakerChange]);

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
    pinned && (pinned === "local" || visiblePeers.some((peer) => peer.id === pinned)) ? pinned : null;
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
      aria-label={t("Meeting video grid")}
    >
      <LocalVideo
        presenter={presenters.includes(selfId)}
        stream={media.stream}
        label={displayName.trim() || t("You")}
        avatarUrl={profileAvatar}
        mirror={!media.isScreenSharing}
        contain={media.isScreenSharing}
        screenSharing={media.isScreenSharing}
        cameraOff={!media.videoEnabled && !media.isScreenSharing}
        micOff={!media.stream || !media.audioEnabled}
        activeSpeaker={activeSpeaker === "local"}
        handRaised={handRaised}
        pinned={active === "local"}
        onTogglePin={togglePin("local")}
      />
      {visiblePeers.map((peer) => (
        <LocalVideo
          key={peer.id}
          presenter={presenters.includes(peer.id)}
          stream={peer.stream}
          label={t(peer.name)}
          avatarUrl={peer.avatar ?? null}
          muted={false}
          cameraOff={!peer.videoEnabled && !peer.screenSharing}
          micOff={!peer.audioEnabled}
          contain={peer.screenSharing ?? false}
          screenSharing={peer.screenSharing ?? false}
          activeSpeaker={activeSpeaker === peer.id}
          handRaised={peer.handRaised ?? false}
          {...(peer.quality ? { connectionQuality: peer.quality } : {})}
          {...(peer.rttMs !== undefined ? { rttMs: peer.rttMs } : {})}
          pinned={active === peer.id}
          onTogglePin={togglePin(peer.id)}
        />
      ))}
    </div>
  );
}
