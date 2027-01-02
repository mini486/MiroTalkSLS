export interface WebRtcConfig {
  iceServers: RTCIceServer[];
  iceTransportPolicy: RTCIceTransportPolicy;
}

export const defaultWebRtcConfig: WebRtcConfig = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
  ],
  iceTransportPolicy: "all",
};

export function parseIceServers(text: string): RTCIceServer[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("ICE configuration must be a non-empty JSON array.");
  }

  return parsed.map((entry: unknown, index: number) => {
    if (typeof entry !== "object" || entry === null) {
      throw new Error(`ICE server ${index + 1} must be an object.`);
    }

    const record = entry as Record<string, unknown>;
    const urls = record["urls"];
    const validUrls =
      typeof urls === "string"
        ? urls.length > 0
        : Array.isArray(urls) && urls.length > 0 && urls.every((url) => typeof url === "string");

    if (!validUrls) {
      throw new Error(`ICE server ${index + 1} needs a urls string or string array.`);
    }

    const username = record["username"];
    const credential = record["credential"];
    if (username !== undefined && typeof username !== "string") {
      throw new Error(`ICE server ${index + 1} has an invalid username.`);
    }
    if (credential !== undefined && typeof credential !== "string") {
      throw new Error(`ICE server ${index + 1} has an invalid credential.`);
    }

    return {
      urls: urls as string | string[],
      ...(username === undefined ? {} : { username }),
      ...(credential === undefined ? {} : { credential }),
    };
  });
}

export function stringifyIceServers(servers: RTCIceServer[]): string {
  return JSON.stringify(servers, null, 2);
}

export function hasTurnServer(servers: RTCIceServer[]): boolean {
  return servers.some((server) => {
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls];
    return urls.some((url) => url.startsWith("turn:") || url.startsWith("turns:"));
  });
}

export function createPeerConnection(config: WebRtcConfig): RTCPeerConnection {
  if (typeof RTCPeerConnection === "undefined") {
    throw new Error("RTCPeerConnection is not available in this browser.");
  }

  return new RTCPeerConnection({
    iceServers: config.iceServers,
    iceTransportPolicy: config.iceTransportPolicy,
  });
}