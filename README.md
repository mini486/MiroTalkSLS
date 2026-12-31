# MiroTalkSLS

MiroTalkSLS is an early browser-first peer-to-peer meeting project.

Browsers are intended to use configurable public WebTorrent WebSocket trackers, Nostr relays, or MQTT-over-WebSocket brokers as rendezvous/signaling transports, then attempt direct WebRTC connections. These services are not intended to relay audio or video.

> **Development status:** this repository currently provides the user interface, local device preview, room navigation, and signaling adapter scaffolding. It does not yet implement verified multi-peer discovery, signaling, remote media, or end-to-end chat. Do not use it for sensitive meetings.

## Stack

- React + TypeScript + Vite
- TanStack Router
- WebRTC browser APIs (local media preview in this milestone)
- Optional Supabase storage for non-sensitive room metadata
- Render Static Site hosting

## Local development

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Checks:

```bash
npm run lint
npm test
npm run build
```

## Supabase

1. Create a Supabase project.
2. Run `supabase/migrations/20261231000000_initial_schema.sql` in the Supabase SQL Editor.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Render environment.
4. Never expose a service-role key in browser code.

The database is limited to non-sensitive room metadata. Browser clients have no direct table read/write access; room creation uses a narrowly scoped RPC and does not expose a room directory. Do not store SDP, ICE candidates, media, private keys, or chat messages. Review the SQL and apply abuse/rate-limit protections before production.

## Render

Create a **Static Site** connected to this repository:

- Build command: `npm install && npm run build`
- Publish directory: `dist`

The included `render.yaml` configures SPA fallback routing. Add the two Supabase environment variables in Render only if Supabase is enabled.

## Network and privacy notes

- Public rendezvous services are signaling/discovery infrastructure, not media relays.
- Direct WebRTC connectivity is not guaranteed across all NATs and firewalls.
- A TURN server may be needed on restrictive networks. TURN relays media and changes the network/privacy model.
- Do not configure unverified public endpoints as production defaults.
- WebTorrent, Nostr, and MQTT adapters are scaffolds only in this milestone.

## UI references

The information architecture was informed by:
- https://github.com/miroslavpejic85/mirotalk
- https://github.com/miroslavpejic85/mirotalksfu

This project is an independent implementation. Review the upstream licenses and preserve attribution if source code or assets are adapted.
