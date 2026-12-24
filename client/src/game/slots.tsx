import type {
  ChatUtterancePayload,
  Debrief,
  Evidence,
  Placement,
  Role,
  RoomSceneView,
  ScoreResult,
  Utterance,
} from "@bb/shared";
import { useState, type FormEvent } from "react";
import { UI_STRINGS, getViHint } from "../i18n.js";
import { ChatIcon, MicIcon, SparkleIcon, SwapIcon } from "./Icons.js";

/**
 * LANE D SLOT: Transcript Panel
 * Lane D swaps this placeholder with the real live-speech + typed-fallback panel.
 */
export interface TranscriptPanelSlotProps {
  utterances: Utterance[];
  role: Role;
  onSendTyped: (payload: ChatUtterancePayload) => void;
  disabled?: boolean;
  compact?: boolean;
}

export function TranscriptPanelSlot({
  utterances,
  role,
  onSendTyped,
  disabled = false,
  compact = false,
}: TranscriptPanelSlotProps) {
  const [text, setText] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSendTyped({ text: trimmed, final: true, source: "typed" });
    setText("");
  };

  return (
    <div
      data-slot="transcript-panel"
      className={`card-chunky-sm flex flex-col bg-surface overflow-hidden ${
        compact ? "h-full" : "h-[360px] lg:h-[440px]"
      }`}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b-2 border-line/15 bg-canvas">
        <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-ink">
          <ChatIcon className="w-4 h-4 text-grape" />
          {UI_STRINGS.slots.transcriptTitle}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-grape-soft text-grape">
          Slot D
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {utterances.length === 0 ? (
          <p className="text-xs text-ink-muted text-center py-6">
            {UI_STRINGS.slots.transcriptEmpty}
          </p>
        ) : (
          utterances.map((u) => {
            const isDescriber = u.role === "describer";
            return (
              <div
                key={u.id}
                className={`rounded-xl px-3 py-2 text-sm border-2 ${
                  u.final
                    ? isDescriber
                      ? "bg-describer-soft border-describer/30 text-ink"
                      : "bg-builder-soft border-builder/30 text-ink"
                    : "bg-slate-100 border-slate-200 text-ink-muted italic"
                }`}
              >
                <span
                  className={`block text-[10px] font-bold uppercase tracking-wide mb-0.5 ${
                    isDescriber ? "text-describer-dark" : "text-builder-dark"
                  }`}
                >
                  {isDescriber ? UI_STRINGS.roles.describer : UI_STRINGS.roles.builder}
                </span>
                <span>{u.text}</span>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-2 border-t-2 border-line/15 flex gap-2 bg-canvas">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          placeholder={UI_STRINGS.slots.typePlaceholder}
          aria-label={`Type message as ${role}`}
          className="input-chunky flex-1 min-h-[44px] py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className={role === "describer" ? "btn-describer px-4" : "btn-builder px-4"}
        >
          {UI_STRINGS.slots.send}
        </button>
      </form>
    </div>
  );
}

/**
 * LANE D SLOT: Mic Button (Push-to-talk + Open Mic toggle)
 * Lane D swaps this placeholder with `useSpeech()` Web Speech capture.
 */
export interface MicButtonSlotProps {
  role: Role;
  disabled?: boolean;
  onSendUtterance?: (payload: ChatUtterancePayload) => void;
}

export function MicButtonSlot({ role, disabled = false }: MicButtonSlotProps) {
  return (
    <div data-slot="mic-button" className="flex flex-col gap-1">
      <button
        type="button"
        disabled={disabled}
        title={UI_STRINGS.slots.micHint}
        className={`w-full min-h-[48px] ${
          role === "describer" ? "btn-describer" : "btn-builder"
        } opacity-90`}
      >
        <MicIcon className="w-5 h-5" />
        <span>{UI_STRINGS.slots.micHold}</span>
      </button>
      <p className="text-[11px] text-center text-ink-muted">{UI_STRINGS.slots.micHint}</p>
    </div>
  );
}

/**
 * LANE D SLOT: Debrief Panel
 * Lane D swaps this placeholder with full mini-diagram debrief cards.
 */
export interface DebriefSlotProps {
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

export function DebriefSlot({ debrief, scene, viHints, onNextRound }: DebriefSlotProps) {
  if (!debrief) {
    return (
      <div data-slot="debrief" className="card-chunky p-6 text-center space-y-2">
        <div className="inline-flex items-center gap-2 font-display font-bold text-lg text-grape">
          <SparkleIcon className="w-5 h-5 animate-pulse" />
          {UI_STRINGS.slots.debriefLoading}
        </div>
      </div>
    );
  }

  return (
    <section data-slot="debrief" className="space-y-4">
      <div className="card-chunky p-5 bg-surface space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-display font-bold text-ink">{debrief.headline}</h3>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold border-2 border-line bg-sunny-soft text-ink">
            {debrief.source === "llm"
              ? UI_STRINGS.slots.debriefSourceLlm
              : UI_STRINGS.slots.debriefSourceTemplate}
          </span>
        </div>

        {debrief.praise.length > 0 ? (
          <div className="rounded-2xl bg-success-soft border-2 border-success p-3 space-y-1">
            <p className="text-xs font-bold uppercase tracking-wide text-success-dark">
              {UI_STRINGS.slots.debriefPraiseTitle}
            </p>
            {debrief.praise.map((line, i) => (
              <p key={i} className="text-sm font-medium text-ink">
                ✓ {line}
              </p>
            ))}
          </div>
        ) : null}

        {debrief.items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {debrief.items.map((item) => {
              const vi = viHints
                ? (item.viHint ?? getViHint(item.tryInstead, scene.hintsVi))
                : null;
              return (
                <article
                  key={item.errorId}
                  className="rounded-2xl bg-canvas border-[2.5px] border-line p-4 flex flex-col gap-2"
                >
                  <p className="text-xs font-medium text-ink-muted italic bg-surface rounded-xl px-3 py-1.5 border border-line/15">
                    {item.said ? (
                      <>
                        <strong className="not-italic text-ink">
                          {UI_STRINGS.slots.debriefSaid}{" "}
                        </strong>
                        “{item.said}”
                      </>
                    ) : (
                      UI_STRINGS.slots.debriefNoQuote
                    )}
                  </p>
                  <p className="text-sm font-semibold text-ink">{item.whatHappened}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-builder-dark uppercase">
                      {UI_STRINGS.slots.debriefTryInstead}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-builder-soft border border-builder text-sm font-display font-bold text-builder-dark">
                      {item.tryInstead}
                    </span>
                  </div>
                  <p className="text-xs text-ink-muted">{item.why}</p>
                  {vi ? (
                    <p className="text-xs font-semibold text-grape bg-grape-soft px-2.5 py-1 rounded-lg self-start">
                      VI: {vi}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : null}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t-2 border-line/10">
          <p className="text-sm font-medium text-ink">
            <strong>Tip:</strong> {debrief.overallTip}
          </p>
          <button type="button" onClick={onNextRound} className="btn-describer">
            <SwapIcon className="w-5 h-5" />
            {UI_STRINGS.reveal.nextRound}
          </button>
        </div>
      </div>
    </section>
  );
}
