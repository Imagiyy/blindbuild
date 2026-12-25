import { expect, test } from "@playwright/test";
import { createRoomAndJoin, selectTutorialAndStart } from "./helpers.js";

// The builder can play without a mouse: Tab to a tray item, Enter selects it, P places it,
// Arrows move it, and a screen-reader live region announces what happened.
test("keyboard-only builder: select, place, move", async ({ browser }) => {
  const pair = await createRoomAndJoin(browser);
  try {
    await selectTutorialAndStart(pair.describerPage, pair.builderPage);
    const page = pair.builderPage;

    const bedButton = page.getByRole("button", { name: /^bed,/i });
    await bedButton.focus();
    await page.keyboard.press("Enter");
    await expect(bedButton).toHaveAttribute("aria-pressed", "true");

    await page.keyboard.press("p");
    const bed = page.locator('[data-placement-id^="bed"]');
    await expect(bed).toBeVisible();
    await expect(page.getByTestId("builder-live")).toContainText(/placed bed/i);
    await expect(pair.describerPage.getByText(/partner has placed 1 object/i)).toBeVisible();

    const before = await bed.boundingBox();
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => (await bed.boundingBox())?.x ?? 0)
      .toBeLessThan((before?.x ?? 0) - 1);
  } finally {
    await pair.describerContext.close();
    await pair.builderContext.close();
  }
});
