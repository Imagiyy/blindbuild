import { expect, test } from "@playwright/test";
import {
  TUTORIAL_PERFECT_PLACEMENTS,
  createRoomAndJoin,
  finishRound,
  selectTutorialAndStart,
  tapPlaceItem,
} from "./helpers.js";

test("full round: create -> invite join -> tutorial -> place 3 -> reveal 100 -> debrief", async ({
  browser,
}) => {
  const { describerContext, builderContext, describerPage, builderPage } =
    await createRoomAndJoin(browser);

  try {
    await selectTutorialAndStart(describerPage, builderPage);

    // Builder places all 3 target objects via tap-select-then-tap-cell.
    for (const step of TUTORIAL_PERFECT_PLACEMENTS) {
      await tapPlaceItem(builderPage, step);
    }

    // Describer receives only the live count, never the live board items.
    await expect(describerPage.getByText(/partner has placed 3 objects/i)).toBeVisible();
    await expect(describerPage.getByText(/partner has placed/i)).toBeVisible();

    await finishRound(builderPage);

    // Reveal sequence plays drumroll -> side-by-side -> overlay -> score; skip if visible.
    for (const page of [describerPage, builderPage]) {
      const skipBtn = page.getByRole("button", { name: /skip animation/i });
      if (await skipBtn.isVisible().catch(() => false)) {
        await skipBtn.click({ timeout: 2_000 }).catch(() => {
          // Sequence may advance to the score step between visibility check and click.
        });
      }
    }

    // Both players see reveal with score 100 and sub-scores 100.
    for (const page of [describerPage, builderPage]) {
      await expect(page.getByText("100", { exact: true }).first()).toBeVisible({ timeout: 12_000 });
      await expect(page.getByText(/position:\s*100/i)).toBeVisible();
      await expect(page.getByText(/relations:\s*100/i)).toBeVisible();
      await expect(page.getByText(/overlay diff/i)).toBeVisible();

      // Debrief renders inside `[data-slot="debrief"]` (robust against Lane D card redesign).
      const debrief = page.locator('[data-slot="debrief"]');
      await expect(debrief).toBeVisible({ timeout: 12_000 });
      await expect(debrief.getByRole("button", { name: /play next round/i })).toBeVisible();
      await expect(debrief).not.toContainText(/writing your feedback/i);
    }
  } finally {
    await describerContext.close();
    await builderContext.close();
  }
});
