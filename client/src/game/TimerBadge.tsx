import { useEffect, useState } from "react";
import { UI_STRINGS } from "../i18n.js";
import { ClockBadgeIcon } from "./Icons.js";

interface TimerBadgeProps {
  remainingSec: number | null;
  paused?: boolean;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function TimerBadge({ remainingSec, paused = false }: TimerBadgeProps) {
  const [announcement, setAnnouncement] = useState("");

  useEffect(() => {
    if (remainingSec === 30) {
      setAnnouncement(UI_STRINGS.timer.announce30);
    } else if (remainingSec === 10) {
      setAnnouncement(UI_STRINGS.timer.announce10);
    }
  }, [remainingSec]);

  if (remainingSec === null) return null;

  const isDanger = remainingSec <= 30;
  const formatted = formatClock(remainingSec);

  return (
    <>
      <div
        role="timer"
        aria-label={UI_STRINGS.timer.remaining(formatted)}
        className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-4 rounded-xl border-[2.5px] border-line font-display font-bold text-base sm:text-lg tabular-nums shadow-chunky-pressed ${
          paused
            ? "bg-warn-soft text-warn-dark"
            : isDanger
              ? "bg-error text-white animate-timer-pulse"
              : "bg-surface text-ink"
        }`}
      >
        <ClockBadgeIcon className="w-5 h-5" />
        <span>{paused ? UI_STRINGS.timer.paused : formatted}</span>
      </div>
      {/* Screen reader polite/assertive milestones strictly at 30s and 10s */}
      <span className="sr-only" aria-live="assertive" aria-atomic="true">
        {announcement}
      </span>
    </>
  );
}
