import { describe, expect, it } from "vitest";
import { generateRoomCode, isValidRoomCode, normalizeRoomCode } from "@/lib/room-code";

describe("room codes", () => {
  it("normalizes room codes for case, whitespace, and underscores", () => {
    expect(normalizeRoomCode(" mtr_abcd_2345 ")).toBe("mtr-abcd-2345");
  });

  it("accepts valid room codes and rejects malformed values", () => {
    expect(isValidRoomCode("MTR-ABCD-2345")).toBe(true);
    expect(isValidRoomCode("ROOM42")).toBe(true);
    expect(isValidRoomCode("my-room42")).toBe(true);
    expect(normalizeRoomCode("my-room42")).toBe("my-room42");
    expect(isValidRoomCode("A")).toBe(false);
    expect(isValidRoomCode("MTR--ABCD")).toBe(false);
    expect(isValidRoomCode("MTR-ABCD-")).toBe(false);
    expect(isValidRoomCode("MTR-ABCD-2345!")).toBe(false);
  });

  it("generates a valid room code with the expected prefix", () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^MTR-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(isValidRoomCode(code)).toBe(true);
  });
});
