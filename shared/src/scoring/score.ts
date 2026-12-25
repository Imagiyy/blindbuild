import { CATALOG, FIXTURE_LABELS } from "../catalog.js";
import type { BuildError, ErrorType, ObjectKind, Placement, Scene, ScoreResult } from "../types.js";
import { SCORING_CONFIG } from "./config.js";
import {
  describeCorner,
  describeRotation,
  formatPlacementLabel,
  getFixtureRect,
  getPlacementRect,
  rectsTouch,
} from "./geometry.js";
import { matchInstances } from "./matcher.js";
import {
  type Relation,
  type RelationValue,
  classifyDepth,
  classifyHorizontal,
  computeRelations,
  describeRelation,
  isBetweenOnAxis,
} from "./relations.js";

function distanceToScore(distance: number): number {
  const rounded = Math.round(distance * 1000) / 1000;
  if (rounded === 0) return SCORING_CONFIG.position.d0;
  if (rounded <= 1) return SCORING_CONFIG.position.d1;
  if (rounded <= 2) return SCORING_CONFIG.position.d2;
  return SCORING_CONFIG.position.d3Plus;
}

function errorPriorityIndex(type: ErrorType): number {
  const idx = SCORING_CONFIG.errorPriority.indexOf(type);
  return idx === -1 ? SCORING_CONFIG.errorPriority.length : idx;
}

function starsForScore(total: number): 0 | 1 | 2 | 3 {
  if (total >= SCORING_CONFIG.stars.three) return 3;
  if (total >= SCORING_CONFIG.stars.two) return 2;
  if (total >= SCORING_CONFIG.stars.one) return 1;
  return 0;
}

function pushCandidate(
  bucket: Map<string, BuildError[]>,
  instanceId: string,
  error: BuildError,
): void {
  const list = bucket.get(instanceId);
  if (list) {
    list.push(error);
  } else {
    bucket.set(instanceId, [error]);
  }
}

function resolveBuildAnchorRect(
  referenceId: string,
  isFixture: boolean,
  targetToBuild: Map<string, Placement>,
  scene: Scene,
  catalog: Record<string, ObjectKind>,
) {
  if (isFixture) {
    const fixture = scene.fixtures.find((f) => f.id === referenceId);
    return fixture ? getFixtureRect(fixture) : undefined;
  }
  const built = targetToBuild.get(referenceId);
  return built ? getPlacementRect(built, catalog) : undefined;
}

function evaluateRelationInBuild(
  rel: Relation,
  builtSubject: Placement,
  targetToBuild: Map<string, Placement>,
  scene: Scene,
  catalog: Record<string, ObjectKind>,
): { matched: boolean; actualValue?: RelationValue; anchorPresent: boolean } {
  const subjectRect = getPlacementRect(builtSubject, catalog);
  const anchorRect = resolveBuildAnchorRect(
    rel.referenceId,
    rel.referenceIsFixture,
    targetToBuild,
    scene,
    catalog,
  );
  if (!anchorRect) {
    return { matched: false, anchorPresent: false };
  }

  switch (rel.type) {
    case "horizontal": {
      const actualValue = classifyHorizontal(subjectRect, anchorRect);
      return { matched: actualValue === rel.value, actualValue, anchorPresent: true };
    }
    case "depth": {
      const actualValue = classifyDepth(subjectRect, anchorRect);
      return { matched: actualValue === rel.value, actualValue, anchorPresent: true };
    }
    case "adjacent": {
      const actualValue: RelationValue = rectsTouch(subjectRect, anchorRect) ? "yes" : "no";
      return { matched: actualValue === rel.value, actualValue, anchorPresent: true };
    }
    case "support": {
      const expectedSupportBuild = rel.referenceIsFixture
        ? undefined
        : targetToBuild.get(rel.referenceId);
      const isSupported =
        Boolean(expectedSupportBuild) && builtSubject.onTopOf === expectedSupportBuild?.id;
      return {
        matched: isSupported === (rel.value === "yes"),
        actualValue: isSupported ? "yes" : "no",
        anchorPresent: true,
      };
    }
    case "between": {
      if (!rel.secondReferenceId || !rel.axis) {
        return { matched: false, anchorPresent: false };
      }
      const secondIsFixture = scene.fixtures.some((f) => f.id === rel.secondReferenceId);
      const secondRect = resolveBuildAnchorRect(
        rel.secondReferenceId,
        secondIsFixture,
        targetToBuild,
        scene,
        catalog,
      );
      if (!secondRect) {
        return { matched: false, anchorPresent: false };
      }
      const between = isBetweenOnAxis(subjectRect, anchorRect, secondRect, rel.axis);
      return {
        matched: between === (rel.value === "yes"),
        actualValue: between ? "yes" : "no",
        anchorPresent: true,
      };
    }
  }
}

/**
 * Deterministic scoring engine matching BUILD_BRIEF §9.
 * Pure function with no I/O. Safe to run on both server and replay client.
 */
export function scoreBuild(
  scene: Scene,
  build: Placement[],
  catalog: Record<string, ObjectKind> = CATALOG,
): ScoreResult {
  if (scene.target.length === 0) {
    const emptyTotal = build.length === 0 ? 100 : 0;
    return {
      total: emptyTotal,
      positionScore: emptyTotal,
      relationScore: emptyTotal,
      perObject: [],
      errors: [],
      stars: starsForScore(emptyTotal),
    };
  }

  const match = matchInstances(scene.target, build, catalog);
  const targetToBuild = new Map<string, Placement>();
  const buildById = new Map<string, Placement>(build.map((p) => [p.id, p]));
  const perObject: ScoreResult["perObject"] = [];
  const candidateErrors = new Map<string, BuildError[]>();
  // Relation errors whose anchor is a fixture (window, door). When the same subject has the same
  // kind of error against a fixture and against furniture, coach with the furniture: that is what
  // students describe with ("beside the bed" -> "to the right of the bed", not "...of the window").
  const fixtureAnchored = new Set<BuildError>();
  const finalErrors: BuildError[] = [];

  let positionSum = 0;

  const exactlyPlaced = new Set<string>();

  for (const pair of match.matched) {
    targetToBuild.set(pair.target.id, pair.build);
    if (
      pair.distance === 0 &&
      (pair.target.onTopOf === undefined) === (pair.build.onTopOf === undefined)
    ) {
      exactlyPlaced.add(pair.target.id);
    }

    const def = catalog[pair.target.kind];
    let itemScore = distanceToScore(pair.distance);
    const wrongRot = Boolean(def?.orientable) && pair.target.rotation !== pair.build.rotation;

    if (wrongRot) {
      itemScore *= SCORING_CONFIG.penalties.wrongRotation;
    }
    if (pair.wrongColor) {
      itemScore *= SCORING_CONFIG.penalties.wrongColor;
    }

    itemScore = Math.max(0, Math.min(1, Math.round(itemScore * 1000) / 1000));
    positionSum += itemScore;

    perObject.push({
      instanceId: pair.target.id,
      score: itemScore,
      matchedTo: pair.build.id,
    });

    const targetLabel = catalog[pair.target.kind]?.label ?? pair.target.kind.replace(/_/g, " ");
    const targetRect = getPlacementRect(pair.target, catalog);
    const buildRect = getPlacementRect(pair.build, catalog);

    if (pair.wrongColor) {
      pushCandidate(candidateErrors, pair.target.id, {
        id: `err_${pair.target.id}_wrong_color`,
        type: "wrong_color",
        instanceId: pair.target.id,
        expected: formatPlacementLabel(pair.target, catalog),
        actual: formatPlacementLabel(pair.build, catalog),
        severity: 3,
      });
    }

    // Unexpected stacking when target belongs on the floor
    if (!pair.target.onTopOf && pair.build.onTopOf) {
      const supportBuild = buildById.get(pair.build.onTopOf);
      const supportLabel = supportBuild
        ? (catalog[supportBuild.kind]?.label ?? supportBuild.kind.replace(/_/g, " "))
        : "another object";
      pushCandidate(candidateErrors, pair.target.id, {
        id: `err_${pair.target.id}_wrong_support`,
        type: "wrong_support",
        instanceId: pair.target.id,
        reference: supportLabel,
        expected: "on the floor",
        actual: `on top of the ${supportLabel}`,
        severity: 2,
      });
    }

    if (wrongRot) {
      pushCandidate(candidateErrors, pair.target.id, {
        id: `err_${pair.target.id}_wrong_rotation`,
        type: "wrong_rotation",
        instanceId: pair.target.id,
        expected: describeRotation(pair.target.rotation),
        actual: describeRotation(pair.build.rotation),
        severity: 1,
      });
    }

    if (pair.distance > 0) {
      const dRounded = Math.round(pair.distance * 10) / 10;
      const expectedSpot =
        describeCorner(targetRect, scene.grid) ?? `at (${pair.target.x}, ${pair.target.y})`;
      const actualSpot =
        describeCorner(buildRect, scene.grid) ??
        `${dRounded} ${dRounded === 1 ? "square" : "squares"} away`;
      const severity: 1 | 2 | 3 = pair.distance >= 3 ? 3 : pair.distance >= 2 ? 2 : 1;

      pushCandidate(candidateErrors, pair.target.id, {
        id: `err_${pair.target.id}_wrong_position`,
        type: "wrong_position",
        instanceId: pair.target.id,
        expected: `${targetLabel} ${expectedSpot}`,
        actual: actualSpot,
        severity,
      });
    }
  }

  for (const missingItem of match.missing) {
    perObject.push({ instanceId: missingItem.id, score: 0 });
    const targetRect = getPlacementRect(missingItem, catalog);
    const spot = describeCorner(targetRect, scene.grid);
    const label = formatPlacementLabel(missingItem, catalog);
    finalErrors.push({
      id: `err_${missingItem.id}_missing`,
      type: "missing",
      instanceId: missingItem.id,
      expected: spot ? `${label} ${spot}` : label,
      actual: "not placed",
      severity: 3,
    });
  }

  for (const extraItem of match.extra) {
    finalErrors.push({
      id: `err_${extraItem.id}_extra`,
      type: "extra",
      instanceId: extraItem.id,
      expected: "not in the picture",
      actual: `${formatPlacementLabel(extraItem, catalog)} was placed`,
      severity: 1,
    });
  }

  perObject.sort((a, b) => a.instanceId.localeCompare(b.instanceId));

  // Evaluate target relations against matched build instances
  const targetRelations = computeRelations(scene.target, scene.fixtures, catalog);
  let matchedRelations = 0;

  for (const rel of targetRelations) {
    const builtSubject = targetToBuild.get(rel.subjectId);
    if (!builtSubject) {
      // Missing subject: error is already reported as `missing`
      continue;
    }

    const evaluation = evaluateRelationInBuild(rel, builtSubject, targetToBuild, scene, catalog);
    if (evaluation.matched) {
      matchedRelations += 1;
      continue;
    }
    if (!evaluation.anchorPresent) {
      // Missing anchor: blame the missing anchor, not the correctly placed subject
      continue;
    }
    if (exactlyPlaced.has(rel.subjectId)) {
      // The subject is exactly where it belongs, so the ANCHOR moved. The relation still counts
      // against relationScore, but the error is reported on the anchor (it has its own position
      // error), not on the correctly placed subject. Example: lamp mirrored -> no error on the bed.
      continue;
    }

    const before = candidateErrors.get(rel.subjectId)?.length ?? 0;
    const expectedText = describeRelation(rel);
    const actualText = evaluation.actualValue
      ? describeRelation({ ...rel, value: evaluation.actualValue })
      : "different position";

    if (rel.type === "support") {
      pushCandidate(candidateErrors, rel.subjectId, {
        id: `err_${rel.subjectId}_wrong_support`,
        type: "wrong_support",
        instanceId: rel.subjectId,
        reference: rel.referenceLabel,
        expected: expectedText,
        actual: actualText,
        severity: 2,
      });
    } else if (rel.type === "horizontal" && rel.value !== "alignedH") {
      pushCandidate(candidateErrors, rel.subjectId, {
        id: `err_${rel.subjectId}_wrong_side`,
        type: "wrong_side",
        instanceId: rel.subjectId,
        reference: rel.referenceLabel,
        expected: expectedText,
        actual: actualText,
        severity: 2,
      });
    } else if (rel.type === "depth" && rel.value !== "alignedV") {
      pushCandidate(candidateErrors, rel.subjectId, {
        id: `err_${rel.subjectId}_wrong_depth`,
        type: "wrong_depth",
        instanceId: rel.subjectId,
        reference: rel.referenceLabel,
        expected: expectedText,
        actual: actualText,
        severity: 2,
      });
    } else if (rel.type === "between") {
      pushCandidate(candidateErrors, rel.subjectId, {
        id: `err_${rel.subjectId}_wrong_position`,
        type: "wrong_position",
        instanceId: rel.subjectId,
        reference: rel.referenceLabel,
        expected: expectedText,
        actual: actualText,
        severity: 2,
      });
    }
    if (rel.referenceIsFixture) {
      for (const err of (candidateErrors.get(rel.subjectId) ?? []).slice(before)) {
        fixtureAnchored.add(err);
      }
    }
  }

  // Deduplicate errors per matched target instance using priority table
  for (const [, errs] of candidateErrors.entries()) {
    errs.sort((a, b) => {
      const p = errorPriorityIndex(a.type) - errorPriorityIndex(b.type);
      if (p !== 0) return p;
      return Number(fixtureAnchored.has(a)) - Number(fixtureAnchored.has(b));
    });
    const winner = errs[0];
    if (winner) {
      finalErrors.push(winner);
    }
  }

  finalErrors.sort((a, b) => {
    if (b.severity !== a.severity) return b.severity - a.severity;
    const pDiff = errorPriorityIndex(a.type) - errorPriorityIndex(b.type);
    if (pDiff !== 0) return pDiff;
    return a.instanceId.localeCompare(b.instanceId);
  });

  const positionScore = Math.max(
    0,
    Math.min(100, Math.round((positionSum / scene.target.length) * 100)),
  );
  const relationScore =
    targetRelations.length === 0
      ? positionScore
      : Math.max(0, Math.min(100, Math.round((matchedRelations / targetRelations.length) * 100)));

  const total = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        SCORING_CONFIG.blend.position * positionScore +
          SCORING_CONFIG.blend.relation * relationScore,
      ),
    ),
  );

  // Keep reference to FIXTURE_LABELS used via relations; export sanity helper via relations module
  void FIXTURE_LABELS;

  return {
    total,
    positionScore,
    relationScore,
    perObject,
    errors: finalErrors,
    stars: starsForScore(total),
  };
}
