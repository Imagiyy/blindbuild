import type { Debrief, Evidence, Placement, RoomSceneView, ScoreResult } from "@bb/shared";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckIcon, SparkleIcon, SwapIcon } from "../game/Icons.js";
import { RoomCanvas } from "../game/RoomCanvas.js";
import { ERROR_LABELS, UI_STRINGS, getViHint } from "../i18n.js";
import { buildMiniDiff, formatObjectName, formatQuoteTime } from "./miniDiff.js";
import { PlaytestSurvey, RoundDelta } from "./RoundProgress.js";

export interface DebriefViewProps {
  debrief: Debrief | null;
  evidence: Evidence[];
  scene: RoomSceneView;
  target: Placement[];
  build: Placement[];
  score: ScoreResult;
  viHints: boolean;
  onNextRound: () => void;
  roundId?: string;
}

/** Local models can take 10-30 s; change the message so the wait feels intentional. */
function useLoadingMessage(): string {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - started), 1000);
    return () => clearInterval(id);
  }, []);
  if (elapsed >= 15_000) return UI_STRINGS.slots.debriefLoadingSlower;
  if (elapsed >= 5_000) return UI_STRINGS.slots.debriefLoadingSlow;
  return UI_STRINGS.slots.debriefLoading;
}

function DebriefSkeleton() {
  const message = useLoadingMessage();
  return (
    <section
      data-slot="debrief"
      aria-busy="true"
      aria-live="polite"
      className="card-chunky p-5 sm:p-6 bg-surface space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 font-display font-bold text-lg text-grape">
          <SparkleIcon className="w-5 h-5 animate-pulse" />
          <span data-testid="debrief-loading">{message}</span>
        </div>
        <div className="h-6 w-28 rounded-full bg-slate-200 animate-pulse" />
      </div>

      <div className="h-14 rounded-2xl bg-success-soft/70 border-2 border-success/30 animate-pulse" />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[0, 1].map((idx) => (
          <div
            key={idx}
            className="rounded-2xl border-[2.5px] border-line/15 bg-canvas p-4 space-y-3 animate-pulse"
          >
            <div className="h-10 rounded-xl bg-slate-200" />
            <div className="h-28 rounded-xl bg-slate-200" />
            <div className="h-4 w-4/5 rounded bg-slate-200" />
            <div className="h-7 w-2/3 rounded-lg bg-builder-tint/80" />
            <div className="h-3 w-3/4 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function DebriefView({
  debrief,
  evidence,
  scene,
  target,
  build,
  score,
  viHints,
  onNextRound,
  roundId,
}: DebriefViewProps) {
  const errorById = useMemo(
    () => new Map(score.errors.map((err) => [err.id, err])),
    [score.errors],
  );
  const evidenceByError = useMemo(
    () => new Map(evidence.map((ev) => [ev.errorId, ev])),
    [evidence],
  );

  if (!debrief) {
    return <DebriefSkeleton />;
  }

  return (
    <section data-slot="debrief" className="space-y-4">
      <PlaytestSurvey roundId={roundId} />
      <div className="card-chunky p-5 sm:p-6 bg-surface space-y-4">
        {/* Headline + source badge */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl sm:text-3xl font-display font-bold text-ink leading-tight">
            {debrief.headline}
          </h3>
          <RoundDelta />
          <span
            className={`px-3 py-1 rounded-full text-xs font-bold border-2 border-line shrink-0 ${
              debrief.source === "llm" ? "bg-grape-soft text-grape" : "bg-sunny-soft text-ink"
            }`}
          >
            {debrief.source === "llm"
              ? UI_STRINGS.slots.debriefSourceLlm
              : UI_STRINGS.slots.debriefSourceTemplate}
          </span>
        </div>

        {/* Praise cards in green */}
        {debrief.praise.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {debrief.praise.map((line, i) => (
              <div
                key={i}
                className={`rounded-2xl bg-success-soft border-[2.5px] border-success p-3.5 flex items-start gap-2.5 ${
                  debrief.praise.length === 1 ? "sm:col-span-2" : ""
                }`}
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-success text-white shrink-0 mt-0.5">
                  <CheckIcon className="w-3.5 h-3.5" />
                </span>
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-success-dark">
                    {UI_STRINGS.slots.debriefPraiseTitle}
                  </p>
                  <p className="text-sm font-semibold text-ink break-words">{line}</p>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {/* Debrief error cards */}
        {debrief.items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            {debrief.items.map((item) => {
              const err = errorById.get(item.errorId);
              const ev = evidenceByError.get(item.errorId);
              const matchedQuote = item.said
                ? ev?.quotes.find((q) => q.text.includes(item.said))
                : undefined;

              const miniDiff = err ? buildMiniDiff(err, scene, target, build, score) : null;
              const vi = viHints
                ? (item.viHint ?? getViHint(item.tryInstead, scene.hintsVi))
                : null;

              return (
                <article
                  key={item.errorId}
                  className="rounded-2xl bg-canvas border-[2.5px] border-line shadow-chunky-sm p-4 flex flex-col gap-3"
                >
                  {/* Item label & error type badge */}
                  {err ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-bold text-base text-ink">
                        {formatObjectName(err.instanceId)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-error-soft text-error-dark border border-error/40">
                        {ERROR_LABELS[err.type]}
                      </span>
                    </div>
                  ) : null}

                  {/* Speech bubble quote */}
                  <div className="relative bg-surface border-2 border-line/25 rounded-2xl px-3.5 py-2.5">
                    {item.said ? (
                      <div className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wide text-ink-muted">
                          <span
                            className={
                              matchedQuote?.role === "builder"
                                ? "text-builder-dark"
                                : "text-describer-dark"
                            }
                          >
                            {matchedQuote?.role === "builder"
                              ? UI_STRINGS.roles.builder
                              : UI_STRINGS.roles.describer}{" "}
                            {UI_STRINGS.slots.debriefSaid.toLowerCase()}
                          </span>
                          {matchedQuote ? (
                            <span className="tabular-nums">{formatQuoteTime(matchedQuote.t)}</span>
                          ) : null}
                        </div>
                        <p className="text-sm font-medium italic text-ink break-words">
                          “{item.said}”
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs font-medium italic text-ink-muted">
                        {UI_STRINGS.slots.debriefNoQuote}
                      </p>
                    )}
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-2 left-6 w-3.5 h-3.5 bg-surface border-r-2 border-b-2 border-line/25 rotate-45"
                    />
                  </div>

                  {/* Mini diff diagram OR clean text comparison fallback */}
                  {miniDiff ? (
                    <div className="rounded-xl overflow-hidden bg-surface border-2 border-line/15 p-2 flex flex-col gap-1">
                      <div className="h-32 sm:h-36 w-full flex items-center justify-center">
                        <RoomCanvas
                          grid={miniDiff.grid}
                          fixtures={miniDiff.fixtures}
                          placements={miniDiff.build}
                          targetPlacements={miniDiff.target}
                          score={miniDiff.score}
                          mode="diff"
                          theme={scene.theme}
                          showLabels={false}
                          className="w-full h-full"
                        />
                      </div>
                      {err ? (
                        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-semibold text-ink-muted">
                          <span className="px-2 py-0.5 rounded bg-error-soft text-error-dark">
                            Built: {err.actual}
                          </span>
                          <span aria-hidden="true">→</span>
                          <span className="px-2 py-0.5 rounded bg-success-soft text-success-dark">
                            Target: {err.expected}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : err ? (
                    <div className="rounded-xl bg-surface border-2 border-line/15 px-3 py-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded bg-error-soft text-error-dark">
                        Built: {err.actual}
                      </span>
                      <span aria-hidden="true">→</span>
                      <span className="px-2 py-0.5 rounded bg-success-soft text-success-dark">
                        Target: {err.expected}
                      </span>
                    </div>
                  ) : null}

                  {/* What happened */}
                  <p className="text-sm font-semibold text-ink leading-snug">{item.whatHappened}</p>

                  {/* Highlighted Try instead */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-builder-dark uppercase tracking-wide">
                      {UI_STRINGS.slots.debriefTryInstead}
                    </span>
                    <span className="px-3 py-1 rounded-xl bg-builder-soft border-2 border-builder text-sm font-display font-bold text-builder-dark break-words">
                      {item.tryInstead}
                    </span>
                  </div>

                  {/* Why */}
                  <p className="text-xs font-medium text-ink-muted leading-snug">{item.why}</p>

                  {/* VI hint */}
                  {vi ? (
                    <p className="text-xs font-semibold text-grape bg-grape-soft border border-grape/30 px-2.5 py-1 rounded-lg self-start">
                      VI: {vi}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}

        {/* Overall tip + CTAs */}
        <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t-2 border-line/15">
          <p className="text-sm font-medium text-ink">
            <strong className="font-display">Tip:</strong> {debrief.overallTip}
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {roundId ? (
              <Link to={`/replay/${roundId}`} className="btn-neutral min-h-[44px]">
                {UI_STRINGS.reveal.seeReplay}
              </Link>
            ) : null}
            <button type="button" onClick={onNextRound} className="btn-describer min-h-[44px]">
              <SwapIcon className="w-5 h-5" />
              {UI_STRINGS.reveal.nextRound}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
