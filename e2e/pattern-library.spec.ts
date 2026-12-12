import { expect, test, type Page } from "@playwright/test";
import { generateMarketHistory } from "../src/entities/market/model/history";
import { beginDrag, captured, forecastPoint, hasInk, observeChart, plot, priceY } from "./chart-probe";

const latest = generateMarketHistory().at(-1);
if (!latest) throw new Error("Missing historical bars.");
const anchor = latest.close;
const baseline = [anchor, anchor + 2, anchor - 1, anchor + 1];

const cases = [
  { name: "Bullish Marubozu", id: "bullish-marubozu", direction: "Bullish", body: 8, upper: 0, lower: 0 },
  { name: "Bearish Marubozu", id: "bearish-marubozu", direction: "Bearish", body: 8, upper: 0, lower: 0 },
  { name: "Doji", id: "doji", direction: "Doji", body: 0, upper: 4, lower: 4 },
  { name: "Hammer", id: "hammer", direction: "Bullish", body: 2, upper: 1, lower: 8 },
  { name: "Inverted Hammer", id: "inverted-hammer", direction: "Bullish", body: 2, upper: 8, lower: 1 },
  { name: "Shooting Star", id: "shooting-star", direction: "Bearish", body: 2, upper: 8, lower: 1 },
  { name: "Spinning Top", id: "spinning-top", direction: "Bullish", body: 2, upper: 5, lower: 5 },
] as const;
// Exact colors from the approved dashboard palette.
const previewColors = {
  Bullish: "rgb(68, 201, 163)",
  Bearish: "rgb(244, 124, 139)",
  Doji: "rgb(180, 164, 243)",
};
const hammer = (open: number) => [open, open + 0.75, open - 2, open + 0.5];
const input = (page: Page, name: string) => page.getByRole("spinbutton", { name, exact: true });
const search = (page: Page) => page.getByRole("combobox", { name: "Candle pattern" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const source = (page: Page, name: string) => page.getByRole("group", { name: `Drag ${name} to chart` });
const ghost = (page: Page) => page.locator("[data-pattern-ghost]");
const option = (page: Page, name: string) => page.getByRole("option", { name: new RegExp(`^${name} `) });
const labels = ["Open", "High", "Low", "Close"];

async function paint(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  }));
}

async function expectCandle(page: Page, [open, high, low, close]: number[]) {
  await expect.poll(() => page.evaluate(() => window.readEditorChart().readCandle())).toEqual({ open, high, low, close });
  await Promise.all([open, high, low, close].map((price, index) =>
    expect(input(page, labels[index])).toHaveValue(price.toFixed(2)),
  ));
}

async function select(page: Page, name: string) {
  await search(page).click();
  await search(page).fill(name);
  await option(page, name).click();
  await expect(source(page, name)).toBeVisible();
}

async function dragStart(page: Page, name = "Hammer") {
  const handle = source(page, name);
  const capture = await handle.evaluateHandle((element) => {
    let id = -1;
    element.addEventListener("pointerdown", (event) => {
      if (event instanceof PointerEvent) id = event.pointerId;
    }, { once: true });
    let released = false;
    const release = element.releasePointerCapture;
    element.releasePointerCapture = (pointerId) => {
      released = true;
      release.call(element, pointerId);
    };
    return {
      captured: () => element.hasPointerCapture(id),
      released: () => released,
      dropCapture: () => { element.releasePointerCapture(id); },
      cancelPointer: () => { element.dispatchEvent(new PointerEvent("pointercancel", { pointerId: id, bubbles: true })); },
    };
  });
  const box = await handle.boundingBox();
  if (!box) throw new Error("Pattern source is outside the document.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect.poll(() => capture.evaluate((state) => state.captured())).toBe(true);
  return capture;
}

async function plotPoint(page: Page, price: number) {
  const { left, width } = await plot(page);
  return { x: Math.round(left + width * 0.35), y: Math.round(await priceY(page, price)) };
}

async function openAt(page: Page, y: number) {
  return page.evaluate((clientY) => {
    const { chart, candles } = window.readEditorChart();
    const price = candles.coordinateToPrice(clientY - chart.chartElement().getBoundingClientRect().top);
    if (price === null) throw new Error("No price at pointer Y.");
    return Math.round(price / 0.25) * 0.25;
  }, y);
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
  await expect.poll(() => page.evaluate(() => Boolean(window.editorChart))).toBe(true);
  await expect.poll(async () => (await plot(page)).range?.from).toBeCloseTo(420, 4);
  await expectCandle(page, baseline);
});
test.afterEach(() => expect(errors).toEqual([]));

test("lists seven pattern previews with the expected sizes and direction colors", async ({ page }) => {
  await search(page).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(7);
  for (const pattern of cases) {
    const item = option(page, pattern.name);
    const preview = item.locator(`[data-pattern-preview="${pattern.id}"]`);
    await expect(item.locator("span.block.text-xs")).toHaveText(/\S/);
    const geometry = await preview.evaluate((element) => {
      const [wick, body] = Array.from(element.children);
      const wickStyle = getComputedStyle(wick);
      const bodyStyle = getComputedStyle(body);
      return {
        body: parseFloat(bodyStyle.height),
        upper: parseFloat(bodyStyle.top) - parseFloat(wickStyle.top),
        lower: parseFloat(wickStyle.height) - parseFloat(bodyStyle.height) -
          parseFloat(bodyStyle.top) + parseFloat(wickStyle.top),
        colors: [bodyStyle.backgroundColor, wickStyle.backgroundColor],
      };
    });
    expect(geometry.body).toBe(Math.max(2, 2 * pattern.body));
    const dojiAdjustment = pattern.body === 0 ? 1 : 0;
    expect(geometry.upper + dojiAdjustment).toBe(pattern.upper * 2);
    expect(geometry.lower + dojiAdjustment).toBe(pattern.lower * 2);
    const expectedColor = previewColors[pattern.direction];
    expect(geometry.colors, `${pattern.name} body and wick colors`).toEqual([expectedColor, expectedColor]);
  }
});

test("searches case-insensitively, exposes empty results and restores focus on Escape", async ({ page }) => {
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(search(page)).toBeFocused();
  expect(await search(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  await search(page).fill("hAMmEr");
  await expect(page.getByRole("option")).toHaveCount(2);
  await expect(option(page, "Hammer")).toBeVisible();
  await expect(option(page, "Inverted Hammer")).toBeVisible();
  await search(page).fill("unmatched");
  await expect(page.getByText("No matching patterns.")).toBeVisible();
  await expect(page.getByRole("option")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(search(page)).toBeFocused();
  await expect(search(page)).toHaveAttribute("aria-expanded", "false");
  await expect(search(page)).toHaveValue("");
  await expectCandle(page, baseline);
});

test("selects through the active descendant without editing and applies from the keyboard", async ({ page }) => {
  await search(page).focus();
  await page.keyboard.press("ArrowUp");
  const last = option(page, "Spinning Top");
  const lastId = await last.getAttribute("id");
  expect(lastId).toBeTruthy();
  await expect(search(page)).toHaveAttribute("aria-activedescendant", lastId ?? "");
  await page.keyboard.press("Enter");
  await expect(search(page)).toBeFocused();
  await expect(search(page)).toHaveAttribute("aria-expanded", "false");
  await expect(source(page, "Spinning Top")).toBeVisible();
  await expectCandle(page, baseline);
  await page.keyboard.press("Tab");
  await expect(button(page, "Apply pattern")).toBeFocused();
  await page.keyboard.press("Enter");
  await expectCandle(page, [anchor, anchor + 1.75, anchor - 1.25, anchor + 0.5]);
});

test("applies all seven patterns in sequence and updates the derived metrics", async ({ page }) => {
  for (const pattern of cases) {
    await select(page, pattern.name);
    await button(page, "Apply pattern").click();
    const close = anchor + (pattern.direction === "Bearish" ? -pattern.body : pattern.body) * 0.25;
    await expectCandle(page, [
      anchor, Math.max(anchor, close) + pattern.upper * 0.25,
      Math.min(anchor, close) - pattern.lower * 0.25, close,
    ]);
    const metrics = page.getByRole("region", { name: "Candle Editor" });
    await expect(metrics.getByText(pattern.direction, { exact: true })).toBeVisible();
    for (const [label, ticks] of [["Body size", pattern.body], ["Upper wick length", pattern.upper], ["Lower wick length", pattern.lower]] as const) {
      await expect(metrics.locator("dt").filter({ hasText: label }).locator("..").locator("dd").first()).toHaveText((ticks * 0.25).toFixed(2));
    }
  }
});

test("drops at the pointer Y and paints at the next-minute slot independently of drop X", async ({ page }) => {
  await select(page, "Hammer");
  const capture = await dragStart(page);
  const point = await plotPoint(page, anchor + 1.37);
  const open = await openAt(page, point.y);
  const before = await plot(page);
  await page.mouse.move(point.x, point.y, { steps: 5 });
  await expect(ghost(page)).toHaveText("Hammer");
  await expect(page.locator('[data-pattern-drop="ready"]')).toBeVisible();
  expect(await captured(page)).toBe(false);
  await expectCandle(page, baseline);

  await page.mouse.up();
  await expect(ghost(page)).toHaveCount(0);
  await expectCandle(page, hammer(open));
  expect(await capture.evaluate((state) => state.released())).toBe(true);
  await capture.dispose();
  expect((await plot(page)).range).toEqual(before.range);
  const placement = await page.evaluate((x) => {
    const { chart, candles, volume, time } = window.readEditorChart();
    const scale = chart.timeScale();
    return {
      time: scale.coordinateToTime(scale.timeToCoordinate(time) ?? -1),
      dropTime: scale.coordinateToTime(x - chart.chartElement().getBoundingClientRect().left),
      history: candles.dataByIndex(500),
      volume: volume.dataByIndex(500),
    };
  }, point.x);
  expect(placement.time).toBe(latest.time + 60);
  expect(placement.dropTime).toBeLessThan(latest.time);
  expect(placement.history).toBeNull();
  expect(placement.volume).toBeNull();
  await expect.poll(async () => hasInk(page, await forecastPoint(page, open + 0.5, 24), [68, 201, 163])).toBe(true);
});

test("rejects the price axis, time axis and coordinates outside the chart", async ({ page }) => {
  await select(page, "Hammer");
  const { left, width, top, height } = await plot(page);
  for (const point of [
    { x: left + width + 12, y: top + height / 2 },
    { x: left + width / 2, y: top + height + 8 },
    { x: left - 5, y: top + height / 2 },
  ]) {
    const capture = await dragStart(page);
    try {
      await page.mouse.move(point.x, point.y);
      await expect(page.locator('[data-pattern-drop="waiting"]')).toBeVisible();
      await page.mouse.up();
      await expect(ghost(page)).toHaveCount(0);
      await expectCandle(page, baseline);
    } finally {
      await capture.dispose();
    }
  }
});

test("rejects invalid chart conversions and patterns extending beyond the practical price limit", async ({ page }) => {
  await select(page, "Hammer");
  await page.evaluate(() => {
    window.readEditorChart().candles.priceScale().setVisibleRange({ from: 999_990, to: 1_000_004 });
  });
  await paint(page);
  const point = await plotPoint(page, 999_999.75);
  expect(await openAt(page, point.y)).toBe(999_999.75);
  const capture = await dragStart(page);
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('[data-pattern-drop="waiting"]')).toBeVisible();
  await page.mouse.up();
  await capture.dispose();
  await expectCandle(page, baseline);

  await page.evaluate(() => { window.readEditorChart().candles.coordinateToPrice = () => null; });
  const badConversion = await dragStart(page);
  await page.mouse.move(point.x, point.y);
  await expect(page.locator('[data-pattern-drop="waiting"]')).toBeVisible();
  await page.mouse.up();
  await badConversion.dispose();
  await expectCandle(page, baseline);
});

test("cancels by Escape, explicit Cancel, capture loss and pointer cancellation", async ({ page }) => {
  await select(page, "Hammer");
  const point = await plotPoint(page, anchor);
  for (const cancel of ["Escape", "Cancel drag", "Capture loss", "Pointer cancel"]) {
    const capture = await dragStart(page);
    await page.mouse.move(point.x, point.y);
    await expect(ghost(page)).toBeVisible();
    if (cancel === "Escape") await page.keyboard.press("Escape");
    if (cancel === "Cancel drag") {
      await button(page, cancel).evaluate((element) => {
        if (element instanceof HTMLButtonElement) element.click();
      });
    }
    if (cancel === "Capture loss") {
      await capture.evaluate((state) => state.dropCapture());
      await page.mouse.move(point.x + 1, point.y);
    }
    if (cancel === "Pointer cancel") {
      await capture.evaluate((state) => state.cancelPointer());
    }
    await expect(ghost(page)).toHaveCount(0);
    expect(await capture.evaluate((state) => state.captured())).toBe(false);
    await page.mouse.up();
    await expectCandle(page, baseline);
    await capture.dispose();
  }
});

test("equal Apply invalidates a focused draft before Enter or blur", async ({ page }) => {
  await select(page, "Hammer");
  const apply = button(page, "Apply pattern");
  await apply.click();
  for (const key of ["Enter", "Tab"]) {
    const open = input(page, "Open");
    await open.fill(String(anchor + 0.25));
    await apply.click();
    await expect(open).toBeFocused();
    await page.keyboard.press(key);
    await expectCandle(page, hammer(anchor));
  }
});

test("Apply uses committed Open during a preview and rejects delayed chart events and same-stack blur", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await paint(page);
  await select(page, "Hammer");
  const draft = anchor + 0.25;
  await input(page, "Open").fill(String(draft));
  const start = await forecastPoint(page, anchor + 0.5);
  const y = await priceY(page, anchor + 1.5);
  await beginDrag(page, start);
  await page.mouse.move(start.x, Math.round(y));
  await expect(input(page, "High")).toHaveValue((anchor + 3).toFixed(2));

  const observation = await page.evaluateHandle(() => {
    const field = document.activeElement;
    if (!(field instanceof HTMLInputElement)) throw new Error("Expected a focused price draft.");
    const { host, readCandle } = window.readEditorChart();
    const release = host.releasePointerCapture;
    let observed: { open: number | undefined; draft: string } | null = null;
    host.releasePointerCapture = (pointerId) => {
      host.releasePointerCapture = release;
      release.call(host, pointerId);
      observed = { open: readCandle()?.open, draft: field.value };
      field.blur();
    };
    return () => observed;
  });
  await button(page, "Apply pattern").evaluate((element) => {
    if (element instanceof HTMLButtonElement) element.click();
  });
  expect.soft(await observation.evaluate((read) => read())).toEqual({ open: anchor, draft: String(draft) });
  await observation.dispose();
  expect.soft(await captured(page)).toBe(false);
  await page.mouse.move(start.x, start.y + 35);
  await page.mouse.up();
  await expectCandle(page, hammer(anchor));
});

test("supports all four handles, body movement and direction changes after applying", async ({ page }) => {
  await select(page, "Spinning Top");
  await button(page, "Apply pattern").click();
  await paint(page);
  const prices = [anchor, anchor + 1.75, anchor - 1.25, anchor + 0.5];
  const offsets = [-24, 0, 0, 24];
  const changes = [-0.25, 0.5, -0.5, 0.25];
  for (let i = 0; i < prices.length; i++) {
    const start = await forecastPoint(page, prices[i], offsets[i]);
    prices[i] += changes[i];
    const y = await priceY(page, prices[i]);
    await beginDrag(page, start);
    await page.mouse.move(start.x, Math.round(y));
    await page.mouse.up();
    await expectCandle(page, prices);
    await paint(page);
  }
  const center = (prices[0] + prices[3]) / 2;
  const body = await forecastPoint(page, center);
  const y = await priceY(page, center + 1);
  await beginDrag(page, body);
  await page.mouse.move(body.x, Math.round(y));
  await page.mouse.up();
  const moved = prices.map((price) => price + 1);
  await expectCandle(page, moved);
  await input(page, "Close").fill(String(moved[0] - 0.25));
  await input(page, "Close").press("Enter");
  await expectCandle(page, [...moved.slice(0, 3), moved[0] - 0.25]);
  await expect(page.getByText("Bearish", { exact: true })).toBeVisible();
});

test("keeps history, scale and chart identity with the slot offscreen, and preserves both resets", async ({ page }) => {
  await select(page, "Hammer");
  const initial = await page.evaluateHandle(() => {
    const probe = window.readEditorChart();
    probe.chart.timeScale().setVisibleLogicalRange({ from: 165, to: 240 });
    probe.candles.priceScale().setVisibleRange({ from: 110, to: 145 });
    return { probe, canvas: probe.host.querySelector("canvas"), data: [probe.candles.data(), probe.volume.data()] };
  });
  await paint(page);
  const before = await plot(page);
  expect(before.x).toBeGreaterThan(before.width);
  expect(before.auto).toBe(false);
  await button(page, "Apply pattern").click();
  await button(page, "Apply pattern").click();
  await expectCandle(page, hammer(anchor));
  expect(await plot(page)).toEqual(before);
  expect(await initial.evaluate(({ probe, canvas, data }) => {
    const after = window.readEditorChart();
    return {
      chart: probe.chart === after.chart,
      canvas: canvas === after.host.querySelector("canvas"),
      history: JSON.stringify(data) === JSON.stringify([after.candles.data(), after.volume.data()]),
    };
  })).toEqual({ chart: true, canvas: true, history: true });
  await initial.dispose();

  await button(page, "Reset view").click();
  await expect.poll(async () => (await plot(page)).range?.from).toBeCloseTo(420, 4);
  expect((await plot(page)).auto).toBe(true);
  await expectCandle(page, hammer(anchor));
  await button(page, "Reset candle").click();
  await expectCandle(page, baseline);
});

test("cleans up when navigation hides the chart and accepts a new drag on return from /spike", async ({ page }) => {
  await select(page, "Hammer");
  const capture = await dragStart(page);
  const point = await plotPoint(page, anchor);
  await page.mouse.move(point.x, point.y);
  await expect(ghost(page)).toBeVisible();
  const readOldCandle = await page.evaluateHandle(() => window.readEditorChart().readCandle);
  await page.evaluate(() => window.next.router.push("/spike"));
  await expect(page).toHaveURL(/\/spike$/);
  await expect(ghost(page)).toHaveCount(0);
  expect(await capture.evaluate((state) => state.released())).toBe(true);
  await capture.dispose();
  await page.mouse.up();
  expect(await readOldCandle.evaluate((read) => read())).toEqual({
    open: baseline[0], high: baseline[1], low: baseline[2], close: baseline[3],
  });
  await readOldCandle.dispose();
  await expect(page.getByText(/Bullish · Prices snap/)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(search(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => Boolean(window.readEditorChart().host.querySelector("canvas")))).toBe(true);
  await expectCandle(page, baseline);
  await expect(ghost(page)).toHaveCount(0);
  await expect(button(page, "Apply pattern")).toBeVisible();
  const next = await dragStart(page);
  const nextPoint = await plotPoint(page, anchor + 0.5);
  const open = await openAt(page, nextPoint.y);
  await page.mouse.move(nextPoint.x, nextPoint.y);
  await expect(ghost(page)).toBeVisible();
  await page.mouse.up();
  await expectCandle(page, hammer(open));
  await next.dispose();
});

test.describe("mobile pattern placement", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 620 } });

  test("fits a narrow screen and accepts and cancels a drag by touch", async ({ page }) => {
    await search(page).tap();
    await search(page).fill("hammer");
    await option(page, "Hammer").tap();
    await expect(search(page)).not.toBeFocused();
    const handle = source(page, "Hammer");
    await expect(handle).toBeVisible();
    await expect(button(page, "Apply pattern")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const scrollBeforeDrag = await page.evaluate(() => window.scrollY);
    const box = await handle.boundingBox();
    if (!box) throw new Error("Missing mobile drag source.");
    const x = Math.round(box.x + box.width / 2);
    const y = Math.round(box.y + box.height / 2);
    const target = await plotPoint(page, anchor + 0.75);
    const open = await openAt(page, target.y);
    const cdp = await page.context().newCDPSession(page);
    type Touch = { id: number; x: number; y: number };
    const touch = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", touchPoints: Touch[] = []) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });

    await touch("touchStart", [{ x, y, id: 1 }]);
    await touch("touchMove", [{ ...target, id: 1 }]);
    await expect(page.locator('[data-pattern-drop="ready"]')).toBeVisible();
    await expectCandle(page, baseline);
    await touch("touchEnd");
    await expectCandle(page, hammer(open));
    await expect(ghost(page)).toHaveCount(0);
    await paint(page);

    await touch("touchStart", [{ x, y, id: 2 }]);
    await touch("touchMove", [{ x: target.x, y: target.y + 50, id: 2 }]);
    await expect(ghost(page)).toBeVisible();
    await touch("touchCancel");
    await expect(ghost(page)).toHaveCount(0);
    await expectCandle(page, hammer(open));
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBeforeDrag);
    await cdp.detach();
  });
});
