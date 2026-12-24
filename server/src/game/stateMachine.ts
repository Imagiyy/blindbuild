import crypto from "node:crypto";
import type { Debrief, Evidence, MoveEvent, Placement, Role, Scene } from "@bb/shared";
import type { PlayerRecord, Room } from "../rooms/roomManager.js";
import { validateBuildAction } from "./buildValidation.js";

export const COUNTDOWN_SECONDS = 3;
export const PAUSE_TIMEOUT_MS = 60_000;

export type GameEvent =
  | { type: "PLAYER_JOINED"; playerId: string; now: number }
  | { type: "SELECT_SCENE"; playerId: string; scene: Scene; sceneIndex: number; now: number }
  | { type: "SET_READY"; playerId: string; now: number }
  | { type: "COUNTDOWN_TICK"; now: number }
  | { type: "TICK"; scene: Scene; now: number }
  | {
      type: "BUILD_ACTION";
      playerId: string;
      scene: Scene;
      action: MoveEvent["action"];
      instanceId: string;
      placement?: Placement;
      now: number;
    }
  | { type: "DONE"; playerId: string; now: number }
  | { type: "DEBRIEF_READY"; debrief: Debrief; evidence: Evidence[]; roundId: string; now: number }
  | { type: "NEXT_ROUND"; scenes: readonly Scene[]; now: number }
  | { type: "PLAYER_DISCONNECTED"; playerId: string; now: number }
  | { type: "PLAYER_REJOINED"; playerId: string; now: number }
  | { type: "PAUSE_TIMEOUT"; now: number }
  | { type: "END_GAME"; now: number };

export type GameEffect =
  | { type: "BROADCAST_STATE" }
  | { type: "EMIT_COUNTDOWN"; secondsLeft: number }
  | { type: "EMIT_TICK"; remainingSec: number }
  | { type: "EMIT_BUILD_STATE" }
  | { type: "TRIGGER_REVEAL" }
  | { type: "START_COUNTDOWN_TIMER" }
  | { type: "STOP_COUNTDOWN_TIMER" }
  | { type: "START_TICK_TIMER" }
  | { type: "STOP_TICK_TIMER" }
  | { type: "START_PAUSE_TIMER" }
  | { type: "STOP_PAUSE_TIMER" }
  | { type: "ERROR"; playerId: string; code: string; message: string };

export interface TransitionResult {
  room: Room;
  effects: GameEffect[];
}

function cloneRoom(
  room: Room,
  players: PlayerRecord[] = room.players.map((p) => ({ ...p })),
): Room {
  return {
    ...room,
    players,
    spectators: room.spectators.map((s) => ({ ...s })),
    build: room.build.map((p) => ({ ...p })),
    utterances: [...room.utterances],
    moves: [...room.moves],
  };
}

function swapRole(role: Role | null): Role | null {
  if (role === "describer") return "builder";
  if (role === "builder") return "describer";
  return null;
}

function errorResult(
  room: Room,
  playerId: string,
  code: string,
  message: string,
): TransitionResult {
  return { room, effects: [{ type: "ERROR", playerId, code, message }] };
}

function enterReveal(room: Room, now: number, extraEffects: GameEffect[] = []): TransitionResult {
  const next = cloneRoom(room);
  next.phase = "reveal";
  next.endedAt = now;
  next.countdownSec = null;
  next.paused = false;
  next.pauseReason = undefined;
  next.pausedAt = null;
  next.pausedFromPhase = null;
  next.lastActivityAt = now;

  return {
    room: next,
    effects: [
      { type: "STOP_COUNTDOWN_TIMER" },
      { type: "STOP_TICK_TIMER" },
      { type: "STOP_PAUSE_TIMER" },
      ...extraEffects,
      { type: "TRIGGER_REVEAL" },
      { type: "BROADCAST_STATE" },
    ],
  };
}

export function reduceRoom(room: Room, event: GameEvent): TransitionResult {
  switch (event.type) {
    case "PLAYER_JOINED": {
      const next = cloneRoom(room);
      next.lastActivityAt = event.now;
      if (next.phase === "lobby" && next.players.length === 2 && next.sceneId !== null) {
        next.phase = "ready";
      }
      return { room: next, effects: [{ type: "BROADCAST_STATE" }] };
    }

    case "SELECT_SCENE": {
      const player = room.players.find((p) => p.id === event.playerId);
      if (!player?.isHost) {
        return errorResult(room, event.playerId, "NOT_HOST", "Only the host can select a scene");
      }
      const canSelect =
        room.phase === "lobby" || (room.phase === "ready" && room.countdownSec === null);
      if (!canSelect) {
        return errorResult(
          room,
          event.playerId,
          "INVALID_PHASE",
          "Scenes can only be selected before the countdown starts",
        );
      }

      const nextPlayers = room.players.map((p) => ({ ...p, ready: false }));
      const next = cloneRoom(room, nextPlayers);
      next.sceneId = event.scene.id;
      next.sceneIndex = event.sceneIndex;
      next.remainingSec = null;
      next.lastActivityAt = event.now;
      if (next.players.length === 2) {
        next.phase = "ready";
      }
      return { room: next, effects: [{ type: "BROADCAST_STATE" }] };
    }

    case "SET_READY": {
      if (room.phase !== "ready") {
        return errorResult(room, event.playerId, "INVALID_PHASE", "Room is not ready to start");
      }
      if (room.paused) {
        return errorResult(room, event.playerId, "ROOM_PAUSED", "Waiting for partner to reconnect");
      }
      if (!room.sceneId || room.players.length < 2) {
        return errorResult(
          room,
          event.playerId,
          "NOT_READY",
          "Two players and a selected scene are required",
        );
      }
      const target = room.players.find((p) => p.id === event.playerId);
      if (!target) {
        return errorResult(room, event.playerId, "NOT_PLAYER", "Only players can ready up");
      }

      const nextPlayers = room.players.map((p) =>
        p.id === event.playerId ? { ...p, ready: true } : { ...p },
      );
      const next = cloneRoom(room, nextPlayers);
      next.lastActivityAt = event.now;
      const allReady = nextPlayers.length === 2 && nextPlayers.every((p) => p.ready && p.connected);
      const effects: GameEffect[] = [{ type: "BROADCAST_STATE" }];

      if (allReady && room.countdownSec === null) {
        next.countdownSec = COUNTDOWN_SECONDS;
        effects.push({ type: "EMIT_COUNTDOWN", secondsLeft: COUNTDOWN_SECONDS });
        effects.push({ type: "START_COUNTDOWN_TIMER" });
      }
      return { room: next, effects };
    }

    case "COUNTDOWN_TICK": {
      if (room.phase !== "ready" || room.paused || room.countdownSec === null) {
        return { room, effects: [{ type: "STOP_COUNTDOWN_TIMER" }] };
      }

      const remaining = room.countdownSec - 1;
      const next = cloneRoom(room);
      next.lastActivityAt = event.now;

      if (remaining > 0) {
        next.countdownSec = remaining;
        return { room: next, effects: [{ type: "EMIT_COUNTDOWN", secondsLeft: remaining }] };
      }

      // Countdown hit 0 -> transition to playing.
      // remainingSec is filled by the caller when scene is available via room.remainingSec ?? 0;
      // initialize cleanly here and let controller pass scene duration before starting tick timer.
      next.countdownSec = null;
      next.phase = "playing";
      next.roundNo = room.roundNo + 1;
      next.startedAt = event.now;
      next.endedAt = null;
      next.build = [];
      next.utterances = [];
      next.moves = [];
      next.score = null;
      next.evidence = null;
      next.debrief = null;
      next.roundId = null;
      next.persisted = false;

      const effects: GameEffect[] = [
        { type: "STOP_COUNTDOWN_TIMER" },
        { type: "EMIT_COUNTDOWN", secondsLeft: 0 },
        { type: "BROADCAST_STATE" },
        { type: "START_TICK_TIMER" },
      ];
      if (next.remainingSec !== null) {
        effects.push({ type: "EMIT_TICK", remainingSec: next.remainingSec });
      }
      return { room: next, effects };
    }

    case "TICK": {
      if (room.phase !== "playing" || room.paused) {
        return { room, effects: [] };
      }
      const currentRemaining = room.remainingSec ?? event.scene.timeLimitSec;
      const nextRemaining = Math.max(0, currentRemaining - 1);
      const next = cloneRoom(room);
      next.remainingSec = nextRemaining;
      next.lastActivityAt = event.now;

      if (nextRemaining === 0) {
        return enterReveal(next, event.now, [{ type: "EMIT_TICK", remainingSec: 0 }]);
      }
      return {
        room: next,
        effects: [{ type: "EMIT_TICK", remainingSec: nextRemaining }],
      };
    }

    case "BUILD_ACTION": {
      if (room.phase !== "playing") {
        return errorResult(room, event.playerId, "INVALID_PHASE", "Round is not active");
      }
      if (room.paused) {
        return errorResult(room, event.playerId, "ROOM_PAUSED", "Round is paused");
      }
      const player = room.players.find((p) => p.id === event.playerId);
      if (!player || player.role !== "builder") {
        return errorResult(
          room,
          event.playerId,
          "NOT_BUILDER",
          "Only the builder can modify the room",
        );
      }

      const validation = validateBuildAction(event.scene, room.build, {
        action: event.action,
        instanceId: event.instanceId,
        placement: event.placement,
      });
      if (!validation.ok) {
        return errorResult(room, event.playerId, validation.code, validation.message);
      }

      const next = cloneRoom(room);
      next.build = validation.nextBuild;
      next.lastActivityAt = event.now;
      const move: MoveEvent = {
        id: crypto.randomUUID(),
        playerId: event.playerId,
        action: event.action,
        placement: validation.appliedPlacement,
        instanceId: event.instanceId,
        t: next.startedAt !== null ? Math.max(0, event.now - next.startedAt) : 0,
      };
      next.moves.push(move);
      return { room: next, effects: [{ type: "EMIT_BUILD_STATE" }] };
    }

    case "DONE": {
      if (room.phase !== "playing") {
        return errorResult(room, event.playerId, "INVALID_PHASE", "Round is not active");
      }
      if (room.paused) {
        return errorResult(room, event.playerId, "ROOM_PAUSED", "Round is paused");
      }
      const player = room.players.find((p) => p.id === event.playerId);
      if (!player || player.role !== "builder") {
        return errorResult(
          room,
          event.playerId,
          "NOT_BUILDER",
          "Only the builder can finish the round",
        );
      }
      return enterReveal(room, event.now);
    }

    case "DEBRIEF_READY": {
      if (room.phase !== "reveal") {
        return { room, effects: [] };
      }
      const next = cloneRoom(room);
      next.phase = "debrief";
      next.debrief = event.debrief;
      next.evidence = event.evidence;
      next.roundId = event.roundId;
      next.lastActivityAt = event.now;
      return { room: next, effects: [{ type: "BROADCAST_STATE" }] };
    }

    case "NEXT_ROUND": {
      if (room.phase !== "debrief") {
        return { room, effects: [] };
      }
      if (event.scenes.length === 0) {
        return { room, effects: [] };
      }

      const nextPlayers = room.players.map((p) => ({
        ...p,
        role: swapRole(p.role),
        ready: false,
      }));
      const nextSceneIndex = (room.sceneIndex + 1) % event.scenes.length;
      const nextScene = event.scenes[nextSceneIndex];
      if (!nextScene) {
        return { room, effects: [] };
      }

      const next = cloneRoom(room, nextPlayers);
      next.phase = nextPlayers.length === 2 ? "ready" : "lobby";
      next.sceneIndex = nextSceneIndex;
      next.sceneId = nextScene.id;
      next.build = [];
      next.utterances = [];
      next.moves = [];
      next.startedAt = null;
      next.endedAt = null;
      next.remainingSec = null;
      next.countdownSec = null;
      next.paused = false;
      next.pauseReason = undefined;
      next.pausedAt = null;
      next.pausedFromPhase = null;
      next.roundId = null;
      next.score = null;
      next.evidence = null;
      next.debrief = null;
      next.persisted = false;
      next.lastActivityAt = event.now;

      return {
        room: next,
        effects: [
          { type: "STOP_COUNTDOWN_TIMER" },
          { type: "STOP_TICK_TIMER" },
          { type: "STOP_PAUSE_TIMER" },
          { type: "BROADCAST_STATE" },
        ],
      };
    }

    case "PLAYER_DISCONNECTED": {
      const idx = room.players.findIndex((p) => p.id === event.playerId);
      if (idx === -1) {
        return { room, effects: [] };
      }
      const nextPlayers = room.players.map((p) =>
        p.id === event.playerId
          ? { ...p, connected: false, socketId: null, disconnectedAt: event.now, ready: false }
          : { ...p },
      );
      const next = cloneRoom(room, nextPlayers);
      next.lastActivityAt = event.now;
      const effects: GameEffect[] = [];

      if (room.phase === "playing" && !room.paused) {
        next.paused = true;
        next.pausedAt = event.now;
        next.pausedFromPhase = "playing";
        next.pauseReason = "Waiting for partner to reconnect...";
        effects.push({ type: "STOP_TICK_TIMER" });
        effects.push({ type: "START_PAUSE_TIMER" });
      } else if (room.phase === "ready" && room.countdownSec !== null) {
        next.countdownSec = null;
        next.paused = true;
        next.pausedAt = event.now;
        next.pausedFromPhase = "ready";
        next.pauseReason = "Waiting for partner to reconnect...";
        effects.push({ type: "STOP_COUNTDOWN_TIMER" });
        effects.push({ type: "EMIT_COUNTDOWN", secondsLeft: 0 });
        effects.push({ type: "START_PAUSE_TIMER" });
      }

      effects.push({ type: "BROADCAST_STATE" });
      return { room: next, effects };
    }

    case "PLAYER_REJOINED": {
      const idx = room.players.findIndex((p) => p.id === event.playerId);
      if (idx === -1) {
        return { room, effects: [] };
      }
      const nextPlayers = room.players.map((p) =>
        p.id === event.playerId ? { ...p, connected: true, disconnectedAt: null } : { ...p },
      );
      const next = cloneRoom(room, nextPlayers);
      next.lastActivityAt = event.now;
      const effects: GameEffect[] = [];

      const everyoneConnected = nextPlayers.every((p) => p.connected);
      if (room.paused && everyoneConnected) {
        const resumePhase = room.pausedFromPhase;
        next.paused = false;
        next.pausedAt = null;
        next.pausedFromPhase = null;
        next.pauseReason = undefined;
        effects.push({ type: "STOP_PAUSE_TIMER" });
        if (resumePhase === "playing" && next.phase === "playing") {
          effects.push({ type: "START_TICK_TIMER" });
        }
      }

      effects.push({ type: "BROADCAST_STATE" });
      return { room: next, effects };
    }

    case "PAUSE_TIMEOUT": {
      if (!room.paused) {
        return { room, effects: [{ type: "STOP_PAUSE_TIMER" }] };
      }
      if (room.phase === "playing") {
        return enterReveal(room, event.now);
      }
      const next = cloneRoom(room);
      next.paused = false;
      next.pausedAt = null;
      next.pausedFromPhase = null;
      next.pauseReason = undefined;
      next.lastActivityAt = event.now;
      return {
        room: next,
        effects: [{ type: "STOP_PAUSE_TIMER" }, { type: "BROADCAST_STATE" }],
      };
    }

    case "END_GAME": {
      const next = cloneRoom(room);
      next.phase = "ended";
      next.paused = false;
      next.pausedAt = null;
      next.pausedFromPhase = null;
      next.pauseReason = undefined;
      next.countdownSec = null;
      next.lastActivityAt = event.now;
      return {
        room: next,
        effects: [
          { type: "STOP_COUNTDOWN_TIMER" },
          { type: "STOP_TICK_TIMER" },
          { type: "STOP_PAUSE_TIMER" },
          { type: "BROADCAST_STATE" },
        ],
      };
    }
  }
}
