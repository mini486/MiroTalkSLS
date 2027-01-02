import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Database,
  Globe2,
  LoaderCircle,
  RadioTower,
  RotateCcw,
  ServerCog,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  isSignalingKind,
  isWebSocketEndpoint,
  parseEndpointList,
  signalingAdapterNames,
} from "@/lib/signaling/defaults";
import { createSignalingAdapter } from "@/lib/signaling/adapters";
import type { EndpointProbeResult, SignalingKind } from "@/lib/signaling/types";
import { createDefaultSettings, type AppSettings } from "@/lib/settings";
import { hasTurnServer, parseIceServers, stringifyIceServers } from "@/lib/webrtc/config";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { useLanguage } from "@/lib/language";
import { AudioPanel } from "./audio-panel";
import { Icon, type IconName } from "./icon";

export type SettingsTab = "language" | "signaling" | "webrtc" | "connection" | "diagnostics" | "audio" | "video";

const TABS: ReadonlyArray<readonly [SettingsTab, string, IconName]> = [
  ["language", "Language", "language"],
  ["signaling", "Signaling", "signal"],
  ["webrtc", "WebRTC", "wifi"],
  ["connection", "Connection", "wifi"],
  ["audio", "Audio", "audio"],
  ["video", "Video", "video"],
  ["diagnostics", "Diagnostics", "activity"],
];

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab: SettingsTab;
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
  media: LocalMediaController;
  roomCode: string;
}

interface SettingsDraft {
  adapter: SignalingKind;
  endpointTexts: Record<SignalingKind, string>;
  iceText: string;
  iceTransportPolicy: "all" | "relay";
  stabilityMode: boolean;
}

function createDraft(settings: AppSettings): SettingsDraft {
  return {
    adapter: settings.signaling.adapter,
    endpointTexts: {
      webtorrent: settings.signaling.endpoints.webtorrent.join("\n"),
      nostr: settings.signaling.endpoints.nostr.join("\n"),
      mqtt: settings.signaling.endpoints.mqtt.join("\n"),
    },
    iceText: stringifyIceServers(settings.webrtc.iceServers),
    iceTransportPolicy: settings.webrtc.iceTransportPolicy,
    stabilityMode: settings.connection.stabilityMode,
  };
}

export function SettingsDialog({
  open,
  onOpenChange,
  initialTab,
  settings,
  onSave,
  media,
  roomCode,
}: SettingsDialogProps) {
  const { language, setLanguage, t } = useLanguage();
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [draft, setDraft] = useState<SettingsDraft>(() => createDraft(settings));
  const [error, setError] = useState<string | null>(null);
  const [probeResults, setProbeResults] = useState<EndpointProbeResult[]>([]);
  const [probing, setProbing] = useState(false);
  const [browserDiagnostics, setBrowserDiagnostics] = useState({
    webRtc: false,
    mediaDevices: false,
    webSocket: false,
    online: false,
    supabase: false,
  });

  useEffect(() => {
    if (!open) return;
    setDraft(createDraft(settings));
    setTab(initialTab);
    setError(null);
    setProbeResults([]);
  }, [initialTab, open, settings]);

  useEffect(() => {
    if (!open || tab !== "diagnostics") return;
    setBrowserDiagnostics({
      webRtc: typeof RTCPeerConnection !== "undefined",
      mediaDevices: typeof navigator !== "undefined" && Boolean(navigator.mediaDevices),
      webSocket: typeof WebSocket !== "undefined",
      online: typeof navigator === "undefined" ? false : navigator.onLine,
      supabase: isSupabaseConfigured(),
    });
  }, [open, tab]);

  const save = () => {
    try {
      const endpoints = {
        webtorrent: parseEndpointList(draft.endpointTexts.webtorrent),
        nostr: parseEndpointList(draft.endpointTexts.nostr),
        mqtt: parseEndpointList(draft.endpointTexts.mqtt),
      };
      const selectedEndpoints = endpoints[draft.adapter];
      if (selectedEndpoints.length === 0) {
        throw new Error("Add at least one endpoint for the selected adapter.");
      }
      if (selectedEndpoints.some((endpoint) => !isWebSocketEndpoint(endpoint))) {
        throw new Error("Every selected adapter endpoint must use ws:// or wss://.");
      }
      const iceServers = parseIceServers(draft.iceText);
      onSave({
        signaling: { adapter: draft.adapter, endpoints },
        webrtc: { iceServers, iceTransportPolicy: draft.iceTransportPolicy },
        connection: { stabilityMode: draft.stabilityMode },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Settings could not be saved.");
    }
  };

  const probeEndpoints = async () => {
    const endpoints = parseEndpointList(draft.endpointTexts[draft.adapter] ?? "");
    if (endpoints.length === 0) {
      setError("Add at least one endpoint before running a probe.");
      return;
    }
    setError(null);
    setProbing(true);
    setProbeResults([]);
    try {
      const adapter = createSignalingAdapter(draft.adapter);
      const results = await Promise.all(endpoints.map((endpoint) => adapter.probe(endpoint)));
      setProbeResults(results);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The endpoint probe failed.");
    } finally {
      setProbing(false);
    }
  };

  const reset = () => {
    setDraft(createDraft(createDefaultSettings()));
    setError(null);
    setProbeResults([]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto border-border bg-card text-card-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{t("Meeting settings")}</DialogTitle>
          <DialogDescription>
            {t("Configuration stays in memory for this session. No SDP, ICE candidates, chat, media, or private keys are persisted.")}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(value) => setTab(value as SettingsTab)} className="mt-2">
          <TabsList className="grid h-auto w-full grid-cols-7 bg-secondary">
            {TABS.map(([value, label, icon]) => (
              <TabsTrigger key={value} value={value} title={t(label)} className="flex-col gap-1 px-1 py-1.5 data-[state=active]:bg-background">
                <Icon name={icon} />
                <span className="max-w-full truncate text-[11px]">{t(label)}</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="language" className="space-y-4 pt-4">
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="app-language">{t("Display language")}</label>
              <Select value={language} onValueChange={(value) => { if (value === "en" || value === "ja") setLanguage(value); }}>
                <SelectTrigger id="app-language" className="h-11 bg-background"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ja">日本語</SelectItem>
                  <SelectItem value="en">English</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs leading-5 text-muted-foreground">{t("The language is saved on this device and stays selected when you enter or reopen a room.")}</p>
            </div>
          </TabsContent>

          <TabsContent value="signaling" className="space-y-5 pt-4">
            <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm leading-6 text-foreground">
              <div className="flex items-center gap-2 font-medium text-warning">
                <RadioTower className="h-4 w-4" />
                {t("WebTorrent signaling is implemented")}
              </div>
              <p className="mt-2 text-muted-foreground">
                {t("WebTorrent tracker announce/offer/answer and WebRTC data channels are enabled. Nostr and MQTT adapters are not implemented yet. The endpoint probe checks only whether a WebSocket can open; it does not verify tracker protocol support.")}
              </p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="signaling-adapter">{t("Rendezvous adapter")}</label>
              <Select
                value={draft.adapter}
                onValueChange={(value) => {
                  if (isSignalingKind(value)) {
                    setDraft((current) => ({ ...current, adapter: value }));
                    setProbeResults([]);
                  }
                }}
              >
                <SelectTrigger id="signaling-adapter" className="h-11 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="webtorrent">{t("WebTorrent trackers")}</SelectItem>
                  <SelectItem value="nostr" disabled>{t("Nostr relays · planned")}</SelectItem>
                  <SelectItem value="mqtt" disabled>{t("MQTT over WebSocket · planned")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs leading-5 text-muted-foreground">{t(createSignalingAdapter(draft.adapter).description)}</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="signaling-endpoints">
                {t(signalingAdapterNames[draft.adapter])} {t("endpoints")}
              </label>
              <Textarea
                id="signaling-endpoints"
                value={draft.endpointTexts[draft.adapter] ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setDraft((current) => ({
                    ...current,
                    endpointTexts: { ...current.endpointTexts, [current.adapter]: value },
                  }));
                  setProbeResults([]);
                }}
                className="min-h-32 bg-background font-mono text-xs"
                spellCheck={false}
                placeholder="wss://example.org"
              />
              <p className="text-xs text-muted-foreground">{t("One WebSocket URL per line. Endpoints are not saved to Supabase.")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => void probeEndpoints()} disabled={probing}>
                {probing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Activity className="h-4 w-4" />}
                {probing ? t("Probing endpoints…") : t("Test WebSocket endpoints")}
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                <RotateCcw className="h-4 w-4" />
                {t("Reset defaults")}
              </Button>
            </div>
            {probeResults.length > 0 ? (
              <div className="space-y-2" role="status" aria-live="polite">
                {probeResults.map((result) => (
                  <div key={result.endpoint} className="rounded-xl border bg-background p-3">
                    <div className="flex items-start gap-2">
                      {result.state === "open" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      ) : (
                        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                      )}
                      <div className="min-w-0">
                        <p className="break-all font-mono text-xs text-foreground">{result.endpoint}</p>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">{t(result.detail)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="webrtc" className="space-y-5 pt-4">
            <div className="flex items-start gap-3 rounded-xl border bg-secondary p-4">
              <ServerCog className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-medium">{t("WebRTC ICE configuration")}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {t("STUN can help with direct connectivity. Some NATs and firewalls require TURN; configured ICE servers are applied to new WebRTC peer connections in this meeting.")}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="ice-servers">{t("ICE servers (JSON)")}</label>
              <Textarea
                id="ice-servers"
                value={draft.iceText}
                onChange={(event) => setDraft((current) => ({ ...current, iceText: event.target.value }))}
                className="min-h-56 bg-background font-mono text-xs leading-5"
                spellCheck={false}
              />
              <p className="text-xs leading-5 text-muted-foreground">{t("Credentials entered here remain in memory and are never written to room metadata.")}</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium" htmlFor="ice-policy">{t("ICE transport policy")}</label>
              <Select
                value={draft.iceTransportPolicy}
                onValueChange={(value) => {
                  if (value === "all" || value === "relay") {
                    setDraft((current) => ({ ...current, iceTransportPolicy: value }));
                  }
                }}
              >
                <SelectTrigger id="ice-policy" className="h-11 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("All candidates (STUN and TURN)")}</SelectItem>
                  <SelectItem value="relay">{t("Relay only (requires TURN)")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          <TabsContent value="connection" className="space-y-5 pt-4">
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-2 text-sm font-medium"><Wifi className="h-4 w-4 text-primary" />{t("Connection stability mode")}</div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{t("Independent from Video quality settings. Uses Cloudflare TURN relay when available, a larger ICE candidate pool, longer candidate gathering, and a lower video bitrate to improve connection reliability.")}</p>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
              <span><strong className="block text-sm font-medium">{t("Prioritize connection success")}</strong><small className="mt-1 block text-xs text-muted-foreground">{t("Uses up to 160 kbps video per peer. Audio and chat are unchanged.")}</small></span>
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.stabilityMode} onChange={(event) => setDraft((current) => ({ ...current, stabilityMode: event.target.checked }))} />
            </label>
            <p className="text-xs leading-5 text-muted-foreground">{t("TURN credentials are issued only while the monthly usage check is available and below the 800 GB safety limit. If usage cannot be verified, new TURN credentials are paused; direct P2P may still work.")}</p>
            <TurnUsageMeter t={t} />
          </TabsContent>

          <TabsContent value="video" className="space-y-5 pt-4">
            <div className="rounded-xl border bg-secondary p-4">
              <p className="text-sm font-medium">{t("Video quality")}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("Prioritizes connection stability by reducing video quality and upload bandwidth. Audio and chat remain available.")}</p>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-xl border bg-background p-4">
              <span><strong className="block text-sm font-medium">{t("Stability-first low speed mode")}</strong><small className="mt-1 block text-xs text-muted-foreground">{t("Camera: up to 360p at 15 fps. Video upload: capped at 220 kbps per peer.")}</small></span>
              <input type="checkbox" className="h-4 w-4 accent-primary" checked={media.lowBandwidthEnabled} onChange={media.toggleLowBandwidth} />
            </label>
          </TabsContent>

          <TabsContent value="audio" className="space-y-4 pt-4">
            <div className="rounded-xl border bg-secondary p-4">
              <p className="text-sm font-medium">{t("Microphone audio processing")}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{t("Toggle browser-native audio processing. Unsupported browsers may ignore these settings.")}</p>
            </div>
            <AudioPanel media={media} />
          </TabsContent>

          <TabsContent value="diagnostics" className="space-y-4 pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <DiagnosticItem t={t} icon={Wifi} label="WebRTC API" value={browserDiagnostics.webRtc ? t("Available") : t("Unavailable")} ok={browserDiagnostics.webRtc} />
              <DiagnosticItem t={t} icon={Activity} label="Media devices" value={browserDiagnostics.mediaDevices ? t("Available") : t("Unavailable")} ok={browserDiagnostics.mediaDevices} />
              <DiagnosticItem t={t} icon={Globe2} label="WebSocket" value={browserDiagnostics.webSocket ? t("Available") : t("Unavailable")} ok={browserDiagnostics.webSocket} />
              <DiagnosticItem t={t} icon={Database} label="Supabase metadata" value={browserDiagnostics.supabase ? t("Environment configured") : t("Not configured (optional)")} ok={browserDiagnostics.supabase} />
            </div>
            <div className="rounded-xl border bg-background p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-medium">{t("Current session")}</h3>
              </div>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">{t("Room")}</dt><dd className="mt-1 font-mono text-xs">{roomCode}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("Remote signaling")}</dt><dd className="mt-1">{settings.signaling.adapter === "webtorrent" ? t("WebTorrent tracker mesh") : t("Unavailable")}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("Local media")}</dt><dd className="mt-1">{media.stream ? t("Preview active") : t("No active stream")}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("Screen share")}</dt><dd className="mt-1">{media.isScreenSharing ? t("Local preview active") : t("Off")}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("Configured ICE servers")}</dt><dd className="mt-1">{settings.webrtc.iceServers.length}</dd></div>
                <div><dt className="text-xs text-muted-foreground">{t("TURN configured")}</dt><dd className="mt-1">{hasTurnServer(settings.webrtc.iceServers) ? t("Yes") : t("No")}</dd></div>
              </dl>
            </div>
            <div className="rounded-xl border border-warning/30 bg-warning/10 p-4 text-sm leading-6 text-muted-foreground">
              <p className="font-medium text-warning">{t("Connectivity limitation")}</p>
              <p className="mt-1">{t("Direct WebRTC connectivity can fail behind some NATs or firewalls. A working TURN server may be required. This browser build does not guarantee that a peer can be reached on every network. Public trackers may be unavailable, and symmetric NATs/firewalls can prevent direct ICE connectivity.")}</p>
            </div>
          </TabsContent>
        </Tabs>

        {error ? <p className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">{t(error)}</p> : null}
        <DialogFooter className="mt-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}><Icon name="close" /> {t("Cancel")}</Button>
          <Button type="button" onClick={save}><Icon name="check" /> {t("Save settings")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TurnUsageMeter({ t }: { t: (text: string, values?: Record<string, string | number>) => string }) {
  const [usage, setUsage] = useState<{ usedBytes: number; limitBytes: number; percent: number; blocked: boolean; month: string; updatedAt: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("https://mirotalksls-gemini-api.onrender.com/api/turn-usage", { cache: "no-store" });
        if (!response.ok) throw new Error("Usage unavailable");
        const result = await response.json();
        if (!active || typeof result.usedBytes !== "number" || typeof result.limitBytes !== "number") return;
        setUsage(result);
        setError(false);
      } catch {
        if (active) setError(true);
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const formatGb = (bytes: number) => (bytes / 1_000_000_000).toLocaleString(undefined, { maximumFractionDigits: 1 });
  return (
    <section className="space-y-3 rounded-xl border bg-background p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <strong className="text-sm">{t("Cloudflare TURN monthly usage")}</strong>
        <span className="text-xs text-muted-foreground">{usage?.month ?? "—"}</span>
      </div>
      {usage ? (
        <>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-2xl font-semibold tabular-nums">{formatGb(usage.usedBytes)} GB</span>
            <span className="text-xs text-muted-foreground">/ {formatGb(usage.limitBytes)} GB</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-secondary">
            <div className={usage.blocked ? "h-full rounded-full bg-destructive" : "h-full rounded-full bg-primary"} style={{ width: `${Math.min(100, usage.percent)}%` }} />
          </div>
          <p className={usage.blocked ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>
            {usage.blocked ? t("800 GB safety limit reached. New TURN credentials are paused.") : `${Math.round(usage.percent * 10) / 10}% ${t("of the 800 GB safety limit used.")}`}
          </p>
          <p className="text-xs leading-5 text-muted-foreground">{t("Usage data can be delayed by about 30 seconds. This meter includes account-wide TURN egress, but not any separate SFU usage that shares Cloudflare's Realtime free allowance.")}</p>
        </>
      ) : (
        <p className="text-xs leading-5 text-muted-foreground">{error ? t("Usage meter unavailable. New TURN credentials are paused until usage can be verified.") : t("Loading monthly usage…")}</p>
      )}
    </section>
  );
}

function DiagnosticItem({
  t,
  icon: Icon,
  label,
  value,
  ok,
}: {
  t: (text: string) => string;
  icon: typeof Wifi;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-background p-3">
      <Icon className={ok ? "h-4 w-4 text-primary" : "h-4 w-4 text-warning"} />
      <div>
        <p className="text-xs text-muted-foreground">{t(label)}</p>
        <p className="mt-1 text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}