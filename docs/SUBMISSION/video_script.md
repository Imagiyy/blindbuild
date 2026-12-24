# Blind Build — Demo Video Script (~2:30)

**Target length:** 2:30 (confirm max allowed length on Devpost rules page before uploading).  
**Format:** 1080p landscape (16:9), crisp captions on all spoken quotes, light background music under voiceover during UI shots.

---

### 0:00–0:15 — Hook (Real-life mismatch)

- **Visual / Screen:** Split-screen phone/webcam footage `[PLAYTEST CLIP SLOT — Dec 27, obtain written/verbal consent]` showing two testers sitting apart building completely different rooms, cut to a 2-second side-by-side reveal mismatch screenshot.
- **Voiceover:** "Put two English learners back to back with the same room. One describes it. The other builds it. Five seconds later, the bed is guarding the door."
- **On-screen text:** `BLIND BUILD — Say it so they can build it.`

### 0:15–0:35 — Problem

- **Visual / Screen:** Clean graphic showing Vietnam's 2026 EF EPI skill gap (`Reading 532 · Writing 548 · Listening 440`), then a simple classroom icon showing 1 teacher surrounded by 15 talking pairs.
- **Voiceover:** "Grammar exercises don't train real-time instructions. In Vietnam, EF's 2026 index puts reading and writing over 90 points ahead of listening. Classic barrier games fix that — but one teacher can't listen to 15 pairs and quote back every mix-up. Blind Build automates the scoring and the feedback."
- **On-screen text:** `Barrier games work. Grading 15 pairs at once doesn't.`

### 0:35–1:30 — Live round (Core gameplay)

- **Visual / Screen:** Side-by-side capture of two Chrome windows on the live deployed HTTPS URL (`?demo=1`):
  - `0:35–0:48`: Home → Create game → join via invite link / QR code → select `Ana's bedroom (A2)` → Ready / 3-2-1 countdown.
  - `0:48–1:12`: Describer view (finished room + vocab focus chips + push-to-talk mic) and Builder view (empty floor + red/blue lamp distractors in tray). Show Describer saying _"Put the red lamp beside the bed."_ Transcript line appears live on both screens.
  - `1:12–1:20`: Builder taps/drags the red lamp to the **right** side of the bed (wrong side). Show Describer's counter updating (`Partner has placed 4 objects`) without revealing the build.
  - `1:20–1:30`: Builder hits **Done → Reveal now!** Capture the full drumroll → side-by-side → overlay arrow animation and score count-up (`e.g. 74/100`).
- **Voiceover:** "No accounts — just a 4-letter code or QR scan. The Builder never receives the target room from the server until reveal, and the Describer only sees how many items are placed. Speech appears live with push-to-talk, and typed chat is always ready as a backup. When they finish, both rooms overlay with color-blind-safe badges and a deterministic score out of 100 — zero AI guessing what's right."
- **On-screen text:** `Server-filtered state · Deterministic scoring · Voice + typed fallback`

### 1:30–2:00 — Debrief & Round 2 improvement

- **Visual / Screen:** Close-up on the debrief card linking the error to the exact verbatim quote (`Said: "Put the red lamp beside the bed."` → `Try instead: "to the left of the bed"`). Toggle **VI hints** on to show Vietnamese glosses. Quick jump cut to **Play next round (swap roles)** and a real `[PLAYTEST CLIP SLOT — Dec 27]` clip of the pair getting it right in a later round.
- **Voiceover:** "Here's the teaching moment. Blind Build links each mistake directly to what was actually said: you said _'beside the bed,'_ so your partner picked the wrong side. Try _'to the left of the bed.'_ Learners can toggle Vietnamese vocabulary hints, swap roles, and run it back. And if the AI wording service ever times out, deterministic templates render the exact same cards instantly."
- **On-screen text:** `Verbatim quote → Try instead · LLM optional, template fallback built in`

### 2:00–2:20 — Teacher dashboard

- **Visual / Screen:** Navigate to `/teacher/<demoClassId>?key=...` showing the seeded **Demo class** badge, KPI row, _"What your class struggles with"_ bar chart (highlighting left/right errors), suggested next lesson card, and click into one round replay view.
- **Voiceover:** "For English centers, teachers generate one class code — still no student logins. The dashboard aggregates where the whole class struggles, suggests the next lesson pack, and links straight to round replays so teachers focus class time on the exact phrases students miss."
- **On-screen text:** `Demo data · Class error breakdown · Replay + suggested next lesson`

### 2:20–2:30 — Business, roadmap & call to action

- **Visual / Screen:** Clean closing slide card: `Free for pairs` → `Centres: per-student/month + Pro vertical packs (hotel, call center, nursing)` → `Roadmap: phone-camera "real table" mode` → live URL + GitHub repo link.
- **Voiceover:** "Free for pairs to play; subscription packs for English centers and workplace teams like hotels and nursing handovers. Next on our roadmap: a phone-camera mode for real physical blocks in the classroom. Try Blind Build at the link below."
- **On-screen text:** `Blind Build · Try it with a partner`
