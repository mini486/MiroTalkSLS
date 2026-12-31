import { describe, expect, it } from "vitest";
import { canAcceptPeer } from "@/lib/signaling/webtorrent-mesh";

describe("mesh peer capacity", () => {
  it("allows a new peer while fewer than five peers and pending offers exist", () => {
    expect(canAcceptPeer(0, 0)).toBe(true);
    expect(canAcceptPeer(3, 1)).toBe(true);
  });

  it("rejects new peers when the combined peer and pending-offer limit is reached", () => {
    expect(canAcceptPeer(5, 0)).toBe(false);
    expect(canAcceptPeer(3, 2)).toBe(false);
    expect(canAcceptPeer(4, 2)).toBe(false);
  });
});
