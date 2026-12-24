import { describe, expect, it } from "vitest";
import { attribute, findSpatialPhrases, getSceneById, scoreBuild } from "../index.js";
import type { MoveEvent, Utterance } from "../types.js";

const bedroom = getSceneById("bedroom_a2")!;
const tutorial = getSceneById("tutorial")!;

function utt(
  id: string,
  role: "describer" | "builder",
  text: string,
  t: number,
  final = true,
): Utterance {
  return {
    id,
    role,
    playerId: role === "describer" ? "p1" : "p2",
    text,
    final,
    source: "speech",
    t,
  };
}

function mv(id: string, instanceId: string, t: number): MoveEvent {
  return {
    id,
    playerId: "p2",
    action: "place",
    placement: null,
    instanceId,
    t,
  };
}

describe("attribution & spatial lexicon (§9.6, §9.7)", () => {
  it("picks 'put the lamp beside the bed' over an unrelated earlier line and attaches the 'beside' rule tip", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "Okay let's start with the nice room today.", 5_000),
      utt("u2", "describer", "There is a plant over in the far corner.", 12_000),
      utt("u3", "describer", "Put the lamp beside the bed.", 42_000),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 46_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_side");
    expect(lampEv).toBeDefined();
    expect(lampEv?.quotes[0]?.utteranceId).toBe("u3");
    expect(lampEv?.phrasesFound).toContain("beside");
    expect(lampEv?.ruleTip?.pattern).toBe("beside");
    expect(lampEv?.ruleTip?.suggestion).toContain("left of / to the right of the bed");
  });

  it("ignores interim utterances during attribution", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "Put the lamp beside the bed", 40_000, false),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 42_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    expect(evidence[0]?.quotes).toEqual([]);
  });

  it("includes builder questions when they mention the object", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "Put the lamp near the bed.", 30_000),
      utt("u2", "builder", "Which side of the bed does the lamp go on?", 34_000),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 36_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_side")!;
    expect(lampEv.quotes).toHaveLength(2);
    expect(lampEv.quotes.some((q) => q.role === "builder" && q.utteranceId === "u2")).toBe(true);
  });

  it("matches synonyms and plural object terms outside the 25s window", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "There are two lights next to the bed.", 2_000),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 90_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_side")!;
    expect(lampEv.quotes[0]?.utteranceId).toBe("u1");
    expect(lampEv.phrasesFound).toContain("next to");
    expect(lampEv.ruleTip?.pattern).toBe("next to");
  });

  it("attaches missing-color tip when color adjective was omitted", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, color: "blue" as const } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "Put the lamp on the left of the bed.", 20_000),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 24_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const colorEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_color");
    expect(colorEv?.ruleTip?.suggestion).toBe("the red lamp");
    expect(colorEv?.ruleTip?.why).toContain("adjectives");
  });

  it("attaches perspective tip for 'my left' / 'your left' / 'his left'", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [
      utt("u1", "describer", "Put the lamp on my left of the bed.", 15_000),
    ];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 18_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_side")!;
    expect(lampEv.ruleTip?.pattern).toBe("my left");
    expect(lampEv.ruleTip?.suggestion).toContain("picture");
  });

  it("attaches bare left/right tip when no reference object is named", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const utterances: Utterance[] = [utt("u1", "describer", "Put the lamp on the left.", 15_000)];
    const moves: MoveEvent[] = [mv("m1", "lamp_red", 18_000)];

    const evidence = attribute(bedroom, score, utterances, moves);
    const lampEv = evidence.find((e) => e.errorId === "err_lamp_red_wrong_side")!;
    expect(lampEv.ruleTip?.why).toContain("reference point");
    expect(lampEv.ruleTip?.suggestion).toContain("bed");
  });

  it("attaches missing-object tip when no utterance matches a missing item", () => {
    const build = tutorial.target.filter((p) => p.id !== "plant_1");
    const score = scoreBuild(tutorial, build);
    const evidence = attribute(tutorial, score, [], []);
    const plantEv = evidence.find((e) => e.errorId === "err_plant_1_missing")!;
    expect(plantEv.quotes).toEqual([]);
    expect(plantEv.ruleTip?.suggestion).toContain("there is a plant in the corner");
  });

  it("detects multiword spatial phrases without double-counting overlapping substrings", () => {
    expect(findSpatialPhrases("The lamp is in front of the desk and next to the door.")).toEqual([
      "in front of",
      "next to",
    ]);
    expect(findSpatialPhrases("Put the cup on top of the table.")).toEqual(["on top of"]);
    expect(findSpatialPhrases("It is somewhere around here.")).toEqual(["around", "somewhere"]);
    expect(findSpatialPhrases("Put it close to your left.")).toEqual(["close to", "your left"]);
  });

  it("never mutates the ScoreResult passed into attribute()", () => {
    const build = bedroom.target.map((p) =>
      p.id === "lamp_red" ? { ...p, x: 3, y: 1 } : { ...p },
    );
    const score = scoreBuild(bedroom, build);
    const snapshot = JSON.stringify(score);
    attribute(
      bedroom,
      score,
      [utt("u1", "describer", "lamp beside the bed", 10_000)],
      [mv("m1", "lamp_red", 12_000)],
    );
    expect(JSON.stringify(score)).toBe(snapshot);
  });
});
