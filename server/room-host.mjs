/**
 * MiroTalk's presenter (host) role and room security, kept by the signaling server.
 * Media and chat are peer-to-peer; this only decides who gets in and who may give orders.
 */

export const GUEST_RULES = [
  "audio_start_muted",
  "video_start_hidden",
  "audio_cant_unmute",
  "video_cant_unhide",
  "screen_cant_share",
  "chat_cant_use",
  "chat_cant_publicly",
  "chat_cant_privately",
  "files_cant_share",
  "polls_cant_use",
  "polls_cant_create",
  "whiteboard_cant_use",
  "editor_cant_use",
  "reactions_cant_send",
  "hand_cant_raise",
];

const MAX_MEMBERS = 64;
const MAX_PASSWORD_FAILURES = 5;
const REMOTE_COMMANDS = new Set(["mute", "hide", "stopScreen"]);

const isPeerHex = (value) => typeof value === "string" && /^[0-9a-f]{40}$/.test(value);
const text = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function createRoomHost({ send, dropFromSignaling, handoverMs = 30_000, expireMs = 60_000 }) {
  const rooms = new Map();
  const sockets = new WeakMap(); // socket -> { infoHash, peerId }
  const passwordFailures = new WeakMap();

  const reply = (socket, type, data = {}) => send(socket, { action: "room", type, ...data });

  function getRoom(infoHash) {
    let room = rooms.get(infoHash);
    if (!room) {
      room = {
        members: new Map(), // peerId -> { socket, uuid, name }
        waiting: new Map(), // peerId -> { socket, uuid, name }
        presenters: new Map(), // uuid -> { granted }
        admitted: new Set(),
        banned: new Set(),
        joinLock: false,
        lobby: false,
        password: "",
        rules: new Set(),
        handover: null,
        expiry: null,
      };
      rooms.set(infoHash, room);
    }
    return room;
  }

  const isPresenter = (room, member) => Boolean(member) && room.presenters.has(member.uuid);

  function snapshot(room) {
    const presenters = [];
    const granted = [];
    for (const [peerId, member] of room.members) {
      const role = room.presenters.get(member.uuid);
      if (!role) continue;
      presenters.push(peerId);
      if (role.granted) granted.push(peerId);
    }
    return {
      presenters,
      granted,
      joinLock: room.joinLock,
      lobby: room.lobby,
      password: Boolean(room.password),
      rules: [...room.rules],
    };
  }

  function broadcast(room) {
    const state = snapshot(room);
    for (const member of room.members.values()) reply(member.socket, "state", { state });
  }

  function sendWaitingList(room) {
    const peers = [...room.waiting].map(([id, item]) => ({ id, name: item.name }));
    for (const member of room.members.values()) {
      if (isPresenter(room, member)) reply(member.socket, "lobbyList", { peers });
    }
  }

  function scheduleHandover(room) {
    const hasPresenter = [...room.members.values()].some((member) => isPresenter(room, member));
    if (hasPresenter || room.members.size === 0) {
      clearTimeout(room.handover);
      room.handover = null;
      return;
    }
    if (room.handover) return;
    room.handover = setTimeout(() => {
      room.handover = null;
      // The member who joined first takes over.
      const next = room.members.values().next().value;
      if (!next) return;
      room.presenters.set(next.uuid, { granted: true });
      broadcast(room);
      sendWaitingList(room);
    }, handoverMs);
    room.handover.unref?.();
  }

  function admit(infoHash, room, peerId, entry) {
    // The same page reconnecting replaces its old connection.
    for (const [id, member] of room.members) {
      if (member.uuid === entry.uuid && id !== peerId) {
        room.members.delete(id);
        dropFromSignaling(infoHash, member.socket);
      }
    }
    if (room.members.size === 0 && room.presenters.size === 0) room.presenters.set(entry.uuid, { granted: false });
    room.members.set(peerId, entry);
    room.admitted.add(entry.uuid);
    sockets.set(entry.socket, { infoHash, peerId });
    reply(entry.socket, "welcome", { state: snapshot(room) });
    broadcast(room);
    sendWaitingList(room);
    scheduleHandover(room);
  }

  function hello(socket, message, infoHash, peerId) {
    const uuid = text(message.uuid, 64);
    if (!uuid) return;
    let room = getRoom(infoHash);
    // As in MiroTalk, an empty room starts over, unless one of its own people comes back.
    if (room.members.size === 0 && !room.admitted.has(uuid) && !room.presenters.has(uuid) && !room.banned.has(uuid)) {
      clearTimeout(room.expiry);
      for (const item of room.waiting.values()) reply(item.socket, "rejected");
      const { banned } = room;
      rooms.delete(infoHash);
      room = getRoom(infoHash);
      room.banned = banned;
    }
    clearTimeout(room.expiry);
    const entry = { socket, uuid, name: text(message.name, 48) || "Guest" };
    sockets.set(socket, { infoHash, peerId });

    if (room.banned.has(uuid)) return reply(socket, "banned");
    const returning = room.admitted.has(uuid) || room.presenters.has(uuid);
    if (!returning && room.members.size + room.waiting.size >= MAX_MEMBERS) return reply(socket, "locked");
    if (!returning) {
      if (room.joinLock) return reply(socket, "locked");
      if (room.password && message.password !== room.password) {
        const failures = (passwordFailures.get(socket) ?? 0) + (message.password ? 1 : 0);
        passwordFailures.set(socket, failures);
        reply(socket, "password", { wrong: Boolean(message.password) });
        if (failures >= MAX_PASSWORD_FAILURES) socket.close();
        return;
      }
      if (room.lobby && room.members.size > 0) {
        room.waiting.set(peerId, entry);
        reply(socket, "waiting");
        sendWaitingList(room);
        return;
      }
    }
    admit(infoHash, room, peerId, entry);
  }

  function eject(infoHash, room, peerId, { by, reason = "", ban = false }) {
    const target = room.members.get(peerId);
    if (!target) return;
    room.members.delete(peerId);
    room.admitted.delete(target.uuid);
    room.presenters.delete(target.uuid);
    if (ban) room.banned.add(target.uuid);
    dropFromSignaling(infoHash, target.socket, true);
    reply(target.socket, "ejected", { by, reason, ban });
    // The others close their connection to it, even if the ejected page does not.
    for (const member of room.members.values()) reply(member.socket, "removed", { peerId });
  }

  function lobbyAction(infoHash, room, action, target) {
    const ids = action === "acceptAll" || action === "rejectAll" ? [...room.waiting.keys()] : [target];
    for (const id of ids) {
      const entry = room.waiting.get(id);
      if (!entry) continue;
      room.waiting.delete(id);
      if (action.startsWith("accept")) admit(infoHash, room, id, entry);
      else reply(entry.socket, "rejected");
    }
    sendWaitingList(room);
  }

  /** Orders, accepted from presenters only. The sender is whoever owns the socket. */
  function order(socket, message) {
    const session = sockets.get(socket);
    if (!session) return;
    const { infoHash, peerId } = session;
    const room = rooms.get(infoHash);
    const me = room?.members.get(peerId);
    if (!me || me.socket !== socket || !isPresenter(room, me)) return;
    const { target } = message;
    const others = () => [...room.members.keys()].filter((id) => id !== peerId);
    const targets = target === "all" ? others() : isPeerHex(target) && target !== peerId ? [target] : [];

    if (message.type === "command" && REMOTE_COMMANDS.has(message.command)) {
      for (const id of targets) {
        const member = room.members.get(id);
        if (member) reply(member.socket, "command", { command: message.command, by: me.name });
      }
    } else if (message.type === "eject") {
      const ban = message.ban === true && target !== "all";
      for (const id of targets) eject(infoHash, room, id, { by: me.name, reason: text(message.reason, 128), ban });
      broadcast(room);
    } else if (message.type === "role" && target !== "all") {
      const member = room.members.get(targets[0]);
      if (!member || typeof message.grant !== "boolean") return;
      const role = room.presenters.get(member.uuid);
      if (message.grant && !role) room.presenters.set(member.uuid, { granted: true });
      // Only a role given during the meeting can be taken back.
      else if (!message.grant && role?.granted) room.presenters.delete(member.uuid);
      else return;
      broadcast(room);
      sendWaitingList(room);
    } else if (message.type === "security") {
      if (typeof message.joinLock === "boolean") room.joinLock = message.joinLock;
      if (typeof message.password === "string") room.password = message.password.slice(0, 64);
      if (typeof message.lobby === "boolean") {
        room.lobby = message.lobby;
        // Without lobby, everyone waiting is let in.
        if (!room.lobby) lobbyAction(infoHash, room, "acceptAll");
      }
      broadcast(room);
    } else if (message.type === "rules" && message.rules && typeof message.rules === "object") {
      for (const [rule, on] of Object.entries(message.rules)) {
        if (!GUEST_RULES.includes(rule) || typeof on !== "boolean") continue;
        if (on) room.rules.add(rule);
        else room.rules.delete(rule);
      }
      broadcast(room);
    } else if (message.type === "lobby" && /^(accept|reject)(All)?$/.test(message.decision ?? "")) {
      lobbyAction(infoHash, room, message.decision, target);
    }
  }

  return {
    handle(socket, message, infoHash, peerId) {
      if (message.type === "hello") hello(socket, message, infoHash, peerId);
      else order(socket, message);
    },
    /** May this socket take part in signaling for the room? */
    mayAnnounce(socket, infoHash, peerId) {
      const room = rooms.get(infoHash);
      if (!room) return true;
      if (room.members.get(peerId)?.socket === socket) return true;
      // Pages without the room handshake only get into unrestricted rooms.
      return !sockets.has(socket) && !room.joinLock && !room.lobby && !room.password;
    },
    leave(socket) {
      const session = sockets.get(socket);
      if (!session) return;
      const room = rooms.get(session.infoHash);
      if (!room) return;
      if (room.waiting.get(session.peerId)?.socket === socket) {
        room.waiting.delete(session.peerId);
        sendWaitingList(room);
      }
      if (room.members.get(session.peerId)?.socket === socket) {
        room.members.delete(session.peerId);
        broadcast(room);
        scheduleHandover(room);
      }
      if (room.members.size === 0) {
        clearTimeout(room.handover);
        room.handover = null;
        clearTimeout(room.expiry);
        // Kept briefly, so a reload gets the role and settings back.
        room.expiry = setTimeout(() => {
          if (room.members.size > 0) return;
          for (const item of room.waiting.values()) reply(item.socket, "rejected");
          rooms.delete(session.infoHash);
        }, expireMs);
        room.expiry.unref?.();
      }
    },
  };
}
