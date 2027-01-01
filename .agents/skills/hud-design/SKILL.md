---
name: hud-design
description: >-
  Mobile-first dark frosted-glass HUD, modal, and low-poly visual design guide
  for kukps-world. Use when creating or restyling HUD buttons, popovers,
  modals, chat/social panels, mobile layouts, or choosing colors and
  silhouettes for new 3D props and outfits.
---

# HUD & Visual Design (kukps-world)

## 1. Visual Consistency
- Match the existing frosted dark glass language in `src/App.css` rather than introducing ad-hoc themes.
- Reuse established classes where applicable (`.top-left-hud`, `.top-right-hud`, `.hud-icon-btn`, `.scene-html-pill`, `.emote-popover`, `.photo-mode-active`).
- Respect Photo Mode: hide non-essential HUD/prompts when Photo Mode is active.
- Prefer crisp icons or short Thai labels; avoid emoji clutter on primary controls.

## 2. Mobile, Portrait & Safe-Area Layout
- Design for `100vw × 100dvh` with `viewport-fit=cover` safe-area insets.
- Verify behavior across the project's breakpoints: `<=1024px`, `<=768px`/portrait, `pointer: coarse`, short landscape (`<=560px` height), and narrow (`<=400px`) screens.
- Keep bottom-left clear for the dynamic touch joystick (`45vw × 55dvh`) and stagger floating action buttons vertically (e.g., `bottom: 72px`, `bottom: 122px`) so buttons never collide.
- Convert tall popovers/modals to compact scrollable sheets on portrait/short viewports.

## 3. Input & Click Hygiene
- Add `e.stopPropagation()` on every clickable button, card, backdrop, and interactive row so clicks never leak into the 3D scene.
- Stop keyboard event propagation (`onKeyDown`) on text inputs/textareas so typing does not trigger WASD movement or game shortcuts.
- Enforce `font-size >= 16px` (`text-base`) on every `<input>` and `<textarea>` to prevent iOS/iPadOS Safari auto-zoom.

## 4. Thai Typography & Readability
- Maintain clear foreground/background contrast over both bright `day` skies and dark `night` scenes.
- Leave comfortable vertical padding and `line-height` so Thai upper/lower vowels and tone marks never clip inside pills or scrollable panels.

## 5. Low-Poly 3D Harmony
- Use cohesive matte/pastel palettes and clean readable silhouettes at typical third-person camera distance.
- Test lighting contrast mentally across all three `SkyAtmosphere` modes (`day`, `sunset`, `night`).
- Avoid adding `pointLight`s to decorative props; rely on emissive accents at night.

## 6. Verification
1. Confirm Photo Mode hiding, `e.stopPropagation()`, and `>=16px` input font size.
2. Run `npx tsc --noEmit`.
