import type {
  BuildActionPayload,
  ChatUtterancePayload,
  Debrief,
  Evidence,
  GameRevealPayload,
  RoomCreateAck,
  RoomJoinAck,
  RoomStatePayload,
  ServerErrorPayload,
  Utterance,
} from "@bb/shared";

/**
 * Exact 1:1 mirror of Lane A's `client/src/store.ts` API (posted in swarm board #5).
 * Keeping this interface aligned lets `Room.tsx` & `Home.tsx` swap between mock mode
 * and the real Socket.IO Zustand store with zero UI changes.
 */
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
  clearError: () => void;
  leaveRoom: () => void;
}
