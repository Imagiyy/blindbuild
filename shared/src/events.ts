import { z } from "zod";
import {
  DebriefSchema,
  EvidenceSchema,
  FixtureSchema,
  LevelSchema,
  MoveActionSchema,
  PlacementSchema,
  RoleSchema,
  RoomPhaseSchema,
  SceneThemeSchema,
  ScoreResultSchema,
  TrayItemSchema,
  UtteranceSchema,
  UtteranceSourceSchema,
} from "./schemas.js";

/**
 * Contract version: v1.2 (v1 frozen at M0; v1.1 living_room theme; v1.2 demo flag + rtc:signal voice relay; v1.3 previousTotal on reveal + survey:submit; v1.4 secret sessionToken required to rejoin; v1.5 rtc:signal conn/to connection ids).
 * Only the orchestrator edits shared/src/types.ts and shared/src/events.ts.
 * Request changes in docs/HANDOFF.md under "## Requests".
 */

export const CLIENT_EVENTS = {
  ROOM_CREATE: "room:create",
  ROOM_JOIN: "room:join",
  ROOM_REJOIN: "room:rejoin",
  GAME_SELECT_SCENE: "game:selectScene",
  GAME_READY: "game:ready",
  BUILD_ACTION: "build:action",
  CHAT_UTTERANCE: "chat:utterance",
  GAME_DONE: "game:done",
  GAME_NEXT_ROUND: "game:nextRound",
  RTC_SIGNAL: "rtc:signal",
  SURVEY_SUBMIT: "survey:submit",
} as const;

export const SERVER_EVENTS = {
  ROOM_STATE: "room:state",
  GAME_COUNTDOWN: "game:countdown",
  GAME_TICK: "game:tick",
  BUILD_STATE: "build:state",
  CHAT_UTTERANCE: "chat:utterance",
  GAME_REVEAL: "game:reveal",
  GAME_DEBRIEF: "game:debrief",
  RTC_SIGNAL: "rtc:signal",
  ERROR: "error",
} as const;

// --- Client -> Server payload schemas ---

export const RoomCreatePayloadSchema = z.object({
  name: z.string().trim().min(1).max(32),
  classCode: z.string().trim().min(4).max(12).optional(),
  /** v1.2: demo rooms cap every round timer at 90s and show a Demo badge. */
  demo: z.boolean().optional(),
});
export type RoomCreatePayload = z.infer<typeof RoomCreatePayloadSchema>;

export const RoomCreateAckSchema = z.object({
  roomCode: z.string().length(4),
  playerId: z.string().min(1).optional(),
  /** v1.4: secret for room:rejoin. Only ever sent to this player; never in room:state. */
  sessionToken: z.string().min(16).optional(),
});
export type RoomCreateAck = z.infer<typeof RoomCreateAckSchema>;

export const RoomJoinPayloadSchema = z.object({
  roomCode: z.string().trim().toUpperCase().length(4),
  name: z.string().trim().min(1).max(32),
  classCode: z.string().trim().min(4).max(12).optional(),
});
export type RoomJoinPayload = z.infer<typeof RoomJoinPayloadSchema>;

export const RoomJoinAckSchema = z.object({
  ok: z.boolean(),
  playerId: z.string().min(1).optional(),
  isSpectator: z.boolean().optional(),
  /** v1.4: secret for room:rejoin. Only ever sent to this player; never in room:state. */
  sessionToken: z.string().min(16).optional(),
  error: z.string().optional(),
});
export type RoomJoinAck = z.infer<typeof RoomJoinAckSchema>;

export const RoomRejoinPayloadSchema = z.object({
  roomCode: z.string().trim().toUpperCase().length(4),
  playerId: z.string().min(1),
  /** v1.4: player ids are public (room:state), so the token is what proves the seat is yours. */
  sessionToken: z.string().min(16).max(128),
});
export type RoomRejoinPayload = z.infer<typeof RoomRejoinPayloadSchema>;

export const GameSelectScenePayloadSchema = z.object({
  sceneId: z.string().min(1),
});
export type GameSelectScenePayload = z.infer<typeof GameSelectScenePayloadSchema>;

export const GameReadyPayloadSchema = z.object({});
export type GameReadyPayload = z.infer<typeof GameReadyPayloadSchema>;

export const BuildActionPayloadSchema = z.object({
  action: MoveActionSchema,
  instanceId: z.string().min(1),
  placement: PlacementSchema.optional(),
});
export type BuildActionPayload = z.infer<typeof BuildActionPayloadSchema>;

export const ChatUtterancePayloadSchema = z.object({
  text: z.string().trim().min(1).max(500),
  final: z.boolean(),
  source: UtteranceSourceSchema,
  confidence: z.number().min(0).max(1).optional(),
});
export type ChatUtterancePayload = z.infer<typeof ChatUtterancePayloadSchema>;

export const GameDonePayloadSchema = z.object({});
export type GameDonePayload = z.infer<typeof GameDonePayloadSchema>;

export const GameNextRoundPayloadSchema = z.object({});
export type GameNextRoundPayload = z.infer<typeof GameNextRoundPayloadSchema>;

// --- Server -> Client payload schemas ---

export const PlayerSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  role: RoleSchema.nullable(),
  ready: z.boolean(),
  connected: z.boolean(),
  isHost: z.boolean(),
});
export type PlayerSummary = z.infer<typeof PlayerSummarySchema>;

/**
 * Role-filtered scene metadata sent in room:state.
 * SECURITY: `target` is OPTIONAL and MUST be omitted for builders before reveal.
 */
export const RoomSceneViewSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  theme: SceneThemeSchema,
  level: LevelSchema,
  grid: z.object({
    cols: z.number().int().positive(),
    rows: z.number().int().positive(),
  }),
  fixtures: z.array(FixtureSchema),
  tray: z.array(TrayItemSchema),
  vocabFocus: z.array(z.string()),
  timeLimitSec: z.number().int().positive(),
  hintsVi: z.record(z.string(), z.string()).optional(),
  target: z.array(PlacementSchema).optional(),
});
export type RoomSceneView = z.infer<typeof RoomSceneViewSchema>;

/**
 * Role-filtered public state emitted on `room:state`:
 * - Builder NEVER receives `scene.target` before phase is `reveal` | `debrief`.
 * - Describer NEVER receives `build` placements during `playing` (only `placedCount`).
 */
export const RoomStatePayloadSchema = z.object({
  roomCode: z.string().length(4),
  phase: RoomPhaseSchema,
  roundNo: z.number().int().nonnegative(),
  classCode: z.string().optional(),
  you: z.object({
    playerId: z.string().min(1),
    role: RoleSchema.nullable(),
    isHost: z.boolean(),
    isSpectator: z.boolean(),
  }),
  players: z.array(PlayerSummarySchema),
  spectatorCount: z.number().int().nonnegative(),
  scene: RoomSceneViewSchema.nullable(),
  remainingSec: z.number().nonnegative().nullable(),
  paused: z.boolean(),
  pauseReason: z.string().optional(),
  placedCount: z.number().int().nonnegative(),
  build: z.array(PlacementSchema).optional(),
  roundId: z.string().optional(),
  /** v1.2 */
  demo: z.boolean().optional(),
});
export type RoomStatePayload = z.infer<typeof RoomStatePayloadSchema>;

export const GameCountdownPayloadSchema = z.object({
  secondsLeft: z.number().int().nonnegative(),
});
export type GameCountdownPayload = z.infer<typeof GameCountdownPayloadSchema>;

export const GameTickPayloadSchema = z.object({
  remainingSec: z.number().nonnegative(),
});
export type GameTickPayload = z.infer<typeof GameTickPayloadSchema>;

export const BuildStatePayloadSchema = z.object({
  placements: z.array(PlacementSchema).optional(),
  placedCount: z.number().int().nonnegative(),
});
export type BuildStatePayload = z.infer<typeof BuildStatePayloadSchema>;

export const GameRevealPayloadSchema = z.object({
  target: z.array(PlacementSchema),
  build: z.array(PlacementSchema),
  score: ScoreResultSchema,
  roundId: z.string().optional(),
  /** v1.3: this pair's total in the previous round of the same room, if any. */
  previousTotal: z.number().int().min(0).max(100).optional(),
});
export type GameRevealPayload = z.infer<typeof GameRevealPayloadSchema>;

export const GameDebriefPayloadSchema = z.object({
  debrief: DebriefSchema,
  evidence: z.array(EvidenceSchema),
  roundId: z.string().optional(),
});
export type GameDebriefPayload = z.infer<typeof GameDebriefPayloadSchema>;

export const ServerErrorPayloadSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
});
export type ServerErrorPayload = z.infer<typeof ServerErrorPayloadSchema>;

// --- v1.2: WebRTC voice signalling (relayed by the server to the other player only) ---

export const RtcDescriptionSchema = z.object({
  type: z.enum(["offer", "answer"]),
  sdp: z.string().max(20_000),
});

export const RtcCandidateSchema = z.object({
  candidate: z.string().max(2_000),
  sdpMid: z.string().max(64).nullable().optional(),
  sdpMLineIndex: z.number().int().min(0).max(64).nullable().optional(),
  usernameFragment: z.string().max(256).nullable().optional(),
});

export const RtcConnIdSchema = z.string().min(1).max(64);

export const RtcSignalPayloadSchema = z
  .object({
    description: RtcDescriptionSchema.optional(),
    candidate: RtcCandidateSchema.nullable().optional(),
    /** "hello" asks the partner to (re)start negotiation, e.g. after a reload. */
    hello: z.literal(true).optional(),
    /** v1.5: id of the sender's peer connection, so stale signals from a closed one are dropped. */
    conn: RtcConnIdSchema.optional(),
    /** v1.5: id of the receiver's peer connection this signal is meant for (absent = any/new). */
    to: RtcConnIdSchema.optional(),
  })
  .refine((v) => Boolean(v.description) || v.candidate !== undefined || v.hello === true, {
    error: "rtc:signal needs description, candidate or hello",
  });
export type RtcSignalPayload = z.infer<typeof RtcSignalPayloadSchema>;

export const RtcSignalRelayPayloadSchema = z.object({
  fromPlayerId: z.string().min(1),
  description: RtcDescriptionSchema.optional(),
  candidate: RtcCandidateSchema.nullable().optional(),
  hello: z.literal(true).optional(),
  conn: RtcConnIdSchema.optional(),
  to: RtcConnIdSchema.optional(),
});
export type RtcSignalRelayPayload = z.infer<typeof RtcSignalRelayPayloadSchema>;

// --- v1.3: 2-question playtest survey (BUILD_BRIEF §17b) ---

export const SurveySubmitPayloadSchema = z.object({
  roundId: z.string().min(1).max(64),
  useful: z.number().int().min(1).max(5),
  playAgain: z.boolean(),
  why: z.string().trim().max(280).optional(),
});
export type SurveySubmitPayload = z.infer<typeof SurveySubmitPayloadSchema>;

export const SurveySubmitAckSchema = z.object({ ok: z.boolean(), error: z.string().optional() });
export type SurveySubmitAck = z.infer<typeof SurveySubmitAckSchema>;

export const ClientEventSchemas = {
  [CLIENT_EVENTS.ROOM_CREATE]: RoomCreatePayloadSchema,
  [CLIENT_EVENTS.ROOM_JOIN]: RoomJoinPayloadSchema,
  [CLIENT_EVENTS.ROOM_REJOIN]: RoomRejoinPayloadSchema,
  [CLIENT_EVENTS.GAME_SELECT_SCENE]: GameSelectScenePayloadSchema,
  [CLIENT_EVENTS.GAME_READY]: GameReadyPayloadSchema,
  [CLIENT_EVENTS.BUILD_ACTION]: BuildActionPayloadSchema,
  [CLIENT_EVENTS.CHAT_UTTERANCE]: ChatUtterancePayloadSchema,
  [CLIENT_EVENTS.GAME_DONE]: GameDonePayloadSchema,
  [CLIENT_EVENTS.GAME_NEXT_ROUND]: GameNextRoundPayloadSchema,
  [CLIENT_EVENTS.RTC_SIGNAL]: RtcSignalPayloadSchema,
  [CLIENT_EVENTS.SURVEY_SUBMIT]: SurveySubmitPayloadSchema,
} as const;

export const ServerEventSchemas = {
  [SERVER_EVENTS.ROOM_STATE]: RoomStatePayloadSchema,
  [SERVER_EVENTS.GAME_COUNTDOWN]: GameCountdownPayloadSchema,
  [SERVER_EVENTS.GAME_TICK]: GameTickPayloadSchema,
  [SERVER_EVENTS.BUILD_STATE]: BuildStatePayloadSchema,
  [SERVER_EVENTS.CHAT_UTTERANCE]: UtteranceSchema,
  [SERVER_EVENTS.GAME_REVEAL]: GameRevealPayloadSchema,
  [SERVER_EVENTS.GAME_DEBRIEF]: GameDebriefPayloadSchema,
  [SERVER_EVENTS.RTC_SIGNAL]: RtcSignalRelayPayloadSchema,
  [SERVER_EVENTS.ERROR]: ServerErrorPayloadSchema,
} as const;

export interface ClientToServerEvents {
  [CLIENT_EVENTS.ROOM_CREATE]: (
    payload: RoomCreatePayload,
    ack: (res: RoomCreateAck) => void,
  ) => void;
  [CLIENT_EVENTS.ROOM_JOIN]: (payload: RoomJoinPayload, ack: (res: RoomJoinAck) => void) => void;
  [CLIENT_EVENTS.ROOM_REJOIN]: (
    payload: RoomRejoinPayload,
    ack?: (res: RoomJoinAck) => void,
  ) => void;
  [CLIENT_EVENTS.GAME_SELECT_SCENE]: (payload: GameSelectScenePayload) => void;
  [CLIENT_EVENTS.GAME_READY]: (payload: GameReadyPayload) => void;
  [CLIENT_EVENTS.BUILD_ACTION]: (payload: BuildActionPayload) => void;
  [CLIENT_EVENTS.CHAT_UTTERANCE]: (payload: ChatUtterancePayload) => void;
  [CLIENT_EVENTS.GAME_DONE]: (payload: GameDonePayload) => void;
  [CLIENT_EVENTS.GAME_NEXT_ROUND]: (payload: GameNextRoundPayload) => void;
  [CLIENT_EVENTS.RTC_SIGNAL]: (payload: RtcSignalPayload) => void;
  [CLIENT_EVENTS.SURVEY_SUBMIT]: (
    payload: SurveySubmitPayload,
    ack: (res: SurveySubmitAck) => void,
  ) => void;
}

export interface ServerToClientEvents {
  [SERVER_EVENTS.ROOM_STATE]: (payload: RoomStatePayload) => void;
  [SERVER_EVENTS.GAME_COUNTDOWN]: (payload: GameCountdownPayload) => void;
  [SERVER_EVENTS.GAME_TICK]: (payload: GameTickPayload) => void;
  [SERVER_EVENTS.BUILD_STATE]: (payload: BuildStatePayload) => void;
  [SERVER_EVENTS.CHAT_UTTERANCE]: (payload: z.infer<typeof UtteranceSchema>) => void;
  [SERVER_EVENTS.GAME_REVEAL]: (payload: GameRevealPayload) => void;
  [SERVER_EVENTS.GAME_DEBRIEF]: (payload: GameDebriefPayload) => void;
  [SERVER_EVENTS.RTC_SIGNAL]: (payload: RtcSignalRelayPayload) => void;
  [SERVER_EVENTS.ERROR]: (payload: ServerErrorPayload) => void;
}
