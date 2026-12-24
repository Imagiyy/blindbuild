# Blind Build: copy-paste prompts for each agent

How to use this file:
1. Run **Prompt 0 (Orchestrator)** in Claude Code first, in the main repo. Wait until M0 is done (contract frozen, skeleton runs).
2. Create one git worktree per lane so agents never edit the same checkout:
   ```bash
   cd ~/Downloads/DevPost/blindbuild
   for l in a b c d e f; do git worktree add ../bb-lane-$l -b lane-$l; done
   ```
3. Open each worktree in its own agent session. Paste the **Common preamble**, then that lane's prompt.
   - Claude Code: `cd ../bb-lane-a && claude`, then paste.
   - Antigravity: open the `bb-lane-b` folder as the workspace, then paste into the agent manager. Turn on its browser so it can check the UI.
4. You merge. When a lane says it's done, run **Prompt 7 (Integrator)** in the main repo.

Suggested assignment (by strength):
| Lane | Tool | Why |
|---|---|---|
| 0 Orchestrator / 7 Integrator | Claude Code (main repo) | owns the contract, merges |
| A Server + realtime | Claude Code | backend logic, tests |
| B Client game UI + art | **Antigravity** | visual work, browser self-checks |
| C Scoring + scenes | Claude Code | pure TS, heavy unit tests |
| D Speech + debrief | Claude Code | API and prompt work |
| E Teacher dashboard | **Antigravity** | UI-heavy, browser checks |
| F QA, e2e + submission docs | Claude Code (e2e), then Claude for the deck/script | |

Order and dependencies: **C and A can start right after M0.** B can start right after M0 by using fixture data from `shared/` (mock socket). D starts after A has `chat:utterance` working, or mocks it. E starts after A's DB layer exists, or uses the seed JSON. F starts on Dec 26.

---

## Common preamble (paste at the top of EVERY lane prompt)

```
You are one of several AI agents building "Blind Build", a hackathon project (Agora Edtech Sprint HCM, deadline Dec 28 2026 22:00 UTC). One human (the owner) coordinates and merges.

FIRST: read docs/BUILD_BRIEF.md completely. It is the source of truth for the product, stack, types, socket contract, scoring rules, UI, schedule and quality bar. If this prompt and the brief disagree, the brief wins. Then read docs/HANDOFF.md and docs/DECISIONS.md.

Hard rules:
- Edit ONLY the files your lane owns (BUILD_BRIEF §5). Need a change elsewhere, especially in shared/src/types.ts or shared/src/events.ts? Do NOT make it. Add it under "## Requests" in docs/HANDOFF.md, then stub or mock around it and keep going.
- TypeScript strict, no `any`, zod at every boundary. Use the existing npm workspaces. Do not add frameworks that aren't in the stack table without logging it in docs/DECISIONS.md with a reason.
- Never put the target scene in anything the builder receives before reveal.
- Never commit secrets. Never call paid APIs in tests (mock them).
- Make small commits on your branch with clear messages. Do not merge into main. The owner does that.
- Before saying you are done: run `npm run check` (it must pass), exercise the feature in a real browser where relevant (two windows for multiplayer), check for console errors, then append a HANDOFF.md entry: what's done, how to test it in under 2 minutes, known gaps, requests.
- If you are blocked or something in the brief is ambiguous, pick the simplest option that keeps the demo reliable, log it in DECISIONS.md, and continue. Don't stop to ask unless the decision is irreversible.
- Prefer working end to end and boring over clever and half-finished. The demo must not break.
```

---

## Prompt 0: Orchestrator / M0 skeleton (Claude Code, main repo, Dec 24)

```
<Common preamble>

You are the ORCHESTRATOR. Goal: Milestone M0, a running monorepo skeleton and the FROZEN v1 contract, so the other lanes can work in parallel tonight.

Do this:
1. `git init`, then .gitignore (node_modules, dist, .env, server/data/*.db, playwright-report, test-results).
2. npm workspaces: root package.json with workspaces ["shared","server","client"], and scripts dev / build / start / check / e2e / seed:demo exactly as BUILD_BRIEF §4. Use `concurrently` for dev.
3. shared/: a TS package exporting from src/index.ts. Write src/types.ts EXACTLY per BUILD_BRIEF §6, plus zod schemas mirroring them (src/schemas.ts). Write src/events.ts: event-name constants, a zod payload schema per event from §7, and typed ServerToClientEvents / ClientToServerEvents interfaces for Socket.IO generics. Add src/catalog.ts with the full object-kind list from §12 (labels, synonyms, footprints, orientable, colours, canStackOn). Add ONE scene, src/scenes/bedroom_a2.json, and a tutorial.json, plus src/scenes/index.ts that loads and validates them.
4. server/: Express + Socket.IO on PORT, a GET /api/health, and static serving of client/dist in production. Connect socket handlers to typed generics, with handlers as TODO stubs that log.
5. client/: Vite + React + TS + Tailwind + React Router with empty pages Home, Room, Teacher, TeacherClass, Replay. net/socket.ts is a typed Socket.IO client. The Vite proxy forwards /socket.io (ws: true) and /api to the server.
6. Root tsconfig.base.json with strict mode and path alias "@bb/shared". ESLint + Prettier configs. Vitest set up in shared and server, with one trivial passing test each.
7. .env.example per §4. A README stub.
8. CLAUDE.md and AGENTS.md already exist at the root and point to the brief. Keep them; add anything you learn about running the project.
9. docs/DECISIONS.md, docs/HANDOFF.md (with "## Requests" and "## Log" sections) and docs/PLAYTESTS.md as templates.
10. Verify: `npm i && npm run check` passes; `npm run dev` serves the client; the client connects a socket and the server logs the connection.
11. Commit as "M0: skeleton + contract v1" and tag `contract-v1`.

Then print the exact worktree commands for lanes a–f and a 5-line summary of the contract. From now on, you are the only agent allowed to change shared/src/types.ts and shared/src/events.ts. Handle the Requests in HANDOFF.md by bumping the contract (v1.1, …) and noting what changed.
```

---

## Prompt A: Server, rooms, game loop and persistence (Claude Code)

```
<Common preamble>

You own LANE A: server/src/** (except server/src/debrief/** and server/src/api/teacher.ts), plus client/src/net/socket.ts and client/src/store.ts.

Build the authoritative multiplayer server per BUILD_BRIEF §7 and §8:
1. RoomManager (in-memory Map). 4-letter codes with no ambiguous letters. create/join/rejoin; max 2 players plus spectators; host = creator. Player ids are random UUIDs that the client keeps in localStorage. GC rooms after 2h idle.
2. The state machine exactly per §8, as a small explicit reducer (phase transitions in one place) that is unit-testable without sockets. Countdown 3s; the server owns a 1s tick timer; pause for up to 60s on a player disconnect, resume on rejoin, and if the partner never returns, end the round as is.
3. Event handling per the §7 tables, with zod validation on every incoming payload. Builder-only and host-only checks. build:action validation: in bounds, no overlap (except a valid canStackOn), instance taken from the tray (respect counts), rotation swaps the footprint.
4. ROLE FILTERING: one function `publicStateFor(room, playerId)`. The builder gets no target before reveal. The describer gets no live placements (only a count). Unit-test both.
5. Timestamps: server-stamp every Utterance and MoveEvent as ms since round start. Interim utterances: broadcast, throttled to 4/s per player, not stored. Final ones: stored.
6. On reveal: call shared scoring (`scoreBuild(scene, build)` and `attribute(...)` from Lane C; if they aren't merged yet, import the signature and use a stub that returns a fixed ScoreResult). Emit game:reveal to both at the same moment. Then call Lane D's `generateDebrief(input)` (stub if missing: return a template) with an 8s overall timeout, and emit game:debrief.
7. nextRound: swap roles and advance to the next scene in the room's chosen pack.
8. SQLite (better-sqlite3) per §13: a migration on boot, plus a repository module with insertRound, listRoundsByClass, getRound, createClass, getClassByCode, verifyTeacherKey (hash the key with SHA-256 + salt), and upsertPlayer. Persist the RoundRecord when debrief is emitted (round_errors denormalised).
9. GET /api/rounds/:id (public read-only, for the replay page; no transcript text unless the request includes the room's playerId or a teacherKey).
10. Client side: net/socket.ts (typed, auto-reconnect, rejoin on reconnect) and store.ts (Zustand: roomState, transcript, timer, reveal, debrief, plus actions that emit events). Lane B builds UI against this store, so export clear selectors and document them at the top of the file.
11. Tests: reducer transitions, role filtering, build validation, throttling, a reconnect flow (socket.io-client in-process).

Done when: two browser windows can create/join, select a scene, both ready, countdown, place objects (with a temporary debug UI if Lane B isn't merged), the timer reaches 0, and reveal arrives in both with a score. Write a HANDOFF entry that includes the store API.
```

---

## Prompt B: Client game UI and art (Antigravity)

```
<Common preamble>

You own LANE B: client/src/pages/Home, client/src/pages/Room, client/src/game/**, client/src/art/**, client/src/i18n.ts, and global styles. You consume client/src/store.ts (Lane A). Do not edit it. If it isn't ready, create client/src/game/mockStore.ts with the same shape and fake data, and switch with an env flag VITE_MOCK=1.

Build everything in BUILD_BRIEF §12 except the debrief cards and speech UI (Lane D owns those; leave clearly marked slots: <TranscriptPanelSlot/>, <MicButtonSlot/>, <DebriefSlot/>).

1. Visual system: Tailwind theme tokens (a playful palette, 2 role colours for Describer and Builder, success/warn/error), the Fredoka (display) and Inter fonts, rounded-2xl cards, big buttons. Make it feel like a party game. Respect prefers-reduced-motion.
2. <RoomCanvas placements fixtures grid mode="target|build|overlay|thumbnail|diff" /> in SVG, responsive cell size, with a subtle floor texture and walls. The Describer's picture IS this component.
3. Art: one SVG React component per kind in the shared catalog (≈30), top-down, flat, 2–3 tones, tintable by the `color` prop, readable at 40px. Draw them yourself as code. No external images, no copyrighted styles. Build an /dev/art gallery page that shows every kind in every colour and rotation, and screenshot it to check.
4. Home page: logo, tagline "Say it so they can build it.", Create game / Join with code, an optional class code field, a How to play strip, and a "For teachers" link.
5. Room page: lobby (huge code, copy link, QR via `qrcode`, player chips, scene cards using thumbnails, ready buttons), Describer view, Builder view, countdown overlay, timer (it turns red at 30s, with aria-live).
6. Builder interactions: drag tray→cell with pointer events and a ghost preview (red when invalid), tap-select then tap-cell, select a placed item → rotate (R/button), move (drag/arrow keys), remove (Delete/button). Tray groups show the colour and remaining count. A Done button with a confirm. It must work on a phone in landscape. Test touch with device emulation.
7. Reveal sequence per §12: "Let's see…" → side by side → animated overlay with ✓/~/✗ badges and arrows from the actual to the expected position → score count-up + stars + confetti at 3 stars. Use CSS/Framer Motion (add framer-motion; log it in DECISIONS). Total ≤ 6s, skippable with a click.
8. A VI hints toggle in the header. Strings live in i18n.ts (en + vi for vocab chips and the UI labels in the game views).
9. Check everything in the browser: two windows (describer and builder), plus a phone-size viewport for the builder. Fix layout overflow. Take screenshots into docs/screens/ (they're reused in the README and deck).

Done when: a full round is playable and good-looking in two windows against the real store, the reveal animation runs, and the /dev/art gallery looks polished.
```

---

## Prompt C: Scoring, attribution and scene content (Claude Code)

```
<Common preamble>

You own LANE C: shared/src/scoring/**, shared/src/attribution/**, shared/src/scenes/**, shared/src/catalog.ts (the orchestrator created the initial version; you now own it).

1. Implement BUILD_BRIEF §9 exactly, as pure functions:
   - `matchInstances(target, build, catalog)`
   - `computeRelations(placements, fixtures, catalog)`
   - `scoreBuild(scene, build): ScoreResult`
   - `attribute(scene, score, utterances, moves): Evidence[]`
   - `lexicon.ts` with the pattern table from §9.6 (word-boundary regexes, case-insensitive; handle "next to", "in front of", "on top of" as multiword phrases)
   - helper `describeRelation(...)` → readable phrases like "left of the bed", "on the desk", "in the top-left corner"
2. Write the unit tests listed in §9.7 and more: at least 30 tests. Include table-driven tests for relations, and a property-style test that a random valid build always scores 0..100 and a perfect build always scores 100.
3. Scenes per §14: 6 scenes plus a tutorial, as JSON, with `validateScene()` (no overlaps, in bounds, the tray covers the target, distractors present) run as a test over all scenes. Design each scene so it's solvable from a good description: 2–3 fixtures as anchors, distractors that force colour or size adjectives, varied relations (between, opposite, on top of, in the corner, facing). Add `hintsVi` glosses for every vocabFocus phrase.
4. Write `docs/SCORING.md`: a plain-English explanation of the scoring with one worked example. It's reused in the README and the deck's "how it works" slide.
5. Fairness check: write a script `npm run -w shared sim` that, for each scene, generates 5 plausible mistake patterns (mirror left/right, swap colours, shift one row, forget an item, rotate a bed) and prints the score and errors. Check that the outputs feel fair, i.e. a mirrored lamp shouldn't cost more than a missing bed. Tune the weights only via constants at the top of scoring/config.ts and log the changes in DECISIONS.md.

Done when: all tests pass, all scenes validate, the sim output looks fair, and SCORING.md is written. Export everything from shared/src/index.ts.
```

---

## Prompt D: Speech capture and AI debrief (Claude Code)

```
<Common preamble>

You own LANE D: client/src/speech/**, client/src/debrief/**, server/src/debrief/**. Lane B left slots called <TranscriptPanelSlot/>, <MicButtonSlot/> and <DebriefSlot/>. Implement the components that fill them in your folders, and request in HANDOFF that Lane B / the Integrator wire them in (or wire them yourself only if Lane B is already merged and the change is one line).

Speech (BUILD_BRIEF §11):
1. `useSpeech()` on webkitSpeechRecognition with continuous + interimResults + en-US, auto-restart on end while playing, exponential backoff on repeated errors, and cleanup on unmount.
2. A push-to-talk MicButton (hold the button or Space; it ignores Space while typing in an input) plus an "open mic" toggle. Visual states: idle / listening (pulsing) / unsupported / denied.
3. Send interim text via the store's sendUtterance (throttled 4/s) and final text once, with a confidence value.
4. A TranscriptPanel: both roles colour-coded, interim in grey italics, auto-scroll that pauses when the user scrolls up, and a typed input that is ALWAYS present (Enter sends a final typed utterance).
5. Fallback banner for unsupported or denied, per §11. Test in Chrome (speech) and Firefox (typed fallback).

Debrief (BUILD_BRIEF §10):
6. server/src/debrief/: `generateDebrief(input): Promise<Debrief>` using @anthropic-ai/sdk with model process.env.LLM_MODEL, JSON-only output, zod validation, the post-checks from §10 (verbatim `said` substring check, ≤4 items, length caps, level-appropriate words), an 8s timeout, 1 retry, then the template fallback. Keep the system prompt in prompt.ts exactly as in §10. Fill {schema} with a compact JSON schema.
7. `templateDebrief(input)`, a deterministic fallback that reads naturally. Give it its own tests: for each ErrorType, the output text is sensible and non-empty.
8. A golden-file test harness: `server/src/debrief/fixtures/*.json` (5 realistic rounds with transcripts, built from Lane C's sim output), and a script `npm run -w server debrief:try` that runs the real LLM on them and prints the results, so the owner can eyeball quality. Unit tests mock the SDK.
9. Client DebriefView: headline, item cards (a speech bubble with the quote → a mini RoomCanvas diff of just that object, if Lane B's RoomCanvas supports mode="diff"; otherwise text → "Try instead" highlighted → why → viHint when VI is on), praise cards, the Next round / See replay buttons, and a skeleton loader while the debrief is pending after reveal.

Done when: in two Chrome windows, both players speak, the transcript appears for both, and after reveal a debrief arrives with real quotes. With LLM_ENABLED=false, the template debrief still looks good.
```

---

## Prompt E: Teacher dashboard (Antigravity)

```
<Common preamble>

You own LANE E: server/src/api/teacher.ts, client/src/pages/Teacher*, client/src/teacher/**, and server/scripts/seedDemo.ts. Use Lane A's db repository functions. If you need a new query, add it in a new file server/src/db/teacherQueries.ts (you own that file) instead of editing Lane A's.

Build BUILD_BRIEF §13:
1. REST endpoints under /api/teacher, all requiring teacherKey (in a header: x-teacher-key): POST /classes, GET /classes/:id/summary (KPIs), GET /classes/:id/errors (counts by type, mapped to teaching labels), GET /classes/:id/students, GET /classes/:id/rounds, GET /classes/:id/export.csv, POST /classes/:id/assign-pack. Use zod on inputs. Return 401 on a bad key.
2. "Suggested next lesson": a rule-based function (top error category → the scene whose vocabFocus covers it), returning the text plus a sceneId. Unit-test it.
3. UI: create-class page (shows the teacher URL with a "bookmark this" warning, the classCode, and a QR code for students); dashboard with a KPI row, a horizontal bar chart "What your class struggles with" (use recharts, or plain SVG bars if you want zero dependencies), a students table, a rounds list → link to /replay/:roundId, a Suggested next lesson card with an "Assign" button, a lesson pack list with Free/Pro badges, and a CSV export button. Show a "Demo class" badge for seeded data.
4. Seed: `npm run seed:demo` creates "Demo class: Saigon English Centre (demo data)" with 12 students and ~30 rounds spread over the last 7 days. Make the error mix realistic and biased toward left/right and colour mistakes, and make scores improve over time so the chart tells a story. Build the records with Lane C's real scoring functions on generated builds, so the data is internally consistent.
5. Replay page /replay/:roundId (if Lane D/B aren't doing it): a timeline scrubber replaying the moves on RoomCanvas, the transcript in sync, error markers on the timeline. This is a stretch goal. Do it last, and only if 1–4 are done and polished.
6. Check it in the browser at laptop and tablet widths, and take screenshots into docs/screens/.

Done when: a teacher can create a class, students can join a game with the classCode, a finished round appears on the dashboard within a few seconds of debrief (poll every 5s), and the seeded demo class looks convincing.
```

---

## Prompt F: QA, end-to-end tests, deploy and submission materials (Claude Code, from Dec 26)

```
<Common preamble>

You own LANE F: e2e/**, deployment config (render.yaml or railway.json, Dockerfile if needed), README.md, docs/SUBMISSION/**.

Part 1, tests and deploy:
1. A Playwright config with two browser contexts in one test: create room → join → select tutorial → ready/ready → the builder places all 3 objects correctly via the tap-select flow → Done → both see reveal with score 100 → the debrief appears (run with LLM_ENABLED=false for determinism).
2. A security test: the builder's socket never receives a `target` field before game:reveal. Record every event payload on the builder's socket and assert this.
3. A disconnect/rejoin test.
4. Deploy to Render (or Railway): a single web service, build = `npm ci && npm run build`, start = `npm start`, health check at /api/health, and a persistent disk for SQLite (or accept an ephemeral DB and run the seed on boot; write the choice in DECISIONS.md). HTTPS URL. Put the URL in the README. Smoke test from a phone.
5. Write `docs/DEMO_RUNBOOK.md`: the pre-demo checklist (warm up the instance, browsers, mic permission, the ?demo=1 flag, the fallback steps if speech or the LLM fails).

Part 2, submission (Dec 28; draft earlier):
6. README per BUILD_BRIEF §18, with screenshots from docs/screens/, a Mermaid architecture diagram, and a link to SCORING.md.
7. docs/SUBMISSION/devpost.md: all Devpost sections, under 800 words, plain and specific, with no hype words. Use real numbers from docs/PLAYTESTS.md only.
8. docs/SUBMISSION/video_script.md: a shot list + voiceover per §18, with timings, which screen to record for each shot, and which playtest clips to use.
9. docs/SUBMISSION/deck_outline.md: the 10 slides per §18, each with a headline sentence, 3 bullets max, the visual to use, and speaker notes. For market numbers, search for real sources (Vietnam/SEA English learning market, number of English centres) and cite each with a link. Anything you can't source is labelled "estimate" or left out.
```

---

## Prompt 7: Integrator (Claude Code, main repo, run after each lane finishes)

```
<Common preamble>

You are the INTEGRATOR on main. A lane branch is ready: <lane-x>.
1. Read its HANDOFF entry and any Requests. Apply contract Requests to shared/src/types.ts or events.ts yourself if they're needed (bump the version note in DECISIONS.md), then tell the other lanes by adding a "## Contract changes" note in HANDOFF.md.
2. `git merge --no-ff lane-x`. Resolve conflicts while respecting file ownership. If resolving needs real logic changes in a lane's files, prefer a small fix plus a HANDOFF note to that lane.
3. Wire the slots (MicButtonSlot, TranscriptPanelSlot, DebriefSlot, etc.) when both sides are merged.
4. `npm run check` and `npm run e2e` (once it exists). Then play one full round in two browser windows and check for console errors.
5. Commit, and tag the milestone if one was reached (m1, m2, …).
6. Tell the other lanes to rebase: print `git -C ../bb-lane-y rebase main` for each active lane.
7. Write a short status in HANDOFF.md: milestone progress against BUILD_BRIEF §17, what's at risk, and what to cut next per the cut list.
```

---

## Prompt 8: Playtest fixer (any agent, after each playtest)

```
<Common preamble>

Read the newest entry in docs/PLAYTESTS.md. For every bug and every "felt unfair" debrief item:
1. Reproduce it: write a failing unit or e2e test where possible (for scoring/attribution, turn the logged round into a fixture).
2. Fix it in the owning lane's files (you have permission for this task only; note each file touched in HANDOFF).
3. Rank the remaining UX feedback by impact on the demo video, and fix the top 3 if each takes under 30 minutes.
Don't add features. Report what was fixed, what wasn't, and why.
```

---

## Prompt 9: Pre-submission review (Claude Code, Dec 28 morning)

```
<Common preamble>

Do a release review as if you were a hackathon judge AND a QA engineer.
1. Fresh clone → follow the README quickstart exactly → does it run? Fix the README if not.
2. Play 3 rounds on the deployed URL (two windows), including role swap, VI hints, teacher dashboard and replay.
3. Check: no console errors, no target leak, mobile builder works, the LLM-off fallback works, the timer runs, reconnect works.
4. Check the submission docs against the Devpost requirements (description, repo link, demo video, pitch deck) and the judging criteria (innovation, technical implementation, market potential, business model, demo and pitch quality, entertainment). List gaps.
5. Output a prioritized list: blockers (fix now) / quick wins (<20 min) / leave as is. Fix the blockers.
```
