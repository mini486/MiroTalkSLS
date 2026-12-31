import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { Fa } from "@/components/meeting/fa";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "@/lib/room-code";
import { createRoomMetadata } from "@/lib/room-metadata";

const FEATURES = [
  [
    "user-lock",
    "No account",
    "Pick a room name and join. No download, plug-in or login is required.",
  ],
  ["video", "Video and audio", "Camera and microphone go directly between browsers over WebRTC."],
  ["desktop", "Screen sharing", "Share a screen or window with everyone in the room."],
  ["comments", "Chat", "Messages travel over WebRTC data channels and are not stored."],
  ["link", "Share a link", "Every room has its own URL. Copy it and send it to your guests."],
  ["mobile-screen", "Any device", "Works in modern desktop and mobile browsers."],
] as const;

const FAQ = [
  [
    "How many people can join?",
    "Each browser connects to at most 5 others, so this is meant for small rooms.",
  ],
  [
    "Is a server involved?",
    "Public WebTorrent trackers help browsers find each other. Media and chat then go directly between browsers.",
  ],
  [
    "Why can't I see the other person?",
    "Some networks block direct connections. A TURN server can be added in the meeting settings.",
  ],
] as const;

export function LandingPage() {
  const navigate = useNavigate();
  const [suggestion, setSuggestion] = useState(() => generateRoomCode());
  const [roomInput, setRoomInput] = useState(suggestion);
  const [error, setError] = useState<string | null>(null);
  const [recentRoom] = useState(() => globalThis.localStorage?.getItem("last_room") ?? "");

  const openRoom = (roomId: string) => {
    globalThis.localStorage?.setItem("last_room", roomId);
    void navigate({ to: "/room/$roomId", params: { roomId } });
  };

  const joinRoom = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const roomId = normalizeRoomCode(roomInput);
    if (!isValidRoomCode(roomId)) {
      setError("Use 4–64 letters, numbers or hyphens.");
      return;
    }
    // Only rooms made from the suggested name are new. Metadata is optional (Supabase).
    if (roomId === suggestion) {
      void createRoomMetadata({ roomCode: roomId, title: "MiroTalkSLS meeting" }).then((result) => {
        if (result.error) console.warn("Room metadata could not be saved:", result.error);
      });
    }
    openRoom(roomId);
  };

  return (
    <div className="mt-landing">
      <header className="mt-header">
        <a href="/" aria-label="MiroTalkSLS home">
          <Brand />
        </a>
        <nav aria-label="Primary">
          <a href="#about">About</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
          <a
            href="https://github.com/mini486/MiroTalkSLS"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="MiroTalkSLS on GitHub"
          >
            <i className="fa-brands fa-github" aria-hidden="true" />
          </a>
          <a href="#roomName" className="mt-cta-link">
            Start a meeting
          </a>
        </nav>
      </header>

      <main>
        <section className="mt-hero">
          <div>
            <h1>
              MiroTalkSLS
              <br />
              Free browser based Real-time video calls.
              <br />
              Simple, Secure, Fast.
            </h1>
            <p>
              Start your next video call with a single click. No download, plug-in, or login is
              required. Just get straight to talking, messaging, and sharing your screen.
            </p>
          </div>
          <div className="mt-figure" aria-hidden="true">
            {Array.from({ length: 10 }, (_, index) => (
              <span key={index} />
            ))}
          </div>
        </section>

        <section className="mt-cta">
          <h3>
            Pick a room name.
            <br />
            How about this one?
          </h3>
          <form onSubmit={joinRoom}>
            <div className="mt-cta-row">
              <div className="mt-room-input">
                <input
                  id="roomName"
                  aria-label="Room name"
                  value={roomInput}
                  maxLength={64}
                  autoComplete="off"
                  onChange={(event) => {
                    setRoomInput(event.target.value);
                    setError(null);
                  }}
                />
                <button
                  type="button"
                  aria-label="Generate a new room name"
                  onClick={() => {
                    const next = generateRoomCode();
                    setSuggestion(next);
                    setRoomInput(next);
                    setError(null);
                  }}
                >
                  <Fa icon="arrows-rotate" />
                </button>
              </div>
              <button type="submit" className="mt-primary">
                Join Room
              </button>
            </div>
            {error ? (
              <p className="mt-notice" role="alert">
                {error}
              </p>
            ) : null}
            {recentRoom && isValidRoomCode(recentRoom) ? (
              <p className="mt-recent">
                Your recent room:{" "}
                <button type="button" onClick={() => openRoom(recentRoom)}>
                  {recentRoom}
                </button>
              </p>
            ) : null}
          </form>
        </section>

        <section id="about" className="mt-section">
          <h2>About</h2>
          <p>
            MiroTalkSLS is a serverless-signaling take on the MiroTalk experience: browsers meet
            through public WebTorrent trackers and then talk peer to peer. It is an independent
            project and not an official MiroTalk service.
          </p>
        </section>

        <section id="features" className="mt-section">
          <h2>Features</h2>
          <div className="mt-features">
            {FEATURES.map(([icon, title, text]) => (
              <article key={title}>
                <Fa icon={icon} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="mt-section">
          <h2>FAQ</h2>
          {FAQ.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </section>
      </main>

      <footer className="mt-footer">
        MiroTalkSLS · UI inspired by MiroTalk P2P · Unofficial project
      </footer>
    </div>
  );
}
