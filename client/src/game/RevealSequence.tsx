import type {
  Debrief,
  Evidence,
  PlayerSummary,
  RoomSceneView,
  ScoreResult,
  Placement,
} from "@bb/shared";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ERROR_LABELS, UI_STRINGS } from "../i18n.js";
import { CheckIcon, SparkleIcon, StarIcon, SwapIcon, TildeIcon, XIcon } from "./Icons.js";
import { RoomCanvas } from "./RoomCanvas.js";
import { DebriefSlot } from "./slots.js";

interface RevealSequenceProps {
  scene: RoomSceneView;
  target: Placement[];
  build: Placement[];
  score: ScoreResult;
  debrief: Debrief | null;
  evidence: Evidence[];
  players: PlayerSummary[];
  viHints: boolean;
  roundId?: string;
  onNextRound: () => void;
}

type RevealStep = "drumroll" | "sideBySide" | "overlay" | "score";

const CONFETTI_COLORS = ["#FF6B35", "#0EA5A4", "#FFC83D", "#6D5DF6", "#22C55E", "#F472B6"];

export function RevealSequence({
  scene,
  target,
  build,
  score,
  debrief,
  evidence,
  players,
  viHints,
  roundId,
  onNextRound,
}: RevealSequenceProps) {
  const prefersReduced = useReducedMotion();
  const skipParam = (() => {
    try {
      return new URLSearchParams(window.location.search).get("skipReveal") === "1";
    } catch {
      return false;
    }
  })();
  const instantScore = Boolean(prefersReduced || skipParam);
  const [step, setStep] = useState<RevealStep>(instantScore ? "score" : "drumroll");
  const [displayScore, setDisplayScore] = useState(instantScore ? score.total : 0);

  const describerName =
    players.find((p) => p.role === "describer")?.name ?? UI_STRINGS.roles.describer;
  const builderName = players.find((p) => p.role === "builder")?.name ?? UI_STRINGS.roles.builder;

  const isScoreStep = step === "score";

  // <= 5.2s orchestrated sequence (skip anytime via button or clicking the stage)
  useEffect(() => {
    if (instantScore || isScoreStep) return;
    const t1 = window.setTimeout(() => setStep("sideBySide"), 1100);
    const t2 = window.setTimeout(() => setStep("overlay"), 2700);
    const t3 = window.setTimeout(() => setStep("score"), 4400);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [instantScore, isScoreStep]);

  // Smooth score count-up once we reach the score step
  useEffect(() => {
    if (step !== "score") return;
    if (instantScore) {
      setDisplayScore(score.total);
      return;
    }
    const start = performance.now();
    const duration = 750;
    let rafId = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(score.total * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [step, score.total, instantScore]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        id: i,
        left: `${6 + ((i * 39) % 88)}%`,
        delay: `${(i % 6) * 0.12}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? "#FFC83D",
        size: 8 + (i % 4) * 3,
      })),
    [],
  );

  const errorSummary = useMemo(() => {
    const counts = new Map<string, number>();
    for (const err of score.errors) {
      counts.set(err.type, (counts.get(err.type) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [score.errors]);

  const skipToFinal = () => {
    setStep("score");
    setDisplayScore(score.total);
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
      {/* Confetti burst for 3 stars */}
      {step === "score" && score.stars === 3 && !prefersReduced ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 h-80 overflow-hidden z-30"
        >
          {confettiPieces.map((piece) => (
            <span
              key={piece.id}
              className="absolute top-0 rounded-sm border border-line/40 animate-confetti"
              style={{
                left: piece.left,
                width: piece.size,
                height: piece.size * 1.4,
                backgroundColor: piece.color,
                animationDelay: piece.delay,
              }}
            />
          ))}
        </div>
      ) : null}

      {/* Top skip control while animating */}
      {step !== "score" ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={skipToFinal}
            className="btn-neutral text-sm min-h-[40px] py-1.5 px-4"
          >
            {UI_STRINGS.reveal.skipButton} →
          </button>
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {step === "drumroll" ? (
          <motion.section
            key="drumroll"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.04 }}
            transition={{ duration: 0.35 }}
            onClick={skipToFinal}
            className="card-chunky py-20 px-6 text-center cursor-pointer space-y-4 bg-sunny-soft"
          >
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-sunny border-[3px] border-line shadow-chunky animate-bounce">
              <SparkleIcon className="w-10 h-10 text-ink" />
            </div>
            <h2 className="text-5xl sm:text-6xl font-display font-bold text-ink">
              {UI_STRINGS.reveal.drumrollTitle}
            </h2>
            <p className="text-lg font-medium text-ink-muted">
              {UI_STRINGS.reveal.drumrollSubtitle}
            </p>
          </motion.section>
        ) : step === "sideBySide" ? (
          <motion.section
            key="sideBySide"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.35 }}
            onClick={skipToFinal}
            className="grid grid-cols-1 md:grid-cols-2 gap-4 cursor-pointer"
          >
            <div className="card-chunky p-3 sm:p-4 bg-describer-soft space-y-2">
              <h3 className="text-xl font-display font-bold text-describer-dark text-center">
                {UI_STRINGS.reveal.whatSaw(describerName)}
              </h3>
              <div className="aspect-[10/8] w-full">
                <RoomCanvas
                  grid={scene.grid}
                  fixtures={scene.fixtures}
                  placements={target}
                  mode="target"
                  theme={scene.theme}
                />
              </div>
            </div>
            <div className="card-chunky p-3 sm:p-4 bg-builder-soft space-y-2">
              <h3 className="text-xl font-display font-bold text-builder-dark text-center">
                {UI_STRINGS.reveal.whatBuilt(builderName)}
              </h3>
              <div className="aspect-[10/8] w-full">
                <RoomCanvas
                  grid={scene.grid}
                  fixtures={scene.fixtures}
                  placements={build}
                  mode="target"
                  theme={scene.theme}
                />
              </div>
            </div>
          </motion.section>
        ) : (
          <motion.div
            key="overlay-and-score"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-5"
          >
            {/* Score Hero Banner */}
            {step === "score" ? (
              <section className="card-chunky p-5 sm:p-6 bg-surface flex flex-col md:flex-row items-center justify-between gap-5">
                <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                  <div className="w-24 h-24 rounded-3xl bg-sunny border-[3px] border-line shadow-chunky-sm flex flex-col items-center justify-center shrink-0">
                    <span className="font-display font-bold text-4xl leading-none tabular-nums text-ink">
                      {displayScore}
                    </span>
                    <span className="text-[11px] font-bold uppercase text-ink/70">/ 100</span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-center sm:justify-start gap-1">
                      {[1, 2, 3].map((n) => (
                        <motion.span
                          key={n}
                          initial={prefersReduced ? false : { scale: 0, rotate: -20 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{
                            delay: 0.25 + n * 0.14,
                            type: "spring",
                            stiffness: 360,
                            damping: 18,
                          }}
                        >
                          <StarIcon filled={score.stars >= n} className="w-9 h-9" />
                        </motion.span>
                      ))}
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-display font-bold text-ink">
                      {UI_STRINGS.reveal.starCheer[score.stars]}
                    </h2>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-canvas border-2 border-line">
                        {UI_STRINGS.reveal.positionLabel}: {score.positionScore}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-canvas border-2 border-line">
                        {UI_STRINGS.reveal.relationLabel}: {score.relationScore}
                      </span>
                      {errorSummary.map(([type, count]) => (
                        <span
                          key={type}
                          className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-error-soft text-error-dark border border-error/40"
                        >
                          {ERROR_LABELS[type as keyof typeof ERROR_LABELS] ?? type}: {count}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
                  {/* The server only starts the next round once feedback is ready (phase "debrief"),
                      and the round is saved for replay at the same moment, so wait for it. */}
                  <button
                    type="button"
                    onClick={onNextRound}
                    disabled={!debrief}
                    aria-disabled={!debrief}
                    title={debrief ? undefined : UI_STRINGS.slots.debriefLoading}
                    className="btn-describer disabled:opacity-60 disabled:cursor-wait"
                  >
                    <SwapIcon className="w-5 h-5" />
                    {debrief ? UI_STRINGS.reveal.nextRound : UI_STRINGS.slots.debriefLoading}
                  </button>
                  {roundId && debrief ? (
                    <Link to={`/replay/${roundId}`} className="btn-neutral">
                      {UI_STRINGS.reveal.seeReplay}
                    </Link>
                  ) : null}
                </div>
              </section>
            ) : null}

            {/* Animated Overlay + Compact Side-by-Side Comparison */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 card-chunky p-3 sm:p-4 bg-surface space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h3 className="text-xl font-display font-bold text-ink">
                    {UI_STRINGS.reveal.overlayTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-soft text-success-dark border border-success">
                      <CheckIcon className="w-3.5 h-3.5" /> {UI_STRINGS.reveal.legendExact}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warn-soft text-warn-dark border border-warn">
                      <TildeIcon className="w-3.5 h-3.5" /> {UI_STRINGS.reveal.legendClose}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-soft text-error-dark border border-error">
                      <XIcon className="w-3.5 h-3.5" /> {UI_STRINGS.reveal.legendWrong}
                    </span>
                  </div>
                </div>
                <div className="w-full h-[min(56vh,520px)] flex items-center justify-center">
                  <RoomCanvas
                    grid={scene.grid}
                    fixtures={scene.fixtures}
                    placements={build}
                    targetPlacements={target}
                    score={score}
                    mode="overlay"
                    theme={scene.theme}
                    className="w-full h-full"
                  />
                </div>
              </div>

              <div className="lg:col-span-4 grid grid-cols-2 lg:grid-cols-1 gap-3">
                <div className="card-chunky-sm p-2.5 bg-describer-soft space-y-1">
                  <p className="text-xs font-display font-bold text-describer-dark text-center">
                    {UI_STRINGS.reveal.whatSaw(describerName)}
                  </p>
                  <div className="aspect-[10/8]">
                    <RoomCanvas
                      grid={scene.grid}
                      fixtures={scene.fixtures}
                      placements={target}
                      mode="thumbnail"
                      theme={scene.theme}
                    />
                  </div>
                </div>
                <div className="card-chunky-sm p-2.5 bg-builder-soft space-y-1">
                  <p className="text-xs font-display font-bold text-builder-dark text-center">
                    {UI_STRINGS.reveal.whatBuilt(builderName)}
                  </p>
                  <div className="aspect-[10/8]">
                    <RoomCanvas
                      grid={scene.grid}
                      fixtures={scene.fixtures}
                      placements={build}
                      mode="thumbnail"
                      theme={scene.theme}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Debrief Slot (Lane D swaps in rich debrief cards) */}
            {step === "score" ? (
              <DebriefSlot
                debrief={debrief}
                evidence={evidence}
                scene={scene}
                target={target}
                build={build}
                score={score}
                viHints={viHints}
                roundId={roundId}
                onNextRound={onNextRound}
              />
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
