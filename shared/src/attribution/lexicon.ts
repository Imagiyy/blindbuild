import type { BuildError, Color, ErrorType, Evidence } from "../types.js";

export interface LexiconRule {
  id: string;
  label: string;
  pattern: RegExp;
  errorTypes: readonly ErrorType[];
  suggestion: (ctx: RuleContext) => string;
  why: (matchedPhrase: string, ctx: RuleContext) => string;
}

export interface RuleContext {
  error: BuildError;
  objectLabel: string;
  expectedColor?: Color;
  hasReferenceMention: boolean;
  hasColorMention: boolean;
  quoteCount: number;
}

export const COLOR_WORDS: readonly Color[] = [
  "red",
  "blue",
  "green",
  "yellow",
  "white",
  "black",
  "brown",
];

/** Multi-word phrases checked before single-word fallbacks so detection is specific. */
export const SPATIAL_PHRASE_PATTERNS: readonly RegExp[] = [
  /\bin front of\b/i,
  /\bon top of\b/i,
  /\bnext to\b/i,
  /\bclose to\b/i,
  /\bto the left of\b/i,
  /\bto the right of\b/i,
  /\bon the left\b/i,
  /\bon the right\b/i,
  /\b(my|your|his|her)\s+(left|right)\b/i,
  /\bin the corner\b/i,
  /\bover there\b/i,
  /\bbeside\b/i,
  /\bnear\b/i,
  /\baround\b/i,
  /\bsomewhere\b/i,
  /\bbetween\b/i,
  /\bopposite\b/i,
  /\bbehind\b/i,
  /\bunderneath\b/i,
  /\bunder\b/i,
  /\bbelow\b/i,
  /\babove\b/i,
  /\bfacing\b/i,
  /\bdiagonal\b/i,
  /\bfront\b/i,
  /\bback\b/i,
  /\bleft\b/i,
  /\bright\b/i,
  /\bby\b/i,
  /\bon\b/i,
];

function refPhrase(ctx: RuleContext, fallback = "window"): string {
  return ctx.error.reference ?? fallback;
}

/** The scorer knows the correct side ("left of the bed"), so coach the exact phrase, not "left or right". */
function correctSide(ctx: RuleContext): "left" | "right" | null {
  const m = /^(left|right) of\b/i.exec(ctx.error.expected.trim());
  return m ? (m[1]!.toLowerCase() as "left" | "right") : null;
}

/** Lexicon mapping heard spatial phrases to coaching rule tips (BUILD_BRIEF §9.6). */
export const SPATIAL_LEXICON: readonly LexiconRule[] = [
  {
    id: "perspective_ambiguous",
    label: "ambiguous left/right perspective",
    pattern: /\b(my|your|his|her)\s+(left|right)\b/i,
    errorTypes: ["wrong_side"],
    suggestion: (ctx) => {
      const side = correctSide(ctx);
      return side
        ? `on the ${side} side of the picture`
        : "on the left side of the picture / on the right side of the picture";
    },
    why: (phrase) => `"${phrase}" is ambiguous because both players share the picture's viewpoint`,
  },
  {
    id: "vague_side",
    label: "vague side phrase",
    pattern: /\b(beside|next to|close to|near|by)\b/i,
    errorTypes: ["wrong_side"],
    suggestion: (ctx) => {
      const side = correctSide(ctx);
      return side
        ? `to the ${side} of the ${refPhrase(ctx, "bed")}`
        : `to the left of / to the right of the ${refPhrase(ctx, "bed")}`;
    },
    why: (phrase) => `"${phrase}" doesn't say which side`,
  },
  {
    id: "vague_distance",
    label: "vague distance phrase",
    pattern: /\b(somewhere|around|over there|near)\b/i,
    errorTypes: ["wrong_position"],
    suggestion: (ctx) =>
      ctx.error.reference
        ? `two squares from the ${ctx.error.reference} or in the corner`
        : "in the corner",
    why: () => "vague distance — give an exact spot or corner",
  },
  {
    id: "bare_left_right",
    label: "left/right without a reference",
    pattern: /\b(left|right)\b/i,
    errorTypes: ["wrong_side", "wrong_position"],
    suggestion: (ctx) => `to the left/right of the ${refPhrase(ctx, "window")}`,
    why: () => "needs a reference point",
  },
  {
    id: "support_preposition",
    label: "place preposition mix-up",
    pattern: /\b(on top of|underneath|under|below|above|in front of|behind|on)\b/i,
    errorTypes: ["wrong_support", "wrong_depth"],
    suggestion: (ctx) => ctx.error.expected,
    why: () => "use the exact preposition for where the object sits",
  },
  {
    id: "unclear_depth",
    label: "front/back unclear",
    pattern: /\b(front|back|forward|backward|top|bottom)\b/i,
    errorTypes: ["wrong_depth"],
    suggestion: () => "near the door / by the back wall",
    why: () => "use fixtures as anchors",
  },
  {
    id: "facing_cue",
    label: "rotation or facing phrase",
    pattern: /\b(facing|turned|rotated|toward|towards|points?|pointing)\b/i,
    errorTypes: ["wrong_rotation"],
    suggestion: (ctx) => ctx.error.expected,
    why: () => "say clearly which wall or object it faces",
  },
];

/** Extracts unique matched spatial phrases from a list of utterances, preserving first-seen order. */
export function findSpatialPhrases(text: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const matchedSpans: { start: number; end: number }[] = [];

  for (const regex of SPATIAL_PHRASE_PATTERNS) {
    const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
    const globalRegex = new RegExp(regex.source, flags);
    let m: RegExpExecArray | null = globalRegex.exec(text);
    while (m !== null) {
      const start = m.index;
      const end = m.index + m[0].length;
      const overlaps = matchedSpans.some((span) => start < span.end && end > span.start);
      if (!overlaps) {
        matchedSpans.push({ start, end });
        const normalized = m[0].toLowerCase();
        if (!seen.has(normalized)) {
          seen.add(normalized);
          found.push(normalized);
        }
      }
      m = globalRegex.exec(text);
    }
  }

  return found;
}

export function selectRuleTip(
  quotesText: string,
  ctx: RuleContext,
): Evidence["ruleTip"] | undefined {
  const { error } = ctx;

  if (error.type === "missing" && ctx.quoteCount === 0) {
    return {
      pattern: "no mention",
      suggestion: `Remember to describe every object, for example "there is a ${ctx.objectLabel} in the corner"`,
      why: "it was never mentioned",
    };
  }

  if (error.type === "wrong_color" && !ctx.hasColorMention) {
    const color = ctx.expectedColor;
    return {
      pattern: `the ${ctx.objectLabel}`,
      suggestion: color ? `the ${color} ${ctx.objectLabel}` : ctx.error.expected,
      why: "adjectives pick out the right one",
    };
  }

  if (error.type === "extra") {
    return {
      pattern: "extra object",
      suggestion: `Only place objects your partner names (leave out the ${ctx.objectLabel})`,
      why: "this item was a distractor not in the picture",
    };
  }

  for (const rule of SPATIAL_LEXICON) {
    if (!rule.errorTypes.includes(error.type)) continue;
    if (rule.id === "bare_left_right" && ctx.hasReferenceMention) continue;
    const match = rule.pattern.exec(quotesText);
    if (!match) continue;
    const matchedPhrase = match[0].toLowerCase();
    return {
      pattern: matchedPhrase,
      suggestion: rule.suggestion(ctx),
      why: rule.why(matchedPhrase, ctx),
    };
  }

  // Fallback tips when the error occurred without a triggering lexicon word
  if (error.type === "wrong_depth") {
    return {
      pattern: "front / back unclear",
      suggestion: "near the door / by the back wall",
      why: "use fixtures as anchors",
    };
  }
  if (error.type === "wrong_rotation") {
    return {
      pattern: "facing not clear",
      suggestion: error.expected,
      why: "say which way the object faces",
    };
  }

  return undefined;
}
