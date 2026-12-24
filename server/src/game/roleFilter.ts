import type {
  BuildStatePayload,
  PlayerSummary,
  Role,
  RoomSceneView,
  RoomStatePayload,
  Scene,
} from "@bb/shared";
import type { Room } from "../rooms/roomManager.js";

function toSceneView(scene: Scene, includeTarget: boolean): RoomSceneView {
  const view: RoomSceneView = {
    id: scene.id,
    title: scene.title,
    theme: scene.theme,
    level: scene.level,
    grid: { cols: scene.grid.cols, rows: scene.grid.rows },
    fixtures: scene.fixtures,
    tray: scene.tray,
    vocabFocus: scene.vocabFocus,
    timeLimitSec: scene.timeLimitSec,
  };
  if (scene.hintsVi) {
    view.hintsVi = scene.hintsVi;
  }
  if (includeTarget) {
    view.target = scene.target;
  }
  return view;
}

/**
 * Single authoritative role-filtering function for `room:state`.
 * - Builder NEVER receives `scene.target` before reveal/debrief/ended.
 * - Describer NEVER receives `build` placements before reveal/debrief/ended (only `placedCount`).
 * - Spectators receive neither `target` nor `build` until reveal/debrief/ended.
 */
export function publicStateFor(
  room: Room,
  playerId: string,
  scene: Scene | null,
): RoomStatePayload {
  const player = room.players.find((p) => p.id === playerId);
  const isSpectator = !player;
  const role: Role | null = player?.role ?? null;
  const isHost = player?.isHost ?? false;

  const isRevealOrLater =
    room.phase === "reveal" || room.phase === "debrief" || room.phase === "ended";

  const includeTarget = isRevealOrLater || role === "describer";
  const includeBuild = isRevealOrLater || role === "builder";

  const players: PlayerSummary[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    role: p.role,
    ready: p.ready,
    connected: p.connected,
    isHost: p.isHost,
  }));

  const state: RoomStatePayload = {
    roomCode: room.roomCode,
    phase: room.phase,
    roundNo: room.roundNo,
    you: {
      playerId,
      role,
      isHost,
      isSpectator,
    },
    players,
    spectatorCount: room.spectators.length,
    scene: scene ? toSceneView(scene, includeTarget) : null,
    remainingSec: room.remainingSec,
    paused: room.paused,
    placedCount: room.build.length,
  };

  if (room.classCode) {
    state.classCode = room.classCode;
  }
  if (room.pauseReason) {
    state.pauseReason = room.pauseReason;
  }
  if (room.roundId) {
    state.roundId = room.roundId;
  }
  if (room.demo) {
    state.demo = true;
  }
  if (includeBuild) {
    state.build = room.build;
  }

  return state;
}

export function buildStateFor(room: Room, role: Role | null): BuildStatePayload {
  const isRevealOrLater =
    room.phase === "reveal" || room.phase === "debrief" || room.phase === "ended";
  const payload: BuildStatePayload = {
    placedCount: room.build.length,
  };
  if (isRevealOrLater || role === "builder") {
    payload.placements = room.build;
  }
  return payload;
}
