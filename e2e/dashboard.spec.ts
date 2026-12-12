import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { beginDrag, captured, forecastPoint, hasInk, observeChart, plot, priceY } from "./chart-probe";

const chart = (page: Page) => page.getByRole("region", { name: "Synthetic candlestick and volume chart" });
const probabilities = (page: Page) => page.getByRole("region", { name: "Probabilities" });
const price = (page: Page, name: string) => page.getByRole("spinbutton", { name, exact: true });
const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const search = (page: Page) => page.getByRole("combobox", { name: "Candle pattern" });
const options = (page: Page) => page.getByRole("listbox");
const baseline = { open: 127.5, high: 129.5, low: 126.5, close: 128.5 };
const names = ["Open", "High", "Low", "Close"] as const;

async function expectCandle(page: Page, expected: typeof baseline) {
  await expect.poll(() => page.evaluate(() => window.readEditorChart().readCandle())).toEqual(expected);
  for (const [index, value] of Object.values(expected).entries()) {
    await expect(price(page, names[index])).toHaveValue(value.toFixed(2));
  }
}

async function setPrice(page: Page, name: string, value: number) {
  await price(page, name).fill(String(value));
  await price(page, name).press("Enter");
}

async function selectPattern(page: Page, name: string) {
  await search(page).fill(name);
  await search(page).press("ArrowDown");
  await search(page).press("Enter");
}

async function paint(page: Page) {
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}

const errorsByPage = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  errorsByPage.set(page, errors);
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
test.afterEach(({ page }) => expect(errorsByPage.get(page)).toEqual([]));

type BrowserNode = {
  backendNodeId: number;
  attributes?: string[];
  children?: BrowserNode[];
  shadowRoots?: BrowserNode[];
};

function textViewport(node: BrowserNode): BrowserNode | undefined {
  const index = node.attributes?.indexOf("id") ?? -1;
  if (index >= 0 && node.attributes?.[index + 1] === "editing-view-port") return node;
  for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
    const found = textViewport(child);
    if (found) return found;
  }
}

async function expectPriceReadable(page: Page, cdp: CDPSession, name: typeof names[number], value: number) {
  const field = price(page, name);
  await expect(field).toHaveValue(value.toFixed(2));
  await expect(field).not.toBeFocused();
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const { result: input } = await cdp.send("Runtime.evaluate", {
    expression: `document.querySelectorAll('input[type="number"]')[${names.indexOf(name)}]`,
    objectGroup: "price-readability",
  });
  const { node } = await cdp.send("DOM.describeNode", { objectId: input.objectId, depth: -1, pierce: true });
  const viewport = textViewport(node);
  if (!viewport) throw new Error("The Chromium number input text viewport is missing.");
  const { object } = await cdp.send("DOM.resolveNode", {
    backendNodeId: viewport.backendNodeId,
    objectGroup: "price-readability",
  });
  const { result } = await cdp.send("Runtime.callFunctionOn", {
    objectId: object.objectId,
    functionDeclaration: `function () {
      const textNode = document.createTreeWalker(this, NodeFilter.SHOW_TEXT).nextNode();
      if (!textNode) throw new Error("The number input has no rendered text.");
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const text = range.getBoundingClientRect();
      const clip = this.getBoundingClientRect();
      return { text: this.textContent, textWidth: text.width, clipWidth: clip.width,
        spareLeft: text.left - clip.left, spareRight: clip.right - text.right };
    }`,
    returnByValue: true,
  });
  await cdp.send("Runtime.releaseObjectGroup", { objectGroup: "price-readability" });
  const metrics = result.value;
  expect(metrics.text.replace(",", ".")).toBe(value.toFixed(2));
  expect(metrics.textWidth, `${name} text at ${page.viewportSize()?.width}px`).toBeLessThanOrEqual(metrics.clipWidth + 0.5);
  expect(metrics.spareLeft, `${name} beginning is visible`).toBeGreaterThanOrEqual(-0.5);
  expect(metrics.spareRight, `${name} fraction is visible`).toBeGreaterThanOrEqual(-0.5);
}

async function expectCompactPrices(page: Page) {
  const fields = page.getByRole("region", { name: "Candle Editor" }).getByRole("spinbutton");
  await expect(async () => {
    // Read all boxes in one layout snapshot while reset can also move the scroll anchor.
    const boxes = await fields.evaluateAll((elements) => elements.map((element) => {
      const { x, y, width } = element.getBoundingClientRect();
      return { x, y, width };
    }));
    expect(boxes).toHaveLength(4);
    for (const index of [0, 2]) {
      const [left, right] = [boxes[index], boxes[index + 1]];
      expect(Math.abs(left.y - right.y)).toBeLessThan(0.5);
      expect(Math.abs(left.width - right.width)).toBeLessThan(0.5);
      expect(left.x + left.width).toBeLessThan(right.x);
    }
  }).toPass({ timeout: 3000 });
}

test("FIX-01 renders full signed OHLC text and restores compact fields across supported widths", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  const high = Number.MAX_SAFE_INTEGER / 4;
  const low = -2_251_799_813_684_000.75;
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expectCompactPrices(page);
    await price(page, "High").fill(high.toFixed(2));
    await price(page, "High").press("Enter");
    await expectCandle(page, { ...baseline, high });
    await expectPriceReadable(page, cdp, "High", high);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await button(page, "Reset candle").press("Enter");

    const signed = { open: low + 1.25, high: low + 3, low, close: low + 2 };
    for (const [name, value] of [["Low", signed.low], ["Open", signed.open], ["Close", signed.close], ["High", signed.high]] as const) {
      await price(page, name).fill(value.toFixed(2));
      await price(page, name).press("Tab");
    }
    await button(page, "Reset candle").focus();
    await expectCandle(page, signed);
    for (const [index, value] of Object.values(signed).entries()) {
      await expectPriceReadable(page, cdp, names[index], value);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    await button(page, "Reset candle").press("Enter");
    await expectCandle(page, baseline);
    await expectCompactPrices(page);
  }
  await cdp.detach();
});

test("FIX-01 holds the keyboard range until the last key and clears it on focus loss", async ({ page }) => {
  const upper = slider(page, "Upper wick length");
  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("ArrowDown");
  await expect(upper).toHaveValue("7.75");
  await page.keyboard.up("ArrowDown");
  await expect(upper).toHaveAttribute("max", "12");
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("7.5");
  await expect(upper).toHaveAttribute("max", "12");
  await page.keyboard.up("ArrowLeft");
  await expect(upper).toHaveAttribute("max", "8");
  await expectCandle(page, { ...baseline, high: 136 });

  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveAttribute("max", "12");
  await price(page, "High").focus();
  await expect(upper).toHaveAttribute("max", "8");
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("8");
  await page.keyboard.up("ArrowLeft");
  await upper.press("ArrowLeft");
  await expect(upper).toHaveValue("7.75");

  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveAttribute("max", "12");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(upper).toHaveAttribute("max", "8");
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("8");
  await page.keyboard.up("ArrowLeft");
  await upper.press("ArrowLeft");
  await expectCandle(page, { ...baseline, high: 136.25 });
});

test("FIX-01 releases a superseded pointer range before pointerup and protects the next interaction", async ({ page }) => {
  const upper = slider(page, "Upper wick length");
  const revision = () => page.evaluate(() => window.readEditorChart().readRevision());
  await setPrice(page, "High", 143.75);
  await expect(upper).toHaveValue("15.25");
  await expect(upper).toHaveAttribute("max", "16");
  const box = await upper.boundingBox();
  if (!box) throw new Error("Upper wick slider is missing.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.94, y);
  await page.mouse.down();
  await expect(upper).toHaveAttribute("max", "16");
  const beforeExternal = await revision();

  await setPrice(page, "High", 145.5);
  await expect(upper).toHaveValue("17");
  await expect(upper).toHaveAttribute("max", "20");
  await expectCandle(page, { ...baseline, high: 145.5 });
  expect(await revision()).toBe(beforeExternal + 1);
  await setPrice(page, "High", 129.5);
  await expect(upper).toHaveValue("1");
  await expect(upper).toHaveAttribute("max", "8");
  await page.mouse.move(box.x + box.width * 0.5, y, { steps: 4 });
  await expectCandle(page, baseline);
  await expect(upper).toHaveValue("1");
  expect(await revision()).toBe(beforeExternal + 2);

  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("8");
  await expect(upper).toHaveAttribute("max", "12");
  await page.mouse.move(box.x + box.width * 0.85, y, { steps: 4 });
  await page.mouse.up();
  await expect(upper).toHaveValue("8");
  await expect(upper).toHaveAttribute("max", "12");
  expect(await revision()).toBe(beforeExternal + 4);
  await page.keyboard.up("ArrowLeft");
  await expect(upper).toHaveAttribute("max", "8");
  await expectCandle(page, { ...baseline, high: 136.5 });
  await upper.press("ArrowLeft");
  await expectCandle(page, { ...baseline, high: 136.25 });
});

function readSlider(input: Locator) {
  return input.evaluate((element) => {
    if (!(element instanceof HTMLInputElement)) throw new Error("The slider is not a native input.");
    const { readCandle, readRevision } = window.readEditorChart();
    return { candle: readCandle(), revision: readRevision(), size: element.value, maximum: element.max };
  });
}

function recordSliderEvents(input: Locator) {
  return input.evaluateHandle((element) => {
    const trace = { blurs: 0, inputs: 0, releases: 0, presses: [] as number[] };
    window.addEventListener("blur", (event) => { if (event.isTrusted) trace.blurs++; });
    for (const name of ["pointerup", "pointercancel"] as const) {
      window.addEventListener(name, (event) => { if (event.isTrusted) trace.releases++; }, true);
    }
    element.addEventListener("input", (event) => { if (event.isTrusted) trace.inputs++; });
    element.addEventListener("pointerdown", (event) => {
      if (event instanceof PointerEvent && event.isTrusted) trace.presses.push(event.pointerId);
    });
    return trace;
  });
}

async function focusTab(page: Page) {
  await page.bringToFront();
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(true);
}

async function useRealTabFocus(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send("Emulation.setFocusEmulationEnabled", { enabled: false });
  await focusTab(page);
  return client;
}

async function startUpperWickDrag(page: Page, upper: Locator) {
  await setPrice(page, "High", 143.75);
  const box = await upper.boundingBox();
  if (!box) throw new Error("Upper wick slider is missing.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.9, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, y);
  await expect(upper).toHaveAttribute("max", "16");
  return { x: box.x, width: box.width, y };
}

test("FIX-02 blocks trusted input from a superseded drag after switching tabs", async ({ page }) => {
  const client = await useRealTabFocus(page);
  const upper = slider(page, "Upper wick length");
  const trace = await recordSliderEvents(upper);
  const { x, width, y } = await startUpperWickDrag(page, upper);
  const beforeExternal = await readSlider(upper);

  await setPrice(page, "High", 145.5);
  await expect.poll(() => readSlider(upper)).toEqual({
    candle: { ...baseline, high: 145.5 }, revision: beforeExternal.revision + 1, size: "17", maximum: "20",
  });
  await setPrice(page, "High", 129.5);
  const committed = { candle: baseline, revision: beforeExternal.revision + 2, size: "1", maximum: "8" };
  await expect.poll(() => readSlider(upper)).toEqual(committed);

  const other = await page.context().newPage();
  await focusTab(other);
  await expect.poll(async () => (await trace.jsonValue()).blurs).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.hasFocus())).toBe(false);
  await focusTab(page);
  const beforeLate = await trace.jsonValue();
  await page.mouse.move(x + width * 0.7, y, { steps: 4 });
  await page.mouse.up();
  const afterLate = await trace.jsonValue();
  expect(afterLate.inputs, "the cancelled native drag emitted input after refocus").toBeGreaterThan(beforeLate.inputs);
  expect(afterLate.releases).toBeGreaterThan(beforeLate.releases);
  await expect.poll(() => readSlider(upper)).toEqual(committed);
  await expectCandle(page, baseline);
  await other.close();
  await trace.dispose();
  await client.detach();
});

test("FIX-02 ends an active range on tab blur and keeps a fresh keyboard hold on old release", async ({ page }) => {
  const client = await useRealTabFocus(page);
  const upper = slider(page, "Upper wick length");
  const trace = await recordSliderEvents(upper);
  const { x, width, y } = await startUpperWickDrag(page, upper);
  const held = await readSlider(upper);
  expect(Number(held.size)).toBeLessThan(8);

  const other = await page.context().newPage();
  await focusTab(other);
  await expect.poll(async () => (await trace.jsonValue()).blurs).toBeGreaterThan(0);
  await focusTab(page);
  const afterBlur = { ...held, maximum: "8" };
  await expect.poll(() => readSlider(upper)).toEqual(afterBlur);
  const beforeLate = await trace.jsonValue();
  await page.mouse.move(x + width * 0.55, y, { steps: 4 });
  expect((await trace.jsonValue()).inputs).toBeGreaterThan(beforeLate.inputs);
  await expect.poll(() => readSlider(upper)).toEqual(afterBlur);

  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  const keyboard = { candle: { ...baseline, high: 136.5 }, revision: held.revision + 2, size: "8", maximum: "12" };
  await expect.poll(() => readSlider(upper)).toEqual(keyboard);
  const beforeRelease = await trace.jsonValue();
  await page.mouse.move(x + width * 0.85, y, { steps: 4 });
  await page.mouse.up();
  const afterRelease = await trace.jsonValue();
  expect(afterRelease.inputs).toBeGreaterThan(beforeRelease.inputs);
  expect(afterRelease.releases).toBeGreaterThan(beforeRelease.releases);
  await expect.poll(() => readSlider(upper)).toEqual(keyboard);
  await page.keyboard.up("ArrowLeft");
  await expect.poll(() => readSlider(upper)).toEqual({ ...keyboard, maximum: "8" });
  await expectCandle(page, { ...baseline, high: 136.5 });
  await other.close();
  await trace.dispose();
  await client.detach();
});

test("FIX-02 accepts fresh keyboard and pointer input after a release on another tab", async ({ page }) => {
  const client = await useRealTabFocus(page);
  const upper = slider(page, "Upper wick length");
  const trace = await recordSliderEvents(upper);
  const { x, width, y } = await startUpperWickDrag(page, upper);
  const held = await readSlider(upper);
  const beforeBlur = await trace.jsonValue();
  expect(beforeBlur.presses).toHaveLength(1);
  const other = await page.context().newPage();
  await focusTab(other);
  await expect.poll(async () => (await trace.jsonValue()).blurs).toBeGreaterThan(0);
  const otherClient = await other.context().newCDPSession(other);
  await otherClient.send("Input.dispatchMouseEvent", {
    type: "mouseReleased", x: 50, y: 50, button: "left", buttons: 0, clickCount: 1,
  });
  await focusTab(page);
  expect((await trace.jsonValue()).releases).toBe(beforeBlur.releases);
  await expect.poll(() => readSlider(upper)).toEqual({ ...held, maximum: "8" });

  await upper.press("ArrowRight");
  const keyboardSize = Number(held.size) + 0.25;
  await expect.poll(() => readSlider(upper)).toEqual({
    candle: { ...baseline, high: baseline.close + keyboardSize },
    revision: held.revision + 1, size: String(keyboardSize), maximum: "8",
  });

  // Touch supplies a different primary pointer ID even though the app missed the mouse release.
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart", touchPoints: [{ x: x + width * 0.72, y }],
  });
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const afterTouch = await readSlider(upper);
  const presses = (await trace.jsonValue()).presses;
  expect(presses).toHaveLength(2);
  expect(presses[1]).not.toBe(presses[0]);
  expect(afterTouch.revision).toBeGreaterThan(held.revision + 1);
  expect(Number(afterTouch.size)).toBeGreaterThan(keyboardSize);
  expect(afterTouch.maximum).toBe("8");
  await expectCandle(page, { ...baseline, high: baseline.close + Number(afterTouch.size) });

  const sendMouse = (type: "mousePressed" | "mouseMoved" | "mouseReleased", fraction: number) =>
    client.send("Input.dispatchMouseEvent", {
      type, x: x + fraction * width, y, button: "left",
      buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1,
      force: type === "mouseReleased" ? 0 : 0.5,
    });
  await sendMouse("mousePressed", 0.72);
  await sendMouse("mouseMoved", 0.45);
  await sendMouse("mouseReleased", 0.45);
  const freshDrag = await readSlider(upper);
  expect(freshDrag.revision).toBeGreaterThan(afterTouch.revision);
  expect(Number(freshDrag.size)).toBeLessThan(Number(afterTouch.size));
  expect(freshDrag.maximum).toBe("8");
  await expectCandle(page, { ...baseline, high: baseline.close + Number(freshDrag.size) });
  await otherClient.detach();
  await other.close();
  await trace.dispose();
  await client.detach();
});

test("edits independent dimensions in quarter steps and displays zero values", async ({ page }) => {
  const body = slider(page, "Body size");
  const upper = slider(page, "Upper wick length");
  const lower = slider(page, "Lower wick length");
  for (const input of [body, upper, lower]) {
    await expect(input).toHaveAttribute("min", "0");
    await expect(input).toHaveAttribute("max", "8");
    await expect(input).toHaveAttribute("step", "0.25");
    await expect(input).toHaveAttribute("aria-valuetext", "1.00 price units");
  }
  await body.focus();
  expect(await body.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
  await body.press("ArrowRight");
  await expectCandle(page, { ...baseline, high: 129.75, close: 128.75 });
  await expect.poll(async () => {
    const close = await forecastPoint(page, 128.75, 24);
    return hasInk(page, { x: close.x, y: close.y + 4 }, [68, 201, 163]);
  }).toBe(true);
  await upper.press("ArrowRight");
  await expectCandle(page, { ...baseline, high: 130, close: 128.75 });
  await lower.press("ArrowLeft");
  await expectCandle(page, { ...baseline, high: 130, low: 126.75, close: 128.75 });
  await body.press("Home");
  await expect(page.getByText("Doji", { exact: true })).toBeVisible();
  await expectCandle(page, { ...baseline, high: 128.75, low: 126.75, close: 127.5 });
  await upper.press("Home");
  await lower.press("Home");
  await expectCandle(page, { open: 127.5, high: 127.5, low: 127.5, close: 127.5 });
  for (const input of [body, upper, lower]) await expect(input).toHaveAttribute("aria-valuetext", "0.00 price units");
  await button(page, "Reset candle").click();
  await expectCandle(page, baseline);
});

test("syncs applied patterns, OHLC fields and chart edits with the sliders", async ({ page }) => {
  await selectPattern(page, "Hammer");
  await button(page, "Apply pattern").press("Enter");
  await expect(slider(page, "Body size")).toHaveValue("0.5");
  await expect(slider(page, "Lower wick length")).toHaveValue("2");
  await slider(page, "Lower wick length").press("ArrowRight");
  await expectCandle(page, { open: 127.5, high: 128.25, low: 125.25, close: 128 });
  await setPrice(page, "Close", 127.75);
  await expect(slider(page, "Body size")).toHaveValue("0.25");
  await expect(slider(page, "Upper wick length")).toHaveValue("0.5");
  await paint(page);
  const point = await forecastPoint(page, 128.25);
  const y = Math.round(await priceY(page, 128.75));
  await beginDrag(page, point);
  await page.mouse.move(point.x, y);
  await expect(slider(page, "Upper wick length")).toHaveValue("1");
  await page.mouse.up();
  await expectCandle(page, { open: 127.5, high: 128.75, low: 125.25, close: 127.75 });
});

test("a slider command supersedes a chart preview and delayed chart pointer events", async ({ page }) => {
  const point = await forecastPoint(page, 128);
  const proposedY = Math.round(await priceY(page, 129));
  await beginDrag(page, point);
  await page.mouse.move(point.x, proposedY);
  await expect(price(page, "Open")).toHaveValue("128.50");
  await slider(page, "Upper wick length").press("ArrowRight");
  await expectCandle(page, { ...baseline, high: 129.75 });
  await expect.poll(() => captured(page)).toBe(false);
  await page.mouse.move(point.x, proposedY - 24);
  await page.mouse.up();
  await expectCandle(page, { ...baseline, high: 129.75 });
  await expect.poll(async () => (await plot(page)).auto).toBe(true);
});

test("Toggle direction supersedes an open draft and grows one tick from Doji", async ({ page }) => {
  const toggle = button(page, "Toggle direction");
  await price(page, "Open").fill("128");
  await toggle.click();
  const bearish = { ...baseline, open: 128.5, close: 127.5 };
  await expectCandle(page, bearish);
  await expect(page.getByText("Bearish", { exact: true })).toBeVisible();
  await toggle.press("Enter");
  await expectCandle(page, baseline);
  await slider(page, "Body size").press("Home");
  await expect(page.getByText("Doji", { exact: true })).toBeVisible();
  await toggle.press("Space");
  await expectCandle(page, { ...baseline, high: 128.75, close: 127.75 });
  await expect(page.getByText("Bullish", { exact: true })).toBeVisible();
  await expect(slider(page, "Body size")).toHaveValue("0.25");
  await expect(slider(page, "Upper wick length")).toHaveValue("1");
  await expect(slider(page, "Lower wick length")).toHaveValue("1");
});

test("shows oversized values and holds the range through pointer and repeated keyboard input", async ({ page }) => {
  const upper = slider(page, "Upper wick length");
  await setPrice(page, "High", 143.75);
  await expect(upper).toHaveValue("15.25");
  await expect(upper).toHaveAttribute("max", "16");
  await expectCandle(page, { ...baseline, high: 143.75 });
  const box = await upper.boundingBox();
  if (!box) throw new Error("Upper wick slider is missing.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.92, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.22, y, { steps: 4 });
  await expect.poll(async () => Number(await upper.inputValue())).toBeLessThan(8);
  await expect(upper).toHaveAttribute("max", "16");
  const pointerSize = Number(await upper.inputValue());
  await expectCandle(page, { ...baseline, high: baseline.close + pointerSize });
  await page.mouse.up();
  await expect(upper).toHaveAttribute("max", "8");
  await expectCandle(page, { ...baseline, high: baseline.close + pointerSize });

  await setPrice(page, "High", 136.75);
  await upper.focus();
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("8");
  await expect(upper).toHaveAttribute("max", "12");
  await page.keyboard.down("ArrowLeft");
  await expect(upper).toHaveValue("7.75");
  await expect(upper).toHaveAttribute("max", "12");
  await page.keyboard.up("ArrowLeft");
  await expect(upper).toHaveAttribute("max", "8");
  await expectCandle(page, { ...baseline, high: 136.25 });
});

test("rejects outdated native slider changes after Reset candle during pointer interaction", async ({ page }) => {
  const upper = slider(page, "Upper wick length");
  const box = await upper.boundingBox();
  if (!box) throw new Error("Upper wick slider is missing.");
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.4, y);
  await page.mouse.down();
  await expect.poll(async () => Number(await upper.inputValue())).toBeGreaterThan(1);
  await button(page, "Reset candle").evaluate((element) => {
    if (element instanceof HTMLButtonElement) element.click();
  });
  await expectCandle(page, baseline);
  await page.mouse.move(box.x + box.width * 0.8, y, { steps: 5 });
  await page.mouse.up();
  await expectCandle(page, baseline);
  await expect(upper).toHaveValue("1");
  await upper.press("ArrowRight");
  await expectCandle(page, { ...baseline, high: 129.75 });
});

test("renders the responsive layout and fixed demo labels without remounting the plot", async ({ page }) => {
  const canvas = await chart(page).locator("canvas").first().elementHandle();
  const panel = probabilities(page);
  const distribution = await panel.innerText();
  for (const text of ["Illustrative demo data", "Not a market forecast"]) {
    await expect(panel.getByText(text, { exact: true })).toBeVisible();
  }
  for (const [label, value] of [["UP", "62%"], ["DOWN", "25%"], ["FLAT", "13%"]]) {
    await expect(panel.locator("dt").filter({ hasText: label }).locator("..").locator("dd")).toHaveText(value);
  }
  await selectPattern(page, "Shooting Star");
  await button(page, "Apply pattern").press("Enter");
  await slider(page, "Body size").press("ArrowRight");
  await button(page, "Toggle direction").press("Enter");

  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await button(page, "Reset view").click();
    await expect.poll(async () => (await plot(page)).range?.from).toBeCloseTo(420, 4);
    const chartBox = await page.getByRole("region", { name: "Demo Index" }).boundingBox();
    const tools = await page.getByRole("complementary", { name: "Candle tools" }).boundingBox();
    if (!chartBox || !tools) throw new Error("Missing dashboard columns.");
    if (width < 992) expect(tools.y).toBeGreaterThan(chartBox.y + chartBox.height);
    else {
      expect(tools.x).toBeGreaterThan(chartBox.x + chartBox.width);
      expect(Math.abs(tools.y - chartBox.y)).toBeLessThan(2);
      expect(chartBox.width).toBeGreaterThan(tools.width);
      expect(chartBox.height).toBeGreaterThan(700);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    const { x, width: plotWidth } = await plot(page);
    expect(x + 31).toBeLessThan(plotWidth);
    await expect(panel).toHaveText(distribution, { useInnerText: true });
  }
  expect(await canvas?.evaluate((element) => element.isConnected)).toBe(true);
  await canvas?.dispose();
});

test("preserves exact quarter ticks near the safe price limit and shows rejected edits", async ({ page }) => {
  const upper = slider(page, "Upper wick length");
  const high = Number.MAX_SAFE_INTEGER / 4;
  await setPrice(page, "Low", 0);
  await setPrice(page, "Open", 0);
  await setPrice(page, "Close", 0);
  await setPrice(page, "High", high);
  await expectCandle(page, { open: 0, high, low: 0, close: 0 });
  await expect(upper).toHaveAttribute("aria-valuemax", String(high));
  await expect(upper).toHaveAttribute("aria-valuetext", `${high.toFixed(2)} price units`);
  await button(page, "Toggle direction").press("Enter");
  await expect(page.getByText("Doji", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: "new direction exceeds" })).toBeVisible();
  await expectCandle(page, { open: 0, high, low: 0, close: 0 });
  await upper.press("ArrowLeft");
  await expectCandle(page, { open: 0, high: high - 0.25, low: 0, close: 0 });
  await expect(upper).toHaveAttribute("aria-valuetext", `${(high - 0.25).toFixed(2)} price units`);
});

test.describe("mobile dashboard", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } });

  test("search opens below the plot and touch places a pattern upward after page scroll", async ({ page }) => {
    await search(page).tap();
    const list = await options(page).boundingBox();
    const plotBox = await chart(page).boundingBox();
    if (!list || !plotBox) throw new Error("Missing mobile pattern overlay or plot.");
    expect(list.y).toBeGreaterThan(plotBox.y + plotBox.height);
    await expect(options(page).getByRole("option")).toHaveCount(7);
    await search(page).fill("hammer");
    await options(page).getByRole("option", { name: /^Hammer / }).tap();

    // Position both the drag source and a part of the plot inside the scrolled viewport.
    await page.evaluate(() => window.scrollTo(0, 115));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(115);
    const source = page.getByRole("group", { name: "Drag Hammer to chart" });
    const sourceBox = await source.boundingBox();
    if (!sourceBox) throw new Error("Missing mobile drag source.");
    const start = { x: Math.round(sourceBox.x + sourceBox.width / 2), y: Math.round(sourceBox.y + sourceBox.height / 2), id: 1 };
    const currentPlot = await plot(page);
    const drop = { x: Math.round(currentPlot.left + currentPlot.width / 3), y: Math.round(await priceY(page, 128.75)), id: 1 };
    expect(drop.y).toBeGreaterThan(0);
    expect(drop.y).toBeLessThan(start.y);
    expect(start.y).toBeLessThan(700);
    const open = await page.evaluate((clientY) => {
      const { candles, chart } = window.readEditorChart();
      const price = candles.coordinateToPrice(clientY - chart.chartElement().getBoundingClientRect().top);
      if (price === null) throw new Error("Missing price at scrolled pointer position.");
      return Math.round(price * 4) / 4;
    }, drop.y);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: { x: number; y: number; id: number }[] = []) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const ghost = page.locator("[data-pattern-ghost]");
    await touch("touchStart", [start]);
    await touch("touchMove", [drop]);
    await expect(page.locator("[data-pattern-drop=ready]")).toBeVisible();
    await expectCandle(page, baseline);
    await touch("touchEnd");
    const placed = { open, high: open + 0.75, low: open - 2, close: open + 0.5 };
    await expectCandle(page, placed);
    await expect(ghost).toHaveCount(0);
    await expect(page.locator("[data-pattern-drop]")).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(115);

    await touch("touchStart", [start]);
    await touch("touchMove", [drop]);
    await expect(ghost).toBeVisible();
    await page.evaluate(() => window.scrollBy(0, 24));
    await expect(ghost).toHaveCount(0);
    await touch("touchEnd");
    await expectCandle(page, placed);
    await expect(page.locator("[data-pattern-drop]")).toHaveCount(0);

    const point = { x: drop.x, y: 245, id: 2 };
    await touch("touchStart", [point]);
    for (const delta of [25, 50, 75, 100]) await touch("touchMove", [{ ...point, y: point.y - delta }]);
    await touch("touchEnd");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(139);
    await cdp.detach();
  });
});

test("distinguishes time or price viewport clipping from the chart price policy", async ({ page }) => {
  const warning = (text: string) => page.getByRole("status").filter({ hasText: text });
  const outsideView = warning("Forecast outside this view");
  const invalidPrice = warning("Forecast outside the chart price range");
  const defaultView = await plot(page);
  await page.evaluate(() => window.readEditorChart().chart.timeScale().setVisibleLogicalRange({ from: 200, to: 280 }));
  await expect(outsideView).toBeVisible();
  await setPrice(page, "High", 1_000_001.25);
  await expect(invalidPrice).toBeVisible();
  await expect(outsideView).toHaveCount(0);
  await expect(slider(page, "Upper wick length")).toHaveValue("999872.75");
  await expectCandle(page, { ...baseline, high: 1_000_001.25 });
  await button(page, "Reset view").click();
  await expect.poll(async () => (await plot(page)).range).toEqual(defaultView.range);
  await expect(invalidPrice).toBeVisible();
  await expectCandle(page, { ...baseline, high: 1_000_001.25 });
  await setPrice(page, "High", 129.5);
  await expect(invalidPrice).toHaveCount(0);
  await page.evaluate(() => window.readEditorChart().candles.priceScale().setVisibleRange({ from: 145, to: 155 }));
  await expect(outsideView).toBeVisible();
  await button(page, "Reset view").click();
  await expect(outsideView).toHaveCount(0);
  await expectCandle(page, baseline);
});
