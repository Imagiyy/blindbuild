import { CATALOG, FIXTURE_LABELS, FIXTURE_SYNONYMS } from "../catalog.js";
import { COLOR_WORDS } from "./lexicon.js";

/**
 * Tolerates speech-recognition slips on object names ("lamb" -> lamp, "bet" -> bed, "plan" -> plant)
 * so the debrief can still link the right quote. Matching stays conservative:
 * - single-word terms only, both words >= 3 letters, same first letter
 * - edit distance <= 1 (<= 2 for words of 7+ letters)
 * - a word that is itself known game vocabulary (another object, a colour, a place word) is never
 *   treated as a slip, so "red" never matches "bed".
 */

const COMMON_WORDS = [
  "the",
  "and",
  "put",
  "but",
  "bad",
  "big",
  "bit",
  "can",
  "ten",
  "top",
  "side",
  "left",
  "right",
  "next",
  "near",
  "back",
  "front",
  "wall",
  "floor",
  "middle",
  "corner",
  "between",
  "behind",
  "under",
  "above",
  "below",
  "beside",
  "there",
  "here",
  "then",
  "this",
  "that",
  "its",
  "one",
  "two",
  "small",
  "long",
  "line",
  "row",
  "turn",
  "face",
  "facing",
  "move",
  "place",
  "also",
  "like",
  "look",
  "lot",
  "low",
  "high",
  "end",
  "edge",
  "centre",
  "center",
  "close",
  "far",
  "yes",
  "yeah",
  "okay",
  "what",
  "which",
  "where",
  "with",
  "have",
  "has",
  "say",
  "said",
  "see",
  "set",
  "sit",
  "pot",
  "pet",
  "part",
  "par",
  "dead",
  "red",
  "bread",
  // Everyday words a speech engine produces that sit one letter away from an object name
  // (found by checking every catalog term: run/rug, may/mat, lap/lamp, self/shelf, soft/sofa...).
  "run",
  "may",
  "man",
  "map",
  "mad",
  "car",
  "cart",
  "cut",
  "cap",
  "cot",
  "chat",
  "cop",
  "sat",
  "lap",
  "dot",
  "click",
  "self",
  "soft",
  "plane",
  "dusk",
  "disk",
  "bee",
  "beg",
  "bid",
  "bud",
  "bat",
  "bug",
  "chain",
  "get",
  "got",
  "let",
  "lot",
  "not",
  "now",
  "how",
  "who",
  "why",
  "you",
  "yes",
  "did",
  "does",
  "done",
  "make",
  "made",
  "take",
  "took",
  "just",
  "much",
  "more",
  "most",
  "some",
  "same",
  "very",
  "well",
  "will",
  "want",
  "need",
  "good",
  "great",
  "nice",
  "sure",
  "first",
  "last",
  "second",
  "third",
  "other",
  "another",
  "each",
  "every",
  "into",
  "onto",
  "from",
  "over",
  "down",
  "next",
  "them",
  "they",
  "their",
  "your",
  "our",
  "his",
  "her",
  "him",
  "she",
];

let knownWordsCache: Set<string> | null = null;

function knownWords(): Set<string> {
  if (knownWordsCache) return knownWordsCache;
  const words = new Set<string>(COMMON_WORDS);
  const addPhrase = (phrase: string) => {
    for (const w of phrase.toLowerCase().split(/[^a-z]+/)) if (w) words.add(w);
  };
  for (const def of Object.values(CATALOG)) {
    addPhrase(def.label);
    addPhrase(def.kind.replace(/_/g, " "));
    def.synonyms.forEach(addPhrase);
  }
  Object.values(FIXTURE_LABELS).forEach(addPhrase);
  Object.values(FIXTURE_SYNONYMS).forEach((list) => list.forEach(addPhrase));
  COLOR_WORDS.forEach(addPhrase);
  knownWordsCache = words;
  return words;
}

export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("es")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s")) return word.slice(0, -1);
  return word;
}

/** True when some word in `text` is a likely mis-hearing of the single-word `term`. */
export function fuzzyMentions(text: string, term: string): boolean {
  const target = term.trim().toLowerCase();
  if (!/^[a-z]{3,}$/.test(target)) return false;
  const known = knownWords();
  const maxDist = target.length >= 7 ? 2 : 1;
  for (const raw of text.toLowerCase().split(/[^a-z]+/)) {
    if (raw.length < 3) continue;
    const word = singular(raw);
    if (word === target) return true;
    if (known.has(raw) || known.has(word)) continue;
    if (word[0] !== target[0]) continue;
    if (editDistance(word, target, maxDist) <= maxDist) return true;
  }
  return false;
}
