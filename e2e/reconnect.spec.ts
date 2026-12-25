import { expect, test } from "@playwright/test";
import {
  TUTORIAL_PERFECT_PLACEMENTS,
  attachSocketFrameRecorder,
  createRoomAndJoin,
  hasKeyDeep,
  selectTutorialAndStart,
  tapPlaceItem,
} from "./helpers.js";

test("reconnect: mid-round disconnect pauses partner and rejoin restores role + board without leaking target", async ({
  browser,
}) => {
  const { roomCode, inviteUrl, describerContext, builderContext, describerPage, builderPage } =
    await createRoomAndJoin(browser);

  let rejoinRecorder: Awaited<ReturnType<typeof attachSocketFrameRecorder>> | null = null;

  try {
    await selectTutorialAndStart(describerPage, builderPage);

    // Builder places the bed before disconnecting.
    const firstStep = TUTORIAL_PERFECT_PLACEMENTS[0]!;
    await tapPlaceItem(builderPage, firstStep);
    await expect(describerPage.getByText(/partner has placed 1 object/i)).toBeVisible();

    // Describer sends a typed clue; it must survive the builder's reload.
    const clue = "Put the bed in the corner please";
    await describerPage
      .getByLabel(/type message as describer/i)
      .first()
      .fill(clue);
    await describerPage
      .getByLabel(/type message as describer/i)
      .first()
      .press("Enter");
    await expect(builderPage.getByText(clue).first()).toBeVisible();

    // Confirm session keys exist in localStorage so reload/reopen can auto-rejoin.
    const storedSession = await builderPage.evaluate(() => ({
      roomCode: window.localStorage.getItem("bb_room_code"),
      playerId: window.localStorage.getItem("bb_player_id"),
    }));
    expect(storedSession.roomCode).toBe(roomCode);
    expect(storedSession.playerId).toBeTruthy();

    // Simulate closing the builder tab/window while keeping browser context (localStorage intact).
    await builderPage.close();

    // Partner sees the paused waiting banner.
    await expect(describerPage.getByText(/waiting for partner/i)).toBeVisible({ timeout: 10_000 });

    // Reopen the room URL in a fresh page within the same context.
    const rejoinedBuilderPage = await builderContext.newPage();
    rejoinRecorder = await attachSocketFrameRecorder(builderContext, rejoinedBuilderPage);

    await rejoinedBuilderPage.goto(inviteUrl);

    // Builder role, tray, and previously placed bed are restored.
    await expect(rejoinedBuilderPage.getByLabel(/furniture tray/i)).toBeVisible({
      timeout: 10_000,
    });
    await expect(rejoinedBuilderPage.getByRole("button", { name: /^done!/i })).toBeVisible();
    await expect(
      rejoinedBuilderPage.locator(`[data-placement-id^="${firstStep.placementPrefix}"]`),
    ).toBeVisible();

    // Transcript history is replayed to the rejoined socket.
    await expect(
      rejoinedBuilderPage.getByText("Put the bed in the corner please").first(),
    ).toBeVisible({
      timeout: 10_000,
    });

    // Done dialog counts the builder's own placements and never mentions the target size.
    await rejoinedBuilderPage.getByRole("button", { name: /^done!/i }).click();
    await expect(rejoinedBuilderPage.getByRole("dialog")).toContainText(/you placed 1 object\./i);
    await expect(rejoinedBuilderPage.getByRole("dialog")).not.toContainText(/target/i);
    await rejoinedBuilderPage.keyboard.press("Escape");

    // Partner's paused banner clears once the builder reconnects.
    await expect(describerPage.getByText(/waiting for partner/i)).toBeHidden({ timeout: 10_000 });

    // Rejoined builder must still not receive `target`.
    expect(rejoinRecorder.events.some((e) => e.event === "room:state")).toBe(true);
    for (const frame of rejoinRecorder.events) {
      expect(
        hasKeyDeep(frame.data, "target"),
        `Rejoined builder frame "${frame.event}" leaked "target": ${frame.raw}`,
      ).toBe(false);
    }
  } finally {
    await rejoinRecorder?.dispose();
    await describerContext.close();
    await builderContext.close();
  }
});
