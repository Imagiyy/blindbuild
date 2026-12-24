import { describe, expect, it } from "vitest";
import { BuildActionPayloadSchema, SCENES } from "@bb/shared";

describe("server smoke test", () => {
  it("imports @bb/shared and validates event payloads", () => {
    expect(SCENES.some((s) => s.id === "bedroom_a2")).toBe(true);
    const parsed = BuildActionPayloadSchema.safeParse({
      action: "place",
      instanceId: "lamp_red",
      placement: { id: "lamp_red", kind: "lamp", x: 0, y: 1, rotation: 0, color: "red" },
    });
    expect(parsed.success).toBe(true);
  });
});
