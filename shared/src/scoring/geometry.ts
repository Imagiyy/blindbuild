import { CATALOG, getRotatedFootprint } from "../catalog.js";
import type { Fixture, ObjectKind, Placement, Rotation } from "../types.js";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export function getPlacementRect(
  placement: Placement,
  catalog: Record<string, ObjectKind> = CATALOG,
): Rect {
  const def = catalog[placement.kind];
  const fp = def ? getRotatedFootprint(def, placement.rotation) : { w: 1, h: 1 };
  return {
    x: placement.x,
    y: placement.y,
    w: fp.w,
    h: fp.h,
    cx: placement.x + fp.w / 2,
    cy: placement.y + fp.h / 2,
  };
}

export function getFixtureRect(fixture: Fixture): Rect {
  return {
    x: fixture.x,
    y: fixture.y,
    w: fixture.w,
    h: fixture.h,
    cx: fixture.x + fixture.w / 2,
    cy: fixture.y + fixture.h / 2,
  };
}

/**
 * Chebyshev distance between footprint centers.
 * Equals top-left Chebyshev distance for 1x1 items and same-rotation items,
 * and stays fair when a multi-cell item is rotated 90/270 deg.
 */
export function chebyshevCenterDistance(a: Rect, b: Rect): number {
  return Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));
}

export function euclideanCenterDistance(a: Rect, b: Rect): number {
  return Math.hypot(a.cx - b.cx, a.cy - b.cy);
}

function axisGap(aStart: number, aSize: number, bStart: number, bSize: number): number {
  return Math.max(aStart - (bStart + bSize), bStart - (aStart + aSize));
}

/** Non-negative Chebyshev gap between rectangle edges (0 when touching or overlapping). */
export function edgeDistance(a: Rect, b: Rect): number {
  const dx = axisGap(a.x, a.w, b.x, b.w);
  const dy = axisGap(a.y, a.h, b.y, b.h);
  return Math.max(0, dx, dy);
}

/** True when two non-overlapping rectangles share a positive-length orthogonal edge. */
export function rectsTouch(a: Rect, b: Rect): boolean {
  const dx = axisGap(a.x, a.w, b.x, b.w);
  const dy = axisGap(a.y, a.h, b.y, b.h);
  return (dx === 0 && dy < 0) || (dy === 0 && dx < 0);
}

export function describeCorner(
  rect: Rect,
  grid: { cols: number; rows: number },
): string | undefined {
  const nearBack = rect.y <= 1;
  const nearFront = rect.y + rect.h >= grid.rows - 1;
  const nearLeft = rect.x <= 1;
  const nearRight = rect.x + rect.w >= grid.cols - 1;

  if (nearBack && nearLeft) return "in the top-left corner";
  if (nearBack && nearRight) return "in the top-right corner";
  if (nearFront && nearLeft) return "in the bottom-left corner";
  if (nearFront && nearRight) return "in the bottom-right corner";
  if (nearBack) return "against the back wall";
  if (nearFront) return "near the front wall";
  if (nearLeft) return "along the left wall";
  if (nearRight) return "along the right wall";
  return undefined;
}

export function describeRotation(rotation: Rotation): string {
  switch (rotation) {
    case 0:
      return "facing the front";
    case 90:
      return "facing right";
    case 180:
      return "facing the back wall";
    case 270:
      return "facing left";
  }
}

export function formatPlacementLabel(
  placement: Placement,
  catalog: Record<string, ObjectKind> = CATALOG,
): string {
  const label = catalog[placement.kind]?.label ?? placement.kind.replace(/_/g, " ");
  return placement.color ? `${placement.color} ${label}` : label;
}
