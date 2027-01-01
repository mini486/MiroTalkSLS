import type { CSSProperties } from "react";

const AVATAR_GRADIENTS = [
  ["#4f8df7", "#2852a8"],
  ["#9b6cf0", "#5833a0"],
  ["#e8759a", "#a83f69"],
  ["#e99a55", "#a9502e"],
  ["#27b6a5", "#167064"],
  ["#5eaf72", "#286a45"],
  ["#d2a84d", "#8a6424"],
  ["#4ca9c8", "#28627f"],
] as const;

/**
 * Builds a stable fallback avatar from the first two Unicode characters.
 * The same two-character prefix always gets the same initials and gradient.
 */
export function getAvatarInitials(name: string): string {
  return Array.from(name.trim()).slice(0, 2).join("").toLocaleUpperCase() || "?";
}

export function getAvatarStyle(name: string): CSSProperties {
  const chars = Array.from(name.trim()).slice(0, 2);
  let hash = 0;

  for (const char of chars) {
    hash = (Math.imul(hash, 31) + char.codePointAt(0)!) >>> 0;
  }

  const [start, end] = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return {
    background: `linear-gradient(135deg, ${start}, ${end})`,
    color: "#ffffff",
  };
}
