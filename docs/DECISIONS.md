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
