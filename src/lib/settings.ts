import { defaultSignalingSettings } from "./signaling/defaults";
import type { SignalingSettings } from "./signaling/types";
import { defaultWebRtcConfig } from "./webrtc/config";
import type { WebRtcConfig } from "./webrtc/config";

export interface AppSettings {
  signaling: SignalingSettings;
  webrtc: WebRtcConfig;
  connection: { stabilityMode: boolean };
}

export function createDefaultSettings(): AppSettings {
  return {
    signaling: {
      adapter: defaultSignalingSettings.adapter,
      endpoints: {
        webtorrent: [...defaultSignalingSettings.endpoints.webtorrent],
        nostr: [...defaultSignalingSettings.endpoints.nostr],
        mqtt: [...defaultSignalingSettings.endpoints.mqtt],
      },
    },
    connection: { stabilityMode: false },
    webrtc: {
      iceServers: defaultWebRtcConfig.iceServers.map((server) => ({
        ...server,
        urls: Array.isArray(server.urls) ? [...server.urls] : server.urls,
      })),
      iceTransportPolicy: defaultWebRtcConfig.iceTransportPolicy,
    },
  };
}