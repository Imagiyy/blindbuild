import {
  CLIENT_EVENTS,
  type ClientToServerEvents,
  type RoomJoinAck,
  type ServerToClientEvents,
} from "@bb/shared";
import { io, type Socket } from "socket.io-client";

export type BlindBuildSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const SESSION_STORAGE_KEYS = {
  roomCode: "bb_room_code",
  playerId: "bb_player_id",
  playerName: "bb_player_name",
  /** v1.4: secret needed to rejoin; player ids alone are public. */
  sessionToken: "bb_session_token",
} as const;

export interface StoredSession {
  roomCode: string | null;
  playerId: string | null;
  sessionToken: string | null;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function getStoredSession(): StoredSession {
  const storage = getStorage();
  if (!storage) return { roomCode: null, playerId: null, sessionToken: null };
  const roomCode = storage.getItem(SESSION_STORAGE_KEYS.roomCode);
  const playerId = storage.getItem(SESSION_STORAGE_KEYS.playerId);
  const sessionToken = storage.getItem(SESSION_STORAGE_KEYS.sessionToken);
  return {
    roomCode: roomCode ? roomCode.trim().toUpperCase() : null,
    playerId: playerId ? playerId.trim() : null,
    sessionToken: sessionToken ? sessionToken.trim() : null,
  };
}

export function saveStoredSession(
  roomCode: string,
  playerId: string,
  playerName?: string,
  sessionToken?: string,
): void {
  const storage = getStorage();
  if (!storage) return;
  storage.setItem(SESSION_STORAGE_KEYS.roomCode, roomCode.trim().toUpperCase());
  storage.setItem(SESSION_STORAGE_KEYS.playerId, playerId.trim());
  if (playerName !== undefined) {
    storage.setItem(SESSION_STORAGE_KEYS.playerName, playerName.trim());
  }
  if (sessionToken !== undefined) {
    storage.setItem(SESSION_STORAGE_KEYS.sessionToken, sessionToken);
  }
}

export function clearStoredSession(): void {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(SESSION_STORAGE_KEYS.roomCode);
  storage.removeItem(SESSION_STORAGE_KEYS.playerId);
  storage.removeItem(SESSION_STORAGE_KEYS.sessionToken);
}

/**
 * Shared typed Socket.IO client connecting to the same origin.
 * In dev, Vite proxies /socket.io (ws: true) to the server.
 */
export const socket: BlindBuildSocket = io({
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 5000,
  transports: ["websocket", "polling"],
});

export type RejoinListener = (ack: RoomJoinAck) => void;

let hasConnectedOnce = false;
let autoRejoinWired = false;
const rejoinListeners = new Set<RejoinListener>();

export function onAutoRejoinResult(listener: RejoinListener): () => void {
  rejoinListeners.add(listener);
  return () => {
    rejoinListeners.delete(listener);
  };
}

function shouldAutoRejoinOnConnect(sessionRoomCode: string, isReconnect: boolean): boolean {
  if (isReconnect) return true;
  if (typeof window === "undefined") return false;
  const match = /^\/room\/([A-Za-z0-9]{4})\/?$/.exec(window.location.pathname);
  if (!match || !match[1]) return false;
  return match[1].toUpperCase() === sessionRoomCode;
}

export function wireAutoRejoin(target: BlindBuildSocket = socket): void {
  if (autoRejoinWired && target === socket) return;
  if (target === socket) autoRejoinWired = true;

  target.on("connect", () => {
    const isReconnect = hasConnectedOnce;
    hasConnectedOnce = true;

    const { roomCode, playerId, sessionToken } = getStoredSession();
    if (!roomCode || !playerId || !sessionToken) return;
    if (!shouldAutoRejoinOnConnect(roomCode, isReconnect)) return;

    target.emit(
      CLIENT_EVENTS.ROOM_REJOIN,
      { roomCode, playerId, sessionToken },
      (res: RoomJoinAck) => {
        if (!res.ok) {
          clearStoredSession();
        }
        for (const listener of rejoinListeners) {
          listener(res);
        }
      },
    );
  });
}

wireAutoRejoin(socket);
