import { CATALOG } from "../catalog.js";
import type { ObjectKind, Placement } from "../types.js";
import { SCORING_CONFIG } from "./config.js";
import { chebyshevCenterDistance, euclideanCenterDistance, getPlacementRect } from "./geometry.js";

export interface MatchPair {
  target: Placement;
  build: Placement;
  wrongColor: boolean;
  distance: number;
}

export interface MatchResult {
  matched: MatchPair[];
  missing: Placement[];
  extra: Placement[];
}

function exactGroupKey(placement: Placement, catalog: Record<string, ObjectKind>): string {
  const def = catalog[placement.kind];
  if (def?.colors && def.colors.length > 0) {
    return `${placement.kind}::${placement.color ?? ""}`;
  }
  return `${placement.kind}::`;
}

function computeDistanceMatrix(
  targets: Placement[],
  builds: Placement[],
  catalog: Record<string, ObjectKind>,
): number[][] {
  const tRects = targets.map((t) => getPlacementRect(t, catalog));
  const bRects = builds.map((b) => getPlacementRect(b, catalog));
  return tRects.map((tr) => bRects.map((br) => chebyshevCenterDistance(tr, br)));
}

function solveMinAssignment(
  targets: Placement[],
  builds: Placement[],
  catalog: Record<string, ObjectKind>,
): { ti: number; bi: number; distance: number }[] {
  if (targets.length === 0 || builds.length === 0) return [];

  const matrix = computeDistanceMatrix(targets, builds, catalog);
  const k = Math.min(targets.length, builds.length);
  const maxPool = Math.max(targets.length, builds.length);

  if (
    k <= SCORING_CONFIG.matching.bruteForceLimit &&
    maxPool <= SCORING_CONFIG.matching.bruteForceMaxPool
  ) {
    const transpose = builds.length < targets.length;
    const rows = transpose ? builds.length : targets.length;
    const cols = transpose ? targets.length : builds.length;
    const usedCols = new Array<boolean>(cols).fill(false);
    const currentCols: number[] = [];
    let bestCost = Number.POSITIVE_INFINITY;
    let bestCols: number[] = [];

    const search = (row: number, accCost: number): void => {
      if (accCost >= bestCost) return;
      if (row === rows) {
        bestCost = accCost;
        bestCols = currentCols.slice();
        return;
      }
      for (let col = 0; col < cols; col++) {
        if (usedCols[col]) continue;
        const cost = transpose ? (matrix[col]?.[row] ?? 0) : (matrix[row]?.[col] ?? 0);
        usedCols[col] = true;
        currentCols.push(col);
        search(row + 1, accCost + cost);
        currentCols.pop();
        usedCols[col] = false;
      }
    };

    search(0, 0);

    return bestCols.map((col, row) => {
      const ti = transpose ? col : row;
      const bi = transpose ? row : col;
      return { ti, bi, distance: matrix[ti]?.[bi] ?? 0 };
    });
  }

  // Greedy fallback for large groups (break Chebyshev ties by Euclidean distance)
  const tRects = targets.map((t) => getPlacementRect(t, catalog));
  const bRects = builds.map((b) => getPlacementRect(b, catalog));
  const candidates: { ti: number; bi: number; distance: number; euclid: number }[] = [];
  for (let ti = 0; ti < targets.length; ti++) {
    for (let bi = 0; bi < builds.length; bi++) {
      const tr = tRects[ti];
      const br = bRects[bi];
      candidates.push({
        ti,
        bi,
        distance: matrix[ti]?.[bi] ?? 0,
        euclid: tr && br ? euclideanCenterDistance(tr, br) : 0,
      });
    }
  }
  candidates.sort(
    (a, b) => a.distance - b.distance || a.euclid - b.euclid || a.ti - b.ti || a.bi - b.bi,
  );

  const usedT = new Set<number>();
  const usedB = new Set<number>();
  const picked: { ti: number; bi: number; distance: number }[] = [];

  for (const c of candidates) {
    if (usedT.has(c.ti) || usedB.has(c.bi)) continue;
    usedT.add(c.ti);
    usedB.add(c.bi);
    picked.push(c);
    if (picked.length === k) break;
  }

  return picked;
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = keyFn(item);
    const list = map.get(k);
    if (list) {
      list.push(item);
    } else {
      map.set(k, [item]);
    }
  }
  return map;
}

/**
 * Matches built placements to target placements:
 * 1. Exact group by kind (+ color when the kind has colors), minimum total Chebyshev distance.
 * 2. Fallback match on remaining unmatched items by kind only (`wrongColor: true`).
 * 3. Local swap refinement so two swapped differently-colored items at each other's spots
 *    (within <=1 cell each) report two `wrong_color` errors instead of cross-room position errors,
 *    without misclassifying a whole-room mirror.
 */
export function matchInstances(
  target: Placement[],
  build: Placement[],
  catalog: Record<string, ObjectKind> = CATALOG,
): MatchResult {
  const sortedTarget = [...target].sort((a, b) => a.id.localeCompare(b.id));
  const sortedBuild = [...build].sort((a, b) => a.id.localeCompare(b.id));

  const matched: MatchPair[] = [];
  const matchedTargetIds = new Set<string>();
  const matchedBuildIds = new Set<string>();

  const targetByExact = groupBy(sortedTarget, (p) => exactGroupKey(p, catalog));
  const buildByExact = groupBy(sortedBuild, (p) => exactGroupKey(p, catalog));

  for (const [key, tGroup] of targetByExact.entries()) {
    const bGroup = buildByExact.get(key);
    if (!bGroup) continue;
    for (const pair of solveMinAssignment(tGroup, bGroup, catalog)) {
      const t = tGroup[pair.ti];
      const b = bGroup[pair.bi];
      if (!t || !b) continue;
      matched.push({ target: t, build: b, wrongColor: false, distance: pair.distance });
      matchedTargetIds.add(t.id);
      matchedBuildIds.add(b.id);
    }
  }

  // Fallback by kind only for remaining unmatched items (wrong color)
  const unmatchedTargets = sortedTarget.filter((p) => !matchedTargetIds.has(p.id));
  const unmatchedBuilds = sortedBuild.filter((p) => !matchedBuildIds.has(p.id));
  const targetByKind = groupBy(unmatchedTargets, (p) => p.kind);
  const buildByKind = groupBy(unmatchedBuilds, (p) => p.kind);

  for (const [kind, tGroup] of targetByKind.entries()) {
    const bGroup = buildByKind.get(kind);
    if (!bGroup) continue;
    for (const pair of solveMinAssignment(tGroup, bGroup, catalog)) {
      const t = tGroup[pair.ti];
      const b = bGroup[pair.bi];
      if (!t || !b) continue;
      matched.push({
        target: t,
        build: b,
        wrongColor: t.color !== b.color,
        distance: pair.distance,
      });
      matchedTargetIds.add(t.id);
      matchedBuildIds.add(b.id);
    }
  }

  // Swap refinement for swapped same-kind items (e.g. red and blue lamps swapped)
  const swapMax = SCORING_CONFIG.matching.swapMaxDistance;
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < matched.length; i++) {
      const p1 = matched[i];
      if (!p1) continue;
      for (let j = i + 1; j < matched.length; j++) {
        const p2 = matched[j];
        if (!p2 || p1.target.kind !== p2.target.kind) continue;

        const d12 = chebyshevCenterDistance(
          getPlacementRect(p1.target, catalog),
          getPlacementRect(p2.build, catalog),
        );
        const d21 = chebyshevCenterDistance(
          getPlacementRect(p2.target, catalog),
          getPlacementRect(p1.build, catalog),
        );

        if (d12 <= swapMax && d21 <= swapMax && d12 + d21 < p1.distance + p2.distance) {
          const b1 = p1.build;
          const b2 = p2.build;
          p1.build = b2;
          p1.distance = d12;
          p1.wrongColor = p1.target.color !== b2.color;
          p2.build = b1;
          p2.distance = d21;
          p2.wrongColor = p2.target.color !== b1.color;
          improved = true;
        }
      }
    }
  }

  matched.sort((a, b) => a.target.id.localeCompare(b.target.id));

  return {
    matched,
    missing: sortedTarget.filter((p) => !matchedTargetIds.has(p.id)),
    extra: sortedBuild.filter((p) => !matchedBuildIds.has(p.id)),
  };
}
