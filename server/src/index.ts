import "dotenv/config";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLIENT_EVENTS,
  ClientEventSchemas,
  SERVER_EVENTS,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from "@bb/shared";
import express from "express";
import { Server } from "socket.io";
import type { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const CLIENT_DIST = path.resolve(__dirname, "../../client/dist");

const app = express();
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "blindbuild",
    timestamp: new Date().toISOString(),
  });
});

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/socket.io/")) {
      next();
      return;
    }
    res.sendFile(path.join(CLIENT_DIST, "index.html"));
  });
}

const httpServer = http.createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: {
    origin: process.env.PUBLIC_URL || true,
    credentials: true,
  },
});

function parsePayload<T extends z.ZodTypeAny>(
  schema: T,
  raw: unknown,
  eventName: string,
  socketId: string,
): z.infer<T> | null {
  const result = schema.safeParse(raw);
  if (!result.success) {
    console.warn(`[socket ${socketId}] invalid payload for ${eventName}:`, result.error.flatten());
    return null;
  }
  return result.data;
}

io.on("connection", (socket) => {
  console.info(`[socket] connected: ${socket.id}`);

  socket.on(CLIENT_EVENTS.ROOM_CREATE, (raw, ack) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.ROOM_CREATE],
      raw,
      CLIENT_EVENTS.ROOM_CREATE,
      socket.id,
    );
    if (!payload) {
      socket.emit(SERVER_EVENTS.ERROR, { code: "INVALID_PAYLOAD", message: "Invalid room:create" });
      return;
    }
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.ROOM_CREATE}`, payload);
    if (typeof ack === "function") {
      ack({ roomCode: "TODO" });
    }
  });

  socket.on(CLIENT_EVENTS.ROOM_JOIN, (raw, ack) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.ROOM_JOIN],
      raw,
      CLIENT_EVENTS.ROOM_JOIN,
      socket.id,
    );
    if (!payload) {
      if (typeof ack === "function") ack({ ok: false, error: "Invalid payload" });
      return;
    }
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.ROOM_JOIN}`, payload);
    if (typeof ack === "function") {
      ack({ ok: false, error: "Not implemented yet (Lane A)" });
    }
  });

  socket.on(CLIENT_EVENTS.ROOM_REJOIN, (raw, ack) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.ROOM_REJOIN],
      raw,
      CLIENT_EVENTS.ROOM_REJOIN,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.ROOM_REJOIN}`, payload);
    if (typeof ack === "function") {
      ack({ ok: false, error: "Not implemented yet (Lane A)" });
    }
  });

  socket.on(CLIENT_EVENTS.GAME_SELECT_SCENE, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.GAME_SELECT_SCENE],
      raw,
      CLIENT_EVENTS.GAME_SELECT_SCENE,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.GAME_SELECT_SCENE}`, payload);
  });

  socket.on(CLIENT_EVENTS.GAME_READY, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.GAME_READY],
      raw,
      CLIENT_EVENTS.GAME_READY,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.GAME_READY}`);
  });

  socket.on(CLIENT_EVENTS.BUILD_ACTION, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.BUILD_ACTION],
      raw,
      CLIENT_EVENTS.BUILD_ACTION,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.BUILD_ACTION}`, payload);
  });

  socket.on(CLIENT_EVENTS.CHAT_UTTERANCE, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.CHAT_UTTERANCE],
      raw,
      CLIENT_EVENTS.CHAT_UTTERANCE,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.CHAT_UTTERANCE}`, payload);
  });

  socket.on(CLIENT_EVENTS.GAME_DONE, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.GAME_DONE],
      raw,
      CLIENT_EVENTS.GAME_DONE,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.GAME_DONE}`);
  });

  socket.on(CLIENT_EVENTS.GAME_NEXT_ROUND, (raw) => {
    const payload = parsePayload(
      ClientEventSchemas[CLIENT_EVENTS.GAME_NEXT_ROUND],
      raw,
      CLIENT_EVENTS.GAME_NEXT_ROUND,
      socket.id,
    );
    if (!payload) return;
    console.info(`[TODO Lane A] ${CLIENT_EVENTS.GAME_NEXT_ROUND}`);
  });

  socket.on("disconnect", (reason) => {
    console.info(`[socket] disconnected: ${socket.id} (${reason})`);
  });
});

httpServer.listen(PORT, () => {
  console.info(`[server] Blind Build listening on http://localhost:${PORT}`);
});
