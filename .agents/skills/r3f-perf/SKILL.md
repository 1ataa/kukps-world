---
name: r3f-perf
description: >-
  Three.js and React Three Fiber performance, low-poly asset budgeting, memory
  disposal, and iOS/iPadOS Safari safety checklist for kukps-world. Use when
  creating or editing 3D scene components, meshes, useFrame loops, CanvasTexture
  generators, lights, particles, or optimizing FPS and memory usage.
---

# R3F & Three.js Performance (kukps-world)

## 1. Frame Loop (`useFrame`) Hygiene
- Never call React `setState` inside `useFrame`. Mutate Three.js refs or module-level mutable state (`localPlayerState`, `smoothedPlayerTransforms`, etc.) directly.
- Never use `useFrame` with `priority > 0`.
- Clamp frame delta when animating or smoothing: `const dt = Math.min(delta, 0.05)`.
- Hoist scratch objects (`THREE.Vector3`, `THREE.Euler`, `THREE.Quaternion`, `THREE.Color`, `THREE.Matrix4`) outside components or into `useMemo` to avoid GC stutters every frame.
- Avoid creating functions, arrays, or inline object literals inside `useFrame`.

## 2. Geometry, Draw Calls & Lighting Budget
- Keep props low-poly and reuse shared `BufferGeometry` and `Material` instances across repeated meshes (or use `InstancedMesh` when rendering many identical items).
- Set `raycast={() => null}` on purely decorative or held visual meshes (name tags, particles, held items) so pointer raycasts stay cheap.
- Avoid adding `pointLight`s for small visual effects (sparkles, held items, props); use emissive materials, glow rings, or additive sprites instead.
- Keep `<Canvas dpr={[1, 1.5]}>` intact; avoid heavy post-processing passes that hurt mobile GPUs.

## 3. Memory Disposal
- Every manually allocated `CanvasTexture`, `BufferGeometry`, `Material`, or `ShaderMaterial` MUST be `.dispose()`d in a `useEffect` cleanup on unmount (and old textures disposed before replacement).
- Never recreate `CanvasTexture` on every render; memoize or throttle redraws (only redraw when source values actually change).

## 4. React Re-render Isolation
- Subscribe components only to the narrowest state slice needed (use throttled `setInterval` or targeted store subscriptions rather than pushing rapid 3D coordinates into React state).
- Use `e.stopPropagation()` on clickable 3D meshes so clicks do not pass through to ground/players behind them.

## 5. iOS/iPadOS Safari Canvas 2D & `<Html>` Rules
- On `CanvasTexture` with Thai text:
  - Use 1:1 canvas pixel dimensions — never call `ctx.scale(dpr, dpr)`.
  - Set `ctx.direction = 'ltr'` and `ctx.textBaseline = 'alphabetic'`.
  - Use 3-arg `ctx.fillText(text, x, y)` and calculate left-aligned positions manually; never use 4-arg `fillText(..., maxWidth)`.
- Never put CSS `backdrop-blur` on 3D `<Html>` overlays; keep `<Html>` DOM minimal and cull distant labels/bubbles.
- Preserve Web Audio `GainNode` streaming (`lofi.mp3`) and LiveKit `webAudioMix: true`.

## 6. Verification Checklist
Before finishing 3D changes:
1. Scan your diff for: `setState` in `useFrame`, `new THREE.` in `useFrame`, missing `.dispose()`, `priority > 0`, `backdrop-blur` on `<Html>`, 4-arg `fillText`, and missing `e.stopPropagation()`.
2. Run `npx tsc --noEmit`.
