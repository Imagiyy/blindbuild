import http from "node:http";
import express from "express";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAdminRouter } from "../admin.js";
import { insertSurvey, markDemoRound } from "../../db/playtest.js";
import { createRepository, openDatabase, type Repository } from "../../db/sqlite.js";

let repo: Repository;
let server: http.Server;
let baseUrl: string;
const savedToken = process.env.ADMIN_TOKEN;

beforeEach(async () => {
  repo = createRepository(openDatabase(":memory:"), "admin-test-salt");
  const app = express();
  app.use("/api/admin", createAdminRouter(repo));
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${typeof addr === "object" && addr ? addr.port : 0}`;
});

afterEach(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  repo.close();
  if (savedToken === undefined) delete process.env.ADMIN_TOKEN;
  else process.env.ADMIN_TOKEN = savedToken;
});

describe("admin playtest export", () => {
  it("is hidden (404) when ADMIN_TOKEN is not set", async () => {
    delete process.env.ADMIN_TOKEN;
    const res = await fetch(`${baseUrl}/api/admin/playtest-report`, {
      headers: { Authorization: "Bearer anything" },
    });
    expect(res.status).toBe(404);
  });

  it("rejects a missing or wrong token", async () => {
    process.env.ADMIN_TOKEN = "s3cret-token";
    expect((await fetch(`${baseUrl}/api/admin/playtest-report`)).status).toBe(401);
    const wrong = await fetch(`${baseUrl}/api/admin/playtest-report`, {
      headers: { Authorization: "Bearer nope" },
    });
    expect(wrong.status).toBe(401);
  });

  it("returns the report as JSON or text with the right token", async () => {
    process.env.ADMIN_TOKEN = "s3cret-token";
    const addRound = repo.db.prepare(
      `INSERT INTO rounds (id, class_id, room_code, scene_id, describer_id, builder_id,
         started_at, ended_at, score_total, record_json)
       VALUES (?, NULL, ?, 'tutorial', 'p1', 'p2', ?, ?, 80, '{}')`,
    );
    addRound.run("r1", "ABCD", Date.now(), Date.now());
    // A ?demo=1 rehearsal round and its survey must never count as playtest data.
    addRound.run("r-demo", "DEMO", Date.now(), Date.now());
    markDemoRound(repo.db, "r-demo");
    insertSurvey(repo.db, {
      roundId: "r-demo",
      roomCode: "DEMO",
      playerId: "p9",
      role: "builder",
      useful: 1,
      playAgain: false,
      why: "rehearsal",
    });
    insertSurvey(repo.db, {
      roundId: "r1",
      roomCode: "ABCD",
      playerId: "p1",
      role: "describer",
      useful: 5,
      playAgain: true,
      why: "fun with my friend",
    });
    const headers = { Authorization: "Bearer s3cret-token" };

    const json = await fetch(`${baseUrl}/api/admin/playtest-report`, { headers });
    expect(json.status).toBe(200);
    expect(json.headers.get("cache-control")).toBe("no-store");
    const body = (await json.json()) as { rounds: number; survey: { n: number; why: string[] } };
    expect(body.rounds).toBe(1);
    expect(body.survey.n).toBe(1);
    expect(body.survey.why).not.toContain("rehearsal");
    expect(body.survey.why).toContain("fun with my friend");

    const text = await fetch(`${baseUrl}/api/admin/playtest-report?format=text`, { headers });
    expect(text.headers.get("content-type")).toMatch(/text\/plain/);
    expect(await text.text()).toMatch(/fun with my friend/);

    const bad = await fetch(`${baseUrl}/api/admin/playtest-report?since=notadate`, { headers });
    expect(bad.status).toBe(400);
  });
});
