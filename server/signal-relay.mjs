import { WebSocket, WebSocketServer } from "ws";
import { createRoomHost } from "./room-host.mjs";

const SIGNAL_PATH = "/signal";
const MAX_ROOM_PEERS = 64;
const MAX_MESSAGE_BYTES = 128 * 1024;

function isBinaryId(value) {
  return typeof value === "string" && value.length === 20;
}

/**
 * A small WebTorrent-compatible WebSocket rendezvous service.
 * It relays SDP offers and answers only; media and data still use WebRTC
 * directly between browsers.
 */
export function attachSignalRelay(server, { allowedOrigin, handoverMs, expireMs }) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  const rooms = new Map();
  const sessions = new WeakMap();

  function removePeer(socket) {
    const session = sessions.get(socket);
    if (!session) return;
    sessions.delete(socket);
    const room = rooms.get(session.infoHash);
    if (!room || room.get(session.peerId) !== socket) return;
    room.delete(session.peerId);
    if (room.size === 0) rooms.delete(session.infoHash);
  }

  function sendJson(socket, message) {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }

  const blocked = new WeakSet();
  const host = createRoomHost({
    send: sendJson,
    dropFromSignaling(_infoHash, socket, block) {
      if (block) blocked.add(socket);
      removePeer(socket);
    },
    handoverMs,
    expireMs,
  });

  function reject(socket, infoHash, reason) {
    sendJson(socket, { action: "announce", info_hash: infoHash, "failure reason": reason });
  }

  function onUpgrade(request, socket, head) {
    let pathname = "";
    try {
      pathname = new URL(request.url || "/", "http://localhost").pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname !== SIGNAL_PATH) {
      socket.destroy();
      return;
    }
    if (request.headers.origin !== allowedOrigin) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (client) => {
      wss.emit("connection", client, request);
    });
  }

  server.on("upgrade", onUpgrade);

  // Phones often vanish without closing the socket; ping to drop those.
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (socket.isAlive === false) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30_000);
  heartbeat.unref?.();

  wss.on("connection", (socket) => {
    socket.isAlive = true;
    socket.on("pong", () => {
      socket.isAlive = true;
    });
    socket.on("message", (raw, isBinary) => {
      if (isBinary || raw.length > MAX_MESSAGE_BYTES) return;
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return;
      }
      if (!message || (message.action !== "announce" && message.action !== "room")) return;
      if (blocked.has(socket)) return;

      const infoHash = message.info_hash;
      const peerId = message.peer_id;
      if (!isBinaryId(infoHash) || !isBinaryId(peerId)) {
        reject(socket, typeof infoHash === "string" ? infoHash : "", "Invalid info_hash or peer_id.");
        return;
      }

      if (message.action === "room") {
        host.handle(socket, message, infoHash, Buffer.from(peerId, "binary").toString("hex"));
        return;
      }
      if (message.event !== "stopped" && !host.mayAnnounce(socket, infoHash, Buffer.from(peerId, "binary").toString("hex"))) return;

      const previous = sessions.get(socket);
      if (previous && (previous.infoHash !== infoHash || previous.peerId !== peerId)) {
        removePeer(socket);
      }

      let room = rooms.get(infoHash);
      if (!room) {
        room = new Map();
        rooms.set(infoHash, room);
      }

      if (message.event === "stopped") {
        removePeer(socket);
        sendJson(socket, { action: "announce", info_hash: infoHash, interval: 30 });
        return;
      }

      if (!room.has(peerId) && room.size >= MAX_ROOM_PEERS) {
        reject(socket, infoHash, "This room is full.");
        return;
      }
      room.set(peerId, socket);
      sessions.set(socket, { infoHash, peerId });

      if (message.answer) {
        const targetId = message.to_peer_id;
        const offerId = message.offer_id;
        if (!isBinaryId(targetId) || !isBinaryId(offerId)) return;
        const target = room.get(targetId);
        if (target && target !== socket) {
          sendJson(target, {
            action: "announce",
            info_hash: infoHash,
            peer_id: peerId,
            offer_id: offerId,
            answer: message.answer,
          });
        }
        return;
      }

      sendJson(socket, {
        action: "announce",
        info_hash: infoHash,
        interval: 30,
        complete: 0,
        incomplete: room.size,
      });

      const offers = Array.isArray(message.offers) ? message.offers : [];
      if (offers.length === 0) return;
      // Shuffled, so that stale entries cannot keep taking every offer.
      const recipients = [...room.entries()]
        .filter(([id, target]) => id !== peerId && target.readyState === WebSocket.OPEN)
        .map((entry) => [Math.random(), entry])
        .sort((a, b) => a[0] - b[0])
        .map(([, entry]) => entry);
      const count = Math.min(offers.length, recipients.length);
      for (let index = 0; index < count; index += 1) {
        const item = offers[index];
        if (!item || typeof item !== "object" || !isBinaryId(item.offer_id) || !item.offer || item.offer.type !== "offer" || typeof item.offer.sdp !== "string") continue;
        const [targetId, target] = recipients[index];
        sendJson(target, {
          action: "announce",
          info_hash: infoHash,
          peer_id: peerId,
          offer_id: item.offer_id,
          offer: item.offer,
        });
      }
    });

    const gone = () => {
      removePeer(socket);
      host.leave(socket);
    };
    socket.on("close", gone);
    socket.on("error", gone);
  });

  return () => {
    clearInterval(heartbeat);
    server.off("upgrade", onUpgrade);
    for (const socket of wss.clients) socket.close();
    wss.close();
  };
}
