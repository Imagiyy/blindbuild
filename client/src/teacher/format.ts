export function formatClockMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatShortTimestamp(timestampMs: number): string {
  const date = new Date(timestampMs);
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDurationSec(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function scoreToneClass(score: number | null): string {
  if (score === null) return "bg-slate-100 text-ink-muted border-slate-300";
  if (score >= 85) return "bg-success-soft text-success-dark border-success";
  if (score >= 65) return "bg-sunny-soft text-ink border-sunny-dark";
  if (score >= 40) return "bg-describer-soft text-describer-dark border-describer";
  return "bg-error-soft text-error-dark border-error";
}
