import {
  CLIENT_EVENTS,
  SERVER_EVENTS,
  type ClientToServerEvents,
  type RoomCreateAck,
  type RoomJoinAck,
  type RoomStatePayload,
  type GameRevealPayload,
  type RtcSignalRelayPayload,
  type SurveySubmitAck,
  type ServerToClientEvents,
} from "@bb/shared";
import { io as createClient, type Socket } from "socket.io-client";
import { afterEach, describe, expect, it } from "vitest";
import { createBlindBuildServer, type BlindBuildServer } from "../app.js";
import { buildPlaytestReport } from "../db/playtest.js";
import { DEMO_TIME_LIMIT_SEC, MAX_FAILED_JOINS } from "../game/gameController.js";

type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

function connect(url: string): Promise<TestSocket> {
  return new Promise((resolve, reject) => {
    const c: TestSocket = createClient(url, { transports: ["websocket"], reconnection: false });
    c.once("connect", () => resolve(c));
    c.once("connect_error", reject);
  });
}

function next<T>(
  s: TestSocket,
  event: keyof ServerToClientEvents,
  pred: (p: T) => boolean = () => true,
  timeoutMs = 2000,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), timeoutMs);
    const handler = (p: T) => {
      if (!pred(p)) return;
      clearTimeout(timer);
      s.off(event, handler as never);
      resolve(p);
    };
    s.on(event, handler as never);
  });
}

describe("v1.2: voice signalling relay and demo rooms", () => {
  let server: BlindBuildServer | null = null;
  const sockets: TestSocket[] = [];

  afterEach(async () => {
    while (sockets.length) sockets.pop()?.disconnect();
    await server?.close();
    server = null;
  });

  async function setup(demo: boolean) {
    server = createBlindBuildServer({ dbPath: ":memory:", countdownTickMs: 20, quiet: true });
    const port = await server.listen(0);
    const url = `http://127.0.0.1:${port}`;
    const [a, b, spec] = await Promise.all([connect(url), connect(url), connect(url)]);
    sockets.push(a, b, spec);
    const created = await new Promise<RoomCreateAck>((r) =>
      a.emit(CLIENT_EVENTS.ROOM_CREATE, { name: "Mai", ...(demo ? { demo: true } : {}) }, r),
    );
    const joined = await new Promise<RoomJoinAck>((r) =>
      b.emit(CLIENT_EVENTS.ROOM_JOIN, { roomCode: created.roomCode, name: "Tuan" }, r),
    );
    await new Promise<RoomJoinAck>((r) =>
      spec.emit(CLIENT_EVENTS.ROOM_JOIN, { roomCode: created.roomCode, name: "Teacher" }, r),
    );
    return { a, b, spec, hostId: created.playerId!, partnerId: joined.playerId! };
  }

  it("relays rtc:signal only to the partner, tagged with the sender id", async () => {
    const { a, b, spec, hostId } = await setup(false);

    const specGot: RtcSignalRelayPayload[] = [];
    spec.on(SERVER_EVENTS.RTC_SIGNAL, (p) => specGot.push(p));
    const aGot: RtcSignalRelayPayload[] = [];
    a.on(SERVER_EVENTS.RTC_SIGNAL, (p) => aGot.push(p));

    const relayed = next<RtcSignalRelayPayload>(b, SERVER_EVENTS.RTC_SIGNAL);
    a.emit(CLIENT_EVENTS.RTC_SIGNAL, { description: { type: "offer", sdp: "v=0 fake" } });
    const msg = await relayed;
    expect(msg.fromPlayerId).toBe(hostId);
    expect(msg.description).toEqual({ type: "offer", sdp: "v=0 fake" });

    // Spectators can't inject signals, and invalid payloads are dropped.
    spec.emit(CLIENT_EVENTS.RTC_SIGNAL, { hello: true });
    a.emit(CLIENT_EVENTS.RTC_SIGNAL, {} as never);
    await new Promise((r) => setTimeout(r, 150));
    expect(specGot).toHaveLength(0);
    expect(aGot).toHaveLength(0);
  });

  it("demo rooms cap the round timer and expose demo=true", async () => {
    const { a, b } = await setup(true);

    const readyPromise = next<RoomStatePayload>(
      a,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "ready",
    );
    a.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId: "bedroom_a2" }); // 300s normally
    const ready = await readyPromise;
    expect(ready.demo).toBe(true);
    const playing = next<RoomStatePayload>(
      b,
      SERVER_EVENTS.ROOM_STATE,
      (s) => s.phase === "playing",
    );
    a.emit(CLIENT_EVENTS.GAME_READY, {});
    b.emit(CLIENT_EVENTS.GAME_READY, {});
    const state = await playing;
    expect(state.remainingSec).toBe(DEMO_TIME_LIMIT_SEC);
    expect(state.scene?.timeLimitSec).toBe(DEMO_TIME_LIMIT_SEC);
  });
});

describe("v1.3: score history, survey, join brute-force guard", () => {
  let server: BlindBuildServer | null = null;
  const sockets: TestSocket[] = [];

  afterEach(async () => {
    while (sockets.length) sockets.pop()?.disconnect();
    await server?.close();
    server = null;
  });

  it("blocks an IP after too many wrong room codes", async () => {
    server = createBlindBuildServer({ dbPath: ":memory:", quiet: true });
    const port = await server.listen(0);
    const s = await connect(`http://127.0.0.1:${port}`);
    sockets.push(s);
    let last: RoomJoinAck | null = null;
    for (let i = 0; i <= MAX_FAILED_JOINS; i += 1) {
      last = await new Promise<RoomJoinAck>((r) =>
        s.emit(CLIENT_EVENTS.ROOM_JOIN, { roomCode: "ZZZZ", name: "Guess" }, r),
      );
    }
    expect(last?.ok).toBe(false);
    expect(last?.error).toMatch(/too many/i);
  });

  it("sends previousTotal from round 2 and stores survey answers for the report", async () => {
    server = createBlindBuildServer({
      dbPath: ":memory:",
      countdownTickMs: 10,
      debriefTimeoutMs: 200,
      quiet: true,
    });
    const port = await server.listen(0);
    const url = `http://127.0.0.1:${port}`;
    const [a, b] = await Promise.all([connect(url), connect(url)]);
    sockets.push(a, b);
    const created = await new Promise<RoomCreateAck>((r) =>
      a.emit(CLIENT_EVENTS.ROOM_CREATE, { name: "Mai" }, r),
    );
    await new Promise<RoomJoinAck>((r) =>
      b.emit(CLIENT_EVENTS.ROOM_JOIN, { roomCode: created.roomCode, name: "Tuan" }, r),
    );

    // Plays one round from the "ready" phase; listeners are attached before each trigger.
    const playRound = async (): Promise<GameRevealPayload> => {
      const playing = next<RoomStatePayload>(
        a,
        SERVER_EVENTS.ROOM_STATE,
        (s) => s.phase === "playing",
      );
      a.emit(CLIENT_EVENTS.GAME_READY, {});
      b.emit(CLIENT_EVENTS.GAME_READY, {});
      await playing;
      const reveal = next<GameRevealPayload>(a, SERVER_EVENTS.GAME_REVEAL, () => true, 4000);
      const debrief = next(a, SERVER_EVENTS.GAME_DEBRIEF, () => true, 4000);
      a.emit(CLIENT_EVENTS.GAME_DONE, {});
      b.emit(CLIENT_EVENTS.GAME_DONE, {});
      const payload = await reveal;
      await debrief;
      return payload;
    };

    const ready1 = next<RoomStatePayload>(a, SERVER_EVENTS.ROOM_STATE, (s) => s.phase === "ready");
    a.emit(CLIENT_EVENTS.GAME_SELECT_SCENE, { sceneId: "tutorial" });
    await ready1;
    const r1 = await playRound();
    expect(r1.previousTotal).toBeUndefined();

    const ready2 = next<RoomStatePayload>(a, SERVER_EVENTS.ROOM_STATE, (s) => s.phase === "ready");
    a.emit(CLIENT_EVENTS.GAME_NEXT_ROUND, {});
    await ready2;
    const r2 = await playRound();
    expect(r2.previousTotal).toBe(r1.score.total);

    const ack = await new Promise<SurveySubmitAck>((r) =>
      a.emit(
        CLIENT_EVENTS.SURVEY_SUBMIT,
        { roundId: r2.roundId!, useful: 4, playAgain: true, why: "Funny reveal" },
        r,
      ),
    );
    expect(ack.ok).toBe(true);

    // A made-up round id is refused, so one player can't stuff the survey numbers.
    const bogus = await new Promise<SurveySubmitAck>((r) =>
      a.emit(
        CLIENT_EVENTS.SURVEY_SUBMIT,
        { roundId: "not-a-round", useful: 5, playAgain: true },
        r,
      ),
    );
    expect(bogus.ok).toBe(false);

    const report = buildPlaytestReport(server.repo.db);
    expect(report.rounds).toBe(2);
    expect(report.survey).toMatchObject({ n: 1, meanUseful: 4, playAgainShare: 100 });
    expect(report.survey.why).toEqual(["Funny reveal"]);
  });
});
