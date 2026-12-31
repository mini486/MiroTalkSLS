import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  Mic,
  MicOff,
  Settings2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LocalMediaController } from "@/hooks/use-local-media";
import { LocalVideo } from "./local-video";
import type { SettingsTab } from "./settings-dialog";

interface PreCallProps {
  roomCode: string;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  media: LocalMediaController;
  onJoin: () => void;
  onOpenSettings: (tab: SettingsTab) => void;
}

export function PreCall({
  roomCode,
  displayName,
  onDisplayNameChange,
  media,
  onJoin,
  onOpenSettings,
}: PreCallProps) {
  return (
    <div className="min-h-screen bg-background selection:bg-primary/25">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="Back to MiroTalkSLS home">
          <Brand />
        </Link>
        <Button variant="ghost" size="sm" onClick={() => onOpenSettings("signaling")}>
          <Settings2 className="h-4 w-4" />
          Settings
        </Button>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 lg:pt-14">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to home
        </Link>
        <div className="mt-7 grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Before you join</p>
                <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Check your setup</h1>
              </div>
              <span className="rounded-full border bg-card px-3 py-1.5 font-mono text-xs text-muted-foreground">
                {roomCode}
              </span>
            </div>
            <LocalVideo
              stream={media.stream}
              label={displayName.trim() || "You"}
              subtitle={media.stream ? "Local preview · not transmitted" : "Enable your camera to preview"}
              mirror={!media.isScreenSharing}
              className="rounded-2xl border border-white/10 shadow-2xl shadow-black/20"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant={media.audioEnabled ? "secondary" : "destructive"}
                onClick={media.toggleAudio}
                aria-pressed={media.audioEnabled}
              >
                {media.audioEnabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                {media.audioEnabled ? "Microphone on" : "Microphone off"}
              </Button>
              <Button
                type="button"
                variant={media.videoEnabled ? "secondary" : "destructive"}
                onClick={media.toggleVideo}
                aria-pressed={media.videoEnabled}
                disabled={media.isScreenSharing}
              >
                {media.videoEnabled ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />}
                {media.videoEnabled ? "Camera on" : "Camera off"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => void media.startPreview()}
                disabled={media.isStarting}
              >
                {media.isStarting ? "Requesting devices…" : media.stream ? "Restart preview" : "Enable camera & microphone"}
              </Button>
            </div>
            {media.error ? (
              <p className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
                {media.error}
              </p>
            ) : null}
            <div className="mt-5 flex items-start gap-3 rounded-xl border bg-card p-4 text-sm leading-6 text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p>
                Your preview stays on this device. Remote signaling is not connected, and no media is uploaded
                or recorded by this app.
              </p>
            </div>
          </section>

          <aside className="rounded-2xl border bg-card p-6 shadow-xl shadow-black/10 sm:p-7 lg:sticky lg:top-6">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-semibold">Join the room</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              This is a local-first demo room. You can explore every meeting control without a remote peer.
            </p>
            <div className="mt-6 space-y-2">
              <label htmlFor="display-name" className="text-sm font-medium text-foreground">
                Display name
              </label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(event) => onDisplayNameChange(event.target.value)}
                maxLength={60}
                placeholder="Guest"
                className="h-11 bg-background"
              />
            </div>
            <Button type="button" size="lg" className="mt-5 h-12 w-full font-semibold" onClick={onJoin}>
              Join meeting
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">You can join with your camera and microphone off.</p>
            <div className="mt-7 space-y-4 border-t pt-6">
              <div className="flex items-start gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">Direct browser connection</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Audio and video use WebRTC browser connections when peers connect successfully.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-warning" />
                <div>
                  <p className="text-sm font-medium text-foreground">Direct connection is not guaranteed</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Some NATs and firewalls require a TURN server.</p>
                </div>
              </div>
            </div>
            <Button variant="ghost" className="mt-6 w-full" onClick={() => onOpenSettings("diagnostics")}>
              View diagnostics
            </Button>
          </aside>
        </div>
      </main>
    </div>
  );
}