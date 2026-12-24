import "dotenv/config";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  CATALOG,
  attribute,
  getRotatedFootprint,
  getSceneById,
  scoreBuild,
  type Color,
  type MoveEvent,
  type Placement,
  type RoundRecord,
  type Rotation,
  type Scene,
  type Utterance,
} from "@bb/shared";
import { DEFAULT_DB_PATH } from "../src/db/index.js";
import {
  createRepository,
  hashTeacherKey,
  openDatabase,
  type Repository,
} from "../src/db/sqlite.js";
import {
  assignPackToClass,
  ensureTeacherTables,
  setClassDemoFlag,
} from "../src/db/teacherQueries.js";
import { buildTemplateDebrief } from "../src/game/debriefAdapter.js";

export const DEMO_CLASS_ID = "demo-saigon-english-centre";
export const DEMO_CLASS_CODE = "SGN202";
export const DEMO_CLASS_NAME = "Demo class: Saigon English Centre (demo data)";
export const DEMO_TEACHER_NAME = "Ms. Thao Nguyen";
export const DEMO_TEACHER_KEY = process.env.DEMO_TEACHER_KEY || "demo-saigon-english-2026";

const DEMO_STUDENTS = [
  { id: "demo-stu-01", name: "Minh Anh" },
  { id: "demo-stu-02", name: "Gia Huy" },
  { id: "demo-stu-03", name: "Khanh Linh" },
  { id: "demo-stu-04", name: "Duc Tri" },
  { id: "demo-stu-05", name: "Ngoc Han" },
  { id: "demo-stu-06", name: "Bao Nam" },
  { id: "demo-stu-07", name: "Phuong Vy" },
  { id: "demo-stu-08", name: "Tuan Kiet" },
  { id: "demo-stu-09", name: "Thao Nhi" },
  { id: "demo-stu-10", name: "Quoc Dat" },
  { id: "demo-stu-11", name: "Ha My" },
  { id: "demo-stu-12", name: "Hoang Long" },
] as const;

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const DAY_MS = 86_400_000;

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRoomCode(index: number): string {
  const letters = ROOM_CODE_ALPHABET;
  const a = letters[(index * 3 + 2) % letters.length] ?? "A";
  const b = letters[(index * 7 + 5) % letters.length] ?? "B";
  const c = letters[(index * 11 + 1) % letters.length] ?? "C";
  const d = letters[(index * 5 + 9) % letters.length] ?? "D";
  return `${a}${b}${c}${d}`;
}

function rectsOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function footprintOf(item: Placement): { w: number; h: number } {
  const def = CATALOG[item.kind];
  if (!def) return { w: 1, h: 1 };
  return getRotatedFootprint(def, item.rotation);
}

function spotIsClear(
  scene: Scene,
  candidate: Placement,
  placed: Placement[],
  ignoreId?: string,
): boolean {
  const fp = footprintOf(candidate);
  if (
    candidate.x < 0 ||
    candidate.y < 0 ||
    candidate.x + fp.w > scene.grid.cols ||
    candidate.y + fp.h > scene.grid.rows
  ) {
    return false;
  }
  const rect = { x: candidate.x, y: candidate.y, w: fp.w, h: fp.h };

  for (const fixture of scene.fixtures) {
    if (fixture.kind === "rug") continue;
    if (rectsOverlap(rect, fixture)) return false;
  }

  for (const other of placed) {
    if (other.id === ignoreId || other.onTopOf) continue;
    const oFp = footprintOf(other);
    if (rectsOverlap(rect, { x: other.x, y: other.y, w: oFp.w, h: oFp.h })) {
      return false;
    }
  }
  return true;
}

function findAlternateColor(kind: string, current: Color | undefined, scene: Scene): Color | null {
  const trayMatch = scene.tray.find((entry) => entry.kind === kind && entry.color !== current);
  if (trayMatch?.color) return trayMatch.color;
  const def = CATALOG[kind];
  const catalogMatch = def?.colors?.find((color) => color !== current);
  return catalogMatch ?? null;
}

function labelFor(item: Placement): string {
  const base = CATALOG[item.kind]?.label ?? item.kind.replaceAll("_", " ");
  return item.color ? `${item.color} ${base}` : base;
}

interface GeneratedBuild {
  finalBuild: Placement[];
  moves: MoveEvent[];
  utterances: Utterance[];
  durationMs: number;
}

function findAnchorLabel(scene: Scene, item: Placement): string {
  let bestLabel = "the wall";
  let bestDist = Infinity;
  for (const other of scene.target) {
    if (other.id === item.id || other.onTopOf) continue;
    const d = Math.abs(other.x - item.x) + Math.abs(other.y - item.y);
    if (d < bestDist) {
      bestDist = d;
      bestLabel = `the ${CATALOG[other.kind]?.label ?? other.kind.replaceAll("_", " ")}`;
    }
  }
  return bestLabel;
}

function generateRoundActivity(
  scene: Scene,
  roundIndex: number,
  dayBucket: number,
  describerId: string,
  builderId: string,
  rng: () => number,
): GeneratedBuild {
  // Early week (days 0-2): more wrong_side, wrong_color, occasional missing/extra.
  // Mid week (days 3-4): mostly wrong_side and occasional wrong_color/rotation.
  // Late week (days 5-6): much higher accuracy as students apply debrief tips!
  const targetBuild = scene.target.map((p) => ({ ...p }));
  const floorOnly = targetBuild.filter((p) => !p.onTopOf);
  const stackedOnly = targetBuild.filter((p) => Boolean(p.onTopOf));

  // Track which items got intentionally mutated so utterances sound realistic
  const mutatedNotes = new Map<string, "wrong_side" | "wrong_color" | "wrong_rotation" | "shift">();

  const shouldWrongSide =
    dayBucket <= 2 ? rng() < 0.88 : dayBucket <= 4 ? rng() < 0.58 : rng() < 0.22;
  const shouldWrongColor =
    dayBucket <= 2 ? rng() < 0.72 : dayBucket <= 4 ? rng() < 0.42 : rng() < 0.14;
  const shouldDropMissing = dayBucket <= 1 ? rng() < 0.55 : dayBucket === 2 ? rng() < 0.28 : false;
  const shouldAddExtra = dayBucket <= 2 ? rng() < 0.32 : dayBucket === 3 ? rng() < 0.15 : false;
  const shouldRotate = dayBucket <= 4 ? rng() < 0.32 : rng() < 0.12;
  const shouldShift = dayBucket <= 2 ? rng() < 0.65 : dayBucket <= 4 ? rng() < 0.4 : rng() < 0.26;

  // Choose a missing item if applicable (prefer non-supporting small leaf items)
  let missingId: string | null = null;
  if (shouldDropMissing) {
    const candidates = targetBuild.filter(
      (item) =>
        !targetBuild.some((child) => child.onTopOf === item.id) &&
        (item.kind === "plant" ||
          item.kind === "bin" ||
          item.kind === "chair" ||
          item.kind === "guitar"),
    );
    const chosen = candidates[Math.floor(rng() * candidates.length)];
    if (chosen) missingId = chosen.id;
  }

  const keptFloor = floorOnly.filter((p) => p.id !== missingId);

  // 1. Apply wrong_side (flip horizontally across nearest anchor or room center)
  if (shouldWrongSide) {
    const sideCandidates = keptFloor.filter(
      (item) =>
        !targetBuild.some((child) => child.onTopOf === item.id) &&
        ["lamp", "chair", "plant", "suitcase", "iv_stand", "bin", "armchair"].includes(item.kind),
    );
    for (const item of sideCandidates.slice(0, dayBucket <= 2 ? 2 : 1)) {
      const mirroredX = scene.grid.cols - footprintOf(item).w - item.x;
      const candidate: Placement = { ...item, x: mirroredX };
      if (mirroredX !== item.x && spotIsClear(scene, candidate, keptFloor, item.id)) {
        item.x = mirroredX;
        mutatedNotes.set(item.id, "wrong_side");
      } else {
        // Fallback: shift 2-3 squares horizontally if exact mirror is blocked
        for (const dx of [3, -3, 2, -2]) {
          const alt: Placement = { ...item, x: item.x + dx };
          if (spotIsClear(scene, alt, keptFloor, item.id)) {
            item.x = alt.x;
            mutatedNotes.set(item.id, "wrong_side");
            break;
          }
        }
      }
    }
  }

  // 2. Apply wrong_color (pick a distractor color available in tray/catalog)
  if (shouldWrongColor) {
    const colored = [...keptFloor, ...stackedOnly].filter(
      (p) => p.id !== missingId && Boolean(p.color),
    );
    const maxSwaps = dayBucket <= 2 ? 2 : 1;
    let swapped = 0;
    for (const item of colored) {
      if (swapped >= maxSwaps) break;
      const altColor = findAlternateColor(item.kind, item.color, scene);
      if (!altColor) continue;
      item.color = altColor;
      mutatedNotes.set(item.id, "wrong_color");
      swapped += 1;
    }
  }

  // 3. Apply slight shift (1 cell off) for realism
  if (shouldShift) {
    const shiftable = keptFloor.filter(
      (p) => !mutatedNotes.has(p.id) && !targetBuild.some((child) => child.onTopOf === p.id),
    );
    const targetItem = shiftable[Math.floor(rng() * shiftable.length)];
    if (targetItem) {
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [-1, 0],
        [0, -1],
      ] as const) {
        const alt: Placement = { ...targetItem, x: targetItem.x + dx, y: targetItem.y + dy };
        if (spotIsClear(scene, alt, keptFloor, targetItem.id)) {
          targetItem.x = alt.x;
          targetItem.y = alt.y;
          mutatedNotes.set(targetItem.id, "shift");
          break;
        }
      }
    }
  }

  // 4. Apply wrong_rotation on an orientable item
  if (shouldRotate) {
    const orientable = keptFloor.filter(
      (p) => !mutatedNotes.has(p.id) && Boolean(CATALOG[p.kind]?.orientable),
    );
    const targetItem = orientable[0];
    if (targetItem) {
      const nextRot = ((targetItem.rotation + 180) % 360) as Rotation;
      const def = CATALOG[targetItem.kind];
      // Keep symmetric footprints (180° flip keeps same w/h)
      if (def) {
        targetItem.rotation = nextRot;
        mutatedNotes.set(targetItem.id, "wrong_rotation");
      }
    }
  }

  const keptStacked = stackedOnly.filter((p) => p.id !== missingId);
  const finalBuild: Placement[] = [...keptFloor, ...keptStacked];

  // 5. Optional distractor extra item
  if (shouldAddExtra) {
    const extraKind = scene.tray.some((t) => t.kind === "bin") ? "bin" : "chair";
    const extraColor = scene.tray.find((t) => t.kind === extraKind)?.color;
    const spots = [
      { x: 0, y: scene.grid.rows - 2 },
      { x: scene.grid.cols - 1, y: scene.grid.rows - 2 },
      { x: 0, y: 5 },
      { x: scene.grid.cols - 1, y: 4 },
    ];
    for (const spot of spots) {
      const candidate: Placement = {
        id: `${extraKind}_extra_${roundIndex}`,
        kind: extraKind,
        x: spot.x,
        y: spot.y,
        rotation: 0,
        ...(extraColor ? { color: extraColor } : {}),
      };
      if (spotIsClear(scene, candidate, finalBuild)) {
        finalBuild.push(candidate);
        break;
      }
    }
  }

  // Synthesize chronological MoveEvents and Utterances for replay scrubbing
  const moves: MoveEvent[] = [];
  const utterances: Utterance[] = [];
  let cursorT = 2200;

  utterances.push({
    id: `demo-r${roundIndex}-u-open`,
    role: "describer",
    playerId: describerId,
    text: `Okay, we are looking at ${scene.title}. The back wall is at the top of the screen.`,
    final: true,
    source: "speech",
    t: cursorT,
    confidence: 0.96,
  });

  finalBuild.forEach((item, idx) => {
    cursorT += 4200 + Math.floor(rng() * 3500);
    const note = mutatedNotes.get(item.id);
    const anchor = findAnchorLabel(scene, item);
    const rawName = CATALOG[item.kind]?.label ?? item.kind.replaceAll("_", " ");

    let descText: string;
    if (note === "wrong_side") {
      descText = `Put the ${rawName} beside ${anchor}.`;
    } else if (note === "wrong_color") {
      descText = `There is a ${rawName} near ${anchor}.`;
    } else if (note === "wrong_rotation") {
      descText = `Put the ${labelFor(item)} in front of ${anchor}.`;
    } else if (note === "shift") {
      descText = `Place the ${labelFor(item)} near ${anchor}.`;
    } else if (item.onTopOf) {
      descText = `Put the ${labelFor(item)} on top of ${anchor}.`;
    } else {
      const targetRef = scene.target.find((p) => p.id === item.id);
      const side = targetRef && targetRef.x < scene.grid.cols / 2 ? "left" : "right";
      descText = `Put the ${labelFor(item)} on the ${side} side, next to ${anchor}.`;
    }

    utterances.push({
      id: `demo-r${roundIndex}-u-${idx}`,
      role: "describer",
      playerId: describerId,
      text: descText,
      final: true,
      source: dayBucket <= 1 && idx % 2 === 0 ? "typed" : "speech",
      t: cursorT,
      confidence: 0.91,
    });

    if (note === "wrong_side" || note === "wrong_color") {
      cursorT += 1700;
      utterances.push({
        id: `demo-r${roundIndex}-q-${idx}`,
        role: "builder",
        playerId: builderId,
        text:
          note === "wrong_side"
            ? `Wait, which side of ${anchor} for the ${rawName}?`
            : `Which color ${rawName} should I use?`,
        final: true,
        source: "speech",
        t: cursorT,
        confidence: 0.89,
      });
    }

    // Builder initially drops it 1 cell off then corrects on a couple items for nice replay motion
    const moveT = cursorT + 2600;
    if (idx === 1 && !item.onTopOf && item.x > 0) {
      moves.push({
        id: `demo-r${roundIndex}-m-${idx}-a`,
        playerId: builderId,
        action: "place",
        instanceId: item.id,
        placement: { ...item, x: item.x - 1 },
        t: moveT,
      });
      moves.push({
        id: `demo-r${roundIndex}-m-${idx}-b`,
        playerId: builderId,
        action: "move",
        instanceId: item.id,
        placement: { ...item },
        t: moveT + 2100,
      });
      cursorT = moveT + 2400;
    } else {
      moves.push({
        id: `demo-r${roundIndex}-m-${idx}`,
        playerId: builderId,
        action: "place",
        instanceId: item.id,
        placement: { ...item },
        t: moveT,
      });
      cursorT = moveT;
    }
  });

  if (missingId) {
    utterances.push({
      id: `demo-r${roundIndex}-u-end`,
      role: "builder",
      playerId: builderId,
      text: "Okay, I think I placed everything — clicking Done!",
      final: true,
      source: "speech",
      t: cursorT + 3000,
      confidence: 0.94,
    });
  }

  return {
    finalBuild,
    moves,
    utterances,
    durationMs: Math.min(scene.timeLimitSec * 1000, cursorT + 6000),
  };
}

export interface SeedDemoResult {
  classId: string;
  classCode: string;
  className: string;
  teacherKey: string;
  teacherUrl: string;
  studentCount: number;
  roundCount: number;
  sampleReplayUrl: string;
  avgScoreEarly: number;
  avgScoreLate: number;
}

export function seedDemoDatabase(
  target: Repository | string,
  options: { nowMs?: number } = {},
): SeedDemoResult {
  const ownsRepo = typeof target === "string";
  const repo = ownsRepo ? createRepository(openDatabase(target)) : target;
  const nowMs = options.nowMs ?? Date.now();
  const rng = createRng(20261224);

  const sceneIds = [
    "bedroom_a2",
    "classroom_a2",
    "kitchen_b1",
    "living_b1",
    "hotel_lobby_b1",
    "tutorial",
  ];
  const scenes = sceneIds.map((id) => getSceneById(id)).filter((s): s is Scene => Boolean(s));

  const earlyScores: number[] = [];
  const lateScores: number[] = [];
  let latestRoundId = "demo-round-30";

  try {
    ensureTeacherTables(repo.db);

    const runSeed = repo.db.transaction(() => {
      // Remove any prior demo data for idempotency
      repo.db.prepare(`DELETE FROM rounds WHERE class_id = ?`).run(DEMO_CLASS_ID);
      repo.db.prepare(`DELETE FROM class_packs WHERE class_id = ?`).run(DEMO_CLASS_ID);

      // Ensure class record exists with deterministic ID, code, and key hash
      const existingByCode = repo.db
        .prepare(`SELECT id FROM classes WHERE UPPER(code) = UPPER(?) AND id != ?`)
        .get(DEMO_CLASS_CODE, DEMO_CLASS_ID) as { id: string } | undefined;
      if (existingByCode) {
        repo.db.prepare(`DELETE FROM classes WHERE id = ?`).run(existingByCode.id);
      }

      const keyHash = hashTeacherKey(DEMO_TEACHER_KEY);
      const createdAt = nowMs - 8 * DAY_MS;

      repo.db
        .prepare(
          `INSERT INTO classes (id, code, name, teacher_name, teacher_key_hash, created_at)
           VALUES (@id, @code, @name, @teacher_name, @teacher_key_hash, @created_at)
           ON CONFLICT(id) DO UPDATE SET
             code = excluded.code,
             name = excluded.name,
             teacher_name = excluded.teacher_name,
             teacher_key_hash = excluded.teacher_key_hash`,
        )
        .run({
          id: DEMO_CLASS_ID,
          code: DEMO_CLASS_CODE,
          name: DEMO_CLASS_NAME,
          teacher_name: DEMO_TEACHER_NAME,
          teacher_key_hash: keyHash,
          created_at: createdAt,
        });

      setClassDemoFlag(repo.db, DEMO_CLASS_ID, true);

      for (const stu of DEMO_STUDENTS) {
        repo.upsertPlayer({
          id: stu.id,
          classId: DEMO_CLASS_ID,
          name: stu.name,
          createdAt: createdAt + 1000,
        });
      }

      // Assign Starter Rooms pack by default so dashboard shows both assigned & available packs
      assignPackToClass(repo.db, DEMO_CLASS_ID, "starter_free", nowMs - 6 * DAY_MS);

      const totalRounds = 30;
      for (let i = 0; i < totalRounds; i++) {
        // Spread across days 0..6 (0 = 6 days ago, 6 = today)
        const dayBucket = Math.min(6, Math.floor((i / totalRounds) * 7));
        const daysAgo = 6 - dayBucket;
        const intradayOffsetMs = ((i * 37) % 10) * 3_600_000 + 2 * 3_600_000;
        const startedAt =
          nowMs - daysAgo * DAY_MS - Math.max(300_000, 12 * 3_600_000 - intradayOffsetMs);

        const scene =
          i === 28
            ? (getSceneById("bedroom_a2") ?? scenes[0]!)
            : (scenes[(i + dayBucket) % scenes.length] ?? scenes[0]!);

        const descIdx = (i * 5) % DEMO_STUDENTS.length;
        const buildIdx = (descIdx + 1 + (i % 4)) % DEMO_STUDENTS.length;
        const describer = DEMO_STUDENTS[descIdx]!;
        const builder =
          DEMO_STUDENTS[buildIdx === descIdx ? (buildIdx + 1) % DEMO_STUDENTS.length : buildIdx]!;

        const activity = generateRoundActivity(
          scene,
          i + 1,
          dayBucket,
          describer.id,
          builder.id,
          rng,
        );

        const score = scoreBuild(scene, activity.finalBuild);
        const evidence = attribute(scene, score, activity.utterances, activity.moves);
        const debrief = buildTemplateDebrief({
          score,
          evidence,
          vocabFocus: scene.vocabFocus,
          level: scene.level,
          describerName: describer.name,
          builderName: builder.name,
          viHints: true,
        });

        const record: RoundRecord = {
          roundNo: (i % 2) + 1,
          sceneId: scene.id,
          describerId: describer.id,
          builderId: builder.id,
          startedAt,
          endedAt: startedAt + activity.durationMs,
          utterances: activity.utterances,
          moves: activity.moves,
          finalBuild: activity.finalBuild,
          score,
          evidence,
          debrief,
        };

        const roundId = `demo-round-${String(i + 1).padStart(2, "0")}`;
        repo.insertRound({
          id: roundId,
          classId: DEMO_CLASS_ID,
          roomCode: makeRoomCode(i),
          record,
        });

        latestRoundId = roundId;
        if (dayBucket <= 2) earlyScores.push(score.total);
        if (dayBucket >= 5) lateScores.push(score.total);
      }
    });

    runSeed();

    const avg = (nums: number[]): number =>
      nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;

    return {
      classId: DEMO_CLASS_ID,
      classCode: DEMO_CLASS_CODE,
      className: DEMO_CLASS_NAME,
      teacherKey: DEMO_TEACHER_KEY,
      teacherUrl: `/teacher/${DEMO_CLASS_ID}?key=${DEMO_TEACHER_KEY}`,
      studentCount: DEMO_STUDENTS.length,
      roundCount: 30,
      sampleReplayUrl: `/replay/${latestRoundId}?key=${DEMO_TEACHER_KEY}`,
      avgScoreEarly: avg(earlyScores),
      avgScoreLate: avg(lateScores),
    };
  } finally {
    if (ownsRepo) {
      repo.close();
    }
  }
}

const isMain =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
  const result = seedDemoDatabase(dbPath);
  console.info(`Seeded Blind Build demo database at: ${dbPath}`);
  console.info(`Class:        ${result.className}`);
  console.info(`Class code:   ${result.classCode}`);
  console.info(`Students:     ${result.studentCount}`);
  console.info(`Rounds:       ${result.roundCount}`);
  console.info(
    `Score trend:  ${result.avgScoreEarly} (early week) -> ${result.avgScoreLate} (recent)`,
  );
  console.info(`Teacher URL:  ${result.teacherUrl}`);
  console.info(`Sample replay: ${result.sampleReplayUrl}`);
}
