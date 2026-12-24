import type { ChatUtterancePayload, Role } from "@bb/shared";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { MicIcon } from "../game/Icons.js";
import { clearSharedSpeechOwner, updateSharedSpeechStatus } from "./speechStatus.js";
import type { SpeechController, SpeechStatus } from "./speechTypes.js";
import { useSpeech } from "./useSpeech.js";
import { looksLikePartnerEcho } from "../voice/voiceActivity.js";

export interface MicButtonProps {
  role: Role;
  disabled?: boolean;
  onSendUtterance?: (payload: ChatUtterancePayload) => void;
  speech?: SpeechController;
  onLocalInterim?: (text: string) => void;
  onStatusChange?: (status: SpeechStatus) => void;
}

function isEditableOrControlTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.dataset.pttButton === "true") return false;
  if (target.isContentEditable) return true;
  return Boolean(
    target.closest("input, textarea, select, [contenteditable='true'], button, a, [role='dialog']"),
  );
}

export function MicButton({
  role,
  disabled = false,
  onSendUtterance,
  speech: externalSpeech,
  onLocalInterim,
  onStatusChange,
}: MicButtonProps) {
  const ownerId = useId();
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [openMic, setOpenMic] = useState(false);
  const [pttHeld, setPttHeld] = useState(false);
  const activePointerRef = useRef<number | null>(null);
  const spaceHeldRef = useRef(false);

  const onSendRef = useRef(onSendUtterance);
  const onLocalInterimRef = useRef(onLocalInterim);
  onSendRef.current = onSendUtterance;
  onLocalInterimRef.current = onLocalInterim;

  // Echo guard (open mic only): drop results that were mostly the partner's voice from our speaker.
  // Push-to-talk is an explicit "this is me", so it is never filtered.
  const openMicRef = useRef(openMic);
  openMicRef.current = openMic;
  const utteranceStartRef = useRef<number | null>(null);

  const internalSpeech = useSpeech({
    enabled: !externalSpeech && !disabled,
    onFinal: (text, confidence) => {
      const startedAt = utteranceStartRef.current ?? Date.now() - 3_000;
      utteranceStartRef.current = null;
      onLocalInterimRef.current?.("");
      updateSharedSpeechStatus(ownerId, { localInterim: "", activeRole: role });
      if (openMicRef.current && looksLikePartnerEcho(Date.now() - startedAt)) {
        console.info("[speech] dropped likely echo of partner:", text);
        return;
      }
      onSendRef.current?.({
        text,
        final: true,
        source: "speech",
        ...(confidence !== undefined ? { confidence } : {}),
      });
    },
    onInterim: (text) => {
      if (utteranceStartRef.current === null) utteranceStartRef.current = Date.now();
      if (openMicRef.current && looksLikePartnerEcho(Date.now() - utteranceStartRef.current))
        return;
      onSendRef.current?.({ text, final: false, source: "speech" });
    },
  });

  const speech = externalSpeech ?? internalSpeech;
  const { status, isListening, isSupported, interim, start, stop } = speech;

  // Broadcast status + instant local interim text for TranscriptPanel.
  useEffect(() => {
    onStatusChange?.(status);
    onLocalInterimRef.current?.(interim);
    updateSharedSpeechStatus(ownerId, {
      status,
      localInterim: interim,
      activeRole: role,
    });
  }, [interim, onStatusChange, ownerId, role, status]);

  useEffect(() => {
    return () => {
      clearSharedSpeechOwner(ownerId);
    };
  }, [ownerId]);

  useEffect(() => {
    if (disabled || status === "unsupported" || status === "denied") {
      setOpenMic(false);
      setPttHeld(false);
      spaceHeldRef.current = false;
      activePointerRef.current = null;
    }
  }, [disabled, status]);

  const stopPtt = useCallback(() => {
    activePointerRef.current = null;
    spaceHeldRef.current = false;
    setPttHeld(false);
    if (!openMic) {
      stop();
    }
  }, [openMic, stop]);

  const startPtt = useCallback(() => {
    if (disabled || !isSupported || status === "denied" || openMic) return;
    setPttHeld(true);
    start();
  }, [disabled, isSupported, openMic, start, status]);

  const handleToggleOpenMic = () => {
    if (disabled || !isSupported || status === "denied") return;
    if (openMic) {
      setOpenMic(false);
      setPttHeld(false);
      stop();
    } else {
      setOpenMic(true);
      start();
    }
  };

  // Pointer push-to-talk release handled globally so sliding off the button still stops capture.
  useEffect(() => {
    if (!pttHeld) return;
    const onPointerUp = (e: PointerEvent) => {
      if (activePointerRef.current !== null && e.pointerId !== activePointerRef.current) return;
      stopPtt();
    };
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, [pttHeld, stopPtt]);

  // Global Space push-to-talk (ignores inputs/controls and hidden duplicate responsive mounts).
  useEffect(() => {
    if (disabled || !isSupported || status === "denied" || openMic) return;

    const isVisibleMount = () => {
      const el = buttonRef.current;
      return Boolean(el && el.getClientRects().length > 0);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!isVisibleMount()) return;
      if (isEditableOrControlTarget(e.target)) return;
      e.preventDefault();
      if (!spaceHeldRef.current) {
        spaceHeldRef.current = true;
        startPtt();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      if (!spaceHeldRef.current) return;
      e.preventDefault();
      stopPtt();
    };

    const onBlur = () => {
      if (spaceHeldRef.current) {
        stopPtt();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [disabled, isSupported, openMic, startPtt, status, stopPtt]);

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (disabled || !isSupported || status === "denied" || openMic) return;
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    startPtt();
  };

  const isUnavailable = status === "unsupported" || status === "denied";
  const activeListening = isListening || pttHeld || openMic;

  const pttColorClass =
    status === "denied"
      ? "bg-warn-soft text-warn-dark border-warn"
      : status === "unsupported"
        ? "bg-slate-200 text-ink-muted border-line/40"
        : role === "describer"
          ? "btn-describer"
          : "btn-builder";

  const mainLabel =
    status === "unsupported"
      ? "Voice unavailable"
      : status === "denied"
        ? "Mic blocked"
        : openMic
          ? "Mic open — tap Stop"
          : activeListening
            ? "Listening… release"
            : "Hold to talk";

  const helperText =
    status === "unsupported"
      ? "Use typed chat instead (works best in Chrome)."
      : status === "denied"
        ? "Allow mic permission in your browser, or type instead."
        : openMic
          ? "Open mic is on — tap Open mic to stop."
          : "Hold button or Spacebar to speak.";

  return (
    <div data-slot="mic-button" data-speech-status={status} className="flex flex-col gap-1.5">
      <div className="flex items-stretch gap-2">
        <button
          ref={buttonRef}
          type="button"
          data-ptt-button="true"
          disabled={disabled || isUnavailable}
          aria-pressed={activeListening}
          aria-label={mainLabel}
          onPointerDown={handlePointerDown}
          onClick={() => {
            if (openMic) {
              handleToggleOpenMic();
            }
          }}
          className={`relative flex-1 min-h-[48px] min-w-[44px] px-4 py-2 font-display font-semibold text-sm sm:text-base rounded-2xl border-[3px] shadow-chunky-sm inline-flex items-center justify-center gap-2 select-none touch-none-drag transition ${pttColorClass} ${
            activeListening && !isUnavailable ? "ring-4 ring-error/45" : ""
          } ${isUnavailable ? "cursor-not-allowed opacity-85" : "active:translate-y-[2px]"}`}
        >
          {activeListening && !isUnavailable ? (
            <span
              aria-hidden="true"
              className="absolute left-3 w-3 h-3 rounded-full bg-white animate-pulse"
            />
          ) : null}
          <MicIcon className="w-5 h-5 shrink-0" />
          <span className="truncate">{mainLabel}</span>
        </button>

        <button
          type="button"
          disabled={disabled || isUnavailable}
          aria-pressed={openMic}
          aria-label={openMic ? "Turn off open mic" : "Turn on open mic"}
          onClick={handleToggleOpenMic}
          className={`min-h-[48px] min-w-[44px] px-3 rounded-2xl border-[3px] border-line shadow-chunky-sm font-display font-bold text-xs whitespace-nowrap transition active:translate-y-[2px] disabled:opacity-50 disabled:cursor-not-allowed ${
            openMic ? "bg-error text-white" : "bg-surface text-ink hover:bg-sunny-soft"
          }`}
        >
          {openMic ? "Stop" : "Open mic"}
        </button>
      </div>

      <p
        aria-live="polite"
        className={`text-[11px] text-center font-medium ${
          status === "denied"
            ? "text-warn-dark"
            : speech.error
              ? "text-error-dark"
              : "text-ink-muted"
        }`}
      >
        {speech.error && status !== "denied" ? speech.error : helperText}
      </p>
    </div>
  );
}
