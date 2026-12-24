import {
  DebriefSchema,
  type BuildError,
  type Debrief,
  type DebriefItem,
  type Evidence,
  type Level,
} from "@bb/shared";
import { z } from "zod";
import type { DebriefInput } from "../game/debriefAdapter.js";

export const MAX_DEBRIEF_FIELD_CHARS = 160;
export const MAX_DEBRIEF_ITEMS = 4;
export const MAX_PRAISE_LINES = 2;

const RawDebriefItemSchema = z.object({
  errorId: z.string().min(1),
  said: z.string(),
  whatHappened: z.string(),
  tryInstead: z.string(),
  why: z.string(),
  viHint: z.string().optional(),
});

export const RawLlmDebriefSchema = z.object({
  headline: z.string(),
  praise: z.array(z.string()),
  items: z.array(RawDebriefItemSchema),
  overallTip: z.string(),
  source: z.enum(["llm", "template"]).optional(),
});

const A2_JARGON_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\bprepositions\b/gi, "place words"],
  [/\bpreposition\b/gi, "place word"],
  [/\badjectives\b/gi, "describing words"],
  [/\badjective\b/gi, "describing word"],
  [/\bspatial references\b/gi, "anchor objects"],
  [/\bspatial reference\b/gi, "anchor object"],
  [/\bspatial phrases\b/gi, "place words"],
  [/\bspatial phrase\b/gi, "place word"],
  [/\borientations\b/gi, "directions"],
  [/\borientation\b/gi, "direction"],
  [/\bmodifiers\b/gi, "extra details"],
  [/\bmodifier\b/gi, "extra detail"],
  [/\bpronouns\b/gi, "words like it or they"],
  [/\bpronoun\b/gi, "word like it"],
  [/\bimperatives\b/gi, "clear commands"],
  [/\bimperative\b/gi, "clear command"],
  [/\bclauses\b/gi, "short sentences"],
  [/\bclause\b/gi, "short sentence"],
];

function matchCase(source: string, replacement: string): string {
  const first = source[0];
  if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
    return `${replacement.charAt(0).toUpperCase()}${replacement.slice(1)}`;
  }
  return replacement;
}

export function sanitizeLevelJargon(text: string, level: Level): string {
  if (level !== "A2") return text;
  let cleaned = text;
  for (const [pattern, replacement] of A2_JARGON_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, (match) => matchCase(match, replacement));
  }
  return cleaned;
}

export function hasDisallowedA2Jargon(text: string): boolean {
  return A2_JARGON_REPLACEMENTS.some(([pattern]) => {
    const flags = pattern.flags.replace("g", "");
    return new RegExp(pattern.source, flags).test(text);
  });
}

export function clampField(text: string, maxChars = MAX_DEBRIEF_FIELD_CHARS): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxChars) return normalized;
  const sliced = normalized.slice(0, maxChars - 1).trimEnd();
  return `${sliced}…`;
}

/**
 * Truncates a quote WITHOUT appending an ellipsis so it remains a strict verbatim substring
 * of the original evidence quote.
 */
export function clampVerbatimQuote(quote: string, maxChars = MAX_DEBRIEF_FIELD_CHARS): string {
  const trimmed = quote.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const sliced = trimmed.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(" ");
  if (lastSpace > maxChars * 0.6) {
    return sliced.slice(0, lastSpace).trimEnd();
  }
  return sliced.trimEnd();
}

export function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as unknown;
    }
    throw new Error("Response did not contain valid JSON");
  }
}

function resolveVerbatimSaid(said: string, evidence: Evidence | undefined): string {
  const validQuotes = (evidence?.quotes ?? []).map((q) => q.text).filter((t) => t.length > 0);
  const trimmed = said.trim();
  if (trimmed === "") return "";

  const matchedQuote = validQuotes.find((quote) => quote.includes(trimmed));
  if (matchedQuote) {
    return clampVerbatimQuote(trimmed);
  }

  const bestQuote = validQuotes[0];
  return bestQuote ? clampVerbatimQuote(bestQuote) : "";
}

export function validateAndNormalizeDebrief(
  raw: unknown,
  input: DebriefInput,
  source: "llm" | "template",
): Debrief {
  const parsed = RawLlmDebriefSchema.parse(raw);

  const errorById = new Map<string, BuildError>(input.score.errors.map((err) => [err.id, err]));
  const evidenceByError = new Map<string, Evidence>(input.evidence.map((ev) => [ev.errorId, ev]));

  const seenErrorIds = new Set<string>();
  const validEntries: { item: z.infer<typeof RawDebriefItemSchema>; severity: 1 | 2 | 3 }[] = [];

  for (const item of parsed.items) {
    if (seenErrorIds.has(item.errorId)) continue;
    const error = errorById.get(item.errorId);
    if (!error) continue;
    seenErrorIds.add(item.errorId);
    validEntries.push({ item, severity: error.severity });
  }

  validEntries.sort((a, b) => b.severity - a.severity);

  const items: DebriefItem[] = validEntries.slice(0, MAX_DEBRIEF_ITEMS).map(({ item }) => {
    const evidence = evidenceByError.get(item.errorId);
    const cleanItem: DebriefItem = {
      errorId: item.errorId,
      said: resolveVerbatimSaid(item.said, evidence),
      whatHappened: clampField(sanitizeLevelJargon(item.whatHappened, input.level)),
      tryInstead: clampField(sanitizeLevelJargon(item.tryInstead, input.level)),
      why: clampField(sanitizeLevelJargon(item.why, input.level)),
    };

    if (input.viHints && item.viHint && item.viHint.trim().length > 0) {
      cleanItem.viHint = clampField(sanitizeLevelJargon(item.viHint, input.level));
    }

    return cleanItem;
  });

  const normalized: Debrief = {
    headline: clampField(sanitizeLevelJargon(parsed.headline, input.level)),
    praise: parsed.praise
      .map((line) => clampField(sanitizeLevelJargon(line, input.level)))
      .filter((line) => line.length > 0)
      .slice(0, MAX_PRAISE_LINES),
    items,
    overallTip: clampField(sanitizeLevelJargon(parsed.overallTip, input.level)),
    source,
  };

  return DebriefSchema.parse(normalized);
}
