import type Database from "better-sqlite3";

/**
 * Playtest instrumentation (BUILD_BRIEF §17b): the 2-question survey, plus a report that turns
 * real rounds into the numbers the pitch needs (score by round number, R1 -> R3 change per pair).
 * Seeded demo classes are always excluded, so the report only ever shows real play.
 */

export function ensurePlaytestTables(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS survey_responses (
      round_id TEXT NOT NULL,
      room_code TEXT NOT NULL,
      player_id TEXT NOT NULL,
      role TEXT,
      useful INTEGER NOT NULL,
      play_again INTEGER NOT NULL,
      why TEXT,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (round_id, player_id)
    );
    CREATE TABLE IF NOT EXISTS demo_rounds (
      round_id TEXT PRIMARY KEY
    );
  `);
}

/** Rounds played in a `?demo=1` room (rehearsals, the demo video): never counted as playtests. */
export function markDemoRound(db: Database.Database, roundId: string): void {
  ensurePlaytestTables(db);
  db.prepare(`INSERT OR IGNORE INTO demo_rounds (round_id) VALUES (?)`).run(roundId);
}

export interface SurveyInput {
  roundId: string;
  roomCode: string;
  playerId: string;
  role: string | null;
  useful: number;
  playAgain: boolean;
  why?: string;
  now?: number;
}

export function insertSurvey(db: Database.Database, input: SurveyInput): void {
  ensurePlaytestTables(db);
  db.prepare(
    `INSERT INTO survey_responses (round_id, room_code, player_id, role, useful, play_again, why, created_at)
     VALUES (@roundId, @roomCode, @playerId, @role, @useful, @playAgain, @why, @now)
     ON CONFLICT(round_id, player_id) DO UPDATE SET
       useful = excluded.useful, play_again = excluded.play_again, why = excluded.why`,
  ).run({
    roundId: input.roundId,
    roomCode: input.roomCode,
    playerId: input.playerId,
    role: input.role,
    useful: input.useful,
    playAgain: input.playAgain ? 1 : 0,
    why: input.why?.trim() || null,
    now: input.now ?? Date.now(),
  });
}

export interface PairSummary {
  roomCode: string;
  scores: number[];
  r1ToR3?: number;
}

export interface PlaytestReport {
  since: number;
  rounds: number;
  pairs: number;
  meanByRound: { roundNo: number; n: number; mean: number }[];
  pairsWith3Rounds: number;
  meanR1ToR3?: number;
  improvedR1ToR3: number;
  pairSummaries: PairSummary[];
  errorShare: { type: string; count: number; share: number }[];
  survey: { n: number; meanUseful?: number; playAgainShare?: number; why: string[] };
}

interface RoundRow {
  room_code: string;
  started_at: number;
  score_total: number;
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const round1 = (x: number) => Math.round(x * 10) / 10;

function hasTable(db: Database.Database, name: string): boolean {
  return Boolean(
    db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`).get(name),
  );
}

export function buildPlaytestReport(db: Database.Database, since = 0): PlaytestReport {
  ensurePlaytestTables(db);
  const demoClassFilter = hasTable(db, "class_meta")
    ? `AND (r.class_id IS NULL OR r.class_id NOT IN (SELECT class_id FROM class_meta WHERE is_demo = 1))`
    : "";
  const demoFilter = `${demoClassFilter} AND r.id NOT IN (SELECT round_id FROM demo_rounds)`;

  const rows = db
    .prepare(
      `SELECT r.room_code, r.started_at, r.score_total FROM rounds r
       WHERE r.started_at >= ? ${demoFilter}
       ORDER BY r.room_code, r.started_at`,
    )
    .all(since) as RoundRow[];

  const byRoom = new Map<string, number[]>();
  for (const row of rows) {
    const list = byRoom.get(row.room_code) ?? [];
    list.push(row.score_total);
    byRoom.set(row.room_code, list);
  }

  const pairSummaries: PairSummary[] = [...byRoom.entries()].map(([roomCode, scores]) => ({
    roomCode,
    scores,
    ...(scores.length >= 3 ? { r1ToR3: scores[2]! - scores[0]! } : {}),
  }));

  const maxRounds = Math.max(0, ...pairSummaries.map((p) => p.scores.length));
  const meanByRound: PlaytestReport["meanByRound"] = [];
  for (let i = 0; i < Math.min(maxRounds, 6); i += 1) {
    const vals = pairSummaries.map((p) => p.scores[i]).filter((v): v is number => v !== undefined);
    if (vals.length) meanByRound.push({ roundNo: i + 1, n: vals.length, mean: round1(mean(vals)) });
  }

  const deltas = pairSummaries.map((p) => p.r1ToR3).filter((v): v is number => v !== undefined);

  const errorRows = db
    .prepare(
      `SELECT e.type AS type, COUNT(*) AS count FROM round_errors e
       JOIN rounds r ON r.id = e.round_id
       WHERE r.started_at >= ? ${demoFilter}
       GROUP BY e.type ORDER BY count DESC`,
    )
    .all(since) as { type: string; count: number }[];
  const totalErrors = errorRows.reduce((a, r) => a + r.count, 0);

  const surveyRows = db
    .prepare(
      `SELECT s.useful, s.play_again, s.why FROM survey_responses s
       JOIN rounds r ON r.id = s.round_id
       WHERE s.created_at >= ? ${demoFilter}`,
    )
    .all(since) as { useful: number; play_again: number; why: string | null }[];

  return {
    since,
    rounds: rows.length,
    pairs: byRoom.size,
    meanByRound,
    pairsWith3Rounds: deltas.length,
    ...(deltas.length ? { meanR1ToR3: round1(mean(deltas)) } : {}),
    improvedR1ToR3: deltas.filter((d) => d > 0).length,
    pairSummaries,
    errorShare: errorRows.map((r) => ({
      type: r.type,
      count: r.count,
      share: totalErrors ? round1((r.count / totalErrors) * 100) : 0,
    })),
    survey: {
      n: surveyRows.length,
      ...(surveyRows.length
        ? {
            meanUseful: round1(mean(surveyRows.map((s) => s.useful))),
            playAgainShare: round1(mean(surveyRows.map((s) => s.play_again)) * 100),
          }
        : {}),
      why: surveyRows.map((s) => s.why).filter((w): w is string => Boolean(w)),
    },
  };
}

export function formatPlaytestReport(r: PlaytestReport): string {
  const lines: string[] = [];
  lines.push(`Blind Build playtest report (real rounds only, demo data excluded)`);
  lines.push(`Since: ${r.since ? new Date(r.since).toISOString() : "the beginning"}`);
  lines.push(`Rounds: ${r.rounds}   Pairs (rooms): ${r.pairs}`);
  lines.push("");
  lines.push("Mean score by round number:");
  for (const m of r.meanByRound) lines.push(`  Round ${m.roundNo}: ${m.mean}  (n=${m.n})`);
  lines.push("");
  if (r.pairsWith3Rounds) {
    lines.push(
      `Round 1 -> Round 3: mean change ${r.meanR1ToR3! >= 0 ? "+" : ""}${r.meanR1ToR3} points; ` +
        `${r.improvedR1ToR3}/${r.pairsWith3Rounds} pairs improved`,
    );
  } else {
    lines.push("Round 1 -> Round 3: no pair has played 3 rounds yet");
  }
  lines.push("");
  lines.push("Per pair:");
  for (const p of r.pairSummaries) {
    lines.push(
      `  ${p.roomCode}: ${p.scores.join(" -> ")}${p.r1ToR3 !== undefined ? `   (R1->R3 ${p.r1ToR3 >= 0 ? "+" : ""}${p.r1ToR3})` : ""}`,
    );
  }
  lines.push("");
  lines.push("Error types:");
  for (const e of r.errorShare) lines.push(`  ${e.type}: ${e.count} (${e.share}%)`);
  lines.push("");
  lines.push(`Survey responses: ${r.survey.n}`);
  if (r.survey.n) {
    lines.push(`  "Feedback was useful" (1-5): mean ${r.survey.meanUseful}`);
    lines.push(`  Would play again: ${r.survey.playAgainShare}%`);
    for (const w of r.survey.why) lines.push(`  - "${w}"`);
  }
  lines.push("");
  lines.push("Reminder: ask testers' consent before quoting them in the deck or video.");
  return lines.join("\n");
}
