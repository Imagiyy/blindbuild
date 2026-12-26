import http from "node:http";
import type { RoundRecord } from "@bb/shared";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { createTeacherRouter } from "../teacher.js";
import { DEMO_CLASS_ID, DEMO_TEACHER_KEY, seedDemoDatabase } from "../../db/seedDemo.js";
import { createRepository, openDatabase, type Repository } from "../../db/sqlite.js";
import {
  buildClassCsv,
  escapeCsvCell,
  setClassDemoFlag,
  suggestNextLesson,
} from "../../db/teacherQueries.js";

interface TestServer {
  repo: Repository;
  baseUrl: string;
  close: () => Promise<void>;
}

async function startTeacherTestServer(): Promise<TestServer> {
  const repo = createRepository(openDatabase(":memory:"), "teacher-test-salt");
  const app = express();
  app.use(express.json());
  app.use("/api/teacher", createTeacherRouter(repo));

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr !== null ? addr.port : 0;

  return {
    repo,
    baseUrl: `http://127.0.0.1:${port}`,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      repo.close();
    },
  };
}

function makeSampleRound(opts: {
  sceneId: string;
  describerId: string;
  builderId: string;
  startedAt: number;
  scoreTotal: number;
  errors: RoundRecord["score"]["errors"];
}): RoundRecord {
  return {
    roundNo: 1,
    sceneId: opts.sceneId,
    describerId: opts.describerId,
    builderId: opts.builderId,
    startedAt: opts.startedAt,
    endedAt: opts.startedAt + 45_000,
    utterances: [
      {
        id: "u1",
        role: "describer",
        playerId: opts.describerId,
        text: "Put the lamp beside the bed.",
        final: true,
        source: "speech",
        t: 3000,
      },
    ],
    moves: [
      {
        id: "m1",
        playerId: opts.builderId,
        action: "place",
        instanceId: "lamp_red",
        placement: { id: "lamp_red", kind: "lamp", x: 3, y: 1, rotation: 0, color: "red" },
        t: 7000,
      },
    ],
    finalBuild: [{ id: "lamp_red", kind: "lamp", x: 3, y: 1, rotation: 0, color: "red" }],
    score: {
      total: opts.scoreTotal,
      positionScore: opts.scoreTotal,
      relationScore: opts.scoreTotal,
      perObject: [{ instanceId: "lamp_red", score: opts.scoreTotal / 100, matchedTo: "lamp_red" }],
      errors: opts.errors,
      stars: opts.scoreTotal >= 85 ? 3 : opts.scoreTotal >= 65 ? 2 : opts.scoreTotal >= 40 ? 1 : 0,
    },
    evidence: [],
    debrief: {
      headline: "Fun round!",
      praise: ["Nice job!"],
      items: [],
      overallTip: "Use left and right.",
      source: "template",
    },
  };
}

let activeServer: TestServer | null = null;

afterEach(async () => {
  if (activeServer) {
    await activeServer.close();
    activeServer = null;
  }
});

describe("Teacher API and queries", () => {
  it("validates class creation, enforces 401 without valid teacher key, and serves full analytics", async () => {
    activeServer = await startTeacherTestServer();
    const { baseUrl, repo } = activeServer;

    // Bad payload -> 400
    const badCreate = await fetch(`${baseUrl}/api/teacher/classes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "  ", teacherName: "" }),
    });
    expect(badCreate.status).toBe(400);

    // Valid class creation -> 201
    const createRes = await fetch(`${baseUrl}/api/teacher/classes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Morning B1", teacherName: "Ms. Lan" }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as {
      classId: string;
      classCode: string;
      teacherKey: string;
      teacherUrl: string;
    };
    expect(created.classCode).toHaveLength(6);
    expect(created.teacherKey.length).toBeGreaterThanOrEqual(32);
    expect(created.teacherUrl).toBe(
      `/teacher/${created.classId}#key=${encodeURIComponent(created.teacherKey)}`,
    );

    // Auth guard 401 checks
    const endpoints = ["summary", "errors", "students", "rounds", "packs", "export.csv"];
    for (const ep of endpoints) {
      const noKey = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/${ep}`);
      expect(noKey.status).toBe(401);

      const wrongKey = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/${ep}`, {
        headers: { "x-teacher-key": "wrong-key" },
      });
      expect(wrongKey.status).toBe(401);
    }

    const unknownClass = await fetch(`${baseUrl}/api/teacher/classes/no-such-class/summary`, {
      headers: { "x-teacher-key": created.teacherKey },
    });
    expect(unknownClass.status).toBe(401);

    const badAssignAuth = await fetch(
      `${baseUrl}/api/teacher/classes/${created.classId}/assign-pack`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packId: "starter_free" }),
      },
    );
    expect(badAssignAuth.status).toBe(401);

    // Seed two students & two rounds
    const now = Date.now();
    repo.upsertPlayer({ id: "s1", classId: created.classId, name: "An" });
    repo.upsertPlayer({ id: "s2", classId: created.classId, name: "Binh" });
    repo.insertRound({
      id: "r1",
      classId: created.classId,
      roomCode: "ABCD",
      record: makeSampleRound({
        sceneId: "bedroom_a2",
        describerId: "s1",
        builderId: "s2",
        startedAt: now - 3600_000,
        scoreTotal: 60,
        errors: [
          {
            id: "e1",
            type: "wrong_side",
            instanceId: "lamp_red",
            reference: "bed",
            expected: "left of bed",
            actual: "right of bed",
            severity: 2,
          },
          {
            id: "e2",
            type: "wrong_side",
            instanceId: "chair_1",
            reference: "desk",
            expected: "left of desk",
            actual: "right of desk",
            severity: 2,
          },
        ],
      }),
    });
    repo.insertRound({
      id: "r2",
      classId: created.classId,
      roomCode: "EFGH",
      record: makeSampleRound({
        sceneId: "kitchen_b1",
        describerId: "s2",
        builderId: "s1",
        startedAt: now - 1800_000,
        scoreTotal: 80,
        errors: [
          {
            id: "e3",
            type: "wrong_color",
            instanceId: "cup_red",
            expected: "red cup",
            actual: "blue cup",
            severity: 3,
          },
        ],
      }),
    });

    setClassDemoFlag(repo.db, created.classId, true);

    const authHeaders = { "x-teacher-key": created.teacherKey };

    // Summary
    const summaryRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/summary`, {
      headers: authHeaders,
    });
    expect(summaryRes.status).toBe(200);
    const summary = (await summaryRes.json()) as {
      classInfo: { isDemo: boolean };
      kpis: {
        roundsPlayed: number;
        activeStudents: number;
        avgScore: number;
        topErrorThisWeek: { type: string; percentage: number };
      };
      scoreTrend: unknown[];
      suggestedLesson: { id: string; packId: string };
    };
    expect(summary.classInfo.isDemo).toBe(true);
    expect(summary.kpis.roundsPlayed).toBe(2);
    expect(summary.kpis.activeStudents).toBe(2);
    expect(summary.kpis.avgScore).toBe(70);
    expect(summary.kpis.topErrorThisWeek.type).toBe("wrong_side");
    expect(summary.kpis.topErrorThisWeek.percentage).toBe(67);
    expect(summary.scoreTrend).toHaveLength(7);
    expect(summary.suggestedLesson.id).toBe("hotel_lobby_b1");
    expect(summary.suggestedLesson.packId).toBe("hotel_pro");

    // Errors breakdown sorted desc
    const errorsRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/errors`, {
      headers: authHeaders,
    });
    const errorsBody = (await errorsRes.json()) as {
      totalErrors: number;
      items: { type: string; count: number; percentage: number; label: string }[];
    };
    expect(errorsBody.totalErrors).toBe(3);
    expect(errorsBody.items[0]).toMatchObject({
      type: "wrong_side",
      count: 2,
      percentage: 67,
      label: "left/right with a reference",
    });
    expect(errorsBody.items[1]).toMatchObject({
      type: "wrong_color",
      count: 1,
      percentage: 33,
      label: "adjectives to pick the right item",
    });

    // Students aggregation
    const studentsRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/students`, {
      headers: authHeaders,
    });
    const studentsBody = (await studentsRes.json()) as {
      students: {
        name: string;
        roundsPlayed: number;
        avgAsDescriber: number;
        avgAsBuilder: number;
        topWeakness: { type: string } | null;
      }[];
    };
    const an = studentsBody.students.find((s) => s.name === "An");
    expect(an).toMatchObject({
      roundsPlayed: 2,
      avgAsDescriber: 60,
      avgAsBuilder: 80,
      topWeakness: { type: "wrong_side" },
    });

    // Rounds list newest first
    const roundsRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/rounds`, {
      headers: authHeaders,
    });
    const roundsBody = (await roundsRes.json()) as {
      rounds: { id: string; describerName: string; builderName: string; scoreTotal: number }[];
    };
    expect(roundsBody.rounds.map((r) => r.id)).toEqual(["r2", "r1"]);
    expect(roundsBody.rounds[0]).toMatchObject({
      describerName: "Binh",
      builderName: "An",
      scoreTotal: 80,
    });

    // Packs + assignment
    const badPackRes = await fetch(
      `${baseUrl}/api/teacher/classes/${created.classId}/assign-pack`,
      {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ packId: "unknown_pack" }),
      },
    );
    expect(badPackRes.status).toBe(400);

    const assignRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/assign-pack`, {
      method: "POST",
      headers: { ...authHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ packId: "hotel_pro" }),
    });
    expect(assignRes.status).toBe(200);
    const assignBody = (await assignRes.json()) as {
      ok: boolean;
      packs: { id: string; assigned: boolean }[];
    };
    expect(assignBody.ok).toBe(true);
    expect(assignBody.packs.find((p) => p.id === "hotel_pro")?.assigned).toBe(true);

    // A key in the query string is refused (it would end up in request logs).
    const queryRes = await fetch(
      `${baseUrl}/api/teacher/classes/${created.classId}/export.csv?key=${created.teacherKey}`,
    );
    expect(queryRes.status).toBe(401);

    // CSV export with the header
    const csvRes = await fetch(`${baseUrl}/api/teacher/classes/${created.classId}/export.csv`, {
      headers: { "x-teacher-key": created.teacherKey },
    });
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toContain("text/csv");
    expect(csvRes.headers.get("content-disposition")).toContain("attachment;");
    const csvText = await csvRes.text();
    expect(csvText).toContain("round_id,started_at_iso");
    expect(csvText).toContain("wrong_side");
    expect(csvText).toContain("Sunny Kitchen");
  });

  it("maps suggestNextLesson deterministically for error categories", () => {
    expect(suggestNextLesson({}).id).toBe("bedroom_a2");
    expect(suggestNextLesson({ wrong_side: 5, wrong_color: 2 }).id).toBe("hotel_lobby_b1");
    expect(suggestNextLesson({ wrong_color: 4 }).id).toBe("bedroom_a2");
    expect(suggestNextLesson({ wrong_depth: 3 }).id).toBe("classroom_a2");
    expect(suggestNextLesson({ wrong_support: 3 }).id).toBe("kitchen_b1");
    expect(suggestNextLesson({ missing: 3 }).id).toBe("tutorial");
    expect(suggestNextLesson({ extra: 3 }).id).toBe("ward_b2");
    expect(suggestNextLesson({ wrong_position: 3 }).id).toBe("living_b1");
    expect(suggestNextLesson({ wrong_rotation: 3 }).id).toBe("living_b1");
  });

  it("escapes CSV cells per RFC 4180 and neutralizes formula injection", () => {
    expect(escapeCsvCell('Hello, "world"')).toBe('"Hello, ""world"""');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(escapeCsvCell("-1+2")).toBe("'-1+2");
    expect(escapeCsvCell("@HYPERLINK(1)")).toBe("'@HYPERLINK(1)");
    expect(escapeCsvCell("\tfoo")).toBe("'\tfoo");
    expect(escapeCsvCell("\rbar")).toBe('"\'\rbar"');

    const repo = createRepository(openDatabase(":memory:"), "csv-salt");
    try {
      const { classRecord } = repo.createClass({ name: "CSV Test", teacherName: "T" });
      repo.upsertPlayer({ id: "p1", classId: classRecord.id, name: "=SUM(1,2)" });
      repo.upsertPlayer({ id: "p2", classId: classRecord.id, name: 'Ana, "Pro"' });
      repo.insertRound({
        id: "rcsv",
        classId: classRecord.id,
        roomCode: "ZXCV",
        record: makeSampleRound({
          sceneId: "bedroom_a2",
          describerId: "p1",
          builderId: "p2",
          startedAt: Date.UTC(2026, 11, 24, 12, 0, 0),
          scoreTotal: 75,
          errors: [],
        }),
      });

      const csv = buildClassCsv(repo.db, classRecord.id);
      expect(csv).toContain("'=SUM(1,2)");
      expect(csv).toContain('"Ana, ""Pro"""');
    } finally {
      repo.close();
    }
  });

  it("seeds demo data idempotently with improving score trend and real scoring", () => {
    const repo = createRepository(openDatabase(":memory:"), "seed-salt");
    try {
      const first = seedDemoDatabase(repo, { nowMs: Date.UTC(2026, 11, 24, 16, 0, 0) });
      const second = seedDemoDatabase(repo, { nowMs: Date.UTC(2026, 11, 24, 16, 0, 0) });

      expect(first.classId).toBe(DEMO_CLASS_ID);
      expect(first.teacherKey).toBe(DEMO_TEACHER_KEY);
      expect(first.roundCount).toBe(30);
      expect(second.roundCount).toBe(30);
      expect(first.avgScoreLate).toBeGreaterThan(first.avgScoreEarly);

      const roundCountRow = repo.db
        .prepare("SELECT COUNT(*) AS cnt FROM rounds WHERE class_id = ?")
        .get(DEMO_CLASS_ID) as { cnt: number };
      expect(roundCountRow.cnt).toBe(30);

      const studentCountRow = repo.db
        .prepare("SELECT COUNT(*) AS cnt FROM players WHERE class_id = ?")
        .get(DEMO_CLASS_ID) as { cnt: number };
      expect(studentCountRow.cnt).toBe(12);

      const demoFlagRow = repo.db
        .prepare("SELECT is_demo FROM class_meta WHERE class_id = ?")
        .get(DEMO_CLASS_ID) as { is_demo: number };
      expect(demoFlagRow.is_demo).toBe(1);
    } finally {
      repo.close();
    }
  });
});
