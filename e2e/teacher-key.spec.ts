import { expect, test } from "@playwright/test";

// The teacher key must never travel in a query string (request logs, Referer headers).
test("teacher dashboard: old ?key= link moves to #key=, CSV downloads via header", async ({
  browser,
}) => {
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  try {
    await page.goto("/teacher/demo-saigon-english-centre?key=demo-saigon-english-2026");
    await expect(page.getByText(/what your class struggles with/i)).toBeVisible({
      timeout: 15_000,
    });
    expect(page.url()).not.toContain("?key=");
    expect(page.url()).toContain("#key=demo-saigon-english-2026");

    // A replay link from the dashboard carries the key in the fragment too.
    const replayHref = await page.locator('a[href^="/replay/"]').first().getAttribute("href");
    expect(replayHref).toMatch(/#key=/);
    expect(replayHref).not.toContain("?key=");

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /export csv/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);

    await page.reload();
    await expect(page.getByText(/what your class struggles with/i)).toBeVisible({
      timeout: 15_000,
    });

    // After the first page load, no request to our server has the key in its URL.
    const leaked = requests.filter(
      (u, i) => i > 0 && u.includes("demo-saigon-english-2026") && !u.includes("#"),
    );
    expect(leaked).toEqual([]);
  } finally {
    await ctx.close();
  }
});
