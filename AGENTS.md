# Blind Build

Hackathon project (Agora Edtech Sprint HCM, deadline 2026-12-28 22:00 UTC = 03:30 IST Dec 29).

- Source of truth: docs/BUILD_BRIEF.md. Read it fully before any work.
- Lane prompts: docs/prompts/LANES.md. Edit only files your lane owns (brief §5).
- Only the orchestrator edits shared/src/types.ts and shared/src/events.ts. Request changes in docs/HANDOFF.md.
- Before calling anything done: `npm run check` passes, it was checked in a browser, and there's a HANDOFF.md entry.
- The builder must never receive the target scene before reveal.
- Scoring is deterministic code. The LLM only writes debrief wording and always has a template fallback.

## Commands

- `npm run dev` — builds `@bb/shared`, then runs server (port 3000) and client (port 5173, proxying `/api` and `/socket.io`).
- `npm run build` — builds `shared`, `server`, and `client`.
- `npm start` — serves `server/dist/index.js` (and `client/dist`).
- `npm run check` — typecheck, lint, and Vitest unit tests.
- `npm run format:check` — Prettier check.
