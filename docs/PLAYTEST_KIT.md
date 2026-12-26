# Playtest kit

Everything you need to run a playtest tomorrow and turn it into numbers for the deck and Devpost. The protocol it follows is in `docs/BUILD_BRIEF.md` §17b. Log each session in `docs/PLAYTESTS.md`.

Deadline: **Dec 28, 22:00 UTC** (03:30 IST Dec 29). Run Playtest 1 early enough to fix what it finds, then Playtest 2 for the final numbers.

## Before the session (10 minutes, once)

- Deploy is live and `/api/health` returns `{"ok":true}`. If you use Render's free plan, open the site a few minutes early or set up the keep-awake pinger (`docs/FREE_HOSTING.md` §2).
- You have `ADMIN_TOKEN` from the Render dashboard, so you can download results afterwards.
- One test round on your own two devices: voice chip turns green, transcript appears, reveal and debrief show.
- Note the start time in UTC. You will pass it as `since=` when you export.
- A phone or laptop to take notes on, with the observer checklist below open.

## 1. Session plan (30 minutes, 3–4 pairs at once)

| Time  | What happens                                                                                                                                                                                                                                     |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0–5   | **Setup.** Testers open the link in Chrome, type a first name, and pair up. One creates a game and shares the 4-letter code. Seat partners apart so the builder can't see the describer's screen. At least one builder per session uses a phone. |
| 5–7   | **Explain, briefly.** "One of you sees a finished room. The other builds it from an empty floor. Talk it through. Left and right mean left and right on the screen." Then stop talking. Don't coach during rounds.                               |
| 7–12  | **Round 1** on Starter Room (tutorial). After the reveal, give them a minute to read the debrief.                                                                                                                                                |
| 12–17 | **Round 2.** Click "Play next round (swap roles)". The describer becomes the builder. Let them pick the room or keep a similar level.                                                                                                            |
| 17–22 | **Round 3.** Swap roles again.                                                                                                                                                                                                                   |
| 22–25 | **Survey.** After round 3 the app asks two questions (useful 1–5, play again yes/no + why). Make sure every tester answers it before closing the tab.                                                                                            |
| 25–30 | **Chat (5 minutes).** Ask: "What was the most confusing moment?", "Did the feedback match what really happened?", "Anything that felt unfair?" Write down exact words. Ask for consent (below) before you quote anyone.                          |

If a pair finishes early, let them play a 4th round. Only rounds 1–3 go in the headline number.

## 2. Message to send testers

> Hi! I'm testing a short English speaking game called Blind Build and would love your help. It takes about 30 minutes. You'll play with a partner: one of you describes a room, the other builds it without seeing it. Please bring a phone or laptop with Chrome, and headphones if you have them (they stop your voice echoing into your partner's microphone). No account or download needed. The link is: [SITE LINK]. We start at [TIME] at [PLACE / call link]. Thank you!

## 3. Consent line

Read this out or send it, and note each person's answer in the log:

> "Can I quote what you say about the game, using only your first name or initials, in my hackathon pitch and video? And can I record your screen and voice while you play for a short demo clip? You can say no to either, and you can change your mind later."

No consent, no quote and no clip. Never show a face that wasn't agreed.

## 4. Observer checklist

One sheet per pair. Tick or write the time when you see it.

- **Time to first placement:** seconds from round start until the builder places the first object.
- **Confusion points:** where they stop, ask you something, or look lost (the lobby, ready button, tray, rotating, Done).
- **Left/right mixups:** the describer says "left" or "right" and the builder goes the wrong way. Note whose left they meant.
- **Vague phrases:** "beside", "near", "over there", "next to". Did the debrief catch them?
- **Voice issues:** chip stuck on "waiting" or "failed", echo, one-way audio, speech recognition getting words wrong. Did they switch to typing?
- **Phone problems:** tapping misses, board too small, needed to turn the phone sideways.
- **Debrief reaction:** did they read it? Did they agree with it? Any item that felt wrong or unfair (this goes in the log)?
- **Round 2 and 3 behaviour:** did they use the "try instead" phrase from the last debrief?
- **Funniest mismatch:** good material for the video hook.
- **Bugs:** what happened, which device and browser, what they did just before.

## 5. Collecting the data

**In the app.** After round 3, each player sees the 2-question survey. It is stored with the round. Seeded demo classes are always left out of reports.

**Download the results before you redeploy.** On Render's free plan, saved data is wiped on every restart, redeploy or sleep. So export straight after the session, and always before you push a fix:

```bash
TOKEN=<ADMIN_TOKEN from the Render dashboard>
URL=https://<your-service>.onrender.com

# Human-readable report
curl -H "Authorization: Bearer $TOKEN" "$URL/api/admin/playtest-report?format=text&since=2026-12-26" -o playtest-1.txt
# Full numbers as JSON
curl -H "Authorization: Bearer $TOKEN" "$URL/api/admin/playtest-report?since=2026-12-26" -o playtest-1.json
```

Set `since=` to the session date so older test rounds stay out. If you ran the session on your own machine instead, use `DB_PATH=<absolute path> npm run -w server playtest:report -- --since=2026-12-26`.

The text report gives you: mean score by round, R1 → R3 change and how many pairs improved, scores per pair, error types, survey count, mean usefulness, % who would play again, and every "why" answer.

## 6. Results template

Copy this into `docs/PLAYTESTS.md` for each playtest and fill it from the report and your notes. Each row says where the number goes.

| Metric                           | Value | From                                  | Goes to                                      |
| -------------------------------- | ----- | ------------------------------------- | -------------------------------------------- |
| Pairs that played 3 rounds       |       | report: `pairsWith3Rounds`            | deck slide 9, devpost "Accomplishments"      |
| Mean score, round 1              |       | report: mean by round                 | deck slide 9 chart                           |
| Mean score, round 3              |       | report: mean by round                 | deck slide 9 chart                           |
| Mean R1 → R3 change (points)     |       | report: `meanR1ToR3`                  | deck slide 9 headline, devpost playtest line |
| % of pairs improved R1 → R3      |       | `improvedR1ToR3` ÷ `pairsWith3Rounds` | deck slide 9, devpost                        |
| Mean "feedback was useful" (1–5) |       | report: `meanUseful`                  | deck slide 9, devpost                        |
| % would play again               |       | report: `playAgainShare`              | deck slide 9, devpost                        |
| Survey responses (n)             |       | report: `survey.n`                    | footnote next to every number                |
| Top error type                   |       | report: error types                   | deck slide 9 speaker notes                   |
| Quote 1 (consented)              |       | survey "why" or chat                  | deck slide 9 callout, video                  |
| Quote 2 (consented)              |       | survey "why" or chat                  | deck slide 9 callout, devpost                |

Rules for the numbers:

- Always say how many people: "4 pairs, 8 testers", not just a percentage.
- Report what you got, even if it's small or mixed. "Scores rose in 3 of 4 pairs" is honest and fine.
- Replace every `[PENDING Playtest 2 …]` in `docs/SUBMISSION/devpost.md` and the deck with real numbers, or remove the line. Never leave a guess.

## 7. Fix triage: now or after?

Fix **before submission** only if it is one of these:

- It stops a round: can't join, can't place, can't finish, reveal or debrief never shows.
- It leaks the answer: the builder can see the target room before the reveal.
- It gives wrong or unfair feedback that more than one pair noticed, or that shows up in the demo video round.
- It breaks a phone layout testers actually used.
- It's a confusing label or message that a one-line copy change fixes.

Everything else goes on a list for **after the hackathon**: new features, new rooms, styling, rare voice failures on one network (players can type), and anything that needs a big change close to the deadline.

After any fix: `npm run check`, `npm run e2e`, export the playtest data, then redeploy. Stop changing code a few hours before the deadline and record the video on the final build.
