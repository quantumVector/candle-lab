import { expect, test } from "@playwright/test";

test("shows the synthetic market data disclosure on /spike", async ({ page }) => {
  await page.goto("/spike");
  const disclosure = page.getByText("Synthetic market data", { exact: true });
  await expect(disclosure).toBeVisible();
  await expect(disclosure).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("region", { name: "Synthetic candlestick chart", exact: true })).toBeVisible();

  await page.setViewportSize({ width: 320, height: 700 });
  await expect(disclosure).toBeVisible();
  await expect(disclosure).toBeInViewport({ ratio: 1 });
});

test("keeps the pattern listbox name before filtering, during filtering, and after clearing", async ({ page }) => {
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Candle pattern", exact: true });
  const results = page.getByRole("listbox");
  await search.click();
  await expect(search).toHaveValue("");
  await expect(results).toHaveAccessibleName("Candle pattern results");

  await search.fill("ham");
  await expect(results.getByRole("option")).toHaveCount(2);
  await search.press("ArrowDown");
  await expect(search).toBeFocused();
  await expect(results).toHaveAccessibleName("Candle pattern results");

  await search.clear();
  await expect(search).toHaveValue("");
  await expect(results.getByRole("option")).toHaveCount(7);
  await expect(results).toHaveAccessibleName("Candle pattern results");
});
