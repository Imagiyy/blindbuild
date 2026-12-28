# Blind Build: Devpost submission

**Tagline:** Say it so they can build it. A two-player English speaking game where you only score if your partner understands you.

## Inspiration

Many English learners in Vietnam pass written tests and still struggle to give spoken instructions in real time. On the 2026 EF English Proficiency Index, Vietnam scored 532 in reading and 548 in writing, but 440 in listening.

Teachers already have an activity for this: the barrier game. Two students sit behind a divider, one describes a picture and the other builds it. It works, but one teacher can't listen to 15 pairs at once and tell each pair which phrase caused the mix-up. We wanted the game to do the marking and the feedback, so the teacher can teach.

## What it does

Two players open a link in the browser. No accounts, just a display name and a 4-letter room code (or a QR code).

- The **Describer** sees a finished top-down room: a bedroom, classroom, kitchen, living room, hotel lobby or hospital ward.
- The **Builder** sees an empty floor with fixed anchors (window, door, rug) and a tray that includes look-alike distractors, such as a red lamp and a blue lamp, so colour and position words matter.
- The game opens a peer-to-peer voice call between the two players, so they can play from different rooms. Each player's speech is transcribed on their own device with the browser's speech recognition (push-to-talk), and typing always works as a fallback.
- The server never sends the target room to the Builder before the reveal. The Describer only sees "Partner has placed N objects".
- When the Builder clicks **Done**, both rooms are overlaid with ✓ / ~ / ✗ badges and arrows, and the build is scored out of 100 by deterministic rules.
- The debrief links each mistake to what was actually said. In our demo round the Describer said "Put the red lamp beside the bed", the Builder put it on the wrong side, and the card says: **Try instead: "to the right of the bed"**, because "beside" doesn't say which side.
- Players swap roles each round. A **VI hints** toggle shows Vietnamese glosses for the key phrases. From round 2 a badge shows the change from the last round.
- Teachers create a class code (still no student logins). The dashboard shows what the class gets wrong most (for example left/right with a reference), scores split by role, round replays, a suggested next lesson, and a CSV export.
- A plain-language privacy page lists what is stored and what isn't. Voice audio is never recorded or stored on our server.
- It works on phones (landscape and portrait) and with a keyboard only (P places, arrows move, R rotates, Delete removes).

## How we built it

- **One TypeScript contract** shared by `shared/`, `server/` and `client/` (npm workspaces, `strict` mode), with Zod validation on every socket payload and every scene file.
- **Realtime server:** Node 22, Express, Socket.IO and SQLite (`better-sqlite3`). One function builds each player's view of the room, leaving out the target for the Builder and the live build for the Describer.
- **Scoring and attribution in plain code, no AI:** objects are matched by kind and colour, then scored 60% on position and 40% on spatial relations (left of, in front of, on top of). Each error is linked to up to two quotes from the transcript, plus a tip from a small spatial-phrase lexicon that also catches likely mishearings ("lamb" for "lamp").
- **Feedback text:** a built-in template writes the debrief by default, instantly and for free. Optionally, an LLM (Anthropic's API, or a local model through Ollama) can reword it, using only the quotes and errors the scorer found. If the model is off, slow or returns invalid output, the template is used. The local-model option is implemented and unit-tested, but we have not run it against a real model yet.
- **Voice:** WebRTC audio between the two browsers, with signalling relayed through the game socket. STUN by default, optional TURN for strict networks.
- **Client:** React 18, Vite, Tailwind CSS, Zustand and Framer Motion, with 31 original SVG furniture pieces drawn in code and rendered by one shared board component, so what players see is exactly what gets scored.
- **Tests:** 64 shared and 64 server unit/integration tests, plus 10 Playwright end-to-end tests in real Chrome. These cover a full round, a check of raw WebSocket frames that the Builder never receives the target, reconnecting mid-round, the voice call (including recovery after a reload, with a fake microphone), the teacher key staying out of URLs, phone layouts and keyboard-only play.
- **Security hardening before public launch:** secret per-player rejoin tokens (player ids alone can't take a seat), rate limits on room creation, chat and surveys, room and spectator caps, proxy-safe IP handling, security headers, and teacher keys kept in the URL fragment so they never reach server logs.

## Challenges we ran into

- **Keeping the answer secret.** It is easy to leak the target in some state update. We put all filtering in one server function and wrote a test that reads the raw WebSocket frames the Builder receives.
- **Fair scoring.** Early versions blamed a correctly placed bed when only the lamp next to it moved, and told a student who said "beside the bed" to say "to the right of the window". Both were fixed with regression tests. The second one we only found by playing a real round and reading the feedback.
- **Speech in noisy rooms.** Browser speech recognition varies, so push-to-talk is the default and typing is always visible. An echo guard drops recognised speech that is really the partner's voice coming through the speakers.
- **Free hosting.** The server has to stay connected for live games, so serverless hosting doesn't work. It is set up for Render's free plan (`render.yaml`), which sleeps when idle and resets saved data on restart (see limits below). For judging, it runs locally with one command.

## Accomplishments that we're proud of

- A complete, playable game: lobby, live round, reveal, feedback, role swap, teacher dashboard and replays.
- Scoring with no AI in it, so a score can be explained and reproduced.
- Feedback that quotes the student's own words and gives a specific phrase to try next.
- 7 scenes from A2 to B2 and 31 original SVG objects.
- Measurement built in from day one: the app records each pair's score change from round to round, asks a two-question survey after round 3, and exports a playtest report, so classroom pilots produce evidence rather than anecdotes.

## What we learned

- Keeping AI as an optional wording layer on top of deterministic evidence makes the feedback honest and testable, and the game still works with no AI at all.
- Small orientation details ("BACK WALL", "FRONT (door side)", left and right meaning left and right on the screen) matter as much as the scoring formula.
- Playing the game ourselves found bugs that tests didn't, such as a misleading anchor in the feedback and a transcript that disappeared after a page reload.
- Honest validation matters: the engineering is proven by tests anyone can run, but learning gains and willingness to pay still have to be shown in classrooms. That is what our playtest kit and pilots are for.

## Known limits

- If hosted on Render's free plan, the site sleeps after 15 minutes without traffic, and the first visit then takes about a minute. Saved data (class history, playtest surveys) resets whenever the server restarts or redeploys. Live games are not affected, and the demo class is recreated on every start.
- The default setup uses the template feedback. A local AI model can only run on the operator's own computer, and that option hasn't been tested with a real model.
- Without a TURN relay, the voice call can fail on some school and mobile networks. Players can then use a phone call and keep playing; typing always works.
- Speech recognition works best in Chrome. In Chrome, the audio is processed by Google's speech service (this is stated on the privacy page).

## Market

- **The need:** on the EF English Proficiency Index 2026, Vietnam scored 532 in reading and 548 in writing, but 440 in listening. Spoken communication is the skill learners, parents and employers pay to fix.
- **Size:** the Asia-Pacific online language learning market is projected at about US$13.9B by 2030, up from US$4.83B in 2024 (Grand View Research). Vietnam's digital English learning market is projected to grow from about US$38.5M in 2024 to US$120.6M by 2033 (IMARC Group).
- **Beachhead:** English centres in Ho Chi Minh City and Hanoi. Chains are large: VUS alone runs 73 campuses, so one chain contract covers dozens of classrooms.

## Business model

Prices are planned and will be validated in pilots. We claim no paying customers yet.

- **Free for students and pairs:** unlimited games with starter scenes and no accounts. Students bring it into class, which drives teacher adoption.
- **Centre and school plan (main revenue):** an estimated US$2–4 per student per month, billed to the centre per class. It includes CEFR A2–B2 scene packs, the teacher dashboard, replays, CSV export and suggested lessons. One teacher class stays free.
- **Workplace English packs:** B2B licences for hotel front desks, nursing handovers and call centres, where unclear spoken instructions cost money. Hotel lobby and hospital ward scenes already exist as previews.
- **Custom scenes** for a chain's own curriculum. A scene is one validated JSON file, so these are cheap to deliver.
- **Why it scales:** there is no AI cost per round (scoring is code and feedback is a template by default), voice runs peer-to-peer and never touches our servers, there are no installs or student accounts, and new content is just JSON. The MVP runs on a free hosting plan.
- **Go-to-market:** classroom playtests, then free pilots with 2–3 Ho Chi Minh City centres in Q1–Q2 2027, converting to paid plans chain by chain. Full plan: [business_model.md](https://github.com/Imagiyy/blindbuild/blob/main/docs/SUBMISSION/business_model.md).

## What's next

- Pilot the A2/B1/B2 lesson packs and the teacher dashboard with English centres in Ho Chi Minh City.
- Workplace packs for hotel front desks, call centres and nursing handovers (the hotel lobby and ward scenes are early previews).
- Teacher-made scenes, a full Vietnamese interface, and a database that keeps class history across restarts.
- A "real table" mode where a phone camera checks physical blocks on a desk.

## Built with

TypeScript · Node.js · Express · Socket.IO · SQLite (better-sqlite3) · React · Vite · Tailwind CSS · Zustand · Framer Motion · Zod · WebRTC · Web Speech API · Anthropic API (optional) · Ollama (optional) · Vitest · Playwright · Render

## Links

- **Code:** https://github.com/Imagiyy/blindbuild
- **Pitch deck:** `docs/SUBMISSION/pitch-deck.pdf` in the repository (also attached to this submission)
- **Demo video:** https://youtu.be/l_zVgdjtsqE
- **Run it yourself:** `npm i && npm run build && npm run seed:demo && npm start`, then open `http://localhost:3000` on your own machine. A one-click Render blueprint (`render.yaml`) is included.

## Credits, licences and ownership

All third-party libraries, services, data sources and tools are listed in `THIRD_PARTY_NOTICES.md`: 142 open-source runtime packages (all MIT, ISC, Apache-2.0, BSD or Unlicense), browser APIs, Google Fonts, optional AI providers, and the market and proficiency sources above. We used AI coding assistants (Claude Code and Google Antigravity) during development. All artwork and scenes are original. The project is the author's original work, all rights reserved (see `LICENSE`).
