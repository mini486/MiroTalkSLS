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
    "Tracker endpoints reserved for future rendezvous announcements. No tracker announce or peer discovery is implemented.";
}

export class NostrRelayAdapter extends BaseSignalingAdapter {
  readonly kind = "nostr" as const;
  readonly name = "Nostr relays";
  readonly description =
    "Relay endpoints reserved for future signed signaling events. No keys are generated or stored by this build.";
}

export class MqttWebSocketAdapter extends BaseSignalingAdapter {
  readonly kind = "mqtt" as const;
  readonly name = "MQTT over WebSocket";
  readonly description =
    "Broker endpoints reserved for future MQTT topics. No MQTT session, subscription, or publish is implemented.";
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