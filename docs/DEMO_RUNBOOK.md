# Blind Build — Live Demo Runbook

Use this checklist before every live pitch, judging walkthrough, or recorded demo.

## 1. T-15 minutes: Instance warm-up & health check

1. Confirm the deployed HTTPS URL (e.g. `https://<service>.onrender.com`) responds cleanly:
   ```bash
   curl -fsS https://<service>.onrender.com/api/health
   ```
   Expected response: `{ "ok": true, "service": "blindbuild", "timestamp": "..." }`.
2. Render web services can take a few seconds to wake or compile SQLite on deploy — load `/` once in a browser before judges arrive.
3. Verify the right mode flags:
   - `LLM_ENABLED=true` and `ANTHROPIC_API_KEY` set if demoing live AI phrasing.
   - If the venue Wi-Fi is flaky or API latency is noticeable, switch `LLM_ENABLED=false` (or let the 8s timeout fall back to template debriefs automatically).
4. Optional seed check (once Lane E lands `seed:demo`):
   - Pre-seed a demo class via `npm run seed:demo` and bookmark the printed teacher URL (`/teacher/<classId>#key=<secret>`).

## 2. Two-device / two-profile setup

1. **Primary setup (recommended):** Two separate devices (e.g. laptop as Describer, second laptop or phone in landscape as Builder) so neither player sees the other's screen.
2. **Single-laptop backup:** Two Chrome profiles/windows side by side (not tabs in the same window) so `localStorage` sessions (`bb_room_code`, `bb_player_id`) never overwrite each other.
3. Keep Chrome updated — Web Speech API works best in desktop/Android Chrome over HTTPS (or `http://localhost`).
4. Disable browser notification popups and Do Not Disturb on both devices.
5. Open Chrome DevTools once before starting (closed during pitch) to verify zero console errors and Socket.IO connected (`Server online`).

## 3. Microphone & audio permissions

1. On HTTPS (or `localhost`), grant microphone permission on **both** profiles before the demo starts (click the lock/tune icon in Chrome's address bar → Microphone → Allow).
2. Default to **Push-to-Talk** (hold mic button or Space) when both devices are in the same room so neither mic transcribes the partner's voice.
3. Do one 5-second voice sanity check in the Starter Room (`tutorial`) before going live.
4. Keep earbuds handy if demoing with speakers on to avoid feedback echo.

## 3b. Voice call between devices

- The header chip shows **Talking with <name>** once the peer-to-peer voice call connects (usually 1–3 s after both players are in the lobby).
- **Separate rooms or remote:** keep voice ON and wear headphones/earbuds, otherwise the partner's voice from your speaker can get transcribed as yours.
- **Same table (recording the video):** click the chip to turn voice OFF and talk face to face. Push-to-talk still captures each player's own words.
- **"Voice failed"** = strict network (no TURN configured). Fall back to a phone call and keep playing; set `TURN_URL`/`TURN_USERNAME`/`TURN_CREDENTIAL` on the server to fix it permanently.
- If the chip says **Tap to hear partner**, the browser blocked autoplay. Tap it once.

## 4. Using `?demo=1`

- Start from `/?demo=1` and click **Create game**: the server marks the room as a demo room, so **every round for both players** is capped at 90 s (enforced server-side since v1.2).
- `?demo=1` shows a **Demo** badge in the header and caps the round timer at **90 seconds** so you can demonstrate time-pressure pacing without waiting 3–5 minutes.
- For fast recorded run-throughs of a specific UI state, `?mock=1&phase=debrief` previews the mock reveal/debrief UI without a partner.

## 5. Exact happy-path demo flow (~2 minutes)

1. **Home (`/`):** Show the tagline (_"Say it so they can build it."_) and zero-signup flow. Player A enters name (e.g., `An`) and clicks **Create game**.
2. **Lobby:** Point out the 4-letter code + QR code. Player B joins via invite link (or scans QR on phone) and enters `Minh`.
3. **Scene:** Select **Starter Room (Tutorial)** (fast 3-item demo) or **Ana's bedroom (`bedroom_a2`)** (best red/blue lamp distractor + _"beside the bed"_ teaching moment). Both click **I'm ready!**
4. **Deliberate mistake for a strong debrief:**
   - Have Describer say: _"Put the red lamp **beside** the bed."_
   - Have Builder place the red lamp on the **wrong side** (right of the bed instead of left).
   - Toggle **VI hints** once to highlight Ho Chi Minh City / Vietnamese classroom usability.
5. **Reveal:** Builder clicks **Done!** → **Reveal now!** Let the drumroll → side-by-side → overlay arrow animation play (~4.4s).
6. **Debrief:** Read the verbatim quote card (_Said: "Put the red lamp beside the bed."_) and the _Try instead_ fix.
7. **Teacher dashboard (`/teacher` → demo class URL):** Show class-wide weakness chart, student breakdown, suggested next lesson, and one replay link.

## 6. Failure fallbacks during the demo

| Failure                                               | Immediate fallback action                                                                                                                                                               |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Web Speech unsupported / mic blocked / noisy room** | Switch immediately to the typed chat box (always visible beside the board). Narrate _"Voice works best in Chrome; typed chat works everywhere."_                                        |
| **LLM slow (>8s), rate-limited, or offline**          | Do nothing — the server automatically emits the deterministic template debrief (`source: "template"`) in the exact same UI.                                                             |
| **Partner tab closed or Wi-Fi hiccup**                | Show the _"Waiting for partner…"_ pause banner (60s window). Reopen the room URL on the same browser profile to auto-rejoin via `localStorage` with role and board intact.              |
| **Cloud hosting down or unreachable**                 | Run locally on the laptop: `npm run build && npm start` (with `LLM_ENABLED=false`) and open `http://localhost:3000` in two Chrome profiles; play the backup screen recording if needed. |
| **Teacher dashboard empty or key lost**               | Open the pre-bookmarked seeded demo class URL saved in Step 1.                                                                                                                          |

## 7. Quick links sheet (fill before pitch)

- Live app: not deployed for the submission. Run it locally (below), or deploy with `render.yaml` (see `docs/FREE_HOSTING.md`).
- Local app: `npm i && npm run build && npm run seed:demo && npm start`, then open `http://localhost:3000`
- Demo `?demo=1` entry: `http://localhost:3000/?demo=1`
- Teacher dashboard (Demo class): `http://localhost:3000/teacher/demo-saigon-english-centre#key=demo-saigon-english-2026`
- Code: https://github.com/Imagiyy/blindbuild
- Backup video file: `submission/blindbuild-demo-voice.mp4` (kept out of git); online at https://youtu.be/l_zVgdjtsqE
