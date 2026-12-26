import { CATALOG, FIXTURE_LABELS, FIXTURE_SYNONYMS } from "../catalog.js";
import { ATTRIBUTION_CONFIG } from "../scoring/config.js";
import type {
  BuildError,
  Evidence,
  MoveEvent,
  ObjectKind,
  Placement,
  Scene,
  ScoreResult,
  Utterance,
} from "../types.js";
import { fuzzyMentions } from "./fuzzy.js";
import { COLOR_WORDS, findSpatialPhrases, selectRuleTip } from "./lexicon.js";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termToRegex(term: string): RegExp {
  const cleaned = term.trim().toLowerCase();
  const escaped = escapeRegex(cleaned);
  // Simple plural handling: allow optional s/es on the last word
  const pluralPattern =
    cleaned.endsWith("y") && cleaned.length > 2
      ? `${escapeRegex(cleaned.slice(0, -1))}(y|ies)`
      : `${escaped}(s|es)?`;
  return new RegExp(`\\b${pluralPattern}\\b`, "i");
}

/** 1 = the object is named exactly, 0.5 = only a likely mis-hearing of it, 0 = not mentioned. */
function mentionStrength(text: string, terms: string[]): number {
  const usable = terms.filter((term) => term.trim().length > 0);
  if (usable.some((term) => termToRegex(term).test(text))) return 1;
  // Speech recognition slips ("lamb" for lamp, "bet" for bed): conservative fuzzy matching,
  // weighted lower so an exact mention always beats a near-miss said closer in time.
  return usable.some((term) => fuzzyMentions(text, term)) ? 0.5 : 0;
}

function getObjectTerms(
  placement: Placement | undefined,
  fallbackKind: string | undefined,
  catalog: Record<string, ObjectKind>,
): { label: string; terms: string[] } {
  const kind = placement?.kind ?? fallbackKind ?? "";
  const def = catalog[kind];
  if (!def) {
    const label = kind.replace(/_/g, " ") || "object";
    return { label, terms: [label] };
  }
  return {
    label: def.label,
    terms: [def.label, def.kind.replace(/_/g, " "), ...def.synonyms],
  };
}

function getReferenceTerms(
  referenceLabel: string | undefined,
  catalog: Record<string, ObjectKind>,
): string[] {
  if (!referenceLabel) return [];
  const lower = referenceLabel.toLowerCase();
  const terms = [referenceLabel];

  for (const [kind, label] of Object.entries(FIXTURE_LABELS)) {
    if (label.toLowerCase() === lower) {
      terms.push(...FIXTURE_SYNONYMS[kind as keyof typeof FIXTURE_SYNONYMS]);
    }
  }

  for (const def of Object.values(catalog)) {
    if (def.label.toLowerCase() === lower || def.kind.replace(/_/g, " ").toLowerCase() === lower) {
      terms.push(...def.synonyms);
    }
  }

  return terms;
}

function findLastMoveTime(
  error: BuildError,
  score: ScoreResult,
  moves: MoveEvent[],
): number | undefined {
  if (error.type === "missing") return undefined;

  const perObj = score.perObject.find((p) => p.instanceId === error.instanceId);
  const moveInstanceId = perObj?.matchedTo ?? error.instanceId;

  let latest: number | undefined;
  for (const move of moves) {
    if (move.instanceId !== moveInstanceId) continue;
    if (latest === undefined || move.t > latest) {
      latest = move.t;
    }
  }
  return latest ?? error.lastMoveT;
}

function extractKindFromMoves(instanceId: string, moves: MoveEvent[]): string | undefined {
  for (let i = moves.length - 1; i >= 0; i--) {
    const move = moves[i];
    if (move && move.instanceId === instanceId && move.placement) {
      return move.placement.kind;
    }
  }
  return undefined;
}

/**
 * Links deterministic scoring errors to the most relevant transcript quotes
 * and attaches lexicon-based rule tips (BUILD_BRIEF §9.6).
 * Pure function; never mutates `score`.
 */
export function attribute(
  scene: Scene,
  score: ScoreResult,
  utterances: Utterance[],
  moves: MoveEvent[],
  catalog: Record<string, ObjectKind> = CATALOG,
): Evidence[] {
  const finalUtterances = utterances.filter((u) => u.final && u.text.trim().length > 0);
  const targetById = new Map<string, Placement>(scene.target.map((p) => [p.id, p]));
  const { windowBeforeMs, windowAfterMs, maxQuotes, weights } = ATTRIBUTION_CONFIG;

  return score.errors.map((error): Evidence => {
    const targetPlacement = targetById.get(error.instanceId);
    const extraKind = targetPlacement ? undefined : extractKindFromMoves(error.instanceId, moves);
    const { label: objectLabel, terms: objectTerms } = getObjectTerms(
      targetPlacement,
      extraKind,
      catalog,
    );
    const refTerms = getReferenceTerms(error.reference, catalog);
    const lastMoveT = findLastMoveTime(error, score, moves);

    const scoredCandidates: {
      utterance: Utterance;
      score: number;
      timeDist: number;
      mentionsObject: boolean;
      mentionsRef: boolean;
      phrases: string[];
    }[] = [];

    for (const u of finalUtterances) {
      const objectStrength = mentionStrength(u.text, objectTerms);
      const refStrength = refTerms.length > 0 ? mentionStrength(u.text, refTerms) : 0;
      const mentionsObject = objectStrength > 0;
      const mentionsRef = refStrength > 0;
      const inWindow =
        lastMoveT !== undefined &&
        u.role === "describer" &&
        u.t >= lastMoveT - windowBeforeMs &&
        u.t <= lastMoveT + windowAfterMs;

      if (!inWindow && !mentionsObject && !mentionsRef) continue;

      const phrases = findSpatialPhrases(u.text);
      const timeDist =
        lastMoveT !== undefined ? Math.abs(lastMoveT - u.t) : Number.POSITIVE_INFINITY;
      const proximityScore =
        lastMoveT !== undefined
          ? Math.max(0, Math.floor((windowBeforeMs - timeDist) / weights.proximityStepMs))
          : 0;

      let candidateScore = proximityScore;
      candidateScore += weights.objectMention * objectStrength;
      candidateScore += weights.referenceMention * refStrength;
      if (phrases.length > 0) candidateScore += weights.spatialPhrase;

      scoredCandidates.push({
        utterance: u,
        score: candidateScore,
        timeDist,
        mentionsObject,
        mentionsRef,
        phrases,
      });
    }

    scoredCandidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.timeDist !== b.timeDist) return a.timeDist - b.timeDist;
      if (b.utterance.t !== a.utterance.t) return b.utterance.t - a.utterance.t;
      return a.utterance.id.localeCompare(b.utterance.id);
    });

    const top = scoredCandidates.slice(0, maxQuotes);
    const quotes: Evidence["quotes"] = top.map((c) => ({
      utteranceId: c.utterance.id,
      text: c.utterance.text,
      t: c.utterance.t,
      role: c.utterance.role,
    }));

    const phrasesFound: string[] = [];
    const seenPhrases = new Set<string>();
    for (const c of top) {
      for (const phrase of c.phrases) {
        if (!seenPhrases.has(phrase)) {
          seenPhrases.add(phrase);
          phrasesFound.push(phrase);
        }
      }
    }

    const combinedText = quotes.map((q) => q.text).join(" ");
    const hasReferenceMention = top.some((c) => c.mentionsRef);
    const hasColorMention = COLOR_WORDS.some((color) => termToRegex(color).test(combinedText));

    const ruleTip = selectRuleTip(combinedText, {
      error,
      objectLabel,
      expectedColor: targetPlacement?.color,
      hasReferenceMention,
      hasColorMention,
      quoteCount: quotes.length,
    });

    return {
      errorId: error.id,
      quotes,
      phrasesFound,
      ...(ruleTip ? { ruleTip } : {}),
    };
  });
}
