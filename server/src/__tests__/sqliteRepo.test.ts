import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { RoundRecord } from "@bb/shared";
import { describe, expect, it } from "vitest";
import { createRepository, openDatabase } from "../db/sqlite.js";

function makeRoundRecord(describerId: string, builderId: string): RoundRecord {
  return {
    roundNo: 1,
    sceneId: "bedroom_a2",
    describerId,
    builderId,
    startedAt: 1000,
    endedAt: 15_000,
    utterances: [
      {
        id: "u1",
        role: "describer",
        playerId: describerId,
        text: "Put the red lamp beside the bed",
        final: true,
        source: "typed",
        t: 2500,
      },
    ],
    moves: [
      {
        id: "m1",
        playerId: builderId,
        action: "place",
        instanceId: "lamp_red",
        placement: { id: "lamp_red", kind: "lamp", x: 3, y: 1, rotation: 0, color: "red" },
        t: 5000,
      },
    ],
    finalBuild: [{ id: "lamp_red", kind: "lamp", x: 3, y: 1, rotation: 0, color: "red" }],
    score: {
      total: 42,
      positionScore: 40,
      relationScore: 45,
      perObject: [{ instanceId: "lamp_red", score: 0.4, matchedTo: "lamp_red" }],
      errors: [
        {
          id: "e1",
          type: "wrong_side",
          instanceId: "lamp_red",
          reference: "bed_1",
          expected: "left of the bed",
          actual: "right of the bed",
          severity: 2,
          lastMoveT: 5000,
        },
        {
          id: "e2",
          type: "missing",
          instanceId: "plant_1",
          expected: "plant in corner",
          actual: "not placed",
          severity: 3,
        },
      ],
      stars: 1,
    },
    evidence: [
      {
        errorId: "e1",
        quotes: [
          {
            utteranceId: "u1",
            text: "Put the red lamp beside the bed",
            t: 2500,
            role: "describer",
          },
        ],
        phrasesFound: ["beside"],
      },
    ],
    debrief: {
      headline: "Wild bedroom!",
      praise: ["Nice start!"],
      items: [
        {
          errorId: "e1",
          said: "Put the red lamp beside the bed",
          whatHappened: "It ended up on the wrong side.",
          tryInstead: "to the left of the bed",
          why: "Beside does not say which side.",
        },
      ],
      overallTip: "Use left and right.",
      source: "template",
    },
  };
}

describe("SQLite repository", () => {
  it("migrates tables, manages classes/keys/players, and round-trips rounds with denormalized errors", () => {
    const repo = createRepository(openDatabase(":memory:"), "test-salt");
    try {
      const { classRecord, teacherKey } = repo.createClass({
        name: "Evening A2",
        teacherName: "Ms. Lan",
      });
      expect(classRecord.code).toHaveLength(6);
      expect(classRecord.teacher_key_hash).not.toBe(teacherKey);
      expect(repo.getClassByCode(classRecord.code.toLowerCase())?.id).toBe(classRecord.id);
      expect(repo.verifyTeacherKey(classRecord.id, teacherKey)).toBe(true);
      expect(repo.verifyTeacherKey(classRecord.id, "wrong-key")).toBe(false);
      expect(repo.verifyTeacherKey("missing-class", teacherKey)).toBe(false);

      repo.upsertPlayer({ id: "p1", classId: classRecord.id, name: "Alice" });
      repo.upsertPlayer({ id: "p1", name: "Alice Updated" });
      repo.upsertPlayer({ id: "p2", classId: classRecord.id, name: "Bob" });

      const playerRow = repo.db.prepare("SELECT * FROM players WHERE id = ?").get("p1") as {
        name: string;
        class_id: string;
      };
      expect(playerRow.name).toBe("Alice Updated");
      expect(playerRow.class_id).toBe(classRecord.id);

      const record = makeRoundRecord("p1", "p2");
      const { id: roundId } = repo.insertRound({
        classId: classRecord.id,
        roomCode: "ABCD",
        record,
      });

      const fetched = repo.getRound(roundId);
      expect(fetched).not.toBeNull();
      expect(fetched?.scoreTotal).toBe(42);
      expect(fetched?.record).toEqual(record);

      const listed = repo.listRoundsByClass(classRecord.id);
      expect(listed).toHaveLength(1);
      expect(listed[0]?.id).toBe(roundId);

      const errorRows = repo.db
        .prepare(
          "SELECT type, instance_id, severity FROM round_errors WHERE round_id = ? ORDER BY severity",
        )
        .all(roundId) as { type: string; instance_id: string; severity: number }[];
      expect(errorRows).toEqual([
        { type: "wrong_side", instance_id: "lamp_red", severity: 2 },
        { type: "missing", instance_id: "plant_1", severity: 3 },
      ]);
    } finally {
      repo.close();
    }
  });

  it("creates parent directories for file-backed SQLite databases", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bb-sqlite-"));
    const dbFile = path.join(tmpDir, "nested", "test.db");
    const repo = createRepository(openDatabase(dbFile), "salt");
    try {
      expect(fs.existsSync(dbFile)).toBe(true);
    } finally {
      repo.close();
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
