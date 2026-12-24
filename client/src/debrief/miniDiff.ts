import {
  CATALOG,
  type BuildError,
  type Fixture,
  type Placement,
  type RoomSceneView,
  type ScoreResult,
} from "@bb/shared";
import { getPlacementFootprint } from "../game/placementUtils.js";

export interface MiniDiffData {
  grid: { cols: number; rows: number };
  fixtures: Fixture[];
  target: Placement[];
  build: Placement[];
  score: ScoreResult;
}

const KNOWN_COLORS = new Set(["red", "blue", "green", "yellow", "white", "black", "brown"]);

export function formatObjectName(instanceId: string): string {
  const withoutIndex = instanceId.replace(/_\d+$/, "");
  const parts = withoutIndex.split("_").filter(Boolean);
  const last = parts[parts.length - 1]?.toLowerCase();
  const reordered =
    parts.length >= 2 && last && KNOWN_COLORS.has(last) ? [last, ...parts.slice(0, -1)] : parts;
  const formatted = reordered
    .join(" ")
    .replace(/\biv\b/gi, "IV")
    .replace(/\btv\b/gi, "TV")
    .trim();
  if (!formatted) return "Item";
  const first = formatted[0];
  return first && first >= "a" && first <= "z"
    ? `${first.toUpperCase()}${formatted.slice(1)}`
    : formatted;
}

export function formatQuoteTime(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function matchesReferenceName(ref: string, candidateId: string, candidateKind: string): boolean {
  const normRef = ref.trim().toLowerCase().replaceAll(" ", "_");
  const def = CATALOG[candidateKind];
  const normKind = candidateKind.toLowerCase();
  const normLabel = def?.label.toLowerCase().replaceAll(" ", "_");
  const normId = candidateId.toLowerCase();

  return (
    normId === normRef ||
    normId.startsWith(`${normRef}_`) ||
    normKind === normRef ||
    normLabel === normRef ||
    Boolean(def?.synonyms.some((syn) => syn.toLowerCase().replaceAll(" ", "_") === normRef))
  );
}

/**
 * Extracts a tight cropped mini-scene around a single debrief error:
 * the target item (if any), the built item (if any), any supporting item (`onTopOf`),
 * and the named reference anchor object/fixture.
 */
export function buildMiniDiff(
  error: BuildError,
  scene: RoomSceneView,
  target: Placement[],
  build: Placement[],
  score: ScoreResult,
): MiniDiffData | null {
  const targetById = new Map(target.map((p) => [p.id, p]));
  const buildById = new Map(build.map((p) => [p.id, p]));
  const matchEntry = score.perObject.find((entry) => entry.instanceId === error.instanceId);

  const focusTarget: Placement[] = [];
  const focusBuild: Placement[] = [];
  const contextTarget: Placement[] = [];
  const contextBuild: Placement[] = [];
  const contextMatchEntries = new Map<string, ScoreResult["perObject"][number]>();
  const focusFixtures: Fixture[] = [];

  const targetItem = error.type === "extra" ? undefined : targetById.get(error.instanceId);
  const builtItem =
    error.type === "extra"
      ? buildById.get(error.instanceId)
      : matchEntry?.matchedTo
        ? buildById.get(matchEntry.matchedTo)
        : undefined;

  if (!targetItem && !builtItem) {
    return null;
  }

  if (targetItem) focusTarget.push(targetItem);
  if (builtItem) focusBuild.push(builtItem);

  const addContextByTarget = (tItem: Placement) => {
    if (tItem.id === targetItem?.id || contextTarget.some((p) => p.id === tItem.id)) return;
    contextTarget.push(tItem);
    const entry = score.perObject.find((o) => o.instanceId === tItem.id);
    if (entry) {
      contextMatchEntries.set(tItem.id, entry);
      if (entry.matchedTo) {
        const bMatch = buildById.get(entry.matchedTo);
        if (
          bMatch &&
          bMatch.id !== builtItem?.id &&
          !contextBuild.some((p) => p.id === bMatch.id)
        ) {
          contextBuild.push(bMatch);
        }
      }
    }
  };

  // Include supporting furniture (e.g. desk under a lamp) so stacking errors stay readable.
  if (targetItem?.onTopOf) {
    const support = targetById.get(targetItem.onTopOf);
    if (support) addContextByTarget(support);
  }
  if (builtItem?.onTopOf) {
    const supportBuild = buildById.get(builtItem.onTopOf);
    if (supportBuild) {
      const matchedTargetEntry = score.perObject.find((o) => o.matchedTo === supportBuild.id);
      const supportTarget = matchedTargetEntry
        ? targetById.get(matchedTargetEntry.instanceId)
        : undefined;
      if (supportTarget) {
        addContextByTarget(supportTarget);
      } else if (
        supportBuild.id !== builtItem.id &&
        !contextBuild.some((p) => p.id === supportBuild.id)
      ) {
        contextBuild.push(supportBuild);
        contextMatchEntries.set(supportBuild.id, {
          instanceId: supportBuild.id,
          score: 1,
          matchedTo: supportBuild.id,
        });
        contextTarget.push(supportBuild);
      }
    }
  }

  // Include the reference anchor object or fixture named by scoring.
  if (error.reference) {
    const refTarget = target.find(
      (p) => p.id !== targetItem?.id && matchesReferenceName(error.reference ?? "", p.id, p.kind),
    );
    if (refTarget) {
      addContextByTarget(refTarget);
    }

    const refFixture = scene.fixtures.find((f) =>
      matchesReferenceName(error.reference ?? "", f.id, f.kind),
    );
    if (refFixture) {
      focusFixtures.push(refFixture);
    }
  }

  const allTargets = [...contextTarget, ...focusTarget];
  const allBuilds = [...contextBuild, ...focusBuild];

  let minX = scene.grid.cols;
  let minY = scene.grid.rows;
  let maxX = 0;
  let maxY = 0;

  const includeRect = (x: number, y: number, w: number, h: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  };

  for (const p of [...allTargets, ...allBuilds]) {
    const fp = getPlacementFootprint(p.kind, p.rotation);
    includeRect(p.x, p.y, fp.w, fp.h);
  }
  for (const f of focusFixtures) {
    includeRect(f.x, f.y, f.w, f.h);
  }

  // Add 1-cell breathing margin around focused objects, clamped to room grid.
  let cropX = Math.max(0, minX - 1);
  let cropY = Math.max(0, minY - 1);
  let cropMaxX = Math.min(scene.grid.cols, maxX + 1);
  let cropMaxY = Math.min(scene.grid.rows, maxY + 1);

  // Ensure a readable minimum window of 4x3 cells when possible.
  const minCols = Math.min(scene.grid.cols, 4);
  const minRows = Math.min(scene.grid.rows, 3);
  while (cropMaxX - cropX < minCols) {
    if (cropX > 0) cropX -= 1;
    else if (cropMaxX < scene.grid.cols) cropMaxX += 1;
    else break;
  }
  while (cropMaxY - cropY < minRows) {
    if (cropY > 0) cropY -= 1;
    else if (cropMaxY < scene.grid.rows) cropMaxY += 1;
    else break;
  }

  const cropW = Math.max(1, cropMaxX - cropX);
  const cropH = Math.max(1, cropMaxY - cropY);

  // Include any scene fixtures that intersect the cropped window (clipped to crop bounds).
  const cropFixtures: Fixture[] = [];
  for (const f of scene.fixtures) {
    const ix1 = Math.max(cropX, f.x);
    const iy1 = Math.max(cropY, f.y);
    const ix2 = Math.min(cropMaxX, f.x + f.w);
    const iy2 = Math.min(cropMaxY, f.y + f.h);
    if (ix2 > ix1 && iy2 > iy1) {
      cropFixtures.push({
        ...f,
        x: ix1 - cropX,
        y: iy1 - cropY,
        w: ix2 - ix1,
        h: iy2 - iy1,
      });
    }
  }

  const shiftPlacement = (p: Placement): Placement => ({
    ...p,
    x: p.x - cropX,
    y: p.y - cropY,
  });

  const scopedTarget = [...contextTarget, ...focusTarget].map(shiftPlacement);
  const scopedBuild = [...contextBuild, ...focusBuild].map(shiftPlacement);

  const miniPerObject: ScoreResult["perObject"] = [
    ...contextMatchEntries.values(),
    ...(matchEntry ? [matchEntry] : []),
  ];

  // Include context anchor errors only if needed so their badge status reflects reality.
  const contextErrors = score.errors.filter((e) => contextMatchEntries.has(e.instanceId));

  const miniScore: ScoreResult = {
    total: 0,
    positionScore: 0,
    relationScore: 0,
    perObject: miniPerObject,
    errors: [error, ...contextErrors],
    stars: 0,
  };

  return {
    grid: { cols: cropW, rows: cropH },
    fixtures: cropFixtures,
    target: scopedTarget,
    build: scopedBuild,
    score: miniScore,
  };
}
