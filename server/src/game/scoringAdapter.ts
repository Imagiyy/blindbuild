import {
  CATALOG,
  type BuildError,
  type Evidence,
  type MoveEvent,
  type Placement,
  type Scene,
  type ScoreResult,
  type Utterance,
} from "@bb/shared";

/**
 * Local integration adapter matching Lane C's exported signatures:
 * - scoreBuild(scene: Scene, build: Placement[]): ScoreResult
 * - attribute(scene: Scene, score: ScoreResult, utterances: Utterance[], moves: MoveEvent[]): Evidence[]
 *
 * TODO(integration): Replace implementation with direct re-exports from `@bb/shared`
 * once Lane C merges into the integration branch.
 */

function chebyshev(a: Placement, b: Placement): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function itemLabel(kind: string, color?: string): string {
  const base = CATALOG[kind]?.label ?? kind.replaceAll("_", " ");
  return color ? `${color} ${base}` : base;
}

function toStars(total: number): 0 | 1 | 2 | 3 {
  if (total >= 85) return 3;
  if (total >= 65) return 2;
  if (total >= 40) return 1;
  return 0;
}

export function scoreBuild(scene: Scene, build: Placement[]): ScoreResult {
  const unmatchedBuilt = new Set(build.map((p) => p.id));
  const perObject: ScoreResult["perObject"] = [];
  const errors: BuildError[] = [];
  let positionSum = 0;
  let relationMatches = 0;
  let relationTotal = 0;

  for (const target of scene.target) {
    const exactKindColor = build.filter(
      (b) => unmatchedBuilt.has(b.id) && b.kind === target.kind && b.color === target.color,
    );
    const sameKind = build.filter((b) => unmatchedBuilt.has(b.id) && b.kind === target.kind);
    const pool = exactKindColor.length > 0 ? exactKindColor : sameKind;

    let best: Placement | undefined;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const candidate of pool) {
      const dist = chebyshev(target, candidate);
      if (dist < bestDist) {
        bestDist = dist;
        best = candidate;
      }
    }

    if (!best) {
      perObject.push({ instanceId: target.id, score: 0 });
      errors.push({
        id: `err_missing_${target.id}`,
        type: "missing",
        instanceId: target.id,
        expected: `${itemLabel(target.kind, target.color)} at (${target.x}, ${target.y})`,
        actual: "not placed",
        severity: 3,
      });
      relationTotal += 1;
      continue;
    }

    unmatchedBuilt.delete(best.id);
    const dist = chebyshev(target, best);
    let score = dist === 0 ? 1 : dist === 1 ? 0.7 : dist === 2 ? 0.4 : 0;

    const wrongColor = target.color !== best.color;
    if (wrongColor) score *= 0.5;

    const def = CATALOG[target.kind];
    const wrongRotation = Boolean(def?.orientable && target.rotation !== best.rotation);
    if (wrongRotation) score *= 0.7;

    positionSum += score;
    perObject.push({ instanceId: target.id, score: Number(score.toFixed(3)), matchedTo: best.id });

    relationTotal += 1;
    const sameSupport = Boolean(target.onTopOf) === Boolean(best.onTopOf);
    if (dist <= 1 && sameSupport && !wrongColor) {
      relationMatches += 1;
    }

    if (wrongColor) {
      errors.push({
        id: `err_color_${target.id}`,
        type: "wrong_color",
        instanceId: target.id,
        expected: itemLabel(target.kind, target.color),
        actual: itemLabel(best.kind, best.color),
        severity: 3,
      });
    } else if (!sameSupport) {
      errors.push({
        id: `err_support_${target.id}`,
        type: "wrong_support",
        instanceId: target.id,
        expected: target.onTopOf ? `on top of ${target.onTopOf}` : "on the floor",
        actual: best.onTopOf ? `on top of ${best.onTopOf}` : "on the floor",
        severity: 2,
      });
    } else if (dist > 0) {
      errors.push({
        id: `err_pos_${target.id}`,
        type: "wrong_position",
        instanceId: target.id,
        expected: `at (${target.x}, ${target.y})`,
        actual: `at (${best.x}, ${best.y})`,
        severity: dist >= 3 ? 3 : dist >= 2 ? 2 : 1,
      });
    } else if (wrongRotation) {
      errors.push({
        id: `err_rot_${target.id}`,
        type: "wrong_rotation",
        instanceId: target.id,
        expected: `facing ${target.rotation} degrees`,
        actual: `facing ${best.rotation} degrees`,
        severity: 1,
      });
    }
  }

  for (const extra of build) {
    if (!unmatchedBuilt.has(extra.id)) continue;
    errors.push({
      id: `err_extra_${extra.id}`,
      type: "extra",
      instanceId: extra.id,
      expected: "not in the room",
      actual: `${itemLabel(extra.kind, extra.color)} placed at (${extra.x}, ${extra.y})`,
      severity: 2,
    });
  }

  const positionScore =
    scene.target.length === 0 ? 100 : Math.round((positionSum / scene.target.length) * 100);
  const relationScore =
    relationTotal === 0 ? 100 : Math.round((relationMatches / relationTotal) * 100);
  const total = Math.max(0, Math.min(100, Math.round(0.6 * positionScore + 0.4 * relationScore)));

  return {
    total,
    positionScore,
    relationScore,
    perObject,
    errors,
    stars: toStars(total),
  };
}

export function attribute(
  scene: Scene,
  score: ScoreResult,
  utterances: Utterance[],
  moves: MoveEvent[],
): Evidence[] {
  const finals = utterances.filter((u) => u.final);

  return score.errors.map((error) => {
    const targetItem = scene.target.find((t) => t.id === error.instanceId);
    const kindDef = targetItem ? CATALOG[targetItem.kind] : undefined;
    const terms = [kindDef?.label, ...(kindDef?.synonyms ?? [])]
      .filter((t): t is string => Boolean(t))
      .map((t) => t.toLowerCase());

    const lastMove = [...moves]
      .reverse()
      .find((m) => m.instanceId === error.instanceId || m.placement?.kind === targetItem?.kind);

    const scored = finals
      .map((u) => {
        const lower = u.text.toLowerCase();
        let points = 0;
        if (terms.some((term) => lower.includes(term))) points += 3;
        if (
          lastMove &&
          u.role === "describer" &&
          u.t >= lastMove.t - 25_000 &&
          u.t <= lastMove.t + 3_000
        ) {
          points += 2;
        }
        return { u, points };
      })
      .filter((entry) => entry.points > 0)
      .sort((a, b) => b.points - a.points || b.u.t - a.u.t)
      .slice(0, 2);

    const evidence: Evidence = {
      errorId: error.id,
      quotes: scored.map(({ u }) => ({
        utteranceId: u.id,
        text: u.text,
        t: u.t,
        role: u.role,
      })),
      phrasesFound: [],
    };

    if (error.type === "missing" && evidence.quotes.length === 0) {
      evidence.ruleTip = {
        pattern: "no utterance found",
        suggestion: `Mention the ${kindDef?.label ?? "missing item"} and a nearby anchor`,
        why: "It was never described during the round.",
      };
    } else if (error.type === "wrong_color") {
      evidence.ruleTip = {
        pattern: "missing color adjective",
        suggestion: `Name the color clearly, e.g. "the ${error.expected}"`,
        why: "Color words pick the right item from the tray.",
      };
    } else if (error.type === "wrong_position") {
      evidence.ruleTip = {
        pattern: "vague distance",
        suggestion: "Give a clear anchor and distance from a wall or fixture",
        why: "Specific anchors make placement easy.",
      };
    }

    return evidence;
  });
}
