import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocalMedia, type LocalMediaController } from "@/hooks/use-local-media";
import { createDefaultSettings, type AppSettings } from "@/lib/settings";
import { normalizeRoomCode } from "@/lib/room-code";
import { WebTorrentMesh, type MeshPeer } from "@/lib/signaling/webtorrent-mesh";
import { cn } from "@/lib/utils";
import { ChatWindow, readWidth, type ChatMessage, type ChatView } from "./chat-window";
import { currentDeviceId, deviceList } from "./device-select";
import { Fa } from "./fa";
import { PreCall } from "./pre-call";
import { SettingsDialog, type SettingsTab } from "./settings-dialog";
import { VideoGrid } from "./video-grid";
import { GeminiAssistant } from "./gemini-assistant";

function DeviceMenu({ media, kind }: { media: LocalMediaController; kind: "audio" | "video" }) {
  const list = deviceList(media, kind);
  const name = kind === "audio" ? "microphone" : "camera";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="mt-chevron" aria-label={`Select ${name}`}>
        <Fa icon="chevron-up" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" sideOffset={12} className="mt-dropdown">
        {list.length === 0 ? (
          <DropdownMenuItem disabled>No {name} available</DropdownMenuItem>
        ) : null}
        {list.map((device, index) => (
          <DropdownMenuItem
            key={device.deviceId}
            disabled={media.isScreenSharing}
            onSelect={() => void media.selectDevice(kind, device.deviceId)}
          >
            <Fa
              icon="check"
              className={cn(currentDeviceId(media, kind) !== device.deviceId && "invisible")}
            />
            {device.label || `${name} ${index + 1}`}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MeetingRoom({ roomId }: { roomId: string }) {
  const navigate = useNavigate();
  const media = useLocalMedia();
  const roomCode = normalizeRoomCode(roomId);
  const [stage, setStage] = useState<"precall" | "meeting">("precall");
  const [displayName, setDisplayName] = useState(
    () => globalThis.localStorage?.getItem("peer_name") ?? "",
  );
  const [profileAvatar, setProfileAvatar] = useState<string | null>(
    () => globalThis.localStorage?.getItem("mt_profile_avatar") ?? null,
  );
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("signaling");
  const [view, setView] = useState<ChatView>("chat");
  const [panelOpen, setPanelOpen] = useState(false);
  const [docked, setDocked] = useState(false);
  const [dockWidth, setDockWidth] = useState(() => readWidth("mt_dock_width", 360));
  const [readCount, setReadCount] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peers, setPeers] = useState<MeshPeer[]>([]);
  const [signalingStatus, setSignalingStatus] = useState("Not connected");
  const [copied, setCopied] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const meshRef = useRef<WebTorrentMesh | null>(null);

  const streamRef = useRef(media.stream);
  streamRef.current = media.stream;
  // Peers are only reconnected when the set of track kinds changes; otherwise tracks are swapped.
  const mediaShape =
    media.stream
      ?.getTracks()
      .map((track) => track.kind)
      .sort()
      .join() ?? "";
  const chatVisible = panelOpen && view === "chat";

  useEffect(() => {
    meshRef.current?.setLocalStream(media.stream);
  }, [media.stream]);

  useEffect(() => {
    if (profileAvatar) globalThis.localStorage?.setItem("mt_profile_avatar", profileAvatar);
    else globalThis.localStorage?.removeItem("mt_profile_avatar");
    meshRef.current?.setProfileAvatar(profileAvatar);
  }, [profileAvatar]);

  useEffect(() => {
    if (chatVisible) setReadCount(messages.length);
  }, [chatVisible, messages.length]);

  useEffect(() => {
    globalThis.localStorage?.setItem("mt_dock_width", String(dockWidth));
  }, [dockWidth]);

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  useEffect(() => {
    if (stage !== "meeting") return;
    setPeers([]);
    if (settings.signaling.adapter !== "webtorrent") {
      setSignalingStatus(
        `${settings.signaling.adapter} is not implemented yet. Select WebTorrent trackers to use live SLS signaling.`,
      );
      return;
    }
    const mesh = new WebTorrentMesh({
      roomCode,
      displayName,
      profileAvatar,
      localStream: streamRef.current,
      rtcConfig: settings.webrtc,
      callbacks: {
        onStatus: setSignalingStatus,
        onPeer: (peer) => {
          setPeers((current) => {
            const next = current.filter((item) => item.id !== peer.id);
            return [...next, peer];
          });
        },
        onPeerLeft: (peerId) => setPeers((current) => current.filter((peer) => peer.id !== peerId)),
        onMessage: (message) => {
          setMessages((current) => [...current, { ...message, isRemote: true }]);
        },
      },
    });
    meshRef.current = mesh;
    void mesh.connect(settings.signaling.endpoints.webtorrent).catch((error: unknown) => {
      setSignalingStatus(
        error instanceof Error ? error.message : "Could not start WebTorrent signaling.",
      );
    });
    return () => {
      mesh.disconnect();
      if (meshRef.current === mesh) meshRef.current = null;
    };
  }, [displayName, mediaShape, roomCode, settings, stage]);

  const leaveRoom = () => {
    meshRef.current?.disconnect();
    meshRef.current = null;
    media.stopPreview();
    void navigate({ to: "/" });
  };

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const sendMessage = (body: string) => {
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      author: displayName.trim() || "You",
      body,
      sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      isRemote: false,
    };
    setMessages((current) => [...current, message]);
    meshRef.current?.sendChat(body);
  };

  const saveSettings = (next: AppSettings) => {
    setSettings(next);
    setSettingsOpen(false);
  };

  if (stage === "precall") {
    return (
      <>
        <PreCall
          roomCode={roomCode}
          displayName={displayName}
          onDisplayNameChange={setDisplayName}
          profileAvatar={profileAvatar}
          onProfileAvatarChange={setProfileAvatar}
          media={media}
          onJoin={() => {
            globalThis.localStorage?.setItem("peer_name", displayName.trim());
            setStage("meeting");
          }}
          onExit={leaveRoom}
          onOpenSettings={openSettings}
        />
        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          initialTab={settingsTab}
          settings={settings}
          onSave={saveSettings}
          media={media}
          roomCode={roomCode}
        />
      </>
    );
  }

  const connectedCount = peers.filter((peer) => peer.state === "connected").length;
  const unread = messages.slice(readCount).filter((message) => message.isRemote).length;
  const micOn = Boolean(media.stream) && media.audioEnabled;
  const camOn = Boolean(media.stream) && (media.videoEnabled || media.isScreenSharing);
  const toggleMedia = (action: () => void) => () => {
    if (media.stream) action();
    else void media.startPreview();
  };
  const togglePanel = (next: ChatView) => {
    // The floating window shows both lists on wide screens, so either button closes it there.
    setPanelOpen(!(panelOpen && view === next));
    setView(next);
  };
  const inviteLabel = copied ? "Copied" : "Invite";

  return (
    <div
      className={cn("mt-room", panelOpen && docked && "has-dock")}
      style={{ "--dock-w": `${dockWidth}px` } as React.CSSProperties}
    >
      <button
        type="button"
        className="mt-status"
        onClick={() => openSettings("diagnostics")}
        title={signalingStatus}
      >
        <span className={connectedCount > 0 ? "mt-dot is-on" : "mt-dot"} />
        <span className="font-mono">{roomCode}</span>
        <span className="mt-status-text">
          {connectedCount > 0 ? `${connectedCount + 1} participants` : signalingStatus}
        </span>
      </button>

      <main className="mt-stage">
        <VideoGrid media={media} displayName={displayName} profileAvatar={profileAvatar} peers={peers} />
      </main>

      <nav className="mt-bar" aria-label="Meeting controls">
        <div className="mt-split">
          <button
            type="button"
            className={cn(!micOn && "is-off")}
            onClick={toggleMedia(media.toggleAudio)}
            aria-label="Toggle microphone"
            aria-pressed={micOn}
          >
            <Fa icon={micOn ? "microphone" : "microphone-slash"} />
          </button>
          <DeviceMenu media={media} kind="audio" />
        </div>
        <div className="mt-split">
          <button
            type="button"
            className={cn(!camOn && "is-off")}
            onClick={toggleMedia(media.toggleVideo)}
            disabled={media.isScreenSharing}
            aria-label="Toggle camera"
            aria-pressed={camOn}
          >
            <Fa icon={camOn ? "video" : "video-slash"} />
          </button>
          <DeviceMenu media={media} kind="video" />
        </div>
        <button
          type="button"
          className={cn(media.isScreenSharing && "is-on")}
          onClick={() => void media.startScreenShare()}
          disabled={media.isStarting}
          aria-label="Toggle screen sharing"
          aria-pressed={media.isScreenSharing}
        >
          <Fa icon="desktop" />
        </button>
        <button
          type="button"
          className={cn(assistantOpen && "is-on")}
          onClick={() => setAssistantOpen((open) => !open)}
          aria-label="Open private Gemini assistant"
          aria-pressed={assistantOpen}
        >
          <Fa icon="sparkles" />
        </button>
        <button
          type="button"
          className={cn(chatVisible && "is-on")}
          onClick={() => togglePanel("chat")}
          aria-label="Toggle chat"
          aria-pressed={chatVisible}
        >
          <Fa icon="comments" />
          {unread > 0 ? <span className="mt-count">{unread}</span> : null}
        </button>
        <button
          type="button"
          className={cn(panelOpen && view === "people" && "is-on")}
          onClick={() => togglePanel("people")}
          aria-label="Show participants"
          aria-expanded={panelOpen && view === "people"}
        >
          <Fa icon="users" />
          <span className="mt-count is-muted">{connectedCount + 1}</span>
        </button>
        <button
          type="button"
          onClick={() => void copyInvite()}
          aria-label={copied ? "Invite link copied" : "Copy invite link"}
          title={inviteLabel}
        >
          <Fa icon={copied ? "check" : "user-plus"} />
        </button>
        <button type="button" onClick={() => openSettings("signaling")} aria-label="Settings">
          <Fa icon="gears" />
        </button>
        <button type="button" className="is-exit" onClick={leaveRoom} aria-label="Leave meeting">
          <Fa icon="phone-slash" />
        </button>
      </nav>

      {assistantOpen ? <GeminiAssistant onClose={() => setAssistantOpen(false)} /> : null}

      {panelOpen ? (
        <ChatWindow
          view={view}
          onViewChange={setView}
          docked={docked}
          onDockedChange={setDocked}
          dockWidth={dockWidth}
          onDockWidthChange={setDockWidth}
          onClose={() => setPanelOpen(false)}
          onInvite={() => void copyInvite()}
          onGeminiClick={() => setAssistantOpen(true)}
          inviteLabel={inviteLabel}
          messages={messages}
          onSend={sendMessage}
          onClear={() => {
            setMessages([]);
            setReadCount(0);
          }}
          displayName={displayName}
          profileAvatar={profileAvatar}
          media={media}
          peers={peers}
        />
      ) : null}

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialTab={settingsTab}
        settings={settings}
        onSave={saveSettings}
        media={media}
        roomCode={roomCode}
      />
    </div>
  );
}
