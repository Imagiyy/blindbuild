# Handoff Log

Append-only coordination log across lanes.

## Contract changes

- **2026-12-24 — `contract-v1` frozen (M0):** Initial `shared/src/types.ts`, `shared/src/schemas.ts`, `shared/src/events.ts`, `shared/src/catalog.ts` (31 object kinds), and 2 validated scenes (`tutorial`, `bedroom_a2`).

## Requests

_None yet. Add requests for changes outside your lane (especially `shared/src/types.ts` or `shared/src/events.ts`) here._

## Log

### 2026-12-24 — M0 Orchestrator

- **Done:** Initialized git (`main`), created npm workspaces (`shared`, `server`, `client`), root configs (TS strict, ESLint 9 flat config, Prettier, `.env.example`, `.gitignore`), frozen `contract-v1`, 31-kind catalog, 2 validated scenes (`tutorial`, `bedroom_a2`), Express + Socket.IO server skeleton with zod validation stubs, Vite + React + Tailwind client skeleton with 5 route stubs and live socket connection status.
- **How to test:** Run `npm i && npm run check && npm run dev`, open `http://localhost:5173`, confirm `Socket: connected` appears and server logs the connection; `curl http://localhost:3000/api/health` returns `{ ok: true }`.
- **Verified in M0:** `npm run format:check`, `npm run check` (`typecheck` + `lint` + 4 Vitest tests), and `npm run build` all pass. Verified `/api/health` (direct & via Vite proxy), HTML served at `:5173`, and WebSocket `socket.io-client` connection + `room:create` zod-validated ack via Vite proxy (`[socket] connected` logged on server). Real-browser check via Chrome DevTools MCP was blocked on Chrome's "Allow remote debugging?" approval dialog.
- **Known gaps:** Socket event handlers are TODO stubs (Lane A); `seed:demo` and `e2e` scripts are placeholders until Lanes E and F land.
- **Next:** Start Wave 1 lanes (A: server/store, B: client UI/art, C: scoring/scenes) in parallel from `contract-v1`.
