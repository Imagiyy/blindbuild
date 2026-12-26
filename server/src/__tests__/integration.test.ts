import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  type BuildStatePayload,
  type ClientToServerEvents,
  type GameDebriefPayload,
  type GameRevealPayload,
  type RoomCreateAck,
  type RoomJoinAck,
  type RoomStatePayload,
  type ServerErrorPayload,
  type ServerToClientEvents,
  type Utterance,
} from "@bb/shared";
import { io as createClient, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { createBlindBuildServer, type BlindBuildServer } from "../app.js";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectSocket(url: string): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const client: TestSocket = createClient(url, {
      transports: ["websocket"],
      reconnection: false,
    });
    client.once("connect", () => resolve(client));
    client.once("connect_error", reject);
  });
}

function waitForEvent<T>(
  socket: TestSocket,
  event: keyof ServerToClientEvents,
  predicate: (payload: T) => boolean = () => true,
  timeoutMs = 3000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler as never);
      reject(new Error(`Timed out waiting for event "${event}"`));
    }, timeoutMs);

    const handler = (payload: T) => {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler as never);
      resolve(payload);
    };

    socket.on(event, handler as never);
  });
}

async function wait(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe("Blind Build socket & API integration", () => {
  let server: BlindBuildServer | null = null;
  const sockets: TestSocket[] = [];

  afterEach(async () => {
    while (sockets.length > 0) {
      sockets.pop()?.disconnect();
    }
    if (server) {
      await server.close();
      server = null;
    }
  });

  it("plays a full round with role filtering, throttling, reconnect resume, replay privacy, and role swap", async () => {
    server = createBlindBuildServer({
      dbPath: ":memory:",
      countdownTickMs: 25,
      gameTickMs: 120,
      pauseTimeoutMs: 5000,
      quiet: true,
    });
    const port = await server.listen(0);
    const baseUrl = `http://127.0.0.1:${port}`;

    const { classRecord, teacherKey } = server.repo.createClass({
      name: "Demo A2",
      teacherName: "Ms. Hoa",
    });

    const host = await connectSocket(baseUrl);
    const partner = await connectSocket(baseUrl);
    const spectator = await connectSocket(baseUrl);
    sockets.push(host, partner, spectator);

    const createAck = await new Promise<RoomCreateAck>((resolve) => {
      host.emit(CLIENT_EVENTS.ROOM_CREATE, { name: "Alice", classCode: classRecord.code }, resolve);
    });
    expect(createAck.roomCode).toMatch(/^[A-HJ-NP-Z]{4}$/);
    expect(createAck.playerId).toBeTruthy();

    const joinAck = await new Promise<RoomJoinAck>((resolve) => {
      partner.emit(
        CLIENT_EVENTS.ROOM_JOIN,
        { roomCode: createAck.roomCode, name: "Bob", classCode: classRecord.code },
        resolve,
      );
    });
    expect(joinAck.ok).toBe(true);
    expect(joinAck.isSpectator).toBe(false);

    const specAck = await new Promise<RoomJoinAck>((resolve) => {
      spectator.emit(
        CLIENT_EVENTS.ROOM_JOIN,
        { roomCode: createAck.roomCode, name: "Observer" },
        resolve,
      );
    });
    expect(specAck.ok).toBe(true);
    expect(specAck.isSpectator).toBe(true);

    // Non-host cannot select scene.
    const notHostErrPromise = waitForEvent<ServerErrorPayload>(partner, SERVER_EVENTS.ERROR);
    partner.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId: "bedroom_a2" });
    expect((await notHostErrPromise).code).toBe("NOT_HOST");

    // Host selects scene -> ready phase, builder must not receive target.
    const builderReadyPromise = waitForEvent<RoomStatePayload>(
      partner,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "ready" && s.scene?.id === "bedroom_a2",
    );
    host.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId: "bedroom_a2" });
    const builderReady = await builderReadyPromise;
    expect("target" in builderReady.scene!).toBe(false);

    // Both ready -> countdown -> playing.
    const hostPlayingPromise = waitForEvent<RoomStatePayload>(
      host,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "playing",
    );
    const builderPlayingPromise = waitForEvent<RoomStatePayload>(
      partner,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "playing",
    );
    host.emit(CLIENT_EVENTS.GAME_READY, {});
    partner.emit(CLIENT_EVENTS.GAME_READY, {});
    const [hostPlaying, builderPlaying] = await Promise.all([
      hostPlayingPromise,
      builderPlayingPromise,
    ]);
    expect("build" in hostPlaying).toBe(false);
    expect("target" in builderPlaying.scene!).toBe(false);

    // Interim utterance throttling: send 6 immediately, expect <= 4 received.
    const receivedInterims: Utterance[] = [];
    const receivedFinals: Utterance[] = [];
    partner.on(SERVER_EVENTS.CHAT_UTTERANCE, (u) => {
      if (u.final) receivedFinals.push(u);
      else receivedInterims.push(u);
    });
    for (let i = 0; i < 6; i++) {
      host.emit(CLIENT_EVENTS.CHAT_UTTERANCE, {
        text: `interim ${i}`,
        final: false,
        source: "speech",
      });
    }
    host.emit(CLIENT_EVENTS.CHAT_UTTERANCE, {
      text: "Put the bed near the left wall",
      final: true,
      source: "typed",
    });
    await wait(80);
    expect(receivedInterims.length).toBeLessThanOrEqual(4);
    expect(receivedFinals).toHaveLength(1);
    expect(receivedFinals[0]?.t).toBeGreaterThanOrEqual(0);

    // Describer cannot build.
    const notBuilderErr = waitForEvent<ServerErrorPayload>(host, SERVER_EVENTS.ERROR);
    host.emit(CLIENT_EVENTS.BUILD_ACTION, {
      action: "place",
      instanceId: "bed_1",
      placement: { id: "bed_1", kind: "bed", x: 1, y: 1, rotation: 0 },
    });
    expect((await notBuilderErr).code).toBe("NOT_BUILDER");

    // Builder places desk + stacked blue lamp; describer gets only placedCount.
    const hostBuildCountPromise = waitForEvent<BuildStatePayload>(
      host,
      SERVER_EVENTS.BUILD_STATE,
      (b) => b.placedCount === 2,
    );
    const builderBuildStatePromise = waitForEvent<BuildStatePayload>(
      partner,
      SERVER_EVENTS.BUILD_STATE,
      (b) => b.placedCount === 2,
    );
    partner.emit(CLIENT_EVENTS.BUILD_ACTION, {
      action: "place",
      instanceId: "desk_1",
      placement: { id: "desk_1", kind: "desk", x: 5, y: 1, rotation: 0 },
    });
    partner.emit(CLIENT_EVENTS.BUILD_ACTION, {
      action: "place",
      instanceId: "lamp_blue",
      placement: {
        id: "lamp_blue",
        kind: "lamp",
        x: 6,
        y: 1,
        rotation: 0,
        color: "blue",
        onTopOf: "desk_1",
      },
    });
    const [hostBuildState, builderBuildState] = await Promise.all([
      hostBuildCountPromise,
      builderBuildStatePromise,
    ]);
    expect("placements" in hostBuildState).toBe(false);
    expect(builderBuildState.placements).toHaveLength(2);

    // Disconnect builder -> room pauses; rejoin with stored playerId -> resumes with board intact.
    const pausedPromise = waitForEvent<RoomStatePayload>(
      host,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.paused === true,
    );
    partner.disconnect();
    const pausedState = await pausedPromise;
    expect(pausedState.paused).toBe(true);

    const partnerReconnected = await connectSocket(baseUrl);
    sockets.push(partnerReconnected);
    const rejoinedStatePromise = waitForEvent<RoomStatePayload>(
      partnerReconnected,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.paused === false && s.phase === "playing",
    );
    // Security: a player id is public (it is in every room:state), so knowing it is not enough.
    // The builder trying to take the describer's seat with a guessed token is refused.
    const hijacker = await connectSocket(baseUrl);
    sockets.push(hijacker);
    const hijackAck = await new Promise<RoomJoinAck>((resolve) => {
      hijacker.emit(
        CLIENT_EVENTS.ROOM_REJOIN,
        {
          roomCode: createAck.roomCode,
          playerId: createAck.playerId!,
          sessionToken: "x".repeat(32),
        },
        resolve,
      );
    });
    expect(hijackAck.ok).toBe(false);
    expect(joinAck.sessionToken).toBeTruthy();
    expect(joinAck.sessionToken).not.toBe(createAck.sessionToken);

    const rejoinAck = await new Promise<RoomJoinAck>((resolve) => {
      partnerReconnected.emit(
        CLIENT_EVENTS.ROOM_REJOIN,
        {
          roomCode: createAck.roomCode,
          playerId: joinAck.playerId!,
          sessionToken: joinAck.sessionToken!,
        },
        resolve,
      );
    });
    expect(rejoinAck.ok).toBe(true);
    const rejoinedState = await rejoinedStatePromise;
    expect(rejoinedState.build).toHaveLength(2);
    expect("target" in rejoinedState.scene!).toBe(false);

    // Finish round -> reveal + debrief + SQLite persistence.
    const hostRevealPromise = waitForEvent<GameRevealPayload>(host, SERVER_EVENTS.GAME_REVEAL);
    const builderRevealPromise = waitForEvent<GameRevealPayload>(
      partnerReconnected,
      SERVER_EVENTS.GAME_REVEAL,
    );
    const hostDebriefPromise = waitForEvent<GameDebriefPayload>(host, SERVER_EVENTS.GAME_DEBRIEF);
    partnerReconnected.emit(CLIENT_EVENTS.GAME_DONE, {});

    const [hostReveal, builderReveal, debriefPayload] = await Promise.all([
      hostRevealPromise,
      builderRevealPromise,
      hostDebriefPromise,
    ]);
    expect(hostReveal.roundId).toBeTruthy();
    expect(hostReveal.score).toEqual(builderReveal.score);
    expect(debriefPayload.debrief.source).toBe("template");

    const roundId = hostReveal.roundId!;
    const stored = server.repo.getRound(roundId);
    expect(stored).not.toBeNull();
    // Only final utterances were persisted (not interims).
    expect(stored?.record.utterances).toHaveLength(1);
    expect(stored?.record.utterances[0]?.text).toBe("Put the bed near the left wall");

    // GET /api/rounds/:id privacy checks
    const anonRes = await fetch(`${baseUrl}/api/rounds/${roundId}`);
    expect(anonRes.status).toBe(200);
    const anonJson = (await anonRes.json()) as {
      transcriptIncluded: boolean;
      record: { utterances: Utterance[]; debrief: { praise: string[]; items: { said: string }[] } };
    };
    expect(anonJson.transcriptIncluded).toBe(false);
    expect(anonJson.record.utterances).toEqual([]);
    expect(anonJson.record.debrief.praise).toEqual([]);
    expect(anonJson.record.debrief.items.every((i) => i.said === "")).toBe(true);

    const playerRes = await fetch(`${baseUrl}/api/rounds/${roundId}?playerId=${joinAck.playerId}`);
    const playerJson = (await playerRes.json()) as {
      transcriptIncluded: boolean;
      record: { utterances: Utterance[] };
    };
    expect(playerJson.transcriptIncluded).toBe(true);
    expect(playerJson.record.utterances).toHaveLength(1);

    const teacherRes = await fetch(`${baseUrl}/api/rounds/${roundId}`, {
      headers: { "x-teacher-key": teacherKey },
    });
    const teacherJson = (await teacherRes.json()) as {
      transcriptIncluded: boolean;
      record: { utterances: Utterance[] };
    };
    expect(teacherJson.transcriptIncluded).toBe(true);
    expect(teacherJson.record.utterances).toHaveLength(1);

    const badTeacherRes = await fetch(`${baseUrl}/api/rounds/${roundId}`, {
      headers: { "x-teacher-key": "invalid-key" },
    });
    const badTeacherJson = (await badTeacherRes.json()) as { transcriptIncluded: boolean };
    expect(badTeacherJson.transcriptIncluded).toBe(false);

    const missingRes = await fetch(`${baseUrl}/api/rounds/does-not-exist`);
    expect(missingRes.status).toBe(404);

    // nextRound swaps roles and advances scene.
    const nextStatePromise = waitForEvent<RoomStatePayload>(
      host,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "ready" && s.you.role === "builder",
    );
    host.emit(CLIENT_EVENTS.GAME_NEXT_ROUND, {});
    const nextState = await nextStatePromise;
    expect(nextState.you.role).toBe("builder");
    expect(nextState.scene?.id).not.toBe("bedroom_a2");
  });

  it("ends the round as-is when a disconnected partner does not return before pause timeout", async () => {
    server = createBlindBuildServer({
      dbPath: ":memory:",
      countdownTickMs: 15,
      gameTickMs: 100,
      pauseTimeoutMs: 80,
      quiet: true,
    });
    const port = await server.listen(0);
    const baseUrl = `http://127.0.0.1:${port}`;

    const host = await connectSocket(baseUrl);
    const partner = await connectSocket(baseUrl);
    sockets.push(host, partner);

    const createAck = await new Promise<RoomCreateAck>((resolve) => {
      host.emit(CLIENT_EVENTS.ROOM_CREATE, { name: "Alice" }, resolve);
    });
    await new Promise<RoomJoinAck>((resolve) => {
      partner.emit(CLIENT_EVENTS.ROOM_JOIN, { roomCode: createAck.roomCode, name: "Bob" }, resolve);
    });

    host.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId: "tutorial" });
    await wait(20);
    const playingPromise = waitForEvent<RoomStatePayload>(
      host,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "playing",
    );
    host.emit(CLIENT_EVENTS.GAME_READY, {});
    partner.emit(CLIENT_EVENTS.GAME_READY, {});
    await playingPromise;

    const revealPromise = waitForEvent<GameRevealPayload>(host, SERVER_EVENTS.GAME_REVEAL);
    partner.disconnect();
    const reveal = await revealPromise;
    expect(reveal.build).toEqual([]);
    expect(reveal.score.total).toBe(0);
  });
});
