import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { GameHeader } from "../game/GameHeader.js";
import { CheckIcon, CopyIcon, SparkleIcon, StarIcon } from "../game/Icons.js";
import { loadViHintsPref, saveViHintsPref } from "../i18n.js";
import {
  TeacherApiError,
  assignClassPack,
  fetchDashboardBundle,
  downloadExportCsv,
  type DashboardBundle,
} from "../teacher/api.js";
import { ErrorBarChart } from "../teacher/ErrorBarChart.js";
import { LessonPacksGrid } from "../teacher/LessonPacksGrid.js";
import { useTeacherKey } from "../teacher/key.js";
import { RoundsList } from "../teacher/RoundsList.js";
import { ScoreTrendChart } from "../teacher/ScoreTrendChart.js";
import { StudentsTable } from "../teacher/StudentsTable.js";
import { CrownIcon, DownloadIcon, LockIcon, RefreshIcon } from "../teacher/TeacherIcons.js";

const POLL_INTERVAL_MS = 5000;

export function TeacherClass() {
  const { classId } = useParams();
  const teacherKey = useTeacherKey() ?? "";

  const [viHints, setViHints] = useState(() => loadViHintsPref());
  const [data, setData] = useState<DashboardBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [assigningPackId, setAssigningPackId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [csvError, setCsvError] = useState<string | null>(null);

  const toggleVi = () => {
    setViHints((prev) => {
      const next = !prev;
      saveViHintsPref(next);
      return next;
    });
  };

  const loadDashboard = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (!classId || !teacherKey) {
        setAuthError("This dashboard link is missing its secret teacher key (#key=...).");
        setLoading(false);
        return;
      }

      if (!silent) {
        setLoading(true);
      }

      try {
        const bundle = await fetchDashboardBundle(classId, teacherKey, signal);
        if (signal?.aborted) return;
        setData(bundle);
        setAuthError(null);
        setFetchError(null);
        setLastUpdated(Date.now());
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof TeacherApiError && err.status === 401) {
          setAuthError(
            "Invalid or expired teacher key. Open the exact bookmarked link you received when creating this class.",
          );
          setData(null);
        } else {
          setFetchError(err instanceof Error ? err.message : "Could not load dashboard data.");
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [classId, teacherKey],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadDashboard(controller.signal, false);

    if (!classId || !teacherKey) {
      return () => controller.abort();
    }

    const timer = window.setInterval(() => {
      if (!authError) {
        void loadDashboard(controller.signal, true);
      }
    }, POLL_INTERVAL_MS);

    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [loadDashboard, classId, teacherKey, authError]);

  const handleAssignPack = async (packId: string) => {
    if (!classId || !teacherKey) return;
    setAssigningPackId(packId);
    setFetchError(null);
    try {
      const updatedPacks = await assignClassPack(classId, teacherKey, packId);
      setData((prev) => (prev ? { ...prev, packs: updatedPacks } : prev));
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to assign lesson pack.");
    } finally {
      setAssigningPackId(null);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // clipboard blocked
    }
  };

  if (authError) {
    return (
      <div className="min-h-screen flex flex-col">
        <GameHeader viHints={viHints} onToggleViHints={toggleVi} />
        <main className="flex-1 max-w-xl w-full mx-auto px-4 py-12">
          <div className="card-chunky p-7 bg-surface text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-error-soft border-[2.5px] border-line flex items-center justify-center text-error">
              <LockIcon className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-display font-bold text-ink">Teacher key required</h1>
            <p className="text-sm text-ink-muted leading-relaxed">{authError}</p>
            <div className="pt-2 flex justify-center gap-3">
              <Link to="/teacher" className="btn-describer">
                Create a new class
              </Link>
              <Link to="/" className="btn-neutral">
                Back home
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const info = data?.summary.classInfo;
  const kpis = data?.summary.kpis;
  const suggested = data?.summary.suggestedLesson;
  const suggestedPack = data?.packs.find((p) => p.id === suggested?.packId);
  const handleExportCsv = async () => {
    if (!classId || !teacherKey) return;
    setCsvError(null);
    try {
      await downloadExportCsv(classId, teacherKey);
    } catch {
      setCsvError("The CSV download failed. Try again.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <GameHeader
        viHints={viHints}
        onToggleViHints={toggleVi}
        isDemo={Boolean(info?.isDemo)}
        rightSlot={
          <Link to="/teacher" className="btn-neutral min-h-[40px] px-3 py-1.5 text-xs">
            + New class
          </Link>
        }
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {loading && !data ? (
          <div className="card-chunky p-10 text-center space-y-2">
            <p className="font-display font-bold text-2xl text-ink">Loading class dashboard...</p>
            <p className="text-sm text-ink-muted">
              Fetching rounds, error stats, and lesson packs.
            </p>
          </div>
        ) : data && info && kpis && suggested ? (
          <>
            {/* Header & actions */}
            <section className="card-chunky p-5 bg-surface flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-display font-bold text-ink truncate">
                    {info.name}
                  </h1>
                  {info.isDemo ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-grape text-white border-2 border-line text-xs font-bold">
                      Demo class
                    </span>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium text-ink-muted">
                  <span>Teacher: {info.teacherName}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                    Auto-refresh 5s
                    {lastUpdated ? (
                      <span className="text-xs opacity-80">
                        (
                        {new Date(lastUpdated).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                        )
                      </span>
                    ) : null}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopyCode(info.code)}
                  className="btn-builder min-h-[44px] px-4 text-sm"
                  title="Copy student class code"
                >
                  {copiedCode ? (
                    <>
                      <CheckIcon className="w-4 h-4" />
                      Copied {info.code}
                    </>
                  ) : (
                    <>
                      <CopyIcon className="w-4 h-4" />
                      Code: <span className="tracking-widest font-bold">{info.code}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void loadDashboard(undefined, true)}
                  className="btn-neutral min-h-[44px] px-3.5 text-sm"
                  aria-label="Refresh dashboard"
                >
                  <RefreshIcon className="w-4 h-4" />
                  Refresh
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportCsv()}
                  className="btn-sunny min-h-[44px] px-4 text-sm"
                >
                  <DownloadIcon className="w-4 h-4" />
                  Export CSV
                </button>
                {csvError ? (
                  <span role="alert" className="text-sm text-error-dark">
                    {csvError}
                  </span>
                ) : null}
              </div>
            </section>

            {fetchError ? (
              <div
                role="alert"
                className="rounded-2xl bg-error-soft border-2 border-error px-4 py-2.5 text-sm font-bold text-error-dark"
              >
                {fetchError}
              </div>
            ) : null}

            {/* KPI row */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Class KPIs">
              <div className="card-chunky-sm p-4 bg-surface space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Rounds played
                </p>
                <p className="text-3xl sm:text-4xl font-display font-bold text-ink">
                  {kpis.roundsPlayed}
                </p>
              </div>

              <div className="card-chunky-sm p-4 bg-builder-soft space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-builder-dark">
                  Active students
                </p>
                <p className="text-3xl sm:text-4xl font-display font-bold text-ink">
                  {kpis.activeStudents}
                </p>
                {kpis.enrolledStudents > kpis.activeStudents ? (
                  <p className="text-[11px] font-semibold text-ink-muted">
                    of {kpis.enrolledStudents} enrolled
                  </p>
                ) : null}
              </div>

              <div className="card-chunky-sm p-4 bg-sunny-soft space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-sunny-dark">
                  Average score
                </p>
                <div className="flex items-center gap-2">
                  <p className="text-3xl sm:text-4xl font-display font-bold text-ink">
                    {kpis.avgScore === null ? "—" : kpis.avgScore}
                  </p>
                  {kpis.avgScore !== null ? (
                    <StarIcon filled={kpis.avgScore >= 65} className="w-6 h-6" />
                  ) : null}
                </div>
              </div>

              <div className="card-chunky-sm p-4 bg-describer-soft space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-describer-dark">
                  Top error this week
                </p>
                {kpis.topErrorThisWeek ? (
                  <>
                    <p className="font-display font-bold text-base sm:text-lg text-ink leading-tight">
                      {kpis.topErrorThisWeek.label}
                    </p>
                    <p className="text-xs font-bold text-describer-dark">
                      {kpis.topErrorThisWeek.percentage}% ({kpis.topErrorThisWeek.count} errors)
                    </p>
                  </>
                ) : (
                  <p className="font-display font-bold text-base text-ink-muted">
                    No errors this week
                  </p>
                )}
              </div>
            </section>

            {/* Suggested next lesson */}
            <section className="card-chunky p-5 bg-grape-soft flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-grape text-white border-2 border-line text-xs font-bold">
                    <SparkleIcon className="w-3.5 h-3.5 text-sunny" />
                    Suggested next lesson
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-surface border border-line/30 text-xs font-bold text-ink">
                    {suggested.level}
                  </span>
                  {suggested.packTier === "pro" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sunny border border-line text-[11px] font-bold text-ink">
                      <CrownIcon className="w-3 h-3" />
                      Pro teaser
                    </span>
                  ) : null}
                </div>

                <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">
                  {suggested.title}
                </h2>
                <p className="text-sm font-medium text-ink leading-relaxed">{suggested.reason}</p>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-xs font-bold text-grape mr-1">Vocab focus:</span>
                  {suggested.vocabFocus.map((phrase) => (
                    <span
                      key={phrase}
                      className="px-2.5 py-0.5 rounded-lg bg-surface border-[1.5px] border-line/30 text-xs font-bold text-ink"
                    >
                      “{phrase}”
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                <button
                  type="button"
                  disabled={
                    assigningPackId === suggested.packId || Boolean(suggestedPack?.assigned)
                  }
                  onClick={() => void handleAssignPack(suggested.packId)}
                  className={
                    suggestedPack?.assigned
                      ? "btn-chunky bg-success-soft text-success-dark border-success shadow-none disabled:opacity-100"
                      : "btn-describer px-6"
                  }
                >
                  {suggestedPack?.assigned ? (
                    <>
                      <CheckIcon className="w-5 h-5" />
                      Assigned ({suggested.packTitle})
                    </>
                  ) : assigningPackId === suggested.packId ? (
                    "Assigning..."
                  ) : (
                    `Assign ${suggested.packTitle}`
                  )}
                </button>
                <span className="text-[11px] font-medium text-ink-muted">
                  Rule-based from your class’s top speaking gap
                </span>
              </div>
            </section>

            {/* Charts row */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 card-chunky p-5 bg-surface space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">
                      What your class struggles with
                    </h2>
                    <p className="text-xs font-medium text-ink-muted">
                      Mapped to plain classroom teaching goals ({data.errors.totalErrors} total
                      errors)
                    </p>
                  </div>
                </div>
                <ErrorBarChart items={data.errors.items} totalErrors={data.errors.totalErrors} />
              </div>

              <div className="lg:col-span-5 card-chunky p-5 bg-surface space-y-3 flex flex-col">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">
                    Score trend (last 7 days)
                  </h2>
                  <p className="text-xs font-medium text-ink-muted">
                    Watch scores climb as pairs learn to name anchors and colors.
                  </p>
                </div>
                <div className="flex-1 flex items-center">
                  <ScoreTrendChart points={data.summary.scoreTrend} />
                </div>
              </div>
            </section>

            {/* Students & Rounds */}
            <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-7 card-chunky p-5 bg-surface space-y-3">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">Students</h2>
                  <p className="text-xs font-medium text-ink-muted">
                    Scores split by role so you know who needs describing vs listening practice.
                  </p>
                </div>
                <StudentsTable students={data.students} />
              </div>

              <div className="xl:col-span-5 card-chunky p-5 bg-surface space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">
                      Recent rounds
                    </h2>
                    <p className="text-xs font-medium text-ink-muted">
                      Click any round to scrub through moves and inspect the debrief.
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-canvas border border-line/25 text-xs font-bold text-ink">
                    {data.rounds.length}
                  </span>
                </div>
                <div className="max-h-[560px] overflow-y-auto pr-1">
                  <RoundsList rounds={data.rounds} teacherKey={teacherKey} />
                </div>
              </div>
            </section>

            {/* Lesson packs */}
            <section className="card-chunky p-5 bg-surface space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-ink">
                    Lesson packs
                  </h2>
                  <p className="text-xs font-medium text-ink-muted">
                    Free packs cover everyday rooms. Pro packs target hospitality & nursing handover
                    speaking.
                  </p>
                </div>
                <span className="text-xs font-bold text-grape">
                  {data.packs.filter((p) => p.assigned).length} of {data.packs.length} assigned
                </span>
              </div>
              <LessonPacksGrid
                packs={data.packs}
                assigningPackId={assigningPackId}
                onAssign={(packId) => void handleAssignPack(packId)}
              />
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
