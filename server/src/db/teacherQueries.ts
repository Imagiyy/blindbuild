import {
  SCENES,
  getSceneById,
  type ErrorType,
  type Level,
  type RoundRecord,
  type Scene,
} from "@bb/shared";
import type Database from "better-sqlite3";
import type { ClassRow } from "./sqlite.js";

export type PackTier = "free" | "pro";

export interface LessonPackDefinition {
  id: string;
  title: string;
  description: string;
  tier: PackTier;
  level: Level;
  sceneIds: string[];
  badgeLabel: string;
}

export interface LessonPackSceneSummary {
  id: string;
  title: string;
  level: Level;
  theme: Scene["theme"];
  objectCount: number;
  vocabFocus: string[];
}

export interface ClassPackView {
  id: string;
  title: string;
  description: string;
  tier: PackTier;
  level: Level;
  badgeLabel: string;
  scenes: LessonPackSceneSummary[];
  assigned: boolean;
  assignedAt: number | null;
}

export interface ErrorBreakdownItem {
  type: ErrorType;
  label: string;
  count: number;
  percentage: number;
}

export interface SuggestedLesson {
  id: string;
  title: string;
  level: Level;
  reason: string;
  vocabFocus: string[];
  packId: string;
  packTitle: string;
  packTier: PackTier;
  topErrorType: ErrorType | null;
  topErrorLabel: string | null;
  topErrorPercentage: number;
}

export interface ScoreTrendPoint {
  date: string;
  label: string;
  avgScore: number | null;
  rounds: number;
}

export interface ClassSummaryResponse {
  classInfo: {
    id: string;
    code: string;
    name: string;
    teacherName: string;
    createdAt: number;
    isDemo: boolean;
  };
  kpis: {
    roundsPlayed: number;
    activeStudents: number;
    enrolledStudents: number;
    avgScore: number | null;
    topErrorThisWeek: ErrorBreakdownItem | null;
  };
  scoreTrend: ScoreTrendPoint[];
  suggestedLesson: SuggestedLesson;
}

export interface ClassErrorsResponse {
  totalErrors: number;
  items: ErrorBreakdownItem[];
  suggestedLesson: SuggestedLesson;
}

export interface StudentStatRow {
  id: string;
  name: string;
  roundsPlayed: number;
  roundsAsDescriber: number;
  roundsAsBuilder: number;
  avgAsDescriber: number | null;
  avgAsBuilder: number | null;
  avgOverall: number | null;
  topWeakness: { type: ErrorType; label: string; count: number } | null;
}

export interface ClassRoundRow {
  id: string;
  roomCode: string;
  sceneId: string;
  sceneTitle: string;
  sceneLevel: Level | null;
  describerId: string;
  describerName: string;
  builderId: string;
  builderName: string;
  scoreTotal: number;
  stars: 0 | 1 | 2 | 3;
  errorCount: number;
  startedAt: number;
  endedAt: number;
  durationSec: number;
}

export const ERROR_TEACHING_LABELS: Record<ErrorType, string> = {
  wrong_side: "left/right with a reference",
  wrong_color: "adjectives to pick the right item",
  wrong_depth: "front/back, near/far",
  wrong_support: "on / under / next to",
  missing: "describing everything",
  extra: "avoiding distractors",
  wrong_position: "distance and anchors",
  wrong_rotation: "direction and facing",
};

const ALL_ERROR_TYPES = Object.keys(ERROR_TEACHING_LABELS) as ErrorType[];

export const LESSON_PACKS: readonly LessonPackDefinition[] = [
  {
    id: "starter_free",
    title: "Starter Rooms",
    description: "Warm-up bedroom and classroom barrier games for everyday spatial clues.",
    tier: "free",
    level: "A2",
    sceneIds: ["tutorial", "bedroom_a2", "classroom_a2"],
    badgeLabel: "Free",
  },
  {
    id: "everyday_b1",
    title: "Everyday Spaces",
    description: "Kitchen and living room challenges practising between, opposite, and facing.",
    tier: "free",
    level: "B1",
    sceneIds: ["kitchen_b1", "living_b1"],
    badgeLabel: "Free",
  },
  {
    id: "hotel_pro",
    title: "Hotel Lobby Pack",
    description: "Pro hospitality pack: precise guest check-in and lobby directions.",
    tier: "pro",
    level: "B1",
    sceneIds: ["hotel_lobby_b1"],
    badgeLabel: "Pro",
  },
  {
    id: "ward_pro",
    title: "Hospital Ward Pack",
    description: "Pro nursing handover pack: bed sides, IV stands, and zero-ambiguity cues.",
    tier: "pro",
    level: "B2",
    sceneIds: ["ward_b2"],
    badgeLabel: "Pro",
  },
];

const ERROR_TO_SCENE_ID: Record<ErrorType, string> = {
  wrong_side: "hotel_lobby_b1",
  wrong_color: "bedroom_a2",
  wrong_depth: "classroom_a2",
  wrong_support: "kitchen_b1",
  missing: "tutorial",
  extra: "ward_b2",
  wrong_position: "living_b1",
  wrong_rotation: "living_b1",
};

const ERROR_REASON_TEMPLATES: Record<ErrorType, (pct: number, sceneTitle: string) => string> = {
  wrong_side: (pct, title) =>
    `Your class confused left/right in ${pct}% of errors — assign ${title} to drill clear left/right anchors.`,
  wrong_color: (pct, title) =>
    `${pct}% of errors mixed up colors — assign ${title} so pairs must add adjectives like "the red lamp".`,
  wrong_depth: (pct, title) =>
    `${pct}% of errors flipped front/back — assign ${title} to practise "in front of" and "behind" in rows.`,
  wrong_support: (pct, title) =>
    `${pct}% of errors missed stacking clues — assign ${title} to practise "on top of" vs "next to".`,
  missing: (pct, title) =>
    `${pct}% of errors left objects out — assign ${title} as a quick checklist drill to describe every item.`,
  extra: (pct, title) =>
    `${pct}% of errors placed distractors — assign ${title} to sharpen careful filtering and colour details.`,
  wrong_position: (pct, title) =>
    `${pct}% of errors drifted off position — assign ${title} to anchor items to corners and walls.`,
  wrong_rotation: (pct, title) =>
    `${pct}% of errors missed facing direction — assign ${title} to drill "facing" and "across from".`,
};

const DAY_MS = 86_400_000;
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function isValidPackId(packId: string): boolean {
  return LESSON_PACKS.some((pack) => pack.id === packId);
}

export function getPackForScene(sceneId: string): LessonPackDefinition {
  return LESSON_PACKS.find((pack) => pack.sceneIds.includes(sceneId)) ?? LESSON_PACKS[0]!;
}

export function getTeachingLabel(type: ErrorType): string {
  return ERROR_TEACHING_LABELS[type];
}

export function ensureTeacherTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS class_packs (
      class_id TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      assigned_at INTEGER NOT NULL,
      PRIMARY KEY (class_id, pack_id),
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS class_meta (
      class_id TEXT PRIMARY KEY,
      is_demo INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
    );
  `);
}

export function setClassDemoFlag(db: Database.Database, classId: string, isDemo: boolean): void {
  ensureTeacherTables(db);
  db.prepare(
    `INSERT INTO class_meta (class_id, is_demo)
     VALUES (?, ?)
     ON CONFLICT(class_id) DO UPDATE SET is_demo = excluded.is_demo`,
  ).run(classId, isDemo ? 1 : 0);
}

function isErrorType(value: string): value is ErrorType {
  return ALL_ERROR_TYPES.includes(value as ErrorType);
}

function normalizeErrorCounts(
  input: Partial<Record<ErrorType, number>> | ReadonlyArray<{ type: ErrorType; count: number }>,
): { total: number; sorted: { type: ErrorType; count: number }[] } {
  const counts = new Map<ErrorType, number>();

  if (Array.isArray(input)) {
    for (const row of input) {
      if (row.count > 0 && isErrorType(row.type)) {
        counts.set(row.type, (counts.get(row.type) ?? 0) + row.count);
      }
    }
  } else {
    for (const [key, rawCount] of Object.entries(input)) {
      const count = typeof rawCount === "number" ? rawCount : 0;
      if (count > 0 && isErrorType(key)) {
        counts.set(key, count);
      }
    }
  }

  const sorted = [...counts.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count || a.type.localeCompare(b.type));

  const total = sorted.reduce((sum, entry) => sum + entry.count, 0);
  return { total, sorted };
}

/**
 * Pure rule-based lesson recommendation mapping top class error to the best scene from `@bb/shared`.
 */
export function suggestNextLesson(
  errorCounts:
    Partial<Record<ErrorType, number>> | ReadonlyArray<{ type: ErrorType; count: number }>,
): SuggestedLesson {
  const { total, sorted } = normalizeErrorCounts(errorCounts);
  const top = sorted[0];

  if (!top || total === 0) {
    const starterScene = getSceneById("bedroom_a2") ?? SCENES[0]!;
    const pack = getPackForScene(starterScene.id);
    return {
      id: starterScene.id,
      title: starterScene.title,
      level: starterScene.level,
      reason: `Start with ${starterScene.title} to collect speaking data and surface your class's top cue habits.`,
      vocabFocus: starterScene.vocabFocus.slice(0, 4),
      packId: pack.id,
      packTitle: pack.title,
      packTier: pack.tier,
      topErrorType: null,
      topErrorLabel: null,
      topErrorPercentage: 0,
    };
  }

  const targetSceneId = ERROR_TO_SCENE_ID[top.type];
  const scene = getSceneById(targetSceneId) ?? SCENES[0]!;
  const pack = getPackForScene(scene.id);
  const percentage = Math.round((top.count / total) * 100);
  const label = ERROR_TEACHING_LABELS[top.type];

  return {
    id: scene.id,
    title: scene.title,
    level: scene.level,
    reason: ERROR_REASON_TEMPLATES[top.type](percentage, `${scene.title} (${scene.level})`),
    vocabFocus: scene.vocabFocus.slice(0, 4),
    packId: pack.id,
    packTitle: pack.title,
    packTier: pack.tier,
    topErrorType: top.type,
    topErrorLabel: label,
    topErrorPercentage: percentage,
  };
}

function getErrorCountsForClass(
  db: Database.Database,
  classId: string,
  sinceMs?: number,
): ErrorBreakdownItem[] {
  const rows = (
    sinceMs !== undefined
      ? db
          .prepare(
            `SELECT re.type AS type, COUNT(*) AS count
             FROM round_errors re
             INNER JOIN rounds r ON r.id = re.round_id
             WHERE r.class_id = ? AND r.started_at >= ?
             GROUP BY re.type
             ORDER BY count DESC, re.type ASC`,
          )
          .all(classId, sinceMs)
      : db
          .prepare(
            `SELECT re.type AS type, COUNT(*) AS count
             FROM round_errors re
             INNER JOIN rounds r ON r.id = re.round_id
             WHERE r.class_id = ?
             GROUP BY re.type
             ORDER BY count DESC, re.type ASC`,
          )
          .all(classId)
  ) as { type: string; count: number }[];

  const valid = rows.filter((row): row is { type: ErrorType; count: number } =>
    isErrorType(row.type),
  );
  const total = valid.reduce((sum, row) => sum + row.count, 0);

  return valid.map((row) => ({
    type: row.type,
    label: ERROR_TEACHING_LABELS[row.type],
    count: row.count,
    percentage: total > 0 ? Math.round((row.count / total) * 100) : 0,
  }));
}

function utcDayKey(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

function buildScoreTrend(
  db: Database.Database,
  classId: string,
  nowMs: number,
  days = 7,
): ScoreTrendPoint[] {
  const startOfTodayUtc = Date.UTC(
    new Date(nowMs).getUTCFullYear(),
    new Date(nowMs).getUTCMonth(),
    new Date(nowMs).getUTCDate(),
  );
  const earliestMs = startOfTodayUtc - (days - 1) * DAY_MS;

  const rows = db
    .prepare(
      `SELECT started_at, score_total
       FROM rounds
       WHERE class_id = ? AND started_at >= ?
       ORDER BY started_at ASC`,
    )
    .all(classId, earliestMs) as { started_at: number; score_total: number }[];

  const buckets = new Map<string, { sum: number; count: number }>();
  for (const row of rows) {
    const key = utcDayKey(row.started_at);
    const existing = buckets.get(key) ?? { sum: 0, count: 0 };
    existing.sum += row.score_total;
    existing.count += 1;
    buckets.set(key, existing);
  }

  const points: ScoreTrendPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dayMs = startOfTodayUtc - i * DAY_MS;
    const key = utcDayKey(dayMs);
    const bucket = buckets.get(key);
    const dayLabel = DAY_SHORT[new Date(dayMs).getUTCDay()] ?? "";
    points.push({
      date: key,
      label: dayLabel,
      avgScore: bucket && bucket.count > 0 ? Math.round(bucket.sum / bucket.count) : null,
      rounds: bucket?.count ?? 0,
    });
  }

  return points;
}

export function getClassSummary(
  db: Database.Database,
  classId: string,
  nowMs = Date.now(),
): ClassSummaryResponse | null {
  ensureTeacherTables(db);
  const classRow = db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId) as
    ClassRow | undefined;
  if (!classRow) return null;

  const metaRow = db.prepare(`SELECT is_demo FROM class_meta WHERE class_id = ?`).get(classId) as
    { is_demo: number } | undefined;

  const roundStats = db
    .prepare(
      `SELECT COUNT(*) AS rounds_played, AVG(score_total) AS avg_score
       FROM rounds
       WHERE class_id = ?`,
    )
    .get(classId) as { rounds_played: number; avg_score: number | null };

  const activeStudentRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM (
         SELECT describer_id AS pid FROM rounds WHERE class_id = ?
         UNION
         SELECT builder_id AS pid FROM rounds WHERE class_id = ?
       )`,
    )
    .get(classId, classId) as { cnt: number };

  const enrolledRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM players WHERE class_id = ?`)
    .get(classId) as { cnt: number };

  const weekAgoMs = nowMs - 7 * DAY_MS;
  const weeklyErrors = getErrorCountsForClass(db, classId, weekAgoMs);
  const allErrors = getErrorCountsForClass(db, classId);

  const suggestionSource = weeklyErrors.length > 0 ? weeklyErrors : allErrors;
  const suggestedLesson = suggestNextLesson(suggestionSource);

  return {
    classInfo: {
      id: classRow.id,
      code: classRow.code,
      name: classRow.name,
      teacherName: classRow.teacher_name,
      createdAt: classRow.created_at,
      isDemo: metaRow?.is_demo === 1,
    },
    kpis: {
      roundsPlayed: roundStats.rounds_played,
      activeStudents: activeStudentRow.cnt,
      enrolledStudents: enrolledRow.cnt,
      avgScore:
        roundStats.rounds_played > 0 && roundStats.avg_score !== null
          ? Math.round(roundStats.avg_score)
          : null,
      topErrorThisWeek: weeklyErrors[0] ?? null,
    },
    scoreTrend: buildScoreTrend(db, classId, nowMs, 7),
    suggestedLesson,
  };
}

export function getClassErrors(db: Database.Database, classId: string): ClassErrorsResponse {
  ensureTeacherTables(db);
  const items = getErrorCountsForClass(db, classId);
  const totalErrors = items.reduce((sum, item) => sum + item.count, 0);
  return {
    totalErrors,
    items,
    suggestedLesson: suggestNextLesson(items),
  };
}

export function getClassStudents(db: Database.Database, classId: string): StudentStatRow[] {
  ensureTeacherTables(db);

  const playerRows = db.prepare(`SELECT id, name FROM players WHERE class_id = ?`).all(classId) as {
    id: string;
    name: string;
  }[];
  const nameById = new Map<string, string>(playerRows.map((p) => [p.id, p.name]));

  const roundRows = db
    .prepare(
      `SELECT id, describer_id, builder_id, score_total
       FROM rounds
       WHERE class_id = ?`,
    )
    .all(classId) as {
    id: string;
    describer_id: string;
    builder_id: string;
    score_total: number;
  }[];

  const errorRows = db
    .prepare(
      `SELECT re.round_id AS round_id, re.type AS type
       FROM round_errors re
       INNER JOIN rounds r ON r.id = re.round_id
       WHERE r.class_id = ?`,
    )
    .all(classId) as { round_id: string; type: string }[];

  const errorsByRound = new Map<string, ErrorType[]>();
  for (const row of errorRows) {
    if (!isErrorType(row.type)) continue;
    const list = errorsByRound.get(row.round_id);
    if (list) {
      list.push(row.type);
    } else {
      errorsByRound.set(row.round_id, [row.type]);
    }
  }

  interface Acc {
    id: string;
    descSum: number;
    descCount: number;
    buildSum: number;
    buildCount: number;
    errorCounts: Map<ErrorType, number>;
  }

  const accById = new Map<string, Acc>();
  const ensureAcc = (id: string): Acc => {
    let acc = accById.get(id);
    if (!acc) {
      acc = {
        id,
        descSum: 0,
        descCount: 0,
        buildSum: 0,
        buildCount: 0,
        errorCounts: new Map(),
      };
      accById.set(id, acc);
    }
    return acc;
  };

  for (const p of playerRows) {
    ensureAcc(p.id);
  }

  for (const round of roundRows) {
    const desc = ensureAcc(round.describer_id);
    desc.descSum += round.score_total;
    desc.descCount += 1;

    const build = ensureAcc(round.builder_id);
    build.buildSum += round.score_total;
    build.buildCount += 1;

    const roundErrors = errorsByRound.get(round.id) ?? [];
    for (const errType of roundErrors) {
      desc.errorCounts.set(errType, (desc.errorCounts.get(errType) ?? 0) + 1);
      if (round.builder_id !== round.describer_id) {
        build.errorCounts.set(errType, (build.errorCounts.get(errType) ?? 0) + 1);
      }
    }
  }

  // Fallback name lookup for any player appearing in rounds without class_id set
  for (const id of accById.keys()) {
    if (!nameById.has(id)) {
      const row = db.prepare(`SELECT name FROM players WHERE id = ?`).get(id) as
        { name: string } | undefined;
      if (row) {
        nameById.set(id, row.name);
      }
    }
  }

  const result: StudentStatRow[] = [];
  for (const acc of accById.values()) {
    const totalRounds = acc.descCount + acc.buildCount;
    const totalSum = acc.descSum + acc.buildSum;

    let topWeakness: StudentStatRow["topWeakness"] = null;
    const sortedWeaknesses = [...acc.errorCounts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    const first = sortedWeaknesses[0];
    if (first) {
      topWeakness = {
        type: first[0],
        label: ERROR_TEACHING_LABELS[first[0]],
        count: first[1],
      };
    }

    result.push({
      id: acc.id,
      name: nameById.get(acc.id) ?? "Student",
      roundsPlayed: totalRounds,
      roundsAsDescriber: acc.descCount,
      roundsAsBuilder: acc.buildCount,
      avgAsDescriber: acc.descCount > 0 ? Math.round(acc.descSum / acc.descCount) : null,
      avgAsBuilder: acc.buildCount > 0 ? Math.round(acc.buildSum / acc.buildCount) : null,
      avgOverall: totalRounds > 0 ? Math.round(totalSum / totalRounds) : null,
      topWeakness,
    });
  }

  result.sort((a, b) => b.roundsPlayed - a.roundsPlayed || a.name.localeCompare(b.name));
  return result;
}

export function getClassRounds(db: Database.Database, classId: string): ClassRoundRow[] {
  ensureTeacherTables(db);
  const rows = db
    .prepare(
      `SELECT
         r.id,
         r.room_code,
         r.scene_id,
         r.describer_id,
         r.builder_id,
         r.started_at,
         r.ended_at,
         r.score_total,
         r.record_json,
         pd.name AS describer_name,
         pb.name AS builder_name,
         (SELECT COUNT(*) FROM round_errors re WHERE re.round_id = r.id) AS error_count
       FROM rounds r
       LEFT JOIN players pd ON pd.id = r.describer_id
       LEFT JOIN players pb ON pb.id = r.builder_id
       WHERE r.class_id = ?
       ORDER BY r.started_at DESC`,
    )
    .all(classId) as {
    id: string;
    room_code: string;
    scene_id: string;
    describer_id: string;
    builder_id: string;
    started_at: number;
    ended_at: number;
    score_total: number;
    record_json: string;
    describer_name: string | null;
    builder_name: string | null;
    error_count: number;
  }[];

  return rows.map((row) => {
    const scene = getSceneById(row.scene_id);
    let stars: 0 | 1 | 2 | 3 = 0;
    try {
      const parsed = JSON.parse(row.record_json) as Partial<RoundRecord>;
      const rawStars = parsed.score?.stars;
      if (rawStars === 0 || rawStars === 1 || rawStars === 2 || rawStars === 3) {
        stars = rawStars;
      }
    } catch {
      stars = row.score_total >= 85 ? 3 : row.score_total >= 65 ? 2 : row.score_total >= 40 ? 1 : 0;
    }

    return {
      id: row.id,
      roomCode: row.room_code,
      sceneId: row.scene_id,
      sceneTitle: scene?.title ?? row.scene_id,
      sceneLevel: scene?.level ?? null,
      describerId: row.describer_id,
      describerName: row.describer_name ?? "Student",
      builderId: row.builder_id,
      builderName: row.builder_name ?? "Student",
      scoreTotal: row.score_total,
      stars,
      errorCount: row.error_count,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      durationSec: Math.max(0, Math.round((row.ended_at - row.started_at) / 1000)),
    };
  });
}

export function getClassPacks(db: Database.Database, classId: string): ClassPackView[] {
  ensureTeacherTables(db);
  const assignedRows = db
    .prepare(`SELECT pack_id, assigned_at FROM class_packs WHERE class_id = ?`)
    .all(classId) as { pack_id: string; assigned_at: number }[];
  const assignedMap = new Map(assignedRows.map((row) => [row.pack_id, row.assigned_at]));

  return LESSON_PACKS.map((pack) => {
    const scenes: LessonPackSceneSummary[] = pack.sceneIds
      .map((sceneId) => getSceneById(sceneId))
      .filter((scene): scene is Scene => Boolean(scene))
      .map((scene) => ({
        id: scene.id,
        title: scene.title,
        level: scene.level,
        theme: scene.theme,
        objectCount: scene.target.length,
        vocabFocus: scene.vocabFocus.slice(0, 4),
      }));

    const assignedAt = assignedMap.get(pack.id) ?? null;
    return {
      id: pack.id,
      title: pack.title,
      description: pack.description,
      tier: pack.tier,
      level: pack.level,
      badgeLabel: pack.badgeLabel,
      scenes,
      assigned: assignedAt !== null,
      assignedAt,
    };
  });
}

export function assignPackToClass(
  db: Database.Database,
  classId: string,
  packId: string,
  assignedAt = Date.now(),
): ClassPackView[] {
  ensureTeacherTables(db);
  if (!isValidPackId(packId)) {
    throw new Error(`Unknown lesson pack "${packId}"`);
  }
  db.prepare(
    `INSERT INTO class_packs (class_id, pack_id, assigned_at)
     VALUES (?, ?, ?)
     ON CONFLICT(class_id, pack_id) DO UPDATE SET assigned_at = excluded.assigned_at`,
  ).run(classId, packId, assignedAt);
  return getClassPacks(db, classId);
}

/**
 * RFC 4180 CSV cell escaping with spreadsheet formula-injection neutralization
 * (prefixes leading `=`, `+`, `-`, `@`, tab, or CR with a single quote).
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  } else if (typeof value === "number" && !Number.isFinite(value)) {
    return "";
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

export function buildClassCsv(db: Database.Database, classId: string): string {
  ensureTeacherTables(db);
  const rows = db
    .prepare(
      `SELECT
         r.id,
         r.room_code,
         r.scene_id,
         r.started_at,
         r.ended_at,
         r.score_total,
         r.record_json,
         pd.name AS describer_name,
         pb.name AS builder_name
       FROM rounds r
       LEFT JOIN players pd ON pd.id = r.describer_id
       LEFT JOIN players pb ON pb.id = r.builder_id
       WHERE r.class_id = ?
       ORDER BY r.started_at DESC`,
    )
    .all(classId) as {
    id: string;
    room_code: string;
    scene_id: string;
    started_at: number;
    ended_at: number;
    score_total: number;
    record_json: string;
    describer_name: string | null;
    builder_name: string | null;
  }[];

  const header = [
    "round_id",
    "started_at_iso",
    "room_code",
    "scene_id",
    "scene_title",
    "scene_level",
    "describer_name",
    "builder_name",
    "score_total",
    "position_score",
    "relation_score",
    "stars",
    "error_count",
    "top_error_type",
    "top_error_label",
    "errors",
  ];

  const lines: string[] = [header.map(escapeCsvCell).join(",")];

  for (const row of rows) {
    const scene = getSceneById(row.scene_id);
    let positionScore = 0;
    let relationScore = 0;
    let stars = 0;
    let errorTypes: ErrorType[] = [];

    try {
      const record = JSON.parse(row.record_json) as Partial<RoundRecord>;
      positionScore = record.score?.positionScore ?? 0;
      relationScore = record.score?.relationScore ?? 0;
      stars = record.score?.stars ?? 0;
      errorTypes = (record.score?.errors ?? [])
        .map((e) => e.type)
        .filter((t): t is ErrorType => isErrorType(t));
    } catch {
      errorTypes = [];
    }

    const topType = errorTypes[0] ?? "";
    const topLabel = topType ? ERROR_TEACHING_LABELS[topType] : "";

    const cells = [
      row.id,
      new Date(row.started_at).toISOString(),
      row.room_code,
      row.scene_id,
      scene?.title ?? row.scene_id,
      scene?.level ?? "",
      row.describer_name ?? "Student",
      row.builder_name ?? "Student",
      row.score_total,
      positionScore,
      relationScore,
      stars,
      errorTypes.length,
      topType,
      topLabel,
      errorTypes.join("; "),
    ];
    lines.push(cells.map(escapeCsvCell).join(","));
  }

  return `${lines.join("\r\n")}\r\n`;
}
