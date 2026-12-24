import type { ClientToServerEvents, ServerToClientEvents } from "@bb/shared";
import { io, type Socket } from "socket.io-client";

export type BlindBuildSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Shared typed Socket.IO client connecting to the same origin.
 * In dev, Vite proxies /socket.io (ws: true) to the server.
 * Lane A owns reconnection/rejoin and store wiring.
 */
export const socket: BlindBuildSocket = io({
  autoConnect: true,
  transports: ["websocket", "polling"],
});
