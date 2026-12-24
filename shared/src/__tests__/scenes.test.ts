import { describe, expect, it } from "vitest";
import { SCENES, SceneSchema, getSceneById, validateScene } from "../index.js";

const EXPECTED_SCENE_IDS = [
  "tutorial",
  "bedroom_a2",
  "classroom_a2",
  "kitchen_b1",
  "living_b1",
  "hotel_lobby_b1",
  "ward_b2",
];

describe("scene packs (§14)", () => {
  it("exports all 7 required scenes", () => {
    expect(SCENES.map((s) => s.id)).toEqual(EXPECTED_SCENE_IDS);
    for (const id of EXPECTED_SCENE_IDS) {
      expect(getSceneById(id)).toBeDefined();
    }
  });

  it.each(EXPECTED_SCENE_IDS)("%s passes zod schema and validateScene()", (sceneId) => {
    const scene = getSceneById(sceneId)!;
    expect(() => SceneSchema.parse(scene)).not.toThrow();
    expect(validateScene(scene)).toEqual({ ok: true, errors: [] });
  });

  it.each(EXPECTED_SCENE_IDS)(
    "%s has 2-3 fixture anchors, distractors, and hintsVi for every vocabFocus phrase",
    (sceneId) => {
      const scene = getSceneById(sceneId)!;
      expect(scene.fixtures.length).toBeGreaterThanOrEqual(2);
      expect(scene.fixtures.length).toBeLessThanOrEqual(3);

      const totalTrayCount = scene.tray.reduce((sum, entry) => sum + entry.count, 0);
      expect(totalTrayCount).toBeGreaterThan(scene.target.length);

      expect(scene.hintsVi).toBeDefined();
      for (const phrase of scene.vocabFocus) {
        expect(scene.hintsVi?.[phrase]?.trim().length).toBeGreaterThan(0);
      }
    },
  );

  it("matches BUILD_BRIEF §14 target object counts and CEFR levels", () => {
    const expected: Record<string, { level: string; count: number; timeLimitSec: number }> = {
      tutorial: { level: "A2", count: 3, timeLimitSec: 180 },
      bedroom_a2: { level: "A2", count: 6, timeLimitSec: 300 },
      classroom_a2: { level: "A2", count: 7, timeLimitSec: 300 },
      kitchen_b1: { level: "B1", count: 8, timeLimitSec: 240 },
      living_b1: { level: "B1", count: 8, timeLimitSec: 240 },
      hotel_lobby_b1: { level: "B1", count: 8, timeLimitSec: 240 },
      ward_b2: { level: "B2", count: 9, timeLimitSec: 180 },
    };

    for (const [id, spec] of Object.entries(expected)) {
      const scene = getSceneById(id)!;
      expect(scene.level).toBe(spec.level);
      expect(scene.target).toHaveLength(spec.count);
      expect(scene.timeLimitSec).toBe(spec.timeLimitSec);
    }
  });
});
