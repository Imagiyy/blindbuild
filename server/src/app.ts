import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLIENT_EVENTS,
  ClientEventSchemas,
  SERVER_EVENTS,
  type ClientToServerEvents,
  type Scene,
  type ServerToClientEvents,
} from "@bb/shared";
import express, { type Express } from "express";
import { Server } from "socket.io";
import type { z } from "zod";
import { createAdminRouter } from "./api/admin.js";
import { createRoundsRouter } from "./api/rounds.js";
import { createTeacherRouter } from "./api/teacher.js";
import { createRepository, openDatabase, type Repository } from "./db/sqlite.js";
import { DEFAULT_DB_PATH } from "./db/index.js";
import { generateDebrief, resolveDebriefTimeoutMs } from "./debrief/index.js";
import { type DebriefProvider } from "./game/debriefAdapter.js";
import { GameController } from "./game/gameController.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CLIENT_DIST = path.resolve(__dirname, "../../client/dist");

export interface BlindBuildServerOptions {
  dbPath?: string;
  repo?: Repository;
  clientDist?: string;
  scenes?: readonly Scene[];
  countdownTickMs?: number;
  gameTickMs?: number;
  pauseTimeoutMs?: number;
  debriefTimeoutMs?: number;
  debriefProvider?: DebriefProvider;
  idleRoomTtlMs?: number;
  idleGcIntervalMs?: number;
  quiet?: boolean;
}

export interface BlindBuildServer {
  app: Express;
  httpServer: http.Server;
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  repo: Repository;
  controller: GameController;
  listen: (port: number) => Promise<number>;
  close: () => Promise<void>;
}

function parsePayload<T extends z.ZodTypeAny>(
  schema: T,
  raw: unknown,
  eventName: string,
  socketId: string,
  quiet: boolean,
): z.infer<T> | null {
  const result = schema.safeParse(raw);
  if (!result.success) {
    if (!quiet) {
      console.warn(
        `[socket ${socketId}] invalid payload for ${eventName}:`,
        result.error.flatten(),
      );
    }
    return null;
  }
  return result.data;
}

export function createBlindBuildServer(options: BlindBuildServerOptions = {}): BlindBuildServer {
  const quiet = options.quiet ?? false;
  const ownsRepo = !options.repo;
  const repo =
    options.repo ??
    createRepository(openDatabase(options.dbPath ?? process.env.DB_PATH ?? DEFAULT_DB_PATH));
  const clientDist = options.clientDist ?? DEFAULT_CLIENT_DIST;

  const app = express();
  app.disable("x-powered-by");
  // Basic hardening for a public deployment: no MIME sniffing, no framing by other sites
  // (clickjacking), and no full URLs (which can hold a teacher key) in Referer headers.
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "frame-ancestors 'none'");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
  });
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "blindbuild",
      timestamp: new Date().toISOString(),
    });
  });

  // ICE servers for the in-game voice link. STUN is enough on most home/office networks;
  // set TURN_URL/TURN_USERNAME/TURN_CREDENTIAL for strict NATs (campus Wi-Fi, mobile carriers).
  app.get("/api/rtc-config", (_req, res) => {
    const iceServers: { urls: string | string[]; username?: string; credential?: string }[] = [
      { urls: (process.env.STUN_URLS ?? "stun:stun.l.google.com:19302").split(",") },
    ];
    if (process.env.TURN_URL) {
      iceServers.push({
        urls: process.env.TURN_URL.split(","),
        username: process.env.TURN_USERNAME,
        credential: process.env.TURN_CREDENTIAL,
      });
    }
    res.json({ iceServers });
  });

  app.use("/api/rounds", createRoundsRouter(repo));
  app.use("/api/teacher", createTeacherRouter(repo));
  app.use("/api/admin", createAdminRouter(repo));

  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/socket.io/")) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, "index.html"));
    });
  }

  const httpServer = http.createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: process.env.PUBLIC_URL || true,
      credentials: true,
    },
  });

  const controller = new GameController({
    io,
    repo,
    scenes: options.scenes,
    countdownTickMs: options.countdownTickMs,
    gameTickMs: options.gameTickMs,
    pauseTimeoutMs: options.pauseTimeoutMs,
    // The default provider enforces its own budget (8 s API, 45 s local model); the
    // controller's outer guard must not cut it short, so it waits that long plus a grace period.
    debriefTimeoutMs:
      options.debriefTimeoutMs ??
      (options.debriefProvider ? undefined : resolveDebriefTimeoutMs() + 2000),
    debriefProvider: options.debriefProvider ?? generateDebrief,
    idleRoomTtlMs: options.idleRoomTtlMs,
    idleGcIntervalMs: options.idleGcIntervalMs,
  });

  io.on("connection", (socket) => {
    if (!quiet) {
      console.info(`[socket] connected: ${socket.id}`);
    }

    socket.on(CLIENT_EVENTS.ROOM_CREATE, (raw, ack) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.ROOM_CREATE],
        raw,
        CLIENT_EVENTS.ROOM_CREATE,
        socket.id,
        quiet,
      );
      if (!payload) {
        socket.emit(SERVER_EVENTS.ERROR, {
          code: "INVALID_PAYLOAD",
          message: "Invalid room:create",
        });
        return;
      }
      controller.handleRoomCreate(socket, payload, ack);
    });

    socket.on(CLIENT_EVENTS.ROOM_JOIN, (raw, ack) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.ROOM_JOIN],
        raw,
        CLIENT_EVENTS.ROOM_JOIN,
        socket.id,
        quiet,
      );
      if (!payload) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid payload" });
        return;
      }
      controller.handleRoomJoin(socket, payload, ack);
    });

    socket.on(CLIENT_EVENTS.ROOM_REJOIN, (raw, ack) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.ROOM_REJOIN],
        raw,
        CLIENT_EVENTS.ROOM_REJOIN,
        socket.id,
        quiet,
      );
      if (!payload) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid payload" });
        return;
      }
      controller.handleRoomRejoin(socket, payload, ack);
    });

    socket.on(CLIENT_EVENTS.GAME_SELECT_SCENE, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.GAME_SELECT_SCENE],
        raw,
        CLIENT_EVENTS.GAME_SELECT_SCENE,
        socket.id,
        quiet,
      );
      if (!payload) {
        socket.emit(SERVER_EVENTS.ERROR, {
          code: "INVALID_PAYLOAD",
          message: "Invalid game:selectScene",
        });
        return;
      }
      controller.handleSelectScene(socket, payload.sceneId);
    });

    socket.on(CLIENT_EVENTS.GAME_READY, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.GAME_READY],
        raw,
        CLIENT_EVENTS.GAME_READY,
        socket.id,
        quiet,
      );
      if (!payload) return;
      controller.handleReady(socket);
    });

    socket.on(CLIENT_EVENTS.BUILD_ACTION, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.BUILD_ACTION],
        raw,
        CLIENT_EVENTS.BUILD_ACTION,
        socket.id,
        quiet,
      );
      if (!payload) {
        socket.emit(SERVER_EVENTS.ERROR, {
          code: "INVALID_PAYLOAD",
          message: "Invalid build:action",
        });
        return;
      }
      controller.handleBuildAction(socket, payload);
    });

    socket.on(CLIENT_EVENTS.CHAT_UTTERANCE, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.CHAT_UTTERANCE],
        raw,
        CLIENT_EVENTS.CHAT_UTTERANCE,
        socket.id,
        quiet,
      );
      if (!payload) return;
      controller.handleChatUtterance(socket, payload);
    });

    socket.on(CLIENT_EVENTS.GAME_DONE, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.GAME_DONE],
        raw,
        CLIENT_EVENTS.GAME_DONE,
        socket.id,
        quiet,
      );
      if (!payload) return;
      controller.handleDone(socket);
    });

    socket.on(CLIENT_EVENTS.GAME_NEXT_ROUND, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.GAME_NEXT_ROUND],
        raw,
        CLIENT_EVENTS.GAME_NEXT_ROUND,
        socket.id,
        quiet,
      );
      if (!payload) return;
      controller.handleNextRound(socket);
    });

    socket.on(CLIENT_EVENTS.RTC_SIGNAL, (raw) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.RTC_SIGNAL],
        raw,
        CLIENT_EVENTS.RTC_SIGNAL,
        socket.id,
        quiet,
      );
      if (!payload) return;
      controller.handleRtcSignal(socket, payload);
    });

    socket.on(CLIENT_EVENTS.SURVEY_SUBMIT, (raw, ack) => {
      const payload = parsePayload(
        ClientEventSchemas[CLIENT_EVENTS.SURVEY_SUBMIT],
        raw,
        CLIENT_EVENTS.SURVEY_SUBMIT,
        socket.id,
        quiet,
      );
      if (!payload) {
        if (typeof ack === "function") ack({ ok: false, error: "Invalid survey" });
        return;
      }
      controller.handleSurveySubmit(socket, payload, typeof ack === "function" ? ack : undefined);
    });

    socket.on("disconnect", (reason) => {
      if (!quiet) {
        console.info(`[socket] disconnected: ${socket.id} (${reason})`);
      }
      controller.handleDisconnect(socket);
    });
  });

  const listen = (port: number): Promise<number> =>
    new Promise((resolve, reject) => {
      httpServer.once("error", reject);
      httpServer.listen(port, () => {
        httpServer.off("error", reject);
        const addr = httpServer.address();
        if (typeof addr === "object" && addr !== null) {
          resolve(addr.port);
        } else {
          resolve(port);
        }
      });
    });

  const close = async (): Promise<void> => {
    controller.dispose();
    await new Promise<void>((resolve) => {
      io.close(() => {
        resolve();
      });
    });
    if (httpServer.listening) {
      await new Promise<void>((resolve) => {
        httpServer.close(() => resolve());
      });
    }
    if (ownsRepo) {
      repo.close();
    }
  };

  return { app, httpServer, io, repo, controller, listen, close };
}
