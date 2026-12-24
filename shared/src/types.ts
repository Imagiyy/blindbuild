export type Level = "A2" | "B1" | "B2";
export type Rotation = 0 | 90 | 180 | 270;
export type Color = "red" | "blue" | "green" | "yellow" | "white" | "black" | "brown";
export type Role = "describer" | "builder";

export interface ObjectKind {
  kind: string; // "lamp"
  label: string; // "lamp"
  synonyms: string[]; // ["light", "table lamp", "desk lamp"]
  footprint: { w: number; h: number }; // in cells, before rotation
  orientable: boolean; // does facing matter (bed, sofa, chair)?
  colors?: Color[]; // colours this kind can come in
  canStackOn?: string[]; // kinds it may sit on top of, e.g. lamp on "desk"
}

export interface Placement {
  id: string; // instance id, e.g. "lamp_red"
  kind: string;
  x: number;
  y: number; // top-left cell
  rotation: Rotation;
  color?: Color;
  onTopOf?: string; // instance id of the supporting object, if stacked
}

export interface Fixture {
  // shown to BOTH players as anchors; never moved
  id: string;
  kind: "door" | "window" | "rug" | "wall_shelf" | "board";
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Scene {
  id: string; // "bedroom_a2"
  title: string; // "Ana's bedroom"
  theme:
    | "bedroom"
    | "classroom"
    | "kitchen"
    | "living_room"
    | "hotel_lobby"
    | "hospital_ward"
    | "office";
  level: Level;
  grid: { cols: number; rows: number }; // default 10 x 8
  fixtures: Fixture[];
  target: Placement[];
  tray: { kind: string; color?: Color; count: number }[]; // target items + distractors
  vocabFocus: string[]; // ["to the left of", "between", "in the corner"]
  timeLimitSec: number; // A2: 300, B1: 240, B2: 180
  hintsVi?: Record<string, string>; // optional Vietnamese glosses for vocab
}

export interface Utterance {
  id: string;
  role: Role;
  playerId: string;
  text: string;
  final: boolean;
  source: "speech" | "typed";
  t: number; // ms since round start, stamped by the SERVER on receipt
  confidence?: number;
}

export interface MoveEvent {
  id: string;
  playerId: string;
  action: "place" | "move" | "rotate" | "remove";
  placement: Placement | null; // state after the action (null if removed)
  instanceId: string;
  t: number; // server-stamped
}

export type ErrorType =
  | "missing" // in target, never placed
  | "extra" // placed but not in target (a distractor)
  | "wrong_color" // right kind, wrong colour (adjective problem)
  | "wrong_position" // far off, no specific relation explains it
  | "wrong_side" // left/right flipped relative to a reference
  | "wrong_depth" // front/back (near door vs near far wall) flipped
  | "wrong_support" // on vs under / next to
  | "wrong_rotation"; // facing the wrong way

export interface BuildError {
  id: string;
  type: ErrorType;
  instanceId: string; // target instance (or built instance for "extra")
  reference?: string; // the other object/fixture in the relation, e.g. "bed"
  expected: string; // human-readable: "left of the bed"
  actual: string; // "right of the bed"
  severity: 1 | 2 | 3;
  lastMoveT?: number; // when B last touched it
}

export interface Evidence {
  errorId: string;
  quotes: { utteranceId: string; text: string; t: number; role: Role }[];
  phrasesFound: string[]; // spatial phrases detected in the quotes, e.g. ["beside"]
  ruleTip?: { pattern: string; suggestion: string; why: string }; // from the lexicon
}

export interface ScoreResult {
  total: number; // 0..100
  positionScore: number; // 0..100
  relationScore: number; // 0..100
  perObject: { instanceId: string; score: number; matchedTo?: string }[];
  errors: BuildError[];
  stars: 0 | 1 | 2 | 3; // >=85: 3, >=65: 2, >=40: 1
}

export interface DebriefItem {
  errorId: string;
  said: string; // quote, verbatim from transcript, or "" if nothing relevant was said
  whatHappened: string; // "Your partner put the lamp on the right side of the bed."
  tryInstead: string; // "to the left of the bed"
  why: string; // one short sentence
  viHint?: string;
}

export interface Debrief {
  headline: string; // fun, one line: "Two very different bedrooms!"
  praise: string[]; // 1-2 things that went well, with quotes
  items: DebriefItem[]; // max 4, most severe first
  overallTip: string;
  source: "llm" | "template";
}

export type RoomPhase = "lobby" | "ready" | "playing" | "reveal" | "debrief" | "ended";

export interface RoundRecord {
  roundNo: number;
  sceneId: string;
  describerId: string;
  builderId: string;
  startedAt: number;
  endedAt: number;
  utterances: Utterance[];
  moves: MoveEvent[];
  finalBuild: Placement[];
  score: ScoreResult;
  evidence: Evidence[];
  debrief: Debrief;
}
