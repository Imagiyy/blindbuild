import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createRepository,
  hashTeacherKey,
  openDatabase,
  runMigrations,
  type ClassRow,
  type CreateClassInput,
  type CreateClassResult,
  type InsertRoundInput,
  type PlayerDbRow,
  type Repository,
  type StoredRound,
  type UpsertPlayerInput,
} from "./sqlite.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DB_PATH = path.resolve(__dirname, "../../data/blindbuild.db");

let defaultRepo: Repository | null = null;

export function getDefaultRepository(): Repository {
  if (!defaultRepo) {
    const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
    defaultRepo = createRepository(openDatabase(dbPath));
  }
  return defaultRepo;
}

export function insertRound(input: InsertRoundInput): { id: string } {
  return getDefaultRepository().insertRound(input);
}

export function listRoundsByClass(classId: string): StoredRound[] {
  return getDefaultRepository().listRoundsByClass(classId);
}

export function getRound(id: string): StoredRound | null {
  return getDefaultRepository().getRound(id);
}

export function createClass(input: CreateClassInput): CreateClassResult {
  return getDefaultRepository().createClass(input);
}

export function getClassByCode(code: string): ClassRow | null {
  return getDefaultRepository().getClassByCode(code);
}

export function verifyTeacherKey(classId: string, candidateKey: string): boolean {
  return getDefaultRepository().verifyTeacherKey(classId, candidateKey);
}

export function upsertPlayer(input: UpsertPlayerInput): void {
  return getDefaultRepository().upsertPlayer(input);
}

export {
  createRepository,
  hashTeacherKey,
  openDatabase,
  runMigrations,
  type ClassRow,
  type CreateClassInput,
  type CreateClassResult,
  type InsertRoundInput,
  type PlayerDbRow,
  type Repository,
  type StoredRound,
  type UpsertPlayerInput,
};
