---
name: repo-navigator
description: >-
  Token-efficient codebase navigation and PROJECT_MAP.md maintenance workflow
  for kukps-world. Use at the start of tasks, before reading large files, and
  after adding, renaming, removing, or significantly modifying modules.
---

# Repo Navigator & Context Diet (kukps-world)

## 1. Read Strategy (Minimal Tokens)
1. Start from `PROJECT_MAP.md` — use its `path | role | exports | state` lines to locate the exact target file(s).
2. Never scan `node_modules`, `dist`, `.git`, `package-lock.json`, or unrelated directories.
3. For large files (e.g., `src/App.tsx`, `src/hooks/usePlayerSync.ts`, `src/components/EconomyHud.tsx`), read targeted line ranges (`StartLine`/`EndLine`) or search for the exact symbol instead of re-reading the whole file.
4. Never re-read an unchanged file within the same conversation.
5. Batch independent file reads and edits in parallel in a single turn.

## 2. Targeted Edits & Lean Verification
- Apply minimal surgical diffs (`edit_file`) instead of rewriting entire files.
- Keep terminal output compact when running checks (e.g., `npx tsc --noEmit`, scoped diffs).
- Do not dump large raw payloads, logs, or unchanged file sections into replies.

## 3. Keep `PROJECT_MAP.md` Accurate
Update `PROJECT_MAP.md` in the same task whenever you:
- Add, rename, move, or delete a file
- Add/change exported functions, components, or `localStorage` keys
- Add/change LiveKit DataChannel message types or optional payload fields

Format each entry on one concise line matching the existing schema:
`- \`path\` | role | exports / key props | state / LiveKit payload`

## 4. Handoff / Summary Discipline
- Link touched files with clickable `file://` links.
- State only the concrete changes, verification result (`npx tsc --noEmit`), and any manual checks still needed (e.g., live multiplayer or iOS Safari test).
