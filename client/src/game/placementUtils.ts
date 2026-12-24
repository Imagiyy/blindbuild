import {
  CATALOG,
  getRotatedFootprint,
  type Color,
  type Fixture,
  type Placement,
  type RoomSceneView,
  type Rotation,
  type ScoreResult,
} from "@bb/shared";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function getPlacementFootprint(kind: string, rotation: Rotation): { w: number; h: number } {
  const def = CATALOG[kind];
  if (!def) return { w: 1, h: 1 };
  return getRotatedFootprint(def, rotation);
}

export function getPlacementRect(p: {
  x: number;
  y: number;
  kind: string;
  rotation: Rotation;
}): Rect {
  const fp = getPlacementFootprint(p.kind, p.rotation);
  return { x: p.x, y: p.y, w: fp.w, h: fp.h };
}

export function getItemLabel(kind: string, color?: Color): string {
  const def = CATALOG[kind];
  const base = def?.label ?? kind;
  return color ? `${color} ${base}` : base;
}

export function trayKey(kind: string, color?: Color): string {
  return `${kind}::${color ?? ""}`;
}

export function getTrayRemaining(
  tray: RoomSceneView["tray"],
  placements: Placement[],
): Map<string, number> {
  const used = new Map<string, number>();
  for (const p of placements) {
    const key = trayKey(p.kind, p.color);
    used.set(key, (used.get(key) ?? 0) + 1);
  }
  const remaining = new Map<string, number>();
  for (const item of tray) {
    const key = trayKey(item.kind, item.color);
    const left = Math.max(0, item.count - (used.get(key) ?? 0));
    remaining.set(key, left);
  }
  return remaining;
}

export function nextInstanceId(
  kind: string,
  color: Color | undefined,
  existing: Placement[],
): string {
  const prefix = color ? `${kind}_${color}` : kind;
  const taken = new Set(existing.map((p) => p.id));
  let idx = 1;
  while (taken.has(`${prefix}_${idx}`)) {
    idx += 1;
  }
  return `${prefix}_${idx}`;
}

export interface PlacementValidation {
  valid: boolean;
  reason?: "out_of_bounds" | "overlap_fixture" | "overlap_item";
  onTopOf?: string;
  supportLabel?: string;
}

/**
 * Mirrors server-side build validation rules so ghost preview feedback is instantaneous:
 * - Must stay inside grid bounds.
 * - May sit on top of `rug` fixtures; cannot overlap solid fixtures.
 * - May stack on top of an existing floor item when `canStackOn` includes it and footprint fits inside.
 * - Cannot overlap other floor items (or sibling items stacked on the same support).
 */
export function validateClientPlacement(
  candidate: Placement,
  grid: { cols: number; rows: number },
  fixtures: Fixture[],
  existing: Placement[],
): PlacementValidation {
  const def = CATALOG[candidate.kind];
  if (!def) {
    return { valid: false, reason: "overlap_item" };
  }
  const rect = getPlacementRect(candidate);

  if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > grid.cols || rect.y + rect.h > grid.rows) {
    return { valid: false, reason: "out_of_bounds" };
  }

  for (const fixture of fixtures) {
    if (fixture.kind === "rug") continue;
    if (rectsOverlap(rect, fixture)) {
      return { valid: false, reason: "overlap_fixture" };
    }
  }

  const others = existing.filter((p) => p.id !== candidate.id);

  // Check if candidate fits inside a stackable supporting item first.
  if (def.canStackOn?.length) {
    const support = others.find((other) => {
      if (other.onTopOf) return false;
      if (!def.canStackOn?.includes(other.kind)) return false;
      const supportRect = getPlacementRect(other);
      return (
        rect.x >= supportRect.x &&
        rect.y >= supportRect.y &&
        rect.x + rect.w <= supportRect.x + supportRect.w &&
        rect.y + rect.h <= supportRect.y + supportRect.h
      );
    });

    if (support) {
      const siblingOverlap = others.some(
        (other) => other.onTopOf === support.id && rectsOverlap(rect, getPlacementRect(other)),
      );
      if (siblingOverlap) {
        return { valid: false, reason: "overlap_item" };
      }
      return {
        valid: true,
        onTopOf: support.id,
        supportLabel: getItemLabel(support.kind, support.color),
      };
    }
  }

  // Floor placement: cannot overlap any other floor item.
  const floorOverlap = others.some(
    (other) => !other.onTopOf && rectsOverlap(rect, getPlacementRect(other)),
  );
  if (floorOverlap) {
    return { valid: false, reason: "overlap_item" };
  }

  return { valid: true };
}

export function rotateClockwiseValue(rotation: Rotation): Rotation {
  return ((rotation + 90) % 360) as Rotation;
}

export type DiffStatus = "exact" | "close" | "wrong";

export interface OverlayItemAnnotation {
  placementId: string;
  source: "build" | "target";
  status: DiffStatus;
  cx: number;
  cy: number;
  badgeX: number;
  badgeY: number;
  targetCx?: number;
  targetCy?: number;
  label?: string;
}

export interface OverlayDiffData {
  annotations: OverlayItemAnnotation[];
  arrows: { id: string; x1: number; y1: number; x2: number; y2: number; status: DiffStatus }[];
}

function centerOf(p: Placement): { cx: number; cy: number } {
  const fp = getPlacementFootprint(p.kind, p.rotation);
  return { cx: p.x + fp.w / 2, cy: p.y + fp.h / 2 };
}

function badgeCoordsOf(p: Placement): { badgeX: number; badgeY: number } {
  const fp = getPlacementFootprint(p.kind, p.rotation);
  // Separate stacked items (top-right) from supporting multi-cell items (top-left) so badges never collide.
  if (p.onTopOf) {
    return { badgeX: p.x + fp.w - 0.16, badgeY: p.y + 0.16 };
  }
  if (fp.w > 1 || fp.h > 1) {
    return { badgeX: p.x + 0.24, badgeY: p.y + 0.24 };
  }
  return { badgeX: p.x + fp.w - 0.16, badgeY: p.y + 0.16 };
}

/**
 * Computes color-blind safe badge statuses (exact ✓ / close ~ / wrong ✗) and displacement arrows
 * for overlay & diff views. Uses authoritative `score.perObject` when available.
 */
export function computeOverlayDiff(
  target: Placement[],
  build: Placement[],
  score?: ScoreResult,
): OverlayDiffData {
  const annotations: OverlayItemAnnotation[] = [];
  const arrows: OverlayDiffData["arrows"] = [];

  const targetById = new Map(target.map((p) => [p.id, p]));
  const buildById = new Map(build.map((p) => [p.id, p]));
  const matchedBuildIds = new Set<string>();

  if (score) {
    const errorByInstance = new Map<string, string>();
    for (const err of score.errors) {
      if (!errorByInstance.has(err.instanceId)) {
        errorByInstance.set(err.instanceId, err.type);
      }
    }

    for (const entry of score.perObject) {
      const targetItem = targetById.get(entry.instanceId);
      if (!targetItem) continue;
      const tCenter = centerOf(targetItem);

      if (!entry.matchedTo) {
        const bPos = badgeCoordsOf(targetItem);
        annotations.push({
          placementId: targetItem.id,
          source: "target",
          status: "wrong",
          cx: tCenter.cx,
          cy: tCenter.cy,
          badgeX: bPos.badgeX,
          badgeY: bPos.badgeY,
          label: "missing",
        });
        continue;
      }

      const builtItem = buildById.get(entry.matchedTo);
      if (!builtItem) continue;
      matchedBuildIds.add(builtItem.id);
      const bCenter = centerOf(builtItem);
      const bPos = badgeCoordsOf(builtItem);
      const errType = errorByInstance.get(targetItem.id);
      const status: DiffStatus =
        entry.score >= 0.99 && !errType
          ? "exact"
          : entry.score >= 0.45 && errType !== "wrong_color" && errType !== "wrong_support"
            ? "close"
            : "wrong";

      annotations.push({
        placementId: builtItem.id,
        source: "build",
        status,
        cx: bCenter.cx,
        cy: bCenter.cy,
        badgeX: bPos.badgeX,
        badgeY: bPos.badgeY,
        targetCx: tCenter.cx,
        targetCy: tCenter.cy,
        label: errType,
      });

      const dist = Math.hypot(tCenter.cx - bCenter.cx, tCenter.cy - bCenter.cy);
      if (status !== "exact" && dist > 0.15) {
        arrows.push({
          id: `${builtItem.id}->${targetItem.id}`,
          x1: bCenter.cx,
          y1: bCenter.cy,
          x2: tCenter.cx,
          y2: tCenter.cy,
          status,
        });
      }
    }

    // Any unmatched built placement is an extra distractor.
    for (const builtItem of build) {
      if (matchedBuildIds.has(builtItem.id)) continue;
      const bCenter = centerOf(builtItem);
      const bPos = badgeCoordsOf(builtItem);
      annotations.push({
        placementId: builtItem.id,
        source: "build",
        status: "wrong",
        cx: bCenter.cx,
        cy: bCenter.cy,
        badgeX: bPos.badgeX,
        badgeY: bPos.badgeY,
        label: "extra",
      });
    }

    return { annotations, arrows };
  }

  // Fallback greedy match if no score object is passed yet.
  for (const t of target) {
    const tCenter = centerOf(t);
    const candidates = build.filter((b) => !matchedBuildIds.has(b.id) && b.kind === t.kind);
    const best = candidates.sort((a, b) => {
      const aColor = a.color === t.color ? 0 : 1;
      const bColor = b.color === t.color ? 0 : 1;
      if (aColor !== bColor) return aColor - bColor;
      const da = Math.max(Math.abs(a.x - t.x), Math.abs(a.y - t.y));
      const db = Math.max(Math.abs(b.x - t.x), Math.abs(b.y - t.y));
      return da - db;
    })[0];

    if (!best) {
      const bPos = badgeCoordsOf(t);
      annotations.push({
        placementId: t.id,
        source: "target",
        status: "wrong",
        cx: tCenter.cx,
        cy: tCenter.cy,
        badgeX: bPos.badgeX,
        badgeY: bPos.badgeY,
        label: "missing",
      });
      continue;
    }

    matchedBuildIds.add(best.id);
    const bCenter = centerOf(best);
    const bPos = badgeCoordsOf(best);
    const dist = Math.max(Math.abs(best.x - t.x), Math.abs(best.y - t.y));
    const colorOk = best.color === t.color;
    const rotOk = !CATALOG[t.kind]?.orientable || best.rotation === t.rotation;
    const status: DiffStatus =
      dist === 0 && colorOk && rotOk ? "exact" : dist <= 1 && colorOk ? "close" : "wrong";

    annotations.push({
      placementId: best.id,
      source: "build",
      status,
      cx: bCenter.cx,
      cy: bCenter.cy,
      badgeX: bPos.badgeX,
      badgeY: bPos.badgeY,
    });

    if (status !== "exact" && Math.hypot(tCenter.cx - bCenter.cx, tCenter.cy - bCenter.cy) > 0.15) {
      arrows.push({
        id: `${best.id}->${t.id}`,
        x1: bCenter.cx,
        y1: bCenter.cy,
        x2: tCenter.cx,
        y2: tCenter.cy,
        status,
      });
    }
  }

  for (const b of build) {
    if (matchedBuildIds.has(b.id)) continue;
    const bCenter = centerOf(b);
    const bPos = badgeCoordsOf(b);
    annotations.push({
      placementId: b.id,
      source: "build",
      status: "wrong",
      cx: bCenter.cx,
      cy: bCenter.cy,
      badgeX: bPos.badgeX,
      badgeY: bPos.badgeY,
      label: "extra",
    });
  }

  return { annotations, arrows };
}
