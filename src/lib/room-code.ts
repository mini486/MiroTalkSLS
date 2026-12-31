const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "").replace(/_/g, "-");
}

export function isValidRoomCode(value: string): boolean {
  const normalized = normalizeRoomCode(value);
  return (
    normalized.length >= 4 &&
    normalized.length <= 64 &&
    /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(normalized)
  );
}

export function generateRoomCode(): string {
  const values = new Uint8Array(8);
  globalThis.crypto.getRandomValues(values);
  let body = "";

  for (let index = 0; index < values.length; index += 1) {
    if (index === 4) body += "-";
    const value = values[index] ?? 0;
    body += ROOM_ALPHABET[value % ROOM_ALPHABET.length] ?? "A";
  }

  return `MTR-${body}`;
}