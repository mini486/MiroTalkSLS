import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { WebSocket } from "ws";
import { attachSignalRelay } from "./signal-relay.mjs";

const ORIGIN = "https://mirotalksls.onrender.com";
const ROOM_A = "a".repeat(20);
const ROOM_B = "b".repeat(20);
const PEER_A = "A".repeat(20);
const PEER_B = "B".repeat(20);
const PEER_C = "C".repeat(20);
const OFFER_ID = "O".repeat(20);

function nextMessage(socket, predicate = () => true, timeoutMs = 2_000) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off("message", onMessage);
      reject(new Error("Timed out waiting for signaling message."));
    }, timeoutMs);
    const onMessage = (raw) => {
      let message;
      try { message = JSON.parse(raw.toString()); } catch { return; }
      if (!predicate(message)) return;
      clearTimeout(timeout);
      socket.off("message", onMessage);
      resolve(message);
    };
    socket.on("message", onMessage);
  });
}

async function openPeer(url) {
  const socket = new WebSocket(url, { origin: ORIGIN });
  await once(socket, "open");
  return socket;
}

function announce(socket, infoHash, peerId, offers = []) {
  socket.send(JSON.stringify({
    action: "announce",
    event: "started",
    info_hash: infoHash,
    peer_id: peerId,
    left: 0,
    numwant: offers.length,
    offers,
  }));
}

test("the relay forwards offers and answers only within the same room", async (t) => {
  const server = createServer();
  const closeRelay = attachSignalRelay(server, { allowedOrigin: ORIGIN });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = `ws://127.0.0.1:${address.port}/signal`;
  const a = await openPeer(url);
  const b = await openPeer(url);
  const c = await openPeer(url);

  t.after(async () => {
    for (const socket of [a, b, c]) socket.close();
    closeRelay();
    await new Promise((resolve) => server.close(resolve));
  });

  const aAck = nextMessage(a, (message) => message.action === "announce" && message.interval);
  announce(a, ROOM_A, PEER_A);
  await aAck;

  const bAck = nextMessage(b, (message) => message.action === "announce" && message.interval);
  announce(b, ROOM_A, PEER_B);
  await bAck;

  const forwardedOffer = nextMessage(a, (message) => message.offer);
  announce(b, ROOM_A, PEER_B, [{
    offer_id: OFFER_ID,
    offer: { type: "offer", sdp: "v=0\\r\\n" },
  }]);
  const receivedOffer = await forwardedOffer;
  assert.equal(receivedOffer.peer_id, PEER_B);
  assert.equal(receivedOffer.offer_id, OFFER_ID);
  assert.equal(receivedOffer.offer.type, "offer");

  const forwardedAnswer = nextMessage(b, (message) => message.answer);
  a.send(JSON.stringify({
    action: "announce",
    info_hash: ROOM_A,
    peer_id: PEER_A,
    to_peer_id: PEER_B,
    offer_id: OFFER_ID,
    answer: { type: "answer", sdp: "v=0\\r\\n" },
  }));
  const receivedAnswer = await forwardedAnswer;
  assert.equal(receivedAnswer.peer_id, PEER_A);
  assert.equal(receivedAnswer.offer_id, OFFER_ID);
  assert.equal(receivedAnswer.answer.type, "answer");

  const cAck = nextMessage(c, (message) => message.action === "announce" && message.interval);
  announce(c, ROOM_B, PEER_C);
  await cAck;

  let crossRoomOfferReceived = false;
  const onUnexpectedOffer = (raw) => {
    try {
      if (JSON.parse(raw.toString()).offer) crossRoomOfferReceived = true;
    } catch {}
  };
  a.on("message", onUnexpectedOffer);
  c.send(JSON.stringify({
    action: "announce",
    info_hash: ROOM_B,
    peer_id: PEER_C,
    offers: [{ offer_id: "P".repeat(20), offer: { type: "offer", sdp: "v=0\\r\\n" } }],
  }));
  await new Promise((resolve) => setTimeout(resolve, 100));
  a.off("message", onUnexpectedOffer);
  assert.equal(crossRoomOfferReceived, false);
});
