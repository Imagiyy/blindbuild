# Blind Build: master build brief

This is the single source of truth for every agent (Claude Code sessions, Antigravity agents) working on this repo. Read this whole file before writing code. If anything here conflicts with a lane prompt, this file wins. If something is unspecified, choose the simplest option that keeps the demo reliable, and write the decision down in `docs/DECISIONS.md`.

---

## 1. The hackathon (context for every decision)

- **Event:** Agora Edtech Sprint (HCM), hosted on Devpost by VisionTech. Judges: Anthony Vo and Serena (VisionTech).
- **Deadline:** Dec 28, 2026, 5:00 PM EST = 22:00 UTC = **Dec 29, 03:30 IST**. Our internal target is to submit by **Dec 28, 21:00 IST**, which leaves 6.5 hours of slack.
- **Judging criteria (rules page):** innovation, technical implementation, market potential, business model, demo and pitch quality. The overview page also lists "Entertainment". Every feature should help at least one of these.
- **Required submission:** project description, code repo link, demo video, pitch deck.
- **Organizer's angle:** they want founder-minded builders who ship an end-to-end, commercially viable MVP, not a script. Polish, reliability and a credible business story count as much as clever tech.
- **Still to verify on Devpost (do not guess):** demo video max length, whether the repo must be public, any eligibility rules for remote participants. Record the answers in `docs/DECISIONS.md`.

## 2. The product

**Blind Build** is a two-player English speaking game where you only score if your partner actually understands you.

- **Player A, the Describer,** sees a finished room (for example a furnished bedroom).
- **Player B, the Builder,** sees the same room, empty, plus a tray of objects. The tray includes distractors such as a red lamp and a blue lamp.
- A describes the room aloud in English. B places objects on a grid and can ask questions aloud. A timer runs.
- When time runs out, or B presses Done, both rooms are **revealed side by side**, then overlaid.
- The app **scores** the build deterministically (plain position and relation matching, no AI) and then gives a **debrief** that ties each mistake to what was said around that move:
  > You said *"beside the bed"*, so your partner put the lamp on the wrong side. Try *"to the left of the bed"*.
- Players swap roles and play the next round.

**The problem:** learners can do well on grammar exercises and still fail to get an instruction across to another person. Classroom "barrier games" train this skill, but a teacher can't listen to 15 pairs at once and give each one specific feedback. Blind Build automates the scoring and the feedback.

**Business model:**
- Free for pairs to play (3 starter scenes).
- English centres pay per student per month for lesson packs (graded A2/B1/B2, themed) and a teacher dashboard.
- Later: professional packs for hotel front desk, call centres and nursing handover, all of which depend on precise spoken instructions.

**Why it fits VisionTech (pitch only, do not build):** the roadmap includes a "real table" mode, where a phone camera reads the arrangement of physical objects (computer vision), so the game also works with real blocks in a classroom. Put this on one roadmap slide. Do not build it.

## 3. Non-negotiable principles

1. **The demo must not break.** Scoring is deterministic code with unit tests. The LLM only rewrites wording. Every AI or browser API has a fallback (see §11).
2. **Builder never receives the target.** The server holds the target scene and sends it to B only at reveal. Enforce this server-side, and test it.
3. **One shared contract.** All types, socket events and scene schemas live in `shared/`. Lanes never redefine them locally.
4. **Ship vertical slices.** It must be possible to play end to end with typed chat by the end of Dec 25. Speech and AI come after.
5. **Original assets only.** All furniture art is simple flat SVG that we draw ourselves (code-generated shapes). Do not use copyrighted game art or a recognisable game's look.
6. **Privacy.** No accounts for students: display name only. Audio is never stored. Only transcripts are kept, and only inside a class session.

## 4. Tech stack (fixed, do not change without a DECISIONS.md entry)

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere, `strict: true` | one shared contract |
| Repo | npm workspaces monorepo: `client/`, `server/`, `shared/` | simple, no extra tooling |
| Client | Vite + React 18 + React Router + Tailwind CSS | fast to build |
| Drag and drop | Plain pointer events, plus tap-to-select then tap-a-cell as a second input mode | reliable on touch, no library quirks |
| State (client) | Zustand | small |
| Realtime | Socket.IO (server and client) | rooms, reconnection, acks built in |
| Server | Node 20 + Express + Socket.IO; serves the built client in production | one deployable service |
| Persistence | SQLite via `better-sqlite3`, file `server/data/blindbuild.db` | zero setup; teacher dashboard and replays |
| Validation | `zod` for every socket payload and LLM output | |
| Speech to text | Browser Web Speech API (`webkitSpeechRecognition`), `lang = "en-US"`, `interimResults = true`, `continuous = true`, auto-restart on `end` | free, no server cost |
| LLM | Anthropic API via `@anthropic-ai/sdk`, model from env `LLM_MODEL` (default `claude-haiku-5-5`, use `claude-sonnet-5-5` if quality is weak), JSON-only output validated with zod | debrief wording only |
| Tests | Vitest (shared and server), Playwright (two browser contexts joining one room) | |
| Lint and format | ESLint + Prettier | |
| Deploy | Render or Railway web service (needs WebSocket support; **not** Vercel). HTTPS is needed because the mic only works on secure origins. | |

Environment variables (`.env.example` must list them all):
```
PORT=3000
ANTHROPIC_API_KEY=
LLM_MODEL=claude-haiku-5-5
LLM_ENABLED=true
TEACHER_SECRET_SALT=change-me
PUBLIC_URL=http://localhost:3000
```

Root scripts:
- `npm run dev`: runs server (tsx watch) and client (vite) together; the client proxies `/socket.io` and `/api` to the server
- `npm run build`, `npm start`
- `npm run check`: typecheck, lint and all unit tests. **Every agent runs this before saying a task is done.**
- `npm run e2e`: Playwright

## 5. Repo layout and file ownership

```
blindbuild/
  CLAUDE.md, AGENTS.md          -> point to this brief (orchestrator owns)
  docs/BUILD_BRIEF.md           -> this file (orchestrator owns)
  docs/DECISIONS.md             -> append-only decision log (anyone appends)
  docs/HANDOFF.md               -> append-only: each agent logs what it finished, what's next, known bugs
  shared/src/
    types.ts                    -> ALL domain types (orchestrator owns; change only via the orchestrator)
    events.ts                   -> socket event names + zod payload schemas (orchestrator owns)
    scenes/*.json + index.ts    -> scene packs (Lane C)
    catalog.ts                  -> object kinds, labels, synonyms, colours (Lane C)
    scoring/                    -> matcher, relations, scoring, error taxonomy (Lane C)
    attribution/                -> linking errors to utterances, phrase lexicon, rule-based tips (Lane C)
  server/src/
    index.ts, rooms/, game/     -> room manager, state machine, timers (Lane A)
    db/                         -> SQLite schema + queries (Lane A)
    debrief/                    -> LLM call, prompt, fallback templates (Lane D)
    api/teacher.ts              -> REST for dashboard (Lane E builds, using Lane A's db helpers)
  client/src/
    pages/Home, Room, Teacher, TeacherClass, Replay
    game/                       -> board, tray, drag/tap logic, reveal, timer UI (Lane B)
    art/                        -> SVG components per object kind (Lane B)
    speech/                     -> Web Speech wrapper + typed fallback (Lane D)
    debrief/                    -> debrief cards UI (Lane D)
    teacher/                    -> dashboard UI (Lane E)
    net/socket.ts, store.ts     -> socket client + Zustand store (Lane A defines, Lane B consumes)
  e2e/                          -> Playwright (Lane F)
```

Rule: **edit only files your lane owns.** If you need a change in someone else's file, write the request in `docs/HANDOFF.md` under `## Requests` and stop or stub around it.

## 6. Domain model (`shared/src/types.ts`)

The orchestrator writes this first (Milestone M0). Lanes code against it.

```ts
export type Level = "A2" | "B1" | "B2";
export type Rotation = 0 | 90 | 180 | 270;
export type Color = "red" | "blue" | "green" | "yellow" | "white" | "black" | "brown";
export type Role = "describer" | "builder";

export interface ObjectKind {
  kind: string;              // "lamp"
  label: string;             // "lamp"
  synonyms: string[];        // ["light", "table lamp", "desk lamp"]
  footprint: { w: number; h: number }; // in cells, before rotation
  orientable: boolean;       // does facing matter (bed, sofa, chair)?
  colors?: Color[];          // colours this kind can come in
  canStackOn?: string[];     // kinds it may sit on top of, e.g. lamp on "desk"
}

export interface Placement {
  id: string;                // instance id, e.g. "lamp_red"
  kind: string;
  x: number; y: number;      // top-left cell
  rotation: Rotation;
  color?: Color;
  onTopOf?: string;          // instance id of the supporting object, if stacked
}

export interface Fixture {   // shown to BOTH players as anchors; never moved
  id: string; kind: "door" | "window" | "rug" | "wall_shelf" | "board";
  x: number; y: number; w: number; h: number;
}

export interface Scene {
  id: string;                // "bedroom_a2"
  title: string;             // "Ana's bedroom"
  theme: "bedroom" | "classroom" | "kitchen" | "hotel_lobby" | "hospital_ward" | "office";
  level: Level;
  grid: { cols: number; rows: number };   // default 10 x 8
  fixtures: Fixture[];
  target: Placement[];
  tray: { kind: string; color?: Color; count: number }[]; // target items + distractors
  vocabFocus: string[];      // ["to the left of", "between", "in the corner"]
  timeLimitSec: number;      // A2: 300, B1: 240, B2: 180
  hintsVi?: Record<string, string>; // optional Vietnamese glosses for vocab
}

export interface Utterance {
  id: string; role: Role; playerId: string;
  text: string; final: boolean;
  source: "speech" | "typed";
  t: number;                 // ms since round start, stamped by the SERVER on receipt
  confidence?: number;
}

export interface MoveEvent {
  id: string; playerId: string;
  action: "place" | "move" | "rotate" | "remove";
  placement: Placement | null; // state after the action (null if removed)
  instanceId: string;
  t: number;                 // server-stamped
}

export type ErrorType =
  | "missing"          // in target, never placed
  | "extra"            // placed but not in target (a distractor)
  | "wrong_color"      // right kind, wrong colour (adjective problem)
  | "wrong_position"   // far off, no specific relation explains it
  | "wrong_side"       // left/right flipped relative to a reference
  | "wrong_depth"      // front/back (near door vs near far wall) flipped
  | "wrong_support"    // on vs under / next to
  | "wrong_rotation";  // facing the wrong way

export interface BuildError {
  id: string;
  type: ErrorType;
  instanceId: string;        // target instance (or built instance for "extra")
  reference?: string;        // the other object/fixture in the relation, e.g. "bed"
  expected: string;          // human-readable: "left of the bed"
  actual: string;            // "right of the bed"
  severity: 1 | 2 | 3;
  lastMoveT?: number;        // when B last touched it
}

export interface Evidence {
  errorId: string;
  quotes: { utteranceId: string; text: string; t: number; role: Role }[];
  phrasesFound: string[];    // spatial phrases detected in the quotes, e.g. ["beside"]
  ruleTip?: { pattern: string; suggestion: string; why: string }; // from the lexicon
}

export interface ScoreResult {
  total: number;             // 0..100
  positionScore: number;     // 0..100
  relationScore: number;     // 0..100
  perObject: { instanceId: string; score: number; matchedTo?: string }[];
  errors: BuildError[];
  stars: 0 | 1 | 2 | 3;      // >=85: 3, >=65: 2, >=40: 1
}

export interface DebriefItem {
  errorId: string;
  said: string;              // quote, verbatim from transcript, or "" if nothing relevant was said
  whatHappened: string;      // "Your partner put the lamp on the right side of the bed."
  tryInstead: string;        // "to the left of the bed"
  why: string;               // one short sentence
  viHint?: string;
}

export interface Debrief {
  headline: string;          // fun, one line: "Two very different bedrooms!"
  praise: string[];          // 1-2 things that went well, with quotes
  items: DebriefItem[];      // max 4, most severe first
  overallTip: string;
  source: "llm" | "template";
}

export type RoomPhase = "lobby" | "ready" | "playing" | "reveal" | "debrief" | "ended";

export interface RoundRecord {
  roundNo: number; sceneId: string;
  describerId: string; builderId: string;
  startedAt: number; endedAt: number;
  utterances: Utterance[]; moves: MoveEvent[];
  finalBuild: Placement[];
  score: ScoreResult; evidence: Evidence[]; debrief: Debrief;
}
```

## 7. Socket contract (`shared/src/events.ts`)

Every payload has a zod schema. The server validates every incoming event and ignores invalid ones (logs a warning). Use Socket.IO acks for anything that can fail.

Client → server:
| Event | Payload | Notes |
|---|---|---|
| `room:create` | `{ name, classCode? }` | ack `{ roomCode }` (4 uppercase letters, no ambiguous chars like O/0/I/1) |
| `room:join` | `{ roomCode, name, classCode? }` | ack `{ ok, playerId, error? }`; max 2 players; a 3rd joins as spectator (for the teacher/projector) |
| `room:rejoin` | `{ roomCode, playerId }` | after reconnect; restores the role and the board |
| `game:selectScene` | `{ sceneId }` | host only, in lobby |
| `game:ready` | `{}` | both ready → server starts a 3-2-1 countdown → `playing` |
| `build:action` | `{ action, instanceId, placement? }` | builder only; server validates bounds and collisions |
| `chat:utterance` | `{ text, final, source, confidence? }` | either role; interim results are throttled to at most 4/sec and broadcast but not stored |
| `game:done` | `{}` | builder ends early |
| `game:nextRound` | `{}` | swap roles, next scene |
| `rtc:signal` (v1.2) | `{ description? , candidate? , hello? }` | WebRTC voice signalling; the server relays it to the other player only |

Server → client:
| Event | Payload |
|---|---|
| `room:state` | full public state for THIS player (role-filtered!) |
| `game:countdown` | `{ secondsLeft }` |
| `game:tick` | `{ remainingSec }` once per second |
| `build:state` | `{ placements }`. The describer **does** see the live build? **No.** The describer sees only a "partner is placing… (5 objects placed)" counter. Seeing the build would defeat the game. |
| `chat:utterance` | broadcast to both, so both see the live transcript |
| `game:reveal` | `{ target, build, score }`, sent to both at the same moment |
| `game:debrief` | `{ debrief, evidence }`, may arrive a few seconds after reveal |
| `rtc:signal` (v1.2) | `{ fromPlayerId, description?, candidate?, hello? }` |
| `error` | `{ code, message }` |

Role filtering: `room:state` for the builder must never contain `target`. Lane F writes a test that asserts this.

## 8. Game state machine (server, Lane A)

```
lobby --(2 players + scene selected)--> ready --(both ready)--> countdown(3s) --> playing
playing --(timer 0 OR builder done)--> reveal --(score computed instantly)--> debrief (LLM async, template on timeout)
debrief --(nextRound)--> ready (roles swapped, next scene in the pack)
any --(player disconnect)--> pause timer for up to 60s, show "waiting for partner", resume on rejoin
```
- The server is authoritative for the timer and all timestamps. `t` = `Date.now() - round.startedAt`.
- In-memory room map keyed by roomCode. Write a `RoundRecord` to SQLite at debrief time.
- Rooms are garbage-collected after 2 hours idle.

## 9. Scoring and feedback engine (`shared/src/scoring`, `shared/src/attribution`, Lane C)

Pure functions with no I/O, fully unit-tested. Same code runs on the server (the source of truth) and can run on the client for the replay page.

### 9.1 Coordinate frame (state it in the UI too)
- The grid is viewed **top-down, as in the Describer's picture**. Row 0 is the **back wall** ("at the back", "far wall", "under the window" if the window is there). The highest row is the **front** (the door side).
- "Left" and "right" are **as seen in the picture**. Both players see the same orientation. The help text says: "Left and right mean left and right on the screen." When players still mix up whose left, that becomes a teachable error ("Say *on the left side of the picture*").

### 9.2 Matching built objects to target objects
1. Group by `kind` (+ `color` when the kind has colours).
2. Within a group, match target to built instances by minimum total Chebyshev distance. Groups have at most 4 items, so brute-force permutations are fine.
3. Unmatched target → `missing`. Unmatched built → `extra`. Same kind but different colour and no same-colour candidate → match by kind and emit `wrong_color`.

### 9.3 Position score per object (0..1)
- Distance d = Chebyshev distance between top-left cells (use footprint centres for multi-cell items).
- d=0 → 1.0; d=1 → 0.7; d=2 → 0.4; d≥3 → 0.
- Orientable objects: rotation wrong → ×0.7 and emit `wrong_rotation` (unless the footprint is symmetric).
- Wrong colour → ×0.5.
- `onTopOf` mismatch (should be on the desk but is on the floor beside it) → emit `wrong_support`.
- `positionScore` = mean over target objects × 100.

### 9.4 Relation score
For every target object, compute its relations to its **two nearest anchors** (other target objects or fixtures within distance ≤ 3):
- `horizontal`: leftOf / rightOf / alignedH (centres differ by <0.5 cell)
- `depth`: behind (closer to the back wall) / inFrontOf / alignedV
- `adjacent`: touching edges (yes/no)
- `support`: onTopOf (yes/no)
- `between`: the object lies between two anchors on one axis

Then compute the same relations in the build, using the matched instances. Relation accuracy = matched relations / total × 100. For each mismatch, emit the most specific error: a flipped horizontal relation gives `wrong_side`, a flipped depth relation gives `wrong_depth`, and a support mismatch gives `wrong_support`. Fill `expected`/`actual` with short readable phrases built from object labels ("left of the bed").

Errors are deduplicated per object: keep the single most informative error per instance (priority: wrong_color > wrong_support > wrong_side > wrong_depth > wrong_rotation > wrong_position). `missing`/`extra` are always kept.

`total = round(0.6 * positionScore + 0.4 * relationScore)`.

### 9.5 Severity
3 = missing or wrong_color on a key item, or position score 0. 2 = wrong_side, wrong_depth or wrong_support. 1 = wrong_rotation, or off by one cell.

### 9.6 Attribution (linking an error to what was said)
For each error:
1. `lastMoveT` = time of the builder's last move on the matched instance (or none if missing).
2. Candidate utterances:
   - Describer utterances in the window `[lastMoveT - 25s, lastMoveT + 3s]`
   - plus any utterance from either role that mentions the object's label, synonyms, or the reference's label (case-insensitive word match, simple plural handling).
3. Score candidates: +3 mentions the object, +2 mentions the reference, +2 contains a spatial phrase, +1 per 5 seconds closer to lastMoveT. Keep the top 2 as `quotes`. Builder questions ("which side?") are valuable. Include them when they mention the object.
4. Detect spatial phrases with the lexicon below and attach a `ruleTip` when a pattern matches the error type.

Spatial phrase lexicon (extend it; keep it in `attribution/lexicon.ts`):
| Pattern heard | Fires with error | Suggestion | Why |
|---|---|---|---|
| beside, next to, near, by, close to | wrong_side | "to the left of / to the right of the X" | "beside" doesn't say which side |
| near, around, somewhere | wrong_position | "two squares from the X", "in the corner" | vague distance |
| left/right with no reference | wrong_side, wrong_position | "to the left of **the window**" | needs a reference point |
| "my left" / "your left" / "his left" | wrong_side | "on the left side of the picture" | the viewpoint is ambiguous |
| on / under / in front of mixed up | wrong_support / wrong_depth | the correct preposition | prepositions of place |
| the lamp (two lamps exist, no colour said) | wrong_color | "the **red** lamp" | adjectives pick out the right one |
| front / back unclear | wrong_depth | "near the door / by the back wall" | use fixtures as anchors |
| no utterance found | missing | "Remember to describe every object, for example *there is a plant in the corner*" | it was never mentioned |

The output is `Evidence[]`. It is the **only** language input the LLM receives (plus scene vocab and level), so the LLM cannot invent quotes.

### 9.7 Required unit tests (minimum)
- perfect build → 100, no errors
- lamp mirrored to the other side of the bed → `wrong_side` with reference "bed"
- red/blue lamps swapped → two `wrong_color`
- missing plant → `missing`; distractor placed → `extra`
- rotation on a symmetric item → no error
- attribution picks "put the lamp beside the bed" over an unrelated earlier line, and attaches the "beside" rule tip
- builder role-filtered state has no target (server test, Lane F)

## 10. Debrief generation (Lane D, `server/src/debrief`)

- Input: `ScoreResult`, `Evidence[]`, scene `vocabFocus`, `level`, player display names, and whether Vietnamese hints are on.
- Model: `process.env.LLM_MODEL`. Timeout 8s. One retry on invalid JSON.
- Output must parse with the zod `Debrief` schema, plus these post-checks:
  - every `said` must be a **verbatim substring** of a quote in the evidence, or empty. If not, replace it with the best evidence quote.
  - at most 4 items, ordered by severity
  - each string ≤ 160 chars
  - no grammar jargon above the level (A2: no "preposition", say "place word")
- **Template fallback** (used when LLM_ENABLED=false, there's no key, a timeout, or invalid output twice): build the same `Debrief` from `ruleTip` + `expected`/`actual`. The fallback must read well on its own, because it is what runs during a live demo if the network fails.
- Tone: warm, funny and short. The headline can joke about the mismatch ("Your partner built a bedroom where the bed guards the door."). Never mock a player's English.

System prompt (store it in `server/src/debrief/prompt.ts`):
```
You are the coach in Blind Build, a speaking game for English learners at CEFR level {level}.
One player described a room; their partner built it without seeing it.
You receive JSON: the scoring errors (computed by code, always correct) and, for each error,
verbatim quotes from the conversation plus a suggested rule tip.

Write the debrief as JSON matching this schema: {schema}.
Rules:
- Use ONLY quotes that appear in the evidence. Copy them exactly. If an error has no quote, set "said" to "".
- Do not re-judge correctness. The errors are facts.
- Each item: what was said -> what the partner did -> a better phrase to try -> why (one short sentence).
- Plain words for level {level}. Max 160 characters per field.
- 1-2 praise lines quoting something that worked (an error-free object that was clearly described).
- The headline is a light, kind joke about how the two rooms differ. Never mock anyone's English.
- {viHints ? "Add a short Vietnamese gloss in viHint for each tryInstead." : "Omit viHint."}
Return JSON only.
```

## 11. Speech (Lane D, `client/src/speech`)

- `useSpeech()` hook: `start()`, `stop()`, `isSupported`, `isListening`, `interim`, plus `onFinal(text, confidence)`.
- `continuous=true`, `interimResults=true`, `lang="en-US"`. Restart automatically on `onend` while the round is playing (Chrome stops after silence). Back off if errors repeat.
- **Push-to-talk button (hold Space or hold the mic button)** is the default, plus an "open mic" toggle. Push-to-talk avoids capturing the partner's voice when both are in the same room.
- Send interim text throttled (≤4/s) and final text once.
- **Fallbacks, all required:**
  1. Unsupported browser (Firefox/Safari) → a typed chat box with a clear banner: "Voice works best in Chrome. You can type instead."
  2. Mic permission denied → same typed box.
  3. Typed chat is **always** visible as a secondary input, even with speech on.
- Show the live transcript in a side panel for both players, coloured by role. The describer's own words appear immediately (interim in grey).

## 12. UI and UX (Lane B; Lane D owns the debrief cards and speech UI)

Visual direction: bright, playful, flat, chunky rounded shapes, high contrast, big touch targets (≥44px). It should feel like a party game, not a worksheet. Use one display font (for example "Fredoka" or "Baloo 2" from Google Fonts) and one UI font (Inter).

Pages:
1. **Home `/`**: big logo "Blind Build", tagline "Say it so they can build it." Two buttons: **Create game** and **Join with code**. A small link: "For teachers". A 3-step "How to play" strip with icons.
2. **Room `/room/:code`**:
   - Lobby: the room code, very large, plus a copyable link and a QR code (`qrcode` npm package). Player chips. Scene picker cards (title, level badge, theme thumbnail rendered from scene data). Ready buttons.
   - Playing, **Describer view**: the target room rendered large (read-only), the timer, transcript panel, mic button, "partner has placed N objects" counter, and the vocab-focus chips for the scene ("try using: *between*, *in the corner*").
   - Playing, **Builder view**: the empty grid with fixtures, the tray at the bottom (grouped, showing colour and count), timer, transcript, mic button (for questions), and **Done** button. Interactions: drag from tray to cell; tap an item in the tray then tap a cell; tap a placed item to select it, then use rotate (R key or a button), move (drag), or remove (Delete key or a button). Show a ghost preview while dragging; red tint if the spot is invalid (out of bounds or overlapping, except a valid `canStackOn`).
   - **Reveal** (the entertainment moment, make it delightful):
     1. 2s drumroll: "Let's see…"
     2. Side by side: "What A saw" | "What B built"
     3. Animate into an **overlay**: target as translucent ghosts, build as solid; each object gets a ✓ (green), ~ (amber) or ✗ (red) badge, with an arrow from where it was put to where it belonged
     4. Score count-up and stars, plus confetti at 3 stars
   - **Debrief**: the headline; a card per item with the quote in a speech bubble ("You said: …") → a mini diagram of that object only (expected vs actual) → **Try instead:** phrase highlighted → why. Praise cards in green. Buttons: **Play next round (swap roles)** and **See replay**.
3. **Replay `/replay/:roundId`**: a timeline scrubber. Moving it replays the builder's moves on the board, and the transcript scrolls in sync. Error markers on the timeline jump to the moment it went wrong. (Stretch, but it makes a great video moment.)
4. **Teacher pages**: see §13.

Rendering: one `<RoomCanvas>` SVG component renders any `Placement[]` + fixtures with a `mode` prop (`target | build | overlay | thumbnail | diff`). The Describer's "picture" is this same component, so the picture and the scoring data can never disagree. Cell size is responsive: the board fits the viewport on a laptop and on a phone in landscape.

Art: `client/src/art/` has one React SVG component per object kind, top-down, flat, 2–3 colours, and colour-tintable. Minimum catalog (≈20 kinds): bed, desk, chair, lamp, sofa, armchair, table, plant, bookshelf, wardrobe, rug, tv, clock, cat, dog, ball, guitar, laptop, cup, picture_frame, bin, teacher_desk, student_desk, whiteboard, fridge, stove, sink, reception_desk, suitcase, hospital_bed, iv_stand.

Accessibility: keyboard play for the builder (arrow keys move the selected item, R rotates, Delete removes), colour-blind-safe status badges (icon + colour), `aria-live` for the timer at 30s/10s.

Language toggle: EN UI by default; "VI hints" toggle shows Vietnamese glosses for vocab chips and debrief tips. (The judges are in HCM.) Keep UI strings in `client/src/i18n.ts`.

## 13. Teacher dashboard (Lane E)

Simple and auth-light, made for a demo but sensible:
- `/teacher`: "Create a class". Enter a class name and teacher name. The server creates a `classId`, a public 6-char `classCode` for students, and a secret `teacherKey`. The teacher's URL is `/teacher/:classId?key=…`. Show it with a "bookmark this" warning. No passwords.
- Students enter the classCode when creating or joining a room (an optional field on Home). Rounds get tagged with the class.
- `/teacher/:classId` shows:
  - KPI row: rounds played, students active, average score, the most common error type this week
  - A **"What your class struggles with" bar chart**: error types mapped to teaching labels (wrong_side → "left/right with a reference", wrong_color → "adjectives to pick the right item", wrong_depth → "front/back, near/far", wrong_support → "on / under / next to", missing → "describing everything")
  - A table of students: name, rounds, average score as describer, average score as builder, top weakness
  - A rounds list: pair, scene, score, time; click → read-only debrief + replay
  - **Suggested next lesson**: rule-based, for example "Your class confused left/right in 42% of errors → assign *Hotel Lobby B1* (focus: to the left of, opposite)"
  - Export CSV
  - Lesson packs: assign a scene pack to the class (free vs "Pro" badge, so the business model is visible)
- REST under `/api/teacher/*`, every call requires `teacherKey`.
- Seed script `npm run seed:demo` creates a demo class with ~30 realistic fake rounds, so the dashboard looks alive in the video. Label it as demo data in the UI ("Demo class").

SQLite tables: `classes(id, code, name, teacher_name, teacher_key_hash, created_at)`, `players(id, class_id, name)`, `rounds(id, class_id, room_code, scene_id, describer_id, builder_id, started_at, ended_at, score_total, record_json)`, `round_errors(round_id, type, instance_id, severity)` (denormalised so the dashboard queries stay fast).

## 14. Content: scene packs (Lane C)

Ship **at least 6 polished scenes**. Each one must be hand-checked so it is solvable from a good description, its distractors force adjectives, and it has 2–3 fixtures as anchors.

| id | Theme | Level | Objects | Teaching focus |
|---|---|---|---|---|
| bedroom_a2 | Bedroom | A2 | 6 (bed, 2 lamps red/blue, desk, chair, plant) | left/right of, next to, colours |
| classroom_a2 | Classroom | A2 | 7 | in front of, behind, rows |
| kitchen_b1 | Kitchen | B1 | 8 | between, opposite, on top of |
| living_b1 | Living room | B1 | 8 | facing, in the corner, diagonal |
| hotel_lobby_b1 | Hotel lobby (pro pack teaser) | B1 | 8 | directions a receptionist gives |
| ward_b2 | Hospital ward (nursing pack teaser) | B2 | 9 | precise handover: "the IV stand on the patient's right" |

Plus a `tutorial` scene with 3 objects for first play.

Scenes are JSON, validated by a zod schema at startup. They must pass a `validateScene()` check: no overlaps, everything in bounds, every target item exists in the tray, every distractor is in the tray.

## 15. Fallbacks and demo safety (everyone)

| Failure | Fallback |
|---|---|
| Web Speech unsupported or denied | typed chat (always present anyway) |
| Voice call can't connect (strict NAT, no TURN) | the chip shows "Voice failed": use a phone call; set TURN_* env vars to fix it |
| LLM down, slow (>8s) or bad JSON | template debrief, same UI, `source: "template"` |
| Partner disconnects | timer pauses 60s, rejoin with stored playerId (localStorage) |
| Hosting down during judging | README has a local quickstart; the demo video shows everything |
| Live demo with one laptop (stretch only, two devices is the main mode) | **"Same-device mode"**: on the Room page, the host can choose "Play on one screen". The describer's view opens in a second window (`window.open`) for a second monitor or projector; the builder uses the main window. Same server room underneath. Build it only if everything else is done. |

Also: `?demo=1` URL flag. It preloads the tutorial scene, shortens the timer to 90s and shows a "Demo" badge, for recording.

## 16. Quality bar and definition of done

A task is done only when:
- `npm run check` passes (types, lint, unit tests)
- the feature was exercised in a real browser (two windows for multiplayer features), with no console errors
- `docs/HANDOFF.md` has a 3–6 line entry: what was done, how to test it, known gaps
- no secrets committed (`.env` is in `.gitignore`)

Code style: small modules, no `any`, zod at every boundary, named exports, comments only where the *why* isn't obvious.

## 17. Schedule (IST, today is Dec 24)

| When | Milestone | Exit criteria |
|---|---|---|
| Dec 24 evening | **M0: Skeleton + contract** | monorepo runs, `shared/types.ts` + `events.ts` frozen v1, CLAUDE.md/AGENTS.md written, lanes started in worktrees |
| Dec 25 | **M1: Playable with typed chat** | two windows: create/join, pick the bedroom scene, play, timer, reveal side by side, deterministic score. 3 scenes. Scoring unit tests green. Deployed once to a public URL. |
| Dec 25 evening | **Playtest 0** | 1 pair, typed chat only, on the deployed URL from two devices. Are the scenes solvable? Is the scoring fair? |
| Dec 26 | **M2: Voice + debrief** | speech with fallback, event log, attribution, LLM debrief + template fallback, overlay reveal animation, role swap. **Evening: Playtest 1** with 2 pairs using voice. |
| Dec 27 | **M3: Teacher + polish + real users** | dashboard with seed data, 6 scenes, replay (if time allows), VI hints, mobile builder check. **Playtest 2: 3–4 pairs, with one person acting as teacher on the dashboard. Record it** (with consent) for the video and the traction slide; fix the top 5 issues. Feature freeze at 23:00. |
| Dec 28 | **M4: Ship** | demo video, pitch deck, Devpost text, README with screenshots, final deploy, submit by 21:00 IST |

Cut list if behind (cut in this order): replay page → VI hints → ward/hotel scenes → teacher CSV/suggested lesson → QR code. **Never cut:** reveal overlay, deterministic scoring, debrief with quotes, the template fallback.

## 17b. Playtest protocol (we have multiple real testers)

Each session takes 15 minutes per pair: 2 min to explain → 3 rounds with roles swapped → a 2-question survey.
- Use separate devices, ideally in separate spots, so the builder can't see the describer's screen. Use at least one phone as the builder to test touch.
- Log in `docs/PLAYTESTS.md`: date, pair (first names or initials only), English level (self-reported), device/browser, scores per round, the funniest mismatch, debrief items that felt **wrong or unfair**, bugs, and one verbatim quote.
- Survey: (1) "Did the feedback tell you something useful about your English?" (1–5) (2) "Would you play again?" (yes/no + why).
- Key metric for the deck: **does the score go up from round 1 to round 3 after reading the debrief?** Report the real numbers, even if they're small or mixed.
- Ask consent before recording a face or voice, or using a quote in the video or deck.

## 18. Submission materials (Lane F + you)

**Demo video (~2:30, check the max length on Devpost):**
1. 0:00–0:15 Hook: two people confidently building completely different bedrooms (real footage, split screen)
2. 0:15–0:35 Problem: grammar-perfect learners still can't get an instruction across; teachers can't listen to 15 pairs
3. 0:35–1:30 Live round: describer view, builder view, transcript appearing, the reveal overlay, score
4. 1:30–2:00 The debrief: "You said *beside the bed*…" then the try-instead phrase, then the next round where they get it right
5. 2:00–2:20 Teacher dashboard: class struggles with left/right, suggested next lesson
6. 2:20–2:30 Business + roadmap (pro packs: hotel, call centre, nursing; camera "real table" mode) + call to action

**Pitch deck (10 slides):** Title/tagline → Problem → Why now (speech recognition in every browser; cheap LLMs for feedback, never for scoring) → Solution/how it plays → Demo screenshots → How it works (architecture: deterministic scoring + attributed transcript + LLM wording) → Market (Vietnam/SEA English learning; **cite real sources, and label estimates as estimates**) → Business model (free pairs; per-student/month for centres; pro vertical packs; price as an assumption to validate) → Traction/validation (real playtest quotes and scores from Dec 27) → Roadmap + ask (VisionTech internship/incubation; CV "real table" mode).

**Devpost description sections:** Inspiration, What it does, How we built it, Challenges, Accomplishments, What we learned, What's next. Note that this is a known classroom technique (barrier games), and that our contribution is automatic scoring plus attributed feedback.

**README:** pitch line, GIF, features, quickstart (`npm i && npm run dev`), env vars, architecture diagram (Mermaid), scoring explanation, tests, deployment, credits/licences.
