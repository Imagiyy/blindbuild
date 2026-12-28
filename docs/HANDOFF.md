# Handoff Log

Append-only coordination log across lanes.

## Contract changes

- **2026-12-24 — `contract-v1` frozen (M0):** Initial `shared/src/types.ts`, `shared/src/schemas.ts`, `shared/src/events.ts`, `shared/src/catalog.ts` (31 object kinds), and 2 validated scenes (`tutorial`, `bedroom_a2`).
- **2026-12-24 — `contract-v1.1` (M1 integration):** Added `"living_room"` to `SceneTheme` (`shared/src/types.ts`) and `SceneThemeSchema` (`shared/src/schemas.ts`), updated `living_b1.json`, and added its floor palette in `RoomCanvas.tsx`.

- **2026-12-24 — `contract-v1.2`:** additive: `demo?` on `room:create` / `room:state`; new `rtc:signal` event both ways (see `shared/src/events.ts`). No lane needs to change existing code.

## Requests

- **Lane C → Orchestrator:** Consider adding `"living_room"` to `SceneTheme` in `shared/src/types.ts` and `SceneThemeSchema` in `shared/src/schemas.ts`. Currently `shared/src/scenes/living_b1.json` uses `"office"` to pass frozen `contract-v1`.
- **Lane B integration note (post-merge):** Swap `client/src/game/storeAdapter.ts` to import `useGameStore` from `../store.js` when `!isMockMode()` (and flip `isMockMode()` default in `mockStore.ts` to `import.meta.env.VITE_MOCK === "1"`). Note that Lane A's server guards `HAS_STACKED_ITEM` / `STACKED_ITEM_OUTSIDE` on remove/move — surface `store.error` as a flash toast in `Room.tsx` after merge so users get instant feedback if they try to remove a supporting desk/table while an item sits on top.
- **Lane D slot handoff:** Replace `<TranscriptPanelSlot />`, `<MicButtonSlot />`, and `<DebriefSlot />` in `client/src/game/slots.tsx` with the live speech capture, typed fallback, and mini-diagram debrief card components.
- **Lane E → Orchestrator (wiring after merge):**
  1. Mount teacher router in `server/src/app.ts` right next to `/api/rounds`: `app.use("/api/teacher", createTeacherRouter(repo));` (imported from `./api/teacher.js`). `repo.db` is already exposed on `Repository` — zero changes to `server/src/db/sqlite.ts` needed.
  2. Update `"seed:demo"` in `server/package.json` to `"tsx scripts/seedDemo.ts"`.
  3. Optional polish: in `client/src/pages/Home.tsx`, read `?classCode=` from URL query params to prefill the class code field (QR code on `/teacher` encodes `/?classCode=XXXXXX`).
- **Lane F → Orchestrator / Lane A+B (P0 BLOCKER — live room lobby deadlock):** Creating a room on the live production server (`server/dist/index.js`) leaves `Room.tsx` stuck forever on `"Joining room XXXX..."`. Cause: `server/src/rooms/roomManager.ts:175` initializes `sceneId: null, sceneIndex: -1` (whereas `mockStore.ts` defaulted `activeScene` to `bedroom_a2`), and `client/src/pages/Room.tsx:506` early-returns `"Joining room {roomCodeParam}..."` whenever `!roomState || !scene`. Suggested fix: (1) default `sceneId`/`sceneIndex` to the first scene (e.g. `tutorial`, index `0`) in `RoomManager.createRoom` / `GameController.handleRoomCreate` (`stateMachine.ts:120` already allows `SELECT_SCENE` while `phase === "ready" && countdownSec === null`), and/or (2) let `Room.tsx` render the lobby with `scene === null` (using `scene?.id`). Minor cosmetic follow-up: `roomManager.ts:174` initializes `roundNo: 0`, so lobby badge shows `Round 0` before the first round starts. Repro: `npm run build && npm run e2e` (screenshot: `test-results/full-round-full-round-crea-9cd86-ce-3---reveal-100---debrief/test-failed-1.png`).

## Log

### 2026-12-24 — M0 Orchestrator

- **Done:** Initialized git (`main`), created npm workspaces (`shared`, `server`, `client`), root configs (TS strict, ESLint 9 flat config, Prettier, `.env.example`, `.gitignore`), frozen `contract-v1`, 31-kind catalog, 2 validated scenes (`tutorial`, `bedroom_a2`), Express + Socket.IO server skeleton with zod validation stubs, Vite + React + Tailwind client skeleton with 5 route stubs and live socket connection status.
- **How to test:** Run `npm i && npm run check && npm run dev`, open `http://localhost:5173`, confirm `Socket: connected` appears and server logs the connection; `curl http://localhost:3000/api/health` returns `{ ok: true }`.
- **Verified in M0:** `npm run format:check`, `npm run check` (`typecheck` + `lint` + 4 Vitest tests), and `npm run build` all pass. Verified `/api/health` (direct & via Vite proxy), HTML served at `:5173`, and WebSocket `socket.io-client` connection + `room:create` zod-validated ack via Vite proxy (`[socket] connected` logged on server). Real-browser check via Chrome DevTools MCP was blocked on Chrome's "Allow remote debugging?" approval dialog.
- **Known gaps:** Socket event handlers are TODO stubs (Lane A); `seed:demo` and `e2e` scripts are placeholders until Lanes E and F land.
- **Next:** Start Wave 1 lanes (A: server/store, B: client UI/art, C: scoring/scenes) in parallel from `contract-v1`.

### 2026-12-24 — Lane A (Server, SQLite, Socket client, Zustand store)

- **Done:** Implemented `RoomManager` (4-letter unambiguous codes, max 2 players + spectators, UUID `playerId`s, 2h idle GC), pure state machine reducer (`lobby -> ready -> countdown(3s) -> playing -> reveal -> debrief -> ready/ended`, 1s tick timer, 60s disconnect pause/resume/timeout), `validateBuildAction` (bounds, rotated footprints, floor & non-rug fixture overlap, `canStackOn` containment, tray limits, support removal/rotation guards), single role-filtering module `publicStateFor` / `buildStateFor`, interim utterance throttling (<=4/sec, broadcast-only) and server-stamped `t` on `Utterance`/`MoveEvent`, local adapters for Lane C (`scoreBuild`, `attribute`) and Lane D (`generateDebriefWithFallback`, 8s timeout + template fallback), SQLite repository (`better-sqlite3`, `server/data/blindbuild.db`, `classes`/`players`/`rounds`/`round_errors`, SHA-256 + `TEACHER_SECRET_SALT` teacher keys), `GET /api/rounds/:id` (redacts transcript unless valid participant `playerId` or `teacherKey` header/query), `createBlindBuildServer` factory (`server/src/app.ts`), `client/src/net/socket.ts` (typed auto-reconnect + `room:rejoin` via `localStorage`), and `client/src/store.ts` (`useGameStore` + actions + selectors).
- **Store API (`client/src/store.ts`):** Exports `useGameStore` (state: `roomState`, `transcript`, `countdown`, `remainingSec`, `reveal`, `debrief`, `evidence`, `connected`, `error`, `roomCode`, `playerId`; actions: `createRoom`, `joinRoom`, `rejoinRoom`, `selectScene`, `setReady`, `sendBuildAction`, `sendUtterance`, `markDone`, `nextRound`, `clearError`, `leaveRoom`; selectors: `selectRoomState`, `selectRoomCode`, `selectPlayerId`, `selectPhase`, `selectYou`, `selectRole`, `selectIsHost`, `selectIsSpectator`, `selectPlayers`, `selectScene`, `selectBuild`, `selectPlacedCount`, `selectTranscript`, `selectFinalTranscript`, `selectCountdown`, `selectRemainingSec`, `selectPaused`, `selectReveal`, `selectDebrief`, `selectEvidence`, `selectConnected`, `selectError`, `selectCanSelectScene`, `selectCanBuild`). `client/src/net/socket.ts` exports `socket`, `getStoredSession`, `saveStoredSession`, `clearStoredSession`, `onAutoRejoinResult`, `SESSION_STORAGE_KEYS`.
- **How to test:** `npm run check && npm run build`. Covers 7 server test files (25 tests) + 1 shared test file (3 tests) including an in-process `socket.io-client` full-round test (role filtering, throttling, reconnect resume, replay privacy, role swap, pause timeout).
- **Known gaps / Integration hooks:** `server/src/game/scoringAdapter.ts` uses a local stub matching Lane C's exported `scoreBuild` and `attribute` signatures — swap to `@bb/shared` re-exports after Lane C merges. `server/src/game/debriefAdapter.ts` runs template fallback until Lane D's LLM provider is wired into `createBlindBuildServer({ debriefProvider })`. Removing/rotating a supporting item while another item is stacked on it is rejected with `HAS_STACKED_ITEM` / `STACKED_ITEM_OUTSIDE` so `MoveEvent` stays 1:1 with placements. No contract changes needed.

### 2026-12-24 — Lane B (UI, RoomCanvas, Art)

- **Done:** Built the full visual system (`Fredoka` + `Inter`, chunky Tailwind tokens, `prefers-reduced-motion`, `>=44px` touch targets), `client/src/i18n.ts` (`VI hints` toggle + fallback vocab dictionary), all 31 original flat top-down SVG object components + 5 fixture SVGs (`client/src/art/`), `/dev/art` gallery (`ArtGallery.tsx`, route added in `App.tsx`), `<RoomCanvas mode="target|build|overlay|thumbnail|diff" />` with floor textures, labeled walls, ghost preview, selection highlight, and color-blind safe overlay arrows/badges (`✓`/`~`/`✗`), `Home.tsx`, `Room.tsx` (lobby with QR code + copy link + scene thumbnails, 3-2-1 countdown, red/aria-live timer at 30s & 10s, describer view, builder view with pointer drag-from-tray + tap-to-place + move/rotate/remove + arrow/R/Del keyboard controls + phone landscape layout, <=6s click-to-skip `RevealSequence.tsx` with score count-up + stars + confetti at 3 stars), `mockStore.ts` matching Lane A's `store.ts` API (#5), and Lane D placeholder slots (`slots.tsx`). Added `qrcode`, `@types/qrcode`, and `framer-motion` (logged in `DECISIONS.md`).
- **How to test:** Run `VITE_MOCK=1 npm run -w client dev -- --port 5174`, visit `/`, `/dev/art`, `/room/DEMO`, `/room/DEMO?phase=describer`, `/room/DEMO?phase=builder_filled`, `/room/DEMO?phase=debrief`, `/room/DEMO?phase=perfect`, or toggle states via the floating `MOCK` pill.
- **Browser verified:** Rendered and visually inspected all 8 full-window screenshots (`1440×900` desktop + `844×390` phone landscape) via headless Google Chrome against Vite `:5174` (`VITE_MOCK=1`) with zero app JS errors; fixed badge overlap on stacked items, landscape tray clearance, overlay heading/clipping, hero above-the-fold spacing, and `ArtGallery` 40px strip balance. Interactive mouse/touch drag E2E across two live sockets remains for Lane F post-merge.
- **Known gaps:** Uses `mockStore.ts` until Lane A's `client/src/store.ts` merges; Lane D slots (`TranscriptPanelSlot`, `MicButtonSlot`, `DebriefSlot`) show clean placeholder UI.

### 2026-12-24 — M1 Integrator

- **Done:** Merged `lane-c` (`a8ceedc`), `lane-a` (`e028f62`), and `lane-b` (`d1d179a`) into `main`. Bumped to `contract-v1.1` (added `"living_room"` to `SceneTheme`/`SceneThemeSchema`, updated `living_b1.json` and `RoomCanvas.tsx`). Replaced `server/src/game/scoringAdapter.ts` stub with direct `@bb/shared` re-exports (`scoreBuild`, `attribute`). Wired `client/src/game/storeAdapter.ts` to Lane A's live `useGameStore` by default (`VITE_MOCK=1` or `?mock=1` keeps mock mode). Added direct invite-link join prompt and `store.error` flash toast in `Room.tsx`, and guarded `ack.roomCode` in `Home.tsx`.
- **Verified:** `npm run check` (typecheck + lint + 57/57 shared tests + 25/25 server tests), `npm run build`, and `npm run -w shared sim` (all fairness checks across 7 scenes) all pass. Live two-socket production smoke test on `server/dist/index.js` passed: role filtering confirmed (`builderSawTargetBeforeReveal: false`, `describerSawBuildBeforeReveal: false`), `bedroom_a2` mirrored red lamp scored with `wrong_side` (ref `bed`), attribution captured `"beside"` quote + ruleTip, and `/api/rounds/:id` redacted transcript when anonymous and allowed it with participant `playerId`.
- **Known gaps / Next:** Wave 2 lanes ready to start from `m1`: **Lane D** (speech + LLM debrief, filling `client/src/game/slots.tsx` and `createBlindBuildServer({ debriefProvider })`), **Lane E** (teacher API, dashboard UI, `seedDemo.ts`, replay), **Lane F** (Playwright e2e + target-leak test, deploy config, submission docs).

### 2026-12-24 — Lane D (Speech, LLM Debrief, Golden Fixtures, Debrief UI)

- **Done:** Implemented `client/src/speech/` (`useSpeech.ts` wrapping `SpeechRecognition`/`webkitSpeechRecognition` with `continuous=true`, `interimResults=true`, `lang="en-US"`, auto-restart on `end`, exponential backoff, client-side interim throttle <=4/sec, StrictMode-safe teardown; `speechStatus.ts` `useSyncExternalStore` bridge so sibling `MicButton`/`TranscriptPanel` share status & instant local interim with zero `Room.tsx` changes; `MicButton.tsx` matching `MicButtonSlotProps` with pointer/Space push-to-talk, duplicate-mount visibility guard, open-mic toggle, `idle`/`listening`/`unsupported`/`denied` states, >=44px targets; `TranscriptPanel.tsx` matching `TranscriptPanelSlotProps` with role colors, grey italic interims, scroll-pause + jump-to-latest pill, always-visible typed input, and Chrome fallback banner), `server/src/debrief/` (`prompt.ts` exact §10 prompt + JSON schema helper; `template.ts` exhaustive fallback for all 8 `ErrorType`s with A2 plain wording & VI glosses; `validate.ts` zod validation + verbatim `said` replacement + severity sort/max-4 cap + 160-char clamp + A2 jargon sanitizer + `viHint` stripping; `generateDebrief.ts` using `@anthropic-ai/sdk` `^1.25.0`, `LLM_MODEL` default `claude-haiku-5-5`, `LLM_ENABLED` gate, 8s `AbortController` deadline, 1 retry on invalid JSON, template fallback; 5 golden fixtures + `tryDebrief.ts` CLI + 21 mocked unit tests), and `client/src/debrief/` (`DebriefView.tsx` matching `DebriefSlotProps` with skeleton loader, green praise cards, speech-bubble quotes, cropped `<RoomCanvas mode="diff" />` via `miniDiff.ts`, highlighted "Try instead", `viHint`, replay & swap-role CTAs). Added `"debrief:try"` in `server/package.json`.
- **Coordinator wiring instructions (post-merge):**
  1. In `client/src/game/slots.tsx`: forward `TranscriptPanelSlot` -> `<TranscriptPanel {...props} />`, `MicButtonSlot` -> `<MicButton {...props} />`, and `DebriefSlot` -> `<DebriefView {...props} />` from `../speech/index.js` and `../debrief/index.js`.
  2. In `server/src/index.ts` (or `server/src/app.ts` default): pass `{ debriefProvider: generateDebrief }` from `./debrief/index.js` into `createBlindBuildServer({ debriefProvider: generateDebrief })`.
- **How to test:** `npm run check && npm run build && npm run -w server debrief:try` (set `ANTHROPIC_API_KEY` to test live Claude, otherwise runs template fallback).
- **Verified:** `npm run check` passes (typecheck + eslint + 57/57 shared + 46/46 server incl. 21 new debrief tests), `npm run build` passes (Vite production bundle clean), `npx prettier --check` on all Lane D files passes, and `npm run -w server debrief:try` verified natural phrasing across all 5 golden fixtures (fixed double `"instead of"`, `"away, away from"`, and `"lamp red"` word order).
- **Known gaps:** Real-browser visual screenshot of standalone preview was attempted with headless Chrome (`--headless=new`) but Chrome timed out on dbus/XNNPACK startup, so please do a live browser check of `DebriefView`, `MicButton`, and `TranscriptPanel` after wiring `slots.tsx` (and live mic capture in Chrome with `ANTHROPIC_API_KEY` set during Playtest 1).

### 2026-12-24 — Lane E (Teacher Dashboard, Teacher API, Demo Seed, Replay)

- **Done:** Implemented `server/src/db/teacherQueries.ts` (`ensureTeacherTables` for `class_packs`/`class_meta`, teaching labels map, pure `suggestNextLesson`, summary/KPI/7-day trend/errors/students/rounds/packs queries, `assignPackToClass`, RFC 4180 CSV builder with formula-injection neutralization), `server/src/api/teacher.ts` (`POST /classes`, `x-teacher-key` / `?key=` auth guard returning 401 on missing/bad key, `summary`/`errors`/`students`/`rounds`/`packs`/`assign-pack`/`export.csv` with zod validation), `server/scripts/seedDemo.ts` (idempotent deterministic demo class `SGN202` — 12 active students, 30 rounds over 7 days using real `@bb/shared` `scoreBuild`/`attribute` and `buildTemplateDebrief`, improving trend `71 → 97` biased toward `wrong_side` 38% and `wrong_color` 33%), `server/src/api/__tests__/teacher.test.ts` (4 comprehensive test suites covering auth 401/200, CRUD/analytics, `suggestNextLesson`, CSV escaping/formula guard, and seed idempotency), and chunky Fredoka/Inter UI in `client/src/pages/Teacher.tsx`, `TeacherClass.tsx`, `Replay.tsx`, and `client/src/teacher/**` (accessible SVG horizontal error bar chart, 7-day score trend chart, students table, rounds list, Free vs Pro teaser lesson packs with `<RoomCanvas mode="thumbnail" />`, QR code, 5s polling, and Replay timeline scrubber with derived error markers, mode toggle, and privacy-respecting synced transcript).
- **How to test:** Mount `createTeacherRouter(repo)` at `/api/teacher`, run `DB_PATH=... npx --workspace=server tsx scripts/seedDemo.ts`, visit `/teacher`, `/teacher/demo-saigon-english-centre?key=demo-saigon-english-2026`, and `/replay/demo-round-13?key=demo-saigon-english-2026`.
- **Browser verified:** Inspected headless Google Chrome screenshots at `1440×900` (and full-page `1440×2850`) + `1024×768`/`1024×1400` against seeded temp DB on `:3096` (unauthed HTTP `401` confirmed, `activeStudents: 12`); fixed ErrorBarChart label width, StudentsTable clipping, ScoreTrendChart caption spacing, Replay error marker derivation from `moves` (since `scoreBuild` omits `lastMoveT`), and `seedDemo` student pairing stride (`5` instead of `2`).
- **Known gaps:** Requires Coordinator to mount `/api/teacher` in `server/src/app.ts` and point `server/package.json` `seed:demo` at `tsx scripts/seedDemo.ts`. Zero new npm dependencies added.

### 2026-12-24 — Lane F (E2E, Deployment, Submission Docs)

- **Done:** Added `@playwright/test` (root `devDependency`, `"e2e": "playwright test"`), `playwright.config.ts` (uses system Chrome when present, isolated `PORT=3097`, `LLM_ENABLED=false`, `test-results/e2e.db`), 3 e2e specs + `e2e/helpers.ts` (`full-round.spec.ts`, `security-no-target-leak.spec.ts` using CDP `Network.webSocketFrameReceived` + polling fallback listener, `reconnect.spec.ts`), `render.yaml` (Node 22 starter + 1 GB SQLite disk), multi-stage Node 22 `Dockerfile` + `.dockerignore`, polished `README.md`, `docs/DEMO_RUNBOOK.md`, and researched `docs/SUBMISSION/{devpost,video_script,deck_outline}.md` (`devpost.md` = 708 words, zero hype words, real EF EPI 2026 / Decision 2371 / GVR / IMARC citations, Playtest 2 metrics kept `[PENDING]`).
- **How to test:** `npm run check && npm run build && npm run e2e` (Docker build optional: `docker build -t blindbuild .`).
- **Known blocker (P0 app bug found by Playwright):** All 3 e2e specs fail at lobby entry because `server/src/rooms/roomManager.ts:175` sets `sceneId: null` while `client/src/pages/Room.tsx:506` blocks rendering whenever `!roomState || !scene`, trapping live rooms on `"Joining room XXXX..."`. Logged under `## Requests` above; Lane F did not edit `client/` or `server/`. Once fixed, re-run `npm run build && npm run e2e` to validate the full round, WS secrecy, and reconnect flows.

### 2026-12-24 — M2 Integrator (Full MVP wired & E2E green)

- **Done:** Merged `lane-d` (`eabdfdc`), `lane-e` (`7139f94`), and `lane-f` (`b5edb09`) into `main`. Wired `client/src/game/slots.tsx` to Lane D's live `TranscriptPanel`, `MicButton`, and `DebriefView`. Wired `generateDebrief` as the default `debriefProvider` and mounted `createTeacherRouter(repo)` at `/api/teacher` in `server/src/app.ts`. Pointed `server/package.json` `seed:demo` to `tsx scripts/seedDemo.ts`. Added `?classCode=` prefill in `Home.tsx`. Fixed Lane F's P0 live-lobby deadlock by defaulting new rooms to `SCENES[0]` (`tutorial`) in `server/src/rooms/roomManager.ts` and rendering `Math.max(1, roomState.roundNo)` in `Room.tsx`.
- **Verified:** `npm run check` (`typecheck` + `lint` + **57/57** shared + **50/50** server tests), `npm run build`, and `npm run e2e` (**3/3** Playwright specs in real Chrome: full tutorial round → 100 → debrief, WebSocket zero-target-leak security check, and disconnect/pause/rejoin flow) all pass.
- **Next:** Deploy to Render/Railway (`render.yaml` / `Dockerfile`), run real-device Playtests 0–2 with voice and `ANTHROPIC_API_KEY`, replace `[PENDING]` playtest placeholders in `docs/SUBMISSION/` and add `docs/screens/` images to `README.md`.

### 2026-12-24 — Post-M2 Audit & Polish

- **Audited:** `format:check`, zero `any`, zero unresolved `TODO`s, live API auth (`401` unauthed teacher routes, CSV export 31 lines, `/api/rounds/:id` transcript redaction vs teacherKey), real Chrome visual audit across all 8 routes (`home`, `lobby`, `describer-live`, `builder-live`, `reveal-debrief`, `teacher`, `teacher-dashboard`, `replay`) with **0 console errors, 0 page errors, 0 failed requests, 0 `Slot D` placeholders**.
- **Fixed:**
  - `server/src/debrief/template.ts`: stopped duplicating `itemName` when `missing` `err.expected` already begins with it (fixed `"There is a blue lamp blue lamp against the back wall."`) + added regression test.
  - `server/src/game/debriefAdapter.ts`: cleaned `wrong_color` sentence (`"picked the X instead of the Y"` without raw `fridge 1` ID prefix) and removed stale `TODO(integration)` comment.
  - `.env.example`: documented optional `DB_PATH`.
  - `README.md` + `docs/screens/*.png`: updated status to complete `m2` MVP, added `seed:demo` / `debrief:try` / workspace layout details, and embedded all live screenshots.
- **Noted for Playtest 0–2 (intentional/manual):** `?demo=1` shows the Demo badge and defaults `tutorial` in mock mode (live rooms already default to `tutorial`, though `?demo=1` does not yet override the live server's timer to 90s); `bed_1` gets a `wrong_side` relation note when its paired `lamp_red` moves to the other side (flagged for playtest fairness review); live Anthropic API + real Chrome mic + Render deploy + Playtest 2 numbers in `docs/SUBMISSION/` remain manual steps.

### 2026-12-24 — Post-M2 upgrade (orchestrator)

- **Done:** In-game peer-to-peer voice call (`client/src/voice/useVoiceLink.ts`, `VoiceControl.tsx` in the Room header; server relay `GameController.handleRtcSignal`; `GET /api/rtc-config`). Server-side demo rooms (90 s cap). Scoring no longer blames correctly placed anchors. Route-level code splitting. Docs: README, DEMO_RUNBOOK §3b, devpost.md, .env.example (STUN/TURN).
- **Verified:** `npm run check` (59 shared + 53 server tests), `npm run format:check`, `npm run build`, `npm run e2e` (**4/4** incl. new `e2e/voice.spec.ts`: two real Chrome contexts with a fake mic reach "Talking with …" and mute works), and the fairness sim.
- **How to test:** two devices on the deployed HTTPS URL (or two Chrome profiles on localhost), create + join, and the header chip turns green, "Talking with <name>". Speak; the partner hears it. Click the chip to turn voice off.
- **Known gaps:** No TURN server is configured by default, so a few strict networks will show "Voice failed" (fallback: phone call). Live LLM debrief not yet exercised (no `.env`). Not deployed yet. Playtest numbers still `[PENDING]`.

### 2026-12-24 — Playtest-readiness upgrade (orchestrator, contract v1.3)

- **Done:** echo guard for open-mic speech (`client/src/voice/voiceActivity.ts`), fuzzy object matching in attribution (`shared/src/attribution/fuzzy.ts`), `previousTotal` on `game:reveal` + "+N vs last round" badge, 2-question survey after round 3 (`survey:submit`, `survey_responses` table, `npm run -w server playtest:report`), demo class auto-seeded on boot when missing (`SEED_DEMO_ON_BOOT=false` disables; seed moved to `server/src/db/seedDemo.ts`), room-code brute-force guard (15 failed joins / 5 min / IP).
- **Verified:** `npm run check` (62 shared + 55 server), format, build, `npm run e2e` 6/6 (new: phone-landscape layout, 3-round badge + survey).
- **Use after playtests:** `DB_PATH=<absolute path> npm run -w server playtest:report -- --since=2026-12-25` (demo data excluded).

### 2026-12-25 — Live-Chrome re-audit fixes (orchestrator)

- **Found by playing a full round in real Chrome (two tabs):** tapping a desk with the lamp selected picked up the desk instead of stacking; the transcript vanished after a reload/rejoin; the Done dialog said "N of 9 target items" (leaked the target size and miscounted); the debrief's "try instead" for side errors was vague; the "Mirror-universe" headline fired on a single swap; replay captions showed raw ids ("lamp blue 1"); `render.yaml` build skipped devDependencies under `NODE_ENV=production`.
- **Fixed:** tap-on-placed-item stacks when a tray item is selected (`Room.tsx`); `handleRoomRejoin` replays the round's utterances to the rejoining socket (client dedupes by id); dialog now "You placed N objects."; side tips name the anchor ("to the left of the bed"); headline needs ≥3 wrong-side errors; replay captions read "blue lamp"; build is `npm ci --include=dev && npm run build`.
- **Verified:** check (62 shared + 55 server), format, build, e2e 6/6 (`reconnect.spec.ts` now also asserts transcript restore and the new dialog text).

### 2026-12-25 — Free local LLM + free hosting (orchestrator)

- **Done:** `LLM_PROVIDER=ollama` (`server/src/debrief/ollamaClient.ts`), `LLM_TIMEOUT_MS`, `OLLAMA_URL`, startup log "Debrief mode: …"; `render.yaml` on the free plan (disk block commented out); README + `.env.example` + DECISIONS updated.
- **Verified:** check (62 shared + 61 server, 6 new Ollama tests with a stubbed fetch), format, build, e2e 6/6. Also fixed: the game controller's outer 8 s debrief race would have cut local models off; it now follows the provider budget + 2 s. **Not yet run against a real Ollama model** (not installed on the dev machine): run `LLM_PROVIDER=ollama npm run -w server debrief:try` after `ollama pull qwen2.5:3b`.

### 2026-12-25 — Submission polish batch (orchestrator)

- **Done:** debrief wait messages that change at 5 s / 15 s (for slow local models); operator playtest export `GET /api/admin/playtest-report` (`ADMIN_TOKEN`, Bearer, JSON or `?format=text`, `?since=`); `/privacy` page linked from Home and Teacher; phone-portrait fixes (header no longer overlaps: room code hidden under 480 px during play, compact VI toggle; dismissible "turn your phone sideways" tip); keyboard placement (`P` drops the selected tray item near the centre, then Arrows/R/Del) with a screen-reader live region; `docs/FREE_HOSTING.md` (Render free, UptimeRobot keep-awake, playtest download, free TURN).
- **Bug fixed:** a just-placed item was deselected immediately because the server echo had not arrived yet (selection now clears only after the item was seen and then removed).
- **Verified:** check (62 shared + 64 server), format, build, e2e **8/8** (new `keyboard.spec.ts`, `phone-portrait.spec.ts`); privacy page and portrait builder checked by screenshot.
- **Scoring tie-break (same day):** when a subject breaks the same kind of relation against a fixture and against furniture, the error now names the furniture. Found in the demo round: "beside the bed" was coached as "to the right of the window"; now "to the right of the bed". Regression test in `scoring.test.ts`; scores are unchanged (only which error is reported).

### 2026-12-26 — Review + security fixes (orchestrator)

- **Contract v1.4:** create/join acks return a secret `sessionToken`; `room:rejoin` requires it (timing-safe compare). Fixes a builder rejoining as the describer with the public player id and receiving the target.
- **Abuse limits:** right-most `X-Forwarded-For` only (`TRUST_PROXY=false` to ignore it); room creates 10/min per IP, max 2000 rooms, 10 spectators per room; final chat 40/min per socket, 300 per round; surveys 6/min and only for a saved round of the same room. GC now clears score history, tokens and stale rate windows.
- **Playtest data:** `?demo=1` rounds are marked and excluded from the report, surveys included.
- **Server:** security headers (nosniff, frame-ancestors none, no-referrer, no X-Powered-By); startup warnings when `PUBLIC_URL` or `TEACHER_SECRET_SALT` is missing.
- **Client:** "Next round" and the replay link wait for the debrief; Ctrl/Cmd/Alt shortcuts and keys behind the Done dialog no longer place furniture; the "+N" badge survives a reload.
- **Attribution:** more common words blocked from fuzzy matching; a fuzzy hit counts half as much as an exact mention.
- **Docs:** video script, Devpost write-up and playtest kit (`docs/PLAYTEST_KIT.md`) updated.
- **Not done (low priority):** teacher key still in the URL; voice signals have no per-connection id (rare "failed" call if both press voice at once); zod / react-router major upgrades.
- Checks: `npm run check` 64 + 64 pass, build OK, e2e 8/8.

### 2026-12-26 — Teacher key out of URLs, voice signal ids (orchestrator)

- **Teacher key:** links use `#key=` (the fragment is never sent to the server); old `?key=` links are rewritten on load (`client/src/teacher/key.ts`). The CSV downloads via `fetch` with `x-teacher-key`. The server now accepts the key only as a header. e2e: `teacher-key.spec.ts`.
- **Contract v1.5:** `rtc:signal` carries optional `conn` / `to` peer-connection ids. Signals for a closed connection are dropped, replaced remote connections are never reused, and signals are handled in order. e2e: voice recovers after a reload.
- Checks: `npm run check` 64 + 64, build OK, e2e 10/10.

### 2026-12-26 — Dependency upgrades for audit fixes (orchestrator)

- **zod 3.24 → 4.6.7** (shared + server; GHSA-mrhx-c7xc-m3w5). One deduped copy: `@anthropic-ai/sdk` accepts `^3.25 || ^4` and now uses 4.6.7. Code: `error.flatten()` → `z.flattenError(error)`, `z.ZodTypeAny` → `z.ZodType`, string messages → `{ error }`, and the `rtc:signal` refine uses `error:` and returns a boolean. No schema behaviour change.
- **react-router-dom 6.28 → 7.18.8** (client). No code changes; the app only uses `BrowserRouter`/`Routes`/`Link`/hooks, which are the same in v7.
- `npm audit --omit=dev`: 0 vulnerabilities. Client main chunk is about 58 kB bigger (346 → 404 kB raw). Vite prints harmless Rollup warnings about `@__PURE__` comments inside zod.
- Checks: `npm run check` 64 + 64, format, build OK, e2e 10/10.

### 2026-12-27 — Submission readiness (orchestrator)

- Checked against the Devpost rules (problem, MVP, business model, description, repo, video, deck, third-party credits, IP).
- Added `LICENSE` (all rights reserved; judges and reviewers may view, build and run it), `THIRD_PARTY_NOTICES.md` (all 142 runtime packages with licences, services, data sources, AI dev tools), `docs/SUBMISSION/business_model.md`, and `docs/SUBMISSION/pitch-deck.pdf` (13 slides).
- `devpost.md`: Market and Business model sections, current test counts, security hardening, credits; every `[PENDING]` replaced with honest text (no invented playtest numbers).
- Deck: corrected market figures (IMARC 2024→2033; VUS 73 campuses per vus.edu.vn), replaced the placeholder validation slide, added a Scalability slide, removed the "live URL" placeholder (no deployment yet).
- Checks: `npm run check` 64 + 64, format OK.

### 2026-12-28 — Final demo video (orchestrator)

- Final video uses the developer's own recorded voiceover (3:05). Each scene was retimed to its spoken sentence: offline espeak-ng render of the script, MFCC + DTW alignment against the recording, start points snapped to pauses. No speech model downloaded.
- `docs/SUBMISSION/video_script.md` now starts with the final narration and timings; the old shot list is kept as the planning draft.
- `docs/DEMO_RUNBOOK.md` quick links filled in (local URLs, `#key=` teacher link, backup video path). `docs/DECISIONS.md` pending items resolved. `THIRD_PARTY_NOTICES.md` credits FFmpeg and eSpeak NG as video tools.

### 2026-12-28 — Devpost draft filled (orchestrator)

- Devpost project "Blind Build" filled: name, tagline, full write-up (repo paths as GitHub links), 15 tags, GitHub link, 6 captioned gallery images, pitch-deck PDF, and the demo video https://youtu.be/l_zVgdjtsqE.
- README, `devpost.md`, `video_script.md` and `DEMO_RUNBOOK.md` now link the video.
