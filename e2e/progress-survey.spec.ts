import { expect, test, type Page } from "@playwright/test";
import { createRoomAndJoin, finishRound, selectTutorialAndStart } from "./helpers.js";

async function skipReveal(pages: Page[]) {
  for (const page of pages) {
    const skip = page.getByRole("button", { name: /skip animation/i });
    if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => undefined);
  }
}

async function builderOf(pages: Page[]): Promise<Page> {
  for (const page of pages) {
    if (
      await page
        .getByLabel(/furniture tray/i)
        .isVisible()
        .catch(() => false)
    )
      return page;
  }
  throw new Error("no builder view visible");
}

async function startNextRound(pages: Page[]) {
  await pages[0]!
    .locator('[data-slot="debrief"]')
    .getByRole("button", { name: /play next round/i })
    .click();
  for (const page of pages) {
    const ready = page.getByRole("button", { name: /i'm ready/i });
    await expect(ready).toBeEnabled({ timeout: 10_000 });
    await ready.click();
  }
  await expect
    .poll(async () => (await builderOf(pages).catch(() => null)) !== null, { timeout: 10_000 })
    .toBe(true);
}

test("score change badge from round 2, playtest survey after round 3", async ({ browser }) => {
  const pair = await createRoomAndJoin(browser);
  const pages = [pair.describerPage, pair.builderPage];
  try {
    await selectTutorialAndStart(pair.describerPage, pair.builderPage);

    for (let round = 1; round <= 3; round += 1) {
      if (round > 1) await startNextRound(pages);
      await finishRound(await builderOf(pages));
      await skipReveal(pages);
      for (const page of pages) {
        await expect(
          page.locator('[data-slot="debrief"]').getByRole("button", { name: /play next round/i }),
        ).toBeVisible({ timeout: 15_000 });
        const delta = page.getByTestId("round-delta");
        if (round === 1) await expect(delta).toHaveCount(0);
        else await expect(delta).toBeVisible();
      }
    }

    const survey = pair.describerPage.getByTestId("playtest-survey");
    await expect(survey).toBeVisible();
    await survey.getByRole("button", { name: "4", exact: true }).click();
    await survey.getByRole("button", { name: "Yes", exact: true }).click();
    await survey.getByPlaceholder(/why/i).fill("The reveal was funny");
    await pair.describerPage.screenshot({ path: "test-results/survey.png", fullPage: true });
    await survey.getByRole("button", { name: /send/i }).click();
    await expect(pair.describerPage.getByText(/thanks!/i)).toBeVisible();
  } finally {
    await pair.describerContext.close();
    await pair.builderContext.close();
  }
});
