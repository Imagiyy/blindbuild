import type {
  ChatUtterancePayload,
  Debrief,
  Evidence,
  Placement,
  Role,
  RoomSceneView,
  ScoreResult,
  Utterance,
} from "@bb/shared";
import { DebriefView } from "../debrief/index.js";
import { MicButton, TranscriptPanel } from "../speech/index.js";

export interface TranscriptPanelSlotProps {
  utterances: Utterance[];
  role: Role;
  onSendTyped: (payload: ChatUtterancePayload) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function TranscriptPanelSlot(props: TranscriptPanelSlotProps) {
  return <TranscriptPanel {...props} />;
}

export interface MicButtonSlotProps {
  role: Role;
  disabled?: boolean;
  onSendUtterance?: (payload: ChatUtterancePayload) => void;
}

export function MicButtonSlot(props: MicButtonSlotProps) {
  return <MicButton {...props} />;
}

export interface DebriefSlotProps {
  debrief: Debrief | null;
  evidence: Evidence[];
  scene: RoomSceneView;
  target: Placement[];
  build: Placement[];
  score: ScoreResult;
  viHints: boolean;
  onNextRound: () => void;
  roundId?: string;
}

export function DebriefSlot(props: DebriefSlotProps) {
  return <DebriefView {...props} />;
}
