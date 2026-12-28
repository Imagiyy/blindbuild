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

## 2026-12-24 — Lane C (Scoring, Attribution, Scenes)

- **Swap refinement in `matchInstances`:** After exact `(kind, color)` matching and `kind`-only fallback, pairwise swap refinement exchanges two matched same-kind pairs if both crossed Chebyshev distances are `<= 1` and strictly lower total distance. This ensures swapping red/blue lamps (even at opposite sides of the room) emits two `wrong_color` errors per BUILD_BRIEF §9.7 without misclassifying a whole-room mirror as `wrong_color`.
- **Rotation symmetry check:** Objects with `orientable: false` (`lamp`, `plant`, `table`, `cup`, `bin`, `iv_stand`, `clock`, `ball`, `rug`) never emit `wrong_rotation`. Objects with `orientable: true` (including `1×1` items such as `chair`, `armchair`, `cat`, `laptop`, `fridge`) check exact facing rotation mod 360 so facing errors in `bedroom_a2`, `classroom_a2`, and `living_b1` remain teachable.
- **Greedy tie-breaking:** When a same-kind group exceeds the brute-force limit (`>4` matched items or pool `>6`), the greedy fallback breaks Chebyshev ties by Euclidean center distance so shifted rows don't steal diagonal matches.
- **Relations & severity tuning:** `computeRelations` emits `horizontal`/`depth` for both nearest anchors plus positive `adjacent`/`support`/`between` relations (omitting trivial `adjacent: "no"` / `support: "no"` to avoid inflating `relationScore`). Unexpected stacking emits `wrong_support`. Error severity follows §9.5 (`missing`/`wrong_color`/`d>=3` → 3; `wrong_side`/`wrong_depth`/`wrong_support`/`d=2` → 2; `wrong_rotation`/`d=1`/`extra` → 1).
- **`living_b1` theme placeholder:** Frozen `contract-v1` defines `SceneTheme` as `"bedroom" | "classroom" | "kitchen" | "hotel_lobby" | "hospital_ward" | "office"` (no `"living_room"`). `living_b1.json` uses `"office"` to pass `SceneSchema` without editing `types.ts`; requested `"living_room"` in `docs/HANDOFF.md`.
- **Kitchen chair color:** `CATALOG.chair.colors` does not include `"yellow"`, so `kitchen_b1.json` uses a `"green"` chair (`chair_1`) to stay compliant with the catalog.
- **Fairness sim results (`npm run -w shared sim`):** Followed exact §9.3–§9.4 formula with no ad-hoc overrides. All 5 invariants passed across all 7 scenes (perfect = 100; `rotate_orient` 94–98 ≥ `forget_item` 55–90; `single_mirror` ≥ `missing_main`; `swap_colors` 90–96 < 100; `shift_row` 75–82 ≥ `mirror_lr` 29–68). In symmetric layouts (`classroom_a2`, `hotel_lobby_b1`, `ward_b2`), a whole-room left/right mirror lands differently-colored twins directly on each other's spots, so matching reports `wrong_color` on those twins — geometrically accurate because color is their only difference.

## Pending verification (from BUILD_BRIEF §1)

- Resolved 2026-12-28: the repo is public (https://github.com/Imagiyy/blindbuild) and the final demo video runs 3:05.

## 2026-12-24 — Lane A

- **Room & class code alphabets:** Room codes use 4 unambiguous uppercase letters (`ABCDEFGHJKLMNPQRSTUVWXYZ`, no `O`/`I`/`0`/`1`). Class codes use 6 unambiguous uppercase alphanumeric characters (no `O`/`I`/`0`/`1`).
- **Support item mutation guard:** Removing a supporting object with items stacked `onTopOf` it returns `HAS_STACKED_ITEM`, and moving/rotating it so a stacked child falls outside its footprint returns `STACKED_ITEM_OUTSIDE`, keeping `MoveEvent` strictly 1:1 with a single `instanceId`.
- **Public replay redaction:** When `GET /api/rounds/:id` lacks a matching participant `playerId` or valid `teacherKey` (header or query), it returns `transcriptIncluded: false` and strips `utterances`, `evidence[].quotes`, `debrief.praise`, and `debrief.items[].said`.
- **SQLite `players.created_at`:** Added `created_at INTEGER NOT NULL DEFAULT 0` to `players` so inserts both with and without timestamps work cleanly.
- **Server factory (`app.ts`):** Extracted `createBlindBuildServer(options)` from `server/src/index.ts` so integration tests bind cleanly to port `0` with `:memory:` SQLite and fast configurable timer intervals.
- **Transcript state in `store.ts`:** `transcript` keeps final utterances sorted by server-stamped `t` plus the latest interim utterance per `playerId` (replaced in-place and removed once final arrives), so UI components can render grey live interims directly from `transcript` while `selectFinalTranscript` filters finals only.

## 2026-12-24 — Lane B (UI, RoomCanvas, Art)

- **Added `framer-motion` (`client/package.json`):** Used solely for the <=6s reveal choreography (`drumroll -> side-by-side -> overlay -> score + stars`) with `useReducedMotion()` support and click-to-skip. No other extra UI icon dependency was added; chunky UI icons live in `client/src/game/Icons.tsx`.
- **SVG rotation mapping (`rotate(-rotation)`):** `shared/src/catalog.ts` specifies `0° = front/bottom (y+)`, `90° = right (x+)`, `180° = back/top (y-)`, `270° = left (x-)`. In SVG's `y-down` coordinate frame, rotating `(0, +1)` to `(+1, 0)` requires `rotate(-90)`, so `<RoomCanvas>` and `/dev/art` render every item with `rotate(-rotation)` to match the catalog convention identically.
- **Unique SVG `<defs>` IDs via `useId()`:** `<RoomCanvas>` generates per-instance pattern, shadow filter, and marker IDs so multiple canvases (scene thumbnails, side-by-side reveal, overlay diff) never collide.
- **Mock-mode adapter matching Lane A's store 1:1:** `client/src/game/mockStore.ts` mirrors Lane A's exact `useGameStore` API (board post #5) plus `?phase=lobby|describer|builder|builder_filled|debrief|perfect` and `?skipReveal=1` query params and a collapsible `MOCK` inspector pill for visual QA until `client/src/store.ts` is merged.
- **Overlay badge placement:** Multi-cell floor items place their diff badge (`✓`/`~`/`✗`) near the top-left corner while stacked and 1×1 items use top-right, preventing badge collisions (e.g., `lamp_blue` stacked on `desk_1`).
- **Phone landscape chat drawer default:** Builder chat drawer initializes open on desktop (`>=900×560`) and collapsed behind the "Chat" button on compact phone landscape screens so the SVG board stays clear and draggable.

## 2026-12-24 — M1 Integrator

- **Contract v1.1 (`SceneTheme`):** Added `"living_room"` to `SceneTheme` and `SceneThemeSchema` per Lane C's request; updated `living_b1.json` and `RoomCanvas.tsx` floor palette.
- **Wave 1 wiring:** Swapped `server/src/game/scoringAdapter.ts` to re-export `scoreBuild` and `attribute` directly from `@bb/shared`, wired `client/src/game/storeAdapter.ts` to Lane A's live `useGameStore` by default (`VITE_MOCK=1` or `?mock=1` keeps mock mode), added invite-link join prompt and `store.error` flash toast in `Room.tsx`.

## 2026-12-24 — Lane D (Speech, Debrief, UI)

- **Anthropic SDK version & timeout:** Installed `@anthropic-ai/sdk` `^1.25.0` in `server/package.json`. `generateDebrief()` enforces one shared 8s `AbortController` deadline across initial call + 1 retry on invalid JSON/zod failure, returning `templateDebrief()` on `LLM_ENABLED=false`, missing `ANTHROPIC_API_KEY`, timeout, network error, or repeated invalid JSON. Default model stays `claude-haiku-5-5` (overridable via `LLM_MODEL`).
- **Verbatim quote truncation & A2 jargon scrubbing:** `clampVerbatimQuote()` truncates long quotes on word boundaries without appending `…` so `said` strictly remains a verbatim substring of the evidence quote. `sanitizeLevelJargon()` runs on both LLM and template output when `level === "A2"` (converting terms like `"preposition"` -> `"place word"` and `"adjective"` -> `"describing word"`, including wording originating from Lane C's `ruleTip.why`).
- **Shared speech bridge (`speechStatus.ts`) & duplicate-mount guard:** Because `Room.tsx` mounts `MicButtonSlot` and `TranscriptPanelSlot` as siblings (and mounts `MicButtonSlot` twice in responsive desktop/mobile Builder layouts), `speechStatus.ts` uses React 18 `useSyncExternalStore` to propagate `status` and local interim text without altering `Room.tsx`, and `MicButton` checks `getClientRects().length > 0` before binding Spacebar push-to-talk so hidden mounts never double-capture.
- **Mini-diff context anchors (`miniDiff.ts`):** Cropped `<RoomCanvas mode="diff" />` cards include the target item, matched built item, any `onTopOf` support item, and the named `reference` anchor along with their real `score.perObject` entries so `computeOverlayDiff()` never mislabels anchor furniture as `"extra"`.

## 2026-12-24 — Lane E (Teacher Dashboard & Replay)

- **Zero new dependencies:** Built custom accessible SVG charts (`ErrorBarChart`, `ScoreTrendChart`) and lightweight inline icons (`TeacherIcons.tsx`), reusing Lane B's `QrCode`, `RoomCanvas`, `GameHeader`, and `Icons` rather than adding charting/icon packages.
- **Standalone teacher tables via `ensureTeacherTables(db)`:** Added `class_packs` and `class_meta` (`is_demo`) in `server/src/db/teacherQueries.ts` using `CREATE TABLE IF NOT EXISTS`, avoiding any edits to Lane A's `server/src/db/sqlite.ts`. `createTeacherRouter(repo)` uses `repo.db` directly.
- **Strict key-based auth + uniform 401:** Protected `/api/teacher/classes/:id/*` endpoints accept `x-teacher-key` (the `?key=` query fallback was removed on 2026-12-26; links now carry the key in the `#key=` fragment) and return `401` on missing/bad keys or unknown class IDs so existence is never leaked.
- **CSV formula-injection neutralization:** `escapeCsvCell` prefixes any string cell starting with `=`, `+`, `-`, `@`, tab, or CR with `'` before RFC 4180 quoting.
- **Lesson packs & Pro teasers:** Served `LESSON_PACKS` from the server (`starter_free`, `everyday_b1` Free; `hotel_pro`, `ward_pro` Pro teaser) with live scene metadata from `@bb/shared`, allowing one-click pack assignment from both the Suggested Next Lesson banner and the packs grid.
- **Replay error markers derived from `moves`:** Because `scoreBuild()` does not mutate `error.lastMoveT`, `Replay.tsx` derives each non-missing error's timestamp from `score.perObject[].matchedTo` and the latest matching `MoveEvent` (falling back to `error.lastMoveT` when present), and opens at the finished round so markers/diff are immediately visible while Play restarts from `0:00`.

## 2026-12-24 — Lane F (E2E, Deployment, Submission Docs)

- **Render persistent disk vs free tier:** `render.yaml` uses `plan: starter` with a 1 GB persistent disk mounted at `/opt/render/project/src/server/data` (`DB_PATH=/opt/render/project/src/server/data/blindbuild.db`) because Render Free web services do not support persistent disks. Free-tier smoke tests can remove the `disk:` block; live gameplay rooms still work, while SQLite classes/rounds/replays reset on restart or deploy.
- **Node 22 in Docker & Render:** Set `NODE_VERSION: "22"` in `render.yaml` and `node:22-bookworm-slim` in `Dockerfile` (with `python3 make g++` in builder stage for `better-sqlite3`) so `@bb/shared` JSON import attributes (`with { type: "json" }`) run natively. Verified `tsc` copies `shared/dist/scenes/*.json`.
- **Playwright browser selection:** Added `@playwright/test` to root `devDependencies`. `playwright.config.ts` uses system `/usr/bin/google-chrome` (`channel: "chrome"`) when available (falling back to Chromium/bundled browser, overrideable with `PLAYWRIGHT_USE_BUNDLED=1` or `PLAYWRIGHT_EXECUTABLE_PATH`), and starts the compiled production server on `PORT=3097` with `LLM_ENABLED=false` and isolated `test-results/e2e.db`.
- **Submission market citations:** Standardized on **EF EPI 2026 Vietnam** (`#62/117`, score `489`, Reading `532`, Writing `548`, Speaking `502`, Listening `440`) rather than mixing 2024/2025/2026 editions; cited Vietnam Decision No. 2371/QĐ-TTg (Oct 27, 2025), Grand View Research APAC online language learning market, and IMARC Group Vietnam digital English market. Pricing (`$2–4/student/month`) and pilot targets are labeled `"estimate"` / `"assumption to validate"`; Dec 27 playtest metrics remain explicit `[PENDING]` placeholders.

## 2026-12-24 — Post-M2 upgrade (orchestrator)

- **Contract v1.2:** Added `demo?: boolean` to `RoomCreatePayload` and `RoomStatePayload`, plus `rtc:signal` (client→server `RtcSignalPayload`, server→client `RtcSignalRelayPayload`). All changes are additive and optional, so older clients still validate.
- **In-game voice (WebRTC, peer-to-peer):** Remote pairs had no way to hear each other. `client/src/voice/` adds a perfect-negotiation WebRTC audio link (polite peer = larger playerId). The server only relays signalling to the other player (never to spectators), rate-limited to 300 signals/min per socket. ICE servers come from `GET /api/rtc-config` (Google STUN by default; optional TURN via env). We chose plain WebRTC over a vendor SDK (e.g. Agora RTC) for zero accounts/keys during the hackathon; swapping in a vendor SDK for production scale is a roadmap item. Voice defaults ON, is persisted per browser, and can be turned off for same-room pairs.
- **Demo rooms server-side:** `/?demo=1` → `room:create { demo: true }` → `GameController.sceneForRoom()` caps `timeLimitSec` at 90 s for every round in that room.
- **Scoring fairness:** A relation error is no longer reported on a subject that is placed exactly right (distance 0, same support). The broken relation still lowers `relationScore`, and the moved neighbour carries its own error. This fixes "bed gets `wrong_side`" when only the lamp moved. Regression test added; fairness sim still passes on all 7 scenes.
- **Route code splitting:** `React.lazy` for Room, Teacher, TeacherClass, Replay and ArtGallery. The entry chunk dropped from 670 kB to 345 kB (104 kB gzip), and the >500 kB warning is gone.

## 2026-12-25 — Free hosting and a free local LLM option

- **LLM:** added `LLM_PROVIDER=ollama` (Ollama's `/api/chat`, JSON mode, no new dependency). Same prompt, validation and template fallback as Anthropic; default timeout 45 s because CPU-only models are slow. Local only: a free host cannot run a model, so the deployed site uses template debriefs unless a key is set.
- **Hosting:** `render.yaml` now targets Render's free plan (sleeps after 15 min idle, ~1 min wake, no persistent disk, so SQLite resets on restart). Demo data is re-seeded on boot, so the judged experience is unaffected.
- **Supabase considered, not adopted before the deadline.** Supabase does not run a long-lived Node process, so the authoritative game server (Socket.IO, timers, role filtering that keeps the target away from the builder) would have to be rewritten as Realtime channels + Postgres RLS + Edge Functions: a multi-day rewrite with new security risk. Using Supabase only as the database (Postgres instead of SQLite) would fix persistence on Render free, but means porting the synchronous better-sqlite3 repository (~1.4k lines) to async Postgres. Revisit after the hackathon if real class history must survive redeploys.
