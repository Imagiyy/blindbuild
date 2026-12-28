# Blind Build: demo video script

## Final video (as submitted)

- **Length:** 3:05, 1600×900, H.264 + AAC. Burned-in captions throughout.
- **Voiceover:** recorded by the developer, read from the narration below. Each scene of the screen
  recording was retimed to match the spoken sentence (speed changes kept between 0.91× and 1.32×).
- **Footage:** one real round of the production build running locally (tutorial room, red lamp on the
  wrong side, scored 69/100), the teacher dashboard with the labelled demo class, a replay, and the privacy page.
  No playtest footage, no music, no stock clips.
- **Watch:** https://youtu.be/l_zVgdjtsqE (YouTube, unlisted)
- **Local file:** `submission/blindbuild-demo-voice.mp4` with `submission/blindbuild-demo-voice.srt` (kept out of git).

### Final narration with timings

| Time | Narration                                                                                                       |
| ---- | --------------------------------------------------------------------------------------------------------------- |
| 0:00 | Blind Build: say it so they can build it.                                                                       |
| 0:03 | A two-player English speaking game, built for the Agora Edtech Sprint in Ho Chi Minh City.                      |
| 0:10 | Vietnamese learners often read and write English well, but struggle to speak clear instructions.                |
| 0:16 | The barrier game is a classroom staple: one student describes a picture, the other builds it.                   |
| 0:22 | But one teacher can't hear fifteen pairs at once, or tell each pair which phrase went wrong.                    |
| 0:30 | No accounts. Mai opens Blind Build and creates a game.                                                          |
| 0:34 | The lobby shows a room code, a QR code and an invite link.                                                      |
| 0:39 | Tuan joins from the link, and the game opens a peer-to-peer voice call between them.                            |
| 0:45 | Mai, the Describer, sees the finished room. Tuan, the Builder, gets an empty floor.                             |
| 0:52 | His tray has look-alike distractors, like a red lamp and a blue lamp, so colour words matter.                   |
| 0:58 | Mai speaks or types: "Put the bed in the top left corner." Tuan places the bed.                                 |
| 1:05 | "Put the red lamp beside the bed." Tuan puts it on the left side.                                               |
| 1:10 | "There is a plant in the top right corner."                                                                     |
| 1:13 | The server never sends Tuan the answer. Mai only sees how many objects he has placed.                           |
| 1:20 | Tuan presses Done. Both rooms are revealed and overlaid.                                                        |
| 1:24 | Green tick: spot on. Amber: close. Red cross: mismatch. The arrow shows where the lamp belonged.                |
| 1:32 | 69 out of 100. The score comes from plain geometry rules, not AI, so the same board always gets the same score. |
| 1:42 | The debrief links each mistake to the exact words that were said.                                               |
| 1:47 | Mai said "beside the bed". Beside does not say which side. Try instead: "to the right of the bed".              |
| 1:54 | The feedback comes from built-in templates: instant, explainable, and no AI bill per student.                   |
| 2:01 | One click turns on Vietnamese hints for lower-level learners.                                                   |
| 2:06 | Teachers create one class code. The dashboard shows the whole class and suggests the next lesson.               |
| 2:13 | It shows what the class struggles with, like colour words and left and right, and the score trend.              |
| 2:20 | Each student's results are split by role, and lesson packs add workplace rooms like a hotel lobby.              |
| 2:27 | Any round can be replayed move by move, with error markers and a synced transcript.                             |
| 2:34 | No student accounts or emails, and voice audio is never stored.                                                 |
| 2:40 | Free for students, and a free teacher tier with one class.                                                      |
| 2:45 | Schools and English centres pay per class per month. Pricing is planned, not final.                             |
| 2:52 | Workplace English packs for hotels, nursing and call centres, sold to businesses.                               |
| 2:58 | Find a partner, open the link, and see if they can build what you say.                                          |

---

## Planning script (earlier draft, about 2:30)

The shot list below was the plan used to record the footage. The final narration above replaces its voiceover lines.
Format: 1080p, 16:9, captions on every spoken quote, quiet music under the voiceover only.

Every screen in this script exists in the app today and was checked on 2026-12-25. The one demo round below
(tutorial room, red lamp on the wrong side) produces the same score and debrief every time, so you can
re-record it as often as you need.

---

## Recording checklist (do this first)

1. **Wake the site.** On Render's free plan the site sleeps after 15 minutes. Open
   `https://<your-service>.onrender.com/api/health` and wait for `{"ok":true,...}` (about a minute the first time).
   If you set up the UptimeRobot pinger (docs/FREE_HOSTING.md) it is already awake.
2. **Two Chrome profiles**, side by side, each window about 1600×900. Profile A is **Mai** (Describer),
   profile B is **Tuan** (Builder). Separate profiles keep the two players' saved sessions apart.
3. **Microphone allowed** in both profiles (click the lock icon in the address bar → Microphone → Allow).
   Use headphones so the voice call does not echo into the other mic.
4. Create the game from **`/?demo=1`** on the Home page. That gives a 90-second timer and a Demo badge.
5. Close other tabs and turn off notifications. Zoom both windows to 100%.
6. Have the teacher dashboard ready in a third tab:
   `/teacher/demo-saigon-english-centre#key=demo-saigon-english-2026`
7. Record with the default **template debrief** (no API key, no local model). That is what the deployed
   site uses. The optional Ollama mode has not been tested with a real model, so don't show it in the video.

## Shot list with exact clicks

| #   | Window    | Action                                                                                                | What should appear                                                                                                                |
| --- | --------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1   | A (Mai)   | Open `/?demo=1`, type `Mai` in "Your display name", click **Create game**                             | Lobby with a 4-letter room code and the scene picker                                                                              |
| 2   | A         | Copy the invite link (or show the QR code)                                                            | Link copied                                                                                                                       |
| 3   | B (Tuan)  | Open the invite link, type `Tuan`, click **Join game**                                                | Both lobbies show `2/2`                                                                                                           |
| 4   | A + B     | Wait a few seconds                                                                                    | Header chip turns green: **Talking with Tuan / Talking with Mai**                                                                 |
| 5   | A         | Click **Starter Room (Tutorial)**                                                                     | Scene selected on both screens                                                                                                    |
| 6   | A, then B | Click **I'm ready!** in each window                                                                   | 3-2-1 countdown, then play starts                                                                                                 |
| 7   | A         | Hold **Hold to talk** (or type) and say: "Put the bed in the top left corner."                        | The line appears in both transcripts                                                                                              |
| 8   | B         | Click the **bed** in the tray, then click near the top-left of the board, under the window            | Bed on the board. Mai's screen says "Partner has placed 1 object"                                                                 |
| 9   | A         | Say or type: **"Put the red lamp beside the bed."**                                                   | Line appears for both                                                                                                             |
| 10  | B         | Click the **red lamp**, then click the square to the **left** of the bed (the wrong side, on purpose) | Lamp on the bed's left                                                                                                            |
| 11  | A         | Say or type: "There is a plant in the top right corner."                                              | Line appears                                                                                                                      |
| 12  | B         | Click the **plant**, then the top-right area                                                          | Mai sees "Partner has placed 3 objects"                                                                                           |
| 13  | B         | Click **Done!**, then **Reveal now!**                                                                 | Score counts up to about **69/100**, two stars                                                                                    |
| 14  | A         | Let the overlay play, then scroll to the debrief                                                      | Red arrow from the lamp's spot to the correct spot                                                                                |
| 15  | A         | Hold on the red lamp card                                                                             | "Describer said: _Put the red lamp beside the bed._" → **Try instead: to the right of the bed** → "beside" doesn't say which side |
| 16  | A         | Click **VI hints** in the header                                                                      | Vietnamese glosses appear                                                                                                         |
| 17  | Tab 3     | Show the teacher dashboard, then click **Replay** on one round                                        | Demo class, error breakdown, suggested next lesson, replay                                                                        |
| 18  | Any       | Open `/privacy` (footer link "Privacy")                                                               | "Privacy, in plain words"                                                                                                         |
| 19  | Phone     | Optional: open the room on a phone held upright                                                       | "Tip: turn your phone sideways for a bigger board."                                                                               |

If the score is not exactly 69, that is fine: it depends on where the bed and plant land. The debrief text
for the lamp stays the same as long as the lamp ends up on the bed's left.

---

## Script

### 0:00–0:12 · Hook

- **Screen:** Shots 13–14. The reveal: Mai's room and Tuan's room side by side, the red arrow sliding the lamp across the bed.
- **Voiceover:** "Mai could see the room. Tuan couldn't. She said 'put the red lamp beside the bed', and he put it on the wrong side."
- **On-screen text:** `BLIND BUILD · Say it so they can build it.`

### 0:12–0:32 · Problem

- **Screen:** A simple title card with Vietnam's 2026 EF EPI skill scores (Reading 532 · Writing 548 · Listening 440), then one teacher icon and 15 pairs.
- **Voiceover:** "In Vietnam, learners score far higher in reading and writing than in listening. Teachers already use barrier games for this: one student describes, one builds. But one teacher can't listen to fifteen pairs at once and tell each of them which phrase went wrong."
- **On-screen text:** `Barrier games work. Marking 15 pairs at once doesn't.`

### 0:32–1:15 · A live round

- **Screen:** Shots 1–12, both windows side by side. Speed up shots 1–6 to about 10 seconds total.
- **Voiceover:** "No accounts. Mai creates a game, Tuan joins with a code, and the game opens a voice call between them, so they can play from different rooms. Mai sees the finished room. Tuan gets an empty floor and a tray with a red lamp and a blue lamp, so colour words matter. Everything they say is transcribed on their own device, and typing always works too. The server never sends Tuan the answer, and Mai only sees how many objects he has placed."
- **On-screen text:** `Voice call + transcript · The builder never receives the answer`

### 1:15–1:50 · Reveal and feedback

- **Screen:** Shots 13–16. Hold on the red lamp card for at least 4 seconds so the quote and the tip can be read.
- **Voiceover:** "When Tuan is done, both rooms are overlaid and scored out of 100. The score comes from plain rules, not AI, so it's the same every time. Then the feedback links each mistake to what was actually said. Mai said 'beside the bed'. 'Beside' doesn't say which side, so next time: 'to the right of the bed'. Vietnamese hints are one click away. Then they swap roles and play again."
- **On-screen text:** `Quote → what happened → try instead`

### 1:50–2:15 · Teachers, privacy, free to run

- **Screen:** Shot 17 (dashboard, then a replay), shot 18 (privacy page) for 2 seconds, shot 19 (phone) for 2 seconds.
- **Voiceover:** "Teachers make one class code. The dashboard shows what the whole class gets wrong, like left and right, suggests the next lesson, and replays any round. Voice audio is never stored. It runs on a free server, and the feedback you just saw comes from built-in templates, so there is no AI bill per student. An AI model can reword it if a school wants that, but it's optional. It works on phones and with a keyboard."
- **On-screen text:** `No student accounts · Audio never stored · No AI bill needed`

### 2:15–2:30 · Close

- **Screen:** Closing card: live URL, GitHub link, and three lines: `Free for pairs` · `Lesson packs for English centres` · `Next: workplace packs (hotel, nursing)`.
- **Voiceover:** "Blind Build. Find a partner, open the link, and see if they can build what you say."
- **On-screen text:** github.com/Imagiyy/blindbuild

---

## Links used in the video

- Code: https://github.com/Imagiyy/blindbuild (public).
- The recorded demo runs the production build locally (`npm run build && npm run seed:demo && npm start`), so it doesn't depend on a hosted URL.
- No playtest footage is used. Never stage a "playtest" with scripted actors and call it real.
