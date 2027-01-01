import type { SignalingKind, SignalingSettings } from "./types";

export const defaultSignalingSettings: SignalingSettings = {
  adapter: "webtorrent",
  endpoints: {
    webtorrent: [
      "wss://mirotalksls-gemini-api.onrender.com/signal",
      "wss://tracker.openwebtorrent.com",
      "wss://tracker.btorrent.xyz",
      "wss://tracker.webtorrent.dev",
    ],
    nostr: ["wss://relay.damus.io", "wss://nos.lol"],
    mqtt: ["wss://broker.emqx.io:8084/mqtt"],
  },
};

export const signalingAdapterNames: Record<SignalingKind, string> = {
  webtorrent: "WebTorrent trackers",
  nostr: "Nostr relays",
  mqtt: "MQTT over WebSocket",
};

export function isSignalingKind(value: string): value is SignalingKind {
  return value === "webtorrent" || value === "nostr" || value === "mqtt";
}

export function parseEndpointList(value: string): string[] {
  return value
    .split(/\\r?\\n/)
    .map((endpoint) => endpoint.trim())
    .filter((endpoint) => endpoint.length > 0);
}

export function isWebSocketEndpoint(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "ws:" || url.protocol === "wss:";
  } catch {
    return false;
  }
}
