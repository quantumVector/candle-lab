import { expect, test, type Page } from "@playwright/test";
import type { UTCTimestamp } from "lightweight-charts";
import { generateMarketHistory } from "../src/entities/market/model/history";
import { beginDrag, captured, forecastPoint, hasInk, observeChart, plot, priceY } from "./chart-probe";

const fields = ["Open", "High", "Low", "Close"] as const;
type Field = (typeof fields)[number];
const history = generateMarketHistory();
const latest = history[history.length - 1];
const base = [latest.close, latest.close + 2, latest.close - 1, latest.close + 1];
const bullish = [68, 201, 163];
const bearish = [244, 124, 139];
const doji = [180, 164, 243];

const input = (page: Page, name: Field) => page.getByRole("spinbutton", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const read = (page: Page) => Promise.all(fields.map(async (field) => Number(await input(page, field).inputValue())));
const expectPrices = (page: Page, prices: number[]) => expect.poll(() => read(page)).toEqual(prices);

async function field(page: Page, name: Field, value: string | number, key = "Enter") {
  await input(page, name).fill(String(value));
  await input(page, name).press(key);
}

async function zoom(page: Page, nearForecast = false) {
  const before = await plot(page);
  await page.mouse.move(before.left + (nearForecast ? before.x : before.width / 2), before.top + before.height / 2);
  await page.mouse.wheel(0, -320);
  await expect.poll(async () => (await plot(page)).spacing).toBeGreaterThan(before.spacing);
}

async function paintedClose(page: Page, price: number, color = bullish) {
  const point = await forecastPoint(page, price, 24);
  return hasInk(page, { x: point.x, y: point.y + 4 }, color);
}

async function waitForDefaultView(page: Page) {
  await expect.poll(() => page.evaluate(() => window.editorChart?.chart.timeScale().getVisibleLogicalRange()?.from))
    .toBeCloseTo(420, 4);
}

async function afterChartPaint(page: Page) {
  // Give the queued chart draw a frame before measuring the next gesture.
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

let errors: string[] = [];
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await observeChart(page);
  await page.goto("/");
  await waitForDefaultView(page);
  await expectPrices(page, base);
});
test.afterEach(() => expect(errors).toEqual([]));

test("paints the next minute and fits the whole forecast at all supported widths", async ({ page }, info) => {
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 960 });
    await page.reload();
    await waitForDefaultView(page);
    await expect.poll(async () => {
      const { x, width, range } = await plot(page);
      return x - 31 >= 0 && x + 31 < width && Math.abs((range?.from ?? 0) - 420) < 1e-4;
    }).toBe(true);
    await expect.poll(() => paintedClose(page, base[3])).toBe(true);
    const { top, height } = await plot(page);
    expect(await priceY(page, base[1])).toBeGreaterThan(top + 7);
    expect(await priceY(page, base[2])).toBeLessThan(top + height - 7);
    const slot = await page.evaluate((last) => {
      const probe = window.readEditorChart();
      const scale = probe.chart.timeScale();
      const x = scale.timeToCoordinate(probe.time);
      const previousX = scale.timeToCoordinate(last);
      const canvas = probe.host.querySelector("canvas");
      if (x === null || previousX === null || !canvas) throw new Error("Missing slot or plot canvas.");
      return {
        time: scale.coordinateToTime(x), spacing: scale.options().barSpacing, distance: x - previousX,
        candle: probe.candles.dataByIndex(500), volume: probe.volume.dataByIndex(500),
        dpr: canvas.width / canvas.getBoundingClientRect().width,
      };
    }, latest.time as UTCTimestamp);
    expect(slot.time).toBe(latest.time + 60);
    expect(slot.distance).toBeCloseTo(slot.spacing, 4);
    expect(slot.candle).toBeNull();
    expect(slot.volume).toBeNull();
    expect(slot.dpr).toBeCloseTo(info.project.use.deviceScaleFactor ?? 1, 1);
  }
});

test("moves the body from Begin, preserves dimensions and commits outside the plot", async ({ page }) => {
  const center = (base[0] + base[3]) / 2;
  const start = await forecastPoint(page, center);
  const mid = await priceY(page, center + 0.5);
  const end = await priceY(page, center + 1);
  const before = await plot(page);
  await beginDrag(page, start);
  await page.mouse.move(start.x, Math.round(mid));
  await expectPrices(page, base.map((price) => price + 0.5));
  await page.mouse.move(before.left - 8, Math.round(end));
  await expectPrices(page, base.map((price) => price + 1));
  await page.mouse.up();
  await expectPrices(page, base.map((price) => price + 1));
  expect(await captured(page)).toBe(false);
  expect((await plot(page)).x).toBe(before.x);
});

test("edits the four handles independently and keeps the last feasible preview", async ({ page }) => {
  const prices = base.slice();
  const offsets = [-24, 0, 0, 24];
  const changes = [0.25, 0.75, -0.5, -0.25];
  for (let index = 0; index < prices.length; index++) {
    const start = await forecastPoint(page, prices[index], offsets[index]);
    prices[index] += changes[index];
    const end = await priceY(page, prices[index]);
    await beginDrag(page, start);
    await page.mouse.move(start.x, Math.round(end));
    await expectPrices(page, prices);
    if (fields[index] === "High") {
      await page.mouse.move(start.x, Math.round(await priceY(page, prices[3] - 0.25)));
      await expectPrices(page, prices);
    }
    await page.mouse.up();
    await expectPrices(page, prices);
    await afterChartPaint(page);
  }
  await expect.poll(() => paintedClose(page, prices[3])).toBe(true);
});

test("syncs fields to the chart through Bullish, Bearish, Doji and coincident zero wicks", async ({ page }) => {
  await field(page, "Close", base[0] - 0.5, "Tab");
  await expect(page.getByText("Bearish", { exact: true })).toBeVisible();
  await expect.poll(() => paintedClose(page, base[0] - 0.5, bearish)).toBe(true);
  await field(page, "Close", base[0]);
  await expect(page.getByText("Doji", { exact: true })).toBeVisible();
  await field(page, "High", base[0]);
  await field(page, "Low", base[0]);
  await expectPrices(page, base.map(() => base[0]));
  for (const offset of [-24, -12, 12, 24]) {
    await expect.poll(async () => {
      const point = await forecastPoint(page, base[0], offset);
      return hasInk(page, { ...point, y: point.y + 4 }, doji);
    }).toBe(true);
  }
  for (const label of ["Body size", "Upper wick length", "Lower wick length", "Full range"]) {
    await expect(page.locator("dt").filter({ hasText: label }).locator("..").locator("dd").first()).toHaveText("0.00");
  }
  const high = await forecastPoint(page, base[0], -12);
  const higher = await priceY(page, base[0] + 1);
  await beginDrag(page, high);
  await page.mouse.move(high.x, Math.round(higher));
  await page.mouse.up();
  await expectPrices(page, [base[0], base[0] + 1, base[0], base[0]]);
  await field(page, "Close", base[0] + 0.5);
  await expect(page.getByText("Bullish", { exact: true })).toBeVisible();
  await expect.poll(() => paintedClose(page, base[0] + 0.5)).toBe(true);
});

test("snaps input and rolls back invalid or escaped drafts", async ({ page }) => {
  await field(page, "Close", base[3] + 0.13);
  await expect(input(page, "Close")).toHaveValue((base[3] + 0.25).toFixed(2));
  await field(page, "High", "");
  await expect(input(page, "High")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByRole("alert").filter({ hasText: "OHLC bounds" })).toBeVisible();
  await field(page, "Low", base[1] + 1, "Tab");
  await expect(input(page, "Low")).toHaveAttribute("aria-invalid", "true");
  await field(page, "Open", base[3], "Escape");
  await input(page, "Open").press("Tab");
  await expectPrices(page, [base[0], base[1], base[2], base[3] + 0.25]);
});

test("plots signed price limits and keeps larger valid OHLC editable in the panel", async ({ page }) => {
  await field(page, "High", 1_000_000);
  await field(page, "Low", -1_000_000);
  await expect.poll(async () => (await plot(page)).priceRange).toEqual({ from: -1_000_000, to: 1_000_000 });
  const conversions = await page.evaluate(() => {
    const { candles } = window.readEditorChart();
    return [-1_000_000, -999_999.75, 0, 999_999.75, 1_000_000].map((price) => {
      const coordinate = candles.priceToCoordinate(price);
      const projected = coordinate === null ? null : candles.coordinateToPrice(coordinate);
      if (projected === null) throw new Error("Expected a bidirectional price transform.");
      return projected;
    });
  });
  expect(conversions.map((price) => Math.round(price * 4) / 4)).toEqual(
    [-1_000_000, -999_999.75, 0, 999_999.75, 1_000_000],
  );
  await field(page, "Low", base[2]);
  const large = 10 ** 15;
  await field(page, "High", large);
  await expect(input(page, "High")).toHaveValue(large.toFixed(2));
  await expect(page.getByRole("status").filter({ hasText: "Forecast outside the chart price range" })).toBeVisible();
  await expect.poll(() => paintedClose(page, base[3])).toBe(false);
  await expect.poll(async () => (await plot(page)).priceRange?.to).toBeLessThan(200);
  await field(page, "High", base[1]);
  await expect.poll(() => paintedClose(page, base[3])).toBe(true);
});

async function previewBody(page: Page) {
  const [open, , , close] = await read(page);
  const center = (open + close) / 2;
  const start = await forecastPoint(page, center);
  const y = await priceY(page, center + 1);
  await beginDrag(page, start);
  await page.mouse.move(start.x, Math.round(y));
  await expect(input(page, "Open")).toHaveValue((open + 1).toFixed(2));
  return start;
}

test("Escape and browser loss of capture roll back a preview", async ({ page }) => {
  await previewBody(page);
  await page.keyboard.press("Escape");
  await expectPrices(page, base);
  await expect.poll(() => captured(page)).toBe(false);
  await page.mouse.up();
  await previewBody(page);
  await page.evaluate(() => window.readEditorChart().releaseCapture());
  await page.mouse.move(100, 200);
  await page.mouse.up();
  await expectPrices(page, base);
  await expect.poll(async () => (await plot(page)).auto).toBe(true);
});

test.describe("field draft synchronization", () => {
  const draft = base[0] + 0.75;
  const moved = base.map((price) => price + 1);
  const higher = [base[0], base[1] + 1, base[2], base[3]];
  const draftEdit = [draft, ...base.slice(1)];

  async function expectCandle(page: Page, expected: number[]) {
    await expectPrices(page, expected);
    expect(await page.evaluate(() => window.readEditorChart().readCandle())).toEqual({
      open: expected[0], high: expected[1], low: expected[2], close: expected[3],
    });
  }

  async function preview(page: Page, target: "body" | "high" = "body", open = draft) {
    await input(page, "Open").fill(String(open));
    const startPrice = target === "body" ? (base[0] + base[3]) / 2 : base[1];
    const point = await forecastPoint(page, startPrice);
    const y = await priceY(page, startPrice + 1);
    await beginDrag(page, point);
    await page.mouse.move(point.x, Math.round(y));
    await expect(input(page, "High")).toHaveValue((base[1] + 1).toFixed(2));
    await expect(input(page, "Open")).toBeFocused();
    await expect(input(page, "Open")).toHaveValue(String(open));
    return point;
  }

  test("Tab immediately after a body Commit cannot save the prior draft", async ({ page }) => {
    await preview(page);
    await page.mouse.up();
    await page.keyboard.press("Tab");
    await expectCandle(page, moved);
  });

  test("Enter immediately after a handle Commit cannot save the prior draft", async ({ page }) => {
    await preview(page, "high");
    await page.mouse.up();
    await page.keyboard.press("Enter");
    await expectCandle(page, higher);
  });

  for (const key of ["Enter", "Tab"] as const) {
    test(`${key} during capture saves the draft before a delayed pointer up`, async ({ page }) => {
      const open = base[0] - 0.5;
      const committed = [open, ...base.slice(1)];
      // This Open is valid against Begin and below the preview's Low.
      const point = await preview(page, "body", open);
      await page.keyboard.press(key);
      await expectCandle(page, committed);
      await expect.poll(() => captured(page)).toBe(false);
      await page.mouse.move(point.x, point.y + 30);
      await page.mouse.up();
      await expectCandle(page, committed);
    });
  }

  test("Escape cancels the chart preview and keeps the focused draft", async ({ page }) => {
    await preview(page);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await expect(input(page, "High")).toHaveValue(base[1].toFixed(2));
    await expect(input(page, "Open")).toHaveValue(String(draft));
    await page.keyboard.press("Enter");
    await expectCandle(page, draftEdit);
  });

  test("a gesture that returns to the Begin prices keeps the draft", async ({ page }) => {
    const point = await preview(page);
    await page.mouse.move(point.x, point.y);
    await page.mouse.up();
    await expect(input(page, "High")).toHaveValue(base[1].toFixed(2));
    await expect(input(page, "Open")).toHaveValue(String(draft));
    await page.keyboard.press("Tab");
    await expectCandle(page, draftEdit);
  });

  test("Reset candle invalidates a still-focused draft at the baseline", async ({ page }) => {
    await input(page, "Open").fill(String(draft));
    // Activate Reset without moving focus so blur follows the reset.
    await button(page, "Reset candle").evaluate((element) => {
      if (!(element instanceof HTMLButtonElement)) throw new Error("Expected the reset button.");
      element.click();
    });
    await expect(input(page, "Open")).toBeFocused();
    await page.keyboard.press("Tab");
    await expectCandle(page, base);
  });

  test("a Commit refreshes the focused field and the next draft can be saved", async ({ page }) => {
    await preview(page);
    await page.mouse.up();
    await expectCandle(page, moved);
    await expect(input(page, "Open")).toBeFocused();
    await field(page, "Open", moved[0] + 0.25);
    await expectCandle(page, [moved[0] + 0.25, ...moved.slice(1)]);
  });

  test("blur in the Commit call stack checks the Store before React renders", async ({ page }) => {
    await preview(page);
    const observation = await page.evaluateHandle(() => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLInputElement)) throw new Error("Expected the focused draft input.");
      const { host, readCandle } = window.readEditorChart();
      const release = host.releasePointerCapture;
      let openAtBlur: number | undefined;
      let textAtBlur: string | undefined;

      // Blur as capture is released inside the Store's Commit notification.
      host.releasePointerCapture = (pointerId) => {
        host.releasePointerCapture = release;
        release.call(host, pointerId);
        openAtBlur = readCandle()?.open;
        textAtBlur = focused.value;
        focused.blur();
      };
      return () => ({ openAtBlur, textAtBlur });
    });
    await page.mouse.up();
    expect(await observation.evaluate((read) => read())).toEqual({
      openAtBlur: moved[0], textAtBlur: String(draft),
    });
    await observation.dispose();
    await expectCandle(page, moved);
  });
});

test("Reset candle invalidates an active gesture and ignores its subsequent events", async ({ page }) => {
  await field(page, "High", base[1] + 1);
  const point = await previewBody(page);
  await button(page, "Reset candle").focus();
  await page.keyboard.press("Enter");
  await expectPrices(page, base);
  await expect.poll(() => captured(page)).toBe(false);
  await page.mouse.move(point.x, point.y - 80);
  await page.mouse.up();
  await expectPrices(page, base);
});

test("resize cancels previews, and a changed price mapping cannot commit on release", async ({ page }) => {
  await previewBody(page);
  const before = await plot(page);
  await page.setViewportSize({ width: 768, height: 780 });
  await page.mouse.up();
  await expectPrices(page, base);
  await expect.poll(() => captured(page)).toBe(false);
  await expect.poll(async () => (await plot(page)).width).toBeLessThan(before.width);
  await afterChartPaint(page);

  await page.evaluate(() => window.readEditorChart().candles.priceScale().setAutoScale(false));
  await previewBody(page);
  await page.evaluate(() => window.readEditorChart().candles.priceScale().setVisibleRange({ from: 100, to: 180 }));
  await page.mouse.up();
  await expectPrices(page, base);
  const state = await plot(page);
  expect(state.auto).toBe(false);
  expect(state.priceRange).toEqual({ from: 100, to: 180 });
});

test("Reset view cancels the gesture, resets both scales and keeps committed prices", async ({ page }) => {
  await field(page, "High", base[1] + 0.25);
  const initial = await plot(page);
  await zoom(page, true);
  await page.evaluate(() => window.readEditorChart().candles.priceScale().setAutoScale(false));
  await previewBody(page);
  await button(page, "Reset view").focus();
  await page.keyboard.press("Enter");
  await page.mouse.up();
  await expectPrices(page, [base[0], base[1] + 0.25, base[2], base[3]]);
  await expect.poll(async () => (await plot(page)).range).toEqual(initial.range);
  await expect.poll(async () => (await plot(page)).auto).toBe(true);
});

test("retains chart identity, immutable history and the independent volume scale", async ({ page }) => {
  const canvas = await page.getByRole("region", { name: "Synthetic candlestick and volume chart" })
    .locator("canvas").first().elementHandle();
  const readSeries = () => page.evaluate(() => {
    const { candles, volume } = window.readEditorChart();
    return { candles: candles.data(), volume: volume.data(), volumeScale: volume.priceScale().getVisibleRange() };
  });
  const original = await readSeries();
  expect(original.candles).toEqual(history.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })));
  expect(original.volume).toEqual(history.map(({ time, open, close, volume }) => ({
    time, value: volume, color: close >= open ? "#33c49b80" : "#f4718080",
  })));
  await previewBody(page);
  await page.mouse.up();
  await field(page, "High", 210);
  await expect.poll(async () => (await plot(page)).priceRange?.to).toBe(210);
  expect(await readSeries()).toEqual(original);
  await button(page, "Reset candle").click();
  const snapshot = await readSeries();
  expect(snapshot.candles).toEqual(original.candles);
  expect(snapshot.volume).toEqual(original.volume);
  expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true);
});

test("blocks conflicting navigation during capture and restores zoom, pan and manual scaling", async ({ page }) => {
  const start = await previewBody(page);
  const frozen = await plot(page);
  expect(frozen.auto).toBe(false);
  await page.mouse.move(start.x - 100, start.y - 40);
  await page.mouse.wheel(0, -320);
  expect((await plot(page)).range).toEqual(frozen.range);
  expect((await plot(page)).priceRange).toEqual(frozen.priceRange);
  await page.mouse.up();
  await zoom(page);

  await button(page, "Reset view").click();
  const state = await plot(page);
  const axis = { x: state.left + state.width + 20, y: state.top + state.height / 2 };
  await page.mouse.move(axis.x, axis.y);
  await page.mouse.down();
  await page.mouse.move(axis.x, axis.y + 65, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await plot(page)).auto).toBe(false);
  const manual = await plot(page);
  const body = await read(page);
  await beginDrag(page, await forecastPoint(page, (body[0] + body[3]) / 2));
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expectPrices(page, body);
  expect((await plot(page)).priceRange).toEqual(manual.priceRange);
  expect((await plot(page)).auto).toBe(false);

  await page.mouse.move(manual.left + manual.width / 2, manual.top + manual.height / 2);
  await page.mouse.down();
  await page.mouse.move(manual.left + manual.width / 2 + 100, manual.top + manual.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await plot(page)).range?.from).toBeLessThan(manual.range?.from ?? 0);
});

async function positionPastRightEdge(page: Page, gap: number) {
  await page.evaluate((gap) => {
    const { chart, time } = window.readEditorChart();
    const scale = chart.timeScale();
    const x = scale.timeToCoordinate(time);
    if (x === null) throw new Error("Missing forecast slot.");
    const delta = chart.paneSize().width + gap - x;
    scale.scrollToPosition(scale.scrollPosition() - delta / scale.options().barSpacing, false);
  }, gap);
  await expect.poll(async () => {
    const { x, width } = await plot(page);
    return Math.abs(x - width - gap);
  }).toBeLessThan(1);
}

test("a clipped handle remains painted and interactive until the forecast fully leaves the plot", async ({ page }) => {
  await field(page, "High", 176);
  await positionPastRightEdge(page, 27);
  const partial = await plot(page);
  expect(partial.priceRange?.to).toBe(176);
  const point = { x: Math.floor(partial.left + partial.width - 1), y: Math.round(await priceY(page, base[0])) };
  await expect.poll(() => hasInk(page, point, bullish)).toBe(true);
  await beginDrag(page, point);
  await page.keyboard.press("Escape");
  await page.mouse.up();

  await positionPastRightEdge(page, 35);
  await expect.poll(async () => (await plot(page)).priceRange?.to).toBeLessThan(176);
  const hidden = await plot(page);
  const edge = {
    x: Math.floor(hidden.left + hidden.width - 1),
    y: Math.round(await priceY(page, base[0])),
  };
  expect(await hasInk(page, edge, bullish)).toBe(false);
  await page.mouse.move(edge.x, edge.y);
  await page.mouse.down();
  expect(await captured(page)).toBe(false);
  await page.mouse.up();
  await expectPrices(page, [base[0], 176, base[2], base[3]]);
});

test("unmount cancels an active gesture and /spike remains editable", async ({ page }) => {
  await previewBody(page);
  await page.evaluate(() => window.next.router.push("/spike"));
  await expect(page).toHaveURL(/\/spike$/);
  await expect.poll(() => page.evaluate(() => window.editorChart?.disposedWithCapture)).toBe(false);
  await page.mouse.up();
  const spikeClose = page.getByRole("spinbutton", { name: "Close", exact: true }).filter({ visible: true });
  const spikeOpen = page.getByRole("spinbutton", { name: "Open", exact: true }).filter({ visible: true });
  await spikeClose.fill(await spikeOpen.inputValue());
  await spikeClose.press("Enter");
  await expect(page.getByText(/Doji.*Prices snap/)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expectPrices(page, base);
  await expect.poll(() => paintedClose(page, base[3])).toBe(true);
});

test.describe("touch emulation", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 510 } });

  test("edits and cancels by touch, then pans, pinches and scrolls the page", async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    type Touch = { id: number; x: number; y: number };
    const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", touchPoints: Touch[] = []) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });

    const dragByTouch = async (extra: number) => {
      const [open, , , close] = await read(page);
      const center = (open + close) / 2;
      const point = await forecastPoint(page, center);
      const endY = await priceY(page, center + extra);
      await touch("touchStart", [{ ...point, id: 1 }]);
      await expect.poll(() => captured(page)).toBe(true);
      await touch("touchMove", [{ id: 1, x: point.x, y: Math.round(endY) }]);
      await expect(input(page, "Open")).toHaveValue((open + extra).toFixed(2));
    };

    await dragByTouch(1);
    await touch("touchEnd");
    const committed = base.map((price) => price + 1);
    await expectPrices(page, committed);
    await dragByTouch(-0.5);
    await touch("touchCancel");
    await expectPrices(page, committed);
    await expect.poll(() => captured(page)).toBe(false);

    const p = await plot(page);
    const x = Math.round(p.left + p.width / 2);
    const y = Math.round(p.top + p.height * 0.65);
    await touch("touchStart", [{ id: 1, x, y }]);
    for (const dx of [20, 40, 60]) await touch("touchMove", [{ id: 1, x: x + dx, y }]);
    await touch("touchEnd");
    await expect.poll(async () => (await plot(page)).range?.from).toBeLessThan(p.range?.from ?? 0);

    const spacing = (await plot(page)).spacing;
    await touch("touchStart", [{ id: 1, x: x - 20, y }]);
    await touch("touchStart", [{ id: 1, x: x - 20, y }, { id: 2, x: x + 20, y }]);
    for (const dx of [30, 50, 70]) {
      await touch("touchMove", [{ id: 1, x: x - dx, y }, { id: 2, x: x + dx, y }]);
    }
    await touch("touchEnd");
    await expect.poll(async () => (await plot(page)).spacing).toBeGreaterThan(spacing);

    await touch("touchStart", [{ id: 1, x, y }]);
    for (const dy of [25, 45, 65, 100]) await touch("touchMove", [{ id: 1, x, y: y - dy }]);
    await touch("touchEnd");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expectPrices(page, committed);
  });
});
