import { expect, test } from "@playwright/test";
import {
  createRoomAndJoin,
  selectTutorialAndStart,
  tapPlaceItem,
  TUTORIAL_PERFECT_PLACEMENTS,
} from "./helpers.js";

// Builder on a phone held sideways: the header (voice chip + timer + VI toggle) must not overflow,
// and the board + tray must stay usable.
test("phone landscape: builder header fits and the board is usable", async ({ browser }) => {
  const pair = await createRoomAndJoin(browser);
  try {
    await pair.builderPage.setViewportSize({ width: 844, height: 390 });
    await selectTutorialAndStart(pair.describerPage, pair.builderPage);

    const header = pair.builderPage.locator("header").first();
    await expect(header.getByTestId("voice-control")).toBeVisible();
    const overflow = await header.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const headerBox = await header.boundingBox();
    expect(headerBox?.height ?? 999).toBeLessThanOrEqual(72);

    await tapPlaceItem(pair.builderPage, TUTORIAL_PERFECT_PLACEMENTS[0]!);
    await pair.builderPage.screenshot({ path: "test-results/phone-builder.png" });
  } finally {
    await pair.describerContext.close();
    await pair.builderContext.close();
  }
});
