import crypto from "node:crypto";
import {
  SCENES,
  type Debrief,
  type Evidence,
  type MoveEvent,
  type Placement,
  type Role,
  type RoomPhase,
  type ScoreResult,
  type Utterance,
} from "@bb/shared";

// Unambiguous uppercase letters only (no O, I, 0, 1).
const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const ROOM_CODE_LENGTH = 4;
export const DEFAULT_IDLE_ROOM_TTL_MS = 2 * 60 * 60 * 1000;

export interface PlayerRecord {
  id: string;
  name: string;
  socketId: string | null;
  role: Role | null;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  disconnectedAt: number | null;
}

export interface SpectatorRecord {
  id: string;
  name: string;
  socketId: string | null;
}

export interface Room {
  roomCode: string;
  classCode?: string;
  classId?: string;
  phase: RoomPhase;
  roundNo: number;
  sceneId: string | null;
  sceneIndex: number;
  players: PlayerRecord[];
  spectators: SpectatorRecord[];
  build: Placement[];
  utterances: Utterance[];
  moves: MoveEvent[];
  startedAt: number | null;
  endedAt: number | null;
  remainingSec: number | null;
  countdownSec: number | null;
  paused: boolean;
  pauseReason?: string;
  pausedAt: number | null;
  pausedFromPhase: "ready" | "playing" | null;
  lastActivityAt: number;
  roundId: string | null;
  score: ScoreResult | null;
  evidence: Evidence[] | null;
  debrief: Debrief | null;
  utteranceThrottle: Map<string, number[]>;
  persisted: boolean;
  /** Demo rooms cap each round at DEMO_TIME_LIMIT_SEC (BUILD_BRIEF §15). */
  demo: boolean;
}

export type JoinRoomResult =
  | {
      ok: true;
      room: Room;
      playerId: string;
      isSpectator: false;
      player: PlayerRecord;
    }
  | {
      ok: true;
      room: Room;
      playerId: string;
      isSpectator: true;
      spectator: SpectatorRecord;
    }
  | {
      ok: false;
      error: string;
    };

export type RejoinRoomResult =
  | {
      ok: true;
      room: Room;
      playerId: string;
      isSpectator: false;
      player: PlayerRecord;
    }
  | {
      ok: true;
      room: Room;
      playerId: string;
      isSpectator: true;
      spectator: SpectatorRecord;
    }
  | {
      ok: false;
      error: string;
    };

export interface SocketLookup {
  room: Room;
  playerId: string;
  isSpectator: boolean;
}

export function generateRoomCode(
  existing: ReadonlySet<string> | ReadonlyMap<string, unknown>,
): string {
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = "";
    for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
      const idx = crypto.randomInt(0, ROOM_CODE_ALPHABET.length);
      code += ROOM_CODE_ALPHABET[idx] ?? "A";
    }
    if (!existing.has(code)) {
      return code;
    }
  }
  throw new Error("Unable to allocate unique room code");
}

export function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly socketIndex = new Map<
    string,
    { roomCode: string; playerId: string; isSpectator: boolean }
  >();

  get size(): number {
    return this.rooms.size;
  }

  getRoom(roomCode: string): Room | undefined {
    return this.rooms.get(normalizeRoomCode(roomCode));
  }

  listRooms(): Room[] {
    return Array.from(this.rooms.values());
  }

  touch(room: Room, now: number): void {
    room.lastActivityAt = now;
  }

  createRoom(
    name: string,
    socketId: string | null,
    options?: {
      classCode?: string;
      classId?: string;
      now?: number;
      playerId?: string;
      demo?: boolean;
    },
  ): { room: Room; player: PlayerRecord } {
    const now = options?.now ?? Date.now();
    const roomCode = generateRoomCode(this.rooms);
    const playerId = options?.playerId ?? crypto.randomUUID();
    const host: PlayerRecord = {
      id: playerId,
      name: name.trim(),
      socketId,
      role: "describer",
      ready: false,
      connected: socketId !== null,
      isHost: true,
      disconnectedAt: null,
    };

    const room: Room = {
      roomCode,
      classCode: options?.classCode?.trim() || undefined,
      classId: options?.classId,
      phase: "lobby",
      roundNo: 0,
      sceneId: SCENES[0]?.id ?? null,
      sceneIndex: SCENES.length > 0 ? 0 : -1,
      players: [host],
      spectators: [],
      build: [],
      utterances: [],
      moves: [],
      startedAt: null,
      endedAt: null,
      remainingSec: null,
      countdownSec: null,
      paused: false,
      pausedAt: null,
      pausedFromPhase: null,
      lastActivityAt: now,
      roundId: null,
      score: null,
      evidence: null,
      debrief: null,
      utteranceThrottle: new Map(),
      persisted: false,
      demo: options?.demo ?? false,
    };

    this.rooms.set(roomCode, room);
    if (socketId) {
      this.unbindSocket(socketId);
      this.socketIndex.set(socketId, { roomCode, playerId, isSpectator: false });
    }
    return { room, player: host };
  }

  joinRoom(
    roomCodeRaw: string,
    name: string,
    socketId: string | null,
    options?: { classCode?: string; classId?: string; now?: number; playerId?: string },
  ): JoinRoomResult {
    const roomCode = normalizeRoomCode(roomCodeRaw);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: "Room not found" };
    }
    const now = options?.now ?? Date.now();
    room.lastActivityAt = now;

    if (!room.classCode && options?.classCode?.trim()) {
      room.classCode = options.classCode.trim();
    }
    if (!room.classId && options?.classId) {
      room.classId = options.classId;
    }

    const playerId = options?.playerId ?? crypto.randomUUID();
    if (room.players.length < 2) {
      const assignedRole: Role = room.players.some((p) => p.role === "describer")
        ? "builder"
        : "describer";
      const player: PlayerRecord = {
        id: playerId,
        name: name.trim(),
        socketId,
        role: assignedRole,
        ready: false,
        connected: socketId !== null,
        isHost: false,
        disconnectedAt: null,
      };
      room.players.push(player);
      if (socketId) {
        this.unbindSocket(socketId);
        this.socketIndex.set(socketId, { roomCode, playerId, isSpectator: false });
      }
      return { ok: true, room, playerId, isSpectator: false, player };
    }

    const spectator: SpectatorRecord = {
      id: playerId,
      name: name.trim(),
      socketId,
    };
    room.spectators.push(spectator);
    if (socketId) {
      this.unbindSocket(socketId);
      this.socketIndex.set(socketId, { roomCode, playerId, isSpectator: true });
    }
    return { ok: true, room, playerId, isSpectator: true, spectator };
  }

  rejoinRoom(
    roomCodeRaw: string,
    playerId: string,
    socketId: string | null,
    now = Date.now(),
  ): RejoinRoomResult {
    const roomCode = normalizeRoomCode(roomCodeRaw);
    const room = this.rooms.get(roomCode);
    if (!room) {
      return { ok: false, error: "Room not found" };
    }
    room.lastActivityAt = now;

    const player = room.players.find((p) => p.id === playerId);
    if (player) {
      if (player.socketId && player.socketId !== socketId) {
        this.socketIndex.delete(player.socketId);
      }
      player.socketId = socketId;
      player.connected = socketId !== null;
      player.disconnectedAt = null;
      if (socketId) {
        this.unbindSocket(socketId);
        this.socketIndex.set(socketId, { roomCode, playerId, isSpectator: false });
      }
      return { ok: true, room, playerId, isSpectator: false, player };
    }

    const spectator = room.spectators.find((s) => s.id === playerId);
    if (spectator) {
      if (spectator.socketId && spectator.socketId !== socketId) {
        this.socketIndex.delete(spectator.socketId);
      }
      spectator.socketId = socketId;
      if (socketId) {
        this.unbindSocket(socketId);
        this.socketIndex.set(socketId, { roomCode, playerId, isSpectator: true });
      }
      return { ok: true, room, playerId, isSpectator: true, spectator };
    }

    return { ok: false, error: "Player not found in this room" };
  }

  findBySocket(socketId: string): SocketLookup | null {
    const entry = this.socketIndex.get(socketId);
    if (!entry) return null;
    const room = this.rooms.get(entry.roomCode);
    if (!room) {
      this.socketIndex.delete(socketId);
      return null;
    }
    return {
      room,
      playerId: entry.playerId,
      isSpectator: entry.isSpectator,
    };
  }

  unbindSocket(socketId: string): SocketLookup | null {
    const entry = this.socketIndex.get(socketId);
    if (!entry) return null;
    this.socketIndex.delete(socketId);
    const room = this.rooms.get(entry.roomCode);
    if (!room) return null;
    return {
      room,
      playerId: entry.playerId,
      isSpectator: entry.isSpectator,
    };
  }

  deleteRoom(roomCodeRaw: string): boolean {
    const roomCode = normalizeRoomCode(roomCodeRaw);
    const room = this.rooms.get(roomCode);
    if (!room) return false;
    for (const player of room.players) {
      if (player.socketId) this.socketIndex.delete(player.socketId);
    }
    for (const spectator of room.spectators) {
      if (spectator.socketId) this.socketIndex.delete(spectator.socketId);
    }
    return this.rooms.delete(roomCode);
  }

  gcIdleRooms(now = Date.now(), maxIdleMs = DEFAULT_IDLE_ROOM_TTL_MS): string[] {
    const removed: string[] = [];
    for (const [roomCode, room] of this.rooms.entries()) {
      if (now - room.lastActivityAt > maxIdleMs) {
        this.deleteRoom(roomCode);
        removed.push(roomCode);
      }
    }
    return removed;
  }
}
