# Decisions Log

Append-only log of architecture, product, and content decisions.

## 2026-12-24 — M0 (Orchestrator)

- **ESM + NodeNext (`shared`, `server`):** Both `shared/` and `server/` use `"type": "module"` with `module: "NodeNext"` and `moduleResolution: "NodeNext"`. Relative imports use `.js` extensions so compiled output runs directly on Node 20/22 while remaining compatible with `tsx`, `vitest`, and `vite`.
- **JSON imports:** `shared/src/scenes/index.ts` imports scene JSON files with `with { type: "json" }` (supported by Node 22, TypeScript 5.7, Vite 6, and Vitest 2).
- **Project references for `@bb/shared`:** `tsconfig.base.json` defines `paths: { "@bb/shared": ["shared/src/index.ts"] }`. Workspace tsconfigs (`server`, `client`) clear `paths` and use TypeScript project references to `../shared`, avoiding TS6059 `rootDir` errors. `predev` and `typecheck` rebuild `shared` first so `dist/` is always fresh.
- **Rotation convention:** `0°` faces front/bottom (`y+`, door side); `90°` faces right (`x+`); `180°` faces back/top (`y-`, back wall); `270°` faces left (`x-`). Documented in `shared/src/catalog.ts`.
- **Tailwind CSS v3:** Selected Tailwind CSS `^3.4.17` with PostCSS/Autoprefixer for predictable configuration with Vite 6 and React 18.
- **Vitest 3 + Vite 6 override:** Upgraded `vitest` to `^3.0.9` and added root `"overrides": { "vite": "^6.0.6" }` so npm workspaces resolve a single hoisted Vite 6 instance and avoid duplicate-type conflicts in `client/vite.config.ts`.
- **Lean M0 dependencies:** `better-sqlite3`, `@anthropic-ai/sdk`, `qrcode`, `framer-motion`, and `@playwright/test` are deferred to the lanes that own them (A, D, B, F) to keep M0 fast and avoid unneeded native builds early.
- **Contract v1 (`events.ts`):** `RoomStatePayload`, `RoomSceneView`, `BuildStatePayload` (with optional `placements` + `placedCount` so describers only receive the count), and `room:create` ack (optional `playerId`) live in `shared/src/events.ts`, keeping `shared/src/types.ts` identical to `BUILD_BRIEF.md` §6.
- **Fixture overlap rule:** `validateScene()` allows placements on top of `rug` fixtures, and rejects overlaps with solid fixtures (`door`, `window`, `wall_shelf`, `board`).

## Pending verification (from BUILD_BRIEF §1)

- Confirm on Devpost: demo video max length, public repo requirement, remote participant eligibility.

## 2026-12-24 — Lane A

- **Room & class code alphabets:** Room codes use 4 unambiguous uppercase letters (`ABCDEFGHJKLMNPQRSTUVWXYZ`, no `O`/`I`/`0`/`1`). Class codes use 6 unambiguous uppercase alphanumeric characters (no `O`/`I`/`0`/`1`).
- **Support item mutation guard:** Removing a supporting object with items stacked `onTopOf` it returns `HAS_STACKED_ITEM`, and moving/rotating it so a stacked child falls outside its footprint returns `STACKED_ITEM_OUTSIDE`, keeping `MoveEvent` strictly 1:1 with a single `instanceId`.
- **Public replay redaction:** When `GET /api/rounds/:id` lacks a matching participant `playerId` or valid `teacherKey` (header or query), it returns `transcriptIncluded: false` and strips `utterances`, `evidence[].quotes`, `debrief.praise`, and `debrief.items[].said`.
- **SQLite `players.created_at`:** Added `created_at INTEGER NOT NULL DEFAULT 0` to `players` so inserts both with and without timestamps work cleanly.
- **Server factory (`app.ts`):** Extracted `createBlindBuildServer(options)` from `server/src/index.ts` so integration tests bind cleanly to port `0` with `:memory:` SQLite and fast configurable timer intervals.
- **Transcript state in `store.ts`:** `transcript` keeps final utterances sorted by server-stamped `t` plus the latest interim utterance per `playerId` (replaced in-place and removed once final arrives), so UI components can render grey live interims directly from `transcript` while `selectFinalTranscript` filters finals only.
