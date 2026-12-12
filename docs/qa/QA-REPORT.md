# CandleLab QA report

**December 12, 2026 · TASK-008 · READY FOR RELEASE PREPARATION**

QA-008-R2 returned **APPROVED** and closed QA-008-01 and QA-008-02. The user confirmed the local production build and smoke check on the TASK-008-FIX-01 working tree. QA-008-03 moves to TASK-009 by agreement. See [final acceptance](#qa-008-r2-final-acceptance).

## Initial QA

The initial review returned **CHANGES REQUIRED**. The Dashboard passed the integrated editing workflows in development. Firefox and WebKit passed the targeted desktop smoke. The review found three issues, including the missing visible synthetic-data disclosure on `/spike`. Production verification was **BLOCKED** in the QA environment.

## Reviewed version and environment

- Application commit `c5af65c0cb9a78e793f592a6d38e444a8ae19e58`, package `0.1.0`, branch `feat/integration-qa`. The branch was created from clean `main` at the TASK-007 merge.
- macOS 27.0.1 (26A434), arm64, Apple M4, 24 GiB RAM. Node.js 26.11.1, pnpm 12.10.1, Next.js 16.5.0 with Turbopack, React 19.3.1, Lightweight Charts 5.3.0, Vitest 4.1.12, Playwright 1.65.2.
- Browser checks used the repository's development server on `127.0.0.1:3127`. Targeted chart diagnostics observed geometry, datasets and Store state in isolated Playwright pages. Separate direct-load checks used the original app responses. The [task plan](../tasks/TASK-008.md#risk-based-plan) prioritizes state consistency, browser-specific input, responsive layout, and production startup.

## Automated baseline

| Check | Status | Evidence |
| --- | --- | --- |
| `pnpm test` | PASS | 97 tests in six files. |
| `pnpm test:e2e --workers=2`, installed Chrome | PASS | 108 runs in 38.9 s at DPR 1 and 2. Includes all six trusted tab-switch slider checks. |
| `pnpm test:e2e --workers=2`, bundled Chrome Headless Shell | FAIL | 102 passed, six failed at the prerequisite asking for a trusted window `blur` after a tab switch. The captured count stayed at zero at both DPRs. All six passed with installed Chrome and the same tests. Classified as a browser-runner environment limitation for this build. The failing variant did not reach the application assertions. |
| `scripts/check-viewport-races.mjs` | PASS | 30 cases at DPR 1 and 2, including queued restore/reset, later pan and zoom, resize, and unmount. Ran the [documented replay](../tasks/TASK-005.md#browser-verification) using the Playwright cache. |
| `pnpm run lint` | PASS | ESLint exited successfully. |
| `pnpm exec next typegen` | PASS | Route types generated successfully. |
| `pnpm exec tsc --noEmit` | PASS | The project compiled with all six expected-error directives in the negative type checks. |
| `git diff --check` | PASS | No whitespace errors. |

The managed sandbox denied the dev server's loopback bind and the bundled Chromium Mach-port registration in the initial executions. The browser results above came from approved reruns; the already-running dev server had the reviewed checkout as its working directory.

On this macOS host the passing full run used the documented Chrome override.

```sh
CANDLELAB_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  pnpm test:e2e --workers=2
```

## Production gate

The results in this table are from the initial QA environment. The user's local production result for the FIX-01 working tree is recorded in [final acceptance](#qa-008-r2-final-acceptance).

| Check | Status | Evidence |
| --- | --- | --- |
| `pnpm run build` | BLOCKED | Standard and escalated attempts stopped at `Failed to write app endpoint /page`. The `src/app/globals.css` loader reported `creating new process → binding to a port → Operation not permitted (os error 1)`. |
| `pnpm run start --hostname 127.0.0.1 --port 3189` | BLOCKED | Next.js reported that it could not find a production build in `.next` and exited. |
| Fresh Dashboard and direct `/spike` loads, client routing, refresh, hydration, exceptions, resource requests, fonts and interaction | BLOCKED | A successful build of this revision is required. Development results below describe the development server. |

### Local production reproduction

In a local terminal that permits Turbopack's loader subprocess to bind an internal loopback port, check out the intended revision and use Node.js with the declared pnpm version. Run:

```sh
git rev-parse HEAD
pnpm --version
pnpm install --frozen-lockfile
pnpm run build
pnpm run start --hostname 127.0.0.1 --port 3189
```

After a successful build, use a fresh browser context at `http://127.0.0.1:3189/` and open `/spike` directly in another page. Record statuses and failed requests, console errors and unhandled exceptions, and the loaded Geist and Geist Mono font faces on the Dashboard. Run scenario A, reload to the default forecast, and edit an OHLC field on the spike. The app has no user-facing link between these routes. To exercise the existing client-transition path used by the repo's tests, invoke `window.next.router.push("/spike")` and `window.next.router.push("/")` from the browser console if the production runtime exposes that router. Verify the destination UI and a surviving document sentinel across both transitions. If the runtime lacks that hook, record the client-transition check as **NOT VERIFIED** and retain direct-load evidence for both routes.

## Browser matrix

| Browser | Profile | Desktop smoke | Focus and input scope |
| --- | --- | --- | --- |
| Google Chrome 158.0.8127.108 | Installed browser, headless, DPR 1 and 2 | PASS, full baseline | Trusted native tab-switch slider checks passed. A separate DPR 1 chart test received trusted window blur, rolled back OHLC and released capture. |
| Chrome Headless Shell 159.0.8154.6, revision 1255 | Bundled, DPR 1 and 2 | PASS, targeted smoke and viewport replay | Three distinct tab-switch checks at two DPRs hit the runner limitation above. Chromium CDP touch and injected window-blur rollback passed. |
| Firefox 159.0, revision 1572 | Bundled, headless, 1440 × 960, DPR 1 | PASS, targeted smoke | Mouse, native range drag, keyboard Tab and injected window-blur rollback passed. Trusted tab/window blur is **NOT VERIFIED**. |
| WebKit 27.2, revision 2388 | Bundled macOS build, headless, 1440 × 960, DPR 1 | PASS, targeted smoke | Mouse, native range drag, full keyboard traversal with Option+Tab, and injected window-blur rollback passed. Trusted tab/window blur is **NOT VERIFIED**. |
| Physical iPhone Safari, other physical touch devices, pen | Device coverage unavailable | NOT VERIFIED | The WebKit run used the Playwright build on macOS. |

All three targeted runs covered Dashboard readiness and forecast ink, historical crosshair, search and Apply, mouse drop, body movement and all four handles, OHLC fields, pointer and keyboard sliders, toggle direction, both resets, pan, zoom, and focus-loss rollback. The targeted native tab-switch probe received trusted window blur in installed Chrome after disabling CDP focus emulation on the loaded page. Firefox and WebKit emitted no trusted blur during the automated tab switch. Firefox initially exited with `Could not find profile folder` even with a fresh persistent profile. It started with a temporary `CFFIXED_USER_HOME` and an isolated test profile. [Playwright macOS profile report](https://github.com/microsoft/playwright/issues/42768).

Original responses on both routes returned HTTP 200 and painted their charts in all three engines. The clean direct-load checks recorded no hydration errors, uncaught exceptions, failed requests, HTTP errors, or off-origin page requests. Geist and Geist Mono loaded from local URLs on the Dashboard in the measured Chromium sessions. Route transitions through the test-observed Next router and an OHLC commit on `/spike` passed. These results are for development.

## Integrated workflows

| Scenario | Status | Evidence |
| --- | --- | --- |
| A · Create a forecast | PASS | Crosshair changed the historical OHLCV readout. Searching for Hammer, dropping it, moving the body, and editing O/H/L/C all changed canonical prices. Body and wick sliders, toggle, and an exact High edit produced Open 131.00, High 132.00, Low 126.75, Close 129.50. Fields, Store, derived sizes, and direction agreed in all three engines. |
| B · Sequential editing | PASS | Chromium interleaved Apply and drag and drop for all seven templates with chart, field, slider and toggle edits. Compared 500 candles and 500 volume records after each template. Both series kept the same digest, the chart canvas stayed mounted, and the forecast slot remained empty in both historical series, exactly 60 seconds later. |
| C · Recovery | PASS | Pan and zoom hid the forecast. Reset view restored the default range while retaining committed OHLC. High 1,000,001 showed the practical-price warning and persisted through Reset view. Editing High back into range recovered drawing. Reset candle and reload recovered `127.50 / 129.50 / 126.50 / 128.50`. |
| D · Competing actions | PASS | An active chart preview accepted the focused field's current Enter commit and discarded late pointer movement. Apply cleared a pending High draft, Reset restored the baseline, and route changes remounted the proper chart. The accepted regressions covered revision invalidation, native focus changes in Chrome, delayed events and viewport races. |
| E · Mobile | PASS | Chromium CDP touch emulation at 390 × 700 and DPR 2 moved the page 89 CSS px with a vertical swipe on the plot. Search and Apply worked, then an upward drag after scrolling applied Hammer at Open 128.75. Touch cancellation removed the pattern ghost and rolled back a chart preview. A fresh handle edit and range swipe succeeded. Viewport rotation to 700 × 390 and back preserved the candle and canvas, and Reset worked after return. |

Chromium scenario B historical SHA-256 was `5f04ca5d51c1ff23d616d266970986285771595782cc23cd2b6a073e6958636f`, calculated over the candle and volume series snapshots. The reserved slot timestamp was `1767635400`.

## Responsive checks

| Coverage | Status | Result |
| --- | --- | --- |
| 320, 390, 768, 1280, 1440 CSS px | PASS | Document scroll width equaled viewport width. The forecast painted, controls remained reachable, and the same canvas survived transitions. Full fractional text for extreme signed OHLC passed the browser-internal Chromium clipping assertions at both DPRs. |
| 991 → 992 CSS px, short window | PASS | At 410 px height, tools switched from below the chart to the right. Tested 1280 × 480 as well. Vertical scrolling reached the tools. |
| Real 200% browser page zoom | PASS | A temporary Chromium extension set the tab zoom to 200%. The content viewport changed from 1440 × 813 at DPR 1 to 720 × 406 at DPR 2 with no horizontal overflow. The layout stacked and keyboard pattern selection plus Apply worked. |
| Mobile chart and pattern interaction | PASS | Verified vertical scrolling, dropdown, upward drop, chart edit and cancellation at 390 px. The Chromium responsive regression also covers touch placement at 320 px. |

## Performance observations

Chromium Headless Shell at 1440 × 900, DPR 1 on the host above. Five fresh browser contexts loaded the Dashboard over loopback with a warm dev server. Navigation Timing supplied TTFB and load, Paint Timing supplied FCP, and a per-frame scan of the right-hand canvas layers recorded the first visible forecast-colored pixels. The scan measures when chart ink became observable, with one frame's sampling granularity.

| Metric | Median | Observed min–max |
| --- | ---: | ---: |
| TTFB | 17.0 ms | 12.6–18.1 ms |
| First Contentful Paint | 44.0 ms | 36.0–112.0 ms |
| Window load | 122.1 ms | 102.5–242.4 ms |
| First forecast ink | 205.3 ms | 172.5–345.4 ms |

One 6.29 s input sequence sent 300 forecast drag moves, 80 slider key steps, all seven pattern applications, wheel zoom, a 25-move pan, and eight resizes. The run observed 325 pressed pointer moves and 335 React root commits through a browser-only hook. The canvas identity stayed stable. For 112 samples matched to a value-attribute mutation, input-to-DOM latency was 1.4 ms median, 2.9 ms p95, and 25.9 ms max. The 376 sampled rAF intervals were 16.7 ms median and 16.8 ms p95/max. The Long Tasks observer recorded zero entries during this interval. These values describe local dev instrumentation. Production, cold server compilation, hardware touch rendering, and sustained delivered frame rates remain outside this measurement.

## Route lifecycle and resources

**PASS** for the measured cleanup. After warming both routes, 12 cycles over 5.28 s alternated pattern edits, chart capture with cancellation or live navigation, pattern ghost cancellation or live navigation, range edits, and width changes. There were 26 client transitions including warm-up. Store subscription, chart/primitive, window listener, and explicit application ResizeObserver counters were collected in the browser. The existing held-frame replay also verified cancellation of pending chart draws on unmount.

| Resource | Observed after settling |
| --- | --- |
| Chart and primitive | One mounted chart and one attached forecast primitive on the active route. Final mount/removal counts on Dashboard were 28/27 and on the spike 26/26. Active chart kept seven canvases. |
| Store subscriptions | Dashboard 19 active and spike zero on Dashboard. Dashboard zero and spike two while the spike was active. The counts returned to the same values at midpoint and finish. |
| Window/document listeners and ResizeObserver | 16 observed Dashboard global listeners and one explicit observer on Dashboard, all released on spike. The spike had two observed global listeners and one explicit observer. The pattern dropdown document pointer listener returned to zero. |
| rAF, pointer capture, ghost and transaction | Zero tracked pending application frames and ghosts at settled checkpoints. Dashboard token returned to null. Chart removal hooks found no held capture in the tracked cycles. A new gesture worked after returning. |
| CDP counters and heap | After explicit GC, warm/midpoint/final Dashboard samples were 11.13/14.90/15.41 MB used JS heap, with 753/771/771 DOM nodes and 722/735/735 browser-wide JS listeners. One document remained. |

The heap increased during this short development run. Targeted resource counts stayed stable and there was no retention-path analysis. Long-session memory behavior is **NOT VERIFIED**.

## Accessibility

- **PASS.** Keyboard focus followed Reset view → Candle pattern → Apply pattern after selection → Reset candle → Toggle direction → Open, High, Low, Close → Body size, Upper wick length, Lower wick length → attribution link. Tested Tab in Chromium and Firefox, and Option+Tab in WebKit. Focusable controls in the sequence had a visible 2 px outline. Enter and Space activated actions, Arrow keys selected a pattern and adjusted the slider, and Tab committed the current valid field. Visible prices and sliders had programmatic names and roles.
- **PASS.** An invalid High value retained committed OHLC, set `aria-invalid`, and linked its visible alert via `aria-describedby`. The combobox reported its active option and no-match status. Direction, price warnings and demo probabilities use explicit text in addition to color.
- **FAIL.** The suggestion popup's computed accessible name is empty on initial open and changes to the entered text while filtering. See [QA-008-02](#qa-008-02--pattern-listbox-has-an-unstable-accessible-name).
- Sampled Dashboard contrast ratios from computed colors were normal text/panel 15.52:1, muted/panel 8.38:1, invalid/panel 6.69:1, warning/panel 11.04:1, focus/field 10.94:1, and chart text/plot 8.71:1. Screen reader announcements and a full conformance audit are **NOT VERIFIED**.

## Security and public repository

| Check | Status | Result |
| --- | --- | --- |
| Tracked files at reviewed HEAD | PASS | Filename and content-pattern scan found no common credential/key signatures, dedicated secret files, or apparent private customer data. The history generators use seeded synthetic fixtures. This was a scoped inspection of tracked content. |
| Build/test artifacts | PASS | Build, test-results, reports, coverage, generated types, TypeScript cache and local environment files are ignored. No matching log, key, archive or build artifacts are tracked at the baseline. |
| Dependency purpose and install reproducibility | PASS | pnpm 12.10.1 installed the frozen manifest and lockfile cleanly in an isolated directory with registry access. An offline attempt had a cache miss; the online run installed 387 platform-selected packages without changing the lockfile. Direct runtime dependencies serve routing/rendering (Next and React), the editor Store (Jotai), charting (Lightweight Charts), and UI icons (Lucide). |
| `pnpm audit --prod --json` | PASS | The configured registry returned zero advisories at all reported severities for the locked production graph, with 20 dependency and 101 optional-dependency entries in the audit metadata. No applicable advisory required triage in this run. |
| Runtime network and attribution | PASS | The dev smoke made only loopback page requests. The Dashboard footer shows the name, 2025 copyright notice, and a link to TradingView. The installed package contains the Apache 2.0 license and the spike renders the library's attribution logo. [TradingView attribution guidance](https://tradingview.github.io/lightweight-charts/docs#license-and-attribution), [v5.3.0 NOTICE](https://raw.githubusercontent.com/tradingview/lightweight-charts/v5.3.0/NOTICE). |
| Public setup instructions | FAIL | The root README is still the starter and points readers to the wrong source path. See [QA-008-03](#qa-008-03--starter-readme-misstates-the-project-entry-point). |

## Confirmed defects

### QA-008-01 — The spike has no visible synthetic-data disclosure

**P2 · FAIL.** The release criterion requires all displayed market data to be explicitly labeled as synthetic.

- **Environment and prerequisite.** Standard dev server and a fresh direct load in desktop Chrome 158, Firefox 159, or WebKit 27.2.
- **Steps.** Open `/` and observe the visible **Synthetic market data** label. Open `/spike` directly and inspect the heading, gesture instructions, chart, and controls after the chart paints.
- **Expected.** Sighted users can identify the displayed history as synthetic on either route.
- **Actual.** The spike renders a populated daily candlestick chart with dates, price labels and a heading for the technical spike. Its synthetic-data disclosure is available through the chart region's `aria-label="Synthetic candlestick chart"`; the visible UI omits it.
- **Evidence.** In all three direct loads, `document.querySelector("main").innerText` contained no case-insensitive `synthetic` match. The chart region's label included the word. The fixture is generated locally in [spike history](../../src/features/interactive-candle-spike/history.ts). [Screenshot captured in installed Chrome at 1280 × 900](evidence/QA-008-01-spike.png).
- **Likely cause.** The route renders demonstration instructions and the chart, while the visible marker lives in the Dashboard header. [Spike page](../../src/app/spike/page.tsx), [spike chart region](../../src/features/interactive-candle-spike/spike-editor.tsx).
- **Suggested regression.** Add a Playwright assertion for visible synthetic-data text on a fresh direct load of each chart route. Keep the existing chart-name assertion separate.

### QA-008-02 — Pattern listbox has an unstable accessible name

**P3 · FAIL.** The options remain selectable, but the popup has no stable purpose label in the accessibility tree.

- **Environment and prerequisite.** Dashboard in desktop Chrome. Open the pattern search with no selected pattern.
- **Steps.** Focus Candle pattern with Tab. Inspect the listbox in the accessibility tree. Type `ham`, then press ArrowDown and inspect the same listbox.
- **Expected.** The listbox has a stable accessible name describing the pattern results as the query changes.
- **Actual and evidence.** The ARIA snapshots start with `- listbox:` for an empty field and `- listbox "ham":` after filtering. The input is labeled `Candle pattern` in both states. Keyboard selection and Apply still work. Screen reader announcement behavior is unverified.
- **Likely cause.** The popup's `aria-labelledby` references the editable input, allowing its current value to become the popup name. [Pattern picker](../../src/features/pattern-library/ui/pattern-picker.tsx).
- **Suggested regression.** Assert the listbox's accessible name when first opened and after typing, moving the active option, and clearing the query.

### QA-008-03 — Starter README misstates the project entry point

**P3 · FAIL.** A new reader's repository instructions point to a file that is absent.

- **Environment and prerequisite.** Fresh checkout of the reviewed revision, before reading internal task notes.
- **Steps.** Follow the root README's Getting Started section. Look for its `app/page.tsx` and the instructions to run the project's validation commands.
- **Expected.** The entry document describes CandleLab and synthetic data, names the declared package manager, and points to the real entry point plus install, test, and production commands.
- **Actual and evidence.** `pnpm dev` is present and works. The README describes a generic Next.js starter, points to `app/page.tsx` and omits the project checks and `/spike` route. The tracked entry point is `src/app/page.tsx`. [Root README](../../README.md), [actual route](../../src/app/page.tsx), [scripts and toolchain](../../package.json).
- **Likely cause.** The original scaffold README was retained as the implementation moved under `src/app`.
- **Suggested regression.** Follow the revised public setup instructions from an empty checkout in a clean environment and run the referenced commands. Assert that the documented source and route paths resolve.

## Release decision

At initial QA, the chart, pattern library, candle controls, synchronization, and immutable history passed their integrated Dashboard contracts in development. The Dashboard visibly identified its history as synthetic and its 62/25/13 percentages as **Illustrative demo data** and **Not a market forecast**. The public disclosure check failed on the spike, and production startup and production-specific verification were blocked in the QA environment. Physical devices, pen, native tab focus during chart capture in Firefox and WebKit, screen reader behavior, and long-session memory remained **NOT VERIFIED**. The review identified keyboard access to chart navigation and historical bar exploration as an optional follow-up.

The initial review called for resolving the P2 disclosure finding, deciding the disposition of both P3 findings, and running the standard production build and smoke before TASK-009.

## TASK-008-FIX-01 verification

December 12, 2026. The FIX-01 working tree on `feat/integration-qa` was handed off for **QA-008-R2**. The preceding sections record the initial review of `c5af65c`.

| Finding | Disposition | Verification |
| --- | --- | --- |
| QA-008-01 (P2), synthetic history disclosure | Fixed for QA-008-R2 | A direct `/spike` load shows **Synthetic market data** in the viewport at 1280 and 320 CSS px and exposes the **Synthetic candlestick chart** region. In installed Chrome, the chart host and plot canvas dimensions matched the original revision at both widths, with no horizontal overflow. Wheel zoom, plot pan and an OHLC field commit passed at both widths. |
| QA-008-02 (P3), listbox accessible name | Fixed for QA-008-R2 | **Candle pattern results** is the computed name on initial open, after entering `ham` and pressing ArrowDown, and after clearing the search. **Candle pattern** remains the combobox name. Existing keyboard selection and focus regressions passed. |
| QA-008-03 (P3), starter README | Deferred by agreement to TASK-009 | Prepare the final README with the public demo and repository setup. The public setup check remains open. |

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. All 97 Vitest tests. |
| `pnpm test:e2e` in installed Google Chrome 158.0.8127.108 | PASS. All 112 runs at DPR 1 and 2 with two workers, including all 108 baseline runs and four runs for the new regressions. All six native tab-blur runs passed. |
| Targeted cross-engine regression run | PASS. Both new cases passed in Chromium Headless Shell 159.0.8154.6, Firefox 159.0, and WebKit 27.2 at DPR 1. Each disclosure case checked the desktop viewport and a resize to 320 CSS px. Firefox used a temporary `CFFIXED_USER_HOME`. |
| Isolated negative control | Both new tests were copied into a temporary checkout of `c5af65c` served from its own dev server. All four runs failed at the expected assertions in installed Chrome. The disclosure text was absent and the initial listbox accessible name was empty at both DPRs. A separate control observed the original listbox names `""`, `"ham"`, and `""` across the three search states. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 existing scenarios at DPR 1 and 2. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Production at FIX-01 handoff | **PENDING LOCAL RUN**. The original QA build and smoke were blocked by the Turbopack loader port restriction. See the [FIX-01 production smoke procedure](../tasks/TASK-008.md#production-smoke-for-qa-008-r2). |

### Chrome Headless Shell focus limitation

With the bundled Shell 159.0.8154.6 (revision 1255), the three existing FIX-02 tab-switch tests failed at both DPRs on the `window.blur` prerequisite. All six reported zero trusted blur events and stopped before asserting the slider's behavior after blur. The same six passed in installed Chrome 158.0.8127.108. An independent two-tab probe on a page containing only a title and the event listener reproduced the difference with CDP focus emulation disabled on the first page. Installed Chrome recorded one trusted blur and cleared `document.hasFocus()` on the first page. The bundled Shell recorded zero and kept `document.hasFocus()` true on the first page during the one-second observation. These results apply to the tested browser executables on this host.

The existing `CANDLELAB_CHROME_PATH` override supports the complete matrix. The [reproduction commands](../tasks/TASK-008.md#full-playwright-matrix-in-installed-chrome) identify the verified browser and prerequisites. All native focus regressions remain in the matrix.

## QA-008-R2 final acceptance

December 12, 2026. **APPROVED** for the TASK-008-FIX-01 working tree on `feat/integration-qa`, based on `c5af65c`.

| Item | Final result |
| --- | --- |
| QA-008-01 (P2) | **CLOSED**. The disclosure was fully visible at 320 and 1280 CSS px. The chart retained its accessible name and dimensions. OHLC editing, pan, and zoom passed at both widths, with no horizontal page overflow. |
| QA-008-02 (P3) | **CLOSED**. The listbox name stayed consistent on initial open, filtering, empty results, clearing, and reopening. The field name, keyboard selection, and focus management passed. |
| QA-008-03 (P3) | **DEFERRED** by agreement to TASK-009 for the README and public setup check. |
| Automated checks | **PASS**. 97 Vitest tests, 112 Playwright runs in installed Chrome at DPR 1 and 2, and 30 viewport regression scenarios. Lint, Next.js route type generation, TypeScript, and whitespace checks passed. |
| Targeted browser checks | **PASS** in installed Chrome, Firefox, and WebKit. Both new regression tests also passed in bundled Headless Shell. The four isolated control runs against `c5af65c` failed at the expected assertions. |
| Headless Shell focus limitation | **REPRODUCED**. Six existing native tab-switch checks stopped at zero trusted `window.blur` events. All six passed in installed Chrome. |
| Local production build and smoke | **PASS**. The user confirmed both on the accepted FIX-01 working tree. The earlier Turbopack port-bind failure remains part of the initial QA record. |

### NOT VERIFIED

- Physical iPhone Safari, other physical touch devices, and pen input.
- Trusted tab or window blur during chart capture in Firefox and WebKit.
- Screen reader announcements and full accessibility conformance.
- Long-session memory behavior and alternative pane layouts.
- The optional production client-transition probe through the internal router hook has no separate result in the acceptance record.

TASK-008 is **READY FOR RELEASE PREPARATION**. Feature Freeze remains in effect. The next stage is [TASK-009 — Release](../ROADMAP.md#7-task-009--release).
