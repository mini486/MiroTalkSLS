import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  Camera,
  CameraOff,
  Copy,
  LogOut,
  MessageCircle,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  Settings2,
  Users,
  Wifi,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocalMedia } from "@/hooks/use-local-media";
import { createDefaultSettings, type AppSettings } from "@/lib/settings";
import { normalizeRoomCode } from "@/lib/room-code";
import { WebTorrentMesh, type MeshPeer } from "@/lib/signaling/webtorrent-mesh";
import { cn } from "@/lib/utils";
import { ChatPanel, type ChatMessage } from "./chat-panel";
import { ParticipantsPanel } from "./participants-panel";
import { PreCall } from "./pre-call";
import { SettingsDialog, type SettingsTab } from "./settings-dialog";
import { VideoGrid } from "./video-grid";

type SidePanel = "chat" | "participants";

export function MeetingRoom({ roomId }: { roomId: string }) {
  const navigate = useNavigate();
  const media = useLocalMedia();
  const roomCode = normalizeRoomCode(roomId);
  const [stage, setStage] = useState<"precall" | "meeting">("precall");
  const [displayName, setDisplayName] = useState("Guest");
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("signaling");
  const [sidePanel, setSidePanel] = useState<SidePanel>("chat");
  const [panelOpen, setPanelOpen] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peers, setPeers] = useState<MeshPeer[]>([]);
  const [signalingStatus, setSignalingStatus] = useState("Not connected");
  const [copied, setCopied] = useState(false);
  const meshRef = useRef<WebTorrentMesh | null>(null);

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  useEffect(() => {
    if (stage !== "meeting") return;
    setPeers([]);
    if (settings.signaling.adapter !== "webtorrent") {
      setSignalingStatus(`${settings.signaling.adapter} is not implemented yet. Select WebTorrent trackers to use live SLS signaling.`);
      return;
    }
    const mesh = new WebTorrentMesh({
      roomCode,
      displayName,
      localStream: media.stream,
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
          setMessages((current) => [
            ...current,
            { ...message, isRemote: true },
          ]);
        },
      },
    });
    meshRef.current = mesh;
    void mesh.connect(settings.signaling.endpoints.webtorrent).catch((error: unknown) => {
      setSignalingStatus(error instanceof Error ? error.message : "Could not start WebTorrent signaling.");
    });
    return () => {
      mesh.disconnect();
      if (meshRef.current === mesh) meshRef.current = null;
    };
  }, [displayName, media.stream, roomCode, settings, stage]);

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
          media={media}
          onJoin={() => setStage("meeting")}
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
  const statusLooksConnected = connectedCount > 0;

  return (
    <div className="flex min-h-screen flex-col bg-background selection:bg-primary/25">
      <header className="sticky top-0 z-30 border-b bg-card/90 shadow-sm shadow-black/10 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <Link to="/" aria-label="Leave room and return home" onClick={leaveRoom}>
              <Brand />
            </Link>
            <span className="hidden h-6 w-px bg-border sm:block" />
            <div className="hidden min-w-0 sm:block">
              <p className="text-xs text-muted-foreground">Room</p>
              <p className="truncate font-mono text-sm text-foreground">{roomCode}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <span className={cn(
              "hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium md:flex",
              statusLooksConnected ? "bg-primary/10 text-primary" : "bg-warning/10 text-warning",
            )}>
              <span className={cn("h-1.5 w-1.5 rounded-full", statusLooksConnected ? "bg-primary" : "bg-warning")} />
              {connectedCount > 0 ? `${connectedCount} participant${connectedCount === 1 ? "" : "s"} connected` : "Finding participants"}
            </span>
            <Button variant="ghost" size="sm" onClick={() => void copyInvite()}>
              <Copy className="h-4 w-4" />
              <span className="hidden sm:inline">{copied ? "Copied" : "Copy invite"}</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => openSettings("diagnostics")}>
              <Activity className="h-4 w-4" />
              <span className="hidden sm:inline">Diagnostics</span>
            </Button>
            <Button variant="ghost" size="icon" onClick={() => openSettings("signaling")} aria-label="Open meeting settings">
              <MoreHorizontal className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col lg:flex-row">
        <section className="min-w-0 flex-1 p-3 sm:p-5 lg:p-6">
          <div className={cn(
            "mb-5 flex flex-col gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between",
            statusLooksConnected ? "border-primary/30 bg-primary/5" : "border-warning/30 bg-warning/10",
          )}>
            <div className="flex items-start gap-3">
              <Wifi className={cn("mt-0.5 h-5 w-5 shrink-0", statusLooksConnected ? "text-primary" : "text-warning")} />
              <div>
                <p className="text-sm font-medium text-foreground">{statusLooksConnected ? "SLS connection active" : "Searching for participants"}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{signalingStatus}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" className="shrink-0 self-start sm:self-center" onClick={() => openSettings("signaling")}>
              Signaling settings
            </Button>
          </div>
          <VideoGrid media={media} displayName={displayName} peers={peers} />
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> Local device</span>
            <span>Remote participants: {connectedCount}</span>
            <span>Media: WebRTC</span>
            <span>Rendezvous: public trackers</span>
          </div>
        </section>

        <aside
          className={cn(
            "h-[430px] w-full shrink-0 flex-col border-t bg-card shadow-xl shadow-black/10 lg:sticky lg:top-[69px] lg:h-[calc(100vh-69px)] lg:w-80 lg:border-l lg:border-t-0",
            panelOpen ? "flex" : "hidden",
          )}
          aria-label="Meeting side panel"
        >
          <Tabs
            value={sidePanel}
            onValueChange={(value) => {
              if (value === "chat" || value === "participants") setSidePanel(value);
            }}
            className="flex min-h-0 flex-1 flex-col"
          >
            <TabsList className="mx-4 mt-4 grid h-10 grid-cols-2 bg-secondary">
              <TabsTrigger value="chat" className="data-[state=active]:bg-background">
                <MessageCircle className="h-4 w-4" /> Chat
              </TabsTrigger>
              <TabsTrigger value="participants" className="data-[state=active]:bg-background">
                <Users className="h-4 w-4" /> People ({connectedCount + 1})
              </TabsTrigger>
            </TabsList>
            <TabsContent value="chat" className="mt-4 min-h-0 flex-1 data-[state=inactive]:hidden">
              <ChatPanel messages={messages} onSend={sendMessage} />
            </TabsContent>
            <TabsContent value="participants" className="mt-4 min-h-0 flex-1 data-[state=inactive]:hidden">
              <ParticipantsPanel displayName={displayName} media={media} peers={peers} />
            </TabsContent>
          </Tabs>
        </aside>
      </main>

      <footer className="sticky bottom-0 z-20 border-t bg-card/90 px-3 py-3 shadow-[0_-12px_35px_-24px_rgba(0,0,0,0.8)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-2 rounded-2xl border bg-background/70 p-2 shadow-lg shadow-black/20">
          <Button
            variant={media.audioEnabled ? "secondary" : "destructive"}
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={media.toggleAudio}
            aria-label={media.audioEnabled ? "Mute microphone" : "Unmute microphone"}
            aria-pressed={media.audioEnabled}
          >
            {media.audioEnabled ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={media.videoEnabled ? "secondary" : "destructive"}
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={media.toggleVideo}
            disabled={media.isScreenSharing}
            aria-label={media.videoEnabled ? "Turn camera off" : "Turn camera on"}
            aria-pressed={media.videoEnabled}
          >
            {media.videoEnabled ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
          </Button>
          <Button
            variant={media.isScreenSharing ? "default" : "secondary"}
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={() => void media.startScreenShare()}
            disabled={media.isStarting}
            aria-label={media.isScreenSharing ? "Stop screen share" : "Start screen share"}
            aria-pressed={media.isScreenSharing}
          >
            <MonitorUp className="h-5 w-5" />
          </Button>
          <span className="mx-1 hidden h-6 w-px bg-border sm:block" />
          <Button
            variant={sidePanel === "chat" && panelOpen ? "default" : "secondary"}
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={() => {
              setSidePanel("chat");
              setPanelOpen((current) => (sidePanel === "chat" ? !current : true));
            }}
            aria-label="Toggle chat panel"
          >
            <MessageCircle className="h-5 w-5" />
          </Button>
          <Button
            variant={sidePanel === "participants" && panelOpen ? "default" : "secondary"}
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={() => {
              setSidePanel("participants");
              setPanelOpen((current) => (sidePanel === "participants" ? !current : true));
            }}
            aria-label="Toggle participants panel"
          >
            <Users className="h-5 w-5" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            className="h-11 w-11 rounded-full"
            onClick={() => openSettings("signaling")}
            aria-label="Open settings"
          >
            <Settings2 className="h-5 w-5" />
          </Button>
          <Button variant="destructive" className="ml-1 h-11 rounded-full px-4" onClick={leaveRoom}>
            <LogOut className="h-4 w-4" />
            Leave
          </Button>
        </div>
      </footer>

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
