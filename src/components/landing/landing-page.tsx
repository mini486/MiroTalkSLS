import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { Icon, type IconName } from "@/components/meeting/icon";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "@/lib/room-code";
import { createRoomMetadata } from "@/lib/room-metadata";
import { useLanguage } from "@/lib/language";

const FEATURES: ReadonlyArray<readonly [IconName, string, string]> = [
  [
    "user-lock",
    "No account",
    "Pick a room name and join. No download, plug-in or login is required.",
  ],
  ["video", "Video and audio", "Camera and microphone go directly between browsers over WebRTC."],
  ["screen", "Screen sharing", "Share a screen or window with everyone in the room."],
  ["chat", "Chat", "Messages travel over WebRTC data channels and are not stored."],
  ["link", "Share a link", "Every room has its own URL. Copy it and send it to your guests."],
  ["mobile", "Any device", "Works in modern desktop and mobile browsers."],
];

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
  const { language, setLanguage, t } = useLanguage();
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
        <a href="/" aria-label={t("MiroTalkSLS home")}>
          <Brand />
        </a>
        <nav aria-label={t("Primary")}>
          <a href="#about">{t("About")}</a>
          <a href="#features">{t("Features")}</a>
          <a href="#faq">{t("FAQ")}</a>
          <a
            href="https://github.com/mini486/MiroTalkSLS"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("MiroTalkSLS on GitHub")}
          >
            <i className="fa-brands fa-github" aria-hidden="true" />
          </a>
          <a href="#roomName" className="mt-cta-link">
            <Icon name="video" /> {t("Start a meeting")}
          </a>
          <div className="mt-language-switch" role="group" aria-label={t("Language")}>
            <Icon name="globe" />
            <button type="button" className={language === "en" ? "is-active" : ""} aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
            <button type="button" className={language === "ja" ? "is-active" : ""} aria-pressed={language === "ja"} onClick={() => setLanguage("ja")}>日本語</button>
          </div>
        </nav>
      </header>

      <main>
        <section className="mt-hero">
          <div>
            <h1>
              MiroTalk<span className="mt-sls">SLS</span>
              <br />
              {t("Free browser based Real-time video calls.")}
              <br />
              {t("Simple, Secure, Fast.")}
            </h1>
            <p>
              {t("Start your next video call with a single click. No download, plug-in, or login is required. Just get straight to talking, messaging, and sharing your screen.")}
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
            {t("Pick a room name.")}
            <br />
            {t("How about this one?")}
          </h3>
          <form onSubmit={joinRoom}>
            <div className="mt-cta-row">
              <div className="mt-room-input">
                <input
                  id="roomName"
                  aria-label={t("Room name")}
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
                  aria-label={t("Generate a new room name")}
                  onClick={() => {
                    const next = generateRoomCode();
                    setSuggestion(next);
                    setRoomInput(next);
                    setError(null);
                  }}
                >
                  <Icon name="refresh" />
                </button>
              </div>
              <button type="submit" className="mt-primary">
                <Icon name="login" /> {t("Join Room")}
              </button>
            </div>
            {error ? (
              <p className="mt-notice" role="alert">
                {t(error)}
              </p>
            ) : null}
            {recentRoom && isValidRoomCode(recentRoom) ? (
              <p className="mt-recent">
                {t("Your recent room:")}{" "}
                <button type="button" onClick={() => openRoom(recentRoom)}>
                  {recentRoom}
                </button>
              </p>
            ) : null}
          </form>
        </section>

        <section id="about" className="mt-section">
          <h2>{t("About")}</h2>
          <p>
            {t("MiroTalkSLS is a serverless-signaling take on the MiroTalk experience: browsers meet through public WebTorrent trackers and then talk peer to peer. It is an independent project and not an official MiroTalk service.")}
          </p>
        </section>

        <section id="features" className="mt-section">
          <h2>{t("Features")}</h2>
          <div className="mt-features">
            {FEATURES.map(([icon, title, text]) => (
              <article key={title}>
                <Icon name={icon} />
                <h3>{t(title)}</h3>
                <p>{t(text)}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="faq" className="mt-section">
          <h2>{t("FAQ")}</h2>
          {FAQ.map(([question, answer]) => (
            <details key={question}>
              <summary>{t(question)}</summary>
              <p>{t(answer)}</p>
            </details>
          ))}
        </section>
      </main>

      <footer className="mt-footer">
        {t("MiroTalkSLS · UI inspired by MiroTalk P2P · Unofficial project")}
      </footer>
    </div>
  );
}
