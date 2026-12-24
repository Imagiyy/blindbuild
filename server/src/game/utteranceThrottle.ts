export const INTERIM_MAX_PER_SECOND = 4;
export const INTERIM_WINDOW_MS = 1000;

export interface ThrottleResult {
  allowed: boolean;
  nextTimestamps: number[];
}

export function shouldAllowInterim(
  timestamps: readonly number[],
  now: number,
  maxPerWindow = INTERIM_MAX_PER_SECOND,
  windowMs = INTERIM_WINDOW_MS,
): ThrottleResult {
  const cutoff = now - windowMs;
  const recent = timestamps.filter((t) => t > cutoff);
  if (recent.length >= maxPerWindow) {
    return { allowed: false, nextTimestamps: recent };
  }
  recent.push(now);
  return { allowed: true, nextTimestamps: recent };
}
