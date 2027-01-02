import { useEffect, useRef, useState } from "react";
import { useLanguage } from "@/lib/language";

/** A sleeping relay can take a minute to wake, so keep trying. */
const ATTEMPT_TIMEOUT_MS = 20_000;
const RETRY_MS = 1500;
const SLOW_NOTICE_MS = 5000;
/** After this long, let people go on anyway instead of locking them out. */
const ESCAPE_MS = 90_000;
const MIN_VISIBLE_MS = 500;

/**
 * MiroTalk's loading card. Stays up until the signaling relay accepts a connection.
 */
export function LoadingScreen({ endpoint, onReady }: { endpoint: string | undefined; onReady: () => void }) {
  const { t } = useLanguage();
  const [waited, setWaited] = useState<"short" | "slow" | "long">("short");
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    const started = Date.now();
    let socket: WebSocket | null = null;
    let attemptTimer: number | undefined;
    let nextTimer: number | undefined;
    let stopped = false;

    const finish = () => {
      nextTimer = window.setTimeout(() => ready.current(), Math.max(0, MIN_VISIBLE_MS - (Date.now() - started)));
    };
    const drop = () => {
      window.clearTimeout(attemptTimer);
      if (!socket) return;
      socket.onopen = socket.onclose = socket.onerror = null;
      socket.close();
      socket = null;
    };
    const retry = () => {
      drop();
      if (!stopped) nextTimer = window.setTimeout(attempt, RETRY_MS);
    };
    const attempt = () => {
      try {
        socket = new WebSocket(endpoint!);
      } catch {
        retry();
        return;
      }
      socket.onopen = () => {
        drop();
        finish();
      };
      socket.onclose = socket.onerror = retry;
      attemptTimer = window.setTimeout(retry, ATTEMPT_TIMEOUT_MS);
    };

    if (endpoint) attempt();
    else finish();
    const slow = window.setTimeout(() => setWaited("slow"), SLOW_NOTICE_MS);
    const long = window.setTimeout(() => setWaited("long"), ESCAPE_MS);
    return () => {
      stopped = true;
      drop();
      window.clearTimeout(nextTimer);
      window.clearTimeout(slow);
      window.clearTimeout(long);
    };
  }, [endpoint]);

  return (
    <div className="mt-loading">
      <div className="mt-loading-card" role="status" aria-live="polite" aria-busy="true">
        <div className="mt-loading-spinner" aria-hidden="true">
          <div />
          <img src="/mirotalk-sls-mark.png" alt="" />
        </div>
        <h1>{t("Loading")}</h1>
        {waited === "short" ? null : (
          <p>{t("Connecting to the signaling server. This can take up to a minute.")}</p>
        )}
        {waited === "long" ? (
          <button type="button" onClick={() => ready.current()}>{t("Continue anyway")}</button>
        ) : null}
      </div>
    </div>
  );
}
