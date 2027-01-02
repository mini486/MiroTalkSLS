import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import type { LocalMediaController } from "@/hooks/use-local-media";
import type { MeshPeer, MeshWhiteboardPoint, MeshWhiteboardStroke, MeshWhiteboardCursor } from "@/lib/signaling/webtorrent-mesh";
import { cn } from "@/lib/utils";
import { Icon, type IconName } from "./icon";
import { useLanguage } from "@/lib/language";
import { getAvatarInitials, getAvatarStyle } from "@/lib/avatar";
import { GeminiAssistant } from "./gemini-assistant";

export interface ChatReaction { emoji: string; peerId: string; author: string; }
export interface ChatPoll { question: string; options: string[]; votes: Array<{ peerId: string; optionIndex: number }>; }

export interface ChatMessage {
  id: string;
  author: string;
  body: string;
  sentAt: string;
  isRemote?: boolean;
  gifUrl?: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentSize?: number;
  reactions?: ChatReaction[];
  replyTo?: { author: string; body: string };
  poll?: ChatPoll;
  directPeerId?: string;
  peerId?: string;
  receiptStatus?: "sent" | "delivered" | "read";
  isPinned?: boolean;
  editedAt?: string;
}

export type ChatView = "chat" | "people" | "whiteboard";

interface ChatWindowProps {
  /** Rules of the presenter that apply to me. */
  blocked: (rule: string) => boolean;
  isPresenter: boolean;
  selfId: string;
  presenters: string[];
  granted: string[];
  onPersonAction: (peerId: string, name: string, action: PersonAction) => void;
  onEveryone: (action: EveryoneAction) => void;
  onRoomSettings: () => void;
  view: ChatView;
  onViewChange: (view: ChatView) => void;
  incomingDm: string | null;
  onIncomingDmHandled: () => void;
  docked: boolean;
  onDockedChange: (docked: boolean) => void;
  dockWidth: number;
  onDockWidthChange: (width: number) => void;
  onClose: () => void;
  onInvite: () => void;
  onGeminiClick: () => void;
  inviteLabel: string;
  messages: ChatMessage[];
  onSend: (body: string, replyTo?: { author: string; body: string }, directPeerId?: string) => void;
  onTypingChange: (peerId: string, isTyping: boolean) => void;
  onReact: (messageId: string, emoji: string, directPeerId?: string) => void;
  onPin: (messageId: string, pinned: boolean) => void;
  onEdit: (messageId: string, body: string, directPeerId?: string) => void;
  onDelete: (messageId: string, directPeerId?: string) => void;
  onCreatePoll: (question: string, options: string[]) => void;
  onVotePoll: (pollId: string, optionIndex: number) => void;
  onSendGif: (url: string, title: string, directPeerId?: string) => void;
  onSendFile: (file: File, directPeerId?: string) => void;
  fileTransferProgress?: number | null;
  onClear: () => void;
  displayName: string;
  profileAvatar?: string | null;
  handRaised: boolean;
  whiteboardStrokes: MeshWhiteboardStroke[];
  whiteboardCursors: MeshWhiteboardCursor[];
  onWhiteboardCursor: (x: number, y: number, active: boolean) => void;
  onWhiteboardStroke: (color: string, points: MeshWhiteboardPoint[], shape: "freehand" | "line" | "rectangle" | "ellipse", width: number, fill: boolean) => void;
  onEraseWhiteboard: (x: number, y: number) => void;
  onWhiteboardText: (text: string, color: string, point: MeshWhiteboardPoint) => void;
  onClearWhiteboard: () => void;
  onUndoWhiteboard: () => void;
  dmReadCounts: Record<string, number>;
  activeSpeakerId: string | null;
  onMarkDmRead: (peerId: string, count: number) => void;
  media: LocalMediaController;
  peers: MeshPeer[];
}

const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "🎉", "👏"];
const REACTION_ICONS: Record<string, [IconName, string]> = {
  "👍": ["thumbs-up", "Like"],
  "❤️": ["heart", "Love"],
  "😂": ["laugh", "Funny"],
  "😮": ["surprised", "Wow"],
  "🎉": ["party", "Celebrate"],
  "👏": ["star", "Great"],
};
const WHITEBOARD_COLORS = ["#f8fafc", "#6ee7b7", "#60a5fa", "#f472b6", "#facc75"];

/** Reactions travel as emoji between peers; on screen they are drawn as line icons. */

const EMOJIS = [
  "😀",
  "😂",
  "😍",
  "😎",
  "🤔",
  "😢",
  "👍",
  "👎",
  "👏",
  "🙏",
  "🎉",
  "❤️",
  "🔥",
  "✅",
  "👋",
  "🚀",
];

export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function readWidth(key: string, fallback: number): number {
  const stored = Number(globalThis.localStorage?.getItem(key));
  return Number.isFinite(stored) && stored > 0 ? stored : fallback;
}

interface ResizerProps {
  label: string;
  width: number;
  min: number;
  max: number;
  /** +1 when dragging right widens the panel, -1 when dragging left does. */
  direction: 1 | -1;
  onChange: (width: number) => void;
  className: string;
}

function Resizer({ label, width, min, max, direction, onChange, className }: ResizerProps) {
  const start = (event: PointerEvent<HTMLDivElement>) => {
    const originX = event.clientX;
    const originWidth = width;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    target.onpointermove = (move) =>
      onChange(clamp(originWidth + (move.clientX - originX) * direction, min, max));
    target.onpointerup = target.onpointercancel = () => {
      target.onpointermove = null;
    };
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    onChange(clamp(width + (event.key === "ArrowRight" ? 20 : -20) * direction, min, max));
  };
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      className={cn("mt-resizer", className)}
      onPointerDown={start}
      onKeyDown={onKeyDown}
    />
  );
}

function renderInlineMarkdown(value: string): ReactNode[] {
  return value.split(/(\*\*[^*\n]+\*\*|~~[^~\n]+~~|`[^`\n]+`|\*[^*\n]+\*)/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("~~") && part.endsWith("~~")) return <s key={index}>{part.slice(2, -2)}</s>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index}>{part.slice(1, -1)}</code>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    return <span key={index}>{part}</span>;
  });
}

function renderMarkdown(value: string): ReactNode[] {
  return value.split(/```([\s\S]*?)```/g).map((part, index) =>
    index % 2 === 1
      ? <pre key={index}><code>{part.replace(/^\n|\n$/g, "")}</code></pre>
      : <p key={index}>{renderInlineMarkdown(part)}</p>,
  );
}

function MessageContent({ body }: { body: string }) {
  const { t } = useLanguage();
  const [preview, setPreview] = useState<{
    title?: string | undefined;
    description?: string | undefined;
    image?: string | undefined;
    publisher?: string | undefined;
  } | null>(null);

  const trimmed = body.trim();
  const candidate = /^https?:\/\/\S+$/i.test(trimmed) ? trimmed.replace(/[),.!?]+$/, "") : "";
  let parsed: URL | null = null;
  try {
    if (candidate) parsed = new URL(candidate);
  } catch {
    parsed = null;
  }
  const url = parsed && (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : "";
  const isImage = Boolean(url && /\.(?:png|jpe?g|gif|webp|avif|bmp)(?:$)/i.test(parsed?.pathname ?? ""));

  useEffect(() => {
    if (!url || isImage) {
      setPreview(null);
      return;
    }
    const controller = new AbortController();
    void fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Preview unavailable");
        return response.json() as Promise<{ status?: string; data?: { title?: string | undefined; description?: string | undefined; publisher?: string | undefined; image?: { url?: string } } }>;
      })
      .then((result) => {
        const data = result.data;
        if (result.status === "success" && data) {
          setPreview({
            title: data.title,
            description: data.description,
            publisher: data.publisher,
            image: data.image?.url,
          });
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [url, isImage]);

  if (!url) return <div className="mt-chat-markdown">{renderMarkdown(body)}</div>;
  if (isImage) {
    return (
      <a className="mt-chat-image-link" href={url} target="_blank" rel="noopener noreferrer">
        <img className="mt-chat-image" src={url} alt={t("Shared image")} loading="lazy" />
      </a>
    );
  }

  const hostname = parsed?.hostname.replace(/^www\./, "") ?? url;
  return (
    <a className="mt-link-preview" href={url} target="_blank" rel="noopener noreferrer">
      {preview?.image ? <img className="mt-link-preview-image" src={preview.image} alt="" loading="lazy" /> : null}
      <span className="mt-link-preview-copy">
        <strong>{preview?.title || hostname}</strong>
        {preview?.description ? <span>{preview.description}</span> : null}
        <small>{preview?.publisher || hostname}</small>
      </span>
    </a>
  );
}

import type { EveryoneAction, PersonAction } from "./host";

export function ChatWindow(props: ChatWindowProps) {
  const { view, docked, messages, peers, media } = props;
  const { t, language } = useLanguage();
  const [draft, setDraft] = useState("");
  const [geminiActive, setGeminiActive] = useState(false);
  const [filter, setFilter] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [gifQuery, setGifQuery] = useState("");
  const [gifResults, setGifResults] = useState<Array<{ id: string; title: string; url: string; preview: string }>>([]);
  const [gifLoading, setGifLoading] = useState(false);
  const [gifError, setGifError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [replyingTo, setReplyingTo] = useState<{ author: string; body: string } | null>(null);
  const [pollOpen, setPollOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [whiteboardColor, setWhiteboardColor] = useState<string>(WHITEBOARD_COLORS[1] ?? "#6ee7b7");
  const [whiteboardShape, setWhiteboardShape] = useState<"freehand" | "line" | "rectangle" | "ellipse">("freehand");
  const [whiteboardWidth, setWhiteboardWidth] = useState(5);
  const [whiteboardFillEnabled, setWhiteboardFillEnabled] = useState(false);
  const [whiteboardGridVisible, setWhiteboardGridVisible] = useState(true);
  const [draftStroke, setDraftStroke] = useState<MeshWhiteboardPoint[] | null>(null);
  const [whiteboardTextMode, setWhiteboardTextMode] = useState(false);
  const [whiteboardEraserMode, setWhiteboardEraserMode] = useState(false);
  const [whiteboardTextDraft, setWhiteboardTextDraft] = useState("");
  const [activeDmPeerId, setActiveDmPeerId] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const [sidebarWidth, setSidebarWidth] = useState(() => readWidth("mt_sidebar_width", 300));
  const windowRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [reactingId, setReactingId] = useState<string | null>(null);
  const whiteboardRef = useRef<SVGSVGElement>(null);
  const lastCursorSentAtRef = useRef(0);
  const lastEraserSentAtRef = useRef(0);
  const typingTimerRef = useRef<number | null>(null);
  const connected = peers.filter((peer) => peer.state === "connected");
  const activeDmPeer = connected.find((peer) => peer.id === activeDmPeerId);
  const threadMessages = activeDmPeerId
    ? messages.filter((message) => message.directPeerId === activeDmPeerId)
    : messages.filter((message) => !message.directPeerId);
  const chatOff = !props.isPresenter && (props.blocked("chat_cant_use") || props.blocked(activeDmPeerId ? "chat_cant_privately" : "chat_cant_publicly"));

  useEffect(() => {
    const peerId = props.incomingDm;
    if (!peerId) return;
    props.onIncomingDmHandled();
    // Never move a half-written message to someone else's conversation.
    if (peerId === activeDmPeerId || ((draft.trim() || editingMessageId) && !geminiActive)) return;
    setActiveDmPeerId(peerId);
    setGeminiActive(false);
    setReplyingTo(null);
    windowRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  }, [props.incomingDm]);

  useEffect(() => {
    if (view !== "chat" || !activeDmPeerId) return;
    const count = messages.filter((message) => message.directPeerId === activeDmPeerId && message.isRemote).length;
    props.onMarkDmRead(activeDmPeerId, count);
  }, [activeDmPeerId, messages, props.onMarkDmRead, view]);

  const pinnedMessage = messages.find((message) => message.isPinned && !message.directPeerId && !hiddenIds.includes(message.id));
  const normalizedSearch = searchQuery.trim().toLocaleLowerCase();
  const filteredMessages = normalizedSearch
    ? threadMessages.filter((message) => [message.author, message.body, message.attachmentName ?? ""].some((value) => value.toLocaleLowerCase().includes(normalizedSearch)))
    : threadMessages;

  useEffect(() => () => {
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
  }, []);

  const getWhiteboardPoint = (event: PointerEvent<SVGSVGElement>): MeshWhiteboardPoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1000, ((event.clientX - rect.left) / Math.max(1, rect.width)) * 1000)),
      y: Math.max(0, Math.min(600, ((event.clientY - rect.top) / Math.max(1, rect.height)) * 600)),
    };
  };

  const startWhiteboardDraw = (event: PointerEvent<SVGSVGElement>) => {
    const point = getWhiteboardPoint(event);
    props.onWhiteboardCursor(point.x, point.y, true);
    if (whiteboardEraserMode) {
      props.onEraseWhiteboard(point.x, point.y);
      return;
    }
    if (whiteboardTextMode) {
      if (whiteboardTextDraft.trim()) props.onWhiteboardText(whiteboardTextDraft, whiteboardColor, point);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    setDraftStroke([point]);
  };

  const moveWhiteboardDraw = (event: PointerEvent<SVGSVGElement>) => {
    const point = getWhiteboardPoint(event);
    const now = performance.now();
    if (now - lastCursorSentAtRef.current > 80) {
      props.onWhiteboardCursor(point.x, point.y, true);
      lastCursorSentAtRef.current = now;
    }
    if (whiteboardEraserMode) {
      if (now - lastEraserSentAtRef.current > 70) {
        props.onEraseWhiteboard(point.x, point.y);
        lastEraserSentAtRef.current = now;
      }
      return;
    }
    if (whiteboardTextMode || whiteboardEraserMode || !draftStroke) return;
    setDraftStroke((current) => current ? [...current, point].slice(-120) : null);
  };

  const finishWhiteboardDraw = (event: PointerEvent<SVGSVGElement>) => {
    if (whiteboardTextMode || !draftStroke) return;
    const points = [...draftStroke, getWhiteboardPoint(event)].slice(-120);
    if (points.length > 1) props.onWhiteboardStroke(whiteboardColor, points, whiteboardShape, whiteboardWidth, whiteboardFillEnabled);
    setDraftStroke(null);
  };


  useEffect(() => {
    globalThis.localStorage?.setItem("mt_sidebar_width", String(sidebarWidth));
  }, [sidebarWidth]);

  // Drop the size left by the browser's resize handle when the layout mode changes.
  useLayoutEffect(() => {
    windowRef.current?.style.removeProperty("width");
    windowRef.current?.style.removeProperty("height");
  }, [docked, maximized]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, view]);

  const drag = (event: PointerEvent<HTMLElement>) => {
    if (docked || maximized || (event.target as HTMLElement).closest("button")) return;
    const box = windowRef.current?.getBoundingClientRect();
    if (!box) return;
    const dx = event.clientX - box.left;
    const dy = event.clientY - box.top;
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    target.onpointermove = (move) =>
      setPosition({
        left: clamp(move.clientX - dx, 0, Math.max(0, window.innerWidth - box.width)),
        top: clamp(move.clientY - dy, 0, Math.max(0, window.innerHeight - 60)),
      });
    target.onpointerup = target.onpointercancel = () => {
      target.onpointermove = null;
    };
  };

  const exportWhiteboard = () => {
    const svg = whiteboardRef.current;
    if (!svg) return;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", "1600");
    clone.setAttribute("height", "960");
    const source = new XMLSerializer().serializeToString(clone);
    const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `whiteboard-${new Date().toISOString().slice(0, 10)}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const copyMessage = async (message: ChatMessage) => {
    const content = message.poll
      ? [message.poll.question, ...message.poll.options.map((option, index) => `${index + 1}. ${option}`)].join("\n")
      : message.body || message.gifUrl || message.attachmentName || "";
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(message.id);
      window.setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1_500);
    } catch {
      setCopiedMessageId(null);
    }
  };

  const send = () => {
    if (chatOff) return;
    const body = draft.trim();
    if (!body) return;
    if (editingMessageId) {
      props.onEdit(editingMessageId, body, activeDmPeerId ?? undefined);
      setEditingMessageId(null);
      setDraft("");
      setEmojiOpen(false);
      return;
    }
    props.onSend(body, replyingTo ?? undefined, activeDmPeerId ?? undefined);
    if (activeDmPeerId) props.onTypingChange(activeDmPeerId, false);
    if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = null;
    setDraft("");
    setReplyingTo(null);
    setEmojiOpen(false);
  };

  const searchGifs = async () => {
    const query = gifQuery.trim();
    if (!query) return;
    const appKey = import.meta.env["VITE_KLIPY_APP_KEY"];
    if (!appKey) { setGifError("GIF search is not configured yet."); return; }
    setGifLoading(true); setGifError("");
    try {
      const params = new URLSearchParams({ page: "1", per_page: "16", q: query, customer_id: "mirotalksls", locale: language === "ja" ? "ja_JP" : "en_US", content_filter: "high", format_filter: "gif,webp" });
      const response = await fetch(`https://api.klipy.com/api/v1/${encodeURIComponent(appKey)}/gifs/search?${params}`);
      if (!response.ok) throw new Error("GIF search failed.");
      const payload = await response.json() as { data?: { data?: Array<{ id?: string | number; title?: string | undefined; file?: { [size: string]: { [format: string]: { url?: string } } } }> } };
      const results = (payload.data?.data ?? []).flatMap((item) => {
        const url = item.file?.["hd"]?.["gif"]?.url ?? item.file?.["md"]?.["gif"]?.url ?? item.file?.["sm"]?.["gif"]?.url;
        const preview = item.file?.["sm"]?.["webp"]?.url ?? item.file?.["md"]?.["webp"]?.url ?? url;
        return url && url.startsWith("https://static.klipy.com/") ? [{ id: String(item.id ?? url), title: item.title ?? query, url, preview: preview?.startsWith("https://static.klipy.com/") ? preview : url }] : [];
      });
      setGifResults(results);
      if (results.length === 0) setGifError("No GIFs found.");
    } catch (error) { setGifError(error instanceof Error ? error.message : "GIF search failed."); }
    finally { setGifLoading(false); }
  };


  const save = () => {
    const text = threadMessages
      .map((message) => `[${message.sentAt}] ${message.author}: ${message.body}`)
      .join("\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    link.download = "chat.txt";
    link.click();
    URL.revokeObjectURL(link.href);
    setMenuOpen(false);
  };

  const people = [
    {
      id: "local",
      name: t("{name} (me)", { name: props.displayName.trim() || t("You") }),
      isSpeaking: props.activeSpeakerId === "local",
      avatar: props.profileAvatar ?? null,
      mic: Boolean(media.stream) && media.audioEnabled,
      cam: Boolean(media.stream) && (media.videoEnabled || media.isScreenSharing),
      local: true,
      screenSharing: media.isScreenSharing,
      handRaised: props.handRaised,
      unreadCount: 0,
      quality: undefined,
      rttMs: undefined,
    },
    ...connected.map((peer) => ({
      id: peer.id,
      name: t(peer.name),
      isSpeaking: props.activeSpeakerId === peer.id,
      avatar: peer.avatar ?? null,
      mic: peer.audioEnabled ?? false,
      cam: Boolean(peer.videoEnabled || peer.screenSharing),
      local: false,
      screenSharing: peer.screenSharing ?? false,
      handRaised: peer.handRaised ?? false,
      unreadCount: Math.max(0, messages.filter((message) => message.directPeerId === peer.id && message.isRemote).length - (props.dmReadCounts[peer.id] ?? 0)),
      quality: peer.quality,
      rttMs: peer.rttMs,
    })),
  ].filter((person) => person.name.toLowerCase().includes(filter.trim().toLowerCase()));

  const style: CSSProperties & Record<string, string | number> = {
    "--sidebar-w": `${sidebarWidth}px`,
    "--dock-w": `${props.dockWidth}px`,
    ...(!docked && !maximized && position
      ? { left: position.left, top: position.top, transform: "none" }
      : {}),
  };

  return (
    <section
      ref={windowRef}
      className={cn("mt-msger", docked && "is-docked", maximized && "is-max", `view-${view}`)}
      style={style}
      aria-label={t("Chat and participants")}
    >
      {docked ? (
        <Resizer
          label={t("Resize side panel")}
          className="mt-dock-resizer"
          width={props.dockWidth}
          min={280}
          max={640}
          direction={-1}
          onChange={props.onDockWidthChange}
        />
      ) : null}

      <aside className="mt-sidebar">
        <header className="mt-msger-header" onPointerDown={drag}>
          <h3>{t("Participants ({n})", { n: connected.length + 1 })}</h3>
          {props.isPresenter ? (
            <>
              <button type="button" onClick={props.onRoomSettings} aria-label={t("Room settings")} title={t("Room settings")}><Icon name="shield" /></button>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={t("Everyone")} title={t("Everyone")}><Icon name="more" /></DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="mt-dropdown">
                  <DropdownMenuItem onSelect={() => props.onEveryone("mute")}><Icon name="mic-off" /> {t("Mute everyone")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => props.onEveryone("hide")}><Icon name="video-off" /> {t("Hide everyone")}</DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => props.onEveryone("stopScreen")}><Icon name="screen" /> {t("Stop screen sharing for everyone")}</DropdownMenuItem>
                  <DropdownMenuItem className="mt-host-danger-item" onSelect={() => props.onEveryone("eject")}><Icon name="leave-call" /> {t("Eject everyone")}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : null}
          <button type="button" className="mt-invite" onClick={props.onInvite} aria-label={props.inviteLabel} title={props.inviteLabel}>
            <Icon name="user-plus" /> {props.isPresenter ? null : props.inviteLabel}
          </button>
          <button
            type="button"
            className="mt-narrow-only"
            onClick={() => props.onViewChange("chat")}
            aria-label={t("Back to chat")}
          >
            <Icon name="chat" />
          </button>
          <button
            type="button"
            className="mt-narrow-only"
            onClick={props.onClose}
            aria-label={t("Close panel")}
          >
            <Icon name="close" />
          </button>
        </header>
        <button type="button" className="mt-room-item mt-gemini-item" onClick={() => { setActiveDmPeerId(null); setGeminiActive(true); props.onViewChange("chat"); props.onGeminiClick(); }}>
          <span className="mt-person-avatar mt-gemini-avatar">
            <img src="/google-gemini.svg" alt="" />
          </span>
          <span className="mt-gemini-copy">
            <strong>Gemini</strong>
            <small>{t("Ask anything")}</small>
          </span>
        </button>
        <span className="mt-label">{t("Room chat")}</span>
        <button type="button" className="mt-room-item" onClick={() => { setActiveDmPeerId(null); setGeminiActive(false); props.onViewChange("chat"); }}>
          <span className="mt-person-avatar">
            <Icon name="chat" />
          </span>
          <span>
            <strong>{t("Room chat")}</strong>
            <small>{t("Message everyone")}</small>
          </span>
        </button>
        <span className="mt-label">{t("Participants")}</span>
        <label className="mt-search">
          <Icon name="search" />
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={t("Filter participants")}
          />
        </label>
        <ul>
          {people.map((person) => (
            <li key={person.id}>
              <span
                className="mt-person-avatar"
                style={!person.avatar ? getAvatarStyle(person.name) : undefined}
              >
                {person.avatar ? <img src={person.avatar} alt="" /> : getAvatarInitials(person.name)}
              </span>
              <span className="mt-person-name">{props.presenters.includes(person.local ? props.selfId : person.id) ? <span className="mt-crown" title={t("Presenter")}><Icon name="crown" /></span> : null}{person.name}{person.handRaised ? <span className="mt-hand-raised-inline" title={t("Raised hand")}> <Icon name="hand" /></span> : null}{person.isSpeaking ? <span className="mt-speaking-inline"> {t("Speaking")}</span> : null}</span>
              <>
            <Icon name={person.mic ? "mic" : "mic-off"} className={cn(!person.mic && "is-off")} />
            <Icon name={person.cam ? "video" : "video-off"} className={cn(!person.cam && "is-off")} />
            {!person.local ? (
              <>
                {person.screenSharing ? <small>{t("Sharing screen")}</small> : null}
                <small className={cn("mt-peer-quality", person.quality ? `is-${person.quality}` : "is-unknown")} title={person.rttMs !== undefined ? t("Round-trip time: {n} ms", { n: person.rttMs }) : t("Connection quality is being measured")}>{t(person.quality === "good" ? "Good" : person.quality === "fair" ? "Fair" : person.quality === "poor" ? "Unstable" : "Measuring")}{person.rttMs !== undefined ? ` · ${person.rttMs}ms` : ""}</small>
              </>
            ) : null}
          </>
              {!person.local ? (
                <button type="button" className="mt-dm-open" onClick={() => { setActiveDmPeerId(person.id); setGeminiActive(false); props.onViewChange("chat"); }} aria-label={t("Message {name}", { name: person.name })} title={t("Direct message")}>
                  <Icon name="message" />
                  {person.unreadCount > 0 ? <span className="mt-dm-unread">{person.unreadCount > 99 ? "99+" : person.unreadCount}</span> : null}
                </button>
              ) : null}
              {!person.local && props.isPresenter ? (
                <DropdownMenu>
                  <DropdownMenuTrigger className="mt-person-menu" aria-label={t("Manage {name}", { name: person.name })}><Icon name="more" /></DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="mt-dropdown">
                    <DropdownMenuItem disabled={!person.mic} onSelect={() => props.onPersonAction(person.id, person.name, "mute")}><Icon name="mic-off" /> {t("Mute")}</DropdownMenuItem>
                    <DropdownMenuItem disabled={!person.cam} onSelect={() => props.onPersonAction(person.id, person.name, "hide")}><Icon name="video-off" /> {t("Hide")}</DropdownMenuItem>
                    {person.screenSharing ? <DropdownMenuItem onSelect={() => props.onPersonAction(person.id, person.name, "stopScreen")}><Icon name="screen" /> {t("Stop screen sharing")}</DropdownMenuItem> : null}
                    {!props.presenters.includes(person.id) ? <DropdownMenuItem onSelect={() => props.onPersonAction(person.id, person.name, "makePresenter")}><Icon name="crown" /> {t("Make presenter")}</DropdownMenuItem> : null}
                    {props.granted.includes(person.id) ? <DropdownMenuItem onSelect={() => props.onPersonAction(person.id, person.name, "removePresenter")}><Icon name="crown" /> {t("Remove presenter role")}</DropdownMenuItem> : null}
                    <DropdownMenuItem className="mt-host-danger-item" onSelect={() => props.onPersonAction(person.id, person.name, "eject")}><Icon name="user-x" /> {t("Eject participant")}</DropdownMenuItem>
                    <DropdownMenuItem className="mt-host-danger-item" onSelect={() => props.onPersonAction(person.id, person.name, "ban")}><Icon name="ban" /> {t("Ban participant")}</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </li>
          ))}
        </ul>
        {connected.length === 0 ? (
          <p className="mt-hint">{t("Share the invite link to add people.")}</p>
        ) : null}
      </aside>

      <Resizer
        label={t("Resize participants list")}
        className="mt-split-resizer"
        width={sidebarWidth}
        min={220}
        max={480}
        direction={1}
        onChange={setSidebarWidth}
      />

      <div className="mt-chat">
        {geminiActive ? (
          <GeminiAssistant inline onClose={() => setGeminiActive(false)} />
        ) : view === "whiteboard" ? (
          <section className="mt-whiteboard-panel">
            <header className="mt-msger-header">
              <div><span className="mt-label">{t("Collaboration")}</span><h3>{t("Shared whiteboard")}</h3></div>
              <div className="mt-whiteboard-header-actions">
                <button type="button" onClick={exportWhiteboard} title={t("Save as SVG")} aria-label={t("Save as SVG")}><Icon name="download" /></button>
                <button type="button" onClick={props.onUndoWhiteboard} title={t("Undo my last stroke")} aria-label={t("Undo my last stroke")}><Icon name="undo" /></button>
                <button type="button" onClick={() => { if (window.confirm(t("Clear the whiteboard for everyone?"))) props.onClearWhiteboard(); }} title={t("Clear board")} aria-label={t("Clear board")}><Icon name="trash" /></button>
                <button type="button" className="mt-narrow-only" onClick={() => props.onViewChange("people")} aria-label={t("Show participants")}><Icon name="users" /></button>
              </div>
            </header>
            <div className="mt-whiteboard-tools">
              {([
                { value: "freehand", label: "Pen", icon: "pencil" },
                { value: "line", label: "Line", icon: "line" },
                { value: "rectangle", label: "Rectangle", icon: "square" },
                { value: "ellipse", label: "Ellipse", icon: "circle" },
              ] as const).map((tool) => (
                <button type="button" key={tool.value} className={cn("mt-whiteboard-shape", whiteboardShape === tool.value && !whiteboardTextMode && "is-active")} onClick={() => { setWhiteboardShape(tool.value); setWhiteboardTextMode(false); setWhiteboardEraserMode(false); }}><Icon name={tool.icon} /> {t(tool.label)}</button>
              ))}
              <button type="button" className={cn("mt-whiteboard-shape", whiteboardEraserMode && "is-active")} onClick={() => { setWhiteboardEraserMode((value) => !value); setWhiteboardTextMode(false); }} aria-pressed={whiteboardEraserMode} title={t("Eraser")}><Icon name="eraser" /> {t("Eraser")}</button>
              <button type="button" className={cn("mt-whiteboard-text-toggle", whiteboardTextMode && "is-active")} onClick={() => { setWhiteboardTextMode((value) => !value); setWhiteboardEraserMode(false); }} aria-pressed={whiteboardTextMode} title={t("Place text")} aria-label={t("Place text")}><Icon name="text" /></button>
              {whiteboardTextMode ? <input className="mt-whiteboard-text-input" value={whiteboardTextDraft} maxLength={200} onChange={(event) => setWhiteboardTextDraft(event.target.value)} placeholder={t("Text to place...")} aria-label={t("Text to place...")} /> : null}
              <span>{t("Width")}</span>
              {[2, 5, 8, 12].map((width) => <button type="button" key={width} className={cn("mt-whiteboard-shape", whiteboardWidth === width && "is-active")} onClick={() => setWhiteboardWidth(width)}>{width}px</button>)}
              <button type="button" className={cn("mt-whiteboard-shape", whiteboardGridVisible && "is-active")} onClick={() => setWhiteboardGridVisible((value) => !value)} title={t("Toggle grid")}><Icon name="grid" /> {t("Grid")}</button>
              <label className="mt-whiteboard-fill-toggle"><input type="checkbox" checked={whiteboardFillEnabled} onChange={(event) => setWhiteboardFillEnabled(event.target.checked)} /> <Icon name="fill" /> {t("Fill")}</label>
              <span>{t("Pen color")}</span>
              {WHITEBOARD_COLORS.map((color) => (
                <button type="button" key={color} className={cn("mt-whiteboard-color", whiteboardColor === color && "is-selected")} style={{ background: color }} onClick={() => setWhiteboardColor(color)} aria-label={`${t("Pen color")} ${color}`} aria-pressed={whiteboardColor === color} />
              ))}
            </div>
            <svg ref={whiteboardRef} className="mt-whiteboard-canvas" viewBox="0 0 1000 600" preserveAspectRatio="none" onPointerDown={startWhiteboardDraw} onPointerMove={moveWhiteboardDraw} onPointerUp={finishWhiteboardDraw} onPointerCancel={() => setDraftStroke(null)} onPointerLeave={() => props.onWhiteboardCursor(0, 0, false)} aria-label={t("Shared whiteboard drawing area")}>
              <defs>
                <pattern id="mt-whiteboard-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path d="M 32 0 L 0 0 0 32" fill="none" stroke="#ffffff12" strokeWidth="1" />
                </pattern>
              </defs>
              <rect x="0" y="0" width="1000" height="600" fill="#111216" />
              {whiteboardGridVisible ? <rect x="0" y="0" width="1000" height="600" fill="url(#mt-whiteboard-grid)" /> : null}
              {props.whiteboardStrokes.map((stroke) => {
                const start = stroke.points[0] ?? { x: 0, y: 0 };
                const end = stroke.points[stroke.points.length - 1] ?? start;
                if (stroke.text) return <text key={stroke.id} x={start.x} y={start.y} fill={stroke.color} fontSize="28" fontWeight="600" fontFamily="Arial, sans-serif">{stroke.text}</text>;
                if (stroke.shape === "line") return <line key={stroke.id} x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={stroke.color} strokeWidth={stroke.width ?? 5} strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
                if (stroke.shape === "rectangle") return <rect key={stroke.id} x={Math.min(start.x, end.x)} y={Math.min(start.y, end.y)} width={Math.abs(end.x - start.x)} height={Math.abs(end.y - start.y)} fill={stroke.fill ? stroke.color : "none"} fillOpacity={stroke.fill ? 0.22 : 1} stroke={stroke.color} strokeWidth={stroke.width ?? 5} vectorEffect="non-scaling-stroke" />;
                if (stroke.shape === "ellipse") return <ellipse key={stroke.id} cx={(start.x + end.x) / 2} cy={(start.y + end.y) / 2} rx={Math.abs(end.x - start.x) / 2} ry={Math.abs(end.y - start.y) / 2} fill={stroke.fill ? stroke.color : "none"} fillOpacity={stroke.fill ? 0.22 : 1} stroke={stroke.color} strokeWidth={stroke.width ?? 5} vectorEffect="non-scaling-stroke" />;
                return <polyline key={stroke.id} points={stroke.points.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke={stroke.color} strokeWidth={stroke.width ?? 5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />;
              })}
              {draftStroke ? (() => {
                const start = draftStroke[0] ?? { x: 0, y: 0 };
                const end = draftStroke[draftStroke.length - 1] ?? start;
                if (whiteboardShape === "line") return <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={whiteboardColor} strokeWidth={whiteboardWidth} strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
                if (whiteboardShape === "rectangle") return <rect x={Math.min(start.x, end.x)} y={Math.min(start.y, end.y)} width={Math.abs(end.x - start.x)} height={Math.abs(end.y - start.y)} fill={whiteboardFillEnabled ? whiteboardColor : "none"} fillOpacity={whiteboardFillEnabled ? 0.22 : 1} stroke={whiteboardColor} strokeWidth={whiteboardWidth} vectorEffect="non-scaling-stroke" />;
                if (whiteboardShape === "ellipse") return <ellipse cx={(start.x + end.x) / 2} cy={(start.y + end.y) / 2} rx={Math.abs(end.x - start.x) / 2} ry={Math.abs(end.y - start.y) / 2} fill={whiteboardFillEnabled ? whiteboardColor : "none"} fillOpacity={whiteboardFillEnabled ? 0.22 : 1} stroke={whiteboardColor} strokeWidth={whiteboardWidth} vectorEffect="non-scaling-stroke" />;
                return <polyline points={draftStroke.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke={whiteboardColor} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />;
              })() : null}
              {props.whiteboardCursors.map((cursor) => {
                const peerName = peers.find((peer) => peer.id === cursor.peerId)?.name ?? t("Participant");
                return (
                  <g key={cursor.peerId} className="mt-whiteboard-remote-cursor">
                    <circle cx={cursor.x} cy={cursor.y} r="8" fill="#6ee7b7" stroke="#111216" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                    <text x={cursor.x + 14} y={cursor.y - 12} fill="#d1fae5" fontSize="18" fontWeight="600" stroke="#111216" strokeWidth="4" paintOrder="stroke">{peerName}</text>
                  </g>
                );
              })}
            </svg>
            <footer>{t("Drawings are shared with connected participants in real time.")}</footer>
          </section>
        
        ) : (
          <>
        <header className="mt-msger-header" onPointerDown={drag}>
          <div>
            <span className="mt-label">{t("Chat")}</span>
            <h3>{activeDmPeerId ? activeDmPeer?.name ?? t("Direct message") : t("Everyone")}</h3>
            {activeDmPeer?.isTyping ? <small className="mt-typing-indicator">{t("Typing...")}</small> : null}
          </div>
          {activeDmPeerId ? (
            <button type="button" className="mt-dm-back" onClick={() => setActiveDmPeerId(null)} aria-label={t("Back to room chat")} title={t("Back to room chat")}><Icon name="arrow-left" /></button>
          ) : null}
          <button
            type="button"
            className="mt-narrow-only"
            onClick={() => props.onViewChange("people")}
            aria-label={t("Show participants")}
          >
            <Icon name="users" />
          </button>
          <button
            type="button"
            className="mt-wide-only"
            onClick={() => {
              setMaximized(false);
              props.onDockedChange(!docked);
            }}
            aria-label={t(docked ? "Unpin chat" : "Pin chat to the side")}
            aria-pressed={docked}
          >
            <Icon name="pin" />
          </button>
          {!docked ? (
            <button
              type="button"
              className="mt-wide-only"
              onClick={() => setMaximized((value) => !value)}
              aria-label={t(maximized ? "Restore chat size" : "Maximize chat")}
            >
              <Icon name={maximized ? "restore" : "maximize"} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => { setSearchOpen((value) => !value); setSearchQuery(""); }}
            aria-label={t("Search messages")}
            aria-expanded={searchOpen}
          >
            <Icon name="search" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label={t("Chat options")}
            aria-expanded={menuOpen}
          >
            <Icon name="more" />
          </button>
          <button type="button" onClick={props.onClose} aria-label={t("Close chat")}>
            <Icon name="close" />
          </button>
          {menuOpen ? (
            <div className="mt-menu">
              <button type="button" onClick={save} disabled={threadMessages.length === 0}>
                <Icon name="save" /> {t("Save all messages")}
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={messages.length === 0}
                onClick={() => {
                  props.onClear();
                  setMenuOpen(false);
                }}
              >
                <Icon name="trash" /> {t("Clear all messages")}
              </button>
            </div>
          ) : null}
        </header>

        {searchOpen ? (
          <div className="mt-chat-search">
            <Icon name="search" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={t("Search messages")}
              aria-label={t("Search messages")}
            />
            {searchQuery ? <small>{t("{n} results", { n: filteredMessages.length })}</small> : null}
            <button type="button" onClick={() => { setSearchOpen(false); setSearchQuery(""); }} aria-label={t("Close search")}><Icon name="close" /></button>
          </div>
        ) : null}
        {!activeDmPeerId && pinnedMessage ? (
          <div className="mt-pinned-banner">
            <Icon name="pin" />
            <div><strong>{t("Pinned message")}</strong><span>{pinnedMessage.body || pinnedMessage.attachmentName || t("Attachment")}</span></div>
            <button type="button" onClick={() => props.onPin(pinnedMessage.id, false)} aria-label={t("Unpin message")} title={t("Unpin message")}><Icon name="close" /></button>
          </div>
        ) : null}
        <div ref={listRef} className="mt-messages" aria-live="polite">
          {threadMessages.length === 0 ? (
            <div className="mt-empty">
              <Icon name="chat" />
              <h5>{t("Start Conversation")}</h5>
              <p>{t("There are no messages here yet. Start a conversation by sending a message.")}</p>
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="mt-empty"><Icon name="search" /><h5>{t("Not found")}</h5><p>{t("No messages match your search.")}</p></div>
          ) : (
            filteredMessages.filter((message) => !hiddenIds.includes(message.id)).map((message) => (
              <article key={message.id} className={message.isRemote ? "mt-m" : "mt-m is-mine"}>
                <div className="mt-m-head">
                  <strong>{message.author}</strong><time>{message.sentAt}</time>
                  {message.editedAt ? <small>{t("Edited")}</small> : null}
                  {message.isPinned ? <Icon name="pin" /> : null}
                  {!message.isRemote && message.directPeerId ? <small>{t(message.receiptStatus === "read" ? "Read" : message.receiptStatus === "delivered" ? "Delivered" : "Sent")}</small> : null}
                </div>
                <div className="mt-m-row">
                  <div className="mt-bubble">
                  {message.replyTo ? <blockquote className="mt-chat-reply-reference"><strong>{message.replyTo.author}</strong><span>{message.replyTo.body}</span></blockquote> : null}
                  {message.poll ? (
                    <div className="mt-poll-card">
                      <strong className="mt-poll-question">{message.poll.question}</strong>
                      {message.poll.options.map((option, index) => {
                        const count = message.poll?.votes.filter((vote) => vote.optionIndex === index).length ?? 0;
                        const total = message.poll?.votes.length ?? 0;
                        const selected = message.poll?.votes.some((vote) => vote.peerId === "local" && vote.optionIndex === index) ?? false;
                        const percent = total > 0 ? Math.round((count / total) * 100) : 0;
                        return (
                          <button type="button" key={index} className={cn("mt-poll-option", selected && "is-selected")} onClick={() => props.onVotePoll(message.id, index)} aria-pressed={selected}>
                            <span className="mt-poll-option-label">{option}</span>
                            <span className="mt-poll-meter"><span style={{ width: `${percent}%` }} /></span>
                            <small>{t("{n} votes", { n: count })} · {percent}%</small>
                          </button>
                        );
                      })}
                      <small className="mt-poll-total">{t("{n} votes", { n: message.poll.votes.length })}</small>
                    </div>
                  ) : null}
                  {message.gifUrl ? <img className="mt-chat-gif" src={message.gifUrl} alt={message.body || "GIF"} loading="lazy" /> : null}
                  {message.attachmentUrl ? <a className="mt-chat-file" href={message.attachmentUrl} download={message.attachmentName || "shared-file"}><Icon name="file-download" /> <span>{message.attachmentName}</span><small>{message.attachmentSize ? `${(message.attachmentSize / 1024).toFixed(1)} KB` : ""}</small></a> : null}
                  {!message.poll && !message.gifUrl && !message.attachmentUrl && message.body ? <MessageContent body={message.body} /> : null}
                  </div>
                  <div className="mt-m-actions">
                    <button type="button" onClick={() => void copyMessage(message)} aria-label={t("Copy message")} title={t("Copy message")}><Icon name={copiedMessageId === message.id ? "check" : "copy"} /></button>
                    <button type="button" onClick={() => setReplyingTo({ author: message.author, body: message.body || message.attachmentName || t("Media") })} aria-label={t("Reply to {name}", { name: message.author })} title={t("Reply to {name}", { name: message.author })}><Icon name="reply" /></button>
                    {!message.directPeerId ? <button type="button" className={cn(message.isPinned && "is-on")} onClick={() => props.onPin(message.id, !message.isPinned)} aria-label={t(message.isPinned ? "Unpin message" : "Pin message")} title={t(message.isPinned ? "Unpin message" : "Pin message")}><Icon name="pin" /></button> : null}
                    <DropdownMenu onOpenChange={() => setReactingId(null)}>
                      <DropdownMenuTrigger aria-label={t("More")}><span aria-hidden="true">⋮</span></DropdownMenuTrigger>
                      <DropdownMenuContent align={message.isRemote ? "start" : "end"} className="mt-board-menu">
                        <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setReactingId((id) => id === message.id ? null : message.id); }}><Icon name="smile" /> {t("Reaction")}</DropdownMenuItem>
                        {reactingId === message.id ? <div className="mt-m-emojis">{REACTION_EMOJIS.map((emoji) => <DropdownMenuItem key={emoji} aria-label={t(REACTION_ICONS[emoji]?.[1] ?? emoji)} title={t(REACTION_ICONS[emoji]?.[1] ?? emoji)} onSelect={() => props.onReact(message.id, emoji, message.directPeerId)}><Icon name={REACTION_ICONS[emoji]?.[0] ?? "smile"} /></DropdownMenuItem>)}</div> : null}
                        {!message.isRemote && message.body && !message.poll && !message.gifUrl && !message.attachmentUrl ? <DropdownMenuItem onSelect={() => { setEditingMessageId(message.id); setDraft(message.body); setReplyingTo(null); }}><Icon name="pencil" /> {t("Edit message")}</DropdownMenuItem> : null}
                        <DropdownMenuItem onSelect={() => setHiddenIds((ids) => [...ids, message.id])}><Icon name="close" /> {t("Delete for me")}</DropdownMenuItem>
                        {!message.isRemote ? <DropdownMenuItem onSelect={() => { if (window.confirm(t("Delete this message for everyone?"))) { props.onDelete(message.id, message.directPeerId); if (editingMessageId === message.id) { setEditingMessageId(null); setDraft(""); } } }}><Icon name="trash" /> {t("Delete for everyone")}</DropdownMenuItem> : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                {message.reactions?.length ? <div className="mt-m-reactions">{REACTION_EMOJIS.map((emoji) => { const count = message.reactions?.filter((r) => r.emoji === emoji).length ?? 0; return count ? <button type="button" key={emoji} className={cn(message.reactions?.some((r) => r.peerId === "local" && r.emoji === emoji) && "is-on")} onClick={() => props.onReact(message.id, emoji, message.directPeerId)} aria-label={`${t(REACTION_ICONS[emoji]?.[1] ?? emoji)} (${count})`}><Icon name={REACTION_ICONS[emoji]?.[0] ?? "smile"} /> {count}</button> : null; })}</div> : null}
              </article>
            ))
          )}
        </div>

        {gifOpen ? (
          <div className="mt-gif-picker">
            <form onSubmit={(event) => { event.preventDefault(); void searchGifs(); }}>
              <input value={gifQuery} onChange={(event) => setGifQuery(event.target.value)} placeholder={t("Search GIFs...")} aria-label={t("Search GIFs...")} />
              <button type="submit" disabled={gifLoading || !gifQuery.trim()}><Icon name="search" /> {gifLoading ? t("Searching...") : t("Search")}</button>
            </form>
            {gifError ? <p className="mt-gif-error">{t(gifError)}</p> : null}
            <div className="mt-gif-results">{gifResults.map((gif) => <button type="button" key={gif.id} onClick={() => { props.onSendGif(gif.url, gif.title, activeDmPeerId ?? undefined); setGifOpen(false); }}><img src={gif.preview} alt={gif.title} loading="lazy" /></button>)}</div>
            <small>Powered by KLIPY</small>
          </div>
        ) : null}
        {emojiOpen ? (
          <div className="mt-emojis">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => setDraft((value) => (value + emoji).slice(0, 1000))}
              >
                {emoji}
              </button>
            ))}
          </div>
        ) : null}
        {pollOpen ? (
          <div className="mt-poll-builder">
            <strong><Icon name="poll" /> {t("Create a poll")}</strong>
            <input value={pollQuestion} maxLength={200} onChange={(event) => setPollQuestion(event.target.value)} placeholder={t("Ask a question...")} aria-label={t("Ask a question...")} />
            {pollOptions.map((option, index) => (
              <div key={index} className="mt-poll-builder-option">
                <input value={option} maxLength={80} onChange={(event) => setPollOptions((items) => items.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder={t("Option {n}", { n: index + 1 })} aria-label={t("Option {n}", { n: index + 1 })} />
                {pollOptions.length > 2 ? <button type="button" onClick={() => setPollOptions((items) => items.filter((_, itemIndex) => itemIndex !== index))} aria-label={t("Remove option")}><Icon name="close" /></button> : null}
              </div>
            ))}
            <div className="mt-poll-builder-actions">
              <button type="button" disabled={pollOptions.length >= 4} onClick={() => setPollOptions((items) => [...items, ""])}><Icon name="plus" /> {t("Add option")}</button>
              <button type="button" className="is-primary" disabled={!pollQuestion.trim() || pollOptions.filter((item) => item.trim()).length < 2} onClick={() => { props.onCreatePoll(pollQuestion, pollOptions.filter((item) => item.trim())); setPollOpen(false); setPollQuestion(""); setPollOptions(["", ""]); }}><Icon name="send" /> {t("Send poll")}</button>
              <button type="button" onClick={() => setPollOpen(false)}><Icon name="close" /> {t("Cancel")}</button>
            </div>
          </div>
        ) : null}
        {editingMessageId ? (
          <div className="mt-chat-editing">
            <strong>{t("Editing message")}</strong>
            <button type="button" onClick={() => { setEditingMessageId(null); setDraft(""); }} aria-label={t("Cancel edit")}><Icon name="close" /></button>
          </div>
        ) : null}
        {replyingTo ? (
          <div className="mt-chat-replying">
            <div><strong>{t("Reply to {name}", { name: replyingTo.author })}</strong><span>{replyingTo.body}</span></div>
            <button type="button" onClick={() => setReplyingTo(null)} aria-label={t("Cancel reply")}><Icon name="close" /></button>
          </div>
        ) : null}
        {props.fileTransferProgress !== undefined && props.fileTransferProgress !== null ? (
          <div className="mt-file-progress" role="status" aria-live="polite">
            <div><span>{t(props.fileTransferProgress >= 100 ? "File sent" : "Sending file...")}</span><strong>{props.fileTransferProgress}%</strong></div>
            <progress value={props.fileTransferProgress} max={100} />
          </div>
        ) : null}
        <div className="mt-composer">
          <input ref={fileInputRef} type="file" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) props.onSendFile(file, activeDmPeerId ?? undefined); event.target.value = ""; }} />
          <textarea
            rows={1}
            value={draft}
            maxLength={1000}
            disabled={chatOff}
            placeholder={t(chatOff ? "The presenter has turned off chat" : "Write a message...")}
            aria-label={t("Chat message")}
            onChange={(event) => {
              const value = event.target.value;
              setDraft(value);
              if (activeDmPeerId) {
                props.onTypingChange(activeDmPeerId, true);
                if (typingTimerRef.current !== null) window.clearTimeout(typingTimerRef.current);
                typingTimerRef.current = window.setTimeout(() => {
                  props.onTypingChange(activeDmPeerId, false);
                  typingTimerRef.current = null;
                }, 1_700);
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
          />
          <button type="button" className="mt-attach-button" disabled={chatOff} onClick={() => setGifOpen((value) => !value)} aria-label={t("GIF")} aria-expanded={gifOpen}><Icon name="gif" /></button>
          {!activeDmPeerId && !(!props.isPresenter && (chatOff || props.blocked("polls_cant_use") || props.blocked("polls_cant_create"))) ? <button type="button" className="mt-attach-button" onClick={() => setPollOpen((value) => !value)} aria-label={t("Create a poll")} title={t("Create a poll")} aria-expanded={pollOpen}><Icon name="poll" /></button> : null}
          <button type="button" className="mt-attach-button" disabled={chatOff || (!props.isPresenter && props.blocked("files_cant_share"))} onClick={() => fileInputRef.current?.click()} aria-label={t("Share file")} title={t(activeDmPeerId ? "Send a file privately" : "Share file")}><Icon name="paperclip" /></button>
          <button
            type="button"
            onClick={() => setEmojiOpen((value) => !value)}
            aria-label={t("Emoji")}
            aria-expanded={emojiOpen}
          >
            <Icon name="smile" />
          </button>
          <button
            type="button"
            className="mt-send"
            onClick={send}
            disabled={!draft.trim()}
            aria-label={t("Send message")}
          >
            <Icon name="send" />
          </button>
        </div>
          </>
        )}
      </div>
    </section>
  );
}
