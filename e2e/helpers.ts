import {
  expect,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Page,
} from "@playwright/test";

export interface RecordedSocketEvent {
  event: string;
  data: unknown;
  raw: string;
  timestamp: number;
  transport: "websocket" | "polling";
}

export interface SocketFrameRecorder {
  events: RecordedSocketEvent[];
  dispose: () => Promise<void>;
}

/**
 * Parses Engine.IO/Socket.IO event packets (`42["eventName", payload]`).
 * Also handles namespace prefixes (`42/ns,[...]`) and ignores heartbeats/acks.
 */
export function parseSocketIoEvents(rawText: string): Array<{ event: string; data: unknown }> {
  const results: Array<{ event: string; data: unknown }> = [];
  // Engine.IO polling batches separate packets with ASCII record separator \x1e.
  const packets = rawText.split("\x1e");
  for (const packet of packets) {
    const match = /^42(?:\/[^,]*,)?(\[[\s\S]*\])$/.exec(packet);
    if (!match || !match[1]) continue;
    try {
      const parsed: unknown = JSON.parse(match[1]);
      if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== "string") {
        continue;
      }
      results.push({ event: parsed[0], data: parsed[1] });
    } catch {
      // Ignore malformed non-JSON packets.
    }
  }
  return results;
}

export function hasKeyDeep(value: unknown, targetKey: string, seen = new Set<unknown>()): boolean {
  if (value === null || typeof value !== "object") return false;
  if (seen.has(value)) return false;
  seen.add(value);

  if (Array.isArray(value)) {
    return value.some((item) => hasKeyDeep(item, targetKey, seen));
  }

  const record = value as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, targetKey)) {
    return true;
  }
  return Object.values(record).some((nested) => hasKeyDeep(nested, targetKey, seen));
}

export async function attachSocketFrameRecorder(
  context: BrowserContext,
  page: Page,
): Promise<SocketFrameRecorder> {
  const events: RecordedSocketEvent[] = [];
  const cdp: CDPSession = await context.newCDPSession(page);
  await cdp.send("Network.enable");

  const onWsFrame = (params: { response: { payloadData: string } }) => {
    const raw = params.response.payloadData;
    for (const item of parseSocketIoEvents(raw)) {
      events.push({
        event: item.event,
        data: item.data,
        raw,
        timestamp: Date.now(),
        transport: "websocket",
      });
    }
  };

  const onResponse = (response: import("@playwright/test").Response) => {
    if (!response.url().includes("/socket.io/")) return;
    if (response.request().method() !== "GET") return;
    void response
      .text()
      .then((text) => {
        for (const item of parseSocketIoEvents(text)) {
          events.push({
            event: item.event,
            data: item.data,
            raw: text,
            timestamp: Date.now(),
            transport: "polling",
          });
        }
      })
      .catch(() => {
        // Response body may be unavailable after page close.
      });
  };

  cdp.on("Network.webSocketFrameReceived", onWsFrame);
  page.on("response", onResponse);

  return {
    events,
    dispose: async () => {
      page.off("response", onResponse);
      try {
        await cdp.detach();
      } catch {
        // Session may already be detached when page closes.
      }
    },
  };
}

export interface RoomPair {
  roomCode: string;
  inviteUrl: string;
  describerContext: BrowserContext;
  builderContext: BrowserContext;
  describerPage: Page;
  builderPage: Page;
}

export async function createRoomAndJoin(
  browser: Browser,
  options?: {
    describerName?: string;
    builderName?: string;
    beforeNavigate?: (
      describerContext: BrowserContext,
      describerPage: Page,
      builderContext: BrowserContext,
      builderPage: Page,
    ) => Promise<void>;
  },
): Promise<RoomPair> {
  const describerName = options?.describerName ?? "Alice";
  const builderName = options?.builderName ?? "Bob";

  const describerContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const builderContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const describerPage = await describerContext.newPage();
  const builderPage = await builderContext.newPage();

  if (options?.beforeNavigate) {
    await options.beforeNavigate(describerContext, describerPage, builderContext, builderPage);
  }

  // Host (describer) creates a room on Home.
  await describerPage.goto("/");
  await describerPage.locator("#bb-player-name").fill(describerName);
  await describerPage.getByRole("button", { name: /create game/i }).click();

  await describerPage.waitForURL(/\/room\/[A-Z]{4}$/);
  const inviteUrl = describerPage.url();
  const roomCodeMatch = /\/room\/([A-Z]{4})$/.exec(inviteUrl);
  expect(roomCodeMatch, `Expected 4-letter room code in URL: ${inviteUrl}`).toBeTruthy();
  const roomCode = roomCodeMatch?.[1] ?? "";

  // Wait until lobby renders the room code and scene picker.
  await expect(describerPage.getByText(/choose a room/i)).toBeVisible();

  // Partner (builder) joins via the invite URL directly.
  await builderPage.goto(inviteUrl);
  await builderPage.getByPlaceholder(/e\.g\./i).fill(builderName);
  await builderPage.getByRole("button", { name: /join game/i }).click();

  await expect(describerPage.getByText("2/2")).toBeVisible();
  await expect(builderPage.getByText("2/2")).toBeVisible();

  return {
    roomCode,
    inviteUrl,
    describerContext,
    builderContext,
    describerPage,
    builderPage,
  };
}

export async function selectTutorialAndStart(
  describerPage: Page,
  builderPage: Page,
): Promise<void> {
  await describerPage.getByRole("button", { name: /starter room \(tutorial\)/i }).click();

  const describerReadyBtn = describerPage.getByRole("button", { name: /i'm ready/i });
  const builderReadyBtn = builderPage.getByRole("button", { name: /i'm ready/i });

  await expect(describerReadyBtn).toBeEnabled();
  await expect(builderReadyBtn).toBeEnabled();

  await describerReadyBtn.click();
  await builderReadyBtn.click();

  // Countdown runs 3 -> 2 -> 1 -> playing.
  await expect(describerPage.getByText(/describe this room/i)).toBeVisible({ timeout: 10_000 });
  await expect(builderPage.getByLabel(/furniture tray/i)).toBeVisible({ timeout: 10_000 });
}

export interface TutorialPlacementStep {
  ariaName: RegExp;
  cellX: number;
  cellY: number;
  placementPrefix: string;
}

/**
 * Exact target positions for `shared/src/scenes/tutorial.json` (grid 8x6):
 * - bed (2x3) at (1, 1) -> tap center cell (1 + floor(2/2), 1 + floor(3/2)) = (2, 2)
 * - red lamp (1x1) at (4, 1) -> tap cell (4, 1)
 * - plant (1x1) at (6, 1) -> tap cell (6, 1)
 */
export const TUTORIAL_PERFECT_PLACEMENTS: readonly TutorialPlacementStep[] = [
  { ariaName: /^bed,/i, cellX: 2, cellY: 2, placementPrefix: "bed" },
  { ariaName: /^red lamp,/i, cellX: 4, cellY: 1, placementPrefix: "lamp_red" },
  { ariaName: /^plant,/i, cellX: 6, cellY: 1, placementPrefix: "plant" },
];

export async function tapPlaceItem(builderPage: Page, step: TutorialPlacementStep): Promise<void> {
  await builderPage.getByRole("button", { name: step.ariaName }).click();
  await builderPage.locator(`[data-grid-cell="${step.cellX},${step.cellY}"]`).click();
  await expect(builderPage.locator(`[data-placement-id^="${step.placementPrefix}"]`)).toBeVisible();
}

export async function finishRound(builderPage: Page): Promise<void> {
  await builderPage.getByRole("button", { name: /^done!/i }).click();
  await expect(builderPage.getByRole("dialog")).toBeVisible();
  await builderPage.getByRole("button", { name: /reveal now/i }).click();
}
