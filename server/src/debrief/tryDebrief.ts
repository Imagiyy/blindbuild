import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  MoveEventSchema,
  PlacementSchema,
  UtteranceSchema,
  attribute,
  getSceneById,
  scoreBuild,
} from "@bb/shared";
import { z } from "zod";
import { generateDebrief } from "./generateDebrief.js";

const FixtureSchema = z.object({
  name: z.string().min(1),
  sceneId: z.string().min(1),
  describerName: z.string().min(1),
  builderName: z.string().min(1),
  viHints: z.boolean(),
  utterances: z.array(UtteranceSchema),
  moves: z.array(MoveEventSchema),
  finalBuild: z.array(PlacementSchema),
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.join(__dirname, "fixtures");

async function main(): Promise<void> {
  const files = fs
    .readdirSync(fixturesDir)
    .filter((f) => f.endsWith(".json"))
    .sort();

  const hasKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const llmDisabled =
    process.env.LLM_ENABLED?.trim().toLowerCase() === "false" ||
    process.env.LLM_ENABLED?.trim() === "0";
  console.info(
    `[debrief:try] mode=${hasKey && !llmDisabled ? `llm (${process.env.LLM_MODEL || "claude-haiku-5-5"})` : "template fallback"}`,
  );

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(fixturesDir, file), "utf8")) as unknown;
    const fixture = FixtureSchema.parse(raw);
    const scene = getSceneById(fixture.sceneId);
    if (!scene) {
      throw new Error(`Unknown sceneId "${fixture.sceneId}" in fixture ${file}`);
    }

    const score = scoreBuild(scene, fixture.finalBuild);
    const evidence = attribute(scene, score, fixture.utterances, fixture.moves);
    const debrief = await generateDebrief({
      score,
      evidence,
      vocabFocus: scene.vocabFocus,
      level: scene.level,
      describerName: fixture.describerName,
      builderName: fixture.builderName,
      viHints: fixture.viHints,
    });

    console.info(`\n=== ${file}: ${fixture.name} ===`);
    console.info(
      `Score: ${score.total}/100 (${score.stars}★) | errors=${score.errors.length} | source=${debrief.source}`,
    );
    console.info(JSON.stringify(debrief, null, 2));
  }
}

await main();
