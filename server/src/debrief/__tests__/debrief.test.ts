import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DebriefSchema,
  MoveEventSchema,
  PlacementSchema,
  UtteranceSchema,
  attribute,
  getSceneById,
  scoreBuild,
  type BuildError,
  type ErrorType,
  type Evidence,
  type ScoreResult,
} from "@bb/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { DebriefInput } from "../../game/debriefAdapter.js";

const mockCreate = vi.fn();

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: class MockAnthropic {
      messages = {
        create: mockCreate,
      };
    },
  };
});

import {
  buildSystemPrompt,
  generateDebrief,
  hasDisallowedA2Jargon,
  sanitizeLevelJargon,
  templateDebrief,
  validateAndNormalizeDebrief,
  createOllamaClient,
  describeDebriefMode,
  resolveDebriefTimeoutMs,
  type AnthropicMessagesClient,
} from "../index.js";

const ALL_ERROR_TYPES: readonly ErrorType[] = [
  "missing",
  "extra",
  "wrong_color",
  "wrong_position",
  "wrong_side",
  "wrong_depth",
  "wrong_support",
  "wrong_rotation",
];

function makeError(type: ErrorType, overrides: Partial<BuildError> = {}): BuildError {
  return {
    id: `err_${type}`,
    type,
    instanceId: type === "extra" ? "bin_1" : "lamp_red",
    reference: type === "wrong_side" || type === "wrong_depth" ? "bed" : undefined,
    expected:
      type === "wrong_color"
        ? "red lamp"
        : type === "wrong_side"
          ? "left of the bed"
          : type === "wrong_depth"
            ? "near the door"
            : type === "wrong_support"
              ? "on top of the desk"
              : type === "wrong_rotation"
                ? "facing the back wall"
                : "in the corner",
    actual:
      type === "wrong_color"
        ? "blue lamp"
        : type === "wrong_side"
          ? "right of the bed"
          : type === "wrong_depth"
            ? "near the back wall"
            : type === "wrong_support"
              ? "on the floor"
              : type === "wrong_rotation"
                ? "facing the door"
                : "in the middle",
    severity:
      type === "missing" || type === "wrong_color"
        ? 3
        : type === "wrong_rotation" || type === "extra"
          ? 1
          : 2,
    ...overrides,
  };
}

function makeInput(
  errors: BuildError[],
  evidence: Evidence[] = [],
  overrides: Partial<DebriefInput> = {},
): DebriefInput {
  const score: ScoreResult = {
    total: errors.length === 0 ? 100 : 62,
    positionScore: errors.length === 0 ? 100 : 65,
    relationScore: errors.length === 0 ? 100 : 58,
    perObject: [
      { instanceId: "bed_1", score: 1, matchedTo: "bed_1" },
      { instanceId: "desk_1", score: 1, matchedTo: "desk_1" },
      ...(errors.length === 0
        ? []
        : [{ instanceId: "lamp_red", score: 0.4, matchedTo: "lamp_red" }]),
    ],
    errors,
    stars: errors.length === 0 ? 3 : 2,
  };

  return {
    score,
    evidence,
    vocabFocus: ["to the left of", "on top of", "in the corner"],
    level: "A2",
    describerName: "Linh",
    builderName: "Minh",
    viHints: false,
    ...overrides,
  };
}

const FixtureSchema = z.object({
  name: z.string(),
  sceneId: z.string(),
  describerName: z.string(),
  builderName: z.string(),
  viHints: z.boolean(),
  utterances: z.array(UtteranceSchema),
  moves: z.array(MoveEventSchema),
  finalBuild: z.array(PlacementSchema),
});

describe("prompt builder", () => {
  it("matches brief rules for level and viHints", () => {
    const withVi = buildSystemPrompt("A2", true);
    expect(withVi).toContain("CEFR level A2");
    expect(withVi).toContain("Add a short Vietnamese gloss in viHint for each tryInstead.");
    expect(withVi).toContain("Return JSON only.");

    const withoutVi = buildSystemPrompt("B2", false);
    expect(withoutVi).toContain("CEFR level B2");
    expect(withoutVi).toContain("Omit viHint.");
  });
});

describe("templateDebrief", () => {
  it.each(ALL_ERROR_TYPES)("produces a valid, jargon-free A2 debrief for %s", (errorType) => {
    const err = makeError(errorType);
    const ev: Evidence = {
      errorId: err.id,
      quotes: [
        {
          utteranceId: "u1",
          text: "Put the lamp beside the bed.",
          t: 4000,
          role: "describer",
        },
      ],
      phrasesFound: ["beside"],
    };

    const debrief = templateDebrief(makeInput([err], [ev], { level: "A2", viHints: true }));
    expect(DebriefSchema.parse(debrief)).toEqual(debrief);
    expect(debrief.source).toBe("template");
    expect(debrief.items).toHaveLength(1);
    const item = debrief.items[0];
    expect(item).toBeDefined();
    expect(item?.said).toBe("Put the lamp beside the bed.");
    expect(item?.viHint).toBeTruthy();

    const allStrings = [
      debrief.headline,
      debrief.overallTip,
      ...debrief.praise,
      item?.whatHappened ?? "",
      item?.tryInstead ?? "",
      item?.why ?? "",
    ];
    for (const s of allStrings) {
      expect(s.length).toBeLessThanOrEqual(160);
      expect(hasDisallowedA2Jargon(s)).toBe(false);
    }
  });

  it("does not duplicate the item name when missing expected already starts with it", () => {
    const err = makeError("missing", {
      instanceId: "lamp_blue",
      expected: "blue lamp against the back wall",
      actual: "not placed",
    });
    const debrief = templateDebrief(makeInput([err]));
    expect(debrief.items[0]?.tryInstead).toBe("There is a blue lamp against the back wall.");
  });

  it("omits viHint when viHints is false", () => {
    const err = makeError("wrong_side");
    const debrief = templateDebrief(makeInput([err], [], { viHints: false }));
    expect(debrief.items[0]).toBeDefined();
    expect("viHint" in (debrief.items[0] ?? {})).toBe(false);
  });

  it("handles ruleTip containing preposition jargon at A2 by softening it", () => {
    const err = makeError("wrong_support");
    const ev: Evidence = {
      errorId: err.id,
      quotes: [
        { utteranceId: "u1", text: "Put the lamp on the desk.", t: 2000, role: "describer" },
      ],
      phrasesFound: ["on"],
      ruleTip: {
        pattern: "on",
        suggestion: "on top of the desk",
        why: "use the exact preposition and adjective for where the object sits",
      },
    };

    const debrief = templateDebrief(makeInput([err], [ev], { level: "A2" }));
    const why = debrief.items[0]?.why ?? "";
    expect(why.toLowerCase()).not.toContain("preposition");
    expect(why.toLowerCase()).not.toContain("adjective");
    expect(why.toLowerCase()).toContain("place word");
  });
});

describe("validateAndNormalizeDebrief", () => {
  it("replaces hallucinated quotes with best verbatim evidence quote and keeps valid substring or empty string", () => {
    const errA = makeError("wrong_side", { id: "e1", severity: 2 });
    const errB = makeError("missing", { id: "e2", severity: 3 });
    const errC = makeError("wrong_rotation", { id: "e3", severity: 1 });

    const input = makeInput(
      [errA, errB, errC],
      [
        {
          errorId: "e1",
          quotes: [
            {
              utteranceId: "u1",
              text: "Put the red lamp beside the bed.",
              t: 3000,
              role: "describer",
            },
          ],
          phrasesFound: ["beside"],
        },
        {
          errorId: "e2",
          quotes: [],
          phrasesFound: [],
        },
        {
          errorId: "e3",
          quotes: [
            {
              utteranceId: "u2",
              text: "Turn the chair around facing the wall.",
              t: 8000,
              role: "describer",
            },
          ],
          phrasesFound: ["facing"],
        },
      ],
    );

    const out = validateAndNormalizeDebrief(
      {
        headline: "Fun mismatch!",
        praise: ["Bed landed cleanly."],
        items: [
          {
            errorId: "e1",
            said: "Completely invented sentence!",
            whatHappened: "Put lamp on right.",
            tryInstead: "to the left of the bed",
            why: "Say which side.",
          },
          {
            errorId: "e2",
            said: "Also invented!",
            whatHappened: "Missed it.",
            tryInstead: "There is a plant in the corner.",
            why: "Name every item.",
          },
          {
            errorId: "e3",
            said: "facing the wall",
            whatHappened: "Chair faced wrong way.",
            tryInstead: "facing the back wall",
            why: "Say which wall.",
          },
        ],
        overallTip: "Use clear anchors.",
      },
      input,
      "llm",
    );

    expect(out.items.map((i) => i.errorId)).toEqual(["e2", "e1", "e3"]);
    expect(out.items[0]?.said).toBe("");
    expect(out.items[1]?.said).toBe("Put the red lamp beside the bed.");
    expect(out.items[2]?.said).toBe("facing the wall");
  });

  it("caps items at 4 ordered by severity descending and truncates every field to 160 chars", () => {
    const errors = [
      makeError("wrong_rotation", { id: "e1", severity: 1 }),
      makeError("extra", { id: "e2", severity: 1 }),
      makeError("wrong_side", { id: "e3", severity: 2 }),
      makeError("wrong_depth", { id: "e4", severity: 2 }),
      makeError("missing", { id: "e5", severity: 3 }),
      makeError("wrong_color", { id: "e6", severity: 3 }),
    ];

    const longQuote = `Put the lamp ${"very ".repeat(45)}beside the bed.`;
    const longProse = "word ".repeat(50);

    const out = validateAndNormalizeDebrief(
      {
        headline: longProse,
        praise: [longProse, longProse, "third praise should drop"],
        items: errors.map((e) => ({
          errorId: e.id,
          said: longQuote,
          whatHappened: longProse,
          tryInstead: longProse,
          why: longProse,
          viHint: longProse,
        })),
        overallTip: longProse,
      },
      makeInput(
        errors,
        errors.map((e) => ({
          errorId: e.id,
          quotes: [{ utteranceId: "u1", text: longQuote, t: 1000, role: "describer" }],
          phrasesFound: [],
        })),
        { viHints: true },
      ),
      "llm",
    );

    expect(out.items).toHaveLength(4);
    expect(out.items.map((i) => i.errorId)).toEqual(["e5", "e6", "e3", "e4"]);
    expect(out.praise).toHaveLength(2);
    expect(out.headline.length).toBeLessThanOrEqual(160);
    expect(out.overallTip.length).toBeLessThanOrEqual(160);

    for (const p of out.praise) {
      expect(p.length).toBeLessThanOrEqual(160);
    }
    for (const item of out.items) {
      expect(item.said.length).toBeLessThanOrEqual(160);
      expect(longQuote.includes(item.said)).toBe(true);
      expect(item.whatHappened.length).toBeLessThanOrEqual(160);
      expect(item.tryInstead.length).toBeLessThanOrEqual(160);
      expect(item.why.length).toBeLessThanOrEqual(160);
      expect((item.viHint ?? "").length).toBeLessThanOrEqual(160);
    }
  });

  it("strips A2 grammar jargon only when level is A2 and omits viHint when viHints is false", () => {
    expect(sanitizeLevelJargon("Use a better preposition and adjective.", "A2")).toBe(
      "Use a better place word and describing word.",
    );
    expect(sanitizeLevelJargon("Use a better preposition and adjective.", "B1")).toBe(
      "Use a better preposition and adjective.",
    );

    const err = makeError("wrong_side");
    const out = validateAndNormalizeDebrief(
      {
        headline: "Close!",
        praise: ["Nice bed!"],
        items: [
          {
            errorId: err.id,
            said: "",
            whatHappened: "Flipped side.",
            tryInstead: "to the left of the bed",
            why: "Pick a clearer preposition.",
            viHint: "bên trái của cái giường",
          },
        ],
        overallTip: "Practice prepositions.",
      },
      makeInput([err], [], { level: "A2", viHints: false }),
      "llm",
    );

    expect(out.items[0]?.why).toBe("Pick a clearer place word.");
    expect(out.overallTip).toBe("Practice place words.");
    expect("viHint" in (out.items[0] ?? {})).toBe(false);
  });
});

describe("generateDebrief", () => {
  const originalEnabled = process.env.LLM_ENABLED;
  const originalKey = process.env.ANTHROPIC_API_KEY;
  const originalModel = process.env.LLM_MODEL;

  beforeEach(() => {
    mockCreate.mockReset();
    delete process.env.LLM_ENABLED;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.LLM_MODEL;
  });

  afterEach(() => {
    if (originalEnabled === undefined) delete process.env.LLM_ENABLED;
    else process.env.LLM_ENABLED = originalEnabled;
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.LLM_MODEL;
    else process.env.LLM_MODEL = originalModel;
  });

  it("returns template fallback without calling SDK when LLM_ENABLED=false", async () => {
    process.env.LLM_ENABLED = "false";
    process.env.ANTHROPIC_API_KEY = "sk-test-fake";

    const result = await generateDebrief(makeInput([makeError("wrong_side")]));
    expect(result.source).toBe("template");
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns template fallback without calling SDK when API key is missing", async () => {
    const result = await generateDebrief(makeInput([makeError("wrong_side")]));
    expect(result.source).toBe("template");
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("parses valid LLM JSON (including fenced JSON) via mocked Anthropic SDK", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-test-fake";
    process.env.LLM_MODEL = "claude-haiku-5-5";

    const err = makeError("wrong_side");
    mockCreate.mockResolvedValueOnce({
      content: [
        {
          type: "text",
          text: [
            "```json",
            JSON.stringify({
              headline: "Mirror-universe bedroom!",
              praise: ["Nice job placing the bed cleanly."],
              items: [
                {
                  errorId: err.id,
                  said: "beside the bed",
                  whatHappened: "Minh put the red lamp on the right side.",
                  tryInstead: "to the left of the bed",
                  why: "Beside does not say which side.",
                },
              ],
              overallTip: "Say left or right of the bed.",
            }),
            "```",
          ].join("\n"),
        },
      ],
    });

    const result = await generateDebrief(
      makeInput(
        [err],
        [
          {
            errorId: err.id,
            quotes: [
              {
                utteranceId: "u1",
                text: "Put the red lamp beside the bed.",
                t: 3000,
                role: "describer",
              },
            ],
            phrasesFound: ["beside"],
          },
        ],
      ),
    );

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.source).toBe("llm");
    expect(result.headline).toBe("Mirror-universe bedroom!");
    expect(result.items[0]?.said).toBe("beside the bed");
  });

  it("retries once on invalid JSON and succeeds on second attempt", async () => {
    const err = makeError("missing");
    let calls = 0;
    const fakeClient: AnthropicMessagesClient = {
      messages: {
        create: async () => {
          calls += 1;
          if (calls === 1) {
            return { content: [{ type: "text", text: "Sorry, not valid JSON!" }] };
          }
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  headline: "Almost there!",
                  praise: ["Great start with the bed."],
                  items: [
                    {
                      errorId: err.id,
                      said: "",
                      whatHappened: "Minh missed the lamp.",
                      tryInstead: "There is a red lamp in the corner.",
                      why: "Every object needs a quick mention.",
                    },
                  ],
                  overallTip: "Check off each item once.",
                }),
              },
            ],
          };
        },
      },
    };

    const result = await generateDebrief(makeInput([err]), { client: fakeClient });
    expect(calls).toBe(2);
    expect(result.source).toBe("llm");
    expect(result.headline).toBe("Almost there!");
  });

  it("falls back to template after two invalid JSON responses", async () => {
    const fakeClient: AnthropicMessagesClient = {
      messages: {
        create: async () => ({ content: [{ type: "text", text: "{bad json" }] }),
      },
    };

    const result = await generateDebrief(makeInput([makeError("wrong_color")]), {
      client: fakeClient,
    });
    expect(result.source).toBe("template");
  });

  it("falls back to template cleanly on timeout and aborts the request signal", async () => {
    let wasAborted = false;
    const hangingClient: AnthropicMessagesClient = {
      messages: {
        create: (_params, options) =>
          new Promise((_resolve, reject) => {
            options?.signal?.addEventListener("abort", () => {
              wasAborted = true;
              const abortErr = new Error("Aborted");
              abortErr.name = "AbortError";
              reject(abortErr);
            });
          }),
      },
    };

    const result = await generateDebrief(makeInput([makeError("wrong_side")]), {
      client: hangingClient,
      timeoutMs: 40,
    });

    expect(wasAborted).toBe(true);
    expect(result.source).toBe("template");
  });
});

describe("golden fixtures", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const fixturesDir = path.resolve(__dirname, "../fixtures");
  const files = fs
    .readdirSync(fixturesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  it("contains 5 realistic golden fixtures that score, attribute, and generate valid debriefs", () => {
    expect(files.length).toBe(5);

    for (const file of files) {
      const raw = JSON.parse(fs.readFileSync(path.join(fixturesDir, file), "utf8")) as unknown;
      const fixture = FixtureSchema.parse(raw);
      const scene = getSceneById(fixture.sceneId);
      expect(scene, `missing scene ${fixture.sceneId}`).toBeDefined();
      if (!scene) continue;

      const score = scoreBuild(scene, fixture.finalBuild);
      const evidence = attribute(scene, score, fixture.utterances, fixture.moves);
      const debrief = templateDebrief({
        score,
        evidence,
        vocabFocus: scene.vocabFocus,
        level: scene.level,
        describerName: fixture.describerName,
        builderName: fixture.builderName,
        viHints: fixture.viHints,
      });

      expect(DebriefSchema.parse(debrief)).toEqual(debrief);
      expect(debrief.items.length).toBeLessThanOrEqual(4);
      if (!fixture.viHints) {
        for (const item of debrief.items) {
          expect("viHint" in item).toBe(false);
        }
      }
      if (scene.level === "A2") {
        for (const item of debrief.items) {
          expect(hasDisallowedA2Jargon(item.why)).toBe(false);
        }
      }
      for (const item of debrief.items) {
        expect(item.whatHappened).not.toMatch(/instead of .* instead of/i);
        expect(item.whatHappened).not.toMatch(/away, away from/i);
      }
    }
  });
});

describe("Ollama (local, free) provider", () => {
  const saved = { ...process.env };

  beforeEach(() => {
    delete process.env.LLM_ENABLED;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.LLM_MODEL;
    delete process.env.LLM_TIMEOUT_MS;
    process.env.LLM_PROVIDER = "ollama";
    process.env.OLLAMA_URL = "http://ollama.test:11434/";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const key of [
      "LLM_ENABLED",
      "ANTHROPIC_API_KEY",
      "LLM_MODEL",
      "LLM_TIMEOUT_MS",
      "LLM_PROVIDER",
      "OLLAMA_URL",
    ]) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it("sends a JSON-mode chat request and maps the reply to text content", async () => {
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(JSON.stringify({ message: { content: '{"ok":true}' } }), { status: 200 }),
    );
    const client = createOllamaClient("http://ollama.test:11434/", fetchMock);
    const res = await client.messages.create({
      model: "qwen2.5:3b",
      max_tokens: 900,
      system: "SYS",
      messages: [{ role: "user", content: "USER" }],
    });
    expect(res.content).toEqual([{ type: "text", text: '{"ok":true}' }]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("http://ollama.test:11434/api/chat");
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(body).toMatchObject({ model: "qwen2.5:3b", stream: false, format: "json" });
    expect(body.messages).toEqual([
      { role: "system", content: "SYS" },
      { role: "user", content: "USER" },
    ]);
  });

  it("produces an llm-sourced debrief with no API key when LLM_PROVIDER=ollama", async () => {
    const err = makeError("wrong_side");
    const reply = {
      headline: "So close!",
      praise: ["Good clear start."],
      items: [
        {
          errorId: err.id,
          said: "beside the bed",
          whatHappened: "The lamp went on the other side.",
          tryInstead: "to the left of the bed",
          why: "Beside does not say which side.",
        },
      ],
      overallTip: "Say left or right every time.",
    };
    const fetchMock = vi.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(JSON.stringify({ message: { content: JSON.stringify(reply) } }), {
          status: 200,
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await generateDebrief(
      makeInput(
        [err],
        [
          {
            errorId: err.id,
            quotes: [
              {
                utteranceId: "u1",
                text: "Put the red lamp beside the bed.",
                t: 3000,
                role: "describer",
              },
            ],
            phrasesFound: ["beside"],
          },
        ],
      ),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.source).toBe("llm");
    const body = JSON.parse(String(fetchMock.mock.calls[0]![1].body)) as { model: string };
    expect(body.model).toBe("qwen2.5:3b");
  });

  it("falls back to the template when Ollama is not running", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fetch failed");
      }),
    );
    const result = await generateDebrief(makeInput([makeError("wrong_side")]));
    expect(result.source).toBe("template");
  });

  it("falls back to the template when the local model is slower than LLM_TIMEOUT_MS", async () => {
    process.env.LLM_TIMEOUT_MS = "50";
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () => {
              reject(new DOMException("aborted", "AbortError"));
            });
          }),
      ),
    );
    const result = await generateDebrief(makeInput([makeError("wrong_side")]));
    expect(result.source).toBe("template");
  });

  it("gives local models a longer time budget than the API, overridable by LLM_TIMEOUT_MS", () => {
    expect(resolveDebriefTimeoutMs()).toBe(45_000);
    expect(resolveDebriefTimeoutMs("anthropic")).toBe(8000);
    process.env.LLM_TIMEOUT_MS = "20000";
    expect(resolveDebriefTimeoutMs()).toBe(20_000);
  });

  it("describes the active mode for startup logs", () => {
    process.env.LLM_MODEL = "llama3.2:3b";
    expect(describeDebriefMode()).toBe("ollama (llama3.2:3b at http://ollama.test:11434/)");
    process.env.LLM_PROVIDER = "anthropic";
    expect(describeDebriefMode()).toMatch(/template fallback/);
  });
});
