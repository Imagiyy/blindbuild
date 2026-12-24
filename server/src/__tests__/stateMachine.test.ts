import { SCENES, getSceneById } from "@bb/shared";
import { describe, expect, it } from "vitest";
import { buildTemplateDebrief } from "../game/debriefAdapter.js";
import { reduceRoom } from "../game/stateMachine.js";
import { RoomManager } from "../rooms/roomManager.js";

const tutorial = getSceneById("tutorial")!;
const bedroom = getSceneById("bedroom_a2")!;

function createTwoPlayerRoom() {
  const manager = new RoomManager();
  const { room, player: host } = manager.createRoom("Alice", "s1", { now: 0 });
  const join = manager.joinRoom(room.roomCode, "Bob", "s2", { now: 1 });
  if (!join.ok || join.isSpectator) throw new Error("join failed");
  return { room, hostId: host.id, builderId: join.playerId };
}

describe("stateMachine reducer", () => {
  it("transitions lobby -> ready -> countdown(3s) -> playing -> reveal -> debrief -> ready with role swap", () => {
    const { room: initial, hostId, builderId } = createTwoPlayerRoom();

    // Non-host cannot select scene.
    const badSelect = reduceRoom(initial, {
      type: "SELECT_SCENE",
      playerId: builderId,
      scene: tutorial,
      sceneIndex: 0,
      now: 10,
    });
    expect(badSelect.room.phase).toBe("lobby");
    expect(badSelect.effects).toEqual([
      expect.objectContaining({ type: "ERROR", playerId: builderId, code: "NOT_HOST" }),
    ]);

    // Host selects tutorial -> ready.
    const r1 = reduceRoom(initial, {
      type: "SELECT_SCENE",
      playerId: hostId,
      scene: tutorial,
      sceneIndex: 0,
      now: 20,
    });
    expect(r1.room.phase).toBe("ready");
    expect(r1.room.sceneId).toBe("tutorial");

    // Both ready -> starts 3s countdown.
    const r2 = reduceRoom(r1.room, { type: "SET_READY", playerId: hostId, now: 30 });
    expect(r2.room.countdownSec).toBeNull();
    const r3 = reduceRoom(r2.room, { type: "SET_READY", playerId: builderId, now: 40 });
    expect(r3.room.countdownSec).toBe(3);
    expect(r3.effects).toContainEqual({ type: "EMIT_COUNTDOWN", secondsLeft: 3 });
    expect(r3.effects).toContainEqual({ type: "START_COUNTDOWN_TIMER" });

    // Countdown 3 -> 2 -> 1 -> 0 (playing).
    const c2 = reduceRoom(r3.room, { type: "COUNTDOWN_TICK", now: 1040 });
    expect(c2.room.countdownSec).toBe(2);
    const c1 = reduceRoom(c2.room, { type: "COUNTDOWN_TICK", now: 2040 });
    expect(c1.room.countdownSec).toBe(1);
    const c0 = reduceRoom(c1.room, { type: "COUNTDOWN_TICK", now: 3040 });
    expect(c0.room.phase).toBe("playing");
    expect(c0.room.roundNo).toBe(1);
    expect(c0.room.startedAt).toBe(3040);
    expect(c0.effects).toContainEqual({ type: "START_TICK_TIMER" });

    // Builder places bed; server stamps t = now - startedAt.
    c0.room.remainingSec = tutorial.timeLimitSec;
    const placed = reduceRoom(c0.room, {
      type: "BUILD_ACTION",
      playerId: builderId,
      scene: tutorial,
      action: "place",
      instanceId: "bed_1",
      placement: { id: "bed_1", kind: "bed", x: 1, y: 1, rotation: 0 },
      now: 5040,
    });
    expect(placed.room.build).toHaveLength(1);
    expect(placed.room.moves[0]?.t).toBe(2000);

    // Describer cannot mark done or build.
    const badBuild = reduceRoom(placed.room, {
      type: "BUILD_ACTION",
      playerId: hostId,
      scene: tutorial,
      action: "remove",
      instanceId: "bed_1",
      now: 5100,
    });
    expect(badBuild.effects[0]).toMatchObject({ type: "ERROR", code: "NOT_BUILDER" });
    const badDone = reduceRoom(placed.room, { type: "DONE", playerId: hostId, now: 5200 });
    expect(badDone.effects[0]).toMatchObject({ type: "ERROR", code: "NOT_BUILDER" });

    // Builder ends round -> reveal.
    const revealed = reduceRoom(placed.room, { type: "DONE", playerId: builderId, now: 6040 });
    expect(revealed.room.phase).toBe("reveal");
    expect(revealed.effects).toContainEqual({ type: "TRIGGER_REVEAL" });

    // Debrief ready -> debrief.
    const debrief = buildTemplateDebrief({
      score: {
        total: 50,
        positionScore: 50,
        relationScore: 50,
        perObject: [],
        errors: [],
        stars: 1,
      },
      evidence: [],
      vocabFocus: tutorial.vocabFocus,
      level: tutorial.level,
      describerName: "Alice",
      builderName: "Bob",
      viHints: false,
    });
    const debated = reduceRoom(revealed.room, {
      type: "DEBRIEF_READY",
      debrief,
      evidence: [],
      roundId: "round-1",
      now: 7000,
    });
    expect(debated.room.phase).toBe("debrief");

    // Next round swaps roles and advances scene.
    const nextRound = reduceRoom(debated.room, { type: "NEXT_ROUND", scenes: SCENES, now: 8000 });
    expect(nextRound.room.phase).toBe("ready");
    expect(nextRound.room.sceneId).toBe(SCENES[1]!.id);
    expect(nextRound.room.players.find((p) => p.id === hostId)?.role).toBe("builder");
    expect(nextRound.room.players.find((p) => p.id === builderId)?.role).toBe("describer");
    expect(nextRound.room.players.every((p) => !p.ready)).toBe(true);
  });

  it("pauses on disconnect during playing, resumes on rejoin, and ends round on pause timeout", () => {
    const { room: initial, hostId, builderId } = createTwoPlayerRoom();
    let state = reduceRoom(initial, {
      type: "SELECT_SCENE",
      playerId: hostId,
      scene: bedroom,
      sceneIndex: 1,
      now: 0,
    }).room;
    state = reduceRoom(state, { type: "SET_READY", playerId: hostId, now: 1 }).room;
    state = reduceRoom(state, { type: "SET_READY", playerId: builderId, now: 2 }).room;
    state = reduceRoom(state, { type: "COUNTDOWN_TICK", now: 1000 }).room;
    state = reduceRoom(state, { type: "COUNTDOWN_TICK", now: 2000 }).room;
    state = reduceRoom(state, { type: "COUNTDOWN_TICK", now: 3000 }).room;
    state.remainingSec = 10;

    // Disconnect pauses and stops tick.
    const paused = reduceRoom(state, { type: "PLAYER_DISCONNECTED", playerId: hostId, now: 4000 });
    expect(paused.room.paused).toBe(true);
    expect(paused.effects).toContainEqual({ type: "STOP_TICK_TIMER" });
    expect(paused.effects).toContainEqual({ type: "START_PAUSE_TIMER" });

    // Ticks do not decrement while paused.
    const ignoredTick = reduceRoom(paused.room, { type: "TICK", scene: bedroom, now: 5000 });
    expect(ignoredTick.room.remainingSec).toBe(10);

    // Rejoin resumes tick.
    const resumed = reduceRoom(paused.room, {
      type: "PLAYER_REJOINED",
      playerId: hostId,
      now: 6000,
    });
    expect(resumed.room.paused).toBe(false);
    expect(resumed.effects).toContainEqual({ type: "STOP_PAUSE_TIMER" });
    expect(resumed.effects).toContainEqual({ type: "START_TICK_TIMER" });

    // Disconnect again and time out -> enters reveal as-is.
    const pausedAgain = reduceRoom(resumed.room, {
      type: "PLAYER_DISCONNECTED",
      playerId: builderId,
      now: 7000,
    });
    const timedOut = reduceRoom(pausedAgain.room, { type: "PAUSE_TIMEOUT", now: 67_000 });
    expect(timedOut.room.phase).toBe("reveal");
    expect(timedOut.room.paused).toBe(false);
    expect(timedOut.effects).toContainEqual({ type: "TRIGGER_REVEAL" });
  });

  it("cancels countdown on disconnect during ready and ends round when tick hits zero", () => {
    const { room: initial, hostId, builderId } = createTwoPlayerRoom();
    let state = reduceRoom(initial, {
      type: "SELECT_SCENE",
      playerId: hostId,
      scene: tutorial,
      sceneIndex: 0,
      now: 0,
    }).room;
    state = reduceRoom(state, { type: "SET_READY", playerId: hostId, now: 1 }).room;
    state = reduceRoom(state, { type: "SET_READY", playerId: builderId, now: 2 }).room;

    const cancelled = reduceRoom(state, {
      type: "PLAYER_DISCONNECTED",
      playerId: builderId,
      now: 3,
    });
    expect(cancelled.room.countdownSec).toBeNull();
    expect(cancelled.room.paused).toBe(true);
    expect(cancelled.effects).toContainEqual({ type: "EMIT_COUNTDOWN", secondsLeft: 0 });

    const rejoined = reduceRoom(cancelled.room, {
      type: "PLAYER_REJOINED",
      playerId: builderId,
      now: 4,
    });
    expect(rejoined.room.paused).toBe(false);

    // Move to playing with 1 second left and tick to 0 -> reveal.
    rejoined.room.phase = "playing";
    rejoined.room.remainingSec = 1;
    const ended = reduceRoom(rejoined.room, { type: "TICK", scene: tutorial, now: 5000 });
    expect(ended.room.phase).toBe("reveal");
    expect(ended.room.remainingSec).toBe(0);
    expect(ended.effects).toContainEqual({ type: "TRIGGER_REVEAL" });
  });
});
