# Blind Build — Devpost Submission Draft

> Replace `[PENDING Playtest 2 on Dec 27 — do not invent numbers]` before submitting.

## Inspiration

English learners in Vietnam and Southeast Asia often pass grammar tests and still freeze when giving real-time spoken instructions. On the 2026 EF English Proficiency Index, Vietnam scored 532 in reading and 548 in writing, but only 440 in listening.

Teachers have used **barrier games** for decades to train this skill: two students sit behind a divider, one describes a picture, and the other builds it. The activity works, but one teacher cannot listen to 15 pairs at once and quote back the phrase behind each mistake. Blind Build automates the scoring and turns each conversation into attributed feedback.

## What it does

Blind Build is a two-player browser speaking game with no student accounts:

- **Describer** sees a finished top-down room (bedroom, classroom, kitchen, living room, hotel lobby, or hospital ward).
- **Builder** sees the empty floor with fixed anchors (door, window, rug) and a tray containing distractors such as a red lamp and a blue lamp.
- Players talk over a built-in peer-to-peer voice call (WebRTC, no audio stored), so they can play from different places. Each player's words are transcribed on their own device with Chrome's Web Speech API (push-to-talk default), and a typed chat fallback is always visible.
- When the Builder clicks **Done**, both rooms reveal side by side, overlay with color-blind-safe badges and arrows, and display a deterministic score out of 100.
- The debrief links each mistake to verbatim quotes: _"You said 'beside the bed' — try 'to the left of the bed' because 'beside' doesn't say which side."_
- Players swap roles next round and can toggle **VI hints** for Vietnamese vocabulary glosses.
- Teachers create a class code (no student logins) to see class-wide error breakdowns, student scores by role, round replays, and rule-based lesson suggestions.

Audio is never recorded or stored. Public replay endpoints redact transcripts unless opened by a participant or teacher key.

## How we built it

- **Shared contract:** TypeScript (`strict: true`) across `shared/`, `server/`, and `client/` npm workspaces, with Zod validation on every Socket.IO payload and scene JSON.
- **Role-filtered realtime server:** Node 22, Express, Socket.IO, and SQLite (`better-sqlite3`). One function (`publicStateFor`) omits `target` from Builder payloads before reveal and omits `build` arrays from Describer payloads during play.
- **Deterministic scoring and attribution:** Pure TypeScript matches items by kind/color using minimum Chebyshev distance (plus swap refinement for red/blue swaps), scores **60% position + 40% relations**, and picks up to two verbatim quotes per error from a spatial-phrase lexicon.
- **Template-first debrief:** With `LLM_ENABLED=true`, Anthropic's API rewrites wording strictly from `Evidence[]` so it cannot invent quotes. If disabled, slow (>8s), or invalid, a deterministic template debrief renders in the same UI.
- **Original art:** React 18, Tailwind CSS, Zustand, Framer Motion, and 31 code-generated flat SVG furniture kinds rendered by one shared `<RoomCanvas>` so visuals and scoring match.

## Challenges we ran into

- **Preventing target leaks:** Enforcing role filtering in a single server broadcast module and asserting raw WebSocket frames with Playwright CDP tests.
- **Fair scoring:** Distinguishing swapped colored pairs from whole-room mirrors required local pairwise swap refinement inside `matchInstances`.
- **Demo reliability:** Because speech recognition varies by browser and room noise, push-to-talk and typed chat are built in from the start.

## Accomplishments that we're proud of

- Automated classic classroom barrier games with zero AI in scoring.
- Shipped 7 validated scenes (`tutorial` through `ward_b2`), 31 original SVG objects, and fairness simulations across 5 mistake patterns.
- Built Playwright e2e coverage for full rounds, WebSocket target-leak checks, and mid-round reconnects.
- Playtest results: `[PENDING Playtest 2 on Dec 27 — do not invent numbers]`.

## What we learned

- Keeping the LLM as a wording layer over deterministic evidence makes feedback honest, testable, and safe offline.
- Clear orientation cues (_"BACK WALL"_ vs _"FRONT (door side)"_, screen-relative left/right) matter as much as the scoring formula.
- Playtest quotes and R1→R3 score delta: `[PENDING Playtest 2 on Dec 27 — do not invent numbers]`.

## What's next

- Pilot A2/B1/B2 lesson packs and the teacher dashboard with English centers in Ho Chi Minh City.
- Add workplace packs for hotel front desks, call centers, and nursing handovers.
- Explore a roadmap **"real table" CV mode** where a phone camera grades physical blocks in a classroom.
