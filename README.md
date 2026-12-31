# MiroTalkSLS

MiroTalkSLS is an early browser-first peer-to-peer meeting project.

Browsers are intended to use configurable public WebTorrent WebSocket trackers, Nostr relays, or MQTT-over-WebSocket brokers as rendezvous/signaling transports, then attempt direct WebRTC connections. These services are not intended to relay audio or video.

> **Development status:** this repository currently provides the meeting UI, local device preview, room navigation, optional Supabase room metadata creation, WebRTC configuration controls, and WebSocket endpoint reachability probes. It does **not** yet implement verified WebTorrent/Nostr/MQTT message exchange, remote peer discovery, SDP/ICE signaling, remote media, or end-to-end chat. Do not use it for sensitive meetings.

## Stack

- React + TypeScript + Vite
- TanStack Router
- WebRTC browser APIs (local media preview only in this milestone)
- Optional Supabase storage for non-sensitive room metadata
- Render Static Site hosting
- PWA manifest and SVG app branding

## Local development

Requires Bun (the repository includes `bun.lock`).

```bash
bun install --frozen-lockfile
bun run dev
```

Checks:

```bash
bun run test
bun run build
```

The current repository has a pre-existing set of formatting/lint warnings. Do not run a broad auto-format over unrelated UI files as part of a feature change.

## Supabase

1. Create a Supabase project.
2. Run `supabase/migrations/20261231000000_initial_schema.sql` in the Supabase SQL Editor.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Render environment.
4. Never expose a service-role key in browser code.

When configured, creating a room attempts to save only its code and a short title through the `create_room_metadata` RPC. The app continues to work if Supabase is not configured. Browser clients do not receive direct table read/write access. Do not store SDP, ICE candidates, media, private keys, or chat messages in Supabase. Add server-side abuse controls before opening this anonymous RPC to broad public use.

## Render

Create a **Static Site** connected to this repository, or use the included `render.yaml` blueprint:

- Build command: `bun install --frozen-lockfile && bun run build`
- Publish directory: `dist`

Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Render only if Supabase is enabled. These are public browser configuration values; never add a service-role key.

## Network and privacy notes

- Public rendezvous services are signaling/discovery infrastructure, not media relays.
- Direct WebRTC connectivity is not guaranteed across all NATs and firewalls.
- A TURN server may be needed on restrictive networks. TURN relays media and changes the network/privacy model.
- Do not configure unverified public endpoints as production defaults.
- WebTorrent, Nostr, and MQTT adapters remain scaffolds; opening a WebSocket endpoint is not proof of protocol compatibility or peer discovery.

## UI references

The information architecture was informed by:
- https://github.com/miroslavpejic85/mirotalk
- https://github.com/miroslavpejic85/mirotalksfu

This project is an independent implementation. Review the upstream licenses and preserve attribution if source code or assets are adapted.
