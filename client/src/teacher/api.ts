import type {
  ClassErrorsResponse,
  ClassPackView,
  ClassRoundRow,
  ClassSummaryResponse,
  CreateClassResponse,
  ReplayRoundResponse,
  StudentStatRow,
} from "./types.js";

export class TeacherApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "TeacherApiError";
    this.status = status;
  }
}

async function readJsonOrThrow<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // keep default error message
    }
    throw new TeacherApiError(message, res.status);
  }
  return (await res.json()) as T;
}

function getStoredPlayerId(): string | null {
  try {
    const val = window.localStorage.getItem("bb_player_id");
    return val && val.trim().length > 0 ? val.trim() : null;
  } catch {
    return null;
  }
}

export async function createTeacherClass(
  name: string,
  teacherName: string,
): Promise<CreateClassResponse> {
  const res = await fetch("/api/teacher/classes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, teacherName }),
  });
  return readJsonOrThrow<CreateClassResponse>(res);
}

export interface DashboardBundle {
  summary: ClassSummaryResponse;
  errors: ClassErrorsResponse;
  students: StudentStatRow[];
  rounds: ClassRoundRow[];
  packs: ClassPackView[];
}

export async function fetchDashboardBundle(
  classId: string,
  teacherKey: string,
  signal?: AbortSignal,
): Promise<DashboardBundle> {
  const headers = { "x-teacher-key": teacherKey };
  const base = `/api/teacher/classes/${encodeURIComponent(classId)}`;

  const [summaryRes, errorsRes, studentsRes, roundsRes, packsRes] = await Promise.all([
    fetch(`${base}/summary`, { headers, signal }),
    fetch(`${base}/errors`, { headers, signal }),
    fetch(`${base}/students`, { headers, signal }),
    fetch(`${base}/rounds`, { headers, signal }),
    fetch(`${base}/packs`, { headers, signal }),
  ]);

  const [summary, errors, studentsBody, roundsBody, packsBody] = await Promise.all([
    readJsonOrThrow<ClassSummaryResponse>(summaryRes),
    readJsonOrThrow<ClassErrorsResponse>(errorsRes),
    readJsonOrThrow<{ students: StudentStatRow[] }>(studentsRes),
    readJsonOrThrow<{ rounds: ClassRoundRow[] }>(roundsRes),
    readJsonOrThrow<{ packs: ClassPackView[] }>(packsRes),
  ]);

  return {
    summary,
    errors,
    students: studentsBody.students,
    rounds: roundsBody.rounds,
    packs: packsBody.packs,
  };
}

export async function assignClassPack(
  classId: string,
  teacherKey: string,
  packId: string,
): Promise<ClassPackView[]> {
  const res = await fetch(`/api/teacher/classes/${encodeURIComponent(classId)}/assign-pack`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-teacher-key": teacherKey,
    },
    body: JSON.stringify({ packId }),
  });
  const data = await readJsonOrThrow<{ ok: boolean; packs: ClassPackView[] }>(res);
  return data.packs;
}

/** Downloads the class CSV, sending the key as a header so it never appears in a URL. */
export async function downloadExportCsv(classId: string, teacherKey: string): Promise<void> {
  const res = await fetch(`/api/teacher/classes/${encodeURIComponent(classId)}/export.csv`, {
    headers: { "x-teacher-key": teacherKey },
  });
  if (!res.ok) throw new TeacherApiError(`Download failed (${res.status})`, res.status);
  const disposition = res.headers.get("content-disposition") ?? "";
  const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1] ?? "blind-build-class.csv";
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function fetchReplayRound(
  roundId: string,
  teacherKey?: string | null,
  signal?: AbortSignal,
): Promise<ReplayRoundResponse> {
  const headers: Record<string, string> = {};
  if (teacherKey) {
    headers["x-teacher-key"] = teacherKey;
  }
  const playerId = getStoredPlayerId();
  if (playerId) {
    headers["x-player-id"] = playerId;
  }

  const res = await fetch(`/api/rounds/${encodeURIComponent(roundId)}`, { headers, signal });
  return readJsonOrThrow<ReplayRoundResponse>(res);
}
