import "dotenv/config";
import { createBlindBuildServer } from "./app.js";
import { ensureDemoSeeded } from "./db/seedDemo.js";
import { describeDebriefMode } from "./debrief/index.js";

const PORT = Number(process.env.PORT ?? 3000);
const server = createBlindBuildServer();

if (process.env.SEED_DEMO_ON_BOOT !== "false") {
  try {
    const seeded = ensureDemoSeeded(server.repo);
    if (seeded) {
      console.info(`[server] seeded demo class ${seeded.classCode} (${seeded.roundCount} rounds)`);
      console.info(`[server] demo teacher URL: ${seeded.teacherUrl}`);
    }
  } catch (err) {
    console.error("[server] demo seed failed (continuing without it)", err);
  }
}

await server.listen(PORT);
console.info(`[server] Blind Build listening on http://localhost:${PORT}`);
console.info(`[server] Debrief mode: ${describeDebriefMode()}`);
if (process.env.NODE_ENV === "production") {
  if (!process.env.PUBLIC_URL) {
    console.warn("[server] WARNING: PUBLIC_URL is not set, so any website may open game sockets.");
  }
  const salt = process.env.TEACHER_SECRET_SALT;
  if (!salt || salt === "change-me") {
    console.warn(
      "[server] WARNING: TEACHER_SECRET_SALT is missing or the default. Set a random value.",
    );
  }
}

const shutdown = async () => {
  await server.close();
  process.exit(0);
};

process.once("SIGINT", () => {
  void shutdown();
});
process.once("SIGTERM", () => {
  void shutdown();
});
