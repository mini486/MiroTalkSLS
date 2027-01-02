import { REJOIN_KEY } from "@/components/meeting/connection-banner";

/**
 * Refreshing a room page (pre-join or meeting) goes back to the room-name screen.
 * Opening an invite link is not a refresh, and the reload after a lost connection rejoins.
 * Call once, before the router reads the address.
 */
export function redirectReloadedRoomToHome(): void {
  const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (navigation?.type !== "reload" || !window.location.pathname.startsWith("/room/")) return;
  if (globalThis.sessionStorage?.getItem(REJOIN_KEY)) return;
  window.history.replaceState(null, "", "/");
}
