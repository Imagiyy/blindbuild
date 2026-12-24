import { CATALOG, getRotatedFootprint } from "../catalog.js";
import { SceneSchema } from "../schemas.js";
import type { Placement, Scene } from "../types.js";
import bedroomA2Json from "./bedroom_a2.json" with { type: "json" };
import classroomA2Json from "./classroom_a2.json" with { type: "json" };
import hotelLobbyB1Json from "./hotel_lobby_b1.json" with { type: "json" };
import kitchenB1Json from "./kitchen_b1.json" with { type: "json" };
import livingB1Json from "./living_b1.json" with { type: "json" };
import tutorialJson from "./tutorial.json" with { type: "json" };
import wardB2Json from "./ward_b2.json" with { type: "json" };

export interface SceneValidationResult {
  ok: boolean;
  errors: string[];
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function trayKey(kind: string, color?: string): string {
  return `${kind}::${color ?? ""}`;
}

export function validateScene(scene: Scene): SceneValidationResult {
  const errors: string[] = [];
  const byId = new Map<string, Placement>();

  for (const fixture of scene.fixtures) {
    if (fixture.x + fixture.w > scene.grid.cols || fixture.y + fixture.h > scene.grid.rows) {
      errors.push(`Fixture "${fixture.id}" is out of bounds`);
    }
  }

  for (const item of scene.target) {
    if (byId.has(item.id)) {
      errors.push(`Duplicate placement id "${item.id}"`);
    }
    byId.set(item.id, item);

    const def = CATALOG[item.kind];
    if (!def) {
      errors.push(`Unknown object kind "${item.kind}" on "${item.id}"`);
      continue;
    }

    if (item.color && def.colors && !def.colors.includes(item.color)) {
      errors.push(`Color "${item.color}" is not allowed for kind "${item.kind}"`);
    }

    const fp = getRotatedFootprint(def, item.rotation);
    if (item.x + fp.w > scene.grid.cols || item.y + fp.h > scene.grid.rows) {
      errors.push(`Placement "${item.id}" is out of bounds`);
    }
  }

  // Validate stacking references and footprint containment
  for (const item of scene.target) {
    if (!item.onTopOf) continue;
    const support = byId.get(item.onTopOf);
    const itemDef = CATALOG[item.kind];
    if (!support) {
      errors.push(`Placement "${item.id}" references missing onTopOf "${item.onTopOf}"`);
      continue;
    }
    if (!itemDef?.canStackOn?.includes(support.kind)) {
      errors.push(`Kind "${item.kind}" cannot stack on "${support.kind}"`);
      continue;
    }
    const supportDef = CATALOG[support.kind];
    if (!supportDef) continue;
    const itemFp = getRotatedFootprint(itemDef, item.rotation);
    const supportFp = getRotatedFootprint(supportDef, support.rotation);
    const inside =
      item.x >= support.x &&
      item.y >= support.y &&
      item.x + itemFp.w <= support.x + supportFp.w &&
      item.y + itemFp.h <= support.y + supportFp.h;
    if (!inside) {
      errors.push(`Placement "${item.id}" must sit inside "${support.id}"`);
    }
  }

  // Validate floor overlaps (stacked items do not collide with their support or floor items under support)
  const floorItems = scene.target.filter((p) => !p.onTopOf);
  for (let i = 0; i < floorItems.length; i++) {
    const a = floorItems[i];
    if (!a) continue;
    const aDef = CATALOG[a.kind];
    if (!aDef) continue;
    const aFp = getRotatedFootprint(aDef, a.rotation);
    const aRect = { x: a.x, y: a.y, w: aFp.w, h: aFp.h };

    for (let j = i + 1; j < floorItems.length; j++) {
      const b = floorItems[j];
      if (!b) continue;
      const bDef = CATALOG[b.kind];
      if (!bDef) continue;
      const bFp = getRotatedFootprint(bDef, b.rotation);
      const bRect = { x: b.x, y: b.y, w: bFp.w, h: bFp.h };
      if (rectsOverlap(aRect, bRect)) {
        errors.push(`Placements "${a.id}" and "${b.id}" overlap`);
      }
    }

    for (const fixture of scene.fixtures) {
      if (fixture.kind === "rug") continue;
      if (rectsOverlap(aRect, fixture)) {
        errors.push(`Placement "${a.id}" overlaps fixture "${fixture.id}"`);
      }
    }
  }

  // Validate tray covers every target placement
  const trayCounts = new Map<string, number>();
  for (const entry of scene.tray) {
    const k = trayKey(entry.kind, entry.color);
    trayCounts.set(k, (trayCounts.get(k) ?? 0) + entry.count);
  }
  const targetCounts = new Map<string, number>();
  for (const item of scene.target) {
    const k = trayKey(item.kind, item.color);
    targetCounts.set(k, (targetCounts.get(k) ?? 0) + 1);
  }
  for (const [k, needed] of targetCounts.entries()) {
    const available = trayCounts.get(k) ?? 0;
    if (available < needed) {
      errors.push(`Tray has ${available} of "${k}" but target needs ${needed}`);
    }
  }

  return { ok: errors.length === 0, errors };
}

function loadScene(raw: unknown, label: string): Scene {
  const parsed = SceneSchema.parse(raw);
  const validation = validateScene(parsed);
  if (!validation.ok) {
    throw new Error(`Invalid scene "${label}": ${validation.errors.join("; ")}`);
  }
  return parsed;
}

export const SCENES: Scene[] = [
  loadScene(tutorialJson, "tutorial"),
  loadScene(bedroomA2Json, "bedroom_a2"),
  loadScene(classroomA2Json, "classroom_a2"),
  loadScene(kitchenB1Json, "kitchen_b1"),
  loadScene(livingB1Json, "living_b1"),
  loadScene(hotelLobbyB1Json, "hotel_lobby_b1"),
  loadScene(wardB2Json, "ward_b2"),
];

export const SCENES_BY_ID: Record<string, Scene> = Object.fromEntries(
  SCENES.map((scene) => [scene.id, scene]),
);

export function getSceneById(sceneId: string): Scene | undefined {
  return SCENES_BY_ID[sceneId];
}
