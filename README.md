# MiroTalkSLS

MiroTalkSLS is a browser-first peer-to-peer meeting application.

Browsers use configurable public rendezvous services (WebTorrent WebSocket trackers, Nostr relays, and MQTT-over-WebSocket brokers) for discovery/signaling, then attempt direct WebRTC connections. Rendezvous services are not media relays.

> **Early development:** remote peer discovery and production multi-peer signaling are not yet implemented or verified. Do not use this project for sensitive meetings.

## Planned architecture

- **Frontend:** React, TypeScript, Vite
- **Media:** WebRTC peer connections in the browser
- **Rendezvous:** configurable WebTorrent trackers, Nostr relays, and MQTT-over-WebSocket brokers
- **Persistence:** Supabase for non-sensitive room metadata only
- **Hosting:** Render Static Site

## Important privacy and connectivity notes

- Rendezvous services are for discovery/signaling only; audio/video should travel directly between browsers.
- Direct connectivity is not guaranteed. NATs, firewalls, and restrictive networks can prevent a direct connection.
- A TURN service may be needed in some networks. TURN relays media and changes the network/privacy model.
- Do not store SDP, ICE candidates, media, private keys, or end-to-end chat content in Supabase.
- Never put a Supabase service-role key in browser code.
- Do not use unverified public endpoints as production defaults.

## Deployment plan

Render Static Site:
- Build command: `npm ci && npm run build`
- Publish directory: `dist`

Supabase environment variables:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

The actual schema, RLS policies, and environment configuration must be reviewed and tested before public launch.

## UI references

The interface information architecture is informed by:
- https://github.com/miroslavpejic85/mirotalk
- https://github.com/miroslavpejic85/mirotalksfu

This project should use an independent implementation. Review upstream licenses and preserve required notices before adapting any source code or assets.
