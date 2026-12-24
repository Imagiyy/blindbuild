# Handoff Log

Append-only coordination log across lanes.

## Contract changes

- **2026-12-24 — `contract-v1` frozen (M0):** Initial `shared/src/types.ts`, `shared/src/schemas.ts`, `shared/src/events.ts`, `shared/src/catalog.ts` (31 object kinds), and 2 validated scenes (`tutorial`, `bedroom_a2`).

## Requests

- **Lane C → Orchestrator:** Consider adding `"living_room"` to `SceneTheme` in `shared/src/types.ts` and `SceneThemeSchema` in `shared/src/schemas.ts`. Currently `shared/src/scenes/living_b1.json` uses `"office"` to pass frozen `contract-v1`.

## Log

### 2026-12-24 — M0 Orchestrator

- **Done:** Initialized git (`main`), created npm workspaces (`shared`, `server`, `client`), root configs (TS strict, ESLint 9 flat config, Prettier, `.env.example`, `.gitignore`), frozen `contract-v1`, 31-kind catalog, 2 validated scenes (`tutorial`, `bedroom_a2`), Express + Socket.IO server skeleton with zod validation stubs, Vite + React + Tailwind client skeleton with 5 route stubs and live socket connection status.
- **How to test:** Run `npm i && npm run check && npm run dev`, open `http://localhost:5173`, confirm `Socket: connected` appears and server logs the connection; `curl http://localhost:3000/api/health` returns `{ ok: true }`.
- **Verified in M0:** `npm run format:check`, `npm run check` (`typecheck` + `lint` + 4 Vitest tests), and `npm run build` all pass. Verified `/api/health` (direct & via Vite proxy), HTML served at `:5173`, and WebSocket `socket.io-client` connection + `room:create` zod-validated ack via Vite proxy (`[socket] connected` logged on server). Real-browser check via Chrome DevTools MCP was blocked on Chrome's "Allow remote debugging?" approval dialog.
- **Known gaps:** Socket event handlers are TODO stubs (Lane A); `seed:demo` and `e2e` scripts are placeholders until Lanes E and F land.
- **Next:** Start Wave 1 lanes (A: server/store, B: client UI/art, C: scoring/scenes) in parallel from `contract-v1`.

### 2026-12-24 — Lane C (Scoring, Attribution, Scenes)

- **Done:** Implemented pure deterministic scoring (`shared/src/scoring/`: `config.ts`, `geometry.ts`, `matcher.ts`, `relations.ts`, `score.ts`), attribution + spatial phrase lexicon (`shared/src/attribution/`: `lexicon.ts`, `attribute.ts`), `FIXTURE_LABELS`/`FIXTURE_SYNONYMS` in `catalog.ts`, all 7 validated scenes (`tutorial`, `bedroom_a2`, `classroom_a2`, `kitchen_b1`, `living_b1`, `hotel_lobby_b1`, `ward_b2` with full `hintsVi`), `docs/SCORING.md`, fairness sim (`shared/scripts/sim.mjs` via `npm run -w shared sim`), and 57 unit tests across 5 test files (54 new + 3 existing contract tests).
- **Exported API (`@bb/shared`):** `scoreBuild(scene, build)`, `attribute(scene, score, utterances, moves)`, `matchInstances`, `computeRelations`, `describeRelation`, `SCORING_CONFIG`, `ATTRIBUTION_CONFIG`, `SPATIAL_LEXICON`, `findSpatialPhrases`, `FIXTURE_LABELS`, `SCENES`.
- **How to test:** Run `npm run check && npm run build && npm run -w shared sim`.
- **Known gaps:** `living_b1.json` uses `theme: "office"` pending `SceneTheme` request above. `npm run -w shared sim` runs exact §9.3–§9.4 math; swapping two same-kind colors scores 90–96 (3 stars) while emitting two severity-3 `wrong_color` errors (flagged for playtest fairness review).
