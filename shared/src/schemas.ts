import { z } from "zod";
import type {
  BuildError,
  Debrief,
  DebriefItem,
  Evidence,
  Fixture,
  MoveEvent,
  ObjectKind,
  Placement,
  RoundRecord,
  Scene,
  ScoreResult,
  Utterance,
} from "./types.js";

export const LevelSchema = z.enum(["A2", "B1", "B2"]);
export const RotationSchema = z.union([
  z.literal(0),
  z.literal(90),
  z.literal(180),
  z.literal(270),
]);
export const ColorSchema = z.enum(["red", "blue", "green", "yellow", "white", "black", "brown"]);
export const RoleSchema = z.enum(["describer", "builder"]);
export const FixtureKindSchema = z.enum(["door", "window", "rug", "wall_shelf", "board"]);
export const SceneThemeSchema = z.enum([
  "bedroom",
  "classroom",
  "kitchen",
  "living_room",
  "hotel_lobby",
  "hospital_ward",
  "office",
]);
export const UtteranceSourceSchema = z.enum(["speech", "typed"]);
export const MoveActionSchema = z.enum(["place", "move", "rotate", "remove"]);
export const ErrorTypeSchema = z.enum([
  "missing",
  "extra",
  "wrong_color",
  "wrong_position",
  "wrong_side",
  "wrong_depth",
  "wrong_support",
  "wrong_rotation",
]);
export const RoomPhaseSchema = z.enum(["lobby", "ready", "playing", "reveal", "debrief", "ended"]);

export const ObjectKindSchema: z.ZodType<ObjectKind> = z.object({
  kind: z.string().min(1),
  label: z.string().min(1),
  synonyms: z.array(z.string().min(1)),
  footprint: z.object({
    w: z.number().int().positive(),
    h: z.number().int().positive(),
  }),
  orientable: z.boolean(),
  colors: z.array(ColorSchema).optional(),
  canStackOn: z.array(z.string().min(1)).optional(),
});

export const PlacementSchema: z.ZodType<Placement> = z.object({
  id: z.string().min(1),
  kind: z.string().min(1),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  rotation: RotationSchema,
  color: ColorSchema.optional(),
  onTopOf: z.string().min(1).optional(),
});

export const FixtureSchema: z.ZodType<Fixture> = z.object({
  id: z.string().min(1),
  kind: FixtureKindSchema,
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
});

export const TrayItemSchema = z.object({
  kind: z.string().min(1),
  color: ColorSchema.optional(),
  count: z.number().int().positive(),
});

export const SceneSchema: z.ZodType<Scene> = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  theme: SceneThemeSchema,
  level: LevelSchema,
  grid: z.object({
    cols: z.number().int().positive(),
    rows: z.number().int().positive(),
  }),
  fixtures: z.array(FixtureSchema),
  target: z.array(PlacementSchema),
  tray: z.array(TrayItemSchema),
  vocabFocus: z.array(z.string().min(1)),
  timeLimitSec: z.number().int().positive(),
  hintsVi: z.record(z.string(), z.string()).optional(),
});

export const UtteranceSchema: z.ZodType<Utterance> = z.object({
  id: z.string().min(1),
  role: RoleSchema,
  playerId: z.string().min(1),
  text: z.string(),
  final: z.boolean(),
  source: UtteranceSourceSchema,
  t: z.number().nonnegative(),
  confidence: z.number().min(0).max(1).optional(),
});

export const MoveEventSchema: z.ZodType<MoveEvent> = z.object({
  id: z.string().min(1),
  playerId: z.string().min(1),
  action: MoveActionSchema,
  placement: PlacementSchema.nullable(),
  instanceId: z.string().min(1),
  t: z.number().nonnegative(),
});

export const BuildErrorSchema: z.ZodType<BuildError> = z.object({
  id: z.string().min(1),
  type: ErrorTypeSchema,
  instanceId: z.string().min(1),
  reference: z.string().optional(),
  expected: z.string(),
  actual: z.string(),
  severity: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  lastMoveT: z.number().nonnegative().optional(),
});

export const EvidenceSchema: z.ZodType<Evidence> = z.object({
  errorId: z.string().min(1),
  quotes: z.array(
    z.object({
      utteranceId: z.string().min(1),
      text: z.string(),
      t: z.number().nonnegative(),
      role: RoleSchema,
    }),
  ),
  phrasesFound: z.array(z.string()),
  ruleTip: z
    .object({
      pattern: z.string(),
      suggestion: z.string(),
      why: z.string(),
    })
    .optional(),
});

export const ScoreResultSchema: z.ZodType<ScoreResult> = z.object({
  total: z.number().min(0).max(100),
  positionScore: z.number().min(0).max(100),
  relationScore: z.number().min(0).max(100),
  perObject: z.array(
    z.object({
      instanceId: z.string().min(1),
      score: z.number().min(0).max(1),
      matchedTo: z.string().optional(),
    }),
  ),
  errors: z.array(BuildErrorSchema),
  stars: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
});

export const DebriefItemSchema: z.ZodType<DebriefItem> = z.object({
  errorId: z.string().min(1),
  said: z.string(),
  whatHappened: z.string(),
  tryInstead: z.string(),
  why: z.string(),
  viHint: z.string().optional(),
});

export const DebriefSchema: z.ZodType<Debrief> = z.object({
  headline: z.string(),
  praise: z.array(z.string()),
  items: z.array(DebriefItemSchema),
  overallTip: z.string(),
  source: z.enum(["llm", "template"]),
});

export const RoundRecordSchema: z.ZodType<RoundRecord> = z.object({
  roundNo: z.number().int().positive(),
  sceneId: z.string().min(1),
  describerId: z.string().min(1),
  builderId: z.string().min(1),
  startedAt: z.number().nonnegative(),
  endedAt: z.number().nonnegative(),
  utterances: z.array(UtteranceSchema),
  moves: z.array(MoveEventSchema),
  finalBuild: z.array(PlacementSchema),
  score: ScoreResultSchema,
  evidence: z.array(EvidenceSchema),
  debrief: DebriefSchema,
});
