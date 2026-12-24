import { CATALOG, FIXTURE_LABELS } from "../catalog.js";
import type { Fixture, ObjectKind, Placement } from "../types.js";
import { SCORING_CONFIG } from "./config.js";
import {
  type Rect,
  edgeDistance,
  euclideanCenterDistance,
  getFixtureRect,
  getPlacementRect,
  rectsTouch,
} from "./geometry.js";

export type RelationType = "horizontal" | "depth" | "adjacent" | "support" | "between";

export type RelationValue =
  "leftOf" | "rightOf" | "alignedH" | "behind" | "inFrontOf" | "alignedV" | "yes" | "no";

export interface Relation {
  subjectId: string;
  type: RelationType;
  referenceId: string;
  referenceLabel: string;
  referenceIsFixture: boolean;
  secondReferenceId?: string;
  secondReferenceLabel?: string;
  axis?: "horizontal" | "depth";
  value: RelationValue;
}

export interface AnchorInfo {
  id: string;
  label: string;
  isFixture: boolean;
  isStacked: boolean;
  rect: Rect;
}

export function buildAnchors(
  placements: Placement[],
  fixtures: Fixture[],
  catalog: Record<string, ObjectKind> = CATALOG,
): AnchorInfo[] {
  const result: AnchorInfo[] = [];

  for (const p of placements) {
    result.push({
      id: p.id,
      label: catalog[p.kind]?.label ?? p.kind.replace(/_/g, " "),
      isFixture: false,
      isStacked: Boolean(p.onTopOf),
      rect: getPlacementRect(p, catalog),
    });
  }

  for (const f of fixtures) {
    result.push({
      id: f.id,
      label: FIXTURE_LABELS[f.kind],
      isFixture: true,
      isStacked: false,
      rect: getFixtureRect(f),
    });
  }

  return result;
}

export function selectNearestAnchors(
  subject: Placement,
  subjectRect: Rect,
  allAnchors: AnchorInfo[],
): AnchorInfo[] {
  const { nearestAnchors, maxAnchorDistance } = SCORING_CONFIG.relations;
  const ranked = allAnchors
    .filter((a) => a.id !== subject.id)
    .map((anchor) => {
      const isSupport = subject.onTopOf === anchor.id;
      const eDist = edgeDistance(subjectRect, anchor.rect);
      const cDist = euclideanCenterDistance(subjectRect, anchor.rect);
      const area = anchor.rect.w * anchor.rect.h;
      return { anchor, isSupport, eDist, cDist, area };
    })
    .filter((entry) => entry.isSupport || entry.eDist <= maxAnchorDistance);

  ranked.sort((a, b) => {
    if (a.isSupport !== b.isSupport) return a.isSupport ? -1 : 1;
    if (a.eDist !== b.eDist) return a.eDist - b.eDist;
    if (a.anchor.isStacked !== b.anchor.isStacked) return a.anchor.isStacked ? 1 : -1;
    if (a.area !== b.area) return b.area - a.area;
    if (a.cDist !== b.cDist) return a.cDist - b.cDist;
    return a.anchor.id.localeCompare(b.anchor.id);
  });

  return ranked.slice(0, nearestAnchors).map((entry) => entry.anchor);
}

export function classifyHorizontal(
  subjectRect: Rect,
  anchorRect: Rect,
): "leftOf" | "rightOf" | "alignedH" {
  const diff = subjectRect.cx - anchorRect.cx;
  if (Math.abs(diff) < SCORING_CONFIG.relations.alignThreshold) return "alignedH";
  return diff < 0 ? "leftOf" : "rightOf";
}

export function classifyDepth(
  subjectRect: Rect,
  anchorRect: Rect,
): "behind" | "inFrontOf" | "alignedV" {
  const diff = subjectRect.cy - anchorRect.cy;
  if (Math.abs(diff) < SCORING_CONFIG.relations.alignThreshold) return "alignedV";
  return diff < 0 ? "behind" : "inFrontOf";
}

export function isBetweenOnAxis(
  subjectRect: Rect,
  anchorA: Rect,
  anchorB: Rect,
  axis: "horizontal" | "depth",
): boolean {
  const { betweenAxisTolerance, betweenMinSpan } = SCORING_CONFIG.relations;
  if (axis === "horizontal") {
    const minX = Math.min(anchorA.cx, anchorB.cx);
    const maxX = Math.max(anchorA.cx, anchorB.cx);
    if (maxX - minX < betweenMinSpan) return false;
    const midY = (anchorA.cy + anchorB.cy) / 2;
    return (
      subjectRect.cx > minX + 0.01 &&
      subjectRect.cx < maxX - 0.01 &&
      Math.abs(subjectRect.cy - midY) <= betweenAxisTolerance
    );
  }
  const minY = Math.min(anchorA.cy, anchorB.cy);
  const maxY = Math.max(anchorA.cy, anchorB.cy);
  if (maxY - minY < betweenMinSpan) return false;
  const midX = (anchorA.cx + anchorB.cx) / 2;
  return (
    subjectRect.cy > minY + 0.01 &&
    subjectRect.cy < maxY - 0.01 &&
    Math.abs(subjectRect.cx - midX) <= betweenAxisTolerance
  );
}

/**
 * Computes spatial relations for every placement to its two nearest anchors
 * (other objects or fixtures within edge distance <= 3, always including `onTopOf`).
 */
export function computeRelations(
  placements: Placement[],
  fixtures: Fixture[],
  catalog: Record<string, ObjectKind> = CATALOG,
): Relation[] {
  const anchors = buildAnchors(placements, fixtures, catalog);
  const sortedPlacements = [...placements].sort((a, b) => a.id.localeCompare(b.id));
  const relations: Relation[] = [];

  for (const subject of sortedPlacements) {
    const subjectRect = getPlacementRect(subject, catalog);
    const nearest = selectNearestAnchors(subject, subjectRect, anchors);

    for (const anchor of nearest) {
      const base = {
        subjectId: subject.id,
        referenceId: anchor.id,
        referenceLabel: anchor.label,
        referenceIsFixture: anchor.isFixture,
      };

      relations.push({
        ...base,
        type: "horizontal",
        value: classifyHorizontal(subjectRect, anchor.rect),
      });

      relations.push({
        ...base,
        type: "depth",
        value: classifyDepth(subjectRect, anchor.rect),
      });

      if (subject.onTopOf === anchor.id) {
        relations.push({
          ...base,
          type: "support",
          value: "yes",
        });
      } else if (rectsTouch(subjectRect, anchor.rect)) {
        relations.push({
          ...base,
          type: "adjacent",
          value: "yes",
        });
      }
    }

    if (nearest.length === 2) {
      const first = nearest[0];
      const second = nearest[1];
      if (first && second && subject.onTopOf !== first.id && subject.onTopOf !== second.id) {
        const [a, b] = first.id.localeCompare(second.id) <= 0 ? [first, second] : [second, first];
        for (const axis of ["horizontal", "depth"] as const) {
          if (isBetweenOnAxis(subjectRect, a.rect, b.rect, axis)) {
            relations.push({
              subjectId: subject.id,
              type: "between",
              referenceId: a.id,
              referenceLabel: a.label,
              referenceIsFixture: a.isFixture,
              secondReferenceId: b.id,
              secondReferenceLabel: b.label,
              axis,
              value: "yes",
            });
          }
        }
      }
    }
  }

  return relations;
}

/** Formats a relation as a short readable phrase (e.g. "left of the bed", "on top of the desk"). */
export function describeRelation(relation: Relation): string {
  const ref = `the ${relation.referenceLabel}`;
  switch (relation.type) {
    case "horizontal":
      if (relation.value === "leftOf") return `left of ${ref}`;
      if (relation.value === "rightOf") return `right of ${ref}`;
      return `lined up with ${ref}`;
    case "depth":
      if (relation.value === "behind") return `behind ${ref}`;
      if (relation.value === "inFrontOf") return `in front of ${ref}`;
      return `in the same row as ${ref}`;
    case "adjacent":
      return relation.value === "yes" ? `next to ${ref}` : `away from ${ref}`;
    case "support":
      return relation.value === "yes" ? `on top of ${ref}` : `on the floor instead of on ${ref}`;
    case "between": {
      const ref2 = `the ${relation.secondReferenceLabel ?? "object"}`;
      return relation.value === "yes"
        ? `between ${ref} and ${ref2}`
        : `not between ${ref} and ${ref2}`;
    }
  }
}
