import { useEffect, useRef, useState, type RefObject } from "react";
import type { WebTorrentMesh } from "@/lib/signaling/webtorrent-mesh";
import { useLanguage } from "@/lib/language";
import { Icon } from "./icon";

export const REJOIN_KEY = "mt_rejoin";

export interface Rejoin {
  media: boolean;
  audio: boolean;
  video: boolean;
}

export function readRejoin(room: string): Rejoin | null {
  try {
    const saved = JSON.parse(globalThis.sessionStorage?.getItem(REJOIN_KEY) ?? "null");
    return saved?.room === room ? saved : null;
  } catch {
    return null;
  }
}

/** How long every signaling connection must stay closed before we call it a disconnect. */
const LOST_AFTER_MS = 3000;
/** And how long it must stay up again before we trust it enough to reload. */
const STABLE_AFTER_MS = 2000;
const BACK_ONLINE_MS = 1500;

async function siteReachable(): Promise<boolean> {
  try {
    const response = await fetch(`/favicon.png?t=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * MiroTalk's disconnect banner. When the connection comes back, the page is reloaded.
 */
export function ConnectionBanner({
  meshRef,
  onBeforeReload,
  peerDisconnected = false,
}: {
  meshRef: RefObject<WebTorrentMesh | null>;
  onBeforeReload: () => void;
  peerDisconnected?: boolean;
}) {
  const { t } = useLanguage();
  const [state, setState] = useState<"ok" | "lost" | "back">("ok");
  const beforeReload = useRef(onBeforeReload);
  beforeReload.current = onBeforeReload;

  useEffect(() => {
    // Only a connection that once worked can be lost; this also rules out reload loops.
    let connected = false;
    let downSince: number | null = null;
    let upSince: number | null = null;
    let lost = false;
    let done = false;
    let checking = false;
    let reloadTimer: number | undefined;

    const check = async () => {
      const mesh = meshRef.current;
      if (!mesh || done || checking) return;
      const open = mesh.hasOpenSignaling();
      connected ||= open;
      if (!connected) return;

      if (!navigator.onLine || !open) {
        upSince = null;
        downSince ??= Date.now();
        if (!navigator.onLine || Date.now() - downSince >= LOST_AFTER_MS) {
          lost = true;
          setState("lost");
        }
        return;
      }
      downSince = null;
      if (!lost) return;
      upSince ??= Date.now();
      if (Date.now() - upSince < STABLE_AFTER_MS) return;

      checking = true;
      const reachable = await siteReachable();
      checking = false;
      // Reloading without a network would leave the browser's error page.
      if (!reachable || done) return;
      done = true;
      setState("back");
      reloadTimer = window.setTimeout(() => {
        beforeReload.current();
        window.location.reload();
      }, BACK_ONLINE_MS);
    };

    const run = () => void check();
    const interval = window.setInterval(run, 1000);
    window.addEventListener("offline", run);
    window.addEventListener("online", run);
    return () => {
      done = true;
      window.clearInterval(interval);
      window.clearTimeout(reloadTimer);
      window.removeEventListener("offline", run);
      window.removeEventListener("online", run);
    };
  }, [meshRef]);

  const back = state === "back";
  const peerLost = state === "ok" && peerDisconnected;
  const visible = state !== "ok" || peerDisconnected;
  return (
    <div
      className={`mt-disconnect${visible ? " is-visible" : ""}${back ? " is-back" : ""}`}
      role="status"
      aria-live="assertive"
      aria-atomic="true"
    >
      {state === "ok" ? null : (
        <div className="mt-disconnect-inner">
          <span className="mt-disconnect-icon">
            <Icon name={back ? "circle-check" : "unplug"} />
          </span>
          <div className="mt-disconnect-text">
            <strong>{t(back ? "Back online" : "Connection lost")}</strong>
            <span>
              {back
                ? t("Connection restored successfully")
                : peerLost
                  ? t("Reconnecting to participant…")
                  : `${t("Reconnecting to signaling server…")}\n${t("The page will reload once the connection is back.")}`}
            </span>
          </div>
          {back ? null : <span className="mt-disconnect-spinner"><Icon name="loader" /></span>}
        </div>
      )}
    </div>
  );
}
