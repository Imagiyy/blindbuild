/* global console, process */
import { CATALOG, SCENES, getRotatedFootprint, scoreBuild } from "../dist/index.js";

function cloneBuild(scene) {
  return scene.target.map((p) => ({ ...p }));
}

function mirrorLeftRight(scene) {
  return scene.target.map((p) => {
    const def = CATALOG[p.kind];
    const fp = def ? getRotatedFootprint(def, p.rotation) : { w: 1, h: 1 };
    const mirroredX = Math.max(0, Math.min(scene.grid.cols - fp.w, scene.grid.cols - p.x - fp.w));
    const nextRot = p.rotation === 90 ? 270 : p.rotation === 270 ? 90 : p.rotation;
    return { ...p, x: mirroredX, rotation: nextRot };
  });
}

function swapTwoColors(scene) {
  const build = cloneBuild(scene);
  // Prefer two placed items of the same kind with different colors
  for (let i = 0; i < build.length; i++) {
    for (let j = i + 1; j < build.length; j++) {
      const a = build[i];
      const b = build[j];
      if (a && b && a.kind === b.kind && a.color && b.color && a.color !== b.color) {
        const tmp = a.color;
        a.color = b.color;
        b.color = tmp;
        return { build, note: `${a.id}<->${b.id}` };
      }
    }
  }
  // Otherwise swap the first colored item to a distractor color from the tray/catalog
  for (const item of build) {
    const def = CATALOG[item.kind];
    if (item.color && def?.colors) {
      const alt = def.colors.find((c) => c !== item.color);
      if (alt) {
        const orig = item.color;
        item.color = alt;
        return { build, note: `${item.id}: ${orig}->${alt}` };
      }
    }
  }
  return { build, note: "no colored item" };
}

function shiftOneRow(scene) {
  const build = cloneBuild(scene);
  const canShiftDown = build.every((p) => {
    const def = CATALOG[p.kind];
    const fp = def ? getRotatedFootprint(def, p.rotation) : { w: 1, h: 1 };
    return p.y + 1 + fp.h <= scene.grid.rows;
  });
  const deltaY = canShiftDown ? 1 : -1;
  return {
    build: build.map((p) => ({
      ...p,
      y: Math.max(0, Math.min(scene.grid.rows - 1, p.y + deltaY)),
    })),
    note: deltaY === 1 ? "y+1" : "y-1",
  };
}

function forgetSmallItem(scene) {
  const sorted = [...scene.target].sort((a, b) => {
    const aDef = CATALOG[a.kind];
    const bDef = CATALOG[b.kind];
    const aArea = aDef ? aDef.footprint.w * aDef.footprint.h : 1;
    const bArea = bDef ? bDef.footprint.w * bDef.footprint.h : 1;
    return aArea - bArea || a.id.localeCompare(b.id);
  });
  const drop = sorted[0];
  return {
    build: scene.target.filter((p) => p.id !== drop.id).map((p) => ({ ...p })),
    note: `missing ${drop.id}`,
  };
}

function forgetMainItem(scene) {
  const sorted = [...scene.target].sort((a, b) => {
    const aDef = CATALOG[a.kind];
    const bDef = CATALOG[b.kind];
    const aArea = aDef ? aDef.footprint.w * aDef.footprint.h : 1;
    const bArea = bDef ? bDef.footprint.w * bDef.footprint.h : 1;
    return bArea - aArea || a.id.localeCompare(b.id);
  });
  const drop = sorted[0];
  return {
    build: scene.target.filter((p) => p.id !== drop.id).map((p) => ({ ...p })),
    note: `missing ${drop.id}`,
  };
}

function rotateOrientableItem(scene) {
  const build = cloneBuild(scene);
  // Prefer a 1x1 orientable item or rotate an orientable item by 180 deg so footprint stays valid
  const target =
    build.find((p) => {
      const def = CATALOG[p.kind];
      return def?.orientable && def.footprint.w === def.footprint.h;
    }) ?? build.find((p) => CATALOG[p.kind]?.orientable);

  if (!target) {
    return { build, note: "none" };
  }
  const orig = target.rotation;
  target.rotation = (target.rotation + 180) % 360;
  return { build, note: `${target.id}: ${orig}->${target.rotation}` };
}

function mirrorSingleSmallItem(scene) {
  const build = cloneBuild(scene);
  const item =
    build.find((p) => p.kind === "lamp" && !p.onTopOf) ??
    build.find((p) => p.kind === "iv_stand") ??
    build.find((p) => {
      const def = CATALOG[p.kind];
      return def && def.footprint.w === 1 && def.footprint.h === 1 && !p.onTopOf;
    }) ??
    build[0];
  if (!item) return { build, note: "none" };
  const origX = item.x;
  item.x = Math.max(0, scene.grid.cols - 1 - item.x);
  return { build, note: `${item.id}: x ${origX}->${item.x}` };
}

function summarizeErrors(errors) {
  const counts = {};
  for (const err of errors) {
    counts[err.type] = (counts[err.type] ?? 0) + 1;
  }
  return (
    Object.entries(counts)
      .map(([type, count]) => (count > 1 ? `${type}x${count}` : type))
      .join(", ") || "none"
  );
}

let fairnessFailures = 0;

console.log("=== Blind Build Scoring Fairness Simulation ===");
console.log(
  "Scene".padEnd(18),
  "Pattern".padEnd(20),
  "Total".padStart(5),
  "Pos".padStart(4),
  "Rel".padStart(4),
  "Stars".padStart(5),
  "Errors",
);
console.log("-".repeat(92));

for (const scene of SCENES) {
  const colorSwap = swapTwoColors(scene);
  const shift = shiftOneRow(scene);
  const missingSmall = forgetSmallItem(scene);
  const missingMain = forgetMainItem(scene);
  const rotated = rotateOrientableItem(scene);
  const singleMirror = mirrorSingleSmallItem(scene);

  const cases = [
    ["perfect", cloneBuild(scene), ""],
    ["mirror_lr", mirrorLeftRight(scene), "whole room"],
    ["swap_colors", colorSwap.build, colorSwap.note],
    ["shift_row", shift.build, shift.note],
    ["forget_item", missingSmall.build, missingSmall.note],
    ["rotate_orient", rotated.build, rotated.note],
  ];

  const scores = {};
  for (const [label, build, note] of cases) {
    const res = scoreBuild(scene, build);
    scores[label] = res;
    console.log(
      scene.id.padEnd(18),
      label.padEnd(20),
      String(res.total).padStart(5),
      String(res.positionScore).padStart(4),
      String(res.relationScore).padStart(4),
      String(res.stars).padStart(5),
      `${summarizeErrors(res.errors)}${note ? ` (${note})` : ""}`,
    );
  }

  const singleMirrorScore = scoreBuild(scene, singleMirror.build);
  const missingMainScore = scoreBuild(scene, missingMain.build);

  const checks = [
    {
      name: "perfect === 100",
      ok: scores.perfect.total === 100 && scores.perfect.errors.length === 0,
      detail: `got ${scores.perfect.total}`,
    },
    {
      name: "rotate_orient >= forget_item",
      ok: scores.rotate_orient.total >= scores.forget_item.total,
      detail: `rotate=${scores.rotate_orient.total}, forget=${scores.forget_item.total}`,
    },
    {
      name: "single_mirror >= missing_main",
      ok: singleMirrorScore.total >= missingMainScore.total,
      detail: `mirror(${singleMirror.note})=${singleMirrorScore.total}, missing(${missingMain.note})=${missingMainScore.total}`,
    },
    {
      name: "swap_colors < 100",
      ok: scores.swap_colors.total < 100,
      detail: `got ${scores.swap_colors.total}`,
    },
    {
      name: "shift_row > mirror_lr",
      ok: scores.shift_row.total >= scores.mirror_lr.total,
      detail: `shift=${scores.shift_row.total}, mirror=${scores.mirror_lr.total}`,
    },
  ];

  for (const check of checks) {
    if (!check.ok) {
      fairnessFailures += 1;
      console.error(`  [FAIL] ${scene.id}: ${check.name} (${check.detail})`);
    }
  }
  console.log("-".repeat(92));
}

if (fairnessFailures > 0) {
  console.error(`Fairness simulation finished with ${fairnessFailures} failure(s).`);
  process.exit(1);
}

console.log(`All fairness checks passed across ${SCENES.length} scenes.`);
