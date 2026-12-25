import type { BuildError, Debrief, DebriefItem, ErrorType, Evidence, Level } from "@bb/shared";
import type { DebriefInput } from "../game/debriefAdapter.js";
import {
  MAX_DEBRIEF_ITEMS,
  clampField,
  clampVerbatimQuote,
  sanitizeLevelJargon,
  validateAndNormalizeDebrief,
} from "./validate.js";

const VI_TRY_INSTEAD_GLOSSES: ReadonlyArray<[RegExp, string]> = [
  [/to the left of \/ to the right of/i, "bên trái của / bên phải của"],
  [/left side of the picture/i, "bên trái của bức tranh"],
  [/right side of the picture/i, "bên phải của bức tranh"],
  [/to the left of/i, "bên trái của"],
  [/to the right of/i, "bên phải của"],
  [/on the left/i, "ở bên trái"],
  [/on the right/i, "ở bên phải"],
  [/on top of/i, "ở trên"],
  [/in front of/i, "ở phía trước"],
  [/near the door/i, "gần cửa"],
  [/by the back wall/i, "sát tường phía sau"],
  [/in the corner/i, "ở trong góc"],
  [/between/i, "ở giữa"],
  [/opposite/i, "đối diện"],
  [/behind/i, "ở phía sau"],
  [/under/i, "ở dưới"],
  [/facing/i, "quay mặt về phía"],
  [/next to/i, "cạnh / kế bên"],
  [/red/i, "màu đỏ"],
  [/blue/i, "màu xanh dương"],
  [/green/i, "màu xanh lá"],
  [/yellow/i, "màu vàng"],
  [/white/i, "màu trắng"],
  [/black/i, "màu đen"],
  [/brown/i, "màu nâu"],
];

interface ErrorTemplateCopy {
  whatHappened: (builderName: string, itemName: string, err: BuildError) => string;
  defaultTryInstead: (itemName: string, err: BuildError) => string;
  defaultWhy: (level: Level) => string;
  defaultViHint?: string;
}

const KNOWN_COLORS = new Set(["red", "blue", "green", "yellow", "white", "black", "brown"]);

function formatInstanceName(instanceId: string): string {
  const withoutIndex = instanceId.replace(/_\d+$/, "");
  const parts = withoutIndex.split("_").filter(Boolean);
  const last = parts[parts.length - 1]?.toLowerCase();
  const reordered =
    parts.length >= 2 && last && KNOWN_COLORS.has(last) ? [last, ...parts.slice(0, -1)] : parts;
  const cleaned = reordered
    .join(" ")
    .replace(/\biv\b/gi, "IV")
    .replace(/\btv\b/gi, "TV")
    .trim();
  return cleaned || "item";
}

function formatSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";
  const first = trimmed[0];
  const capitalized =
    first && first >= "a" && first <= "z" ? `${first.toUpperCase()}${trimmed.slice(1)}` : trimmed;
  return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
}

function lookupViHint(tryInstead: string, fallback?: string): string | undefined {
  for (const [pattern, gloss] of VI_TRY_INSTEAD_GLOSSES) {
    if (pattern.test(tryInstead)) {
      return gloss;
    }
  }
  return fallback;
}

const ERROR_COPY: Record<ErrorType, ErrorTemplateCopy> = {
  missing: {
    whatHappened: (builderName, itemName) =>
      `${builderName} never placed the ${itemName} on the board.`,
    defaultTryInstead: (itemName, err) => {
      if (!err.expected) return `There is a ${itemName} in the room.`;
      const expected = err.expected.trim();
      if (expected.toLowerCase().startsWith(itemName.toLowerCase())) {
        return `There is a ${expected}.`;
      }
      return `There is a ${itemName} ${expected}.`;
    },
    defaultWhy: (level) =>
      level === "A2"
        ? "Count every object in the picture so none get left out."
        : "Check off each item in your picture before saying you are done.",
    defaultViHint: "có một ... ở ...",
  },
  extra: {
    whatHappened: (builderName, itemName) =>
      `${builderName} added an extra ${itemName} that was not in the room.`,
    defaultTryInstead: (itemName) => `Leave out the ${itemName} — it is not in the picture.`,
    defaultWhy: () => "Only place items your partner actually describes.",
    defaultViHint: "bỏ ra / không có trong phòng",
  },
  wrong_color: {
    whatHappened: (builderName, _itemName, err) =>
      `${builderName} picked the ${err.actual} instead of the ${err.expected}.`,
    defaultTryInstead: (itemName, err) =>
      err.expected ? `the ${err.expected}` : `Name the color of the ${itemName}.`,
    defaultWhy: (level) =>
      level === "A2"
        ? "Color words help your partner pick the right item from the tray."
        : "When similar items appear in the tray, naming the color removes guesswork.",
    defaultViHint: "nói rõ màu sắc",
  },
  wrong_position: {
    whatHappened: (builderName, itemName, err) =>
      `${builderName} put the ${itemName} ${err.actual} (expected ${err.expected}).`,
    defaultTryInstead: (_itemName, err) => err.expected || "Say the corner or count squares.",
    defaultWhy: (level) =>
      level === "A2"
        ? "Exact place words and anchors help your partner find the right square."
        : "Anchor the object to a wall, window, or nearby furniture.",
    defaultViHint: "nói rõ vị trí / góc phòng",
  },
  wrong_side: {
    whatHappened: (builderName, itemName, err) =>
      `${builderName} placed the ${itemName} ${err.actual} instead of ${err.expected}.`,
    defaultTryInstead: (_itemName, err) =>
      err.reference ? `to the left/right of the ${err.reference}` : err.expected,
    defaultWhy: () => 'Words like "beside" do not tell your partner which side to use.',
    defaultViHint: "bên trái của / bên phải của",
  },
  wrong_depth: {
    whatHappened: (builderName, itemName, err) =>
      `${builderName} put the ${itemName} ${err.actual} instead of ${err.expected}.`,
    defaultTryInstead: (_itemName, err) => err.expected || "near the door / by the back wall",
    defaultWhy: (level) =>
      level === "A2"
        ? "Use the door and the back wall so front and back are clear."
        : "Use fixtures like the door or back wall to anchor front and back.",
    defaultViHint: "gần cửa / sát tường phía sau",
  },
  wrong_support: {
    whatHappened: (builderName, itemName, err) =>
      /\binstead of\b/i.test(err.actual)
        ? `${builderName} placed the ${itemName} ${err.actual}.`
        : `${builderName} placed the ${itemName} ${err.actual} instead of ${err.expected}.`,
    defaultTryInstead: (_itemName, err) => err.expected || "on top of the desk / on the floor",
    defaultWhy: (level) =>
      level === "A2"
        ? "Use the right place word so your partner knows if it sits on top or on the floor."
        : "Clearly distinguish items resting on furniture from items on the floor.",
    defaultViHint: "ở trên / ở dưới",
  },
  wrong_rotation: {
    whatHappened: (builderName, itemName, err) =>
      `${builderName} turned the ${itemName} ${err.actual} instead of ${err.expected}.`,
    defaultTryInstead: (_itemName, err) => err.expected || "facing the back wall",
    defaultWhy: (level) =>
      level === "A2"
        ? "Say which wall or item the front faces."
        : "Naming which wall or object it faces avoids a flipped rotation.",
    defaultViHint: "quay mặt về phía ...",
  },
};

function buildHeadline(input: DebriefInput, topError: BuildError | undefined): string {
  const { total } = input.score;
  if (total >= 95 && !topError) {
    return "Basically twins! You two built the exact same room.";
  }
  if (total >= 85) {
    return "Almost identical rooms — just a couple of tiny nudges!";
  }
  if (topError?.type === "wrong_side") {
    const flipped = input.score.errors.filter((e) => e.type === "wrong_side").length;
    return flipped >= 3
      ? "Mirror-universe room! Same furniture, flipped sides."
      : "So close! Something just swapped sides.";
  }
  if (topError?.type === "wrong_color") {
    return "Great floor plan, surprise paint job!";
  }
  if (topError?.type === "missing") {
    return "Lovely room — a few items are still hiding in the tray!";
  }
  if (topError?.type === "extra") {
    return "Bonus furniture unlocked! Your room got an unexpected guest.";
  }
  if (topError?.type === "wrong_support") {
    return "Floor or tabletop? A playful game of furniture Jenga!";
  }
  if (topError?.type === "wrong_depth") {
    return "Close cousins! The room shifted between front and back.";
  }
  if (topError?.type === "wrong_rotation") {
    return "Right spots, slightly shy furniture facing the wrong way!";
  }
  if (total >= 55) {
    return "Same neighborhood, slightly different floor plan!";
  }
  return "Two very creative versions of the same room!";
}

function buildPraiseLines(input: DebriefInput): string[] {
  const exactItems = input.score.perObject.filter((obj) => obj.score >= 0.99);
  const firstExact = exactItems[0];
  const secondExact = exactItems[1];
  const lines: string[] = [];

  if (exactItems.length === input.score.perObject.length && exactItems.length > 0) {
    lines.push(
      `Every single item (${exactItems.length}/${exactItems.length}) landed right on target!`,
    );
    lines.push(`${input.describerName} and ${input.builderName} worked like pros.`);
    return lines;
  }

  if (firstExact) {
    const firstName = formatInstanceName(firstExact.instanceId);
    if (secondExact) {
      const secondName = formatInstanceName(secondExact.instanceId);
      lines.push(
        `Great teamwork — the ${firstName} and ${secondName} landed in the exact right spots!`,
      );
    } else {
      lines.push(`Nice work — the ${firstName} landed right on target!`);
    }
  } else {
    lines.push(`Great energy working together, ${input.describerName} and ${input.builderName}!`);
  }

  if (input.score.errors.length === 0) {
    lines.push("Zero mistakes on the board — keep that clear phrasing going!");
  } else if (exactItems.length >= 3) {
    lines.push(`${exactItems.length} of ${input.score.perObject.length} items matched cleanly.`);
  }

  return lines.slice(0, 2);
}

function buildOverallTip(input: DebriefInput): string {
  if (input.score.errors.length === 0) {
    return "Ready to swap roles? Try a faster timer or the next room level!";
  }
  if (input.vocabFocus.length > 0) {
    const sample = input.vocabFocus.slice(0, 3).join(", ");
    return `Next round, try using: ${sample}.`;
  }
  return input.level === "A2"
    ? "Start with the door or window, then give clear place words for each item."
    : "Anchor each object to a wall or fixture, then double-check side and color.";
}

function buildItem(
  error: BuildError,
  evidence: Evidence | undefined,
  input: DebriefInput,
): DebriefItem {
  const copy = ERROR_COPY[error.type];
  const itemName = formatInstanceName(error.instanceId);
  const rawQuote = evidence?.quotes[0]?.text ?? "";
  const tryInsteadRaw = evidence?.ruleTip?.suggestion ?? copy.defaultTryInstead(itemName, error);
  const whyRaw = evidence?.ruleTip?.why ?? copy.defaultWhy(input.level);
  const tryInstead = clampField(sanitizeLevelJargon(tryInsteadRaw, input.level));
  const why = clampField(formatSentence(sanitizeLevelJargon(whyRaw, input.level)));

  const item: DebriefItem = {
    errorId: error.id,
    said: rawQuote ? clampVerbatimQuote(rawQuote) : "",
    whatHappened: clampField(
      sanitizeLevelJargon(copy.whatHappened(input.builderName, itemName, error), input.level),
    ),
    tryInstead,
    why,
  };

  if (input.viHints) {
    const vi = lookupViHint(tryInstead, copy.defaultViHint);
    if (vi) {
      item.viHint = clampField(vi);
    }
  }

  return item;
}

export function templateDebrief(input: DebriefInput): Debrief {
  const evidenceByError = new Map<string, Evidence>(input.evidence.map((ev) => [ev.errorId, ev]));
  const sortedErrors = [...input.score.errors]
    .sort((a, b) => b.severity - a.severity)
    .slice(0, MAX_DEBRIEF_ITEMS);

  const rawDebrief: Debrief = {
    headline: buildHeadline(input, sortedErrors[0]),
    praise: buildPraiseLines(input),
    items: sortedErrors.map((err) => buildItem(err, evidenceByError.get(err.id), input)),
    overallTip: buildOverallTip(input),
    source: "template",
  };

  return validateAndNormalizeDebrief(rawDebrief, input, "template");
}
