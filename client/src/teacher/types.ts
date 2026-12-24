import type { ErrorType, Level, RoundRecord, Scene } from "@bb/shared";

export type PackTier = "free" | "pro";

export interface CreateClassResponse {
  classId: string;
  classCode: string;
  name: string;
  teacherName: string;
  teacherKey: string;
  teacherUrl: string;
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

export interface ReplayRoundResponse {
  id: string;
  classId: string | null;
  roomCode: string;
  transcriptIncluded: boolean;
  record: RoundRecord;
}
