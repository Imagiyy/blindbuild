import { describe, expect, it } from "vitest";
import { editDistance, fuzzyMentions } from "../attribution/fuzzy.js";
import { attribute, getSceneById, scoreBuild } from "../index.js";
import type { MoveEvent, Utterance } from "../types.js";

describe("fuzzy object mentions (speech-recognition slips)", () => {
  it("computes small edit distances", () => {
    expect(editDistance("lamb", "lamp")).toBe(1);
    expect(editDistance("bookshelf", "bookshelve")).toBe(2);
    expect(editDistance("sofa", "table")).toBeGreaterThan(2);
  });

  it("accepts common mis-hearings of object names", () => {
    expect(fuzzyMentions("put the red lamb beside the bed", "lamp")).toBe(true);
    expect(fuzzyMentions("the bet is in the corner", "bed")).toBe(true);
    expect(fuzzyMentions("the plan is in the corner", "plant")).toBe(true);
    expect(fuzzyMentions("two lambs", "lamp")).toBe(true);
  });

  it("never treats known game words as slips", () => {
    expect(fuzzyMentions("the red one", "bed")).toBe(false); // colour, not a slip
    expect(fuzzyMentions("put it on the desk", "deck")).toBe(false); // desk is an object
    expect(fuzzyMentions("a cat", "car")).toBe(false); // cat is an object
    expect(fuzzyMentions("lump of clay", "rug")).toBe(false); // different first letter
  });

  it("ignores everyday words one letter away from an object name", () => {
    const cases: [string, string][] = [
      ["you can run now", "rug"],
      ["you may turn it", "mat"],
      ["sit on my lap", "lamp"],
      ["do it yourself", "shelf"],
      ["a soft voice", "sofa"],
      ["click here", "clock"],
      ["chain of thought", "chair"],
    ];
    for (const [text, term] of cases)
      expect(fuzzyMentions(text, term), `${text} / ${term}`).toBe(false);
  });

  it("links a misheard quote to the right error in attribution", () => {
    const bedroom = getSceneById("bedroom_a2")!;
    const build = bedroom.target.map((p) => ({ ...p }));
    const lamp = build.find((p) => p.id === "lamp_red")!;
    lamp.x = 3;
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      {
        id: "u1",
        role: "describer",
        playerId: "a",
        text: "the red lamb is beside the bet",
        final: true,
        source: "speech",
        t: 5_000,
      },
    ];
    const moves: MoveEvent[] = [
      {
        id: "m1",
        playerId: "b",
        action: "place",
        instanceId: "lamp_red",
        placement: lamp,
        t: 9_000,
      },
    ];
    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEvidence = evidence.find((e) => e.errorId.includes("lamp_red"));
    expect(lampEvidence?.quotes[0]?.text).toBe("the red lamb is beside the bet");
    expect(lampEvidence?.phrasesFound).toContain("beside");
  });
});
