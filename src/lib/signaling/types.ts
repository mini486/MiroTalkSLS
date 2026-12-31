export type SignalingKind = "webtorrent" | "nostr" | "mqtt";

export type SignalingMessageType = "announce" | "offer" | "answer" | "ice" | "leave";

export interface SignalingMessage {
  roomCode: string;
  type: SignalingMessageType;
  payload: unknown;
}

export interface SignalingSettings {
  adapter: SignalingKind;
  endpoints: Record<SignalingKind, string[]>;
}

export type EndpointProbeState = "open" | "error" | "timeout" | "unsupported";

export interface EndpointProbeResult {
  endpoint: string;
  state: EndpointProbeState;
  detail: string;
}

/**
 * Transport adapters are deliberately small. A future implementation may
 * exchange signaling messages here, but this build does not claim discovery.
 */
export interface SignalingAdapter {
  readonly kind: SignalingKind;
  readonly name: string;
  readonly description: string;
  probe(endpoint: string, timeoutMs?: number): Promise<EndpointProbeResult>;
  connect(endpoints: readonly string[]): Promise<void>;
  disconnect(): Promise<void>;
  send(message: SignalingMessage): Promise<void>;
}