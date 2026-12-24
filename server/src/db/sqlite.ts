import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { RoundRecordSchema, type RoundRecord } from "@bb/shared";
import Database from "better-sqlite3";

const CLASS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CLASS_CODE_LENGTH = 6;

export interface ClassRow {
  id: string;
  code: string;
  name: string;
  teacher_name: string;
  teacher_key_hash: string;
  created_at: number;
}

export interface PlayerDbRow {
  id: string;
  class_id: string | null;
  name: string;
  created_at: number;
}

export interface StoredRound {
  id: string;
  classId: string | null;
  roomCode: string;
  sceneId: string;
  describerId: string;
  builderId: string;
  startedAt: number;
  endedAt: number;
  scoreTotal: number;
  record: RoundRecord;
}

interface RawRoundRow {
  id: string;
  class_id: string | null;
  room_code: string;
  scene_id: string;
  describer_id: string;
  builder_id: string;
  started_at: number;
  ended_at: number;
  score_total: number;
  record_json: string;
}

export interface CreateClassInput {
  id?: string;
  code?: string;
  name: string;
  teacherName: string;
  teacherKey?: string;
  createdAt?: number;
}

export interface CreateClassResult {
  classRecord: ClassRow;
  teacherKey: string;
}

export interface InsertRoundInput {
  id?: string;
  classId?: string | null;
  roomCode: string;
  record: RoundRecord;
}

export interface UpsertPlayerInput {
  id: string;
  classId?: string | null;
  name: string;
  createdAt?: number;
}

export function getTeacherSecretSalt(): string {
  return process.env.TEACHER_SECRET_SALT || "change-me";
}

export function hashTeacherKey(teacherKey: string, salt = getTeacherSecretSalt()): string {
  return crypto.createHash("sha256").update(`${salt}:${teacherKey}`).digest("hex");
}

function constantTimeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, "hex");
  const bBuf = Buffer.from(bHex, "hex");
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function generateClassCode(): string {
  let code = "";
  for (let i = 0; i < CLASS_CODE_LENGTH; i++) {
    code += CLASS_CODE_ALPHABET[crypto.randomInt(0, CLASS_CODE_ALPHABET.length)] ?? "A";
  }
  return code;
}

export function runMigrations(db: Database.Database): void {
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      teacher_key_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      class_id TEXT,
      name TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS rounds (
      id TEXT PRIMARY KEY,
      class_id TEXT,
      room_code TEXT NOT NULL,
      scene_id TEXT NOT NULL,
      describer_id TEXT NOT NULL,
      builder_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      ended_at INTEGER NOT NULL,
      score_total INTEGER NOT NULL,
      record_json TEXT NOT NULL,
      FOREIGN KEY (class_id) REFERENCES classes(id)
    );

    CREATE TABLE IF NOT EXISTS round_errors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      round_id TEXT NOT NULL,
      type TEXT NOT NULL,
      instance_id TEXT NOT NULL,
      severity INTEGER NOT NULL,
      FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_rounds_class_id ON rounds(class_id);
    CREATE INDEX IF NOT EXISTS idx_round_errors_round_id ON round_errors(round_id);
    CREATE INDEX IF NOT EXISTS idx_round_errors_type ON round_errors(type);
  `);
}

export function openDatabase(dbPath: string): Database.Database {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  if (dbPath !== ":memory:") {
    db.pragma("journal_mode = WAL");
  }
  runMigrations(db);
  return db;
}

function mapRoundRow(row: RawRoundRow): StoredRound {
  const parsedJson: unknown = JSON.parse(row.record_json);
  const record = RoundRecordSchema.parse(parsedJson);
  return {
    id: row.id,
    classId: row.class_id,
    roomCode: row.room_code,
    sceneId: row.scene_id,
    describerId: row.describer_id,
    builderId: row.builder_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    scoreTotal: row.score_total,
    record,
  };
}

export interface Repository {
  readonly db: Database.Database;
  createClass(input: CreateClassInput): CreateClassResult;
  getClassByCode(code: string): ClassRow | null;
  getClassById(id: string): ClassRow | null;
  verifyTeacherKey(classId: string, candidateKey: string): boolean;
  upsertPlayer(input: UpsertPlayerInput): void;
  insertRound(input: InsertRoundInput): { id: string };
  listRoundsByClass(classId: string): StoredRound[];
  getRound(id: string): StoredRound | null;
  close(): void;
}

export function createRepository(db: Database.Database, salt?: string): Repository {
  const effectiveSalt = salt ?? getTeacherSecretSalt();

  const insertClassStmt = db.prepare(
    `INSERT INTO classes (id, code, name, teacher_name, teacher_key_hash, created_at)
     VALUES (@id, @code, @name, @teacher_name, @teacher_key_hash, @created_at)`,
  );
  const getClassByCodeStmt = db.prepare(`SELECT * FROM classes WHERE UPPER(code) = UPPER(?)`);
  const getClassByIdStmt = db.prepare(`SELECT * FROM classes WHERE id = ?`);
  const upsertPlayerStmt = db.prepare(
    `INSERT INTO players (id, class_id, name, created_at)
     VALUES (@id, @class_id, @name, @created_at)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       class_id = COALESCE(excluded.class_id, players.class_id)`,
  );
  const insertRoundStmt = db.prepare(
    `INSERT INTO rounds (
      id, class_id, room_code, scene_id, describer_id, builder_id,
      started_at, ended_at, score_total, record_json
    ) VALUES (
      @id, @class_id, @room_code, @scene_id, @describer_id, @builder_id,
      @started_at, @ended_at, @score_total, @record_json
    )`,
  );
  const insertRoundErrorStmt = db.prepare(
    `INSERT INTO round_errors (round_id, type, instance_id, severity)
     VALUES (@round_id, @type, @instance_id, @severity)`,
  );
  const listRoundsByClassStmt = db.prepare(
    `SELECT * FROM rounds WHERE class_id = ? ORDER BY started_at DESC`,
  );
  const getRoundStmt = db.prepare(`SELECT * FROM rounds WHERE id = ?`);

  const insertRoundTx = db.transaction((input: InsertRoundInput): string => {
    const validated = RoundRecordSchema.parse(input.record);
    const id = input.id ?? crypto.randomUUID();
    insertRoundStmt.run({
      id,
      class_id: input.classId ?? null,
      room_code: input.roomCode,
      scene_id: validated.sceneId,
      describer_id: validated.describerId,
      builder_id: validated.builderId,
      started_at: validated.startedAt,
      ended_at: validated.endedAt,
      score_total: validated.score.total,
      record_json: JSON.stringify(validated),
    });

    for (const err of validated.score.errors) {
      insertRoundErrorStmt.run({
        round_id: id,
        type: err.type,
        instance_id: err.instanceId,
        severity: err.severity,
      });
    }
    return id;
  });

  return {
    db,

    createClass(input) {
      const id = input.id ?? crypto.randomUUID();
      const teacherKey = input.teacherKey ?? crypto.randomBytes(24).toString("hex");
      const createdAt = input.createdAt ?? Date.now();
      let code = input.code?.trim().toUpperCase();

      if (!code) {
        for (let attempt = 0; attempt < 20; attempt++) {
          const candidate = generateClassCode();
          const existing = getClassByCodeStmt.get(candidate) as ClassRow | undefined;
          if (!existing) {
            code = candidate;
            break;
          }
        }
        if (!code) {
          throw new Error("Unable to generate unique class code");
        }
      }

      const row: ClassRow = {
        id,
        code,
        name: input.name.trim(),
        teacher_name: input.teacherName.trim(),
        teacher_key_hash: hashTeacherKey(teacherKey, effectiveSalt),
        created_at: createdAt,
      };
      insertClassStmt.run(row);
      return { classRecord: row, teacherKey };
    },

    getClassByCode(code) {
      const row = getClassByCodeStmt.get(code.trim().toUpperCase()) as ClassRow | undefined;
      return row ?? null;
    },

    getClassById(id) {
      const row = getClassByIdStmt.get(id) as ClassRow | undefined;
      return row ?? null;
    },

    verifyTeacherKey(classId, candidateKey) {
      if (!candidateKey) return false;
      const row = getClassByIdStmt.get(classId) as ClassRow | undefined;
      if (!row) return false;
      const candidateHash = hashTeacherKey(candidateKey, effectiveSalt);
      return constantTimeHexEqual(row.teacher_key_hash, candidateHash);
    },

    upsertPlayer(input) {
      upsertPlayerStmt.run({
        id: input.id,
        class_id: input.classId ?? null,
        name: input.name.trim(),
        created_at: input.createdAt ?? Date.now(),
      });
    },

    insertRound(input) {
      const id = insertRoundTx(input);
      return { id };
    },

    listRoundsByClass(classId) {
      const rows = listRoundsByClassStmt.all(classId) as RawRoundRow[];
      return rows.map(mapRoundRow);
    },

    getRound(id) {
      const row = getRoundStmt.get(id) as RawRoundRow | undefined;
      return row ? mapRoundRow(row) : null;
    },

    close() {
      db.close();
    },
  };
}
