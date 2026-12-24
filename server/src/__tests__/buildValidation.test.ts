import { getSceneById, type Placement } from "@bb/shared";
import { describe, expect, it } from "vitest";
import { validateBuildAction } from "../game/buildValidation.js";

const bedroom = getSceneById("bedroom_a2")!;

describe("validateBuildAction", () => {
  it("accepts valid floor placement and allows placing over a rug fixture", () => {
    const res = validateBuildAction(bedroom, [], {
      action: "place",
      instanceId: "chair_rug",
      placement: { id: "chair_rug", kind: "chair", x: 3, y: 4, rotation: 0, color: "brown" },
    });
    expect(res.ok).toBe(true);
  });

  it("rejects out-of-bounds placement including rotated footprints", () => {
    // bed footprint is 2x3; rotated 90 deg becomes 3x2 -> x:8 extends to 11 on a 10-col grid.
    const res = validateBuildAction(bedroom, [], {
      action: "place",
      instanceId: "bed_1",
      placement: { id: "bed_1", kind: "bed", x: 8, y: 2, rotation: 90 },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("OUT_OF_BOUNDS");

    const okRotated = validateBuildAction(bedroom, [], {
      action: "place",
      instanceId: "bed_1",
      placement: { id: "bed_1", kind: "bed", x: 7, y: 2, rotation: 90 },
    });
    expect(okRotated.ok).toBe(true);
  });

  it("rejects overlap with solid fixtures and other floor items", () => {
    const onWindow = validateBuildAction(bedroom, [], {
      action: "place",
      instanceId: "plant_1",
      placement: { id: "plant_1", kind: "plant", x: 4, y: 0, rotation: 0 },
    });
    expect(onWindow.ok).toBe(false);
    if (!onWindow.ok) expect(onWindow.code).toBe("FIXTURE_OVERLAP");

    const existing: Placement[] = [{ id: "bed_1", kind: "bed", x: 1, y: 1, rotation: 0 }];
    const overlap = validateBuildAction(bedroom, existing, {
      action: "place",
      instanceId: "chair_1",
      placement: { id: "chair_1", kind: "chair", x: 2, y: 2, rotation: 0, color: "brown" },
    });
    expect(overlap.ok).toBe(false);
    if (!overlap.ok) expect(overlap.code).toBe("OVERLAP");
  });

  it("validates canStackOn containment, overlap on support, and removing/moving support", () => {
    const desk: Placement = { id: "desk_1", kind: "desk", x: 5, y: 1, rotation: 0 };

    const validStack = validateBuildAction(bedroom, [desk], {
      action: "place",
      instanceId: "lamp_blue",
      placement: {
        id: "lamp_blue",
        kind: "lamp",
        x: 6,
        y: 1,
        rotation: 0,
        color: "blue",
        onTopOf: "desk_1",
      },
    });
    expect(validStack.ok).toBe(true);
    if (!validStack.ok) return;

    const outsideSupport = validateBuildAction(bedroom, [desk], {
      action: "place",
      instanceId: "lamp_blue",
      placement: {
        id: "lamp_blue",
        kind: "lamp",
        x: 7,
        y: 1,
        rotation: 0,
        color: "blue",
        onTopOf: "desk_1",
      },
    });
    expect(outsideSupport.ok).toBe(false);
    if (!outsideSupport.ok) expect(outsideSupport.code).toBe("STACK_OUT_OF_SUPPORT");

    const invalidStackKind = validateBuildAction(bedroom, [desk], {
      action: "place",
      instanceId: "chair_1",
      placement: {
        id: "chair_1",
        kind: "chair",
        x: 5,
        y: 1,
        rotation: 0,
        color: "brown",
        onTopOf: "desk_1",
      },
    });
    expect(invalidStackKind.ok).toBe(false);
    if (!invalidStackKind.ok) expect(invalidStackKind.code).toBe("CANNOT_STACK");

    const stackedOverlap = validateBuildAction(bedroom, validStack.nextBuild, {
      action: "place",
      instanceId: "lamp_red",
      placement: {
        id: "lamp_red",
        kind: "lamp",
        x: 6,
        y: 1,
        rotation: 0,
        color: "red",
        onTopOf: "desk_1",
      },
    });
    expect(stackedOverlap.ok).toBe(false);
    if (!stackedOverlap.ok) expect(stackedOverlap.code).toBe("OVERLAP");

    const removeSupport = validateBuildAction(bedroom, validStack.nextBuild, {
      action: "remove",
      instanceId: "desk_1",
    });
    expect(removeSupport.ok).toBe(false);
    if (!removeSupport.ok) expect(removeSupport.code).toBe("HAS_STACKED_ITEM");

    const rotateSupportBreakingChild = validateBuildAction(bedroom, validStack.nextBuild, {
      action: "rotate",
      instanceId: "desk_1",
      placement: { id: "desk_1", kind: "desk", x: 5, y: 1, rotation: 90 },
    });
    expect(rotateSupportBreakingChild.ok).toBe(false);
    if (!rotateSupportBreakingChild.ok)
      expect(rotateSupportBreakingChild.code).toBe("STACKED_ITEM_OUTSIDE");
  });

  it("enforces tray counts and restores slot on remove", () => {
    const first = validateBuildAction(bedroom, [], {
      action: "place",
      instanceId: "lamp_red_1",
      placement: { id: "lamp_red_1", kind: "lamp", x: 0, y: 1, rotation: 0, color: "red" },
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const second = validateBuildAction(bedroom, first.nextBuild, {
      action: "place",
      instanceId: "lamp_red_2",
      placement: { id: "lamp_red_2", kind: "lamp", x: 0, y: 2, rotation: 0, color: "red" },
    });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.code).toBe("TRAY_EXHAUSTED");

    const removed = validateBuildAction(bedroom, first.nextBuild, {
      action: "remove",
      instanceId: "lamp_red_1",
    });
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;

    const replaced = validateBuildAction(bedroom, removed.nextBuild, {
      action: "place",
      instanceId: "lamp_red_2",
      placement: { id: "lamp_red_2", kind: "lamp", x: 0, y: 2, rotation: 0, color: "red" },
    });
    expect(replaced.ok).toBe(true);
  });
});
