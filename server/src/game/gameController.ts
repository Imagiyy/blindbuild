import crypto from "node:crypto";
import {
  SCENES,
  SERVER_EVENTS,
  getSceneById,
  type BuildActionPayload,
  type ChatUtterancePayload,
  type ClientToServerEvents,
  type RoomCreateAck,
  type RoomCreatePayload,
  type RoomJoinAck,
  type RoomJoinPayload,
  type RoomRejoinPayload,
  type RoundRecord,
  type RtcSignalPayload,
  type SurveySubmitAck,
  type SurveySubmitPayload,
  type Scene,
  type ServerToClientEvents,
  type Utterance,
} from "@bb/shared";
import type { Server, Socket } from "socket.io";
import { insertSurvey, markDemoRound } from "../db/playtest.js";
import type { Repository } from "../db/sqlite.js";
import { DEFAULT_IDLE_ROOM_TTL_MS, RoomManager, type Room } from "../rooms/roomManager.js";
import {
  DEFAULT_DEBRIEF_TIMEOUT_MS,
  generateDebriefWithFallback,
  type DebriefProvider,
} from "./debriefAdapter.js";
import { buildStateFor, publicStateFor } from "./roleFilter.js";
import { attribute, scoreBuild } from "./scoringAdapter.js";
import { PAUSE_TIMEOUT_MS, reduceRoom, type GameEffect, type GameEvent } from "./stateMachine.js";
import { shouldAllowInterim } from "./utteranceThrottle.js";

type TypedIO = Server<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export const DEMO_TIME_LIMIT_SEC = 90;
const RTC_SIGNALS_PER_MINUTE = 300;
/** Brute-force guard for 4-letter room codes: failed joins per client IP per window. */
export const MAX_FAILED_JOINS = 15;
const FAILED_JOIN_WINDOW_MS = 5 * 60_000;

/** Abuse limits for a public deployment. */
export const MAX_SPECTATORS_PER_ROOM = 10;
export const MAX_ROOMS = 2000;
export const MAX_UTTERANCES_PER_ROUND = 300;
const ROOM_CREATES_PER_MINUTE = 10;
const FINAL_UTTERANCES_PER_MINUTE = 40;
const SURVEYS_PER_MINUTE = 6;

/**
 * Client IP for rate limits. The LEFT-most X-Forwarded-For entry is whatever the client sent,
 * so trust only the right-most one (added by the proxy in front of us, e.g. Render), and only
 * when TRUST_PROXY is not "false". Without a proxy header, use the socket address.
 */
function clientIp(socket: TypedSocket): string {
  const forwarded = socket.handshake.headers["x-forwarded-for"];
  const raw = Array.isArray(forwarded) ? forwarded.join(",") : forwarded;
  const parts = raw
    ?.split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const last = process.env.TRUST_PROXY === "false" ? undefined : parts?.[parts.length - 1];
  return last || socket.handshake.address || "unknown";
}

/** Sliding-window limiter: records `now` and returns true while under `limit` per `windowMs`. */
function allowRate(
  map: Map<string, number[]>,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): boolean {
  const recent = (map.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    map.set(key, recent);
    return false;
  }
  recent.push(now);
  map.set(key, recent);
  return true;
}

function tokensMatch(given: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

interface RoomTimers {
  countdown?: NodeJS.Timeout;
  tick?: NodeJS.Timeout;
  pause?: NodeJS.Timeout;
}

export interface GameControllerOptions {
  io: TypedIO;
  repo: Repository;
  roomManager?: RoomManager;
  scenes?: readonly Scene[];
  countdownTickMs?: number;
  gameTickMs?: number;
  pauseTimeoutMs?: number;
  debriefTimeoutMs?: number;
  debriefProvider?: DebriefProvider;
  idleRoomTtlMs?: number;
  idleGcIntervalMs?: number;
}

export class GameController {
  readonly rooms: RoomManager;
  private readonly io: TypedIO;
  private readonly repo: Repository;
  private readonly scenes: readonly Scene[];
  private readonly timers = new Map<string, RoomTimers>();
  private readonly rtcRate = new Map<string, number[]>();
  private readonly failedJoins = new Map<string, number[]>();
  private readonly createRate = new Map<string, number[]>();
  private readonly chatRate = new Map<string, number[]>();
  private readonly surveyRate = new Map<string, number[]>();
  /** `${roomCode}:${playerId}` -> secret rejoin token. Player ids are public; tokens are not. */
  private readonly sessionTokens = new Map<string, string>();
  /** Totals of earlier rounds per room, for the "+N vs last round" badge. */
  private readonly scoreHistory = new Map<string, number[]>();
  private readonly countdownTickMs: number;
  private readonly gameTickMs: number;
  private readonly pauseTimeoutMs: number;
  private readonly debriefTimeoutMs: number;
  private readonly debriefProvider?: DebriefProvider;
  private readonly idleRoomTtlMs: number;
  private readonly gcTimer: NodeJS.Timeout;

  constructor(options: GameControllerOptions) {
    this.io = options.io;
    this.repo = options.repo;
    this.rooms = options.roomManager ?? new RoomManager();
    this.scenes = options.scenes ?? SCENES;
    this.countdownTickMs = options.countdownTickMs ?? 1000;
    this.gameTickMs = options.gameTickMs ?? 1000;
    this.pauseTimeoutMs = options.pauseTimeoutMs ?? PAUSE_TIMEOUT_MS;
    this.debriefTimeoutMs = options.debriefTimeoutMs ?? DEFAULT_DEBRIEF_TIMEOUT_MS;
    this.debriefProvider = options.debriefProvider;
    this.idleRoomTtlMs = options.idleRoomTtlMs ?? DEFAULT_IDLE_ROOM_TTL_MS;

    const gcIntervalMs = options.idleGcIntervalMs ?? 10 * 60 * 1000;
    this.gcTimer = setInterval(() => {
      const now = Date.now();
      const removed = this.rooms.gcIdleRooms(now, this.idleRoomTtlMs);
      for (const roomCode of removed) {
        this.clearAllTimers(roomCode);
        this.scoreHistory.delete(roomCode);
        for (const key of this.sessionTokens.keys()) {
          if (key.startsWith(`${roomCode}:`)) this.sessionTokens.delete(key);
        }
      }
      // Drop expired rate-limit windows so these maps don't grow forever.
      for (const map of [this.failedJoins, this.createRate, this.chatRate, this.surveyRate]) {
        for (const [key, times] of map) {
          if (times.every((t) => now - t > FAILED_JOIN_WINDOW_MS)) map.delete(key);
        }
      }
    }, gcIntervalMs);
    this.gcTimer.unref?.();
  }

  dispose(): void {
    clearInterval(this.gcTimer);
    for (const roomCode of this.timers.keys()) {
      this.clearAllTimers(roomCode);
    }
    this.timers.clear();
  }

  private getScene(sceneId: string | null): Scene | null {
    if (!sceneId) return null;
    return this.scenes.find((s) => s.id === sceneId) ?? getSceneById(sceneId) ?? null;
  }

  /** Scene as played in this room: demo rooms cap the timer (BUILD_BRIEF §15). */
  private sceneForRoom(room: Pick<Room, "sceneId" | "demo">): Scene | null {
    const scene = this.getScene(room.sceneId);
    if (!scene || !room.demo || scene.timeLimitSec <= DEMO_TIME_LIMIT_SEC) return scene;
    return { ...scene, timeLimitSec: DEMO_TIME_LIMIT_SEC };
  }

  private getTimers(roomCode: string): RoomTimers {
    let entry = this.timers.get(roomCode);
    if (!entry) {
      entry = {};
      this.timers.set(roomCode, entry);
    }
    return entry;
  }

  private clearTimer(roomCode: string, key: keyof RoomTimers): void {
    const entry = this.timers.get(roomCode);
    const handle = entry?.[key];
    if (handle) {
      if (key === "pause") {
        clearTimeout(handle);
      } else {
        clearInterval(handle);
      }
      delete entry[key];
    }
  }

  private clearAllTimers(roomCode: string): void {
    this.clearTimer(roomCode, "countdown");
    this.clearTimer(roomCode, "tick");
    this.clearTimer(roomCode, "pause");
    this.timers.delete(roomCode);
  }

  private setRoomState(nextRoom: Room): void {
    const existing = this.rooms.getRoom(nextRoom.roomCode);
    if (!existing) return;
    Object.assign(existing, nextRoom);
  }

  private broadcastState(room: Room): void {
    const scene = this.sceneForRoom(room);
    for (const player of room.players) {
      if (!player.socketId) continue;
      this.io
        .to(player.socketId)
        .emit(SERVER_EVENTS.ROOM_STATE, publicStateFor(room, player.id, scene));
    }
    for (const spectator of room.spectators) {
      if (!spectator.socketId) continue;
      this.io
        .to(spectator.socketId)
        .emit(SERVER_EVENTS.ROOM_STATE, publicStateFor(room, spectator.id, scene));
    }
  }

  private broadcastBuildState(room: Room): void {
    for (const player of room.players) {
      if (!player.socketId) continue;
      this.io.to(player.socketId).emit(SERVER_EVENTS.BUILD_STATE, buildStateFor(room, player.role));
    }
    for (const spectator of room.spectators) {
      if (!spectator.socketId) continue;
      this.io.to(spectator.socketId).emit(SERVER_EVENTS.BUILD_STATE, buildStateFor(room, null));
    }
  }

  private emitErrorToPlayer(room: Room, playerId: string, code: string, message: string): void {
    const player = room.players.find((p) => p.id === playerId);
    if (player?.socketId) {
      this.io.to(player.socketId).emit(SERVER_EVENTS.ERROR, { code, message });
      return;
    }
    const spectator = room.spectators.find((s) => s.id === playerId);
    if (spectator?.socketId) {
      this.io.to(spectator.socketId).emit(SERVER_EVENTS.ERROR, { code, message });
    }
  }

  private dispatch(roomCode: string, event: GameEvent): void {
    const room = this.rooms.getRoom(roomCode);
    if (!room) return;

    const { room: nextRoom, effects } = reduceRoom(room, event);

    // Populate initial remainingSec right as countdown transitions to playing.
    if (room.phase === "ready" && nextRoom.phase === "playing") {
      const scene = this.sceneForRoom(nextRoom);
      if (scene) {
        nextRoom.remainingSec = scene.timeLimitSec;
        for (const eff of effects) {
          if (eff.type === "EMIT_TICK") {
            eff.remainingSec = scene.timeLimitSec;
          }
        }
        if (!effects.some((e) => e.type === "EMIT_TICK")) {
          effects.push({ type: "EMIT_TICK", remainingSec: scene.timeLimitSec });
        }
      }
    }

    this.setRoomState(nextRoom);
    this.runEffects(room, effects);
  }

  private runEffects(room: Room, effects: readonly GameEffect[]): void {
    const { roomCode } = room;

    for (const eff of effects) {
      switch (eff.type) {
        case "BROADCAST_STATE":
          this.broadcastState(room);
          break;

        case "EMIT_COUNTDOWN":
          this.io.to(roomCode).emit(SERVER_EVENTS.GAME_COUNTDOWN, { secondsLeft: eff.secondsLeft });
          break;

        case "EMIT_TICK":
          this.io.to(roomCode).emit(SERVER_EVENTS.GAME_TICK, { remainingSec: eff.remainingSec });
          break;

        case "EMIT_BUILD_STATE":
          this.broadcastBuildState(room);
          break;

        case "TRIGGER_REVEAL":
          this.handleReveal(room);
          break;

        case "START_COUNTDOWN_TIMER": {
          this.clearTimer(roomCode, "countdown");
          const timers = this.getTimers(roomCode);
          timers.countdown = setInterval(() => {
            this.dispatch(roomCode, { type: "COUNTDOWN_TICK", now: Date.now() });
          }, this.countdownTickMs);
          timers.countdown.unref?.();
          break;
        }

        case "STOP_COUNTDOWN_TIMER":
          this.clearTimer(roomCode, "countdown");
          break;

        case "START_TICK_TIMER": {
          this.clearTimer(roomCode, "tick");
          const timers = this.getTimers(roomCode);
          timers.tick = setInterval(() => {
            const liveRoom = this.rooms.getRoom(roomCode);
            const scene = liveRoom ? this.sceneForRoom(liveRoom) : null;
            if (!liveRoom || !scene) {
              this.clearTimer(roomCode, "tick");
              return;
            }
            this.dispatch(roomCode, { type: "TICK", scene, now: Date.now() });
          }, this.gameTickMs);
          timers.tick.unref?.();
          break;
        }

        case "STOP_TICK_TIMER":
          this.clearTimer(roomCode, "tick");
          break;

        case "START_PAUSE_TIMER": {
          this.clearTimer(roomCode, "pause");
          const timers = this.getTimers(roomCode);
          timers.pause = setTimeout(() => {
            this.dispatch(roomCode, { type: "PAUSE_TIMEOUT", now: Date.now() });
          }, this.pauseTimeoutMs);
          timers.pause.unref?.();
          break;
        }

        case "STOP_PAUSE_TIMER":
          this.clearTimer(roomCode, "pause");
          break;

        case "ERROR":
          this.emitErrorToPlayer(room, eff.playerId, eff.code, eff.message);
          break;
      }
    }
  }

  private handleReveal(room: Room): void {
    const scene = this.sceneForRoom(room);
    if (!scene) return;

    const score = scoreBuild(scene, room.build);
    const evidence = attribute(scene, score, room.utterances, room.moves);
    const roundId = crypto.randomUUID();
    const roundNoSnapshot = room.roundNo;

    room.score = score;
    room.evidence = evidence;
    room.roundId = roundId;

    const history = this.scoreHistory.get(room.roomCode) ?? [];
    const previousTotal = history.at(-1);
    history.push(score.total);
    this.scoreHistory.set(room.roomCode, history.slice(-20));

    // Emit reveal to both players simultaneously via the Socket.IO room broadcast.
    this.io.to(room.roomCode).emit(SERVER_EVENTS.GAME_REVEAL, {
      target: scene.target,
      build: room.build,
      score,
      roundId,
      ...(previousTotal !== undefined ? { previousTotal } : {}),
    });

    const describer = room.players.find((p) => p.role === "describer");
    const builder = room.players.find((p) => p.role === "builder");

    void generateDebriefWithFallback(
      {
        score,
        evidence,
        vocabFocus: scene.vocabFocus,
        level: scene.level,
        describerName: describer?.name ?? "Describer",
        builderName: builder?.name ?? "Builder",
        viHints: Boolean(scene.hintsVi && Object.keys(scene.hintsVi).length > 0),
      },
      this.debriefProvider,
      this.debriefTimeoutMs,
    ).then((debrief) => {
      const liveRoom = this.rooms.getRoom(room.roomCode);
      if (
        !liveRoom ||
        liveRoom.roundNo !== roundNoSnapshot ||
        liveRoom.phase !== "reveal" ||
        liveRoom.roundId !== roundId
      ) {
        return;
      }

      this.dispatch(room.roomCode, {
        type: "DEBRIEF_READY",
        debrief,
        evidence,
        roundId,
        now: Date.now(),
      });

      this.persistRound(liveRoom, scene, roundId);

      this.io.to(room.roomCode).emit(SERVER_EVENTS.GAME_DEBRIEF, {
        debrief,
        evidence,
        roundId,
      });
    });
  }

  private persistRound(room: Room, scene: Scene, roundId: string): void {
    if (room.persisted || !room.score || !room.evidence || !room.debrief) return;

    const describer = room.players.find((p) => p.role === "describer");
    const builder = room.players.find((p) => p.role === "builder");
    if (!describer || !builder) return;

    const startedAt = room.startedAt ?? Date.now();
    const endedAt = Math.max(startedAt, room.endedAt ?? Date.now());
    const record: RoundRecord = {
      roundNo: Math.max(1, room.roundNo),
      sceneId: scene.id,
      describerId: describer.id,
      builderId: builder.id,
      startedAt,
      endedAt,
      utterances: room.utterances,
      moves: room.moves,
      finalBuild: room.build,
      score: room.score,
      evidence: room.evidence,
      debrief: room.debrief,
    };

    try {
      this.repo.upsertPlayer({ id: describer.id, classId: room.classId, name: describer.name });
      this.repo.upsertPlayer({ id: builder.id, classId: room.classId, name: builder.name });
      this.repo.insertRound({
        id: roundId,
        classId: room.classId,
        roomCode: room.roomCode,
        record,
      });
      if (room.demo) markDemoRound(this.repo.db, roundId);
      room.persisted = true;
    } catch (err) {
      console.error(`[db] failed to persist round ${roundId} for room ${room.roomCode}:`, err);
    }
  }

  private resolveClassId(classCode?: string): string | undefined {
    if (!classCode) return undefined;
    return this.repo.getClassByCode(classCode)?.id;
  }

  handleRoomCreate(
    socket: TypedSocket,
    payload: RoomCreatePayload,
    ack?: (res: RoomCreateAck) => void,
  ): void {
    const now = Date.now();
    if (
      !allowRate(this.createRate, clientIp(socket), ROOM_CREATES_PER_MINUTE, 60_000, now) ||
      this.rooms.size >= MAX_ROOMS
    ) {
      socket.emit(SERVER_EVENTS.ERROR, {
        code: "ROOM_CREATE_LIMIT",
        message: "Too many new games right now. Wait a minute and try again.",
      });
      return;
    }
    const classId = this.resolveClassId(payload.classCode);
    let created: ReturnType<RoomManager["createRoom"]>;
    try {
      created = this.rooms.createRoom(payload.name, socket.id, {
        classCode: payload.classCode,
        classId,
        now,
        demo: payload.demo ?? false,
      });
    } catch (err) {
      console.error("[room] create failed", err);
      return;
    }
    const { room, player } = created;
    void socket.join(room.roomCode);
    this.broadcastState(room);
    if (typeof ack === "function") {
      ack({
        roomCode: room.roomCode,
        playerId: player.id,
        sessionToken: this.issueSessionToken(room.roomCode, player.id),
      });
    }
  }

  handleRoomJoin(
    socket: TypedSocket,
    payload: RoomJoinPayload,
    ack?: (res: RoomJoinAck) => void,
  ): void {
    const ip = clientIp(socket);
    const now = Date.now();
    const recentFails = (this.failedJoins.get(ip) ?? []).filter(
      (t) => now - t < FAILED_JOIN_WINDOW_MS,
    );
    if (recentFails.length >= MAX_FAILED_JOINS) {
      if (typeof ack === "function") {
        ack({ ok: false, error: "Too many wrong room codes. Wait a few minutes and try again." });
      }
      return;
    }

    const existing = this.rooms.getRoom(payload.roomCode);
    if (
      existing &&
      existing.players.length >= 2 &&
      existing.spectators.length >= MAX_SPECTATORS_PER_ROOM
    ) {
      if (typeof ack === "function") ack({ ok: false, error: "This room is full." });
      return;
    }

    const classId = this.resolveClassId(payload.classCode);
    const result = this.rooms.joinRoom(payload.roomCode, payload.name, socket.id, {
      classCode: payload.classCode,
      classId,
      now,
    });
    if (!result.ok) {
      recentFails.push(now);
      this.failedJoins.set(ip, recentFails);
      if (typeof ack === "function") ack({ ok: false, error: result.error });
      return;
    }

    void socket.join(result.room.roomCode);
    if (result.isSpectator) {
      this.broadcastState(result.room);
    } else {
      this.dispatch(result.room.roomCode, {
        type: "PLAYER_JOINED",
        playerId: result.playerId,
        now: Date.now(),
      });
    }

    if (typeof ack === "function") {
      ack({
        ok: true,
        playerId: result.playerId,
        isSpectator: result.isSpectator,
        sessionToken: this.issueSessionToken(result.room.roomCode, result.playerId),
      });
    }
  }

  private issueSessionToken(roomCode: string, playerId: string): string {
    const token = crypto.randomBytes(24).toString("base64url");
    this.sessionTokens.set(`${roomCode}:${playerId}`, token);
    return token;
  }

  handleRoomRejoin(
    socket: TypedSocket,
    payload: RoomRejoinPayload,
    ack?: (res: RoomJoinAck) => void,
  ): void {
    // Player ids are visible to everyone in room:state, so the id alone must never be enough to
    // take a seat (a builder could otherwise rejoin as the describer and receive the target).
    const roomCode = payload.roomCode.trim().toUpperCase();
    const expected = this.sessionTokens.get(`${roomCode}:${payload.playerId}`);
    if (!expected || !tokensMatch(payload.sessionToken, expected)) {
      if (typeof ack === "function") ack({ ok: false, error: "Session expired" });
      return;
    }
    const result = this.rooms.rejoinRoom(payload.roomCode, payload.playerId, socket.id, Date.now());
    if (!result.ok) {
      if (typeof ack === "function") ack({ ok: false, error: result.error });
      return;
    }

    void socket.join(result.room.roomCode);
    if (result.isSpectator) {
      const scene = this.sceneForRoom(result.room);
      socket.emit(SERVER_EVENTS.ROOM_STATE, publicStateFor(result.room, result.playerId, scene));
    } else {
      this.dispatch(result.room.roomCode, {
        type: "PLAYER_REJOINED",
        playerId: result.playerId,
        now: Date.now(),
      });
    }

    // Replay this round's conversation so a reloaded tab doesn't lose every clue said so far.
    if (result.room.phase !== "lobby") {
      for (const utterance of result.room.utterances) {
        socket.emit(SERVER_EVENTS.CHAT_UTTERANCE, utterance);
      }
    }

    const scene = this.sceneForRoom(result.room);
    if (
      scene &&
      result.room.score &&
      (result.room.phase === "reveal" || result.room.phase === "debrief")
    ) {
      const history = this.scoreHistory.get(result.room.roomCode) ?? [];
      const previousTotal = history.length >= 2 ? history[history.length - 2] : undefined;
      socket.emit(SERVER_EVENTS.GAME_REVEAL, {
        target: scene.target,
        build: result.room.build,
        score: result.room.score,
        roundId: result.room.roundId ?? undefined,
        ...(previousTotal !== undefined ? { previousTotal } : {}),
      });
      if (result.room.phase === "debrief" && result.room.debrief && result.room.evidence) {
        socket.emit(SERVER_EVENTS.GAME_DEBRIEF, {
          debrief: result.room.debrief,
          evidence: result.room.evidence,
          roundId: result.room.roundId ?? undefined,
        });
      }
    }

    if (typeof ack === "function") {
      ack({ ok: true, playerId: result.playerId, isSpectator: result.isSpectator });
    }
  }

  handleSelectScene(socket: TypedSocket, sceneId: string): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup) {
      socket.emit(SERVER_EVENTS.ERROR, { code: "NOT_IN_ROOM", message: "Join a room first" });
      return;
    }
    if (lookup.isSpectator) {
      socket.emit(SERVER_EVENTS.ERROR, {
        code: "NOT_HOST",
        message: "Spectators cannot select scenes",
      });
      return;
    }
    const sceneIndex = this.scenes.findIndex((s) => s.id === sceneId);
    const scene = sceneIndex >= 0 ? this.scenes[sceneIndex] : undefined;
    if (!scene) {
      socket.emit(SERVER_EVENTS.ERROR, {
        code: "UNKNOWN_SCENE",
        message: `Unknown scene "${sceneId}"`,
      });
      return;
    }
    this.dispatch(lookup.room.roomCode, {
      type: "SELECT_SCENE",
      playerId: lookup.playerId,
      scene,
      sceneIndex,
      now: Date.now(),
    });
  }

  handleReady(socket: TypedSocket): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup || lookup.isSpectator) return;
    this.dispatch(lookup.room.roomCode, {
      type: "SET_READY",
      playerId: lookup.playerId,
      now: Date.now(),
    });
  }

  handleBuildAction(socket: TypedSocket, payload: BuildActionPayload): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup) {
      socket.emit(SERVER_EVENTS.ERROR, { code: "NOT_IN_ROOM", message: "Join a room first" });
      return;
    }
    if (lookup.isSpectator) {
      socket.emit(SERVER_EVENTS.ERROR, { code: "NOT_BUILDER", message: "Spectators cannot build" });
      return;
    }
    const scene = this.sceneForRoom(lookup.room);
    if (!scene) {
      socket.emit(SERVER_EVENTS.ERROR, { code: "NO_SCENE", message: "No scene selected" });
      return;
    }
    this.dispatch(lookup.room.roomCode, {
      type: "BUILD_ACTION",
      playerId: lookup.playerId,
      scene,
      action: payload.action,
      instanceId: payload.instanceId,
      placement: payload.placement,
      now: Date.now(),
    });
  }

  handleChatUtterance(socket: TypedSocket, payload: ChatUtterancePayload): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup || lookup.isSpectator) return;
    const player = lookup.room.players.find((p) => p.id === lookup.playerId);
    if (!player || !player.role) return;

    const now = Date.now();
    this.rooms.touch(lookup.room, now);

    if (!payload.final) {
      const timestamps = lookup.room.utteranceThrottle.get(player.id) ?? [];
      const result = shouldAllowInterim(timestamps, now);
      lookup.room.utteranceThrottle.set(player.id, result.nextTimestamps);
      if (!result.allowed) return;
    } else if (
      !allowRate(this.chatRate, socket.id, FINAL_UTTERANCES_PER_MINUTE, 60_000, now) ||
      lookup.room.utterances.length >= MAX_UTTERANCES_PER_ROUND
    ) {
      return;
    }

    const utterance: Utterance = {
      id: crypto.randomUUID(),
      role: player.role,
      playerId: player.id,
      text: payload.text,
      final: payload.final,
      source: payload.source,
      t: lookup.room.startedAt !== null ? Math.max(0, now - lookup.room.startedAt) : 0,
    };
    if (payload.confidence !== undefined) {
      utterance.confidence = payload.confidence;
    }

    if (payload.final && lookup.room.phase === "playing") {
      lookup.room.utterances.push(utterance);
    }

    this.io.to(lookup.room.roomCode).emit(SERVER_EVENTS.CHAT_UTTERANCE, utterance);
  }

  handleDone(socket: TypedSocket): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup || lookup.isSpectator) return;
    this.dispatch(lookup.room.roomCode, {
      type: "DONE",
      playerId: lookup.playerId,
      now: Date.now(),
    });
  }

  handleNextRound(socket: TypedSocket): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup || lookup.isSpectator) return;
    this.dispatch(lookup.room.roomCode, {
      type: "NEXT_ROUND",
      scenes: this.scenes,
      now: Date.now(),
    });
  }

  /**
   * Relay WebRTC signalling to the OTHER player in the room only.
   * Spectators can't take part in the voice link. Audio itself is peer-to-peer and never touches the server.
   */
  handleRtcSignal(socket: TypedSocket, payload: RtcSignalPayload): void {
    const lookup = this.rooms.findBySocket(socket.id);
    if (!lookup || lookup.isSpectator) return;

    const now = Date.now();
    const recent = (this.rtcRate.get(socket.id) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= RTC_SIGNALS_PER_MINUTE) return;
    recent.push(now);
    this.rtcRate.set(socket.id, recent);

    const partner = lookup.room.players.find((p) => p.id !== lookup.playerId);
    if (!partner?.socketId) return;
    this.io.to(partner.socketId).emit(SERVER_EVENTS.RTC_SIGNAL, {
      fromPlayerId: lookup.playerId,
      ...payload,
    });
  }

  /** 2-question playtest survey; one response per player per round (resubmits overwrite). */
  handleSurveySubmit(
    socket: TypedSocket,
    payload: SurveySubmitPayload,
    ack?: (res: SurveySubmitAck) => void,
  ): void {
    const lookup = this.rooms.findBySocket(socket.id);
    const player = lookup?.room.players.find((p) => p.id === lookup.playerId);
    if (!lookup || !player) {
      ack?.({ ok: false, error: "Not a player in a room" });
      return;
    }
    if (!allowRate(this.surveyRate, socket.id, SURVEYS_PER_MINUTE, 60_000, Date.now())) {
      ack?.({ ok: false, error: "Too many answers" });
      return;
    }
    // Only a finished, saved round of THIS room can be rated (stops made-up roundIds).
    const stored = this.repo.getRound(payload.roundId);
    if (!stored || stored.roomCode !== lookup.room.roomCode) {
      ack?.({ ok: false, error: "Unknown round" });
      return;
    }
    try {
      insertSurvey(this.repo.db, {
        roundId: payload.roundId,
        roomCode: lookup.room.roomCode,
        playerId: player.id,
        role: player.role,
        useful: payload.useful,
        playAgain: payload.playAgain,
        why: payload.why,
      });
      ack?.({ ok: true });
    } catch (err) {
      console.error("[survey] failed to store response", err);
      ack?.({ ok: false, error: "Could not save" });
    }
  }

  handleDisconnect(socket: TypedSocket): void {
    this.rtcRate.delete(socket.id);
    this.chatRate.delete(socket.id);
    this.surveyRate.delete(socket.id);
    const lookup = this.rooms.unbindSocket(socket.id);
    if (!lookup) return;

    if (lookup.isSpectator) {
      const spectator = lookup.room.spectators.find((s) => s.id === lookup.playerId);
      if (spectator) {
        spectator.socketId = null;
      }
      return;
    }

    this.dispatch(lookup.room.roomCode, {
      type: "PLAYER_DISCONNECTED",
      playerId: lookup.playerId,
      now: Date.now(),
    });
  }
}
