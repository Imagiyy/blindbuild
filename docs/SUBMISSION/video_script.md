# Blind Build: demo video script (about 2:30)

Check the maximum video length on the Devpost rules page before you record. This script runs about 2:30.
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
   `/teacher/demo-saigon-english-centre?key=demo-saigon-english-2026`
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
- **On-screen text:** `[LIVE URL]` · `[GITHUB URL]`

---

## Placeholders to fill before recording

- `[LIVE URL]`: the Render URL after deploy.
- `[GITHUB URL]`: the public repo link (check whether Devpost requires a public repo).
- Optional playtest clip for the hook or the close: `[PENDING playtest clip, with the testers' consent]`. If you
  have none, use the reveal shot as described; do not stage a "playtest" with scripted actors and call it real.
