import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.CANDLELAB_PLAYWRIGHT_PATH ?? "playwright");
const baseURL = process.env.CANDLELAB_BASE_URL ?? "http://127.0.0.1:3127";
const wide = { from: -18, to: 504 };
const custom = { from: 180, to: 500 };
const epsilon = 1e-6;

const sequences = [
  ["1", "restore", ["zoom"], "navigation"],
  ["2", "restore", ["pan"], "navigation"],
  ["3", "restore", ["reset"], "default"],
  ["4", "restore", ["reset", "zoom"], "navigation"],
  ["5", "restore", ["reset", "pan"], "navigation"],
  ["6", "custom", ["reset", "zoom"], "navigation"],
  ["7", "custom", ["reset", "pan"], "navigation"],
  ["8", "custom", ["zoom", "reset"], "default"],
  ["9", "custom", ["reset", "zoom", "pan"], "navigation"],
  ["10", "custom", ["reset", "reset"], "default"],
  ["11", "restore", ["resize"], "clipped"],
  ["12a", "restore", ["unmount"], "unmounted"],
  ["12b", "custom", ["reset", "unmount"], "unmounted"],
];

const plotCanvas = (page) => page.getByRole("region", {
  name: "Synthetic candlestick and volume chart",
}).locator("canvas").first();

function sameRange(first, second) {
  return Math.abs(first.from - second.from) < epsilon && Math.abs(first.to - second.to) < epsilon;
}

function expectedDefault(width) {
  return { from: 420, to: 500 + 40 / ((width - 40) / 81) };
}

function expectedClipped(width) {
  return { from: wide.to - (width / 0.5 - 1), to: wide.to };
}

function report(id, dpr, expected, actual) {
  const rounded = (range) => range && [Number(range.from.toFixed(4)), Number(range.to.toFixed(4))];
  console.log(JSON.stringify({ result: "PASS", id, dpr, expected: rounded(expected), actual: rounded(actual) }));
}

async function paint(page, frames = 4) {
  await page.evaluate(count => new Promise(resolve => {
    function next() {
      if (--count === 0) resolve();
      else requestAnimationFrame(next);
    }
    requestAnimationFrame(next);
  }), frames);
}

async function resize(page, width) {
  await page.setViewportSize({ width, height: 850 });
  await paint(page);
}

async function resizeBeforeDraw(page, width) {
  await page.evaluate(() => {
    const gate = window.viewportGate;
    const host = gate.current.chart.chartElement().parentElement;
    const before = host.getBoundingClientRect().width;
    gate.hostResized = false;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === before) return;
      observer.disconnect();
      gate.hostResized = true;
    });
    observer.observe(host);
  });
  await page.setViewportSize({ width, height: 850 });
  await page.waitForFunction(() => window.viewportGate.hostResized, null, { polling: 10 });
}

async function instrument(page) {
  await page.addInitScript(() => {
    const schedule = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    const held = new Map();
    const gate = window.viewportGate = {
      arm: false,
      paused: false,
      held,
      resume() {
        gate.paused = false;
        for (const [id, run] of held) {
          held.delete(id);
          run();
        }
      },
      attach(chart, candles) {
        const scale = chart.timeScale();
        const state = gate.current = { chart, scale, candles, writes: [], ranges: [], removed: false };
        const setRange = scale.setVisibleLogicalRange.bind(scale);
        scale.setVisibleLogicalRange = range => {
          state.writes.push(range);
          setRange(range);
          if (gate.arm) {
            gate.arm = false;
            gate.paused = true;
          }
        };
        scale.subscribeVisibleLogicalRangeChange(range => {
          if (range) state.ranges.push(range);
        });
        const remove = chart.remove.bind(chart);
        chart.remove = () => {
          remove();
          state.removed = true;
        };
      },
    };
    window.requestAnimationFrame = callback => {
      const id = schedule(time => {
        if (gate.paused) held.set(id, () => callback(time));
        else callback(time);
      });
      return id;
    };
    window.cancelAnimationFrame = id => {
      held.delete(id);
      cancel(id);
    };
  });

  // Expose public chart APIs in the browser session only.
  await page.route(/\/static\/chunks\/src_[^/]+\.js$/, async route => {
    const response = await route.fetch();
    const body = await response.text();
    const marker = "let selected = latest;";
    if (!body.includes("function mountMarketChart(")) {
      await route.fulfill({ response, body });
      return;
    }
    assert.ok(body.includes(marker), "CandleLab dev bundle probe anchor");
    await route.fulfill({
      response, body: body.replace(marker, "window.viewportGate.attach(chart, candles); " + marker),
    });
  });
}

async function openPage(browser, dpr, width, range) {
  const page = await browser.newPage({ viewport: { width, height: 850 }, deviceScaleFactor: dpr });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  await instrument(page);
  await page.goto(baseURL);
  await page.waitForFunction(() => window.viewportGate.current, null, { polling: 10 });
  await paint(page);
  if (range) {
    await page.evaluate(target => {
      const { scale, candles } = window.viewportGate.current;
      candles.priceScale().setAutoScale(false);
      scale.setVisibleLogicalRange(target);
    }, range);
    await paint(page);
    assert.ok(sameRange((await read(page)).range, range));
  }
  return { page, errors };
}

async function read(page) {
  return page.evaluate(() => {
    const { chart, scale, candles, writes, ranges } = window.viewportGate.current;
    return {
      width: chart.paneSize().width, range: scale.getVisibleLogicalRange(),
      spacing: scale.options().barSpacing, auto: candles.priceScale().options().autoScale,
      writes: writes.length, ranges: ranges.slice(),
    };
  });
}

async function runSequence(browser, dpr, [id, setup, actions, result]) {
  const restoring = setup === "restore";
  const { page, errors } = await openPage(browser, dpr, restoring ? 1440 : 768, restoring ? wide : custom);
  try {
    if (restoring) {
      await resize(page, 320);
      assert.equal((await read(page)).spacing, 0.5);
      await page.evaluate(() => { window.viewportGate.arm = true; });
      await page.setViewportSize({ width: 768, height: 850 });
      await page.waitForFunction(() => window.viewportGate.held.size > 0, null, { polling: 10 });
    } else {
      await page.evaluate(() => { window.viewportGate.paused = true; });
    }

    const box = await plotCanvas(page).boundingBox();
    assert.ok(box);
    const x = Math.round(box.x + 0.45 * box.width);
    const y = Math.round(box.y + 0.4 * box.height);
    const cdp = await page.context().newCDPSession(page);
    let expected;
    let finalActionEventIndex;
    for (const action of actions) {
      if (action === "unmount") {
        await page.waitForFunction(() => window.viewportGate.held.size > 0, null, { polling: 10 });
        // The destination chart can schedule its own frame before the check.
        const framesBeforeNavigation = await page.evaluate(() => {
          const frames = [...window.viewportGate.held.keys()];
          window.next.router.push("/spike");
          return frames;
        });
        assert.ok(framesBeforeNavigation.length > 0);
        await page.waitForFunction(() => window.viewportGate.current.removed, null, { polling: 10 });
        assert.deepEqual(await page.evaluate(
          frames => frames.filter(id => window.viewportGate.held.has(id)),
          framesBeforeNavigation,
        ), []);
        const writeCount = () => page.evaluate(() => window.viewportGate.current.writes.length);
        const writes = await writeCount();
        await page.evaluate(() => window.viewportGate.resume());
        await paint(page);
        assert.equal(await writeCount(), writes);
        assert.deepEqual(errors, []);
        report(id, dpr, null, null);
        return;
      }

      const before = await read(page);
      if (action === "zoom") {
        await cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY: -480 });
      } else if (action === "pan") {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 75, y, { steps: 8 });
        await page.mouse.up();
      } else if (action === "reset") {
        finalActionEventIndex = before.ranges.length;
        const button = await page.getByRole("button", { name: "Reset view" }).boundingBox();
        assert.ok(button);
        await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
        assert.ok((await read(page)).writes > before.writes);
        expected = expectedDefault(before.width);
        continue;
      } else if (action === "resize") {
        finalActionEventIndex = before.ranges.length;
        await resizeBeforeDraw(page, 320);
        expected = expectedClipped((await read(page)).width);
        continue;
      }

      expected = (await read(page)).range;
      finalActionEventIndex = undefined;
      assert.ok(!sameRange(expected, before.range), action + " must change the logical range");
    }

    await page.waitForFunction(() => window.viewportGate.held.size > 0, null, { polling: 10 });
    const beforeDraw = await read(page);
    assert.ok(await page.evaluate(() => window.viewportGate.paused));
    await page.evaluate(() => window.viewportGate.resume());
    await paint(page);
    const after = await read(page);
    assert.ok(sameRange(after.range, expected), JSON.stringify({ id, expected, actual: after.range }));
    for (const range of after.ranges.slice(finalActionEventIndex ?? beforeDraw.ranges.length)) {
      assert.ok(sameRange(range, expected), "obsolete range published: " + JSON.stringify(range));
    }
    assert.equal(after.auto, actions.includes("reset"));
    await paint(page, 12);
    const settled = await read(page);
    assert.equal(settled.writes, after.writes);
    assert.equal(settled.ranges.length, after.ranges.length);
    if (result === "clipped") {
      await resize(page, 768);
      assert.ok(sameRange((await read(page)).range, wide));
    }
    assert.deepEqual(errors, []);
    report(id, dpr, expected, after.range);
  } finally {
    await page.close();
  }
}

async function checkResize(browser, dpr) {
  const { page, errors } = await openPage(browser, dpr, 1440, wide);
  try {
    const initial = await read(page);
    for (const width of [390, 320, 768, 1440]) {
      await resize(page, width);
      const actual = await read(page);
      const range = width === 320 ? expectedClipped(actual.width) : wide;
      assert.ok(sameRange(actual.range, range));
    }
    assert.equal((await read(page)).writes - initial.writes, 1);
    for (let round = 0; round < 6; round++) {
      await resize(page, 320);
      for (const width of [350, 390, 320, 768, 1440]) {
        await page.setViewportSize({ width, height: 850 });
      }
      await paint(page);
      const actual = await read(page);
      assert.ok(sameRange(actual.range, initial.range));
      assert.ok(Math.abs(actual.spacing - initial.spacing) < epsilon);
    }
    const settled = await read(page);
    await paint(page, 15);
    assert.equal((await read(page)).writes, settled.writes);
    assert.equal((await read(page)).ranges.length, settled.ranges.length);
    assert.deepEqual(errors, []);
    report("resize", dpr, initial.range, settled.range);
  } finally {
    await page.close();
  }
}

async function checkAdaptiveDefault(browser, dpr) {
  const { page, errors } = await openPage(browser, dpr, 1440);
  try {
    for (const width of [320, 390, 768, 1280, 1440]) {
      const before = await read(page);
      await resize(page, width);
      const actual = await read(page);
      assert.ok(sameRange(actual.range, expectedDefault(actual.width)));
      assert.equal(actual.writes - before.writes, 1);
      assert.equal(actual.auto, true);
    }
    assert.deepEqual(errors, []);
    const final = await read(page);
    report("adaptive-default", dpr, expectedDefault(final.width), final.range);
  } finally {
    await page.close();
  }
}

for (const dpr of [1, 2]) {
  const browser = await chromium.launch({
    executablePath: process.env.CANDLELAB_CHROME_PATH,
    args: ["--force-device-scale-factor=" + dpr],
  });
  try {
    for (const sequence of sequences) await runSequence(browser, dpr, sequence);
    await checkResize(browser, dpr);
    await checkAdaptiveDefault(browser, dpr);
  } finally {
    await browser.close();
  }
}
