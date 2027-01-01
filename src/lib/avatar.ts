import type { CSSProperties } from "react";

/**
 * Builds stable initials and a deterministic fallback color from the first
 * two UTF-16 code units of the peer name, matching MiroTalk's avatar formula.
 */
export function getAvatarInitials(name: string): string {
  return Array.from(name.trim()).slice(0, 2).join("").toLocaleUpperCase() || "?";
}

export function getAvatarStyle(name: string): CSSProperties {
  const trimmedName = name.trim();
  const charCodeRed = trimmedName.charCodeAt(0) || 0;
  const charCodeGreen = trimmedName.charCodeAt(1) || charCodeRed;
  const red = Math.pow(charCodeRed, 7) % 200;
  const green = Math.pow(charCodeGreen, 7) % 200;
  const blue = (red + green) % 200;

  return {
    background: `rgb(${red}, ${green}, ${blue})`,
    backgroundImage: "none",
    color: "#ffffff",
  };
}
