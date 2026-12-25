import { describe, expect, it } from "vitest";
import {
  CATALOG,
  getRotatedFootprint,
  getSceneById,
  matchInstances,
  scoreBuild,
} from "../index.js";
import type { Placement, Scene } from "../types.js";

const tutorial = getSceneById("tutorial")!;
const bedroom = getSceneById("bedroom_a2")!;

function cloneTarget(scene: Scene): Placement[] {
  return scene.target.map((p) => ({ ...p }));
}

describe("scoreBuild core behavior (§9.7)", () => {
  it("scores a perfect build as 100 with 3 stars and no errors", () => {
    for (const sceneId of ["tutorial", "bedroom_a2", "classroom_a2", "kitchen_b1"]) {
      const scene = getSceneById(sceneId)!;
      const result = scoreBuild(scene, cloneTarget(scene));
      expect(result.total).toBe(100);
      expect(result.positionScore).toBe(100);
      expect(result.relationScore).toBe(100);
      expect(result.stars).toBe(3);
      expect(result.errors).toEqual([]);
      expect(result.perObject.every((o) => o.score === 1)).toBe(true);
    }
  });

  it("does not blame a correctly placed anchor when only its neighbour moved", () => {
    const build = cloneTarget(bedroom);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    lampRed.x = 3;
    lampRed.y = 1;

    const result = scoreBuild(bedroom, build);
    expect(result.errors.map((e) => e.instanceId)).toEqual(["lamp_red"]);
    // The broken relation still lowers relationScore.
    expect(result.relationScore).toBeLessThan(100);
  });

  it("coaches against furniture rather than a fixture when both relations break (tutorial demo round)", () => {
    // Target: red lamp right of the bed, below the window. Builder put it on the bed's left.
    const build = cloneTarget(tutorial);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    lampRed.x = 0;
    lampRed.y = 1;

    const result = scoreBuild(tutorial, build);
    const lampErr = result.errors.find((e) => e.instanceId === "lamp_red");
    expect(lampErr?.type).toBe("wrong_side");
    expect(lampErr?.reference).toBe("bed");
    expect(lampErr?.expected).toMatch(/^right of the bed/);
  });

  it("flags a lamp mirrored to the other side of the bed as wrong_side referencing bed", () => {
    const build = cloneTarget(bedroom);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    // Target lamp_red is at (0, 1), left of bed_1 (1, 1, 2x3). Move to (3, 1), right of bed_1.
    lampRed.x = 3;
    lampRed.y = 1;

    const result = scoreBuild(bedroom, build);
    const lampErr = result.errors.find((e) => e.instanceId === "lamp_red");
    expect(lampErr).toBeDefined();
    expect(lampErr?.type).toBe("wrong_side");
    expect(lampErr?.reference).toBe("bed");
    expect(lampErr?.expected).toContain("left of the bed");
    expect(lampErr?.actual).toContain("right of the bed");
    expect(lampErr?.severity).toBe(2);
    expect(result.total).toBeLessThan(100);
  });

  it("flags swapped red and blue lamps as two wrong_color errors", () => {
    const build = cloneTarget(bedroom);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    const lampBlue = build.find((p) => p.id === "lamp_blue")!;
    // Swap their colors (same effect as putting blue lamp on red spot and red lamp on blue spot)
    lampRed.color = "blue";
    lampBlue.color = "red";

    const result = scoreBuild(bedroom, build);
    const wrongColors = result.errors.filter((e) => e.type === "wrong_color");
    expect(wrongColors).toHaveLength(2);
    expect(wrongColors.map((e) => e.instanceId).sort()).toEqual(["lamp_blue", "lamp_red"]);
    expect(wrongColors.every((e) => e.severity === 3)).toBe(true);
  });

  it("flags swapped red/blue lamps when coordinates are physically swapped too", () => {
    const build = cloneTarget(bedroom);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    const lampBlue = build.find((p) => p.id === "lamp_blue")!;
    // Swap full placement locations + onTopOf, keeping original ids/colors
    const redPos = { x: lampRed.x, y: lampRed.y, onTopOf: lampRed.onTopOf };
    lampRed.x = lampBlue.x;
    lampRed.y = lampBlue.y;
    lampRed.onTopOf = lampBlue.onTopOf;
    lampBlue.x = redPos.x;
    lampBlue.y = redPos.y;
    lampBlue.onTopOf = redPos.onTopOf;

    const result = scoreBuild(bedroom, build);
    const wrongColors = result.errors.filter((e) => e.type === "wrong_color");
    expect(wrongColors).toHaveLength(2);
    expect(result.perObject.find((o) => o.instanceId === "lamp_red")?.score).toBe(0.5);
    expect(result.perObject.find((o) => o.instanceId === "lamp_blue")?.score).toBe(0.5);
  });

  it("flags a missing plant as missing and a placed distractor as extra", () => {
    const build = cloneTarget(tutorial).filter((p) => p.id !== "plant_1");
    build.push({
      id: "chair_distractor",
      kind: "chair",
      x: 0,
      y: 4,
      rotation: 0,
      color: "brown",
    });

    const result = scoreBuild(tutorial, build);
    const missing = result.errors.find((e) => e.type === "missing");
    const extra = result.errors.find((e) => e.type === "extra");
    expect(missing?.instanceId).toBe("plant_1");
    expect(missing?.severity).toBe(3);
    expect(extra?.instanceId).toBe("chair_distractor");
    expect(extra?.severity).toBe(1);
    expect(result.perObject.find((o) => o.instanceId === "plant_1")?.score).toBe(0);
  });

  it("does not emit wrong_rotation when a symmetric non-orientable item is rotated", () => {
    const build = cloneTarget(tutorial);
    const plant = build.find((p) => p.id === "plant_1")!;
    plant.rotation = 90;
    const lamp = build.find((p) => p.id === "lamp_red")!;
    lamp.rotation = 180;

    const result = scoreBuild(tutorial, build);
    expect(result.total).toBe(100);
    expect(result.errors).toEqual([]);
  });

  it("penalizes wrong rotation on orientable items by x0.7", () => {
    const build = cloneTarget(bedroom);
    const chair = build.find((p) => p.id === "chair_1")!;
    chair.rotation = 0; // target is 180

    const result = scoreBuild(bedroom, build);
    const chairScore = result.perObject.find((o) => o.instanceId === "chair_1")?.score;
    expect(chairScore).toBeCloseTo(0.7, 3);
    const err = result.errors.find((e) => e.instanceId === "chair_1");
    expect(err?.type).toBe("wrong_rotation");
    expect(err?.severity).toBe(1);
  });

  it("emits wrong_support when a stacked lamp is placed on the floor next to the desk", () => {
    const build = cloneTarget(bedroom);
    const lampBlue = build.find((p) => p.id === "lamp_blue")!;
    delete lampBlue.onTopOf;
    lampBlue.x = 7;
    lampBlue.y = 1;

    const result = scoreBuild(bedroom, build);
    const err = result.errors.find((e) => e.instanceId === "lamp_blue");
    expect(err?.type).toBe("wrong_support");
    expect(err?.reference).toBe("desk");
    expect(err?.expected).toBe("on top of the desk");
    expect(err?.severity).toBe(2);
  });

  it("emits wrong_support when a floor object is stacked on top of another object", () => {
    const build = cloneTarget(bedroom);
    const lampRed = build.find((p) => p.id === "lamp_red")!;
    lampRed.onTopOf = "desk_1";
    lampRed.x = 5;
    lampRed.y = 1;

    const result = scoreBuild(bedroom, build);
    const err = result.errors.find((e) => e.instanceId === "lamp_red");
    expect(err?.type).toBe("wrong_support");
    expect(err?.expected).toBe("on the floor");
  });

  it("emits wrong_depth when an object flips front/back relative to its anchor", () => {
    const build = cloneTarget(bedroom);
    const chair = build.find((p) => p.id === "chair_1")!;
    // Target chair_1 is at (5, 2) in front of desk_1 (5, 1). Place at (5, 0) behind desk_1.
    chair.y = 0;

    const result = scoreBuild(bedroom, build);
    const err = result.errors.find((e) => e.instanceId === "chair_1");
    expect(err?.type).toBe("wrong_depth");
    expect(err?.reference).toBe("desk");
    expect(err?.expected).toBe("in front of the desk");
    expect(err?.actual).toBe("behind the desk");
  });

  it("scores distance steps d=0 (1.0), d=1 (0.7), d=2 (0.4), d>=3 (0)", () => {
    const singleScene: Scene = {
      ...tutorial,
      fixtures: [],
      target: [{ id: "plant_1", kind: "plant", x: 3, y: 3, rotation: 0 }],
    };

    const cases: { dx: number; expected: number }[] = [
      { dx: 0, expected: 1.0 },
      { dx: 1, expected: 0.7 },
      { dx: 2, expected: 0.4 },
      { dx: 3, expected: 0 },
      { dx: 4, expected: 0 },
    ];

    for (const c of cases) {
      const res = scoreBuild(singleScene, [
        { id: "p", kind: "plant", x: 3 + c.dx, y: 3, rotation: 0 },
      ]);
      expect(res.perObject[0]?.score).toBeCloseTo(c.expected, 3);
    }
  });

  it("deduplicates errors per object using priority wrong_color > wrong_support > wrong_side > wrong_depth > wrong_rotation > wrong_position", () => {
    const build = cloneTarget(bedroom);
    const chair = build.find((p) => p.id === "chair_1")!;
    // Wrong color + wrong side + wrong depth + wrong rotation + wrong position all at once!
    chair.color = "white";
    chair.x = 7;
    chair.y = 0;
    chair.rotation = 0;

    const result = scoreBuild(bedroom, build);
    const chairErrors = result.errors.filter((e) => e.instanceId === "chair_1");
    expect(chairErrors).toHaveLength(1);
    expect(chairErrors[0]?.type).toBe("wrong_color");
  });

  it("does not misclassify a whole-room mirror as wrong_color when lamps are far from target spots", () => {
    const mirrored = bedroom.target.map((p) => {
      const def = CATALOG[p.kind];
      const fp = def ? getRotatedFootprint(def, p.rotation) : { w: 1, h: 1 };
      return { ...p, x: bedroom.grid.cols - p.x - fp.w };
    });
    const result = scoreBuild(bedroom, mirrored);
    expect(result.errors.filter((e) => e.type === "wrong_color")).toHaveLength(0);
    expect(result.errors.some((e) => e.type === "wrong_side")).toBe(true);
  });

  it("matches large groups (>4 items of same kind) via greedy fallback deterministically", () => {
    const targets: Placement[] = Array.from({ length: 6 }, (_, i) => ({
      id: `plant_${i}`,
      kind: "plant",
      x: i,
      y: 0,
      rotation: 0,
    }));
    const builds: Placement[] = [...targets].reverse().map((p, i) => ({
      ...p,
      id: `b_${i}`,
      x: p.x,
      y: 1,
    }));
    const res = matchInstances(targets, builds);
    expect(res.matched).toHaveLength(6);
    expect(res.missing).toHaveLength(0);
    expect(res.extra).toHaveLength(0);
    expect(res.matched.every((m) => m.distance === 1)).toBe(true);
  });

  it("keeps score strictly within 0..100 for random valid builds (property-style test)", () => {
    let seed = 123456789;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    const rotations = [0, 90, 180, 270] as const;

    for (let trial = 0; trial < 50; trial++) {
      const build: Placement[] = [];
      bedroom.tray.forEach((entry, idx) => {
        if (rand() < 0.25) return; // occasionally omit
        const def = CATALOG[entry.kind]!;
        const rot = rotations[Math.floor(rand() * 4)]!;
        const fp = getRotatedFootprint(def, rot);
        const x = Math.floor(rand() * (bedroom.grid.cols - fp.w + 1));
        const y = Math.floor(rand() * (bedroom.grid.rows - fp.h + 1));
        build.push({
          id: `rand_${idx}`,
          kind: entry.kind,
          x,
          y,
          rotation: rot,
          ...(entry.color ? { color: entry.color } : {}),
        });
      });

      const res = scoreBuild(bedroom, build);
      expect(res.total).toBeGreaterThanOrEqual(0);
      expect(res.total).toBeLessThanOrEqual(100);
      expect(res.positionScore).toBeGreaterThanOrEqual(0);
      expect(res.positionScore).toBeLessThanOrEqual(100);
      expect(res.relationScore).toBeGreaterThanOrEqual(0);
      expect(res.relationScore).toBeLessThanOrEqual(100);
      expect([0, 1, 2, 3]).toContain(res.stars);
      expect(res.total).toBe(Math.round(0.6 * res.positionScore + 0.4 * res.relationScore));
    }
  });
});
