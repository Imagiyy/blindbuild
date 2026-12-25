import { expect, test } from "@playwright/test";
import {
  createRoomAndJoin,
  selectTutorialAndStart,
  tapPlaceItem,
  TUTORIAL_PERFECT_PLACEMENTS,
} from "./helpers.js";

// Most students hold phones upright: the builder must still be able to play, the header must
// not overlap, and a dismissible tip suggests turning the phone for a bigger board.
test("phone portrait: header fits, board is playable, rotate tip shows and dismisses", async ({
  browser,
}) => {
  const pair = await createRoomAndJoin(browser, {
    beforeNavigate: async (_dc, describerPage, _bc, builderPage) => {
      await describerPage.setViewportSize({ width: 390, height: 844 });
      await builderPage.setViewportSize({ width: 390, height: 844 });
    },
  });
  try {
    await selectTutorialAndStart(pair.describerPage, pair.builderPage);
    const page = pair.builderPage;

    const header = page.locator("header").first();
    const overflow = await header.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    // Header items must not paint over each other.
    const boxes = await header.evaluate((el) => {
      const [left, right] = Array.from(el.children) as HTMLElement[];
      return {
        leftRight: left!.getBoundingClientRect().right,
        rightLeft: right!.getBoundingClientRect().left,
      };
    });
    expect(boxes.leftRight).toBeLessThanOrEqual(boxes.rightLeft + 1);

    await expect(page.getByTestId("rotate-tip")).toBeVisible();
    await page.screenshot({ path: "test-results/phone-portrait-builder.png" });
    await tapPlaceItem(page, TUTORIAL_PERFECT_PLACEMENTS[0]!);
    await page.getByTestId("rotate-tip").click();
    await expect(page.getByTestId("rotate-tip")).toBeHidden();

    // Describer view has no horizontal scroll either.
    const describerOverflow = await pair.describerPage.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(describerOverflow).toBeLessThanOrEqual(1);
  } finally {
    await pair.describerContext.close();
    await pair.builderContext.close();
  }
});
