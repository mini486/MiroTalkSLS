import { isWebSocketEndpoint } from "./defaults";
import type { EndpointProbeResult } from "./types";

/**
 * Checks only whether a WebSocket transport can open. It does not speak
 * WebTorrent, Nostr, or MQTT and never reports peer discovery as successful.
 */
export function probeWebSocketEndpoint(
  endpoint: string,
  timeoutMs = 5_000,
): Promise<EndpointProbeResult> {
  if (!isWebSocketEndpoint(endpoint)) {
    return Promise.resolve({
      endpoint,
      state: "error",
      detail: "Use a ws:// or wss:// endpoint URL.",
    });
  }

  if (typeof WebSocket === "undefined") {
    return Promise.resolve({
      endpoint,
      state: "unsupported",
      detail: "WebSocket is not available in this browser.",
    });
  }

  return new Promise((resolve) => {
    let socket: WebSocket | null = null;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let settled = false;

    const finish = (result: EndpointProbeResult) => {
      if (settled) return;
      settled = true;
      if (timeout !== undefined) clearTimeout(timeout);
      try {
        socket?.close();
      } catch {
        // The endpoint may already have closed; the probe result is still valid.
      }
      resolve(result);
    };

    try {
      socket = new WebSocket(endpoint);
      timeout = setTimeout(() => {
        finish({
          endpoint,
          state: "timeout",
          detail: "The WebSocket probe timed out. No signaling session was created.",
        });
      }, timeoutMs);

      socket.onopen = () => {
        finish({
          endpoint,
          state: "open",
          detail: "WebSocket opened. Protocol negotiation and peer discovery were not tested.",
        });
      };
      socket.onerror = () => {
        finish({
          endpoint,
          state: "error",
          detail: "The WebSocket could not be opened. No signaling session was created.",
        });
      };
    } catch {
      finish({
        endpoint,
        state: "error",
        detail: "The WebSocket could not be opened. No signaling session was created.",
      });
    }
  });
}