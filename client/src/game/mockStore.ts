import {
  CATALOG,
  SCENES,
  getSceneById,
  type BuildActionPayload,
  type ChatUtterancePayload,
  type Debrief,
  type Evidence,
  type GameRevealPayload,
  type Placement,
  type Role,
  type RoomPhase,
  type RoomSceneView,
  type RoomStatePayload,
  type Scene,
  type ScoreResult,
  type Utterance,
} from "@bb/shared";
import { create } from "zustand";
import { getItemLabel, validateClientPlacement } from "./placementUtils.js";
import type { GameStoreState } from "./storeTypes.js";

const SESSION_KEYS = {
  roomCode: "bb_room_code",
  playerId: "bb_player_id",
  playerName: "bb_player_name",
} as const;

export function getSavedPlayerName(): string {
  try {
    return window.localStorage.getItem(SESSION_KEYS.playerName) ?? "";
  } catch {
    return "";
  }
}

export function savePlayerName(name: string): void {
  try {
    window.localStorage.setItem(SESSION_KEYS.playerName, name);
  } catch {
    // ignore storage errors
  }
}

export function isDemoQueryActive(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get("demo") === "1";
  } catch {
    return false;
  }
}

export function isMockMode(): boolean {
  if (import.meta.env.VITE_MOCK === "1") return true;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mock") === "1") return true;
  } catch {
    // ignore URL errors
  }
  // Real Socket.IO store (`client/src/store.ts`) is the default; enable mock mode via VITE_MOCK=1 or ?mock=1.
  return false;
}

function toSceneView(scene: Scene, includeTarget: boolean): RoomSceneView {
  return {
    id: scene.id,
    title: scene.title,
    theme: scene.theme,
    level: scene.level,
    grid: scene.grid,
    fixtures: scene.fixtures,
    tray: scene.tray,
    vocabFocus: scene.vocabFocus,
    timeLimitSec: isDemoQueryActive() ? Math.min(scene.timeLimitSec, 90) : scene.timeLimitSec,
    hintsVi: scene.hintsVi,
    ...(includeTarget ? { target: scene.target } : {}),
  };
}

function makeRoomCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += letters[Math.floor(Math.random() * letters.length)] ?? "A";
  }
  return code;
}

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Deterministic mock scorer used only in mock mode when Lane C's scorer is not yet merged. */
function computeMockScore(scene: Scene, build: Placement[]): ScoreResult {
  const matchedBuildIds = new Set<string>();
  const errors: ScoreResult["errors"] = [];
  const perObject: ScoreResult["perObject"] = [];

  let posSum = 0;
  let relTotal = 0;
  let relRight = 0;

  for (const t of scene.target) {
    const sameKind = build.filter((b) => !matchedBuildIds.has(b.id) && b.kind === t.kind);
    sameKind.sort((a, b) => {
      const ac = a.color === t.color ? 0 : 1;
      const bc = b.color === t.color ? 0 : 1;
      if (ac !== bc) return ac - bc;
      const da = Math.max(Math.abs(a.x - t.x), Math.abs(a.y - t.y));
      const db = Math.max(Math.abs(b.x - t.x), Math.abs(b.y - t.y));
      return da - db;
    });

    const match = sameKind[0];
    if (!match) {
      perObject.push({ instanceId: t.id, score: 0 });
      errors.push({
        id: `err_missing_${t.id}`,
        type: "missing",
        instanceId: t.id,
        expected: `${getItemLabel(t.kind, t.color)} in the room`,
        actual: "not placed",
        severity: 3,
      });
      relTotal += 1;
      continue;
    }

    matchedBuildIds.add(match.id);
    const dist = Math.max(Math.abs(match.x - t.x), Math.abs(match.y - t.y));
    let objScore = dist === 0 ? 1 : dist === 1 ? 0.7 : dist === 2 ? 0.4 : 0;
    const def = CATALOG[t.kind];
    const colorWrong = Boolean(t.color && match.color !== t.color);
    const rotWrong = Boolean(def?.orientable && match.rotation !== t.rotation);
    const supportWrong = Boolean(t.onTopOf) !== Boolean(match.onTopOf);

    if (colorWrong) objScore *= 0.5;
    if (rotWrong) objScore *= 0.7;

    posSum += objScore;
    perObject.push({ instanceId: t.id, score: Number(objScore.toFixed(2)), matchedTo: match.id });

    relTotal += 1;
    if (!colorWrong && !supportWrong && dist <= 1) {
      relRight += 1;
    }

    if (colorWrong) {
      errors.push({
        id: `err_color_${t.id}`,
        type: "wrong_color",
        instanceId: t.id,
        expected: getItemLabel(t.kind, t.color),
        actual: getItemLabel(match.kind, match.color),
        severity: 3,
      });
    } else if (supportWrong) {
      errors.push({
        id: `err_support_${t.id}`,
        type: "wrong_support",
        instanceId: t.id,
        reference: t.onTopOf
          ? getItemLabel(scene.target.find((p) => p.id === t.onTopOf)?.kind ?? "desk")
          : undefined,
        expected: "on top of the desk",
        actual: "on the floor beside it",
        severity: 2,
      });
    } else if (dist >= 2 && match.x !== t.x) {
      errors.push({
        id: `err_side_${t.id}`,
        type: "wrong_side",
        instanceId: t.id,
        reference: "bed",
        expected: match.x > t.x ? "to the left of the bed" : "to the right of the bed",
        actual: match.x > t.x ? "on the right side" : "on the left side",
        severity: 2,
      });
    } else if (rotWrong) {
      errors.push({
        id: `err_rot_${t.id}`,
        type: "wrong_rotation",
        instanceId: t.id,
        expected: `facing ${t.rotation}°`,
        actual: `facing ${match.rotation}°`,
        severity: 1,
      });
    } else if (dist >= 1) {
      errors.push({
        id: `err_pos_${t.id}`,
        type: "wrong_position",
        instanceId: t.id,
        expected: `square (${t.x + 1}, ${t.y + 1})`,
        actual: `square (${match.x + 1}, ${match.y + 1})`,
        severity: dist >= 3 ? 3 : 1,
      });
    }
  }

  for (const b of build) {
    if (matchedBuildIds.has(b.id)) continue;
    errors.push({
      id: `err_extra_${b.id}`,
      type: "extra",
      instanceId: b.id,
      expected: "not in the target room",
      actual: `${getItemLabel(b.kind, b.color)} placed`,
      severity: 2,
    });
  }

  const positionScore =
    scene.target.length > 0 ? Math.round((posSum / scene.target.length) * 100) : 100;
  const relationScore = relTotal > 0 ? Math.round((relRight / relTotal) * 100) : 100;
  const total = Math.max(0, Math.min(100, Math.round(0.6 * positionScore + 0.4 * relationScore)));
  const stars: ScoreResult["stars"] = total >= 85 ? 3 : total >= 65 ? 2 : total >= 40 ? 1 : 0;

  errors.sort((a, b) => b.severity - a.severity);
  return { total, positionScore, relationScore, perObject, errors, stars };
}

function buildMockDebrief(
  score: ScoreResult,
  utterances: Utterance[],
): {
  debrief: Debrief;
  evidence: Evidence[];
} {
  const sampleQuote =
    utterances.find((u) => u.final && u.text.toLowerCase().includes("beside"))?.text ??
    utterances.find((u) => u.final)?.text ??
    "";

  const items = score.errors.slice(0, 4).map((err) => ({
    errorId: err.id,
    said: err.type === "missing" ? "" : sampleQuote,
    whatHappened: `Your partner placed ${err.actual} instead of ${err.expected}.`,
    tryInstead: err.expected,
    why:
      err.type === "wrong_side"
        ? '"Beside" does not tell your partner left or right.'
        : err.type === "wrong_color"
          ? "Name the color when there is more than one."
          : err.type === "wrong_support"
            ? 'Say "on top of" so it sits on the furniture.'
            : err.type === "missing"
              ? "Check every corner before saying done!"
              : "Use a window or door as an anchor point.",
    viHint:
      err.type === "wrong_side"
        ? "bên trái / bên phải của..."
        : err.type === "wrong_support"
          ? "ở trên mặt bàn"
          : err.type === "wrong_color"
            ? "nói rõ màu sắc"
            : "dùng cửa sổ/cửa ra vào làm mốc",
  }));

  const evidence: Evidence[] = score.errors.slice(0, 4).map((err) => ({
    errorId: err.id,
    quotes: sampleQuote
      ? [{ utteranceId: "mock_u1", text: sampleQuote, t: 14000, role: "describer" }]
      : [],
    phrasesFound: sampleQuote.toLowerCase().includes("beside") ? ["beside"] : [],
  }));

  const headline =
    score.stars === 3
      ? "Whoa — practically twins! Awesome teamwork!"
      : score.stars === 2
        ? "So close! Just one mischievous lamp away!"
        : "Two bold interpretations of the same room!";

  return {
    debrief: {
      headline,
      praise:
        score.stars >= 2
          ? ['"Put the bed near the back wall under the window" — crystal clear!']
          : ["You kept talking and checking with each other — great habit!"],
      items,
      overallTip: 'Pair every object with an anchor and direction: "to the left of the bed".',
      source: "template",
    },
    evidence,
  };
}

function makeDemoMismatchBuild(scene: Scene): Placement[] {
  const build: Placement[] = [];
  for (const item of scene.target) {
    if (item.id === "lamp_red") {
      // Flip lamp_red across to the right of the bed for an iconic wrong_side arrow
      build.push({ ...item, x: Math.min(scene.grid.cols - 1, item.x + 3) });
    } else if (item.id === "plant_1") {
      // Off by one row for an amber close badge (~)
      build.push({ ...item, y: Math.min(scene.grid.rows - 1, item.y + 1) });
    } else if (item.id === "chair_1") {
      // Wrong rotation (facing front instead of desk)
      build.push({ ...item, rotation: 0 });
    } else {
      build.push({ ...item });
    }
  }
  return build;
}

const DEFAULT_UTTERANCES: Utterance[] = [
  {
    id: "u_mock_1",
    role: "describer",
    playerId: "p_an",
    text: "Start with the bed against the back wall, near the left side.",
    final: true,
    source: "typed",
    t: 6200,
  },
  {
    id: "u_mock_2",
    role: "builder",
    playerId: "p_minh",
    text: "Got it! Where does the red lamp go?",
    final: true,
    source: "typed",
    t: 11800,
  },
  {
    id: "u_mock_3",
    role: "describer",
    playerId: "p_an",
    text: "Put the red lamp beside the bed.",
    final: true,
    source: "typed",
    t: 14500,
  },
  {
    id: "u_mock_4",
    role: "describer",
    playerId: "p_an",
    text: "And the blue lamp is on top of the desk on the right.",
    final: true,
    source: "typed",
    t: 23000,
  },
];

let timerHandle: number | null = null;
let countdownHandle: number | null = null;
let activeScene: Scene =
  (isDemoQueryActive() ? getSceneById("tutorial") : getSceneById("bedroom_a2")) ?? SCENES[0]!;
let internalBuild: Placement[] = [];
let playerRole: Role = "builder";
const partnerName = "Minh";

function stopTimers(): void {
  if (timerHandle !== null) {
    window.clearInterval(timerHandle);
    timerHandle = null;
  }
  if (countdownHandle !== null) {
    window.clearInterval(countdownHandle);
    countdownHandle = null;
  }
}

function makeRoomState(
  roomCode: string,
  playerId: string,
  playerName: string,
  phase: RoomPhase,
  roundNo: number,
  remainingSec: number | null,
  readyA: boolean,
  readyB: boolean,
): RoomStatePayload {
  const showTarget = playerRole === "describer" || phase === "reveal" || phase === "debrief";
  const showBuild = playerRole === "builder" || phase === "reveal" || phase === "debrief";
  const partnerRole: Role = playerRole === "describer" ? "builder" : "describer";

  return {
    roomCode,
    phase,
    roundNo,
    you: {
      playerId,
      role: playerRole,
      isHost: true,
      isSpectator: false,
    },
    players: [
      {
        id: playerId,
        name: playerName,
        role: playerRole,
        ready: readyA,
        connected: true,
        isHost: true,
      },
      {
        id: "p_partner",
        name: partnerName,
        role: partnerRole,
        ready: readyB,
        connected: true,
        isHost: false,
      },
    ],
    spectatorCount: 0,
    scene: toSceneView(activeScene, showTarget),
    remainingSec,
    paused: false,
    placedCount: internalBuild.length,
    ...(showBuild ? { build: [...internalBuild] } : {}),
    roundId: `mock_round_${roundNo}`,
  };
}

function startPlayingTimer(
  get: () => GameStoreState,
  set: (partial: Partial<GameStoreState>) => void,
): void {
  stopTimers();
  const initialSec = isDemoQueryActive()
    ? Math.min(activeScene.timeLimitSec, 90)
    : activeScene.timeLimitSec;
  set({ countdown: null, remainingSec: initialSec });

  const state = get();
  if (state.roomState) {
    set({
      roomState: makeRoomState(
        state.roomCode ?? "DEMO",
        state.playerId ?? "p_you",
        state.roomState.players[0]?.name ?? "An",
        "playing",
        state.roomState.roundNo,
        initialSec,
        true,
        true,
      ),
    });
  }

  timerHandle = window.setInterval(() => {
    const current = get().remainingSec;
    if (current === null) return;
    if (current <= 1) {
      stopTimers();
      set({ remainingSec: 0 });
      get().markDone();
      return;
    }
    set({ remainingSec: current - 1 });
  }, 1000);
}

export const useMockGameStore = create<GameStoreState>((set, get) => ({
  roomState: null,
  transcript: DEFAULT_UTTERANCES,
  countdown: null,
  remainingSec: null,
  reveal: null,
  debrief: null,
  evidence: [],
  connected: true,
  error: null,
  roomCode: null,
  playerId: null,

  async createRoom(name, _classCode) {
    savePlayerName(name);
    const roomCode = makeRoomCode();
    const playerId = "p_you";
    activeScene =
      (isDemoQueryActive() ? getSceneById("tutorial") : getSceneById("bedroom_a2")) ?? SCENES[0]!;
    internalBuild = [];
    playerRole = "builder";
    stopTimers();
    set({
      roomCode,
      playerId,
      countdown: null,
      remainingSec: null,
      reveal: null,
      debrief: null,
      evidence: [],
      transcript: [],
      error: null,
      roomState: makeRoomState(roomCode, playerId, name, "lobby", 1, null, false, true),
    });
    return { roomCode, playerId };
  },

  async joinRoom(roomCode, name, _classCode) {
    savePlayerName(name);
    const code = roomCode.trim().toUpperCase();
    const playerId = "p_you";
    internalBuild = [];
    playerRole = "builder";
    stopTimers();
    set({
      roomCode: code,
      playerId,
      countdown: null,
      remainingSec: null,
      reveal: null,
      debrief: null,
      evidence: [],
      transcript: DEFAULT_UTTERANCES,
      error: null,
      roomState: makeRoomState(code, playerId, name, "lobby", 1, null, false, true),
    });
    return { ok: true, playerId };
  },

  async rejoinRoom(roomCode, playerId) {
    const existing = get().roomState;
    if (existing && existing.roomCode === roomCode.toUpperCase()) {
      return { ok: true, playerId };
    }
    const name = getSavedPlayerName() || "An";
    const code = roomCode.trim().toUpperCase();
    internalBuild = [];
    set({
      roomCode: code,
      playerId,
      transcript: DEFAULT_UTTERANCES,
      roomState: makeRoomState(code, playerId, name, "lobby", 1, null, false, true),
    });

    try {
      const phaseParam = new URLSearchParams(window.location.search).get("phase");
      if (phaseParam === "describer") {
        mockControls.jumpToPhase("playing", "describer");
      } else if (phaseParam === "builder") {
        mockControls.jumpToPhase("playing", "builder");
      } else if (phaseParam === "builder_filled") {
        internalBuild = makeDemoMismatchBuild(activeScene);
        mockControls.jumpToPhase("playing", "builder");
      } else if (phaseParam === "reveal" || phaseParam === "debrief") {
        mockControls.jumpToPhase("debrief");
      } else if (phaseParam === "perfect") {
        mockControls.jumpToPerfectReveal();
      }
    } catch {
      // ignore URL errors
    }

    return { ok: true, playerId };
  },

  selectScene(sceneId) {
    const next = getSceneById(sceneId);
    const rs = get().roomState;
    if (!next || !rs) return;
    activeScene = next;
    internalBuild = [];
    set({
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        rs.phase,
        rs.roundNo,
        rs.remainingSec,
        false,
        true,
      ),
    });
  },

  setReady() {
    const rs = get().roomState;
    if (!rs) return;
    stopTimers();
    set({
      countdown: 3,
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        "ready",
        rs.roundNo,
        null,
        true,
        true,
      ),
    });
    let sec = 3;
    countdownHandle = window.setInterval(() => {
      sec -= 1;
      if (sec <= 0) {
        stopTimers();
        startPlayingTimer(get, set);
      } else {
        set({ countdown: sec });
      }
    }, 900);
  },

  sendBuildAction(payload: BuildActionPayload) {
    const rs = get().roomState;
    if (!rs || rs.phase !== "playing" || playerRole !== "builder") return;

    if (payload.action === "remove") {
      internalBuild = internalBuild.filter(
        (item) => item.id !== payload.instanceId && item.onTopOf !== payload.instanceId,
      );
    } else if (payload.placement) {
      const check = validateClientPlacement(
        payload.placement,
        activeScene.grid,
        activeScene.fixtures,
        internalBuild,
      );
      if (!check.valid) return;
      const sanitized: Placement = {
        ...payload.placement,
        onTopOf: check.onTopOf,
      };
      const exists = internalBuild.some((item) => item.id === sanitized.id);
      internalBuild = exists
        ? internalBuild.map((item) => (item.id === sanitized.id ? sanitized : item))
        : [...internalBuild, sanitized];
    }

    set({
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        rs.phase,
        rs.roundNo,
        get().remainingSec,
        true,
        true,
      ),
    });
  },

  sendUtterance(payload: ChatUtterancePayload) {
    const rs = get().roomState;
    const playerId = rs?.you.playerId ?? "p_you";
    const next: Utterance = {
      id: makeId("utt"),
      role: playerRole,
      playerId,
      text: payload.text,
      final: payload.final,
      source: payload.source,
      t: Date.now() % 180000,
      confidence: payload.confidence,
    };
    set((prev) => {
      const filtered = prev.transcript.filter((u) => !(u.playerId === playerId && !u.final));
      return { transcript: [...filtered, next] };
    });
  },

  markDone() {
    const rs = get().roomState;
    if (!rs) return;
    stopTimers();

    const buildSnapshot = [...internalBuild];
    const score = computeMockScore(activeScene, buildSnapshot);
    const reveal: GameRevealPayload = {
      target: activeScene.target,
      build: buildSnapshot,
      score,
      roundId: `mock_round_${rs.roundNo}`,
    };

    const { debrief, evidence } = buildMockDebrief(score, get().transcript);

    set({
      reveal,
      debrief: null,
      evidence: [],
      countdown: null,
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        "reveal",
        rs.roundNo,
        get().remainingSec,
        true,
        true,
      ),
    });

    window.setTimeout(() => {
      const latest = get().roomState;
      if (!latest || latest.phase !== "reveal") return;
      set({
        debrief,
        evidence,
        roomState: makeRoomState(
          latest.roomCode,
          latest.you.playerId,
          latest.players[0]?.name ?? "An",
          "debrief",
          latest.roundNo,
          latest.remainingSec,
          true,
          true,
        ),
      });
    }, 1200);
  },

  nextRound() {
    const rs = get().roomState;
    if (!rs) return;
    stopTimers();
    const currentIndex = SCENES.findIndex((s) => s.id === activeScene.id);
    activeScene = SCENES[(currentIndex + 1) % SCENES.length] ?? SCENES[0]!;
    playerRole = playerRole === "describer" ? "builder" : "describer";
    internalBuild = [];
    set({
      reveal: null,
      debrief: null,
      evidence: [],
      countdown: null,
      remainingSec: null,
      transcript: [],
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        "lobby",
        rs.roundNo + 1,
        null,
        false,
        true,
      ),
    });
  },

  clearError() {
    set({ error: null });
  },

  leaveRoom() {
    stopTimers();
    internalBuild = [];
    set({
      roomState: null,
      roomCode: null,
      reveal: null,
      debrief: null,
      evidence: [],
      countdown: null,
      remainingSec: null,
    });
  },
}));

/** Mock-only helper controls so reviewers can jump straight to every view. */
export const mockControls = {
  jumpToPhase(phase: RoomPhase, role?: Role) {
    const state = useMockGameStore.getState();
    const rs = state.roomState;
    if (!rs) return;
    stopTimers();
    if (role) playerRole = role;
    const name = rs.players[0]?.name ?? "An";

    if (phase === "lobby" || phase === "ready") {
      internalBuild = [];
      useMockGameStore.setState({
        countdown: null,
        remainingSec: null,
        reveal: null,
        debrief: null,
        evidence: [],
        roomState: makeRoomState(
          rs.roomCode,
          rs.you.playerId,
          name,
          phase,
          rs.roundNo,
          null,
          phase === "ready",
          true,
        ),
      });
      return;
    }

    if (phase === "playing") {
      if (playerRole === "describer" && internalBuild.length === 0) {
        internalBuild = activeScene.target.slice(0, 3);
      }
      const sec = isDemoQueryActive() ? 90 : activeScene.timeLimitSec;
      useMockGameStore.setState({
        reveal: null,
        debrief: null,
        evidence: [],
        transcript: DEFAULT_UTTERANCES,
        countdown: null,
        remainingSec: sec,
        roomState: makeRoomState(
          rs.roomCode,
          rs.you.playerId,
          name,
          "playing",
          rs.roundNo,
          sec,
          true,
          true,
        ),
      });
      timerHandle = window.setInterval(() => {
        const cur = useMockGameStore.getState().remainingSec;
        if (cur === null || cur <= 1) {
          stopTimers();
          return;
        }
        useMockGameStore.setState({ remainingSec: cur - 1 });
      }, 1000);
      return;
    }

    if (phase === "reveal" || phase === "debrief") {
      if (internalBuild.length === 0) {
        internalBuild = makeDemoMismatchBuild(activeScene);
      }
      const score = computeMockScore(activeScene, internalBuild);
      const { debrief, evidence } = buildMockDebrief(score, state.transcript);
      useMockGameStore.setState({
        reveal: {
          target: activeScene.target,
          build: [...internalBuild],
          score,
          roundId: `mock_${rs.roundNo}`,
        },
        debrief: phase === "debrief" ? debrief : null,
        evidence: phase === "debrief" ? evidence : [],
        roomState: makeRoomState(
          rs.roomCode,
          rs.you.playerId,
          name,
          phase,
          rs.roundNo,
          42,
          true,
          true,
        ),
      });
    }
  },

  jumpToPerfectReveal() {
    const state = useMockGameStore.getState();
    const rs = state.roomState;
    if (!rs) return;
    stopTimers();
    internalBuild = activeScene.target.map((p) => ({ ...p }));
    const score = computeMockScore(activeScene, internalBuild);
    const { debrief, evidence } = buildMockDebrief(score, state.transcript);
    useMockGameStore.setState({
      reveal: {
        target: activeScene.target,
        build: [...internalBuild],
        score,
        roundId: `mock_${rs.roundNo}`,
      },
      debrief,
      evidence,
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        "debrief",
        rs.roundNo,
        118,
        true,
        true,
      ),
    });
  },

  setTimerSec(sec: number) {
    useMockGameStore.setState({ remainingSec: sec });
  },

  switchRole(role: Role) {
    const rs = useMockGameStore.getState().roomState;
    if (!rs) return;
    playerRole = role;
    useMockGameStore.setState({
      roomState: makeRoomState(
        rs.roomCode,
        rs.you.playerId,
        rs.players[0]?.name ?? "An",
        rs.phase,
        rs.roundNo,
        useMockGameStore.getState().remainingSec,
        true,
        true,
      ),
    });
  },

  togglePause() {
    const rs = useMockGameStore.getState().roomState;
    if (!rs) return;
    useMockGameStore.setState({
      roomState: {
        ...rs,
        paused: !rs.paused,
        pauseReason: !rs.paused ? "Partner disconnected" : undefined,
      },
    });
  },
};
