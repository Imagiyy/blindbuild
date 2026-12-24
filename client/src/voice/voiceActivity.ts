/**
 * Tiny shared record of when the PARTNER was audibly speaking over the voice call.
 *
 * Used as an echo guard: with open mic and no headphones, the partner's voice comes out of the
 * speaker and Web Speech would transcribe it as OUR words, poisoning the debrief quotes.
 */

interface Sample {
  t: number;
  speaking: boolean;
}

const WINDOW_MS = 15_000;
let samples: Sample[] = [];

export function recordPartnerLevel(speaking: boolean, now = Date.now()): void {
  samples.push({ t: now, speaking });
  const cutoff = now - WINDOW_MS;
  if (samples.length > 0 && samples[0]!.t < cutoff) {
    samples = samples.filter((s) => s.t >= cutoff);
  }
}

export function clearPartnerLevels(): void {
  samples = [];
}

/** Share (0..1) of samples in [now - windowMs, now] where the partner was speaking. 0 if no voice call. */
export function partnerSpeechShare(windowMs: number, now = Date.now()): number {
  const from = now - windowMs;
  let total = 0;
  let speaking = 0;
  for (const s of samples) {
    if (s.t < from || s.t > now) continue;
    total += 1;
    if (s.speaking) speaking += 1;
  }
  return total === 0 ? 0 : speaking / total;
}

/** Open-mic results are treated as echo when the partner talked for most of the utterance. */
export const ECHO_SHARE_THRESHOLD = 0.6;

export function looksLikePartnerEcho(utteranceMs: number, now = Date.now()): boolean {
  const windowMs = Math.min(8_000, Math.max(1_500, utteranceMs));
  return partnerSpeechShare(windowMs, now) >= ECHO_SHARE_THRESHOLD;
}
