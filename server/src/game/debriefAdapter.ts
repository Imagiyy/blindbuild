import {
  DebriefSchema,
  type Debrief,
  type DebriefItem,
  type Evidence,
  type Level,
  type ScoreResult,
} from "@bb/shared";

export interface DebriefInput {
  score: ScoreResult;
  evidence: Evidence[];
  vocabFocus: string[];
  level: Level;
  describerName: string;
  builderName: string;
  viHints: boolean;
}

export type DebriefProvider = (input: DebriefInput) => Promise<unknown>;

export const DEFAULT_DEBRIEF_TIMEOUT_MS = 8000;
const MAX_FIELD_CHARS = 160;
const MAX_DEBRIEF_ITEMS = 4;

function clampText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_FIELD_CHARS) return trimmed;
  return `${trimmed.slice(0, MAX_FIELD_CHARS - 1)}…`;
}

function defaultHeadline(score: ScoreResult): string {
  if (score.total >= 95) return "Basically twins! Incredible teamwork.";
  if (score.total >= 80) return "Almost the exact same room!";
  if (score.total >= 55) return "Same neighborhood, slightly different floor plan!";
  return "Two very creative versions of the same room!";
}

function buildTemplateDebrief(input: DebriefInput): Debrief {
  const evidenceByError = new Map(input.evidence.map((e) => [e.errorId, e]));
  const sortedErrors = [...input.score.errors]
    .sort((a, b) => b.severity - a.severity)
    .slice(0, MAX_DEBRIEF_ITEMS);

  const items: DebriefItem[] = sortedErrors.map((err) => {
    const ev = evidenceByError.get(err.id);
    const quote = ev?.quotes[0]?.text ?? "";
    const tryInstead = ev?.ruleTip?.suggestion ?? err.expected;
    const why =
      ev?.ruleTip?.why ??
      (input.level === "A2"
        ? "Clear place words help your partner pick the right spot."
        : "Using an anchor and direction removes guesswork.");

    const label = err.instanceId.replace(/_\d+$/, "").replaceAll("_", " ");
    const whatHappened =
      err.type === "wrong_color"
        ? `${input.builderName} picked the ${err.actual} instead of the ${err.expected}.`
        : `${input.builderName} placed ${label} ${err.actual}, expected ${err.expected}.`;

    return {
      errorId: err.id,
      said: clampText(quote),
      whatHappened: clampText(whatHappened),
      tryInstead: clampText(tryInstead),
      why: clampText(why),
    };
  });

  const correctCount = input.score.perObject.filter((o) => o.score >= 0.99).length;
  const praise =
    correctCount > 0
      ? [clampText(`Great teamwork — ${correctCount} object(s) landed right on target!`)]
      : [clampText(`Solid round, ${input.describerName} and ${input.builderName}!`)];

  const overallTip =
    input.vocabFocus.length > 0
      ? clampText(`Next round, try using: ${input.vocabFocus.slice(0, 3).join(", ")}.`)
      : "Anchor each item to a door, window, or piece of furniture.";

  return {
    headline: clampText(defaultHeadline(input.score)),
    praise,
    items,
    overallTip,
    source: "template",
  };
}

function sanitizeDebrief(candidate: Debrief, input: DebriefInput): Debrief {
  const evidenceByError = new Map(input.evidence.map((e) => [e.errorId, e]));
  const items = candidate.items.slice(0, MAX_DEBRIEF_ITEMS).map((item) => {
    const ev = evidenceByError.get(item.errorId);
    const validQuotes = ev?.quotes.map((q) => q.text) ?? [];
    const saidIsVerbatim =
      item.said === "" || validQuotes.some((quote) => quote.includes(item.said));
    const safeSaid = saidIsVerbatim ? item.said : (validQuotes[0] ?? "");

    const cleanItem: DebriefItem = {
      errorId: item.errorId,
      said: clampText(safeSaid),
      whatHappened: clampText(item.whatHappened),
      tryInstead: clampText(item.tryInstead),
      why: clampText(item.why),
    };
    if (item.viHint) {
      cleanItem.viHint = clampText(item.viHint);
    }
    return cleanItem;
  });

  return {
    headline: clampText(candidate.headline),
    praise: candidate.praise.slice(0, 2).map(clampText),
    items,
    overallTip: clampText(candidate.overallTip),
    source: candidate.source,
  };
}

/**
 * Generates a validated Debrief with an 8s timeout and deterministic template fallback.
 * `createBlindBuildServer` wires Lane D's `generateDebrief` provider by default.
 */
export async function generateDebriefWithFallback(
  input: DebriefInput,
  provider?: DebriefProvider,
  timeoutMs = DEFAULT_DEBRIEF_TIMEOUT_MS,
): Promise<Debrief> {
  if (!provider) {
    return buildTemplateDebrief(input);
  }

  let timer: NodeJS.Timeout | undefined;
  try {
    const raw = await Promise.race<unknown>([
      provider(input),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Debrief generation timed out")), timeoutMs);
        timer.unref?.();
      }),
    ]);

    const parsed = DebriefSchema.safeParse(raw);
    if (!parsed.success) {
      return buildTemplateDebrief(input);
    }
    return sanitizeDebrief(parsed.data, input);
  } catch {
    return buildTemplateDebrief(input);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export { buildTemplateDebrief };
