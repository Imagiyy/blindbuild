import { useEffect, useState } from "react";
import { useVoiceLink, type VoiceStatus } from "./useVoiceLink.js";

const STORAGE_KEY = "bb_voice_enabled";

function readEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "0";
  } catch {
    return true;
  }
}

const STATUS_TEXT: Record<VoiceStatus, string> = {
  off: "Voice off",
  waiting: "Voice: waiting",
  requesting: "Allow the mic…",
  connecting: "Connecting voice…",
  connected: "Voice on",
  reconnecting: "Voice: reconnecting",
  failed: "Voice failed",
  denied: "Mic blocked",
  unsupported: "No voice here",
};

const STATUS_DOT: Record<VoiceStatus, string> = {
  off: "bg-slate-300",
  waiting: "bg-slate-300",
  requesting: "bg-sunny",
  connecting: "bg-sunny",
  connected: "bg-success",
  reconnecting: "bg-sunny",
  failed: "bg-error",
  denied: "bg-error",
  unsupported: "bg-slate-300",
};

const STATUS_HELP: Partial<Record<VoiceStatus, string>> = {
  failed:
    "Couldn't connect the voice call (strict network?). Use a phone call instead and keep playing.",
  denied: "Allow the microphone in the browser's address bar, then reload.",
  unsupported: "This browser can't do voice calls. Use a phone call, or play in the same room.",
};

export interface VoiceControlProps {
  selfId: string | null;
  partnerId: string | null;
  partnerName?: string;
  partnerConnected: boolean;
  compact?: boolean;
}

/**
 * Header chip for the in-game voice call: status, partner-speaking pulse, mute, and an on/off switch.
 * "Same room? Turn voice off" avoids echo when both players sit together.
 */
export function VoiceControl({
  selfId,
  partnerId,
  partnerName,
  partnerConnected,
  compact = false,
}: VoiceControlProps) {
  const [enabled, setEnabled] = useState(readEnabled);
  const voice = useVoiceLink({ enabled, selfId, partnerId, partnerConnected });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }, [enabled]);

  const label =
    voice.status === "connected" && partnerName
      ? `Talking with ${partnerName}`
      : STATUS_TEXT[voice.status];
  const help =
    STATUS_HELP[voice.status] ??
    (enabled
      ? "Voice call with your partner. Wear headphones to stop echo. Sitting together? Turn it off."
      : "Voice is off: talk face to face or on a phone call.");

  return (
    <div className="flex items-center gap-1.5" data-testid="voice-control">
      <button
        type="button"
        onClick={() => setEnabled((v) => !v)}
        aria-pressed={enabled}
        title={help}
        className="min-h-[44px] px-2.5 rounded-xl border-[2.5px] border-line bg-canvas hover:bg-surface font-display font-semibold text-xs sm:text-sm text-ink flex items-center gap-1.5"
      >
        <span className="relative inline-flex w-2.5 h-2.5">
          {voice.partnerSpeaking && voice.status === "connected" ? (
            <span className="absolute inset-0 rounded-full bg-success animate-ping opacity-75" />
          ) : null}
          <span
            className={`relative inline-block w-2.5 h-2.5 rounded-full border border-line ${STATUS_DOT[voice.status]}`}
          />
        </span>
        <span className={compact ? "hidden lg:inline" : "hidden sm:inline"}>{label}</span>
        <span className={compact ? "lg:hidden" : "sm:hidden"} aria-hidden>
          🎧
        </span>
      </button>

      {enabled && (voice.status === "connected" || voice.status === "connecting") ? (
        <button
          type="button"
          onClick={voice.toggleMute}
          aria-pressed={voice.muted}
          title={voice.muted ? "Unmute your mic" : "Mute your mic"}
          className={`min-h-[44px] min-w-[44px] px-2 rounded-xl border-[2.5px] border-line font-display font-bold text-xs ${
            voice.muted ? "bg-error-soft text-error" : "bg-canvas text-ink hover:bg-surface"
          }`}
        >
          {voice.muted ? "Muted" : "Mute"}
        </button>
      ) : null}

      {voice.needsAudioUnlock ? (
        <button
          type="button"
          onClick={voice.unlockAudio}
          className="min-h-[44px] px-2.5 rounded-xl border-[2.5px] border-line bg-sunny text-ink font-display font-bold text-xs animate-pulse"
        >
          Tap to hear partner
        </button>
      ) : null}
    </div>
  );
}
