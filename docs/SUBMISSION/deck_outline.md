# Blind Build — Pitch Deck Outline (10 Slides)

> **Superseded:** this was the planning outline. The final 13-slide deck is `docs/SUBMISSION/pitch-deck.pdf`.

**Design notes:** Keep slides visual, high-contrast, and legible from the back of a room (matching the app's Fredoka + Inter flat chunky palette). Label all unverified assumptions explicitly as **"estimate"** and never invent traction numbers.

---

### Slide 1 — Title

- **Headline:** Blind Build
- **Bullets:**
  - _Say it so they can build it._
  - Two-player English speaking game where you only score if your partner understands you.
  - Agora Edtech Sprint HCM — Live MVP
- **Visual:** Clean hero composition using original flat SVG furniture art (`bed`, `red lamp`, `cat`) flanking the logo + live app URL QR code.
- **Speaker notes:** Open with a 5-second visual hook: two players, same room, completely different layouts. State clearly that the MVP is live and playable right now in the browser.

### Slide 2 — The Problem

- **Headline:** Test-ready English still breaks down in conversation
- **Bullets:**
  - Vietnam's **2026 EF EPI** score shows a **92-point gap** between Reading (**532**) and Listening (**440**), and **108 points** below Writing (**548**).
  - Classic classroom **barrier games** train real-time instructions, but one teacher cannot listen to **15 pairs at once** and give quote-level feedback.
  - Result: learners repeat the same vague phrasing (_"beside the bed"_, _"over there"_) without seeing why a listener misunderstood.
- **Visual:** Simple horizontal bar chart comparing Vietnam 2026 EF EPI skills (Writing 548, Reading 532, Speaking 502, Listening 440) beside a classroom icon of 1 teacher : 15 pairs.
- **Speaker notes:** Credit barrier games honestly as a proven ESL/EFL information-gap task (Rod Ellis / Jane Willis task-based learning). The gap we solve isn't inventing the game — it's automating fair scoring and pair-specific feedback at classroom scale.  
  _Source:_ EF English Proficiency Index 2026 — Vietnam (`https://www.ef.com/wwen/epi/regions/asia/vietnam/`, Global rank #62 of 117, overall 489 vs global avg 485).

### Slide 3 — Why Now

- **Headline:** Two platform shifts make automated barrier games cheap and instant
- **Bullets:**
  - Built-in browser speech recognition (Web Speech API) eliminates server-side STT costs, with typed chat ready as fallback.
  - Low-cost LLMs work reliably as a **phrasing layer** — never as the judge of correctness.
  - Policy tailwind: Vietnam's **Decision No. 2371/QĐ-TTg** (Oct 2025) sets a national roadmap to make English a second language in schools (2025–2035), with MOET targeting **200,000+ teachers** retrained for English-Medium Instruction by 2030.
- **Visual:** Timeline / two-column graphic: _"Now possible (zero STT cost + deterministic grading)"_ alongside _"Policy push (Decision 2371, 2025–2035)"_.
- **Speaker notes:** Mention the cost structure plainly: game rules, scoring, and attribution cost $0 per round in compute beyond a small Node server.  
  _Sources:_ Vietnam Government Portal Decision 2371/QĐ-TTg (`https://chinhphu.vn/?classid=0&docid=215728&pageid=27160`); teacher retraining target reported by _The PIE News_.

### Slide 4 — The Solution: How Blind Build Plays

- **Headline:** One room, one information gap, instant feedback
- **Bullets:**
  - **Describer** sees the finished room; **Builder** gets an empty grid plus distractors (e.g., red vs blue lamp).
  - Talk aloud (push-to-talk) or type; server blocks `target` from the Builder until reveal.
  - Side-by-side overlay scores the build out of 100 and quotes the exact phrase behind each mistake.
- **Visual:** 3-panel horizontal flow using original room SVGs: `See it → Say it → Reveal & Debrief`.
- **Speaker notes:** Emphasize zero friction: no student accounts, 4-letter code or QR scan, Vietnamese vocabulary hints toggle (`VI hints`), and role swapping after every round.

### Slide 5 — Product Walkthrough (Screenshots)

- **Headline:** Built to run on laptops and phones in real classrooms
- **Bullets:**
  - Live Describer & Builder views with vocab-focus chips and landscape mobile tray.
  - Overlay reveal with color-blind-safe badges (`✓` / `~` / `✗`), displacement arrows, and stars.
  - Teacher dashboard surfacing class-wide error types, replays, and suggested next lessons.
- **Visual:** 3 real app screenshots captured after M3 merge (`[PENDING Dec 27/28 screenshots]`: Builder view, Overlay Reveal + Debrief card, Teacher Dashboard).
- **Speaker notes:** Point out that the debrief card highlights the verbatim quote and _"Try instead"_ suggestion — the moment teachers usually wish they had caught live.

### Slide 6 — How It Works (Architecture)

- **Headline:** Deterministic scoring first. AI wording second.
- **Bullets:**
  - **Pure TypeScript engine:** matches items (with red/blue swap refinement), scores **60% position + 40% relations**, and extracts up to 2 verbatim transcript quotes per error.
  - **Strict safety & privacy:** server-side role filtering (verified by Playwright WebSocket-frame tests), no audio stored, public replays redacted.
  - **Graceful fallback:** LLM rewrites wording only from `Evidence[]`; timeouts (>8s) or outages fall back directly to matching template debriefs.
- **Visual:** Simplified Mermaid/box architecture diagram: `Socket.IO Room -> Role Filter -> Deterministic Scorer -> Evidence[] -> LLM / Template Fallback -> Teacher SQLite DB`.
- **Speaker notes:** Judges care about reliability and trust: scoring never hallucinates, and unit tests + fairness simulations verify 5 error patterns across all 7 scenes.

### Slide 7 — Market Opportunity (Vietnam & SEA)

- **Headline:** Growing demand for practical spoken English across Asia-Pacific
- **Bullets:**
  - **Asia-Pacific online language learning:** **USD 4.83B** (2024) → **USD 13.87B** projected by 2030 (**19.5% CAGR**, Grand View Research).
  - **Vietnam digital English learning:** **USD 43.1M** → **USD 123.0M** projected (**11.98% CAGR**, IMARC Group).
  - **Concentrated buyer hubs:** major Vietnam English chains operate hundreds of branches nationwide (e.g., VUS **80+**, Apollo **75+**, ILA **60+** campuses).
- **Visual:** Two-tier market funnel graphic (APAC Online Language Learning $4.83B → $13.87B; Vietnam Digital English $43.1M → $123.0M; Initial beachhead: HCMC & Hanoi English centers — _exact center spend share: estimate_).
- **Speaker notes:** Be transparent about scope: we cite published reports for macro market sizing and avoid unverified TAM claims. Note that we are **not** counting unverified nationwide center counts; major chains alone represent 200+ physical branches across Vietnam's urban hubs.  
  _Sources:_ Grand View Research (_Asia Pacific Online Language Learning Market_, 2024–2030); IMARC Group (_Vietnam Digital English Language Learning Market_); public brand sites/profiles (VUS, Apollo English, ILA Vietnam).

### Slide 8 — Business Model

- **Headline:** Free for pairs. Paid lesson packs & dashboards for institutions.
- **Bullets:**
  - **Free tier (viral wedge):** 3 starter scenes, unlimited peer games, no accounts.
  - **English centers (B2B SaaS — _pricing is an assumption to validate_):** **USD 2–4 / student / month (estimate)** for CEFR A2/B1/B2 themed packs + teacher dashboard & replays.
  - **Future vertical packs:** hotel front desk, call centers, and nursing handovers — all high-stakes spoken-instruction workflows (previewed by our `hotel_lobby_b1` and `ward_b2` scenes).
- **Visual:** 3-column pricing/tier cards: `Free Pairs` | `English Centres (Assumption: $2–4/mo)` | `Pro Verticals (Future)`.
- **Speaker notes:** Highlight that our existing JSON scene schema lets curriculum designers ship new packs without changing code. Be explicit that the $2–4/student/month range is an initial hypothesis to validate with HCMC center directors.

### Slide 9 — Validation & Traction

- **Headline:** Early playtests with real pairs & teachers
- **Bullets:**
  - **Target test protocol:** 3–4 pairs, 3 rounds each with swapped roles, separate devices (including phone landscape), plus 1 teacher reviewing the dashboard.
  - **Score delta (Round 1 → Round 3):** `[PENDING Playtest 2 on Dec 27 — do not invent numbers]`.
  - **Survey & verbatim quotes:** `[PENDING Playtest 2 on Dec 27 — obtain tester consent before quoting]`.
- **Visual:** Clean slot for Round 1 → Round 2 → Round 3 score slope chart + 2 real quote callouts once Dec 27 playtests finish.
- **Speaker notes:** Report the **real** Dec 27 numbers — even if mixed — plus the top product fixes shipped between Playtest 1 and Playtest 2. Do not fabricate metrics or quotes.

### Slide 10 — Roadmap & Ask

- **Headline:** From browser rooms to real classroom tables
- **Bullets:**
  - **Q1 2027 (goal, estimate):** Pilot with 2–3 Ho Chi Minh City English centers; validate willingness-to-pay for A2/B1/B2 packs and teacher reporting.
  - **2027 Expansion:** Professional workplace packs (hotel reception, call center, nursing handover) + Vietnamese/SEA localization.
  - **VisionTech Roadmap (not built yet):** _"Real table" computer-vision mode_ — a phone camera grades physical blocks arranged on a desk in real classrooms.
- **Visual:** 3-stage horizontal roadmap (`MVP Live (Dec 2026)` → `Centre Pilots & Pro Packs (Q1–Q2 2027)` → `Camera "Real Table" Mode (CV Roadmap)`) + team contact / ask box.
- **Speaker notes:** Close with a crisp ask: feedback, pilot introductions to HCMC English centers, and incubation/internship opportunity with VisionTech (especially relevant to the computer-vision "real table" roadmap).

---

## Citation check (all numbers verified via web search, Dec 24 2026)

| Claim                                                                                                              | Source                                               | URL / Identifier                                                           |
| ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- | -------------------------------------------------------------------------- |
| Vietnam EF EPI 2026: #62 of 117, score 489 (global avg 485); Reading 532, Writing 548, Speaking 502, Listening 440 | Education First (EF EPI 2026)                        | `https://www.ef.com/wwen/epi/regions/asia/vietnam/`                        |
| Decision No. 2371/QĐ-TTg (Oct 27, 2025): English as a second language in schools 2025–2035, vision 2045            | Vietnam Government Portal                            | `https://chinhphu.vn/?classid=0&docid=215728&pageid=27160`                 |
| MOET target: ≥200,000 teachers retrained for English-Medium Instruction by 2030                                    | _The PIE News_ coverage of Decision 2371             | _(search summary verified; add exact article URL before final PDF export)_ |
| APAC online language learning market: $4,828.7M (2024) → $13,867.3M (2030), 19.5% CAGR                             | Grand View Research                                  | _(add exact report URL after browser verification)_                        |
| Vietnam digital English language learning: $43.1M → $123.0M, 11.98% CAGR                                           | IMARC Group                                          | _(add exact report URL after browser verification)_                        |
| VUS 80+ campuses, Apollo 75+ branches, ILA 60+ centers                                                             | Public company profiles / HR Asia / company websites | `ila.edu.vn`, `apollo.edu.vn`, HR Asia VUS profile                         |
| $2–4 / student / month pricing; HCMC pilot targets                                                                 | Team hypothesis                                      | Explicitly labeled **"estimate"** / **"assumption to validate"**           |
