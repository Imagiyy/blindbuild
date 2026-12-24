# Blind Build

**Say it so they can build it.** A two-player English speaking game where you only score if your partner actually understands your instructions.

> **Status:** Complete Hackathon MVP (**tag `m2`**, Agora Edtech Sprint HCM, Dec 2026). All 6 lanes (A–F) are merged, wired end-to-end, and passing **107/107** unit/integration tests + **3/3** Playwright E2E specs (including live WebSocket zero-target-leak security check).

![Blind Build home screen](docs/screens/home.png)

## Screenshots

| Live Describer + Voice/Typed Transcript            | Live Builder Board + Tray                      |
| -------------------------------------------------- | ---------------------------------------------- |
| ![Describer view](docs/screens/describer-live.png) | ![Builder view](docs/screens/builder-live.png) |

| Reveal Overlay + Debrief Mini-Diagrams                 | Teacher Dashboard (`SGN202` Demo Data)                   |
| ------------------------------------------------------ | -------------------------------------------------------- |
| ![Reveal and debrief](docs/screens/reveal-debrief.png) | ![Teacher dashboard](docs/screens/teacher-dashboard.png) |

| Round Replay with Error Markers          |
| ---------------------------------------- |
| ![Round replay](docs/screens/replay.png) |

## Features

- **Built-in voice call:** The two players talk over a peer-to-peer WebRTC audio link set up through the game socket (audio never touches the server), with mute, a partner-speaking indicator, and an off switch for pairs sitting in the same room. Each player's speech is still transcribed on their own device, so every quote is attributed to the right speaker.
- **Real information gap:** The Describer sees a furnished top-down room. The Builder sees an empty floor with fixed anchors (door, window, rug) and a tray that includes distractors (for example, a red lamp and a blue lamp).
- **Server-enforced secrecy:** The Builder never receives `scene.target` before reveal. The Describer never sees the live build during play — only `"Partner has placed N objects"`.
- **Deterministic scoring (no AI):** Pure TypeScript functions match objects, score position (60%) and spatial relations (40%), detect `wrong_side`, `wrong_depth`, `wrong_color`, `wrong_support`, `wrong_rotation`, `missing`, and `extra`, and award 0–3 stars.
- **Attributed feedback with fallback:** Mistakes link to verbatim quotes from the conversation and spatial-phrase rule tips (e.g., _"beside the bed"_ → _"to the left of / to the right of the bed"_). When enabled, the LLM only rewrites wording using those quotes; if unavailable or slow (>8s), a deterministic template debrief runs immediately.
- **Multiple input modes:** Pointer drag-and-drop, tap-select then tap-cell, and keyboard controls (arrow keys move, `R` rotates, `Delete` removes) with phone-landscape layout support.
- **Original SVG art:** 31 hand-coded flat top-down furniture and prop components plus 5 anchor fixtures.
- **7 validated scenes:** `tutorial`, `bedroom_a2`, `classroom_a2`, `kitchen_b1`, `living_b1`, `hotel_lobby_b1` (Pro pack teaser), and `ward_b2` (nursing handover teaser), with optional Vietnamese vocabulary hints (`VI hints` toggle).
- **Teacher-ready persistence:** SQLite (`better-sqlite3`) stores classes, players, rounds, and denormalized errors for the teacher dashboard and replay routes. Audio is never recorded or stored.
- **Privacy by default:** No student accounts (display names only). Public replay API requests redact transcript quotes unless the caller provides a matching participant `playerId` or valid `teacherKey`.

## Quickstart

Requires **Node.js 22+** (Node 20+ supported by engines; Node 22 supports native JSON import attributes used by `@bb/shared`).

```bash
npm i
cp .env.example .env
npm run dev
```

Open:

- Client: `http://localhost:5173` (proxies `/api` and `/socket.io` to the server)
- Server health check: `http://localhost:3000/api/health`
- Add `?demo=1` to a room URL to shorten the round timer to 90s and show the Demo badge.
- Add `?mock=1` (or set `VITE_MOCK=1`) to preview client UI phases without a live partner.

- `npm run seed:demo && npm start` → open `http://localhost:3000`
- Demo teacher dashboard: `http://localhost:3000/teacher/demo-saigon-english-centre?key=demo-saigon-english-2026`
- Sample replay: `http://localhost:3000/replay/demo-round-13?key=demo-saigon-english-2026`
- `npm run -w server debrief:try` → inspect debrief wording on 5 golden round fixtures

To run the production build locally on one port without demo seed data:

```bash
npm run build
npm start
# Open http://localhost:3000
```

## Environment variables

All variables are listed in [`.env.example`](.env.example).

| Variable                                         | Default                     | Purpose                                                                             |
| ------------------------------------------------ | --------------------------- | ----------------------------------------------------------------------------------- |
| `PORT`                                           | `3000`                      | HTTP and Socket.IO port for Express                                                 |
| `ANTHROPIC_API_KEY`                              | _(empty)_                   | API key for optional LLM debrief wording; falls back to templates when unset        |
| `LLM_MODEL`                                      | `claude-haiku-5-5`          | Anthropic model identifier used by debrief generation                               |
| `LLM_ENABLED`                                    | `true`                      | Set to `false` to force deterministic template debriefs                             |
| `TEACHER_SECRET_SALT`                            | `change-me`                 | Salt used to SHA-256 hash teacher dashboard keys in SQLite                          |
| `PUBLIC_URL`                                     | `http://localhost:3000`     | Allowed CORS origin and canonical service URL                                       |
| `DB_PATH`                                        | `server/data/blindbuild.db` | Optional override for the SQLite file path (used by e2e tests and persistent disks) |
| `STUN_URLS`                                      | Google public STUN          | Comma-separated STUN URLs for the voice call                                        |
| `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL` | _(empty)_                   | Optional TURN relay for strict NATs (campus Wi-Fi, mobile data)                     |

Never commit `.env` files or API keys.

## Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite + Tailwind Client"]
    UI["Home / Room / Teacher / Replay"]
    Canvas["RoomCanvas SVG + 31 Art Kinds"]
    Store["Zustand Store + Socket.IO Client"]
    Speech["Speech / Typed Input"]
  end

  subgraph Server["Node 22 + Express + Socket.IO Server"]
    SM["RoomManager + State Machine"]
    Filter["Role Filter (publicStateFor)"]
    DB["SQLite (better-sqlite3)"]
    Debrief["Debrief Adapter (LLM + 8s Template Fallback)"]
  end

  subgraph Shared["@bb/shared Contract Package"]
    Types["types.ts / schemas.ts / events.ts"]
    Catalog["catalog.ts + 7 Scenes JSON"]
    Engine["scoring/ + attribution/"]
  end

  UI --> Canvas
  UI --> Speech
  UI --> Store
  Store <-->|"Socket.IO (zod-validated)"| SM
  SM --> Filter
  SM --> Engine
  SM --> Debrief
  SM --> DB
  Filter -->|"No target for Builder; no build for Describer"| Store
  Types -.-> Client
  Types -.-> Server
  Catalog -.-> Client
  Catalog -.-> Server
```

### Workspace layout

- `shared/` — shared TypeScript types, Zod schemas, Socket.IO event contract, 31-kind object catalog, 7 scene JSON files, deterministic scoring engine, and utterance attribution.
- `server/` — Express HTTP server, Socket.IO game controller, room state machine, build validator, role filtering, SQLite repository, `/api/rounds/:id` replay route, `/api/teacher/*` dashboard API, `scripts/seedDemo.ts`, and `debrief/` (Anthropic SDK + template fallback + golden fixtures).
- `client/` — React 18 SPA with React Router, Zustand store, `<RoomCanvas>` renderer, original SVG art library, reveal sequence (`framer-motion`), `speech/` (Web Speech API + typed fallback), `debrief/` cards, `teacher/` dashboard + replay views, and i18n/VI hints.
- `e2e/` — Playwright end-to-end tests covering a full round, WebSocket target-leak prevention, and mid-round reconnect recovery.

## Scoring & attribution

Scoring is 100% deterministic code — no LLM decides correctness. Every round combines **60% position score** (Chebyshev center distance with rotation and color modifiers) and **40% relation score** (nearest-anchor horizontal, depth, adjacency, support, and between checks), then attributes each mistake to the top two verbatim quotes in the transcript.

Read the full walkthrough and worked example in [`docs/SCORING.md`](docs/SCORING.md).

## Tests & quality checks

```bash
# Typecheck + ESLint + Vitest unit/integration tests (shared + server)
npm run check

# Prettier check
npm run format:check

# Scoring fairness simulation across all 7 scenes
npm run -w shared sim

# Production build
npm run build

# Playwright e2e suite against compiled production server (port 3097)
npm run e2e
```

Playwright uses your system Google Chrome/Chromium when present (`PLAYWRIGHT_USE_BUNDLED=1` switches to Playwright's bundled Chromium after running `npx playwright install chromium`).

## Deployment

### Render (`render.yaml`)

1. Push this repo to GitHub and create a new **Blueprint** on Render pointing at [`render.yaml`](render.yaml).
2. Set the `sync: false` environment variables in the Render dashboard:
   - `PUBLIC_URL` → `https://<your-service>.onrender.com`
   - `ANTHROPIC_API_KEY` → your Anthropic key (optional; leave empty or set `LLM_ENABLED=false` for template debriefs)
3. Render generates `TEACHER_SECRET_SALT` automatically and mounts a 1 GB persistent disk at `/opt/render/project/src/server/data` for SQLite.
   - **Note:** Persistent disks require Render's `starter` (paid) plan. For a free-tier smoke test, remove the `disk:` block; gameplay works normally, but SQLite data resets on restart/redeploy.
4. Wait for `/api/health` to return `{ "ok": true }`. HTTPS is mandatory in production so browser microphone permissions work.

### Docker

A multi-stage Node 22 [`Dockerfile`](Dockerfile) is included for self-hosting or platforms like Railway/Fly.io:

```bash
docker build -t blindbuild .
docker run --rm -p 3000:3000 \
  -e LLM_ENABLED=false \
  -e TEACHER_SECRET_SALT=replace-with-random-secret \
  -e PUBLIC_URL=http://localhost:3000 \
  -v "$(pwd)/server/data:/app/server/data" \
  blindbuild
```

## Credits & licences

- Built for the **Agora Edtech Sprint (HCM)** on Devpost.
- Classroom technique origin: **barrier games** (classic ESL/EFL information-gap communicative task). Blind Build's contribution is deterministic automated scoring paired with transcript-attributed feedback.
- All furniture and fixture SVG artwork in `client/src/art/` is original code-generated vector art.
- Display/UI fonts loaded via Google Fonts: Fredoka and Inter (SIL Open Font License).
- Key open-source dependencies: React, Vite, Tailwind CSS, Zustand, Framer Motion, Socket.IO, Express, `better-sqlite3`, Zod, `qrcode`, Vitest, and Playwright (see respective package licenses in `node_modules`).
- Project license: _TBD by team before final public submission (e.g., MIT)._
