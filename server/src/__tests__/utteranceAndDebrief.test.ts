import { DebriefSchema } from "@bb/shared";
import { describe, expect, it } from "vitest";
import { generateDebriefWithFallback, type DebriefInput } from "../game/debriefAdapter.js";
import { shouldAllowInterim } from "../game/utteranceThrottle.js";

const sampleInput: DebriefInput = {
  score: {
    total: 52,
    positionScore: 55,
    relationScore: 48,
    perObject: [{ instanceId: "lamp_red", score: 0.4, matchedTo: "lamp_1" }],
    errors: [
      {
        id: "err_1",
        type: "wrong_side",
        instanceId: "lamp_red",
        reference: "bed",
        expected: "to the left of the bed",
        actual: "to the right of the bed",
        severity: 2,
      },
    ],
    stars: 1,
  },
  evidence: [
    {
      errorId: "err_1",
      quotes: [
        {
          utteranceId: "u1",
          text: "Put the red lamp beside the bed.",
          t: 4000,
          role: "describer",
        },
      ],
      phrasesFound: ["beside"],
      ruleTip: {
        pattern: "beside",
        suggestion: "to the left of the bed",
        why: '"Beside" does not say which side.',
      },
    },
  ],
  vocabFocus: ["to the left of", "in front of"],
  level: "A2",
  describerName: "Alice",
  builderName: "Bob",
  viHints: false,
};

describe("shouldAllowInterim", () => {
  it("allows up to 4 interim utterances per second and resets as the window slides", () => {
    let ts: number[] = [];
    for (const t of [100, 200, 300, 400]) {
      const res = shouldAllowInterim(ts, t);
      expect(res.allowed).toBe(true);
      ts = res.nextTimestamps;
    }

    const fifth = shouldAllowInterim(ts, 500);
    expect(fifth.allowed).toBe(false);
    expect(fifth.nextTimestamps).toHaveLength(4);

    // At 1101ms, timestamp 100 has expired (>1000ms ago).
    const later = shouldAllowInterim(fifth.nextTimestamps, 1101);
    expect(later.allowed).toBe(true);
    expect(later.nextTimestamps).toHaveLength(4);
  });
});

describe("generateDebriefWithFallback", () => {
  it("returns a valid template debrief when no provider is configured", async () => {
    const debrief = await generateDebriefWithFallback(sampleInput);
    expect(DebriefSchema.safeParse(debrief).success).toBe(true);
    expect(debrief.source).toBe("template");
    expect(debrief.items[0]?.said).toBe("Put the red lamp beside the bed.");
  });

  it("falls back to template on timeout or invalid provider output", async () => {
    const timedOut = await generateDebriefWithFallback(
      sampleInput,
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 120));
        return { invalid: true };
      },
      25,
    );
    expect(timedOut.source).toBe("template");

    const invalid = await generateDebriefWithFallback(sampleInput, async () => ({ nope: 123 }));
    expect(invalid.source).toBe("template");
  });

  it("replaces hallucinated quotes with verbatim evidence quotes", async () => {
    const debrief = await generateDebriefWithFallback(sampleInput, async () => ({
      headline: "Close call!",
      praise: ["Nice energy!"],
      items: [
        {
          errorId: "err_1",
          said: "A made up quote that was never spoken",
          whatHappened: "Bob placed it on the right.",
          tryInstead: "to the left of the bed",
          why: "Be specific about side.",
        },
      ],
      overallTip: "Keep using clear place words.",
      source: "llm",
    }));
    expect(debrief.source).toBe("llm");
    expect(debrief.items[0]?.said).toBe("Put the red lamp beside the bed.");
  });
});
