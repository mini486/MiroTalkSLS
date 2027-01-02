import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocalMedia, type LocalMediaController } from "@/hooks/use-local-media";
import { createDefaultSettings, type AppSettings } from "@/lib/settings";
import { normalizeRoomCode } from "@/lib/room-code";
import { WebTorrentMesh, type MeshFileMessage, type MeshPeer, type RoomMessage, type RoomState, type MeshReaction, type MeshPoll, type MeshPollVote, type MeshSharedNotes, type MeshMessageReceipt, type MeshPinEvent, type MeshMessageEdit, type MeshMessageDelete, type MeshWhiteboardStroke, type MeshWhiteboardPoint, type MeshWhiteboardCursor } from "@/lib/signaling/webtorrent-mesh";
import { cn } from "@/lib/utils";
import { ChatWindow, readWidth, type ChatMessage, type ChatPoll, type ChatView } from "./chat-window";
import { currentDeviceId, deviceLabels, deviceList } from "./device-select";
import { ConnectionBanner, readRejoin, REJOIN_KEY } from "./connection-banner";
import { Icon } from "./icon";
import { AccessScreen, ConfirmDialog, EMPTY_ROOM, HostDialog, LobbyPanel, peerUuid, type Access, type Confirm, type EveryoneAction, type PersonAction } from "./host";
import { InviteDialog } from "./invite-dialog";
import { LoadingScreen } from "./loading-screen";
import { PreCall } from "./pre-call";
import { SettingsDialog, type SettingsTab } from "./settings-dialog";
import { VideoGrid } from "./video-grid";
import { useLanguage } from "@/lib/language";

function DeviceMenu({
  media,
  kind,
  onAudioSettings,
}: {
  media: LocalMediaController;
  kind: "audio" | "video";
  onAudioSettings?: () => void;
}) {
  const { t } = useLanguage();
  const list = deviceList(media, kind);
  const labels = deviceLabels(kind);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="mt-chevron" aria-label={t(labels.select)}>
        <Icon name="chevron-up" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" sideOffset={12} className="mt-dropdown">
        {list.length === 0 ? (
          <DropdownMenuItem disabled>{t(labels.none)}</DropdownMenuItem>
        ) : null}
        {list.map((device, index) => (
          <DropdownMenuItem
            key={device.deviceId}
            disabled={media.isScreenSharing}
            onSelect={() => void media.selectDevice(kind, device.deviceId)}
          >
            <Icon
              name="check"
              className={cn(currentDeviceId(media, kind) !== device.deviceId && "invisible")}
            />
            {device.label || t(labels.numbered, { n: index + 1 })}
          </DropdownMenuItem>
        ))}
        {onAudioSettings ? (
          <DropdownMenuItem onSelect={onAudioSettings}>
            <Icon name="sliders" />
            {t("Audio settings")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MeetingRoom({ roomId }: { roomId: string }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const roomCode = normalizeRoomCode(roomId);
  // Set just before the reload that follows a lost connection, so we come back into the meeting.
  const [rejoin] = useState(() => readRejoin(roomCode));
  const media = useLocalMedia(rejoin ?? undefined);
  const [stage, setStage] = useState<"precall" | "meeting">(rejoin ? "meeting" : "precall");
  const [displayName, setDisplayName] = useState(
    () => globalThis.localStorage?.getItem("peer_name") ?? "",
  );
  const [profileAvatar, setProfileAvatar] = useState<string | null>(
    () => globalThis.localStorage?.getItem("mt_profile_avatar") ?? null,
  );
  const [settings, setSettings] = useState<AppSettings>(() => createDefaultSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  // The sender of a direct message that just arrived; the chat window opens that conversation.
  const [incomingDm, setIncomingDm] = useState<string | null>(null);
  const showIncomingDm = (peerId: string) => {
    setIncomingDm(peerId);
    setPanelOpen(true);
    setView("chat");
  };
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("signaling");
  const [view, setView] = useState<ChatView>("chat");
  const [panelOpen, setPanelOpen] = useState(false);
  const [docked, setDocked] = useState(false);
  const [dockWidth, setDockWidth] = useState(() => readWidth("mt_dock_width", 360));
  const [readCount, setReadCount] = useState(0);
  const [dmReadCounts, setDmReadCounts] = useState<Record<string, number>>({});
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [fileTransferProgress, setFileTransferProgress] = useState<number | null>(null);
  const [peers, setPeers] = useState<MeshPeer[]>([]);
  const [signalingStatus, setSignalingStatus] = useState("Not connected");
  const [copied, setCopied] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [sharedNotes, setSharedNotes] = useState<MeshSharedNotes>({ content: "", updatedAt: 0 });
  const [whiteboardStrokes, setWhiteboardStrokes] = useState<MeshWhiteboardStroke[]>([]);
  const [activeSpeakerId, setActiveSpeakerId] = useState<string | null>(null);
  const [whiteboardCursors, setWhiteboardCursors] = useState<MeshWhiteboardCursor[]>([]);
  const meshRef = useRef<WebTorrentMesh | null>(null);

  // Presenter role and room security, as told by the signaling server.
  const [room, setRoom] = useState<RoomState>(EMPTY_ROOM);
  const [selfId, setSelfId] = useState("");
  const [access, setAccess] = useState<Access>("ok");
  const [accessDetail, setAccessDetail] = useState("");
  const [lobby, setLobby] = useState<Array<{ id: string; name: string }>>([]);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [hostOpen, setHostOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const isPresenter = room.presenters.includes(selfId);
  const blocked = (rule: string) => !isPresenter && room.rules.includes(rule);
  const roomRef = useRef(room);
  roomRef.current = room;
  /** A rule also applies to what arrives from guests, in case their page ignores it. */
  const fromBlockedGuest = (peerId: string, ...rules: string[]) =>
    !roomRef.current.presenters.includes(peerId) && rules.some((rule) => roomRef.current.rules.includes(rule));
  const sendRoom = (message: Record<string, unknown>) => meshRef.current?.sendRoom(message);
  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice((current) => (current === text ? "" : current)), 4000);
  };
  const mediaRef = useRef(media);
  mediaRef.current = media;
  const onRoomRef = useRef<(message: RoomMessage) => void>(() => undefined);
  onRoomRef.current = (message) => {
    const current = mediaRef.current;
    if (message.state) {
      // The ref is read by incoming data before the next render.
      roomRef.current = message.state;
      setRoom(message.state);
    }
    if (message.type === "welcome") {
      const id = meshRef.current?.id ?? "";
      setSelfId(id);
      setAccess("ok");
      setAccessDetail("");
      if (message.state && !message.state.presenters.includes(id)) {
        if (message.state.rules.includes("audio_start_muted") && current.audioEnabled) current.toggleAudio();
        if (message.state.rules.includes("video_start_hidden") && current.videoEnabled) current.toggleVideo();
      }
    } else if (message.type === "lobbyList") {
      setLobby(message.peers ?? []);
    } else if (message.type === "command") {
      const name = message.by ?? "";
      if (message.command === "mute" && current.audioEnabled) current.toggleAudio();
      if (message.command === "hide" && current.videoEnabled) current.toggleVideo();
      if (message.command === "stopScreen" && current.isScreenSharing) current.stopScreenShare();
      showNotice(t(message.command === "mute" ? "{name} muted you" : message.command === "hide" ? "{name} turned off your camera" : "{name} stopped your screen sharing", { name }));
    } else if (message.type === "ejected") {
      meshRef.current?.disconnect();
      meshRef.current = null;
      current.stopPreview();
      setPeers([]);
      setAccess("ejected");
      setAccessDetail([message.by, message.reason].filter(Boolean).join(": "));
    } else if (message.type === "password") {
      setAccess("password");
      setAccessDetail(message.wrong ? "Wrong password" : "");
    } else if (message.type === "waiting" || message.type === "locked" || message.type === "banned" || message.type === "rejected") {
      setAccess(message.type);
    }
  };

  // A rule switched on ends what a guest is already doing (camera and mic stay, as in MiroTalk).
  const screenBlocked = blocked("screen_cant_share");
  const handBlocked = blocked("hand_cant_raise");
  useEffect(() => {
    if (screenBlocked && media.isScreenSharing) media.stopScreenShare();
  }, [screenBlocked, media.isScreenSharing]);

  const streamRef = useRef(media.stream);
  streamRef.current = media.stream;
  const chatVisible = panelOpen && view === "chat";

  useEffect(() => {
    meshRef.current?.setLowBandwidth(media.lowBandwidthEnabled);
  }, [media.lowBandwidthEnabled]);

  useEffect(() => {
    meshRef.current?.setLocalStream(media.stream);
    meshRef.current?.setMediaStatus(
      Boolean(media.stream) && media.audioEnabled,
      Boolean(media.stream) && media.videoEnabled,
      media.isScreenSharing,
    );
  }, [media.stream, media.audioEnabled, media.videoEnabled, media.isScreenSharing]);

  useEffect(() => {
    meshRef.current?.setHandRaised(handRaised);
  }, [handRaised]);

  useEffect(() => {
    if (handBlocked) setHandRaised(false);
  }, [handBlocked]);

  useEffect(() => {
    if (profileAvatar) globalThis.localStorage?.setItem("mt_profile_avatar", profileAvatar);
    else globalThis.localStorage?.removeItem("mt_profile_avatar");
    meshRef.current?.setProfileAvatar(profileAvatar);
  }, [profileAvatar]);

  useEffect(() => {
    if (chatVisible) setReadCount(messages.length);
  }, [chatVisible, messages.length]);

  useEffect(() => {
    globalThis.localStorage?.setItem("mt_dock_width", String(dockWidth));
  }, [dockWidth]);

  const rejoined = useRef(false);
  useEffect(() => {
    if (rejoined.current) return;
    rejoined.current = true;
    globalThis.sessionStorage?.removeItem(REJOIN_KEY);
    if (rejoin?.media) void media.startPreview();
  }, [rejoin, media.startPreview]);

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  useEffect(() => {
    if (stage !== "meeting") return;
    setPeers([]);
    if (settings.signaling.adapter !== "webtorrent") {
      setSignalingStatus(
        "This signaling adapter is not implemented yet. Select WebTorrent trackers.",
      );
      return;
    }
    const mesh = new WebTorrentMesh({
      roomCode,
      displayName,
      profileAvatar,
      localStream: streamRef.current,
      rtcConfig: settings.webrtc,
      lowBandwidthEnabled: media.lowBandwidthEnabled,
      stabilityModeEnabled: settings.connection.stabilityMode,
      uuid: peerUuid(),
      callbacks: {
        onStatus: setSignalingStatus,
        onRoom: (message) => onRoomRef.current(message),
        onPeer: (peer) => {
          setPeers((current) => {
            const next = current.filter((item) => item.id !== peer.id);
            return [...next, peer];
          });
        },
        onPeerLeft: (peerId) => { setPeers((current) => current.filter((peer) => peer.id !== peerId)); setWhiteboardCursors((current) => current.filter((cursor) => cursor.peerId !== peerId)); },
        onMessage: (message) => {
          if (fromBlockedGuest(message.peerId, "chat_cant_use", message.directPeerId ? "chat_cant_privately" : "chat_cant_publicly")) return;
          setMessages((current) => [...current, { ...message, isRemote: true }]);
          if (message.directPeerId) showIncomingDm(message.directPeerId);
        },
        onMessageReceipt: (receipt: MeshMessageReceipt) => {
          setMessages((current) => current.map((message) => message.id === receipt.messageId ? { ...message, receiptStatus: receipt.status } : message));
        },
        onPin: (event: MeshPinEvent) => {
          setMessages((current) => current.map((message) => ({ ...message, isPinned: event.pinned && message.id === event.messageId })));
        },
        onMessageEdit: (edit: MeshMessageEdit) => {
          setMessages((current) => current.map((message) => message.id === edit.messageId && message.isRemote && message.peerId === edit.peerId && (!message.directPeerId || message.directPeerId === edit.directPeerId) ? { ...message, body: edit.body, editedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) } : message));
        },
        onMessageDelete: (deletion: MeshMessageDelete) => {
          setMessages((current) => current.filter((message) => {
            const isAuthor = message.isRemote && message.peerId === deletion.peerId;
            const isSameThread = !message.directPeerId || message.directPeerId === deletion.directPeerId;
            if (message.id !== deletion.messageId || !isAuthor || !isSameThread) return true;
            if (message.attachmentUrl?.startsWith("blob:")) URL.revokeObjectURL(message.attachmentUrl);
            return false;
          }));
        },
        onReaction: (reaction: MeshReaction) => {
          if (fromBlockedGuest(reaction.peerId, "reactions_cant_send")) return;
          setMessages((current) => current.map((message) => {
            if (message.id !== reaction.messageId) return message;
            const reactions = (message.reactions ?? []).filter((item) => item.peerId !== reaction.peerId);
            if (reaction.emoji) reactions.push({ emoji: reaction.emoji, peerId: reaction.peerId, author: reaction.author });
            return { ...message, reactions };
          }));
        },
        onPoll: (poll: MeshPoll) => {
          if (fromBlockedGuest(poll.peerId, "polls_cant_use", "polls_cant_create")) return;
          setMessages((current) => [...current, { id: poll.id, author: poll.author, body: poll.question, sentAt: poll.sentAt, isRemote: true, poll: { question: poll.question, options: poll.options, votes: [] } }]);
        },
        onPollVote: (vote: MeshPollVote) => {
          if (fromBlockedGuest(vote.peerId, "polls_cant_use")) return;
          setMessages((current) => current.map((message) => {
            if (message.id !== vote.pollId || !message.poll || vote.optionIndex >= message.poll.options.length) return message;
            const votes = message.poll.votes.filter((item) => item.peerId !== vote.peerId);
            votes.push({ peerId: vote.peerId, optionIndex: vote.optionIndex });
            return { ...message, poll: { ...message.poll, votes } };
          }));
        },
        onSharedNotes: (notes: MeshSharedNotes) => {
          setSharedNotes((current) => notes.updatedAt > current.updatedAt ? notes : current);
        },
        onWhiteboardStroke: (stroke: MeshWhiteboardStroke) => {
          if (fromBlockedGuest(stroke.peerId, "whiteboard_cant_use")) return;
          setWhiteboardStrokes((current) => current.some((item) => item.id === stroke.id) ? current : [...current, stroke].slice(-30));
        },
        onWhiteboardClear: () => setWhiteboardStrokes([]),
        onWhiteboardUndo: (strokeId: string) => setWhiteboardStrokes((current) => current.filter((stroke) => stroke.id !== strokeId)),
        onWhiteboardErase: (strokeId: string) => setWhiteboardStrokes((current) => current.filter((stroke) => stroke.id !== strokeId)),
        onWhiteboardCursor: (cursor: MeshWhiteboardCursor) => {
          setWhiteboardCursors((current) => cursor.active
            ? [...current.filter((item) => item.peerId !== cursor.peerId), cursor]
            : current.filter((item) => item.peerId !== cursor.peerId));
        },
        onFile: (file: MeshFileMessage) => {
          if (fromBlockedGuest(file.peerId, "chat_cant_use", "files_cant_share")) return;
          const blob = new Blob([new Uint8Array(file.data).buffer], { type: file.type || "application/octet-stream" });
          setMessages((current) => [...current, { id: file.id, author: file.author, body: "", sentAt: file.sentAt, isRemote: true, attachmentUrl: URL.createObjectURL(blob), attachmentName: file.name, attachmentSize: file.size, ...(file.directPeerId ? { directPeerId: file.directPeerId } : {}) }]);
          if (file.directPeerId) showIncomingDm(file.directPeerId);
        },
      },
    });
    mesh.setMediaStatus(
      Boolean(streamRef.current) && media.audioEnabled,
      Boolean(streamRef.current) && media.videoEnabled,
      media.isScreenSharing,
    );
    mesh.setHandRaised(handRaised);
    mesh.setSharedNotes(sharedNotes.content, sharedNotes.updatedAt);
    meshRef.current = mesh;
    void mesh.connect(settings.signaling.endpoints.webtorrent).catch((error: unknown) => {
      setSignalingStatus(
        error instanceof Error ? error.message : "Could not start WebTorrent signaling.",
      );
    });
    return () => {
      mesh.disconnect();
      if (meshRef.current === mesh) meshRef.current = null;
    };
  }, [displayName, roomCode, settings, stage]);

  const leaveRoom = () => {
    meshRef.current?.disconnect();
    meshRef.current = null;
    media.stopPreview();
    void navigate({ to: "/" });
  };

  // 歯車の横のメニューから使う機能
  const ownVideo = () => Array.from(document.querySelectorAll<HTMLVideoElement>(".mt-stage video")).find((video) => video.muted && video.videoWidth > 0);
  const shareInvite = async () => {
    if (!navigator.share) { await copyInvite(); window.alert(t("Invite link copied")); return; }
    await navigator.share({ url: window.location.href }).catch(() => {});
  };
  const toggleFullscreen = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else window.alert(t("This browser does not support this feature."));
  };
  const openPictureInPicture = async () => {
    const video = ownVideo();
    if (!video) window.alert(t("Turn on your camera first."));
    else if (!video.requestPictureInPicture) window.alert(t("This browser does not support this feature."));
    else await video.requestPictureInPicture().catch(() => window.alert(t("This browser does not support this feature.")));
  };
  const flipOwnVideo = () => {
    const button = ownVideo()?.closest(".mt-tile")?.querySelector<HTMLButtonElement>(`button[aria-label="${t("Toggle video mirror")}"]`);
    if (button) button.click(); else window.alert(t("Turn on your camera first."));
  };
  const savePhoto = () => {
    const video = ownVideo();
    if (!video) { window.alert(t("Turn on your camera first.")); return; }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth; canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png"); link.download = `photo-${Date.now()}.png`; link.click();
  };

  const [inviteOpen, setInviteOpen] = useState(false);

  // 入室して数秒たっても誰もいなければ、招待画面を一度だけ開く
  const accessRef = useRef(access);
  accessRef.current = access;
  const peerCountRef = useRef(0);
  peerCountRef.current = peers.length;
  const inRoom = stage !== "precall";
  useEffect(() => {
    if (!inRoom || rejoin) return; // 再接続での再読み込み後は開かない
    const timer = window.setTimeout(() => { if (peerCountRef.current === 0 && accessRef.current === "ok") setInviteOpen(true); }, 5000);
    return () => window.clearTimeout(timer);
  }, [inRoom, rejoin]);

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const deleteMessage = (messageId: string, directPeerId?: string) => {
    const message = messages.find((item) => item.id === messageId);
    if (!message || message.isRemote) return;
    if (message.attachmentUrl?.startsWith("blob:")) URL.revokeObjectURL(message.attachmentUrl);
    setMessages((current) => current.filter((item) => item.id !== messageId));
    meshRef.current?.sendMessageDelete(messageId, directPeerId);
  };

  const editMessage = (messageId: string, body: string, directPeerId?: string) => {
    const normalized = body.trim().slice(0, 1000);
    if (!normalized) return;
    setMessages((current) => current.map((message) => message.id === messageId ? { ...message, body: normalized, editedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) } : message));
    meshRef.current?.sendMessageEdit(messageId, normalized, directPeerId);
  };

  const pinMessage = (messageId: string, pinned: boolean) => {
    setMessages((current) => current.map((message) => ({ ...message, isPinned: pinned && message.id === messageId })));
    meshRef.current?.sendPin(messageId, pinned);
  };

  const markDmRead = (peerId: string, count: number) => {
    const previous = dmReadCounts[peerId] ?? 0;
    if (count > previous) {
      const incoming = messages.filter((message) => message.directPeerId === peerId && message.isRemote).slice(previous, count);
      incoming.forEach((message) => meshRef.current?.sendMessageReceipt(peerId, message.id, "read"));
    }
    setDmReadCounts((current) => current[peerId] === count ? current : { ...current, [peerId]: count });
  };

  const sendTypingChange = (peerId: string, isTyping: boolean) => {
    meshRef.current?.sendTypingStatus(peerId, isTyping);
  };

  const sendMessage = (body: string, replyTo?: { author: string; body: string }, directPeerId?: string) => {
    const message: ChatMessage = {
      id: crypto.randomUUID(),
      author: displayName.trim() || "You",
      body,
      sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      isRemote: false,
      ...(replyTo ? { replyTo } : {}),
      ...(directPeerId ? { directPeerId, receiptStatus: "sent" as const } : {}),
    };
    setMessages((current) => [...current, message]);
    if (directPeerId) meshRef.current?.sendDirectMessage(directPeerId, body, message.id, replyTo);
    else meshRef.current?.sendChat(body, message.id, replyTo);
  };

  const sendGif = (url: string, title: string, directPeerId?: string) => {
    const message: ChatMessage = { id: crypto.randomUUID(), author: displayName.trim() || "You", body: title, sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), isRemote: false, gifUrl: url, ...(directPeerId ? { directPeerId } : {}) };
    setMessages((current) => [...current, message]);
    meshRef.current?.sendGif(url, title, message.id, directPeerId);
  };

  const personAction = (peerId: string, name: string, action: PersonAction) => {
    if (action === "mute" || action === "hide" || action === "stopScreen") {
      sendRoom({ type: "command", command: action, target: peerId });
      return;
    }
    if (action === "makePresenter" || action === "removePresenter") {
      const grant = action === "makePresenter";
      const button = t(grant ? "Make presenter" : "Remove presenter role");
      setConfirm({ title: button, button, text: t(grant ? "{name} will be able to moderate the room: mute or eject participants, lock the room..." : "{name} will no longer be able to moderate the room.", { name }), run: () => sendRoom({ type: "role", target: peerId, grant }) });
      return;
    }
    const ban = action === "ban";
    const button = t(ban ? "Ban participant" : "Eject participant");
    setConfirm({
      title: button,
      button,
      danger: true,
      reason: true,
      text: t(ban ? "Are you sure you want to ban {name}? They will not be able to join this room again." : "Are you sure you want to eject {name}?", { name }),
      run: (reason) => sendRoom({ type: "eject", target: peerId, ban, reason }),
    });
  };

  const everyoneAction = (action: EveryoneAction) => {
    if (!peers.some((peer) => peer.state === "connected")) { showNotice(t("No participants detected")); return; }
    const [title, text, button] = {
      mute: ["Mute everyone except yourself?", "Once muted, you won't be able to unmute them, but they can unmute themselves at any time.", "Mute"],
      hide: ["Hide everyone except yourself?", "Once hidden, you won't be able to unhide them, but they can unhide themselves at any time.", "Hide"],
      stopScreen: ["Stop screen sharing for everyone except yourself?", "Once stopped, you won't be able to start them, but they can start screen sharing themselves at any time.", "Stop"],
      eject: ["Eject everyone except yourself?", "Are you sure to want eject all participants from the room?", "Eject everyone"],
    }[action] as [string, string, string];
    setConfirm({
      title: t(title),
      text: t(text),
      button: t(button),
      danger: action === "eject",
      run: () => sendRoom(action === "eject" ? { type: "eject", target: "all" } : { type: "command", command: action, target: "all" }),
    });
  };

  const updateWhiteboardCursor = (x: number, y: number, active: boolean) => {
    meshRef.current?.sendWhiteboardCursor(x, y, active);
  };

  const eraseWhiteboardAt = (x: number, y: number) => {
    if (blocked("whiteboard_cant_use")) return;
    const removedIds = meshRef.current?.eraseWhiteboardAt(x, y) ?? [];
    if (removedIds.length > 0) {
      const removed = new Set(removedIds);
      setWhiteboardStrokes((current) => current.filter((stroke) => !removed.has(stroke.id)));
    }
  };

  const addWhiteboardStroke = (color: string, points: MeshWhiteboardPoint[], shape: "freehand" | "line" | "rectangle" | "ellipse", width: number, fill: boolean) => {
    if (blocked("whiteboard_cant_use")) { showNotice(t("The presenter has turned this off")); return; }
    const stroke = meshRef.current?.sendWhiteboardStroke(color, points, shape, width, fill);
    if (stroke) setWhiteboardStrokes((current) => [...current, stroke].slice(-30));
  };

  const addWhiteboardText = (text: string, color: string, point: MeshWhiteboardPoint) => {
    if (blocked("whiteboard_cant_use")) { showNotice(t("The presenter has turned this off")); return; }
    const stroke = meshRef.current?.sendWhiteboardText(text, color, point);
    if (stroke) setWhiteboardStrokes((current) => [...current, stroke].slice(-30));
  };

  const undoWhiteboard = () => {
    if (blocked("whiteboard_cant_use")) return;
    const strokeId = meshRef.current?.undoWhiteboardStroke();
    if (strokeId) setWhiteboardStrokes((current) => current.filter((stroke) => stroke.id !== strokeId));
  };

  const clearWhiteboard = () => {
    if (blocked("whiteboard_cant_use")) return;
    setWhiteboardStrokes([]);
    meshRef.current?.clearWhiteboard();
  };

  const updateSharedNotes = (content: string) => {
    const next = { content: content.slice(0, 10_000), updatedAt: Math.max(Date.now(), sharedNotes.updatedAt + 1) };
    setSharedNotes(next);
    meshRef.current?.setSharedNotes(next.content, next.updatedAt);
  };

  const createPoll = (question: string, options: string[]) => {
    const id = meshRef.current?.sendPoll(question, options) ?? crypto.randomUUID();
    const poll: ChatPoll = { question: question.trim(), options: options.map((option) => option.trim()).filter(Boolean).slice(0, 4), votes: [] };
    setMessages((current) => [...current, { id, author: displayName.trim() || "You", body: poll.question, sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), isRemote: false, poll }]);
  };

  const votePoll = (pollId: string, optionIndex: number) => {
    if (blocked("polls_cant_use")) { showNotice(t("The presenter has turned this off")); return; }
    setMessages((current) => current.map((message) => {
      if (message.id !== pollId || !message.poll || optionIndex < 0 || optionIndex >= message.poll.options.length) return message;
      const votes = message.poll.votes.filter((vote) => vote.peerId !== "local");
      votes.push({ peerId: "local", optionIndex });
      return { ...message, poll: { ...message.poll, votes } };
    }));
    meshRef.current?.sendPollVote(pollId, optionIndex);
  };

  const reactToMessage = (messageId: string, emoji: string, directPeerId?: string) => {
    if (blocked("reactions_cant_send")) { showNotice(t("The presenter has turned this off")); return; }
    const current = messages.find((message) => message.id === messageId);
    const existing = current?.reactions?.find((reaction) => reaction.peerId === "local");
    const nextEmoji = existing?.emoji === emoji ? null : emoji;
    setMessages((items) => items.map((message) => {
      if (message.id !== messageId) return message;
      const reactions = (message.reactions ?? []).filter((reaction) => reaction.peerId !== "local");
      if (nextEmoji) reactions.push({ emoji: nextEmoji, peerId: "local", author: displayName.trim() || "You" });
      return { ...message, reactions };
    }));
    meshRef.current?.sendReaction(messageId, nextEmoji, directPeerId);
  };

  const sendFile = (file: File, directPeerId?: string) => {
    if (file.size > 2 * 1024 * 1024) { setSignalingStatus("Files must be 2 MB or smaller."); return; }
    const message: ChatMessage = { id: crypto.randomUUID(), author: displayName.trim() || "You", body: "", sentAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), isRemote: false, attachmentUrl: URL.createObjectURL(file), attachmentName: file.name, attachmentSize: file.size, ...(directPeerId ? { directPeerId } : {}) };
    setMessages((current) => [...current, message]);
    const mesh = meshRef.current;
    if (!mesh) return;
    setFileTransferProgress(0);
    void mesh.sendFile(file, setFileTransferProgress, directPeerId).then(() => {
      setFileTransferProgress(100);
      window.setTimeout(() => setFileTransferProgress(null), 1600);
    }).catch((error: unknown) => {
      setFileTransferProgress(null);
      setSignalingStatus(error instanceof Error ? error.message : "File transfer failed.");
    });
  };

  const saveSettings = (next: AppSettings) => {
    setSettings(next);
    setSettingsOpen(false);
  };

  if (stage === "precall" && !serverReady) {
    return (
      <LoadingScreen
        endpoint={settings.signaling.endpoints.webtorrent[0]}
        onReady={() => setServerReady(true)}
      />
    );
  }

  if (stage === "precall") {
    return (
      <>
        <PreCall
          roomCode={roomCode}
          displayName={displayName}
          onDisplayNameChange={setDisplayName}
          profileAvatar={profileAvatar}
          onProfileAvatarChange={setProfileAvatar}
          media={media}
          onJoin={() => {
            globalThis.localStorage?.setItem("peer_name", displayName.trim());
            setStage("meeting");
          }}
          onExit={leaveRoom}
          onOpenSettings={openSettings}
        />
        <SettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          initialTab={settingsTab}
          settings={settings}
          onSave={saveSettings}
          media={media}
          roomCode={roomCode}
        />
      </>
    );
  }

  const connectedCount = peers.filter((peer) => peer.state === "connected").length;
  const unread = messages.slice(readCount).filter((message) => message.isRemote && !message.directPeerId).length;
  const micOn = Boolean(media.stream) && media.audioEnabled;
  const camOn = Boolean(media.stream) && (media.videoEnabled || media.isScreenSharing);
  const toggleMedia = (action: () => void) => () => {
    if (media.stream) action();
    else void media.startPreview();
  };
  const togglePanel = (next: ChatView) => {
    // The floating window shows both lists on wide screens, so either button closes it there.
    setPanelOpen(!(panelOpen && view === next));
    setView(next);
  };

  return (
    <div
      className={cn("mt-room", panelOpen && docked && "has-dock")}
      style={{ "--dock-w": `${dockWidth}px` } as React.CSSProperties}
    >
      <ConnectionBanner
        meshRef={meshRef}
        peerDisconnected={peers.some((peer) => peer.state === "disconnected")}
        onBeforeReload={() => {
          globalThis.sessionStorage?.setItem(
            REJOIN_KEY,
            JSON.stringify({
              room: roomCode,
              media: Boolean(media.stream),
              audio: media.audioEnabled,
              video: media.videoEnabled,
            }),
          );
        }}
      />

      <button
        type="button"
        className="mt-status"
        onClick={() => openSettings("diagnostics")}
        title={t(signalingStatus)}
      >
        <span className={connectedCount > 0 ? "mt-dot is-on" : "mt-dot"} />
        <span className="font-mono">{roomCode}</span>
        <span className="mt-status-text">
          {connectedCount > 0 ? t("{n} participants", { n: connectedCount + 1 }) : t(signalingStatus)}
        </span>
      </button>

      <main className="mt-stage">
        <VideoGrid media={media} displayName={displayName} profileAvatar={profileAvatar} peers={peers} handRaised={handRaised} presenters={room.presenters} selfId={selfId} onActiveSpeakerChange={setActiveSpeakerId} />
      </main>

      <nav className="mt-bar" aria-label={t("Meeting controls")}>
        <div className="mt-split">
          <button
            type="button"
            className={cn(!micOn && "is-off")}
            onClick={!micOn && blocked("audio_cant_unmute") ? () => showNotice(t("The presenter has blocked unmuting")) : toggleMedia(media.toggleAudio)}
            aria-label={t("Toggle microphone")}
          title={t("Toggle microphone")}
            aria-pressed={micOn}
          >
            <Icon name={micOn ? "mic" : "mic-off"} />
          </button>
          <DeviceMenu media={media} kind="audio" onAudioSettings={() => openSettings("audio")} />
        </div>
        <div className="mt-split">
          <button
            type="button"
            className={cn(!camOn && "is-off")}
            onClick={!camOn && blocked("video_cant_unhide") ? () => showNotice(t("The presenter has blocked the camera")) : toggleMedia(media.toggleVideo)}
            disabled={media.isScreenSharing}
            aria-label={t("Toggle camera")}
          title={t("Toggle camera")}
            aria-pressed={camOn}
          >
            <Icon name={camOn ? "video" : "video-off"} />
          </button>
          <DeviceMenu media={media} kind="video" />
        </div>
        <button
          type="button"
          className={cn(media.isScreenSharing && "is-on")}
          onClick={() => void media.startScreenShare()}
          disabled={media.isStarting || screenBlocked}
          aria-label={t("Toggle screen sharing")}
          title={t("Toggle screen sharing")}
          aria-pressed={media.isScreenSharing}
        >
          <Icon name="screen" />
        </button>
        <button
          type="button"
          className={cn(handRaised && "is-on")}
          onClick={() => setHandRaised((value) => !value)}
          disabled={handBlocked}
          aria-label={t(handRaised ? "Lower hand" : "Raise hand")}
          aria-pressed={handRaised}
          title={t(handRaised ? "Lower hand" : "Raise hand")}
        >
          <Icon name="hand" />
        </button>
        <button
          type="button"
          className={cn(chatVisible && "is-on")}
          onClick={() => togglePanel("chat")}
          aria-label={t("Toggle chat")}
          title={t("Toggle chat")}
          aria-pressed={chatVisible}
        >
          <Icon name="chat" />
          {unread > 0 ? <span className="mt-count">{unread}</span> : null}
        </button>
        <button
          type="button"
          className={cn(panelOpen && view === "people" && "is-on")}
          onClick={() => togglePanel("people")}
          aria-label={t("Show participants")}
          title={t("Show participants")}
          aria-expanded={panelOpen && view === "people"}
        >
          <Icon name="users" />
          <span className="mt-count is-muted">{connectedCount + 1}</span>
        </button>
        <button
          type="button"
          onClick={() => setInviteOpen(true)}
          aria-label={t("Invite to room")}
          title={t("Invite to room")}
          aria-haspopup="dialog"
        >
          <Icon name="user-plus" />
        </button>
        <div className="mt-split mt-board-split">
        <button type="button" onClick={() => openSettings("signaling")} aria-label={t("Settings")}
          title={t("Settings")}>
          <Icon name="settings" />
        </button>
          <DropdownMenu>
            <DropdownMenuTrigger className="mt-chevron" aria-label={t("More tools")}>
              <Icon name="chevron-up" />
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" sideOffset={12} align="end" className="mt-board-menu">
              <DropdownMenuItem onSelect={() => { setPanelOpen(true); setView("whiteboard"); }}>
                <Icon name="whiteboard" /> {t("Whiteboard")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void shareInvite()}><Icon name="user-plus" /> {t("Share invite")}</DropdownMenuItem>
              <div className="mt-menu-gap" role="separator" />
              <DropdownMenuItem onSelect={() => void toggleFullscreen()}><Icon name="expand" /> {t("Full screen")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void openPictureInPicture()}><Icon name="screen" /> {t("Picture in picture")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => flipOwnVideo()}><Icon name="mirror" /> {t("Flip my video")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => savePhoto()}><Icon name="download" /> {t("Save my photo")}</DropdownMenuItem>
              <div className="mt-menu-gap" role="separator" />
              <DropdownMenuItem onSelect={() => openSettings("video")}><Icon name="video" /> {t("Video settings")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => openSettings("diagnostics")}><Icon name="activity" /> {t("Connection check")}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <button type="button" className="is-exit" onClick={leaveRoom} aria-label={t("Leave meeting")}
          title={t("Leave meeting")}>
          <Icon name="leave-call" />
        </button>
      </nav>

      {panelOpen ? (
        <ChatWindow
          view={view}
          onViewChange={setView}
          incomingDm={incomingDm}
          blocked={blocked}
          isPresenter={isPresenter}
          selfId={selfId}
          presenters={room.presenters}
          granted={room.granted}
          onPersonAction={personAction}
          onEveryone={everyoneAction}
          onRoomSettings={() => setHostOpen(true)}
          onIncomingDmHandled={() => setIncomingDm(null)}
          docked={docked}
          onDockedChange={setDocked}
          dockWidth={dockWidth}
          onDockWidthChange={setDockWidth}
          onClose={() => setPanelOpen(false)}
          onInvite={() => setInviteOpen(true)}
          onGeminiClick={() => { setPanelOpen(true); setView("chat"); }}
          inviteLabel={t("Invite")}
          messages={messages}
          onSend={sendMessage}
          onTypingChange={sendTypingChange}
          onReact={reactToMessage}
          onPin={pinMessage}
          onEdit={editMessage}
          onDelete={deleteMessage}
          onCreatePoll={createPoll}
          onVotePoll={votePoll}
          onSendGif={sendGif}
          onSendFile={sendFile}
          fileTransferProgress={fileTransferProgress}
          onClear={() => {
            setMessages([]);
            setReadCount(0);
            setDmReadCounts({});
          }}
          displayName={displayName}
          profileAvatar={profileAvatar}
          handRaised={handRaised}
          whiteboardStrokes={whiteboardStrokes}
          whiteboardCursors={whiteboardCursors}
          onWhiteboardCursor={updateWhiteboardCursor}
          onWhiteboardStroke={addWhiteboardStroke}
          onEraseWhiteboard={eraseWhiteboardAt}
          onWhiteboardText={addWhiteboardText}
          onClearWhiteboard={clearWhiteboard}
          onUndoWhiteboard={undoWhiteboard}
          dmReadCounts={dmReadCounts}
          onMarkDmRead={markDmRead}
          media={media}
          peers={peers}
          activeSpeakerId={activeSpeakerId}
        />
      ) : null}

      {isPresenter ? <LobbyPanel peers={lobby} send={sendRoom} /> : null}
      {notice ? <div className="mt-notice" role="status">{notice}</div> : null}
      <HostDialog open={hostOpen && isPresenter} onOpenChange={setHostOpen} room={room} send={sendRoom} />
      <ConfirmDialog confirm={confirm} onClose={() => setConfirm(null)} />
      <AccessScreen access={access} detail={accessDetail} onPassword={(password) => meshRef.current?.enterPassword(password)} onLeave={leaveRoom} />

      <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} copied={copied} onCopy={() => void copyInvite()} />

      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        initialTab={settingsTab}
        settings={settings}
        onSave={saveSettings}
        media={media}
        roomCode={roomCode}
      />
    </div>
  );
}
