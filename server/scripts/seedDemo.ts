import "dotenv/config";
import { DEFAULT_DB_PATH } from "../src/db/index.js";
import { seedDemoDatabase } from "../src/db/seedDemo.js";

const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
const result = seedDemoDatabase(dbPath);
console.info(`Seeded Blind Build demo database at: ${dbPath}`);
console.info(`Class:        ${result.className}`);
console.info(`Class code:   ${result.classCode}`);
console.info(`Students:     ${result.studentCount}`);
console.info(`Rounds:       ${result.roundCount}`);
console.info(
  `Score trend:  ${result.avgScoreEarly} (early week) -> ${result.avgScoreLate} (recent)`,
);
console.info(`Teacher URL:  ${result.teacherUrl}`);
console.info(`Sample replay: ${result.sampleReplayUrl}`);
