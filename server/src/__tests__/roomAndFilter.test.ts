import { getSceneById } from "@bb/shared";
import { describe, expect, it } from "vitest";
import { buildStateFor, publicStateFor } from "../game/roleFilter.js";
import { DEFAULT_IDLE_ROOM_TTL_MS, RoomManager } from "../rooms/roomManager.js";

const bedroom = getSceneById("bedroom_a2")!;

describe("RoomManager", () => {
  it("creates rooms with 4 unambiguous uppercase letters and assigns host as describer", () => {
    const manager = new RoomManager();
    const created = manager.createRoom("Alice", "sock-1");
    expect(created.room.roomCode).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(created.player.isHost).toBe(true);
    expect(created.player.role).toBe("describer");
    expect(created.player.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it("allows max 2 players and puts 3rd+ connections in spectator mode", () => {
    const manager = new RoomManager();
    const { room } = manager.createRoom("Alice", "s1");

    const p2 = manager.joinRoom(room.roomCode.toLowerCase(), "Bob", "s2");
    expect(p2.ok).toBe(true);
    if (!p2.ok || p2.isSpectator) throw new Error("expected player 2");
    expect(p2.player.role).toBe("builder");
    expect(p2.player.isHost).toBe(false);

    const spec = manager.joinRoom(room.roomCode, "Teacher", "s3");
    expect(spec.ok).toBe(true);
    if (!spec.ok) throw new Error("expected spectator");
    expect(spec.isSpectator).toBe(true);
    expect(room.players).toHaveLength(2);
    expect(room.spectators).toHaveLength(1);
  });

  it("rejoins existing players and spectators and restores socket mapping", () => {
    const manager = new RoomManager();
    const { room, player: p1 } = manager.createRoom("Alice", "s1");
    const spec = manager.joinRoom(room.roomCode, "Bob", "s2");
    const viewer = manager.joinRoom(room.roomCode, "Teacher", "s3");
    if (!spec.ok || !viewer.ok) throw new Error("join failed");

    manager.unbindSocket("s1");
    const rejoined = manager.rejoinRoom(room.roomCode, p1.id, "s1-new");
    expect(rejoined.ok).toBe(true);
    if (!rejoined.ok || rejoined.isSpectator) throw new Error("expected player");
    expect(rejoined.player.socketId).toBe("s1-new");
    expect(rejoined.player.connected).toBe(true);
    expect(manager.findBySocket("s1-new")?.playerId).toBe(p1.id);

    const bad = manager.rejoinRoom(room.roomCode, "unknown-id", "s9");
    expect(bad.ok).toBe(false);
  });

  it("garbage collects only rooms idle longer than 2 hours", () => {
    const manager = new RoomManager();
    const base = 1_000_000;
    const oldRoom = manager.createRoom("Old", "s1", { now: base }).room;
    const freshRoom = manager.createRoom("Fresh", "s2", {
      now: base + DEFAULT_IDLE_ROOM_TTL_MS,
    }).room;

    const removed = manager.gcIdleRooms(base + DEFAULT_IDLE_ROOM_TTL_MS + 1);
    expect(removed).toEqual([oldRoom.roomCode]);
    expect(manager.getRoom(oldRoom.roomCode)).toBeUndefined();
    expect(manager.getRoom(freshRoom.roomCode)).toBeDefined();
  });
});

describe("publicStateFor role filtering", () => {
  function setupActiveRoom() {
    const manager = new RoomManager();
    const { room, player: describer } = manager.createRoom("Alice", "s1");
    const p2 = manager.joinRoom(room.roomCode, "Bob", "s2");
    const p3 = manager.joinRoom(room.roomCode, "Teacher", "s3");
    if (!p2.ok || p2.isSpectator || !p3.ok || !p3.isSpectator) throw new Error("setup failed");
    room.sceneId = bedroom.id;
    room.phase = "playing";
    room.build = [{ id: "bed_1", kind: "bed", x: 1, y: 1, rotation: 0 }];
    return { room, describerId: describer.id, builderId: p2.playerId, spectatorId: p3.playerId };
  }

  it("never leaks scene.target to the builder before reveal", () => {
    const { room, builderId } = setupActiveRoom();
    for (const phase of ["lobby", "ready", "playing"] as const) {
      room.phase = phase;
      const state = publicStateFor(room, builderId, bedroom);
      expect(state.scene).not.toBeNull();
      expect("target" in state.scene!).toBe(false);
      expect(state.scene!.target).toBeUndefined();
      expect(state.build).toEqual(room.build);
    }
  });

  it("never leaks live build placements to the describer before reveal", () => {
    const { room, describerId } = setupActiveRoom();
    for (const phase of ["lobby", "ready", "playing"] as const) {
      room.phase = phase;
      const state = publicStateFor(room, describerId, bedroom);
      expect(state.scene?.target).toEqual(bedroom.target);
      expect("build" in state).toBe(false);
      expect(state.build).toBeUndefined();
      expect(state.placedCount).toBe(1);
    }

    const buildEvent = buildStateFor(room, "describer");
    expect("placements" in buildEvent).toBe(false);
    expect(buildEvent.placedCount).toBe(1);

    const builderBuildEvent = buildStateFor(room, "builder");
    expect(builderBuildEvent.placements).toEqual(room.build);
  });

  it("hides both target and build from spectators before reveal", () => {
    const { room, spectatorId } = setupActiveRoom();
    const state = publicStateFor(room, spectatorId, bedroom);
    expect(state.you.isSpectator).toBe(true);
    expect("target" in state.scene!).toBe(false);
    expect("build" in state).toBe(false);
    expect(state.placedCount).toBe(1);
  });

  it("exposes both target and build to everyone on reveal, debrief, and ended", () => {
    const { room, describerId, builderId, spectatorId } = setupActiveRoom();
    for (const phase of ["reveal", "debrief", "ended"] as const) {
      room.phase = phase;
      for (const viewerId of [describerId, builderId, spectatorId]) {
        const state = publicStateFor(room, viewerId, bedroom);
        expect(state.scene?.target).toEqual(bedroom.target);
        expect(state.build).toEqual(room.build);
      }
    }
  });
});
