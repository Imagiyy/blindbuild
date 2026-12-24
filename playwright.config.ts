import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3097;
const BASE_URL = `http://localhost:${PORT}`;
const DB_PATH = path.resolve(__dirname, "test-results/e2e.db");

const systemChromePath = [
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((candidate) => fs.existsSync(candidate));

const browserLaunchOptions =
  process.env.PLAYWRIGHT_USE_BUNDLED === "1"
    ? {}
    : process.env.PLAYWRIGHT_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
      : systemChromePath === "/usr/bin/google-chrome"
        ? { channel: "chrome" as const }
        : systemChromePath
          ? { executablePath: systemChromePath }
          : {};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: {
    timeout: 12_000,
  },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    ...browserLaunchOptions,
    // Fake mic + auto-accepted permission prompt, so the WebRTC voice link can be tested headless.
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
    permissions: ["microphone"],
  },
  webServer: {
    command:
      "node -e \"import('node:fs').then((fs)=>{fs.mkdirSync('test-results',{recursive:true});for(const s of ['','-wal','-shm']){fs.rmSync('test-results/e2e.db'+s,{force:true});}})\" && node server/dist/index.js",
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      PORT: String(PORT),
      LLM_ENABLED: "false",
      DB_PATH,
      PUBLIC_URL: BASE_URL,
      TEACHER_SECRET_SALT: "e2e-test-salt",
    },
  },
});
