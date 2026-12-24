import { describe, expect, it } from "vitest";
import {
  CATALOG_LIST,
  CLIENT_EVENTS,
  RoomCreatePayloadSchema,
  RoomJoinPayloadSchema,
  SCENES,
  validateScene,
} from "../index.js";

describe("shared contract v1", () => {
  it("loads and validates all starter scenes", () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(2);
    for (const scene of SCENES) {
      expect(validateScene(scene)).toEqual({ ok: true, errors: [] });
    }
  });

  it("includes the full initial object catalog", () => {
    expect(CATALOG_LIST.length).toBeGreaterThanOrEqual(30);
  });

  it("validates socket payloads via zod schemas", () => {
    expect(CLIENT_EVENTS.ROOM_CREATE).toBe("room:create");
    expect(RoomCreatePayloadSchema.parse({ name: "  Ana  " })).toEqual({ name: "Ana" });
    expect(RoomJoinPayloadSchema.parse({ roomCode: "abcd", name: "Minh" })).toEqual({
      roomCode: "ABCD",
      name: "Minh",
    });
  });
});
