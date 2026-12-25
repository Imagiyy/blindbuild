import {
  COLOR_WORDS,
  getSceneById,
  type BuildError,
  type Placement,
  type Utterance,
} from "@bb/shared";
import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { GameHeader } from "../game/GameHeader.js";
import { ChatIcon, SparkleIcon, StarIcon } from "../game/Icons.js";
import { RoomCanvas } from "../game/RoomCanvas.js";
import { ERROR_LABELS, loadViHintsPref, saveViHintsPref } from "../i18n.js";
import { fetchReplayRound, TeacherApiError } from "../teacher/api.js";
import { formatClockMs, formatShortTimestamp, scoreToneClass } from "../teacher/format.js";
import {
  ArrowLeftIcon,
  LockIcon,
  PauseIcon,
  PlayIcon,
  StepBackIcon,
  StepForwardIcon,
} from "../teacher/TeacherIcons.js";
import type { ReplayRoundResponse } from "../teacher/types.js";

/** "lamp_blue_1" -> "blue lamp": readable captions without exposing raw ids. */
function humanizeInstanceId(id: string): string {
  const parts = id.split("_").filter((p) => !/^\d+$/.test(p));
  const colors = parts.filter((p) => (COLOR_WORDS as readonly string[]).includes(p));
  const rest = parts.filter((p) => !colors.includes(p));
  return [...colors, ...rest].join(" ");
}

type ViewMode = "build" | "overlay" | "target";

function reconstructBuildAtTime(
  moves: ReplayRoundResponse["record"]["moves"],
  currentT: number,
): Placement[] {
  const map = new Map<string, Placement>();
  for (const move of moves) {
    if (move.t > currentT) break;
    if (move.action === "remove" || !move.placement) {
      map.delete(move.instanceId);
    } else {
      map.set(move.instanceId, move.placement);
    }
  }
  return [...map.values()];
}

export function Replay() {
  const { roundId } = useParams();
  const [searchParams] = useSearchParams();
  const teacherKey = searchParams.get("key") ?? searchParams.get("teacherKey") ?? null;

  const [viHints, setViHints] = useState(() => loadViHintsPref());
  const [data, setData] = useState<ReplayRoundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [currentT, setCurrentT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [viewMode, setViewMode] = useState<ViewMode>("build");
  const [selectedErrorId, setSelectedErrorId] = useState<string | null>(null);

  const toggleVi = () => {
    setViHints((prev) => {
      const next = !prev;
      saveViHintsPref(next);
      return next;
    });
  };

  useEffect(() => {
    if (!roundId) {
      setError("Round ID is missing.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchReplayRound(roundId, teacherKey, controller.signal)
      .then((res) => {
        const moves = [...res.record.moves].sort((a, b) => a.t - b.t);
        const finals = [...res.record.utterances].filter((u) => u.final).sort((a, b) => a.t - b.t);
        const rawDur = res.record.endedAt - res.record.startedAt;
        const maxMoveT = moves[moves.length - 1]?.t ?? 0;
        const maxUttT = finals[finals.length - 1]?.t ?? 0;
        const endMs = Math.max(1000, rawDur, maxMoveT + 1500, maxUttT + 1500);
        setData(res);
        // Open at the completed round so the board, overlay, and error markers are immediately clear;
        // pressing Play restarts from 0:00.
        setCurrentT(endMs);
        setPlaying(false);
        setSelectedErrorId(null);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof TeacherApiError && err.status === 404) {
          setError("Replay not found. It may have been removed or never finished.");
        } else {
          setError(err instanceof Error ? err.message : "Could not load replay.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [roundId, teacherKey]);

  const sortedMoves = useMemo(() => {
    if (!data) return [];
    return [...data.record.moves].sort((a, b) => a.t - b.t);
  }, [data]);

  const sortedUtterances = useMemo(() => {
    if (!data) return [];
    return [...data.record.utterances].filter((u) => u.final).sort((a, b) => a.t - b.t);
  }, [data]);

  const durationMs = useMemo(() => {
    if (!data) return 1;
    const rawDuration = data.record.endedAt - data.record.startedAt;
    const maxMoveT = sortedMoves[sortedMoves.length - 1]?.t ?? 0;
    const maxUttT = sortedUtterances[sortedUtterances.length - 1]?.t ?? 0;
    return Math.max(1000, rawDuration, maxMoveT + 1500, maxUttT + 1500);
  }, [data, sortedMoves, sortedUtterances]);

  useEffect(() => {
    if (!playing) return;
    const tickMs = 100;
    const timer = window.setInterval(() => {
      setCurrentT((prev) => {
        const next = prev + tickMs * speed;
        if (next >= durationMs) {
          setPlaying(false);
          return durationMs;
        }
        return next;
      });
    }, tickMs);
    return () => window.clearInterval(timer);
  }, [playing, speed, durationMs]);

  const scene = useMemo(() => {
    if (!data) return undefined;
    return getSceneById(data.record.sceneId);
  }, [data]);

  const currentPlacements = useMemo(() => {
    return reconstructBuildAtTime(sortedMoves, currentT);
  }, [sortedMoves, currentT]);

  const activeUtteranceId = useMemo(() => {
    let active: Utterance | undefined;
    for (const u of sortedUtterances) {
      if (u.t <= currentT) {
        active = u;
      } else {
        break;
      }
    }
    return active?.id ?? null;
  }, [sortedUtterances, currentT]);

  const errorTimeById = useMemo(() => {
    const map = new Map<string, number>();
    if (!data) return map;
    for (const err of data.record.score.errors) {
      if (typeof err.lastMoveT === "number") {
        map.set(err.id, err.lastMoveT);
        continue;
      }
      if (err.type === "missing") continue;
      const perObj = data.record.score.perObject.find((p) => p.instanceId === err.instanceId);
      const targetMoveId = perObj?.matchedTo ?? err.instanceId;
      let latest: number | undefined;
      for (const move of sortedMoves) {
        if (move.instanceId !== targetMoveId) continue;
        if (latest === undefined || move.t > latest) {
          latest = move.t;
        }
      }
      if (latest !== undefined) {
        map.set(err.id, latest);
      }
    }
    return map;
  }, [data, sortedMoves]);

  const errorMarkers = useMemo(() => {
    if (!data) return [];
    const list: (BuildError & { markerT: number })[] = [];
    for (const err of data.record.score.errors) {
      const markerT = errorTimeById.get(err.id);
      if (markerT !== undefined) {
        list.push({ ...err, markerT });
      }
    }
    return list;
  }, [data, errorTimeById]);

  const jumpToTime = (t: number, errId?: string) => {
    setPlaying(false);
    setCurrentT(Math.max(0, Math.min(durationMs, t)));
    if (errId) setSelectedErrorId(errId);
  };

  const stepMove = (dir: -1 | 1) => {
    setPlaying(false);
    if (dir === -1) {
      const prevMoves = sortedMoves.filter((m) => m.t < currentT - 50);
      const target = prevMoves[prevMoves.length - 1];
      setCurrentT(target ? target.t : 0);
    } else {
      const next = sortedMoves.find((m) => m.t > currentT + 50);
      setCurrentT(next ? next.t : durationMs);
    }
  };

  const backHref =
    data?.classId && teacherKey
      ? `/teacher/${encodeURIComponent(data.classId)}?key=${encodeURIComponent(teacherKey)}`
      : "/";
  const backLabel = data?.classId && teacherKey ? "Back to class dashboard" : "Back home";

  const latestMove = useMemo(() => {
    let last: ReplayRoundResponse["record"]["moves"][number] | null = null;
    for (const move of sortedMoves) {
      if (move.t <= currentT) last = move;
      else break;
    }
    return last;
  }, [sortedMoves, currentT]);

  return (
    <div className="min-h-screen flex flex-col">
      <GameHeader roomCode={data?.roomCode} viHints={viHints} onToggleViHints={toggleVi} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to={backHref} className="btn-neutral min-h-[42px] px-4 py-1.5 text-sm">
            <ArrowLeftIcon className="w-4 h-4" />
            {backLabel}
          </Link>

          {data ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-semibold text-ink-muted">
                {formatShortTimestamp(data.record.startedAt)}
              </span>
              <div className="flex items-center gap-0.5">
                {[1, 2, 3].map((n) => (
                  <StarIcon key={n} filled={n <= data.record.score.stars} className="w-5 h-5" />
                ))}
              </div>
              <span
                className={`px-3 py-1 rounded-full border-2 font-display font-bold text-sm ${scoreToneClass(data.record.score.total)}`}
              >
                Score {data.record.score.total}
              </span>
            </div>
          ) : null}
        </div>

        {loading ? (
          <div className="card-chunky p-10 text-center">
            <p className="font-display font-bold text-2xl text-ink">Loading replay...</p>
          </div>
        ) : error ? (
          <div className="card-chunky p-8 text-center space-y-3">
            <p className="font-display font-bold text-2xl text-ink">Replay unavailable</p>
            <p className="text-sm text-ink-muted">{error}</p>
            <Link to="/" className="btn-describer">
              Back home
            </Link>
          </div>
        ) : data && scene ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Board + Timeline */}
              <section className="lg:col-span-8 card-chunky p-4 sm:p-5 bg-surface space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-display font-bold text-ink">
                      {scene.title}{" "}
                      <span className="ml-1 px-2 py-0.5 rounded-full bg-grape-soft text-grape text-xs align-middle">
                        {scene.level}
                      </span>
                    </h1>
                    <p className="text-xs font-medium text-ink-muted">
                      Round {data.record.roundNo} •{" "}
                      {latestMove
                        ? `${latestMove.action.toUpperCase()} ${humanizeInstanceId(latestMove.instanceId)} at ${formatClockMs(latestMove.t)}`
                        : "Start of round (empty board)"}
                    </p>
                  </div>

                  {/* Mode toggle */}
                  <div
                    role="group"
                    aria-label="Board view mode"
                    className="inline-flex rounded-xl border-[2.5px] border-line bg-canvas p-0.5 gap-0.5"
                  >
                    {(
                      [
                        { id: "build", label: "Build" },
                        { id: "overlay", label: "Overlay target" },
                        { id: "target", label: "Target" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setViewMode(opt.id)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-display font-bold transition ${
                          viewMode === opt.id
                            ? "bg-grape text-white shadow-chunky-pressed"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Canvas */}
                <div className="w-full max-w-[640px] mx-auto aspect-[10/7.9]">
                  {viewMode === "target" ? (
                    <RoomCanvas
                      grid={scene.grid}
                      fixtures={scene.fixtures}
                      placements={scene.target}
                      theme={scene.theme}
                      mode="target"
                    />
                  ) : viewMode === "overlay" ? (
                    <RoomCanvas
                      grid={scene.grid}
                      fixtures={scene.fixtures}
                      placements={currentPlacements}
                      targetPlacements={scene.target}
                      score={currentT >= durationMs - 200 ? data.record.score : undefined}
                      theme={scene.theme}
                      mode="overlay"
                    />
                  ) : (
                    <RoomCanvas
                      grid={scene.grid}
                      fixtures={scene.fixtures}
                      placements={currentPlacements}
                      theme={scene.theme}
                      mode="build"
                      className="w-full h-full pointer-events-none"
                    />
                  )}
                </div>

                {/* Timeline scrubber with error markers */}
                <div className="rounded-2xl bg-canvas border-[2.5px] border-line p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => stepMove(-1)}
                        className="btn-neutral min-h-[40px] min-w-[40px] px-2.5 py-1"
                        aria-label="Previous move"
                        title="Previous move"
                      >
                        <StepBackIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (currentT >= durationMs) setCurrentT(0);
                          setPlaying((p) => !p);
                        }}
                        className="btn-describer min-h-[40px] px-4 py-1 text-sm"
                        aria-label={playing ? "Pause replay" : "Play replay"}
                      >
                        {playing ? (
                          <>
                            <PauseIcon className="w-4 h-4" />
                            Pause
                          </>
                        ) : (
                          <>
                            <PlayIcon className="w-4 h-4" />
                            Play
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => stepMove(1)}
                        className="btn-neutral min-h-[40px] min-w-[40px] px-2.5 py-1"
                        aria-label="Next move"
                        title="Next move"
                      >
                        <StepForwardIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                        className="btn-neutral min-h-[40px] px-3 py-1 text-xs"
                        aria-label="Toggle playback speed"
                      >
                        {speed}×
                      </button>
                    </div>

                    <div className="font-mono text-sm font-bold text-ink">
                      {formatClockMs(currentT)} / {formatClockMs(durationMs)}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="relative pt-5 pb-1">
                      {/* Clickable error markers */}
                      {errorMarkers.map((err) => {
                        const pct = Math.max(2, Math.min(98, (err.markerT / durationMs) * 100));
                        const isSelected = selectedErrorId === err.id;
                        const label = `${ERROR_LABELS[err.type]} (${humanizeInstanceId(err.instanceId)}) at ${formatClockMs(err.markerT)}`;
                        return (
                          <button
                            key={err.id}
                            type="button"
                            onClick={() => jumpToTime(err.markerT, err.id)}
                            title={label}
                            aria-label={`Jump to error: ${label}`}
                            style={{ left: `${pct}%` }}
                            className={`absolute top-0 -translate-x-1/2 w-5 h-5 rounded-full border-2 border-line flex items-center justify-center text-[10px] font-black text-white transition-transform hover:scale-125 ${
                              err.severity === 3 ? "bg-error" : "bg-warn"
                            } ${isSelected ? "scale-125 ring-2 ring-grape" : ""}`}
                          >
                            !
                          </button>
                        );
                      })}

                      <input
                        type="range"
                        min={0}
                        max={durationMs}
                        step={100}
                        value={currentT}
                        onChange={(e) => {
                          setPlaying(false);
                          setCurrentT(Number(e.target.value));
                        }}
                        aria-label="Replay timeline scrubber"
                        className="w-full accent-grape h-3 cursor-pointer"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-ink-muted">
                      <span>
                        {sortedMoves.filter((m) => m.t <= currentT).length} / {sortedMoves.length}{" "}
                        moves shown
                      </span>
                      {errorMarkers.length > 0 ? (
                        <span className="flex items-center gap-1.5">
                          <span className="inline-block w-2.5 h-2.5 rounded-full bg-error border border-line" />
                          Click red/amber markers to jump to mistakes
                        </span>
                      ) : (
                        <span className="text-success-dark">Zero timed errors — clean round!</span>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Right sidebar: Transcript + Debrief */}
              <aside className="lg:col-span-4 space-y-4">
                {/* Synced transcript */}
                <div className="card-chunky bg-surface overflow-hidden flex flex-col max-h-[380px]">
                  <div className="flex items-center justify-between px-4 py-2.5 border-b-2 border-line/15 bg-canvas">
                    <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-ink">
                      <ChatIcon className="w-4 h-4 text-grape" />
                      Synced transcript
                    </span>
                    <span className="text-[11px] font-bold text-ink-muted">
                      {data.transcriptIncluded ? "Click line to seek" : "Redacted"}
                    </span>
                  </div>

                  {!data.transcriptIncluded ? (
                    <div className="p-5 text-center space-y-2">
                      <div className="w-11 h-11 mx-auto rounded-xl bg-slate-100 border-2 border-line/30 flex items-center justify-center text-ink-muted">
                        <LockIcon className="w-5 h-5" />
                      </div>
                      <p className="font-display font-bold text-sm text-ink">Transcript hidden</p>
                      <p className="text-xs text-ink-muted leading-relaxed">
                        For student privacy, transcripts are only shown to round participants and
                        their class teacher.
                      </p>
                    </div>
                  ) : sortedUtterances.length === 0 ? (
                    <p className="p-5 text-xs text-ink-muted text-center">
                      No transcript lines recorded for this round.
                    </p>
                  ) : (
                    <div className="overflow-y-auto p-3 space-y-2">
                      {sortedUtterances.map((u) => {
                        const isActive = u.id === activeUtteranceId;
                        const isPast = u.t <= currentT;
                        const isDescriber = u.role === "describer";
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => jumpToTime(u.t)}
                            className={`w-full text-left rounded-xl px-3 py-2 border-2 transition ${
                              isActive
                                ? "bg-sunny-soft border-line shadow-chunky-pressed"
                                : isPast
                                  ? isDescriber
                                    ? "bg-describer-soft/70 border-describer/30"
                                    : "bg-builder-soft/70 border-builder/30"
                                  : "bg-slate-50 border-line/10 opacity-55 hover:opacity-90"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-0.5">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider ${
                                  isDescriber ? "text-describer-dark" : "text-builder-dark"
                                }`}
                              >
                                {isDescriber ? "Describer" : "Builder"}
                              </span>
                              <span className="font-mono text-[10px] font-bold text-ink-muted">
                                {formatClockMs(u.t)}
                              </span>
                            </div>
                            <p className="text-xs font-medium text-ink leading-snug">{u.text}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Read-only debrief & score summary */}
                <div className="card-chunky p-4 bg-surface space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display font-bold text-base text-ink">
                      <SparkleIcon className="w-4 h-4 text-grape" />
                      Debrief summary
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-canvas border border-line/20 text-[10px] font-bold uppercase text-ink-muted">
                      {data.record.debrief.source}
                    </span>
                  </div>

                  <p className="font-display font-bold text-base text-ink leading-snug">
                    {data.record.debrief.headline}
                  </p>

                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-xl bg-canvas border border-line/15 p-2">
                      <p className="text-[10px] font-bold uppercase text-ink-muted">Position</p>
                      <p className="font-display font-bold text-lg text-ink">
                        {data.record.score.positionScore}
                      </p>
                    </div>
                    <div className="rounded-xl bg-canvas border border-line/15 p-2">
                      <p className="text-[10px] font-bold uppercase text-ink-muted">Relations</p>
                      <p className="font-display font-bold text-lg text-ink">
                        {data.record.score.relationScore}
                      </p>
                    </div>
                  </div>

                  {data.record.debrief.items.length > 0 ? (
                    <div className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
                      {data.record.debrief.items.map((item) => {
                        const err = data.record.score.errors.find((e) => e.id === item.errorId);
                        const markerT = err ? errorTimeById.get(err.id) : undefined;
                        const isSelected = selectedErrorId === item.errorId;
                        return (
                          <div
                            key={item.errorId}
                            className={`rounded-xl border-2 p-3 space-y-1 text-xs ${
                              isSelected ? "bg-grape-soft border-grape" : "bg-canvas border-line/15"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-ink">
                                {err ? ERROR_LABELS[err.type] : "Note"}
                              </span>
                              {markerT !== undefined && err ? (
                                <button
                                  type="button"
                                  onClick={() => jumpToTime(markerT, err.id)}
                                  className="font-mono text-[10px] font-bold text-grape hover:underline"
                                >
                                  Jump {formatClockMs(markerT)}
                                </button>
                              ) : null}
                            </div>
                            {data.transcriptIncluded && item.said ? (
                              <p className="italic text-ink-muted">“{item.said}”</p>
                            ) : null}
                            <p className="text-ink font-medium">{item.whatHappened}</p>
                            <p className="text-builder-dark font-bold">Try: {item.tryInstead}</p>
                            {viHints && item.viHint ? (
                              <p className="text-[11px] font-semibold text-grape bg-grape-soft px-2 py-0.5 rounded inline-block">
                                VI: {item.viHint}
                              </p>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs font-medium text-success-dark bg-success-soft rounded-xl p-3 border border-success">
                      No mistakes in this round! Great communication.
                    </p>
                  )}

                  {data.record.debrief.overallTip ? (
                    <p className="text-xs text-ink-muted border-t border-line/15 pt-2">
                      <strong className="text-ink">Tip:</strong> {data.record.debrief.overallTip}
                    </p>
                  ) : null}
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}
