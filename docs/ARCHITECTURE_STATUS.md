# MiroTalkSLS architecture and implementation status

## Data path

- Browser UI and local device media run in the browser.
- WebTorrent WebSocket trackers are rendezvous/signaling services.
- Tracker messages exchange WebRTC SDP offers and answers.
- Once negotiated, audio/video and chat use peer-to-peer WebRTC connections.
- Render serves the static web application. It is not a signaling or media relay.
- Supabase is optional and is limited to room metadata.

## Implemented

- WebTorrent tracker WebSocket connections and periodic announces.
- SDP offer / answer exchange through tracker protocol.
- Multiple configured tracker endpoints and reconnect attempts.
- WebRTC peer connections, remote media streams and DataChannel chat.
- ICE server configuration in the meeting settings.
- Supabase room metadata RPC and Render static-site blueprint.

## Not implemented

- Nostr NIP-01 event publishing/subscription as a live signaling transport.
- MQTT over WebSocket publish/subscribe as a live signaling transport.
- Automatic cross-transport peer discovery and failover.
- A production-grade abuse prevention/rate-limiting service for public room creation.

Nostr event signing is not silently emulated: a production browser implementation needs an explicit key-management strategy (for example, a user-approved NIP-07 signer or a carefully reviewed ephemeral-key implementation). MQTT requires a compatible broker, topic isolation, message validation, and lifecycle handling. These should be implemented as actual transports before being enabled in the meeting UI.

## Security and privacy boundaries

- Room identifiers are hashed for WebTorrent tracker info_hash, but this is not encryption or access control.
- Public trackers may observe client IP addresses, info_hash values, SDP and ICE information.
- WebRTC encryption protects media in transit between peers, but does not hide network metadata from rendezvous services.
- Supabase anon keys are public client identifiers, not secrets. Never ship service_role keys to the browser.
- Do not persist SDP, ICE, media, chat content, or private signing keys in Supabase.
- A TURN server relays media and changes the direct-only network path. Clearly disclose this if enabled.
- A room code is not authentication. Do not use this app for confidential meetings until identity, room access, abuse controls, and cross-browser tests have been reviewed.

## Release checklist

- [ ] CI typecheck, tests and production build pass.
- [ ] Deploy the Render Static Site from the main branch.
- [ ] Verify deep-link rewrite on a room URL.
- [ ] Test two browsers on separate devices and networks.
- [ ] Test microphone, camera, screen sharing, chat and participant leave/rejoin.
- [ ] Test tracker loss and reconnect.
- [ ] Test STUN and TURN behavior on restrictive networks.
- [ ] Review privacy notice and public tracker implications.
- [ ] Implement and test Nostr and MQTT before advertising them as supported.
