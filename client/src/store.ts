import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  type BuildActionPayload,
  type BuildStatePayload,
  type ChatUtterancePayload,
  type Debrief,
  type Evidence,
  type GameCountdownPayload,
  type GameDebriefPayload,
  type GameRevealPayload,
  type SurveySubmitAck,
  type SurveySubmitPayload,
  type GameTickPayload,
  type Placement,
  type PlayerSummary,
  type Role,
  type RoomCreateAck,
  type RoomJoinAck,
  type RoomPhase,
  type RoomSceneView,
  type RoomStatePayload,
  type ServerErrorPayload,
  type Utterance,
} from "@bb/shared";
import { create } from "zustand";
import {
  clearStoredSession,
  getStoredSession,
  onAutoRejoinResult,
  saveStoredSession,
  socket,
  type BlindBuildSocket,
} from "./net/socket";

/**
 * Zustand store for Blind Build realtime room & round state.
 *
 * Selectors (exported below):
 * - selectRoomState(s): RoomStatePayload | null
 * - selectRoomCode(s): string | null
 * - selectPlayerId(s): string | null
 * - selectPhase(s): RoomPhase | null
 * - selectYou(s): RoomStatePayload["you"] | null
 * - selectRole(s): Role | null
 * - selectIsHost(s): boolean
 * - selectIsSpectator(s): boolean
 * - selectPlayers(s): PlayerSummary[]
 * - selectScene(s): RoomSceneView | null
 * - selectBuild(s): Placement[] (empty for describer during playing)
 * - selectPlacedCount(s): number
 * - selectTranscript(s): Utterance[] (final utterances + active grey interims per player)
 * - selectFinalTranscript(s): Utterance[] (final utterances only)
 * - selectCountdown(s): number | null (3, 2, 1 during countdown; null otherwise)
 * - selectRemainingSec(s): number | null
 * - selectPaused(s): boolean
 * - selectReveal(s): GameRevealPayload | null
 * - selectDebrief(s): Debrief | null
 * - selectEvidence(s): Evidence[]
 * - selectConnected(s): boolean
 * - selectError(s): ServerErrorPayload | null
 * - selectCanSelectScene(s): boolean
 * - selectCanBuild(s): boolean
 */

const ACK_TIMEOUT_MS = 5000;

export interface GameStoreState {
  roomState: RoomStatePayload | null;
  transcript: Utterance[];
  countdown: number | null;
  remainingSec: number | null;
  reveal: GameRevealPayload | null;
  debrief: Debrief | null;
  evidence: Evidence[];
  connected: boolean;
  error: ServerErrorPayload | null;
  roomCode: string | null;
  playerId: string | null;

  createRoom: (name: string, classCode?: string) => Promise<RoomCreateAck>;
  joinRoom: (roomCode: string, name: string, classCode?: string) => Promise<RoomJoinAck>;
  rejoinRoom: (roomCode: string, playerId: string) => Promise<RoomJoinAck>;
  selectScene: (sceneId: string) => void;
  setReady: () => void;
  sendBuildAction: (payload: BuildActionPayload) => void;
  sendUtterance: (payload: ChatUtterancePayload) => void;
  markDone: () => void;
  nextRound: () => void;
  submitSurvey: (payload: SurveySubmitPayload) => Promise<boolean>;
  clearError: () => void;
  leaveRoom: () => void;
}

const initialSession = getStoredSession();

/** `?demo=1` on the Home page creates a demo room (90s timer, Demo badge). */
function isDemoUrl(): boolean {
  try {
    return new URLSearchParams(window.location.search).get("demo") === "1";
  } catch {
    return false;
  }
}

function normalizeClassCode(classCode?: string): string | undefined {
  const trimmed = classCode?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function mergeUtterance(current: Utterance[], incoming: Utterance): Utterance[] {
  if (!incoming.final) {
    const withoutPrevInterim = current.filter((u) => u.final || u.playerId !== incoming.playerId);
    return [...withoutPrevInterim, incoming];
  }

  const withoutPrevInterimAndDup = current.filter(
    (u) => u.id !== incoming.id && (u.final || u.playerId !== incoming.playerId),
  );
  const next = [...withoutPrevInterimAndDup, incoming];
  next.sort((a, b) => a.t - b.t);
  return next;
}

export const useGameStore = create<GameStoreState>()((set, get) => ({
  roomState: null,
  transcript: [],
  countdown: null,
  remainingSec: null,
  reveal: null,
  debrief: null,
  evidence: [],
  connected: socket.connected,
  error: null,
  roomCode: initialSession.roomCode,
  playerId: initialSession.playerId,

  createRoom: (name, classCode) =>
    new Promise<RoomCreateAck>((resolve, reject) => {
      const normalizedClassCode = normalizeClassCode(classCode);
      const demo = isDemoUrl();
      const payload = {
        name: name.trim(),
        ...(normalizedClassCode ? { classCode: normalizedClassCode } : {}),
        ...(demo ? { demo: true } : {}),
      };

      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit(CLIENT_EVENTS.ROOM_CREATE, payload, (err: Error | null, ack?: RoomCreateAck) => {
          if (err || !ack || !ack.roomCode) {
            const message = err?.message ?? "Failed to create room";
            set({ error: { code: "ROOM_CREATE_FAILED", message } });
            reject(new Error(message));
            return;
          }
          if (ack.playerId) {
            saveStoredSession(ack.roomCode, ack.playerId, name, ack.sessionToken);
          }
          set({
            roomCode: ack.roomCode,
            playerId: ack.playerId ?? get().playerId,
            error: null,
            transcript: [],
            countdown: null,
            reveal: null,
            debrief: null,
            evidence: [],
          });
          resolve(ack);
        });
    }),

  joinRoom: (roomCode, name, classCode) =>
    new Promise<RoomJoinAck>((resolve) => {
      const normalizedCode = roomCode.trim().toUpperCase();
      const normalizedClassCode = normalizeClassCode(classCode);
      const payload = normalizedClassCode
        ? { roomCode: normalizedCode, name: name.trim(), classCode: normalizedClassCode }
        : { roomCode: normalizedCode, name: name.trim() };

      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit(CLIENT_EVENTS.ROOM_JOIN, payload, (err: Error | null, ack?: RoomJoinAck) => {
          if (err || !ack) {
            const message = err?.message ?? "Failed to join room";
            set({ error: { code: "ROOM_JOIN_FAILED", message } });
            resolve({ ok: false, error: message });
            return;
          }
          if (!ack.ok) {
            set({
              error: { code: "ROOM_JOIN_FAILED", message: ack.error ?? "Unable to join room" },
            });
            resolve(ack);
            return;
          }
          if (ack.playerId) {
            saveStoredSession(normalizedCode, ack.playerId, name, ack.sessionToken);
          }
          set({
            roomCode: normalizedCode,
            playerId: ack.playerId ?? get().playerId,
            error: null,
          });
          resolve(ack);
        });
    }),

  rejoinRoom: (roomCode, playerId) =>
    new Promise<RoomJoinAck>((resolve) => {
      const normalizedCode = roomCode.trim().toUpperCase();
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        const message = "Failed to rejoin room: connection timed out";
        set({ error: { code: "ROOM_REJOIN_FAILED", message } });
        resolve({ ok: false, error: message });
      }, ACK_TIMEOUT_MS);

      const sessionToken = getStoredSession().sessionToken;
      if (!sessionToken) {
        settled = true;
        clearTimeout(timer);
        clearStoredSession();
        resolve({ ok: false, error: "Session expired" });
        return;
      }
      socket.emit(
        CLIENT_EVENTS.ROOM_REJOIN,
        { roomCode: normalizedCode, playerId, sessionToken },
        (ack: RoomJoinAck) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!ack.ok) {
            clearStoredSession();
            set({
              error: { code: "ROOM_REJOIN_FAILED", message: ack.error ?? "Unable to rejoin room" },
            });
            resolve(ack);
            return;
          }
          saveStoredSession(normalizedCode, ack.playerId ?? playerId);
          set({
            roomCode: normalizedCode,
            playerId: ack.playerId ?? playerId,
            error: null,
          });
          resolve(ack);
        },
      );
    }),

  selectScene: (sceneId) => {
    socket.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId });
  },

  setReady: () => {
    socket.emit(CLIENT_EVENTS.GAME_READY, {});
  },

  sendBuildAction: (payload) => {
    socket.emit(CLIENT_EVENTS.BUILD_ACTION, payload);
  },

  sendUtterance: (payload) => {
    socket.emit(CLIENT_EVENTS.CHAT_UTTERANCE, payload);
  },

  markDone: () => {
    socket.emit(CLIENT_EVENTS.GAME_DONE, {});
  },

  nextRound: () => {
    socket.emit(CLIENT_EVENTS.GAME_NEXT_ROUND, {});
  },

  submitSurvey: (payload) =>
    new Promise<boolean>((resolve) => {
      socket
        .timeout(ACK_TIMEOUT_MS)
        .emit(CLIENT_EVENTS.SURVEY_SUBMIT, payload, (err: Error | null, ack?: SurveySubmitAck) => {
          resolve(!err && Boolean(ack?.ok));
        });
    }),

  clearError: () => {
    set({ error: null });
  },

  leaveRoom: () => {
    clearStoredSession();
    set({
      roomState: null,
      transcript: [],
      countdown: null,
      remainingSec: null,
      reveal: null,
      debrief: null,
      evidence: [],
      error: null,
      roomCode: null,
      playerId: null,
    });
  },
}));

let bindingsAttached = false;

export function bindSocketToStore(target: BlindBuildSocket = socket): () => void {
  if (bindingsAttached && target === socket) {
    return () => undefined;
  }
  if (target === socket) {
    bindingsAttached = true;
  }

  const handleConnect = () => {
    useGameStore.setState({ connected: true });
  };

  const handleDisconnect = () => {
    useGameStore.setState({ connected: false });
  };

  const handleRoomState = (nextState: RoomStatePayload) => {
    useGameStore.setState((prev) => {
      const changedRoom = prev.roomState !== null && prev.roomState.roomCode !== nextState.roomCode;
      const changedRound = prev.roomState !== null && prev.roomState.roundNo !== nextState.roundNo;
      const shouldResetRound = changedRoom || changedRound;
      const clearCountdown = nextState.phase !== "ready" || nextState.paused || shouldResetRound;

      return {
        roomState: nextState,
        roomCode: nextState.roomCode,
        playerId: nextState.you.playerId,
        remainingSec: nextState.remainingSec,
        countdown: clearCountdown ? null : prev.countdown,
        transcript: shouldResetRound ? [] : prev.transcript,
        reveal: shouldResetRound ? null : prev.reveal,
        debrief: shouldResetRound ? null : prev.debrief,
        evidence: shouldResetRound ? [] : prev.evidence,
      };
    });
  };

  const handleCountdown = (payload: GameCountdownPayload) => {
    useGameStore.setState({
      countdown: payload.secondsLeft > 0 ? payload.secondsLeft : null,
    });
  };

  const handleTick = (payload: GameTickPayload) => {
    useGameStore.setState((prev) => ({
      remainingSec: payload.remainingSec,
      roomState: prev.roomState
        ? { ...prev.roomState, remainingSec: payload.remainingSec }
        : prev.roomState,
    }));
  };

  const handleBuildState = (payload: BuildStatePayload) => {
    useGameStore.setState((prev) => {
      if (!prev.roomState) return prev;
      const isDescriberPlaying =
        prev.roomState.you.role === "describer" && prev.roomState.phase === "playing";
      const nextRoomState: RoomStatePayload = {
        ...prev.roomState,
        placedCount: payload.placedCount,
      };
      if (payload.placements !== undefined && !isDescriberPlaying) {
        nextRoomState.build = payload.placements;
      }
      return { roomState: nextRoomState };
    });
  };

  const handleUtterance = (utterance: Utterance) => {
    useGameStore.setState((prev) => ({
      transcript: mergeUtterance(prev.transcript, utterance),
    }));
  };

  const handleReveal = (payload: GameRevealPayload) => {
    useGameStore.setState((prev) => ({
      reveal: payload,
      countdown: null,
      roomState: prev.roomState
        ? {
            ...prev.roomState,
            phase: "reveal",
            roundId: payload.roundId ?? prev.roomState.roundId,
            build: payload.build,
            placedCount: payload.build.length,
            scene: prev.roomState.scene
              ? { ...prev.roomState.scene, target: payload.target }
              : prev.roomState.scene,
          }
        : prev.roomState,
    }));
  };

  const handleDebrief = (payload: GameDebriefPayload) => {
    useGameStore.setState((prev) => ({
      debrief: payload.debrief,
      evidence: payload.evidence,
      roomState: prev.roomState
        ? {
            ...prev.roomState,
            phase: "debrief",
            roundId: payload.roundId ?? prev.roomState.roundId,
          }
        : prev.roomState,
    }));
  };

  const handleError = (payload: ServerErrorPayload) => {
    useGameStore.setState({ error: payload });
  };

  target.on("connect", handleConnect);
  target.on("disconnect", handleDisconnect);
  target.on(SERVER_EVENTS.ROOM_STATE, handleRoomState);
  target.on(SERVER_EVENTS.GAME_COUNTDOWN, handleCountdown);
  target.on(SERVER_EVENTS.GAME_TICK, handleTick);
  target.on(SERVER_EVENTS.BUILD_STATE, handleBuildState);
  target.on(SERVER_EVENTS.CHAT_UTTERANCE, handleUtterance);
  target.on(SERVER_EVENTS.GAME_REVEAL, handleReveal);
  target.on(SERVER_EVENTS.GAME_DEBRIEF, handleDebrief);
  target.on(SERVER_EVENTS.ERROR, handleError);

  const unsubscribeRejoin = onAutoRejoinResult((ack) => {
    if (!ack.ok) {
      useGameStore.setState({
        error: { code: "ROOM_REJOIN_FAILED", message: ack.error ?? "Session expired" },
      });
    }
  });

  return () => {
    target.off("connect", handleConnect);
    target.off("disconnect", handleDisconnect);
    target.off(SERVER_EVENTS.ROOM_STATE, handleRoomState);
    target.off(SERVER_EVENTS.GAME_COUNTDOWN, handleCountdown);
    target.off(SERVER_EVENTS.GAME_TICK, handleTick);
    target.off(SERVER_EVENTS.BUILD_STATE, handleBuildState);
    target.off(SERVER_EVENTS.CHAT_UTTERANCE, handleUtterance);
    target.off(SERVER_EVENTS.GAME_REVEAL, handleReveal);
    target.off(SERVER_EVENTS.GAME_DEBRIEF, handleDebrief);
    target.off(SERVER_EVENTS.ERROR, handleError);
    unsubscribeRejoin();
    if (target === socket) {
      bindingsAttached = false;
    }
  };
}

bindSocketToStore(socket);

// --- Selectors ---

export const selectRoomState = (s: GameStoreState): RoomStatePayload | null => s.roomState;
export const selectRoomCode = (s: GameStoreState): string | null =>
  s.roomState?.roomCode ?? s.roomCode;
export const selectPlayerId = (s: GameStoreState): string | null =>
  s.roomState?.you.playerId ?? s.playerId;
export const selectPhase = (s: GameStoreState): RoomPhase | null => s.roomState?.phase ?? null;
export const selectYou = (s: GameStoreState): RoomStatePayload["you"] | null =>
  s.roomState?.you ?? null;
export const selectRole = (s: GameStoreState): Role | null => s.roomState?.you.role ?? null;
export const selectIsHost = (s: GameStoreState): boolean => s.roomState?.you.isHost ?? false;
export const selectIsSpectator = (s: GameStoreState): boolean =>
  s.roomState?.you.isSpectator ?? false;
export const selectPlayers = (s: GameStoreState): PlayerSummary[] => s.roomState?.players ?? [];
export const selectScene = (s: GameStoreState): RoomSceneView | null => s.roomState?.scene ?? null;
export const selectBuild = (s: GameStoreState): Placement[] => s.roomState?.build ?? [];
export const selectPlacedCount = (s: GameStoreState): number => s.roomState?.placedCount ?? 0;
export const selectTranscript = (s: GameStoreState): Utterance[] => s.transcript;
export const selectFinalTranscript = (s: GameStoreState): Utterance[] =>
  s.transcript.filter((u) => u.final);
export const selectCountdown = (s: GameStoreState): number | null => s.countdown;
export const selectRemainingSec = (s: GameStoreState): number | null => s.remainingSec;
export const selectPaused = (s: GameStoreState): boolean => s.roomState?.paused ?? false;
export const selectReveal = (s: GameStoreState): GameRevealPayload | null => s.reveal;
export const selectDebrief = (s: GameStoreState): Debrief | null => s.debrief;
export const selectEvidence = (s: GameStoreState): Evidence[] => s.evidence;
export const selectConnected = (s: GameStoreState): boolean => s.connected;
export const selectError = (s: GameStoreState): ServerErrorPayload | null => s.error;
export const selectCanSelectScene = (s: GameStoreState): boolean =>
  Boolean(
    s.roomState?.you.isHost &&
    (s.roomState.phase === "lobby" || (s.roomState.phase === "ready" && s.countdown === null)),
  );
export const selectCanBuild = (s: GameStoreState): boolean =>
  Boolean(
    s.roomState?.you.role === "builder" && s.roomState.phase === "playing" && !s.roomState.paused,
  );
