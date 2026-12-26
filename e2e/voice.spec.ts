import { expect, test } from "@playwright/test";
import { createRoomAndJoin } from "./helpers.js";

test("voice: both players get a live peer-to-peer audio link in the lobby", async ({ browser }) => {
  const { describerContext, builderContext, describerPage, builderPage } =
    await createRoomAndJoin(browser);

  try {
    for (const page of [describerPage, builderPage]) {
      const chip = page.getByTestId("voice-control");
      await expect(chip).toBeVisible();
      await expect(chip).toContainText(/talking with/i, { timeout: 20_000 });
      await expect(chip.getByRole("button", { name: /mute/i })).toBeVisible();
    }

    await builderPage.screenshot({ path: "test-results/voice-lobby.png" });

    // Mute toggles on one side only.
    const mute = describerPage
      .getByTestId("voice-control")
      .getByRole("button", { name: /^mute$/i });
    await mute.click();
    await expect(describerPage.getByTestId("voice-control")).toContainText(/muted/i);
  } finally {
    await describerContext.close();
    await builderContext.close();
  }
});

test("voice: the call comes back after one player reloads", async ({ browser }) => {
  const { describerContext, builderContext, describerPage, builderPage } =
    await createRoomAndJoin(browser);
  try {
    for (const page of [describerPage, builderPage]) {
      await expect(page.getByTestId("voice-control")).toContainText(/talking with/i, {
        timeout: 20_000,
      });
    }
    // The reload makes a new peer connection; signals still in flight for the old one must be
    // ignored so the new call connects.
    await builderPage.reload();
    for (const page of [describerPage, builderPage]) {
      await expect(page.getByTestId("voice-control")).toContainText(/talking with/i, {
        timeout: 25_000,
      });
    }
  } finally {
    await describerContext.close();
    await builderContext.close();
  }
});
