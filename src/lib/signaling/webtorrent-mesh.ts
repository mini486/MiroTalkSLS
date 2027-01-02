import type { WebRtcConfig } from "../webrtc/config";

export interface RoomState {
  presenters: string[];
  granted: string[];
  joinLock: boolean;
  lobby: boolean;
  password: boolean;
  rules: string[];
}

export interface RoomMessage {
  type: "welcome" | "state" | "waiting" | "password" | "locked" | "banned" | "rejected" | "ejected" | "command" | "lobbyList" | "removed";
  state?: RoomState;
  wrong?: boolean;
  by?: string;
  reason?: string;
  ban?: boolean;
  command?: "mute" | "hide" | "stopScreen";
  peers?: Array<{ id: string; name: string }>;
  peerId?: string;
}

export interface MeshPeer {
  id: string;
  name: string;
  avatar?: string | null;
  stream: MediaStream | null;
  state: RTCPeerConnectionState;
  quality?: "good" | "fair" | "poor" | "unknown";
  rttMs?: number;
  audioEnabled?: boolean;
  videoEnabled?: boolean;
  screenSharing?: boolean;
  handRaised?: boolean;
  isTyping?: boolean;
}

export interface MeshChatMessage {
  id: string;
  peerId: string;
  author: string;
  body: string;
  sentAt: string;
  gifUrl?: string;
  replyTo?: { author: string; body: string };
  directPeerId?: string;
}

export interface MeshPoll {
  id: string;
  peerId: string;
  author: string;
  question: string;
  options: string[];
  sentAt: string;
}

export interface MeshPollVote {
  pollId: string;
  peerId: string;
  author: string;
  optionIndex: number;
}

export interface MeshMessageDelete {
  messageId: string;
  peerId: string;
  directPeerId?: string;
}

export interface MeshMessageEdit {
  messageId: string;
  body: string;
  peerId: string;
  directPeerId?: string;
}

export interface MeshPinEvent {
  messageId: string;
  pinned: boolean;
  peerId: string;
}

export interface MeshMessageReceipt {
  messageId: string;
  peerId: string;
  status: "delivered" | "read";
}

export interface MeshWhiteboardPoint { x: number; y: number; }

export interface MeshWhiteboardCursor {
  peerId: string;
  x: number;
  y: number;
  active: boolean;
}

export interface MeshWhiteboardStroke {
  id: string;
  peerId: string;
  color: string;
  points: MeshWhiteboardPoint[];
  text?: string;
  shape?: "freehand" | "line" | "rectangle" | "ellipse";
  width?: number;
  fill?: boolean;
}

export interface MeshSharedNotes {
  content: string;
  updatedAt: number;
}

export interface MeshReaction {
  messageId: string;
  peerId: string;
  author: string;
  emoji: string | null;
}

export interface MeshFileMessage {
  id: string;
  peerId: string;
  author: string;
  name: string;
  type: string;
  size: number;
  data: Uint8Array;
  sentAt: string;
  directPeerId?: string;
}

export interface WebTorrentMeshCallbacks {
  onStatus: (status: string) => void;
  /** Messages about the presenter role and room security, from the signaling server. */
  onRoom?: (message: RoomMessage) => void;
  onPeer: (peer: MeshPeer) => void;
  onPeerLeft: (peerId: string) => void;
  onMessage: (message: MeshChatMessage) => void;
  onMessageReceipt: (receipt: MeshMessageReceipt) => void;
  onPin: (event: MeshPinEvent) => void;
  onMessageEdit: (edit: MeshMessageEdit) => void;
  onMessageDelete: (deletion: MeshMessageDelete) => void;
  onReaction: (reaction: MeshReaction) => void;
  onPoll: (poll: MeshPoll) => void;
  onPollVote: (vote: MeshPollVote) => void;
  onSharedNotes: (notes: MeshSharedNotes) => void;
  onWhiteboardStroke: (stroke: MeshWhiteboardStroke) => void;
  onWhiteboardClear: () => void;
  onWhiteboardUndo: (strokeId: string) => void;
  onWhiteboardErase: (strokeId: string) => void;
  onWhiteboardCursor: (cursor: MeshWhiteboardCursor) => void;
  onFile: (file: MeshFileMessage) => void;
}

interface PeerEntry {
  id: string;
  pc: RTCPeerConnection;
  channel: RTCDataChannel | null;
  name: string;
  avatar: string | null;
  stream: MediaStream;
  audioEnabled: boolean;
  videoEnabled: boolean;
  screenSharing: boolean;
  handRaised: boolean;
  isTyping: boolean;
  typingTimer: ReturnType<typeof setTimeout> | null;
  appliedVideoBitrate?: number;
  lastQuality?: MeshPeer["quality"];
  announcedOfferId?: string;
  answeredRemoteOffer?: boolean;
  chatWindowStartedAt: number;
  chatMessagesInWindow: number;
  seenMessageIds: Set<string>;
  incomingFiles: Map<string, { name: string; type: string; size: number; totalChunks: number; chunks: Map<number, Uint8Array>; received: number; startedAt: number; direct: boolean }>;
  qualityTimer: ReturnType<typeof setInterval>;
  lastRelayBytes: number;
}

const TRACKER_ANNOUNCE_INTERVAL = 30_000;
const MAX_TRACKER_OFFERS = 5;
const MAX_PEERS = 5;
/** Offers stay answerable for a minute, so every tracker needs its own share of them. */
const MAX_PENDING_OFFERS = 24;
const CONNECT_TIMEOUT = 25_000;
const DISCONNECTED_TIMEOUT = 10_000;
const MAX_CHAT_MESSAGES_PER_WINDOW = 12;
const CHAT_RATE_WINDOW_MS = 10_000;
const MAX_SEEN_CHAT_IDS = 200;
const MAX_DATA_CHANNEL_BUFFERED_AMOUNT = 256 * 1024;
const MAX_SHARED_FILE_SIZE = 2 * 1024 * 1024;
const FILE_CHUNK_BYTES = 48 * 1024;
const MAX_INCOMING_FILES_PER_PEER = 2;
const ICE_GATHERING_TIMEOUT = 12_000;
const STABILITY_ICE_GATHERING_TIMEOUT = 18_000;
/** Some networks never report "complete", so send what we have after a short wait. */
const ICE_CANDIDATE_WAIT = 2_500;
const ICE_PUBLIC_CANDIDATE_WAIT = 300;

export function canAcceptPeer(peerCount: number, pendingOfferCount: number): boolean {
  return peerCount + pendingOfferCount < MAX_PEERS;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toBinary(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
}

function fromBinary(value: unknown): Uint8Array | null {
  if (typeof value !== "string" || value.length === 0) return null;
  return Uint8Array.from(value, (character) => character.charCodeAt(0) & 255);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function roomInfoHash(roomCode: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(roomCode));
  return toBinary(new Uint8Array(digest));
}

function waitForIceGathering(pc: RTCPeerConnection, timeoutMs = ICE_GATHERING_TIMEOUT): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    let finished = false;
    let early: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      clearTimeout(soft);
      clearTimeout(early);
      pc.removeEventListener("icegatheringstatechange", onChange);
      pc.removeEventListener("icecandidate", onCandidate);
      resolve();
    };
    const onChange = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    const onCandidate = (event: RTCPeerConnectionIceEvent) => {
      const type = event.candidate?.type;
      if (type === "srflx" || type === "relay") early ??= setTimeout(finish, ICE_PUBLIC_CANDIDATE_WAIT);
    };
    // Only settle early once the description holds at least one candidate.
    const soft = setTimeout(() => {
      if (pc.localDescription?.sdp.includes("a=candidate:")) finish();
    }, ICE_CANDIDATE_WAIT);
    const timeout = setTimeout(finish, timeoutMs);
    pc.addEventListener("icegatheringstatechange", onChange);
    pc.addEventListener("icecandidate", onCandidate);
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    if (binary.length > FILE_CHUNK_BYTES) return null;
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

function parseWhiteboardStroke(value: unknown): MeshWhiteboardStroke | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const id = record["id"];
  const peerId = record["peerId"];
  const color = record["color"];
  const points = record["points"];
  const text = record["text"];
  const hasText = typeof text === "string";
  const shape = record["shape"];
  const width = record["width"];
  const fill = record["fill"];
  const validShape = shape === undefined || shape === "freehand" || shape === "line" || shape === "rectangle" || shape === "ellipse";
  if (typeof id !== "string" || id.length === 0 || id.length > 128 || typeof peerId !== "string" || peerId.length > 64 || typeof color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(color) || !Array.isArray(points) || points.length < (hasText ? 1 : 2) || points.length > 120 || (text !== undefined && (!hasText || text.trim().length === 0 || text.length > 200)) || !validShape || (width !== undefined && (typeof width !== "number" || !Number.isFinite(width) || width < 1 || width > 16)) || (fill !== undefined && typeof fill !== "boolean")) return null;
  const normalized: MeshWhiteboardPoint[] = [];
  for (const item of points) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
    const point = item as Record<string, unknown>;
    const x = point["x"];
    const y = point["y"];
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1000 || typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > 600) return null;
    normalized.push({ x, y });
  }
  return { id, peerId, color, points: normalized, ...(hasText ? { text: text.trim() } : {}), ...(shape !== undefined ? { shape: shape as NonNullable<MeshWhiteboardStroke["shape"]> } : {}), ...(typeof width === "number" ? { width } : {}), ...(typeof fill === "boolean" ? { fill } : {}) };
}

function safeJson(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "string" || value.length > 128_000) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * Browser-only WebTorrent tracker rendezvous.
 *
 * Trackers exchange WebRTC SDP offers and answers only. Once a peer connection
 * is established, media and chat travel over the peer-to-peer connection.
 * SDP is sent after ICE gathering completes, so this implementation does not
 * require tracker support for trickle-ICE messages.
 */
export class WebTorrentMesh {
  private readonly roomCode: string;
  private readonly displayName: string;
  private profileAvatar: string | null;
  private localStream: MediaStream | null;
  /** Stable stream id announced to peers; the tracks inside the slots change. */
  private outgoingStream: MediaStream | null = null;
  private localAudioEnabled = false;
  private localVideoEnabled = false;
  private localScreenSharing = false;
  private localHandRaised = false;
  private sharedNotesContent = "";
  private sharedNotesUpdatedAt = 0;
  private whiteboardStrokes: MeshWhiteboardStroke[] = [];
  private readonly rtcConfig: WebRtcConfig;
  private readonly callbacks: WebTorrentMeshCallbacks;
  private lowBandwidthEnabled = false;
  private stabilityModeEnabled = false;
  private readonly peerId = randomBytes(20);
  private infoHash = "";
  private readonly sockets = new Map<string, WebSocket>();
  private readonly announcedEndpoints = new Set<string>();
  private readonly peers = new Map<string, PeerEntry>();
  private readonly pendingOffers = new Map<string, PeerEntry>();
  private readonly pendingOfferTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private announceTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private readonly uuid: string;
  private password = "";
  /** False until the signaling server lets us into the room. */
  private admitted = false;
  private gateTimer: ReturnType<typeof setTimeout> | null = null;
  private primaryEndpoint = "";

  constructor(options: {
    roomCode: string;
    displayName: string;
    profileAvatar?: string | null;
    localStream: MediaStream | null;
    rtcConfig: WebRtcConfig;
    lowBandwidthEnabled?: boolean;
    stabilityModeEnabled?: boolean;
    callbacks: WebTorrentMeshCallbacks;
    uuid?: string;
  }) {
    this.uuid = options.uuid ?? toHex(randomBytes(16));
    this.roomCode = options.roomCode;
    this.displayName = options.displayName.trim().slice(0, 48) || "Guest";
    this.profileAvatar = options.profileAvatar ?? null;
    this.localStream = options.localStream;
    this.localAudioEnabled = options.localStream?.getAudioTracks().some((track) => track.enabled) ?? false;
    this.localVideoEnabled = options.localStream?.getVideoTracks().some((track) => track.enabled) ?? false;
    this.rtcConfig = options.rtcConfig;
    this.lowBandwidthEnabled = options.lowBandwidthEnabled ?? false;
    this.stabilityModeEnabled = options.stabilityModeEnabled ?? false;
    this.callbacks = options.callbacks;
  }

  async connect(endpoints: readonly string[]): Promise<void> {
    if (this.stopped) throw new Error("This meeting session has already stopped.");
    if (endpoints.length === 0) throw new Error("Add at least one WebTorrent tracker URL.");
    // Always make TURN candidates available. ICE prefers a viable direct path and
    // selects the TURN relay automatically when direct connectivity is not possible.
    // Merely fetching credentials does not route media through TURN.
    try {
      const response = await fetch("https://mirotalksls-gemini-api.onrender.com/api/turn-credentials", {
        method: "GET",
        cache: "no-store",
      });
      if (!response.ok) throw new Error(`TURN credentials unavailable (${response.status}).`);
      const data: unknown = await response.json();
      if (typeof data !== "object" || data === null || !Array.isArray((data as { iceServers?: unknown }).iceServers)) {
        throw new Error("The TURN server returned invalid ICE settings.");
      }
      const turnServers = (data as { iceServers: RTCIceServer[] }).iceServers;
      if (turnServers.length === 0 || !turnServers.some((server) => {
        const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
        return urls.some((url) => url.startsWith("turn:") || url.startsWith("turns:"));
      })) throw new Error("No TURN relay was returned.");
      this.rtcConfig.iceServers = [...this.rtcConfig.iceServers, ...turnServers];
      this.callbacks.onStatus("ExpressTURN fallback is ready; ICE will use it when direct P2P is unavailable.");
    } catch (error) {
      this.callbacks.onStatus(error instanceof Error ? `ExpressTURN unavailable; trying direct P2P: ${error.message}` : "ExpressTURN unavailable; trying direct P2P.");
    }
    this.infoHash = await roomInfoHash(this.roomCode);
    const uniqueEndpoints = [...new Set(endpoints)];
    this.callbacks.onStatus("Connecting to public WebTorrent trackers…");
    this.primaryEndpoint = uniqueEndpoints[0] ?? "";
    for (const endpoint of uniqueEndpoints) this.openTracker(endpoint);
    this.announceTimer = setInterval(() => {
      void this.announceToConnectedTrackers();
    }, TRACKER_ANNOUNCE_INTERVAL);
  }

  sendWhiteboardStroke(color: string, points: MeshWhiteboardPoint[], shape: "freehand" | "line" | "rectangle" | "ellipse" = "freehand", width = 5, fill = false): MeshWhiteboardStroke | null {
    if (!/^#[0-9a-fA-F]{6}$/.test(color) || points.length < 2) return null;
    const normalizedPoints = points.slice(0, 120).map((point) => ({
      x: Math.max(0, Math.min(1000, Math.round(point.x))),
      y: Math.max(0, Math.min(600, Math.round(point.y))),
    }));
    const stroke: MeshWhiteboardStroke = { id: crypto.randomUUID(), peerId: toHex(this.peerId), color, points: normalizedPoints, shape, width: Math.max(1, Math.min(16, Math.round(width))), fill };
    this.whiteboardStrokes = [...this.whiteboardStrokes, stroke].slice(-30);
    const encoded = JSON.stringify({ type: "whiteboard-stroke", stroke });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
    return stroke;
  }

  sendWhiteboardCursor(x: number, y: number, active: boolean): void {
    const normalizedX = Math.max(0, Math.min(1000, Math.round(x)));
    const normalizedY = Math.max(0, Math.min(600, Math.round(y)));
    const encoded = JSON.stringify({ type: "whiteboard-cursor", x: normalizedX, y: normalizedY, active });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= 64 * 1024) peer.channel.send(encoded);
    }
  }

  sendWhiteboardText(text: string, color: string, point: MeshWhiteboardPoint): MeshWhiteboardStroke | null {
    const normalizedText = text.trim().slice(0, 200);
    if (!normalizedText || !/^#[0-9a-fA-F]{6}$/.test(color)) return null;
    const stroke: MeshWhiteboardStroke = {
      id: crypto.randomUUID(),
      peerId: toHex(this.peerId),
      color,
      points: [{ x: Math.max(0, Math.min(1000, Math.round(point.x))), y: Math.max(0, Math.min(600, Math.round(point.y))) }],
      text: normalizedText,
    };
    this.whiteboardStrokes = [...this.whiteboardStrokes, stroke].slice(-30);
    const encoded = JSON.stringify({ type: "whiteboard-stroke", stroke });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
    return stroke;
  }

  eraseWhiteboardAt(x: number, y: number, radius = 28): string[] {
    const px = Math.max(0, Math.min(1000, x));
    const py = Math.max(0, Math.min(600, y));
    const removed = this.whiteboardStrokes.filter((stroke) => stroke.points.some((point) => Math.hypot(point.x - px, point.y - py) <= radius));
    if (removed.length === 0) return [];
    const ids = removed.map((stroke) => stroke.id);
    const removedSet = new Set(ids);
    this.whiteboardStrokes = this.whiteboardStrokes.filter((stroke) => !removedSet.has(stroke.id));
    for (const strokeId of ids) {
      const encoded = JSON.stringify({ type: "whiteboard-erase", strokeId });
      for (const peer of this.peers.values()) {
        if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
      }
    }
    return ids;
  }

  undoWhiteboardStroke(): string | null {
    const ownPeerId = toHex(this.peerId);
    let index = -1;
    for (let current = this.whiteboardStrokes.length - 1; current >= 0; current -= 1) {
      if (this.whiteboardStrokes[current]?.peerId === ownPeerId) {
        index = current;
        break;
      }
    }
    if (index < 0) return null;
    const [removed] = this.whiteboardStrokes.splice(index, 1);
    if (!removed) return null;
    const encoded = JSON.stringify({ type: "whiteboard-undo", strokeId: removed.id });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
    return removed.id;
  }

  clearWhiteboard(): void {
    this.whiteboardStrokes = [];
    const encoded = JSON.stringify({ type: "whiteboard-clear" });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  setSharedNotes(content: string, updatedAt: number): void {
    const normalized = content.slice(0, 10_000);
    if (!Number.isFinite(updatedAt) || updatedAt < this.sharedNotesUpdatedAt) return;
    this.sharedNotesContent = normalized;
    this.sharedNotesUpdatedAt = updatedAt;
    const message = JSON.stringify({ type: "shared-notes", content: normalized, updatedAt });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(message);
    }
  }

  setHandRaised(raised: boolean): void {
    this.localHandRaised = raised;
    const message = JSON.stringify({ type: "hand-status", handRaised: raised });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(message);
    }
  }

  setMediaStatus(audioEnabled: boolean, videoEnabled: boolean, screenSharing: boolean): void {
    this.localAudioEnabled = audioEnabled;
    this.localVideoEnabled = videoEnabled;
    this.localScreenSharing = screenSharing;
    const message = JSON.stringify({ type: "media-status", audioEnabled, videoEnabled, screenSharing });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(message);
    }
  }

  setProfileAvatar(avatar: string | null): void {
    this.profileAvatar = avatar;
    const message = JSON.stringify({ type: "profile", avatar });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(message);
    }
  }

  /** Prefer a lower video bitrate when the user prioritizes connection stability. */
  setLowBandwidth(enabled: boolean): void {
    this.lowBandwidthEnabled = enabled;
    for (const peer of this.peers.values()) this.adaptVideoBitrate(peer, peer.lastQuality ?? "unknown");
  }

  /** Swap outgoing tracks (first camera/mic, screen share, device change) without renegotiating. */
  setLocalStream(stream: MediaStream | null): void {
    this.localStream = stream;
    for (const peer of [...this.peers.values(), ...this.pendingOffers.values()]) this.attachLocalTracks(peer.pc);
  }

  /**
   * Every connection carries one audio and one video slot, even before any device is on,
   * so turning the camera or mic on later never needs a new connection.
   */
  private attachLocalTracks(pc: RTCPeerConnection): void {
    for (const transceiver of pc.getTransceivers()) {
      const kind = transceiver.receiver.track.kind;
      const next = this.localStream?.getTracks().find((track) => track.kind === kind) ?? null;
      if (transceiver.sender.track !== next) void transceiver.sender.replaceTrack(next).catch(() => undefined);
    }
  }

  sendGif(url: string, title: string, messageId: string = crypto.randomUUID(), targetPeerId?: string): void {
    if (!url.startsWith("https://static.klipy.com/") || url.length > 2048) return;
    const message = { type: "chat", id: messageId, peerId: toHex(this.peerId), author: this.displayName, body: title.trim().slice(0, 100), gifUrl: url, ...(targetPeerId ? { direct: true } : {}), sentAt: new Date().toISOString() };
    const encoded = JSON.stringify(message);
    if (targetPeerId) {
      const peer = this.peers.get(targetPeerId);
      if (peer?.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
      return;
    }
    for (const peer of this.peers.values()) if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
  }

  async sendFile(file: File, onProgress?: (percent: number) => void, targetPeerId?: string): Promise<void> {
    if (file.size <= 0 || file.size > MAX_SHARED_FILE_SIZE) throw new Error("Files must be 2 MB or smaller.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const id = crypto.randomUUID();
    const totalChunks = Math.ceil(bytes.length / FILE_CHUNK_BYTES);
    const candidates = targetPeerId ? [this.peers.get(targetPeerId)] : [...this.peers.values()];
    const targets = candidates.filter((peer): peer is PeerEntry => Boolean(peer?.channel && peer.channel.readyState === "open"));
    onProgress?.(0);
    if (targets.length === 0) { onProgress?.(100); return; }
    for (const [peerIndex, peer] of targets.entries()) {
      const channel = peer.channel;
      if (!channel || channel.readyState !== "open") continue;
      const send = async (payload: Record<string, unknown>) => {
        while (channel.readyState === "open" && channel.bufferedAmount > MAX_DATA_CHANNEL_BUFFERED_AMOUNT) await new Promise((resolve) => setTimeout(resolve, 20));
        if (channel.readyState === "open") channel.send(JSON.stringify(payload));
      };
      await send({ type: "file-start", id, name: file.name.slice(0, 120), mime: file.type.slice(0, 120) || "application/octet-stream", size: file.size, totalChunks, direct: Boolean(targetPeerId) });
      for (let index = 0; index < totalChunks && channel.readyState === "open"; index += 1) {
        const chunk = bytes.subarray(index * FILE_CHUNK_BYTES, Math.min((index + 1) * FILE_CHUNK_BYTES, bytes.length));
        await send({ type: "file-chunk", id, index, data: bytesToBase64(chunk) });
        onProgress?.(Math.round(((peerIndex + (index + 1) / totalChunks) / targets.length) * 100));
      }
      await send({ type: "file-end", id });
    }
  }

  sendPoll(question: string, options: string[]): string {
    const normalizedQuestion = question.trim().slice(0, 200);
    const normalizedOptions = options.map((option) => option.trim().slice(0, 80)).filter(Boolean).slice(0, 4);
    if (!normalizedQuestion || normalizedOptions.length < 2) throw new Error("A poll needs a question and at least two options.");
    const id = crypto.randomUUID();
    const encoded = JSON.stringify({ type: "poll", id, author: this.displayName, question: normalizedQuestion, options: normalizedOptions, sentAt: new Date().toISOString() });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
    return id;
  }

  sendPollVote(pollId: string, optionIndex: number): void {
    if (!pollId || pollId.length > 128 || !Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) return;
    const encoded = JSON.stringify({ type: "poll-vote", pollId, optionIndex, author: this.displayName });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  sendReaction(messageId: string, emoji: string | null, targetPeerId?: string): void {
    if (!messageId || messageId.length > 128 || (emoji !== null && !["👍", "❤️", "😂", "😮", "🎉", "👏"].includes(emoji))) return;
    const encoded = JSON.stringify({ type: "reaction", messageId, emoji, peerId: toHex(this.peerId), author: this.displayName });
    if (targetPeerId) {
      const peer = this.peers.get(targetPeerId);
      if (peer?.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
      return;
    }
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  sendMessageDelete(messageId: string, targetPeerId?: string): void {
    if (!messageId || messageId.length > 128) return;
    const encoded = JSON.stringify({ type: "message-delete", messageId, ...(targetPeerId ? { direct: true } : {}) });
    if (targetPeerId) {
      const peer = this.peers.get(targetPeerId);
      if (peer?.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
      return;
    }
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  sendMessageEdit(messageId: string, body: string, targetPeerId?: string): void {
    const normalizedBody = body.trim().slice(0, 1000);
    if (!messageId || messageId.length > 128 || !normalizedBody) return;
    const encoded = JSON.stringify({ type: "message-edit", messageId, body: normalizedBody, ...(targetPeerId ? { direct: true } : {}) });
    if (targetPeerId) {
      const peer = this.peers.get(targetPeerId);
      if (peer?.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
      return;
    }
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  sendPin(messageId: string, pinned: boolean): void {
    if (!messageId || messageId.length > 128) return;
    const encoded = JSON.stringify({ type: "pin", messageId, pinned });
    for (const peer of this.peers.values()) {
      if (peer.channel?.readyState === "open" && peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) peer.channel.send(encoded);
    }
  }

  sendMessageReceipt(peerId: string, messageId: string, status: "delivered" | "read"): void {
    if (!messageId || messageId.length > 128) return;
    const peer = this.peers.get(peerId);
    if (!peer?.channel || peer.channel.readyState !== "open" || peer.channel.bufferedAmount > MAX_DATA_CHANNEL_BUFFERED_AMOUNT) return;
    peer.channel.send(JSON.stringify({ type: "message-receipt", messageId, status }));
  }

  sendTypingStatus(peerId: string, isTyping: boolean): void {
    const peer = this.peers.get(peerId);
    if (!peer?.channel || peer.channel.readyState !== "open" || peer.channel.bufferedAmount > MAX_DATA_CHANNEL_BUFFERED_AMOUNT) return;
    peer.channel.send(JSON.stringify({ type: "typing-status", isTyping }));
  }

  sendDirectMessage(peerId: string, body: string, messageId: string = crypto.randomUUID(), replyTo?: { author: string; body: string }): void {
    const normalizedBody = body.trim().slice(0, 1000);
    const peer = this.peers.get(peerId);
    if (!normalizedBody || !peer?.channel || peer.channel.readyState !== "open" || peer.channel.bufferedAmount > MAX_DATA_CHANNEL_BUFFERED_AMOUNT) return;
    peer.channel.send(JSON.stringify({
      type: "chat",
      id: messageId,
      peerId: toHex(this.peerId),
      author: this.displayName,
      body: normalizedBody,
      direct: true,
      ...(replyTo ? { replyTo: { author: replyTo.author.slice(0, 48), body: replyTo.body.slice(0, 300) } } : {}),
      sentAt: new Date().toISOString(),
    }));
  }

  sendChat(body: string, messageId: string = crypto.randomUUID(), replyTo?: { author: string; body: string }): void {
    const normalizedBody = body.trim().slice(0, 1000);
    if (!normalizedBody) return;
    const message = {
      type: "chat",
      id: messageId,
      peerId: toHex(this.peerId),
      author: this.displayName,
      body: normalizedBody,
      ...(replyTo ? { replyTo: { author: replyTo.author.slice(0, 48), body: replyTo.body.slice(0, 300) } } : {}),
      sentAt: new Date().toISOString(),
    };
    const encoded = JSON.stringify(message);
    for (const peer of this.peers.values()) {
      if (
        peer.channel?.readyState === "open" &&
        peer.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT
      ) {
        peer.channel.send(encoded);
      }
    }
  }

  /** Our own id, as the server and the other peers know it. */
  get id(): string {
    return toHex(this.peerId);
  }

  /** True while at least one signaling connection is open. */
  hasOpenSignaling(): boolean {
    return [...this.sockets.values()].some((socket) => socket.readyState === WebSocket.OPEN);
  }

  disconnect(): void {
    if (this.stopped) return;
    this.stopped = true;
    this.closeGate();
    if (this.announceTimer) clearInterval(this.announceTimer);
    for (const timer of this.retryTimers.values()) clearTimeout(timer);
    this.retryTimers.clear();
    for (const peer of this.peers.values()) {
      clearInterval(peer.qualityTimer);
      if (peer.typingTimer) clearTimeout(peer.typingTimer);
      try {
        if (peer.channel?.readyState === "open") {
          peer.channel.send(JSON.stringify({ type: "leave", peerId: toHex(this.peerId) }));
        }
        peer.channel?.close();
        peer.pc.close();
      } catch {
        // The peer may already have closed.
      }
    }
    this.peers.clear();
    for (const timer of this.pendingOfferTimers.values()) clearTimeout(timer);
    this.pendingOfferTimers.clear();
    this.pendingOffers.clear();
    for (const socket of this.sockets.values()) socket.close();
    this.sockets.clear();
    this.callbacks.onStatus("Disconnected");
  }

  private openTracker(endpoint: string): void {
    if (this.stopped || this.sockets.has(endpoint)) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(endpoint);
    } catch {
      this.scheduleReconnect(endpoint);
      return;
    }
    this.sockets.set(endpoint, socket);
    socket.onopen = () => {
      if (this.stopped) return;
      this.callbacks.onStatus(`WebTorrent tracker connected: ${endpoint}`);
      if (endpoint === this.primaryEndpoint) this.hello();
      else void this.announce(endpoint);
    };
    socket.onmessage = (event: MessageEvent<unknown>) => {
      if (typeof event.data !== "string") return;
      const data = safeJson(event.data);
      if (data?.["action"] === "room") {
        if (endpoint === this.primaryEndpoint) this.handleRoomMessage(data as unknown as RoomMessage);
        return;
      }
      if (!data || data["action"] !== "announce") return;
      if (data["failure reason"]) {
        this.callbacks.onStatus(`Tracker rejected announce: ${String(data["failure reason"])}`);
        return;
      }
      void this.handleTrackerMessage(data, socket);
    };
    socket.onerror = () => {
      // Tracker failures are handled silently; reconnect is scheduled on close.
    };
    socket.onclose = () => {
      if (this.sockets.get(endpoint) === socket) this.sockets.delete(endpoint);
      this.announcedEndpoints.delete(endpoint);
      if (endpoint === this.primaryEndpoint) this.closeGate();
      if (!this.stopped) this.scheduleReconnect(endpoint);
    };
  }

  /** Send an order or a room setting. The server ignores it unless we are a presenter. */
  sendRoom(message: Record<string, unknown>): void {
    const socket = this.sockets.get(this.primaryEndpoint);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ ...message, action: "room", info_hash: this.infoHash, peer_id: toBinary(this.peerId) }));
  }

  enterPassword(password: string): void {
    this.password = password;
    this.hello();
  }

  private hello(): void {
    this.closeGate();
    this.sendRoom({ type: "hello", uuid: this.uuid, name: this.displayName, password: this.password });
    // A relay that does not know about rooms never answers; carry on without host features.
    this.gateTimer = setTimeout(() => this.openGate(), 3000);
  }

  private openGate(): void {
    if (this.admitted) return;
    this.admitted = true;
    void this.announceToConnectedTrackers();
  }

  private closeGate(): void {
    this.admitted = false;
    if (this.gateTimer) clearTimeout(this.gateTimer);
    this.gateTimer = null;
  }

  private handleRoomMessage(message: RoomMessage): void {
    if (message.type !== "state" && message.type !== "command" && message.type !== "lobbyList" && message.type !== "removed") {
      // The server answered, so wait for it to let us in.
      if (this.gateTimer) clearTimeout(this.gateTimer);
      this.gateTimer = null;
    }
    if (message.type === "welcome") this.openGate();
    if (message.type === "removed" && message.peerId) this.removePeer(message.peerId);
    this.callbacks.onRoom?.(message);
  }

  private scheduleReconnect(endpoint: string): void {
    if (this.stopped || this.retryTimers.has(endpoint)) return;
    const timer = setTimeout(() => {
      this.retryTimers.delete(endpoint);
      this.openTracker(endpoint);
    }, 5_000 + Math.floor(Math.random() * 5_000));
    this.retryTimers.set(endpoint, timer);
  }

  private async announceToConnectedTrackers(): Promise<void> {
    if (this.stopped) return;
    await Promise.all([...this.sockets.entries()].map(([endpoint, socket]) =>
      socket.readyState === WebSocket.OPEN ? this.announce(endpoint) : Promise.resolve(),
    ));
  }

  private async announce(endpoint: string): Promise<void> {
    const socket = this.sockets.get(endpoint);
    if (!socket || socket.readyState !== WebSocket.OPEN || this.stopped || !this.admitted) return;
    try {
      const offers = await this.createOffers();
      if (this.stopped || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({
        action: "announce",
        ...(this.announcedEndpoints.has(endpoint) ? {} : { event: "started" }),
        info_hash: this.infoHash,
        peer_id: toBinary(this.peerId),
        left: 0,
        numwant: offers.length,
        offers,
      }));
      this.announcedEndpoints.add(endpoint);
    } catch (error) {
      this.callbacks.onStatus(error instanceof Error ? error.message : "Could not create WebRTC offers.");
    }
  }

  private async createOffers(): Promise<Array<{ offer: RTCSessionDescriptionInit; offer_id: string }>> {
    if (this.stopped) return [];
    const offers: Array<{ offer: RTCSessionDescriptionInit; offer_id: string }> = [];
    const count = Math.max(0, Math.min(MAX_TRACKER_OFFERS, MAX_PEERS - this.peers.size, MAX_PENDING_OFFERS - this.pendingOffers.size));
    await Promise.all(Array.from({ length: count }, async () => {
        if (this.stopped) return;
        const offerIdBytes = randomBytes(20);
        const offerId = toBinary(offerIdBytes);
        const entry = this.createPeerEntry(`pending-${toHex(offerIdBytes)}`);
        this.outgoingStream ??= new MediaStream();
        for (const kind of ["audio", "video"] as const) {
          entry.pc.addTransceiver(kind, { direction: "sendrecv", streams: [this.outgoingStream] });
        }
        this.attachLocalTracks(entry.pc);
        entry.announcedOfferId = toHex(offerIdBytes);
        this.pendingOffers.set(entry.announcedOfferId, entry);
        const pendingTimer = setTimeout(() => {
          const pending = this.pendingOffers.get(entry.announcedOfferId as string);
          if (pending === entry) {
            this.pendingOffers.delete(entry.announcedOfferId as string);
            entry.pc.close();
          }
          this.pendingOfferTimers.delete(entry.announcedOfferId as string);
        }, 60_000);
        this.pendingOfferTimers.set(entry.announcedOfferId, pendingTimer);
        try {
          entry.channel = entry.pc.createDataChannel("mirotalksls", { ordered: true });
          this.bindDataChannel(entry, entry.channel);
          const offer = await entry.pc.createOffer();
          await entry.pc.setLocalDescription(offer);
          await waitForIceGathering(entry.pc, this.stabilityModeEnabled ? STABILITY_ICE_GATHERING_TIMEOUT : ICE_GATHERING_TIMEOUT);
          if (!entry.pc.localDescription) throw new Error("The browser did not create a local description.");
          offers.push({ offer: entry.pc.localDescription.toJSON(), offer_id: offerId });
        } catch (error) {
          this.pendingOffers.delete(entry.announcedOfferId as string);
          const pendingTimer = this.pendingOfferTimers.get(entry.announcedOfferId as string);
          if (pendingTimer) clearTimeout(pendingTimer);
          this.pendingOfferTimers.delete(entry.announcedOfferId as string);
          entry.pc.close();
          if (error instanceof Error) this.callbacks.onStatus(error.message);
        }
    }));
    return offers;
  }

  private async handleTrackerMessage(data: Record<string, unknown>, sourceSocket: WebSocket): Promise<void> {
    // WebTorrent tracker announce responses deliver offers in an array. Each
    // offer carries the remote peer_id, offer_id, and SDP offer. Normalize
    // each item into the single-offer shape handled below.
    if (Array.isArray(data["offers"])) {
      for (const item of data["offers"]) {
        if (!item || typeof item !== "object" || Array.isArray(item)) continue;
        const offer = item as Record<string, unknown>;
        if (!offer["peer_id"] || !offer["offer_id"] || !offer["offer"]) continue;
        await this.handleTrackerMessage(
          { ...data, ...offer, offers: undefined },
          sourceSocket,
        );
      }
      return;
    }
    if (data["info_hash"] !== this.infoHash || data["peer_id"] === toBinary(this.peerId)) return;
    const remoteIdBytes = fromBinary(data["peer_id"]);
    if (!remoteIdBytes || remoteIdBytes.length !== 20) return;
    const remoteId = toHex(remoteIdBytes);

    if (data["answer"] && data["offer_id"]) {
      const offerIdBytes = fromBinary(data["offer_id"]);
      if (!offerIdBytes) return;
      const offerId = toHex(offerIdBytes);
      const entry = this.pendingOffers.get(offerId);
      if (!entry) return;
      const existing = this.peers.get(remoteId);
      // Both sides may answer each other's offer at once. The offer from the smaller ID wins,
      // so both browsers keep the same connection.
      const replaceExisting = existing?.answeredRemoteOffer === true && toHex(this.peerId) < remoteId;
      if ((existing && !replaceExisting) || (!existing && this.peers.size >= MAX_PEERS)) {
        this.pendingOffers.delete(offerId);
        const duplicateTimer = this.pendingOfferTimers.get(offerId);
        if (duplicateTimer) clearTimeout(duplicateTimer);
        this.pendingOfferTimers.delete(offerId);
        entry.pc.close();
        return;
      }
      this.pendingOffers.delete(offerId);
      const pendingTimer = this.pendingOfferTimers.get(offerId);
      if (pendingTimer) clearTimeout(pendingTimer);
      this.pendingOfferTimers.delete(offerId);
      this.peers.set(remoteId, entry);
      entry.id = remoteId;
      this.dropUnlessConnected(entry, CONNECT_TIMEOUT);
      if (existing) {
        clearInterval(existing.qualityTimer);
        entry.name = existing.name;
        existing.channel?.close();
        existing.pc.close();
      }
      try {
        await entry.pc.setRemoteDescription(data["answer"] as RTCSessionDescriptionInit);
        this.publishPeer(entry);
      } catch {
        this.removePeer(remoteId);
      }
      return;
    }

    if (data["offer"] && data["offer_id"]) {
      // Our own unanswered offers must not block offers from others.
      if (this.peers.has(remoteId) || this.peers.size >= MAX_PEERS) return;
      const offerIdBytes = fromBinary(data["offer_id"]);
      if (!offerIdBytes) return;
      const entry = this.createPeerEntry(remoteId);
      entry.answeredRemoteOffer = true;
      this.peers.set(remoteId, entry);
      this.dropUnlessConnected(entry, CONNECT_TIMEOUT);
      try {
        await entry.pc.setRemoteDescription(data["offer"] as RTCSessionDescriptionInit);
        // Answer with sendrecv on both slots so tracks can be added to them at any time.
        this.outgoingStream ??= new MediaStream();
        for (const transceiver of entry.pc.getTransceivers()) {
          transceiver.direction = "sendrecv";
          transceiver.sender.setStreams?.(this.outgoingStream);
        }
        this.attachLocalTracks(entry.pc);
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        await waitForIceGathering(entry.pc);
        if (!entry.pc.localDescription) throw new Error("The browser did not create an answer.");
        if (sourceSocket.readyState !== WebSocket.OPEN) throw new Error("The tracker connection closed before the answer could be returned.");
        sourceSocket.send(JSON.stringify({
          action: "announce",
          info_hash: this.infoHash,
          peer_id: toBinary(this.peerId),
          to_peer_id: toBinary(remoteIdBytes),
          offer_id: toBinary(offerIdBytes),
          answer: entry.pc.localDescription.toJSON(),
        }));
        this.publishPeer(entry);
      } catch (error) {
        // A connection that was replaced meanwhile must not remove its successor.
        if (this.peers.get(remoteId) !== entry) return;
        this.removePeer(remoteId);
        this.callbacks.onStatus(error instanceof Error ? error.message : "Could not answer a peer offer.");
      }
    }
  }

  private createPeerEntry(id: string): PeerEntry {
    const pc = new RTCPeerConnection({
      iceServers: this.rtcConfig.iceServers,
      iceTransportPolicy: this.rtcConfig.iceTransportPolicy,
      iceCandidatePoolSize: this.stabilityModeEnabled ? 4 : 0,
    });
    const entry: PeerEntry = {
      id,
      pc,
      channel: null,
      name: "Connecting peer",
      avatar: null,
      stream: new MediaStream(),
      audioEnabled: false,
      videoEnabled: false,
      screenSharing: false,
      handRaised: false,
      isTyping: false,
      typingTimer: null,
      chatWindowStartedAt: Date.now(),
      chatMessagesInWindow: 0,
      seenMessageIds: new Set<string>(),
      incomingFiles: new Map(),
      lastRelayBytes: 0,
      qualityTimer: setInterval(() => this.publishPeer(entry), 3_000),
    };
    pc.ontrack = (event) => {
      const stream = event.streams[0];
      if (stream) {
        entry.stream = stream;
      } else if (!entry.stream.getTracks().some((track) => track.id === event.track.id)) {
        entry.stream.addTrack(event.track);
      }
      this.publishPeer(entry);
    };
    pc.ondatachannel = (event) => {
      entry.channel = event.channel;
      this.bindDataChannel(entry, event.channel);
    };
    pc.onconnectionstatechange = () => {
      this.publishPeer(entry);
      if (pc.connectionState === "failed" || pc.connectionState === "closed") this.removeEntry(entry);
      else if (pc.connectionState === "disconnected") this.dropUnlessConnected(entry, DISCONNECTED_TIMEOUT);
    };
    return entry;
  }

  /**
   * A half-open connection would make us ignore every new offer from that person,
   * so give up on it and look for them again.
   */
  private dropUnlessConnected(entry: PeerEntry, delay: number): void {
    setTimeout(() => {
      if (this.stopped || this.peers.get(entry.id) !== entry || entry.pc.connectionState === "connected") return;
      this.removePeer(entry.id);
      void this.announceToConnectedTrackers();
    }, delay);
  }

  private bindDataChannel(entry: PeerEntry, channel: RTCDataChannel): void {
    channel.onopen = () => {
      channel.send(JSON.stringify({ type: "hello", peerId: toHex(this.peerId), name: this.displayName, avatar: this.profileAvatar, audioEnabled: this.localAudioEnabled, videoEnabled: this.localVideoEnabled, screenSharing: this.localScreenSharing, handRaised: this.localHandRaised, sharedNotes: this.sharedNotesContent, sharedNotesUpdatedAt: this.sharedNotesUpdatedAt, whiteboardStrokes: this.whiteboardStrokes }));
      this.publishPeer(entry);
      this.callbacks.onStatus("Peer-to-peer data channel connected.");
    };
    channel.onmessage = (event) => {
      const data = safeJson(event.data);
      if (!data || typeof data["type"] !== "string") return;
      if (data["type"] === "file-start") {
        const id = data["id"], name = data["name"], mime = data["mime"], size = data["size"], totalChunks = data["totalChunks"], direct = data["direct"];
        if (typeof id !== "string" || id.length > 128 || typeof name !== "string" || name.length > 120 || typeof mime !== "string" || mime.length > 120 || typeof size !== "number" || !Number.isInteger(size) || size < 1 || size > MAX_SHARED_FILE_SIZE || typeof totalChunks !== "number" || totalChunks !== Math.ceil(size / FILE_CHUNK_BYTES) || (direct !== undefined && typeof direct !== "boolean") || entry.incomingFiles.size >= MAX_INCOMING_FILES_PER_PEER) return;
        entry.incomingFiles.set(id, { name, type: mime, size, totalChunks, chunks: new Map(), received: 0, startedAt: Date.now(), direct: direct === true });
        return;
      }
      if (data["type"] === "file-chunk") {
        const id = data["id"], index = data["index"], encoded = data["data"];
        if (typeof id !== "string" || typeof index !== "number" || !Number.isInteger(index) || typeof encoded !== "string" || encoded.length > 65_536) return;
        const transfer = entry.incomingFiles.get(id);
        if (!transfer || Date.now() - transfer.startedAt > 120_000 || index < 0 || index >= transfer.totalChunks || transfer.chunks.has(index)) return;
        const chunk = base64ToBytes(encoded);
        if (!chunk || chunk.length === 0 || transfer.received + chunk.length > transfer.size) return;
        transfer.chunks.set(index, chunk);
        transfer.received += chunk.length;
        return;
      }
      if (data["type"] === "file-end") {
        const id = data["id"];
        if (typeof id !== "string") return;
        const transfer = entry.incomingFiles.get(id);
        if (!transfer) return;
        entry.incomingFiles.delete(id);
        if (Date.now() - transfer.startedAt > 120_000 || transfer.chunks.size !== transfer.totalChunks || transfer.received !== transfer.size) return;
        const bytes = new Uint8Array(transfer.size);
        let offset = 0;
        for (let index = 0; index < transfer.totalChunks; index += 1) { const chunk = transfer.chunks.get(index); if (!chunk) return; bytes.set(chunk, offset); offset += chunk.length; }
        this.callbacks.onFile({ id, peerId: entry.id, author: entry.name, name: transfer.name, type: transfer.type, size: transfer.size, data: bytes, sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), ...(transfer.direct ? { directPeerId: entry.id } : {}) });
        return;
      }
      if (data["type"] === "hello") {
        if (typeof data["name"] === "string") entry.name = data["name"].trim().slice(0, 48) || "Guest";
        const avatar = data["avatar"];
        if (typeof avatar === "string" && avatar.length <= 180_000 && avatar.startsWith("data:image/")) entry.avatar = avatar;
        if (typeof data["audioEnabled"] === "boolean") entry.audioEnabled = data["audioEnabled"];
        if (typeof data["videoEnabled"] === "boolean") entry.videoEnabled = data["videoEnabled"];
        if (typeof data["screenSharing"] === "boolean") entry.screenSharing = data["screenSharing"];
        if (typeof data["handRaised"] === "boolean") entry.handRaised = data["handRaised"];
        const notesContent = data["sharedNotes"];
        const notesUpdatedAt = data["sharedNotesUpdatedAt"];
        if (typeof notesContent === "string" && notesContent.length <= 10_000 && typeof notesUpdatedAt === "number" && Number.isFinite(notesUpdatedAt) && notesUpdatedAt > this.sharedNotesUpdatedAt) {
          this.sharedNotesContent = notesContent;
          this.sharedNotesUpdatedAt = notesUpdatedAt;
          this.callbacks.onSharedNotes({ content: notesContent, updatedAt: notesUpdatedAt });
        }
        const boardState = data["whiteboardStrokes"];
        if (Array.isArray(boardState)) {
          const incoming = boardState.slice(-30).map(parseWhiteboardStroke).filter((stroke): stroke is MeshWhiteboardStroke => stroke !== null);
          if (incoming.length > 0) {
            const existing = new Set(this.whiteboardStrokes.map((stroke) => stroke.id));
            const fresh = incoming.filter((stroke) => !existing.has(stroke.id));
            this.whiteboardStrokes = [...this.whiteboardStrokes, ...fresh].slice(-30);
            fresh.forEach((stroke) => this.callbacks.onWhiteboardStroke(stroke));
          }
        }
        this.publishPeer(entry);
      } else if (data["type"] === "typing-status") {
        if (typeof data["isTyping"] !== "boolean") return;
        if (entry.typingTimer) clearTimeout(entry.typingTimer);
        entry.isTyping = data["isTyping"];
        entry.typingTimer = entry.isTyping ? setTimeout(() => {
          entry.isTyping = false;
          entry.typingTimer = null;
          this.publishPeer(entry);
        }, 3_000) : null;
        this.publishPeer(entry);
      } else if (data["type"] === "hand-status") {
        if (typeof data["handRaised"] !== "boolean") return;
        entry.handRaised = data["handRaised"];
        this.publishPeer(entry);
      } else if (data["type"] === "whiteboard-cursor") {
        const x = data["x"];
        const y = data["y"];
        const active = data["active"];
        if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1000 || typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > 600 || typeof active !== "boolean") return;
        this.callbacks.onWhiteboardCursor({ peerId: entry.id, x, y, active });
      } else if (data["type"] === "whiteboard-stroke") {
        const stroke = parseWhiteboardStroke(data["stroke"]);
        if (!stroke || this.whiteboardStrokes.some((item) => item.id === stroke.id)) return;
        const normalized = { ...stroke, peerId: entry.id };
        this.whiteboardStrokes = [...this.whiteboardStrokes, normalized].slice(-30);
        this.callbacks.onWhiteboardStroke(normalized);
      } else if (data["type"] === "whiteboard-erase") {
        const strokeId = data["strokeId"];
        if (typeof strokeId !== "string" || strokeId.length === 0 || strokeId.length > 128 || !this.whiteboardStrokes.some((stroke) => stroke.id === strokeId)) return;
        this.whiteboardStrokes = this.whiteboardStrokes.filter((stroke) => stroke.id !== strokeId);
        this.callbacks.onWhiteboardErase(strokeId);
      } else if (data["type"] === "whiteboard-undo") {
        const strokeId = data["strokeId"];
        if (typeof strokeId !== "string" || strokeId.length === 0 || strokeId.length > 128) return;
        const stroke = this.whiteboardStrokes.find((item) => item.id === strokeId);
        if (!stroke || stroke.peerId !== entry.id) return;
        this.whiteboardStrokes = this.whiteboardStrokes.filter((item) => item.id !== strokeId);
        this.callbacks.onWhiteboardUndo(strokeId);
      } else if (data["type"] === "whiteboard-clear") {
        this.whiteboardStrokes = [];
        this.callbacks.onWhiteboardClear();
      } else if (data["type"] === "shared-notes") {
        const content = data["content"];
        const updatedAt = data["updatedAt"];
        if (typeof content !== "string" || content.length > 10_000 || typeof updatedAt !== "number" || !Number.isFinite(updatedAt) || updatedAt <= this.sharedNotesUpdatedAt) return;
        this.sharedNotesContent = content;
        this.sharedNotesUpdatedAt = updatedAt;
        this.callbacks.onSharedNotes({ content, updatedAt });
      } else if (data["type"] === "media-status") {
        if (typeof data["audioEnabled"] !== "boolean" || typeof data["videoEnabled"] !== "boolean" || typeof data["screenSharing"] !== "boolean") return;
        entry.audioEnabled = data["audioEnabled"];
        entry.videoEnabled = data["videoEnabled"];
        entry.screenSharing = data["screenSharing"];
        this.publishPeer(entry);
      } else if (data["type"] === "profile") {
        const avatar = data["avatar"];
        if (avatar === null) entry.avatar = null;
        else if (typeof avatar === "string" && avatar.length <= 180_000 && avatar.startsWith("data:image/")) entry.avatar = avatar;
        else return;
        this.publishPeer(entry);
      } else if (data["type"] === "chat") {
        const id = data["id"];
        const author = data["author"];
        const body = data["body"];
        const sentAt = data["sentAt"];
        const gifUrl = data["gifUrl"];
        const replyTo = data["replyTo"];
        const replyRecord = typeof replyTo === "object" && replyTo !== null && !Array.isArray(replyTo)
          ? replyTo as Record<string, unknown>
          : null;
        const direct = data["direct"];
        if (
          (direct !== undefined && typeof direct !== "boolean") ||
          typeof id !== "string" || id.length === 0 || id.length > 128 ||
          typeof author !== "string" || author.length === 0 || author.length > 48 ||
          typeof body !== "string" || body.trim().length === 0 || body.length > 1000 ||
          typeof sentAt !== "string" || !Number.isFinite(Date.parse(sentAt)) ||
          (gifUrl !== undefined && (typeof gifUrl !== "string" || !gifUrl.startsWith("https://static.klipy.com/") || gifUrl.length > 2048)) ||
          (replyTo !== undefined && (!replyRecord || typeof replyRecord["author"] !== "string" || replyRecord["author"].length > 48 || typeof replyRecord["body"] !== "string" || replyRecord["body"].length > 300)) ||
          entry.seenMessageIds.has(id)
        ) return;

        const now = Date.now();
        if (now - entry.chatWindowStartedAt >= CHAT_RATE_WINDOW_MS) {
          entry.chatWindowStartedAt = now;
          entry.chatMessagesInWindow = 0;
        }
        if (entry.chatMessagesInWindow >= MAX_CHAT_MESSAGES_PER_WINDOW) return;
        entry.chatMessagesInWindow += 1;
        entry.seenMessageIds.add(id);
        if (entry.seenMessageIds.size > MAX_SEEN_CHAT_IDS) {
          const oldestId = entry.seenMessageIds.values().next().value;
          if (oldestId) entry.seenMessageIds.delete(oldestId);
        }

        this.callbacks.onMessage({
          id,
          peerId: entry.id,
          author: author.trim().slice(0, 48),
          body,
          ...(typeof gifUrl === "string" ? { gifUrl } : {}),
          ...(replyRecord ? { replyTo: { author: replyRecord["author"] as string, body: replyRecord["body"] as string } } : {}),
          ...(direct === true ? { directPeerId: entry.id } : {}),
          sentAt: new Date(sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        });
        if (direct === true && entry.channel?.readyState === "open" && entry.channel.bufferedAmount <= MAX_DATA_CHANNEL_BUFFERED_AMOUNT) {
          entry.channel.send(JSON.stringify({ type: "message-receipt", messageId: id, status: "delivered" }));
        }
      } else if (data["type"] === "message-delete") {
        const messageId = data["messageId"];
        const direct = data["direct"];
        if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 128 || (direct !== undefined && typeof direct !== "boolean")) return;
        this.callbacks.onMessageDelete({ messageId, peerId: entry.id, ...(direct === true ? { directPeerId: entry.id } : {}) });
      } else if (data["type"] === "message-edit") {
        const messageId = data["messageId"];
        const body = data["body"];
        const direct = data["direct"];
        if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 128 || typeof body !== "string" || body.trim().length === 0 || body.length > 1000 || (direct !== undefined && typeof direct !== "boolean")) return;
        this.callbacks.onMessageEdit({ messageId, body: body.trim(), peerId: entry.id, ...(direct === true ? { directPeerId: entry.id } : {}) });
      } else if (data["type"] === "pin") {
        const messageId = data["messageId"];
        const pinned = data["pinned"];
        if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 128 || typeof pinned !== "boolean") return;
        this.callbacks.onPin({ messageId, pinned, peerId: entry.id });
      } else if (data["type"] === "message-receipt") {
        const messageId = data["messageId"];
        const status = data["status"];
        if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 128 || (status !== "delivered" && status !== "read")) return;
        this.callbacks.onMessageReceipt({ messageId, peerId: entry.id, status });
      } else if (data["type"] === "poll") {
        const id = data["id"];
        const author = data["author"];
        const question = data["question"];
        const options = data["options"];
        const sentAt = data["sentAt"];
        if (
          typeof id !== "string" || id.length === 0 || id.length > 128 ||
          typeof author !== "string" || author.length === 0 || author.length > 48 ||
          typeof question !== "string" || question.trim().length === 0 || question.length > 200 ||
          !Array.isArray(options) || options.length < 2 || options.length > 4 ||
          !options.every((option) => typeof option === "string" && option.trim().length > 0 && option.length <= 80) ||
          typeof sentAt !== "string" || !Number.isFinite(Date.parse(sentAt)) ||
          entry.seenMessageIds.has(id)
        ) return;
        entry.seenMessageIds.add(id);
        this.callbacks.onPoll({ id, peerId: entry.id, author: author.trim().slice(0, 48), question: question.trim(), options: options.map((option) => option.trim()), sentAt: new Date(sentAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
      } else if (data["type"] === "poll-vote") {
        const pollId = data["pollId"];
        const optionIndex = data["optionIndex"];
        if (typeof pollId !== "string" || pollId.length === 0 || pollId.length > 128 || !Number.isInteger(optionIndex) || (optionIndex as number) < 0 || (optionIndex as number) > 3) return;
        this.callbacks.onPollVote({ pollId, peerId: entry.id, author: entry.name, optionIndex: optionIndex as number });
      } else if (data["type"] === "reaction") {
        const messageId = data["messageId"];
        const emoji = data["emoji"];
        if (typeof messageId !== "string" || messageId.length === 0 || messageId.length > 128) return;
        if (emoji !== null && (typeof emoji !== "string" || !["👍", "❤️", "😂", "😮", "🎉", "👏"].includes(emoji))) return;
        this.callbacks.onReaction({ messageId, peerId: entry.id, author: entry.name, emoji: emoji as string | null });
      } else if (data["type"] === "leave") {
        this.removeEntry(entry);
      }
    };
    channel.onclose = () => this.publishPeer(entry);
    channel.onerror = () => this.callbacks.onStatus(`Peer data channel error: ${entry.id.slice(0, 8)}`);
  }

  private adaptVideoBitrate(entry: PeerEntry, quality: MeshPeer["quality"]): void {
    entry.lastQuality = quality;
    const adaptiveBitrate = quality === "poor" ? 350_000 : quality === "fair" ? 800_000 : quality === "good" ? 1_500_000 : 900_000;
    const targetBitrate = Math.min(adaptiveBitrate, this.stabilityModeEnabled ? 160_000 : this.lowBandwidthEnabled ? 220_000 : adaptiveBitrate);
    if (entry.appliedVideoBitrate === targetBitrate) return;
    const sender = entry.pc.getSenders().find((item) => item.track?.kind === "video");
    if (!sender) return;
    const parameters = sender.getParameters();
    const encodings = parameters.encodings?.length ? parameters.encodings : [{}];
    parameters.encodings = encodings.map((encoding) => ({ ...encoding, maxBitrate: targetBitrate }));
    void sender.setParameters(parameters).then(() => {
      entry.appliedVideoBitrate = targetBitrate;
    }).catch(() => undefined);
  }

  private publishPeer(entry: PeerEntry): void {
    if (this.peers.get(entry.id) !== entry) return;
    const publish = (quality: MeshPeer["quality"] = "unknown", rttMs?: number) => {
      if (this.peers.get(entry.id) !== entry) return;
      this.callbacks.onPeer({
        id: entry.id,
        name: entry.name,
        avatar: entry.avatar,
        stream: entry.stream.getTracks().length > 0 ? entry.stream : null,
        state: entry.pc.connectionState,
        quality,
        ...(rttMs !== undefined ? { rttMs } : {}),
        audioEnabled: entry.audioEnabled,
        videoEnabled: entry.videoEnabled,
        screenSharing: entry.screenSharing,
        handRaised: entry.handRaised,
        isTyping: entry.isTyping,
      });
    };
    void entry.pc.getStats().then((stats) => {
      let rttMs: number | undefined;
      let received = 0;
      let lost = 0;
      let relayPair = false;
      let relayBytes = 0;
      const candidateTypes = new Map<string, string>();
      stats.forEach((raw) => {
        const report = raw as RTCStats & Record<string, unknown>;
        if (report.type === "local-candidate" || report.type === "remote-candidate") {
          const id = report["id"];
          const candidateType = report["candidateType"];
          if (typeof id === "string" && typeof candidateType === "string") candidateTypes.set(id, candidateType);
        }
      });
      stats.forEach((raw) => {
        const report = raw as RTCStats & Record<string, unknown>;
        if (
          report.type === "candidate-pair" &&
          report["state"] === "succeeded" &&
          (report["nominated"] === true || report["selected"] === true) &&
          typeof report["currentRoundTripTime"] === "number"
        ) {
          rttMs = Math.round(report["currentRoundTripTime"] * 1000);
          const localId = report["localCandidateId"];
          const remoteId = report["remoteCandidateId"];
          relayPair = candidateTypes.get(String(localId)) === "relay" || candidateTypes.get(String(remoteId)) === "relay";
        }
        if (report.type === "inbound-rtp" || report.type === "outbound-rtp") {
          const bytes = report["bytesReceived"] ?? report["bytesSent"];
          if (typeof bytes === "number") relayBytes += bytes;
        }
        if (
          report.type === "inbound-rtp" &&
          (report["kind"] === "audio" || report["kind"] === "video" || report["mediaType"] === "audio" || report["mediaType"] === "video")
        ) {
          if (typeof report["packetsReceived"] === "number") received += report["packetsReceived"];
          if (typeof report["packetsLost"] === "number") lost += Math.max(0, report["packetsLost"]);
        }
      });
      if (relayPair && relayBytes >= entry.lastRelayBytes) {
        const delta = relayBytes - entry.lastRelayBytes;
        if (delta > 0) {
          const month = new Date().toISOString().slice(0, 7);
          const key = "mt_turn_estimate_" + month;
          try {
            const previous = Number(globalThis.localStorage?.getItem(key) || 0);
            globalThis.localStorage?.setItem(key, String(previous + delta));
            globalThis.dispatchEvent(new Event("mt-turn-usage-update"));
          } catch { /* Usage estimate is optional and local to this browser. */ }
        }
      }
      entry.lastRelayBytes = relayBytes;
      const lossPercent = received + lost > 0 ? (lost / (received + lost)) * 100 : 0;
      const quality: MeshPeer["quality"] = rttMs === undefined
        ? "unknown"
        : rttMs > 350 || lossPercent > 8
          ? "poor"
          : rttMs > 180 || lossPercent > 3
            ? "fair"
            : "good";
      this.adaptVideoBitrate(entry, quality);
      publish(quality, rttMs);
    }).catch(() => publish("unknown"));
  }

  private removeEntry(entry: PeerEntry): void {
    if (this.peers.get(entry.id) === entry) this.removePeer(entry.id);
  }

  private removePeer(id: string): void {
    const entry = this.peers.get(id);
    if (!entry) return;
    this.peers.delete(id);
    clearInterval(entry.qualityTimer);
    if (entry.typingTimer) clearTimeout(entry.typingTimer);
    try {
      entry.channel?.close();
      entry.pc.close();
    } catch {
      // Already closed.
    }
    this.callbacks.onPeerLeft(id);
  }
}
