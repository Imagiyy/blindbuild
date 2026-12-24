import type { ChatUtterancePayload, Role, Utterance } from "@bb/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ChatIcon } from "../game/Icons.js";
import { UI_STRINGS } from "../i18n.js";
import { useSharedSpeechSnapshot } from "./speechStatus.js";
import type { SpeechStatus } from "./speechTypes.js";

export interface TranscriptPanelProps {
  utterances: Utterance[];
  role: Role;
  onSendTyped: (payload: ChatUtterancePayload) => void;
  disabled?: boolean;
  compact?: boolean;
  speechStatus?: SpeechStatus;
  localInterim?: string;
  showVoiceBanner?: boolean;
}

const SCROLL_BOTTOM_THRESHOLD_PX = 36;

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, "0")}`;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function TranscriptPanel({
  utterances,
  role,
  onSendTyped,
  disabled = false,
  compact = false,
  speechStatus: explicitStatus,
  localInterim: explicitLocalInterim,
  showVoiceBanner = true,
}: TranscriptPanelProps) {
  const shared = useSharedSpeechSnapshot();
  const [text, setText] = useState("");
  const [isPausedScroll, setIsPausedScroll] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  const listRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const prevCountRef = useRef(0);

  const resolvedStatus = explicitStatus ?? shared.status;
  const resolvedLocalInterim = (
    explicitLocalInterim !== undefined
      ? explicitLocalInterim
      : shared.activeRole === role
        ? shared.localInterim
        : ""
  ).trim();

  // Merge local interim seamlessly without duplicating server-echoed interim for the same role.
  const displayUtterances = useMemo(() => {
    if (!resolvedLocalInterim) return utterances;

    const next = [...utterances];
    const existingInterimIdx = next.findIndex((u) => !u.final && u.role === role);
    if (existingInterimIdx >= 0) {
      const existing = next[existingInterimIdx];
      if (existing) {
        next[existingInterimIdx] = { ...existing, text: resolvedLocalInterim };
      }
      return next;
    }

    next.push({
      id: "__local_interim__",
      role,
      playerId: "__local__",
      text: resolvedLocalInterim,
      final: false,
      source: "speech",
      t: next[next.length - 1]?.t ?? 0,
    });
    return next;
  }, [resolvedLocalInterim, role, utterances]);

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = listRef.current;
    if (!el) return;
    pinnedRef.current = true;
    setIsPausedScroll(false);
    setHasUnread(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth && !prefersReducedMotion() ? "smooth" : "auto",
    });
  }, []);

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom <= SCROLL_BOTTOM_THRESHOLD_PX;
    pinnedRef.current = atBottom;
    setIsPausedScroll(!atBottom);
    if (atBottom) {
      setHasUnread(false);
    }
  };

  useEffect(() => {
    const lastKeyCount = displayUtterances.length;
    if (pinnedRef.current) {
      const el = listRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
      setHasUnread(false);
    } else if (lastKeyCount > prevCountRef.current) {
      setHasUnread(true);
    }
    prevCountRef.current = lastKeyCount;
  }, [displayUtterances]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSendTyped({ text: trimmed, final: true, source: "typed" });
    setText("");
    scrollToBottom(false);
  };

  const showFallbackBanner =
    showVoiceBanner && (resolvedStatus === "unsupported" || resolvedStatus === "denied");

  return (
    <div
      data-slot="transcript-panel"
      className={`card-chunky-sm relative flex flex-col bg-surface overflow-hidden ${
        compact ? "h-full" : "h-[360px] lg:h-[440px]"
      }`}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b-2 border-line/15 bg-canvas shrink-0">
        <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-ink">
          <ChatIcon className="w-4 h-4 text-grape" />
          {UI_STRINGS.slots.transcriptTitle}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
            resolvedStatus === "listening"
              ? "bg-error-soft text-error-dark border-error/40"
              : resolvedStatus === "unsupported" || resolvedStatus === "denied"
                ? "bg-warn-soft text-warn-dark border-warn/40"
                : "bg-grape-soft text-grape border-grape/20"
          }`}
        >
          {resolvedStatus === "listening" ? (
            <span className="w-1.5 h-1.5 rounded-full bg-error animate-pulse" aria-hidden="true" />
          ) : null}
          {resolvedStatus === "listening"
            ? "Live mic"
            : resolvedStatus === "unsupported" || resolvedStatus === "denied"
              ? "Typed mode"
              : "Voice + type"}
        </span>
      </div>

      {showFallbackBanner ? (
        <div
          role="status"
          className="px-3 py-2 bg-warn-soft border-b-2 border-warn/35 text-xs font-semibold text-warn-dark shrink-0"
        >
          {resolvedStatus === "denied" ? "Mic blocked — " : ""}
          Voice works best in Chrome. You can type instead.
        </div>
      ) : null}

      <div className="relative flex-1 min-h-0">
        <div
          ref={listRef}
          onScroll={handleScroll}
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          className="h-full overflow-y-auto p-3 space-y-2"
        >
          {displayUtterances.length === 0 ? (
            <p className="text-xs text-ink-muted text-center py-6">
              {UI_STRINGS.slots.transcriptEmpty}
            </p>
          ) : (
            displayUtterances.map((u) => {
              const isDescriber = u.role === "describer";
              return (
                <div
                  key={u.id}
                  className={`rounded-xl px-3 py-2 text-sm border-2 ${
                    u.final
                      ? isDescriber
                        ? "bg-describer-soft border-describer/35 text-ink"
                        : "bg-builder-soft border-builder/35 text-ink"
                      : "bg-slate-100 border-slate-300/80 text-ink-muted italic"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide ${
                        u.final
                          ? isDescriber
                            ? "text-describer-dark"
                            : "text-builder-dark"
                          : "text-slate-500"
                      }`}
                    >
                      {isDescriber ? UI_STRINGS.roles.describer : UI_STRINGS.roles.builder}
                      {!u.final ? " · listening…" : u.source === "typed" ? " · typed" : ""}
                    </span>
                    {u.final ? (
                      <span className="text-[10px] font-semibold text-ink-muted tabular-nums">
                        {formatElapsed(u.t)}
                      </span>
                    ) : null}
                  </div>
                  <p className="break-words">{u.text}</p>
                </div>
              );
            })
          )}
        </div>

        {isPausedScroll ? (
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="absolute bottom-2 left-1/2 -translate-x-1/2 min-h-[44px] px-4 rounded-full bg-ink text-white text-xs font-display font-bold border-2 border-surface shadow-chunky-sm hover:brightness-110 whitespace-nowrap"
          >
            {hasUnread ? "New messages — Jump to latest ↓" : "Jump to latest ↓"}
          </button>
        ) : null}
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-2 border-t-2 border-line/15 flex gap-2 bg-canvas shrink-0"
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          maxLength={500}
          placeholder={UI_STRINGS.slots.typePlaceholder}
          aria-label={`Type message as ${role}`}
          className="input-chunky flex-1 min-w-0 min-h-[44px] py-1.5 text-sm"
        />
        <button
          type="submit"
          disabled={disabled || !text.trim()}
          className={`min-h-[44px] min-w-[44px] px-4 ${
            role === "describer" ? "btn-describer" : "btn-builder"
          }`}
        >
          {UI_STRINGS.slots.send}
        </button>
      </form>
    </div>
  );
}
