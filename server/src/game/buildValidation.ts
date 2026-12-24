import {
  CATALOG,
  getRotatedFootprint,
  type BuildActionPayload,
  type Placement,
  type Scene,
} from "@bb/shared";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type BuildValidationResult =
  | { ok: true; nextBuild: Placement[]; appliedPlacement: Placement | null }
  | { ok: false; code: string; message: string };

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rectContains(outer: Rect, inner: Rect): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.w <= outer.x + outer.w &&
    inner.y + inner.h <= outer.y + outer.h
  );
}

function trayKey(kind: string, color?: string): string {
  return `${kind}::${color ?? ""}`;
}

function getTrayLimit(scene: Scene, kind: string, color?: string): number {
  const key = trayKey(kind, color);
  let total = 0;
  for (const entry of scene.tray) {
    if (trayKey(entry.kind, entry.color) === key) {
      total += entry.count;
    }
  }
  return total;
}

function placementRect(placement: Placement): Rect | null {
  const def = CATALOG[placement.kind];
  if (!def) return null;
  const fp = getRotatedFootprint(def, placement.rotation);
  return { x: placement.x, y: placement.y, w: fp.w, h: fp.h };
}

export function validateBuildAction(
  scene: Scene,
  currentBuild: readonly Placement[],
  payload: BuildActionPayload,
): BuildValidationResult {
  const { action, instanceId, placement } = payload;

  if (action === "remove") {
    const existing = currentBuild.find((p) => p.id === instanceId);
    if (!existing) {
      return { ok: false, code: "NOT_FOUND", message: `Item "${instanceId}" is not on the board` };
    }
    const stackedChild = currentBuild.find((p) => p.onTopOf === instanceId);
    if (stackedChild) {
      return {
        ok: false,
        code: "HAS_STACKED_ITEM",
        message: `Remove "${stackedChild.id}" before removing "${instanceId}"`,
      };
    }
    return {
      ok: true,
      nextBuild: currentBuild.filter((p) => p.id !== instanceId),
      appliedPlacement: null,
    };
  }

  if (!placement) {
    return {
      ok: false,
      code: "MISSING_PLACEMENT",
      message: `Action "${action}" requires a placement`,
    };
  }
  if (placement.id !== instanceId) {
    return {
      ok: false,
      code: "INSTANCE_ID_MISMATCH",
      message: "placement.id must match instanceId",
    };
  }

  const def = CATALOG[placement.kind];
  if (!def) {
    return { ok: false, code: "UNKNOWN_KIND", message: `Unknown object kind "${placement.kind}"` };
  }

  if (placement.color && def.colors && !def.colors.includes(placement.color)) {
    return {
      ok: false,
      code: "INVALID_COLOR",
      message: `Color "${placement.color}" is not allowed for "${placement.kind}"`,
    };
  }

  const rect = placementRect(placement);
  if (!rect) {
    return { ok: false, code: "UNKNOWN_KIND", message: `Unknown object kind "${placement.kind}"` };
  }

  if (
    rect.x < 0 ||
    rect.y < 0 ||
    rect.x + rect.w > scene.grid.cols ||
    rect.y + rect.h > scene.grid.rows
  ) {
    return {
      ok: false,
      code: "OUT_OF_BOUNDS",
      message: `Placement "${instanceId}" is outside the grid bounds`,
    };
  }

  const existing = currentBuild.find((p) => p.id === instanceId);
  if (action === "place") {
    if (existing) {
      return {
        ok: false,
        code: "DUPLICATE_INSTANCE",
        message: `Item "${instanceId}" is already placed`,
      };
    }
    const available = getTrayLimit(scene, placement.kind, placement.color);
    const used = currentBuild.filter(
      (p) => trayKey(p.kind, p.color) === trayKey(placement.kind, placement.color),
    ).length;
    if (available === 0 || used >= available) {
      return {
        ok: false,
        code: "TRAY_EXHAUSTED",
        message: `No remaining tray items for "${placement.color ? `${placement.color} ` : ""}${placement.kind}"`,
      };
    }
  } else {
    if (!existing) {
      return { ok: false, code: "NOT_FOUND", message: `Item "${instanceId}" is not on the board` };
    }
    if (existing.kind !== placement.kind || existing.color !== placement.color) {
      return {
        ok: false,
        code: "IMMUTABLE_ITEM_IDENTITY",
        message: `Cannot change kind or color of "${instanceId}"`,
      };
    }
  }

  if (placement.onTopOf) {
    if (placement.onTopOf === instanceId) {
      return { ok: false, code: "INVALID_STACK", message: "An item cannot stack on itself" };
    }
    const support = currentBuild.find((p) => p.id === placement.onTopOf);
    if (!support) {
      return {
        ok: false,
        code: "MISSING_SUPPORT",
        message: `Supporting item "${placement.onTopOf}" is not placed`,
      };
    }
    if (!def.canStackOn?.includes(support.kind)) {
      return {
        ok: false,
        code: "CANNOT_STACK",
        message: `"${placement.kind}" cannot sit on top of "${support.kind}"`,
      };
    }
    const supportRect = placementRect(support);
    if (!supportRect || !rectContains(supportRect, rect)) {
      return {
        ok: false,
        code: "STACK_OUT_OF_SUPPORT",
        message: `"${instanceId}" must fit inside "${support.id}"`,
      };
    }

    for (const other of currentBuild) {
      if (other.id === instanceId || other.onTopOf !== support.id) continue;
      const otherRect = placementRect(other);
      if (otherRect && rectsOverlap(rect, otherRect)) {
        return {
          ok: false,
          code: "OVERLAP",
          message: `"${instanceId}" overlaps "${other.id}" on "${support.id}"`,
        };
      }
    }
  } else {
    for (const other of currentBuild) {
      if (other.id === instanceId || other.onTopOf) continue;
      const otherRect = placementRect(other);
      if (otherRect && rectsOverlap(rect, otherRect)) {
        return {
          ok: false,
          code: "OVERLAP",
          message: `"${instanceId}" overlaps "${other.id}"`,
        };
      }
    }

    for (const fixture of scene.fixtures) {
      if (fixture.kind === "rug") continue;
      if (rectsOverlap(rect, fixture)) {
        return {
          ok: false,
          code: "FIXTURE_OVERLAP",
          message: `"${instanceId}" overlaps fixture "${fixture.id}"`,
        };
      }
    }

    for (const child of currentBuild) {
      if (child.onTopOf !== instanceId) continue;
      const childRect = placementRect(child);
      if (childRect && !rectContains(rect, childRect)) {
        return {
          ok: false,
          code: "STACKED_ITEM_OUTSIDE",
          message: `Moving or rotating "${instanceId}" would leave "${child.id}" outside it`,
        };
      }
    }
  }

  const normalized: Placement = { ...placement };
  const nextBuild =
    action === "place"
      ? [...currentBuild, normalized]
      : currentBuild.map((p) => (p.id === instanceId ? normalized : p));

  return { ok: true, nextBuild, appliedPlacement: normalized };
}
