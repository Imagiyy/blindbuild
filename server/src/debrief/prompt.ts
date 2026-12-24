import type { BuildError, Evidence, Level } from "@bb/shared";
import type { DebriefInput } from "../game/debriefAdapter.js";

export const DEBRIEF_JSON_SCHEMA = JSON.stringify({
  headline: "string (<=160 chars, light kind joke about how the two rooms differ)",
  praise: ["string (1-2 lines quoting or naming what went well, <=160 chars each)"],
  items: [
    {
      errorId: "string (exact id from input errors)",
      said: 'string (verbatim substring of a quote in that error\'s evidence, or "")',
      whatHappened: "string (<=160 chars, what the partner built)",
      tryInstead: "string (<=160 chars, better English phrase)",
      why: "string (<=160 chars, one short sentence)",
      viHint: "string (optional <=160 chars, Vietnamese gloss of tryInstead)",
    },
  ],
  overallTip: "string (<=160 chars, one practical tip for next round)",
});

export function buildSystemPrompt(level: Level, viHints: boolean): string {
  const viRule = viHints
    ? "Add a short Vietnamese gloss in viHint for each tryInstead."
    : "Omit viHint.";

  return [
    `You are the coach in Blind Build, a speaking game for English learners at CEFR level ${level}.`,
    "One player described a room; their partner built it without seeing it.",
    "You receive JSON: the scoring errors (computed by code, always correct) and, for each error,",
    "verbatim quotes from the conversation plus a suggested rule tip.",
    "",
    `Write the debrief as JSON matching this schema: ${DEBRIEF_JSON_SCHEMA}.`,
    "Rules:",
    '- Use ONLY quotes that appear in the evidence. Copy them exactly. If an error has no quote, set "said" to "".',
    "- Do not re-judge correctness. The errors are facts.",
    "- Each item: what was said -> what the partner did -> a better phrase to try -> why (one short sentence).",
    `- Plain words for level ${level}. Max 160 characters per field.`,
    "- 1-2 praise lines quoting something that worked (an error-free object that was clearly described).",
    "- The headline is a light, kind joke about how the two rooms differ. Never mock anyone's English.",
    `- ${viRule}`,
    "Return JSON only.",
  ].join("\n");
}

function selectTopErrors(errors: readonly BuildError[], max = 4): BuildError[] {
  return [...errors].sort((a, b) => b.severity - a.severity).slice(0, max);
}

export function buildUserPayload(input: DebriefInput, retryNote?: string): string {
  const topErrors = selectTopErrors(input.score.errors, 4);
  const topIds = new Set(topErrors.map((err) => err.id));
  const evidenceByError = new Map<string, Evidence>(
    input.evidence.filter((ev) => topIds.has(ev.errorId)).map((ev) => [ev.errorId, ev]),
  );

  const payload = {
    level: input.level,
    describerName: input.describerName,
    builderName: input.builderName,
    viHints: input.viHints,
    vocabFocus: input.vocabFocus,
    score: {
      total: input.score.total,
      positionScore: input.score.positionScore,
      relationScore: input.score.relationScore,
      stars: input.score.stars,
      exactObjectCount: input.score.perObject.filter((obj) => obj.score >= 0.99).length,
      totalObjectCount: input.score.perObject.length,
      exactObjectIds: input.score.perObject
        .filter((obj) => obj.score >= 0.99)
        .map((obj) => obj.instanceId),
    },
    errors: topErrors.map((err) => ({
      errorId: err.id,
      type: err.type,
      instanceId: err.instanceId,
      reference: err.reference,
      expected: err.expected,
      actual: err.actual,
      severity: err.severity,
      evidence: evidenceByError.get(err.id) ?? {
        errorId: err.id,
        quotes: [],
        phrasesFound: [],
      },
    })),
    ...(retryNote ? { retryInstruction: retryNote } : {}),
  };

  return JSON.stringify(payload);
}
