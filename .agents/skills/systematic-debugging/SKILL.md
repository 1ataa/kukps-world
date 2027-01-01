---
name: systematic-debugging
description: >-
  Root-cause-first 4-phase debugging workflow tailored for kukps-world (LiveKit
  DataChannel sync, hand-holding, single-occupancy, economy/fishing,
  localStorage compatibility, and mobile Safari). Use whenever investigating a
  bug, sync glitch, broken interaction, UI overlap, or unexpected runtime
  behavior.
---

# Systematic Debugging (kukps-world)

Do not guess-patch symptoms. Follow all four phases in order.

## Phase 1 — Reproduce & Isolate
1. Use `PROJECT_MAP.md` to pinpoint only the responsible file(s).
2. Classify the failure domain:
   - **Local state / render** (React closure, `useEffect` deps, `useFrame` ref)
   - **Multiplayer sync** (LiveKit DataChannel packet shape, ordering, throttling, dedup)
   - **Interaction / input** (raycast pass-through, keybinding conflict, mobile touch)
   - **Platform-specific** (iOS/iPadOS Safari audio, Canvas 2D Thai text, input auto-zoom, viewport height)
   - **Persistence / migration** (`localStorage` key/schema, `KUKPS2:`/`KUKPS1:` transfer code)
3. Identify the exact condition that triggers the bug before reading unrelated modules.

## Phase 2 — Trace Root Cause
Check high-frequency `kukps-world` culprits:
- **Mutable vs React state mismatch:** reading stale closure values instead of `localPlayerState` / `remotePlayersMap` (or forgetting to trigger subscriber notifications).
- **Backward-compatibility gap:** new LiveKit payload fields not marked optional (`?`) or missing safe defaults when older clients omit them.
- **Event bleed-through:** missing `e.stopPropagation()` on clickable meshes/HUD buttons, or keyboard events firing movement/hotkeys (`WASD`, `E`, `G`, `H`, `1`-`7`) while typing in an input.
- **Hand-holding / occupancy races:** `isSlotOccupied`, `occupiedAt`, 3.5s handshake grace guard, or `heldLeaderPoseRef` yaw/position tick conflict between `App.tsx` and `RemotePlayers.tsx`.
- **Slash command leak:** any chat text starting with `/` must be intercepted locally before DataChannel broadcast.
- **Security leak:** verify `kukps_owner_verified_hash` is never serialized into transfer codes or broadcast raw.
- **Coordinate / math edge cases:** angle wraparound (`atan2` deltas), un-clamped `dt`, XZ interact-range checks (`isWithinInteractRange`).

## Phase 3 — Minimal Defense-in-Depth Fix
1. Fix the root cause with the smallest targeted diff; do not rewrite unrelated code.
2. Add narrow guards where invalid states can enter (e.g., missing remote ID, expired slot lock, non-finite coordinates, empty inventory slot).
3. Keep all existing `localStorage` keys/schemas and DataChannel contracts backward-compatible.

## Phase 4 — Verify & Prevent Regression
1. Run `npx tsc --noEmit`.
2. Mentally walk through affected paths:
   - Desktop mouse/keyboard + mobile/portrait touch
   - iOS/iPadOS Safari constraints (no `backdrop-blur` on `<Html>`, `font-size >= 16px`, 3-arg `fillText`, `webAudioMix: true`)
   - Photo Mode visibility
   - Local player + remote peer perspective for synced features
3. Report the root cause and exact fix concisely.
