# Handoff Log

Append-only coordination log across lanes.

## Contract changes

- **2026-12-24 — `contract-v1` frozen (M0):** Initial `shared/src/types.ts`, `shared/src/schemas.ts`, `shared/src/events.ts`, `shared/src/catalog.ts` (31 object kinds), and 2 validated scenes (`tutorial`, `bedroom_a2`).

## Requests

- **Lane B integration note (post-merge):** Swap `client/src/game/storeAdapter.ts` to import `useGameStore` from `../store.js` when `!isMockMode()` (and flip `isMockMode()` default in `mockStore.ts` to `import.meta.env.VITE_MOCK === "1"`). Note that Lane A's server guards `HAS_STACKED_ITEM` / `STACKED_ITEM_OUTSIDE` on remove/move — surface `store.error` as a flash toast in `Room.tsx` after merge so users get instant feedback if they try to remove a supporting desk/table while an item sits on top.
- **Lane D slot handoff:** Replace `<TranscriptPanelSlot />`, `<MicButtonSlot />`, and `<DebriefSlot />` in `client/src/game/slots.tsx` with the live speech capture, typed fallback, and mini-diagram debrief card components.

## Log

### 2026-12-24 — M0 Orchestrator

- **Done:** Initialized git (`main`), created npm workspaces (`shared`, `server`, `client`), root configs (TS strict, ESLint 9 flat config, Prettier, `.env.example`, `.gitignore`), frozen `contract-v1`, 31-kind catalog, 2 validated scenes (`tutorial`, `bedroom_a2`), Express + Socket.IO server skeleton with zod validation stubs, Vite + React + Tailwind client skeleton with 5 route stubs and live socket connection status.
- **How to test:** Run `npm i && npm run check && npm run dev`, open `http://localhost:5173`, confirm `Socket: connected` appears and server logs the connection; `curl http://localhost:3000/api/health` returns `{ ok: true }`.
- **Verified in M0:** `npm run format:check`, `npm run check` (`typecheck` + `lint` + 4 Vitest tests), and `npm run build` all pass. Verified `/api/health` (direct & via Vite proxy), HTML served at `:5173`, and WebSocket `socket.io-client` connection + `room:create` zod-validated ack via Vite proxy (`[socket] connected` logged on server). Real-browser check via Chrome DevTools MCP was blocked on Chrome's "Allow remote debugging?" approval dialog.
- **Known gaps:** Socket event handlers are TODO stubs (Lane A); `seed:demo` and `e2e` scripts are placeholders until Lanes E and F land.
- **Next:** Start Wave 1 lanes (A: server/store, B: client UI/art, C: scoring/scenes) in parallel from `contract-v1`.

### 2026-12-24 — Lane B (UI, RoomCanvas, Art)

- **Done:** Built the full visual system (`Fredoka` + `Inter`, chunky Tailwind tokens, `prefers-reduced-motion`, `>=44px` touch targets), `client/src/i18n.ts` (`VI hints` toggle + fallback vocab dictionary), all 31 original flat top-down SVG object components + 5 fixture SVGs (`client/src/art/`), `/dev/art` gallery (`ArtGallery.tsx`, route added in `App.tsx`), `<RoomCanvas mode="target|build|overlay|thumbnail|diff" />` with floor textures, labeled walls, ghost preview, selection highlight, and color-blind safe overlay arrows/badges (`✓`/`~`/`✗`), `Home.tsx`, `Room.tsx` (lobby with QR code + copy link + scene thumbnails, 3-2-1 countdown, red/aria-live timer at 30s & 10s, describer view, builder view with pointer drag-from-tray + tap-to-place + move/rotate/remove + arrow/R/Del keyboard controls + phone landscape layout, <=6s click-to-skip `RevealSequence.tsx` with score count-up + stars + confetti at 3 stars), `mockStore.ts` matching Lane A's `store.ts` API (#5), and Lane D placeholder slots (`slots.tsx`). Added `qrcode`, `@types/qrcode`, and `framer-motion` (logged in `DECISIONS.md`).
- **How to test:** Run `VITE_MOCK=1 npm run -w client dev -- --port 5174`, visit `/`, `/dev/art`, `/room/DEMO`, `/room/DEMO?phase=describer`, `/room/DEMO?phase=builder_filled`, `/room/DEMO?phase=debrief`, `/room/DEMO?phase=perfect`, or toggle states via the floating `MOCK` pill.
- **Browser verified:** Rendered and visually inspected all 8 full-window screenshots (`1440×900` desktop + `844×390` phone landscape) via headless Google Chrome against Vite `:5174` (`VITE_MOCK=1`) with zero app JS errors; fixed badge overlap on stacked items, landscape tray clearance, overlay heading/clipping, hero above-the-fold spacing, and `ArtGallery` 40px strip balance. Interactive mouse/touch drag E2E across two live sockets remains for Lane F post-merge.
- **Known gaps:** Uses `mockStore.ts` until Lane A's `client/src/store.ts` merges; Lane D slots (`TranscriptPanelSlot`, `MicButtonSlot`, `DebriefSlot`) show clean placeholder UI.
