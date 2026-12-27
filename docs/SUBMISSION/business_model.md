# Blind Build: business model and go-to-market

Prices below are **planned pricing to validate in pilots**, not tested prices. We have no paying customers yet and claim no traction.

## The problem we sell against

Vietnamese learners read and write English far better than they understand it when spoken: on the EF English Proficiency Index 2026, Vietnam scored 532 in reading and 548 in writing, but 440 in listening. Speaking and listening are what employers and parents pay English centres to fix. Teachers already use barrier games for this, but one teacher can't hear 15 pairs at once or tell each pair which phrase caused the mix-up. Blind Build runs the game, scores it the same way every time, and points to the exact words that caused each mistake.

## Customers

| Segment                         | Who pays           | Why they pay                                                                                                                                                                           |
| ------------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **English centres** (beachhead) | Centre or chain    | Measurable speaking practice in class, a dashboard showing what each class gets wrong, and replays for parent meetings. One chain, VUS, alone runs 73 campuses.                        |
| **Schools**                     | School or district | Same classroom use, with CEFR-levelled scene packs (A2 to B2).                                                                                                                         |
| **Workplace English** (later)   | Employer           | Scene packs for jobs where unclear spoken instructions cost money: hotel front desks, nursing handovers, call centres. Hotel lobby and hospital ward scenes already exist as previews. |
| **Students and pairs**          | Free               | Unlimited games with starter scenes, no accounts. They bring it into class, which drives teacher adoption.                                                                             |

## Revenue streams (planned)

1. **Free tier:** students and pairs play starter scenes without limits, and one teacher class gets the basic dashboard.
2. **Centre plan (main revenue):** an estimated **$2–4 per student per month**, billed to the centre per class. It includes all CEFR scene packs, the full teacher dashboard, round replays, CSV export and suggested lessons.
3. **Workplace packs:** annual B2B licences per site for industry scene packs, priced per seat.
4. **Custom scenes:** paid scene authoring for a chain's own curriculum. A scene is one validated JSON file, so this is cheap for us to deliver.

## Why the unit economics work

- **No AI cost per round.** Scoring is deterministic code, and feedback uses a built-in template by default. AI wording is optional.
- **Voice doesn't touch our servers.** WebRTC audio flows browser to browser; the server only relays small game messages.
- **No installs and no student accounts.** A link or QR code opens it on any phone or laptop, which keeps onboarding and support costs low.
- **Content scales without engineering.** New levels and workplace packs are JSON scene files.
- The MVP runs today on a free hosting plan.

## Go-to-market

1. **Q1–Q2 2027 (goal):** classroom playtests with the built-in measurement (round 1 to round 3 score change plus a two-question survey), then free pilots with 2–3 English centres in Ho Chi Minh City.
2. Convert pilots to paid centre plans and test the $2–4 price range with centre directors.
3. Expand chain by chain, since one chain contract covers dozens of campuses.
4. Add workplace packs with hospitality and healthcare employers.

## Defensibility

- Explainable, deterministic scoring that teachers can trust and parents can follow.
- Feedback tied to the learner's own words, not generic tips.
- A growing library of levelled scenes and the classroom data from the teacher dashboard.
- Roadmap: a "real table" mode where a phone camera checks physical blocks on a desk, which fits VisionTech's computer-vision focus.

## Risks and how we test them

| Risk                                 | How we test it                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------- |
| Learning gains aren't measurable     | The app records round-to-round scores and a survey from the first playtest.        |
| Centres won't pay $2–4               | Pilot interviews with centre directors before any price is fixed.                  |
| Speech recognition varies by browser | Push-to-talk, a typing fallback and a voice call that works without transcription. |
