import assert from "node:assert/strict";
import test from "node:test";
import { createRoomHost } from "./room-host.mjs";

const ROOM = "r".repeat(20);
const id = (letter) => letter.repeat(40);

function setup(options = {}) {
  const host = createRoomHost({
    send: (socket, message) => socket.inbox.push(message),
    dropFromSignaling: (_room, socket, block) => { if (block) socket.blocked = true; },
    ...options,
  });
  const join = (letter, extra = {}) => {
    const socket = { inbox: [], close() { this.closed = true; } };
    host.handle(socket, { type: "hello", uuid: `uuid-${letter}`, name: letter, ...extra }, ROOM, id(letter));
    return socket;
  };
  const order = (socket, message) => host.handle(socket, message, ROOM, "");
  const types = (socket) => socket.inbox.map((message) => message.type);
  const last = (socket, type) => socket.inbox.filter((message) => message.type === type).at(-1);
  return { host, join, order, types, last };
}

test("the first to join is the presenter and only presenters give orders", () => {
  const { join, order, last } = setup();
  const a = join("a");
  const b = join("b");
  assert.deepEqual(last(b, "state").state.presenters, [id("a")]);

  order(b, { type: "command", command: "mute", target: id("a") });
  order(b, { type: "security", joinLock: true });
  assert.equal(last(a, "command"), undefined);
  assert.equal(last(a, "state").state.joinLock, false);

  order(a, { type: "command", command: "mute", target: "all" });
  assert.equal(last(b, "command").command, "mute");
});

test("a granted role can be taken back, the original one cannot", () => {
  const { join, order, last } = setup();
  const a = join("a");
  const b = join("b");
  order(a, { type: "role", target: id("b"), grant: true });
  assert.deepEqual(last(a, "state").state.granted, [id("b")]);
  order(b, { type: "role", target: id("a"), grant: false });
  assert.deepEqual(last(a, "state").state.presenters, [id("a"), id("b")]);
  order(a, { type: "role", target: id("b"), grant: false });
  assert.deepEqual(last(a, "state").state.presenters, [id("a")]);
});

test("lock, password, lobby and ban keep people out", () => {
  const { host, join, order, types, last } = setup();
  const a = join("a");

  order(a, { type: "security", joinLock: true });
  const b = join("b");
  assert.deepEqual(types(b), ["locked"]);
  assert.equal(host.mayAnnounce(b, ROOM, id("b")), false);

  order(a, { type: "security", joinLock: false, password: "pw" });
  assert.deepEqual(types(join("c")), ["password"]);
  assert.equal(types(join("c", { password: "pw" }))[0], "welcome");

  order(a, { type: "security", password: "", lobby: true });
  const d = join("d");
  assert.deepEqual(types(d), ["waiting"]);
  assert.equal(last(a, "lobbyList").peers[0].name, "d");
  order(a, { type: "lobby", decision: "accept", target: id("d") });
  assert.ok(types(d).includes("welcome"));

  order(a, { type: "eject", target: id("d"), ban: true, reason: "bye" });
  assert.equal(last(d, "ejected").reason, "bye");
  assert.equal(d.blocked, true);
  assert.deepEqual(types(join("d")), ["banned"]);
});

test("someone takes over when the presenter stays away, and a returning one keeps the role", async () => {
  const { host, join, last } = setup({ handoverMs: 20 });
  const a = join("a");
  const b = join("b");
  host.leave(a);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(last(b, "state").state.presenters, [id("b")]);
  join("a");
  assert.deepEqual(last(b, "state").state.presenters.sort(), [id("a"), id("b")]);
});

test("a newcomer to an emptied room starts it over", () => {
  const { host, join, order, types, last } = setup();
  const a = join("a");
  order(a, { type: "security", joinLock: true });
  host.leave(a);
  const b = join("b");
  assert.equal(types(b)[0], "welcome");
  assert.deepEqual(last(b, "state").state.presenters, [id("b")]);
});
