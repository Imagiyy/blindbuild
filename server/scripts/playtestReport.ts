import "dotenv/config";
import { DEFAULT_DB_PATH } from "../src/db/index.js";
import { buildPlaytestReport, formatPlaytestReport } from "../src/db/playtest.js";
import { openDatabase } from "../src/db/sqlite.js";

// Usage: npm run -w server playtest:report -- [--since=2026-12-25] [--json]
const args = process.argv.slice(2);
const sinceArg = args.find((a) => a.startsWith("--since="))?.slice("--since=".length);
const since = sinceArg ? Date.parse(sinceArg) : 0;
if (sinceArg && Number.isNaN(since)) {
  console.error(`Invalid --since date: ${sinceArg}`);
  process.exit(1);
}

const db = openDatabase(process.env.DB_PATH ?? DEFAULT_DB_PATH);
const report = buildPlaytestReport(db, since);
console.log(
  args.includes("--json") ? JSON.stringify(report, null, 2) : formatPlaytestReport(report),
);
db.close();
