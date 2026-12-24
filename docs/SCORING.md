# Blind Build Scoring & Attribution Guide

Blind Build scores every round using pure, deterministic code in `shared/src/scoring/` and links mistakes to verbatim conversation quotes in `shared/src/attribution/`. No LLM ever decides whether a build is right or wrong.

## Coordinate frame

Both players view the room **top-down from the same orientation** (matching the Describer's picture):

- Row `0` is the **back wall** (far wall, usually where the window or board sits).
- The highest row is the **front** (where the door usually sits).
- **Left** and **right** mean left and right on the screen.
- Rotation: `0°` faces the front/door (`y+`), `90°` faces right (`x+`), `180°` faces the back wall (`y-`), `270°` faces left (`x-`).

## 1. Matching objects (`matchInstances`)

1. Group target and built placements by `kind` (plus `color` whenever the object kind defines colors).
2. Within each group, pair targets to built items by minimum total Chebyshev center distance. Groups up to 4 matched items (pool ≤ 6) use exact brute-force permutation search; larger groups fall back to deterministic greedy matching.
3. Remaining unmatched items of the same `kind` (different color) pair up as `wrong_color`.
4. Local swap refinement catches swapped colored pairs (for example, the red lamp placed on the blue lamp's spot and vice versa, each within 1 square), reporting two `wrong_color` errors instead of cross-room position errors—without misclassifying a whole-room left/right mirror.
5. Any still-unmatched target item becomes `missing`; any extra placed item becomes `extra`.

## 2. Position score (60% weight)

Each target object earns a score from `0` to `1` based on Chebyshev distance `d` between footprint centers (equal to top-left distance for `1×1` and same-rotation items, and fair for rotated multi-cell furniture):

| Distance | Base score |
| -------- | ---------- |
| `d = 0`  | `1.0`      |
| `d = 1`  | `0.7`      |
| `d = 2`  | `0.4`      |
| `d ≥ 3`  | `0.0`      |

Modifiers:

- **Orientable items** (`bed`, `chair`, `desk`, `sofa`, etc.) with the wrong rotation: `× 0.7` and emit `wrong_rotation`. Non-orientable items (`plant`, `lamp`, `table`, `cup`, `bin`, `iv_stand`, etc.) are rotation-symmetric and never penalized for rotation.
- **Wrong color:** `× 0.5` and emit `wrong_color`.
- **Missing:** `0`.

`positionScore = round(mean(itemScores) × 100)`.

## 3. Relation score (40% weight)

For every target object, `computeRelations` chooses its **2 nearest anchors** (other objects or fixtures within edge distance `≤ 3`, always including its `onTopOf` support object if stacked; ties prefer floor/fixture anchors, larger footprint area, closer center distance, then id).

Relations checked:

- `horizontal`: `leftOf`, `rightOf`, or `alignedH` (center `x` differs by `< 0.5` cell)
- `depth`: `behind` (closer to back wall), `inFrontOf` (closer to front/door), or `alignedV` (center `y` differs by `< 0.5` cell)
- `adjacent`: orthogonal touching edges (`yes`)
- `support`: stacked `onTopOf` (`yes`)
- `between`: lies between the two anchors on either the horizontal or depth axis

Each target relation is re-checked in the build using the matched instances:

- `relationScore = round(matchedRelations / totalTargetRelations × 100)`.
- Mismatches produce the most specific error: `wrong_support`, `wrong_side`, `wrong_depth`, or `wrong_position` (for `between`).
- Missing subjects and missing anchors count as unmatched in `relationScore` without blaming correctly placed neighbors.
- Unexpected stacking (a floor item placed on top of another object) also emits `wrong_support`.

## 4. Deduplication, total score, severity, and stars

Each target object keeps **one** error—the most informative one by priority:

`wrong_color > wrong_support > wrong_side > wrong_depth > wrong_rotation > wrong_position`

`missing` and `extra` errors are always kept.

- **Total score:** `round(0.6 × positionScore + 0.4 × relationScore)` (clamped `0..100`).
- **Severity:**
  - `3`: `missing`, `wrong_color`, or `wrong_position` with distance `≥ 3`
  - `2`: `wrong_side`, `wrong_depth`, `wrong_support`, or `wrong_position` with distance `2`
  - `1`: `wrong_rotation`, `wrong_position` with distance `1`, or `extra`
- **Stars:** `≥ 85` → 3 stars, `≥ 65` → 2 stars, `≥ 40` → 1 star, `< 40` → 0 stars.

All thresholds and weights live at the top of `shared/src/scoring/config.ts`.

## 5. Attribution (`attribute`)

For each error in `ScoreResult.errors`:

1. `lastMoveT` = timestamp of the builder's last move on the matched built instance (`undefined` for `missing`).
2. Candidate pool = all **final** utterances where:
   - it is a describer utterance in `[lastMoveT - 25s, lastMoveT + 3s]`, **or**
   - either role mentions the object's label, synonyms, or the reference's label/synonyms (case-insensitive word match with simple plural handling).
3. Candidate scoring:
   - `+3` mentions the object
   - `+2` mentions the reference
   - `+2` contains a spatial phrase from `SPATIAL_LEXICON`
   - `+1` per 5 seconds closer to `lastMoveT` (within the 25s window)
4. Keep the top **2** quotes (including helpful builder questions that mention the object).
5. Scan the selected quotes with `SPATIAL_LEXICON` (word-boundary regexes, multi-word phrases matched before single words) to populate `phrasesFound` and attach the matching `ruleTip` (`pattern`, `suggestion`, `why`).

`Evidence[]` is the only transcript input the LLM debrief writer receives, preventing invented quotes.

## 6. Worked example (`bedroom_a2`: mirrored red lamp)

In **Ana's bedroom** (`bedroom_a2`), the target has:

- `bed_1` at `(1, 1)` (footprint `2×3`, center `(2.0, 2.5)`)
- `lamp_red` at `(0, 1)` (footprint `1×1`, center `(0.5, 1.5)`) — **left of the bed**, touching its left edge, behind its vertical center.

Suppose the partner places everything perfectly **except** `lamp_red` at `(3, 1)` (center `(3.5, 1.5)`), on the **right** side of the bed:

1. **Matching:** Every object matches its exact target (`wrongColor = false`). `lamp_red` has Chebyshev distance `d = |3.5 - 0.5| = 3`.
2. **Position score:** 5 objects score `1.0`; `lamp_red` scores `0.0` (`d ≥ 3`). Mean = `5 / 6 = 0.833` → `positionScore = 83`.
3. **Relation score:** `lamp_red` flips from `leftOf` the bed to `rightOf` the bed (and also affects `bed_1`'s horizontal relation to `lamp_red`!). Most other relations across the 6 objects match, so `relationScore` drops moderately rather than collapsing the whole round.
4. **Error emitted:** `lamp_red` has candidate errors `wrong_side` (referencing `"bed"`, expected `"left of the bed"`, actual `"right of the bed"`, severity `2`) and `wrong_position` (`d = 3`, severity `3`). Deduplication keeps **`wrong_side`** because `wrong_side` beats `wrong_position` in priority.
5. **Attribution:**
   - Builder last moved `lamp_red` at `t = 46_000 ms`.
   - Transcript includes:
     - `t = 5_000`: _"Okay let's start with the nice room today."_ (outside window, no mention → ignored)
     - `t = 42_000`: _"Put the lamp beside the bed."_ (in window `+4`, mentions object `+3`, mentions reference `+2`, spatial phrase `"beside"` `+2` → score `11`).
   - Evidence attaches quote `"Put the lamp beside the bed."`, `phrasesFound: ["beside"]`, and:
     - `ruleTip.pattern`: `"beside"`
     - `ruleTip.suggestion`: `"to the left of / to the right of the bed"`
     - `ruleTip.why`: `"\"beside\" doesn't say which side"`
6. **Fairness check:** Run `npm run -w shared sim` to print all 5 mistake patterns (`mirror_lr`, `swap_colors`, `shift_row`, `forget_item`, `rotate_orient`) across all 7 scenes and confirm fairness invariants hold.
