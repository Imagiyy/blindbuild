import { useState, type FormEvent } from "react";
import { useGameStore } from "../store.js";

/** "+18 vs last round": the pair sees whether the debrief actually helped. */
export function RoundDelta() {
  const reveal = useGameStore((s) => s.reveal);
  if (!reveal || reveal.previousTotal === undefined) return null;
  const delta = reveal.score.total - reveal.previousTotal;
  const tone =
    delta > 0
      ? "bg-success-soft text-success border-success"
      : delta < 0
        ? "bg-error-soft text-error border-error"
        : "bg-canvas text-ink-muted border-line";
  const text =
    delta > 0
      ? `+${delta} vs last round`
      : delta < 0
        ? `${delta} vs last round`
        : "Same as last round";
  return (
    <span
      data-testid="round-delta"
      title={`Last round: ${reveal.previousTotal}. This round: ${reveal.score.total}.`}
      className={`px-3 py-1 rounded-full text-xs font-bold border-2 shrink-0 ${tone}`}
    >
      {delta > 0 ? "▲ " : delta < 0 ? "▼ " : ""}
      {text}
    </span>
  );
}

const SURVEY_FROM_ROUND = 3;

function surveyKey(roomCode: string, playerId: string): string {
  return `bb_survey_${roomCode}_${playerId}`;
}

/**
 * Two quick questions after round 3 (BUILD_BRIEF §17b). Answers are stored on the server and
 * summarised by `npm run -w server playtest:report`. Shown once per player per room.
 */
export function PlaytestSurvey({ roundId }: { roundId?: string }) {
  const roomState = useGameStore((s) => s.roomState);
  const submitSurvey = useGameStore((s) => s.submitSurvey);
  const roomCode = roomState?.roomCode ?? "";
  const playerId = roomState?.you.playerId ?? "";
  const [useful, setUseful] = useState<number | null>(null);
  const [playAgain, setPlayAgain] = useState<boolean | null>(null);
  const [why, setWhy] = useState("");
  const [state, setState] = useState<"open" | "sending" | "done" | "error">(() => {
    try {
      return window.localStorage.getItem(surveyKey(roomCode, playerId)) ? "done" : "open";
    } catch {
      return "open";
    }
  });
  const [dismissed, setDismissed] = useState(false);
  const [justSent, setJustSent] = useState(false);

  if (
    !roomState ||
    roomState.you.isSpectator ||
    !roundId ||
    roomState.roundNo < SURVEY_FROM_ROUND ||
    dismissed
  ) {
    return null;
  }

  if (state === "done") {
    return justSent ? (
      <p className="card-chunky p-4 bg-success-soft font-display font-bold text-success">
        Thanks! That really helps.
      </p>
    ) : null;
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (useful === null || playAgain === null) return;
    setState("sending");
    const ok = await submitSurvey({
      roundId,
      useful,
      playAgain,
      ...(why.trim() ? { why: why.trim() } : {}),
    });
    if (ok) {
      try {
        window.localStorage.setItem(surveyKey(roomCode, playerId), "1");
      } catch {
        // ignore storage errors
      }
      setJustSent(true);
      setState("done");
    } else {
      setState("error");
    }
  };

  return (
    <form
      onSubmit={onSubmit}
      data-testid="playtest-survey"
      className="card-chunky p-4 sm:p-5 bg-grape-soft/60 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-display font-bold text-lg text-ink">Two quick questions</h4>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="text-xs font-bold text-ink-muted underline min-h-[32px]"
        >
          Skip
        </button>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">
          Did the feedback tell you something useful about your English?
        </legend>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-muted">Not at all</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={useful === n}
              onClick={() => setUseful(n)}
              className={`w-11 h-11 rounded-xl border-[2.5px] border-line font-display font-bold ${
                useful === n ? "bg-grape text-white" : "bg-surface text-ink hover:bg-canvas"
              }`}
            >
              {n}
            </button>
          ))}
          <span className="text-xs text-ink-muted">Very useful</span>
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-ink">Would you play again?</legend>
        <div className="flex gap-2">
          {[
            { v: true, label: "Yes" },
            { v: false, label: "No" },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={playAgain === o.v}
              onClick={() => setPlayAgain(o.v)}
              className={`min-h-[44px] px-5 rounded-xl border-[2.5px] border-line font-display font-bold ${
                playAgain === o.v ? "bg-grape text-white" : "bg-surface text-ink hover:bg-canvas"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <input
          value={why}
          onChange={(e) => setWhy(e.target.value.slice(0, 280))}
          placeholder="Why? (optional)"
          className="w-full min-h-[44px] px-3 rounded-xl border-[2.5px] border-line bg-surface text-sm"
        />
      </fieldset>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={useful === null || playAgain === null || state === "sending"}
          className="min-h-[44px] px-5 rounded-xl border-[2.5px] border-line bg-ink text-white font-display font-bold disabled:opacity-40"
        >
          {state === "sending" ? "Sending…" : "Send"}
        </button>
        {state === "error" ? (
          <span className="text-sm text-error font-semibold">Couldn't save. Try again.</span>
        ) : null}
      </div>
    </form>
  );
}
