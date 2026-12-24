import "dotenv/config";
import { createBlindBuildServer } from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);
const server = createBlindBuildServer();

await server.listen(PORT);
console.info(`[server] Blind Build listening on http://localhost:${PORT}`);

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
