import { describe, expect, it } from "vitest";
import { computeRelations, describeRelation } from "../index.js";
import type { Fixture, Placement } from "../types.js";

describe("computeRelations & describeRelation", () => {
  const baseFixtures: Fixture[] = [];

  it.each([
    {
      name: "leftOf",
      subject: { id: "s", kind: "lamp", x: 1, y: 2, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "bed", x: 3, y: 1, rotation: 0 } as Placement,
      type: "horizontal" as const,
      value: "leftOf" as const,
      phrase: "left of the bed",
    },
    {
      name: "rightOf",
      subject: { id: "s", kind: "lamp", x: 5, y: 2, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "bed", x: 2, y: 1, rotation: 0 } as Placement,
      type: "horizontal" as const,
      value: "rightOf" as const,
      phrase: "right of the bed",
    },
    {
      name: "leftOf (slightly left of wide desk center)",
      subject: { id: "s", kind: "chair", x: 3, y: 3, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "desk", x: 3, y: 2, rotation: 0 } as Placement,
      type: "horizontal" as const,
      value: "leftOf" as const,
      phrase: "left of the desk",
    },
    {
      name: "rightOf (right side of wide table center)",
      subject: { id: "s", kind: "chair", x: 3, y: 3, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "table", x: 2, y: 1, rotation: 0 } as Placement,
      type: "horizontal" as const,
      value: "rightOf" as const,
      phrase: "right of the table",
    },
    {
      name: "alignedH (exact matching center)",
      subject: { id: "s", kind: "desk", x: 2, y: 3, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "table", x: 2, y: 1, rotation: 0 } as Placement,
      type: "horizontal" as const,
      value: "alignedH" as const,
      phrase: "lined up with the table",
    },
    {
      name: "behind (closer to back wall)",
      subject: { id: "s", kind: "chair", x: 3, y: 1, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "desk", x: 3, y: 2, rotation: 0 } as Placement,
      type: "depth" as const,
      value: "behind" as const,
      phrase: "behind the desk",
    },
    {
      name: "inFrontOf (closer to door)",
      subject: { id: "s", kind: "chair", x: 3, y: 3, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "desk", x: 3, y: 2, rotation: 0 } as Placement,
      type: "depth" as const,
      value: "inFrontOf" as const,
      phrase: "in front of the desk",
    },
    {
      name: "alignedV (same row)",
      subject: { id: "s", kind: "lamp", x: 1, y: 2, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "plant", x: 3, y: 2, rotation: 0 } as Placement,
      type: "depth" as const,
      value: "alignedV" as const,
      phrase: "in the same row as the plant",
    },
    {
      name: "adjacent touching edge",
      subject: { id: "s", kind: "lamp", x: 0, y: 1, rotation: 0 } as Placement,
      anchor: { id: "a", kind: "bed", x: 1, y: 1, rotation: 0 } as Placement,
      type: "adjacent" as const,
      value: "yes" as const,
      phrase: "next to the bed",
    },
    {
      name: "support onTopOf",
      subject: { id: "s", kind: "lamp", x: 2, y: 1, rotation: 0, onTopOf: "a" } as Placement,
      anchor: { id: "a", kind: "desk", x: 2, y: 1, rotation: 0 } as Placement,
      type: "support" as const,
      value: "yes" as const,
      phrase: "on top of the desk",
    },
  ])("computes $name cleanly", ({ subject, anchor, type, value, phrase }) => {
    const relations = computeRelations([subject, anchor], baseFixtures);
    const rel = relations.find(
      (r) => r.subjectId === subject.id && r.referenceId === anchor.id && r.type === type,
    );
    expect(rel).toBeDefined();
    expect(rel?.value).toBe(value);
    expect(describeRelation(rel!)).toBe(phrase);
  });

  it("detects horizontal 'between' relation across two anchors", () => {
    const placements: Placement[] = [
      { id: "fridge_1", kind: "fridge", x: 1, y: 1, rotation: 0 },
      { id: "sink_1", kind: "sink", x: 3, y: 1, rotation: 0 },
      { id: "stove_1", kind: "stove", x: 6, y: 1, rotation: 0 },
    ];
    const relations = computeRelations(placements, baseFixtures);
    const between = relations.find((r) => r.subjectId === "sink_1" && r.type === "between");
    expect(between).toBeDefined();
    expect(describeRelation(between!)).toBe("between the fridge and the stove");
  });

  it("detects depth 'between' relation between a fixture and an object", () => {
    const placements: Placement[] = [
      { id: "table_1", kind: "table", x: 3, y: 2, rotation: 0 },
      { id: "chair_1", kind: "chair", x: 3, y: 5, rotation: 0 },
    ];
    const fixtures: Fixture[] = [{ id: "window_1", kind: "window", x: 2, y: 0, w: 4, h: 1 }];
    const relations = computeRelations(placements, fixtures);
    const between = relations.find((r) => r.subjectId === "table_1" && r.type === "between");
    expect(between).toBeDefined();
    expect(between?.axis).toBe("depth");
    expect(describeRelation(between!)).toContain("between");
  });

  it("ignores anchors beyond edge distance 3", () => {
    const placements: Placement[] = [
      { id: "plant_a", kind: "plant", x: 0, y: 0, rotation: 0 },
      { id: "plant_b", kind: "plant", x: 8, y: 6, rotation: 0 },
    ];
    expect(computeRelations(placements, [])).toEqual([]);
  });
});
