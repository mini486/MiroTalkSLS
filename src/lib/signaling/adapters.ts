import { probeWebSocketEndpoint } from "./probe";
import type {
  EndpointProbeResult,
  SignalingAdapter,
  SignalingKind,
  SignalingMessage,
} from "./types";

abstract class BaseSignalingAdapter implements SignalingAdapter {
  abstract readonly kind: SignalingKind;
  abstract readonly name: string;
  abstract readonly description: string;

  probe(endpoint: string, timeoutMs?: number): Promise<EndpointProbeResult> {
    return probeWebSocketEndpoint(endpoint, timeoutMs);
  }

  async connect(_endpoints: readonly string[]): Promise<void> {
    throw new Error(
      `${this.name} signaling is scaffolded only. Multi-peer discovery is not enabled in this build.`,
    );
  }

  async disconnect(): Promise<void> {
    // There is no live signaling session in the UI scaffold.
  }

  async send(_message: SignalingMessage): Promise<void> {
    throw new Error(
      `${this.name} message delivery is scaffolded only. No SDP, ICE, or chat data was sent.`,
    );
  }
}

export class WebTorrentTrackerAdapter extends BaseSignalingAdapter {
  readonly kind = "webtorrent" as const;
  readonly name = "WebTorrent trackers";
  readonly description =
    "Implemented: public WebSocket tracker announces exchange SDP offers and answers. WebRTC media and DataChannel chat travel directly between peers.";
}

export class NostrRelayAdapter extends BaseSignalingAdapter {
  readonly kind = "nostr" as const;
  readonly name = "Nostr relays";
  readonly description =
    "Planned adapter: Nostr NIP-01 signed event transport is not implemented in this build.";
}

export class MqttWebSocketAdapter extends BaseSignalingAdapter {
  readonly kind = "mqtt" as const;
  readonly name = "MQTT over WebSocket";
  readonly description =
    "Planned adapter: MQTT over WebSocket sessions and topic exchange are not implemented in this build.";
}

export function createSignalingAdapter(kind: SignalingKind): SignalingAdapter {
  switch (kind) {
    case "webtorrent":
      return new WebTorrentTrackerAdapter();
    case "nostr":
      return new NostrRelayAdapter();
    case "mqtt":
      return new MqttWebSocketAdapter();
  }
}