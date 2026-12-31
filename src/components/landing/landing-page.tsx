import { useState, type FormEvent } from "react";
import { useNavigate, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  LockKeyhole,
  Network,
  Radio,
  ShieldCheck,
  Video,
  Wifi,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "@/lib/room-code";
import { createRoomMetadata } from "@/lib/room-metadata";

export function LandingPage() {
  const navigate = useNavigate();
  const [roomInput, setRoomInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const createRoom = () => {
    const roomId = generateRoomCode();

    // Room metadata is optional. The meeting remains usable without Supabase;
    // signaling payloads and media are never sent to the database.
    void createRoomMetadata({ roomCode: roomId, title: "MiroTalkSLS meeting" }).then((result) => {
      if (result.error) {
        console.warn("Room metadata could not be saved:", result.error);
      }
    });

    void navigate({ to: "/room/$roomId", params: { roomId } });
  };

  const joinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const roomId = normalizeRoomCode(roomInput);
    if (!isValidRoomCode(roomId)) {
      setError("Enter a room code using 4–64 letters, numbers, or hyphens.");
      return;
    }
    setError(null);
    void navigate({ to: "/room/$roomId", params: { roomId } });
  };

  return (
    <div className="min-h-screen overflow-hidden bg-background">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" aria-label="MiroTalkSLS home">
          <Brand />
        </Link>
        <nav className="flex items-center gap-1 sm:gap-3" aria-label="Main navigation">
          <a
            href="#how-it-works"
            className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block"
          >
            How it works
          </a>
          <a
            href="#technology"
            className="hidden rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block"
          >
            Technology
          </a>
          <span className="flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Local-first
          </span>
        </nav>
      </header>

      <main>
        <section className="landing-grid relative mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-12 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-20 lg:pb-28 lg:pt-20">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-primary">
              <Radio className="h-3.5 w-3.5" />
              PEER-TO-PEER MEETING SPACE
            </div>
            <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
              Meet directly.
              <br />
              <span className="text-primary">Stay in control.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
              A focused meeting space for browser-to-browser conversations. Your audio and video stay
              peer-to-peer; rendezvous services are configurable, visible, and never mistaken for media
              servers.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" /> Direct WebRTC media
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" /> No app server
              </span>
              <span className="inline-flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" /> Public tracker rendezvous
              </span>
            </div>
            <div className="mt-10 grid max-w-lg grid-cols-3 gap-3">
              <div className="rounded-xl border bg-card p-4">
                <p className="font-display text-2xl font-semibold text-foreground">0</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">media relays</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="font-display text-2xl font-semibold text-foreground">3</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">1 active transport</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="font-display text-2xl font-semibold text-primary">P2P</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">connection goal</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-4 -z-10 rounded-3xl bg-primary/5 blur-2xl" />
            <div className="rounded-2xl border bg-card p-5 shadow-2xl sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Start here</p>
                  <h2 className="mt-2 font-display text-2xl font-semibold text-foreground">Start a room</h2>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Video className="h-5 w-5" />
                </span>
              </div>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Create a private-looking room code, check your devices, then explore the meeting interface.
              </p>
              <Button type="button" size="lg" className="mt-6 h-12 w-full font-semibold" onClick={createRoom}>
                Create a new room
                <ArrowRight className="h-4 w-4" />
              </Button>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                or join with a code
                <span className="h-px flex-1 bg-border" />
              </div>
              <form onSubmit={joinRoom} className="space-y-3">
                <label htmlFor="room-code" className="text-sm font-medium text-foreground">
                  Room code
                </label>
                <Input
                  id="room-code"
                  value={roomInput}
                  onChange={(event) => {
                    setRoomInput(event.target.value);
                    setError(null);
                  }}
                  placeholder="MTR-XXXX-XXXX"
                  autoComplete="off"
                  className="h-12 bg-background font-mono uppercase tracking-wider"
                />
                {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
                <Button type="submit" variant="secondary" size="lg" className="h-12 w-full">
                  Join a room
                  <ArrowUpRight className="h-4 w-4" />
                </Button>
              </form>
              <div className="mt-6 flex items-start gap-3 rounded-xl border bg-background/60 p-3 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p>WebTorrent tracker rendezvous is active. Nostr and MQTT are not enabled yet; direct ICE connectivity depends on your network.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-y bg-card/40">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">How it works</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                Small pieces. Clear boundaries.
              </h2>
              <p className="mt-4 leading-7 text-muted-foreground">
                MiroTalkSLS separates local media, rendezvous, and the peer connection so each part can be
                inspected without hiding what is not finished.
              </p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <article className="rounded-2xl border bg-background p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-primary">01</span>
                  <Network className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-8 font-display text-xl font-semibold">Rendezvous</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Choose WebTorrent trackers, Nostr relays, or MQTT-over-WebSocket brokers as future signaling
                  transports.
                </p>
              </article>
              <article className="rounded-2xl border bg-background p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-primary">02</span>
                  <Wifi className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-8 font-display text-xl font-semibold">Connect</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  WebRTC ICE settings are editable. Direct connectivity can fail behind NATs or firewalls and
                  may require TURN.
                </p>
              </article>
              <article className="rounded-2xl border bg-background p-6">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-primary">03</span>
                  <LockKeyhole className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-8 font-display text-xl font-semibold">Talk</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  Audio and video belong in the peer connection, not in a database or a rendezvous service.
                  This build currently previews local media only.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="technology" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Under the hood</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight">Open by design.</h2>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <Code2 className="h-5 w-5 text-primary" />
                <span className="text-sm">React + TypeScript + Vite</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <Radio className="h-5 w-5 text-primary" />
                <span className="text-sm">WebTorrent · Nostr · MQTT</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <span className="text-sm">Optional Supabase metadata</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border bg-card p-4">
                <Video className="h-5 w-5 text-primary" />
                <span className="text-sm">PWA manifest included</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t px-5 py-6 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>MiroTalkSLS · A local-first WebRTC interface</span>
          <span>WebTorrent signaling is implemented; Nostr and MQTT remain planned.</span>
        </div>
      </footer>
    </div>
  );
}