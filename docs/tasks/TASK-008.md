# TASK-008 — Integration Testing & Quality Assurance

| Item | Record |
| --- | --- |
| QA date | December 12, 2026 |
| Branch | `feat/integration-qa`, created from a clean `main` |
| Accepted revision | TASK-008-FIX-01 working tree based on `c5af65c0cb9a78e793f592a6d38e444a8ae19e58` |
| Final QA outcome | **QA-008-R2 APPROVED** |
| Production verification | **PASS**, local build and smoke confirmed by the user for the accepted working tree |
| Stage status | **READY FOR RELEASE PREPARATION** |
| Next stage | [TASK-009 — Release](../ROADMAP.md#7-task-009--release) |
| Detailed results | [QA report](../qa/QA-REPORT.md) |

## Scope

Assess the accepted TASK-007 MVP under Feature Freeze. The reviewed scope includes the Dashboard and the directly accessible `/spike` route. The release criteria come from [Requirements](../REQUIREMENTS.md), the [architecture](../ARCHITECTURE.md), the [decision log](../DECISIONS.md), and the prior records for [TASK-002](../research/interactive-candle-spike.md), [TASK-003](TASK-003.md), [TASK-004](TASK-004.md), [TASK-005](TASK-005.md), [TASK-006](TASK-006.md), and [TASK-007](TASK-007.md).

## Risk-based plan

1. Run the accepted Vitest, Playwright, viewport replay, and static checks on the reviewed revision. Use existing regressions for stale drafts, queued ranges, held slider ranges, and pointer cancellation.
2. Try the standard production build and start commands. Verify routes, assets, hydration, and the main interaction flow against that build if it starts.
3. Exercise the complete workflow in Chromium, including all seven patterns and invariants for both historical series. Run a smaller smoke matrix in Firefox and WebKit to cover differences in pointer capture, native inputs, keyboard traversal, and chart navigation.
4. Cover phone-width touch emulation, the agreed viewport range, desktop zoom, keyboard access, and validation feedback. Run short measurements for canvas paint, input response, chart identity, and route cleanup.
5. Review source and tracked files for release readiness, check the frozen dependency graph and registry audit, and verify the demo labels and TradingView attribution in the UI.

## Handoff

The initial QA of `c5af65c` returned **CHANGES REQUIRED**. The full established suite passed in installed Chrome at DPR 1 and 2. The Firefox and WebKit smoke matrices passed within their documented input coverage. The production build gate was **BLOCKED**, and the review found a P2 release disclosure gap on `/spike` and two P3 findings. Application code, dependencies, and existing tests stayed at the reviewed revision. The browser diagnostics ran in isolated sessions.

The initial handoff called for resolving the findings and running the standard production smoke before TASK-009. See the [final acceptance](#qa-008-r2-final-acceptance) for the outcome.

## TASK-008-FIX-01 — Release readiness fixes

- **QA-008-01 (P2), fixed for QA-008-R2.** The spike displays **Synthetic market data** below its heading. The chart region retains the accessible name **Synthetic candlestick chart**.
- **QA-008-02 (P3), fixed for QA-008-R2.** The pattern listbox has the accessible name **Candle pattern results**. The combobox retains **Candle pattern** and continues to control the listbox and its active option.
- **QA-008-03 (P3), deferred by agreement to TASK-009.** Replace the starter README as part of the public demo and repository preparation. The public setup check is pending that work.

### Full Playwright matrix in installed Chrome

Use a regular terminal on a machine that can launch the browser and serve loopback requests. The verified macOS arm64 setup used Node.js 26.11.1, pnpm 12.10.1, Playwright 1.65.2 from the frozen lockfile, and installed Google Chrome 158.0.8127.108. Run from the repository root. Port 3127 must be free or already serving this checkout with `pnpm run dev --hostname 127.0.0.1 --port 3127`.

```sh
node --version
pnpm --version
pnpm install --frozen-lockfile
chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
"$chrome" --version
env -u CANDLELAB_BASE_URL CANDLELAB_CHROME_PATH="$chrome" pnpm test:e2e --workers=2
```

The existing `CANDLELAB_CHROME_PATH` option selects installed Chrome for both DPR projects and supplies the only browser executable required by this command. The bundled Chrome Headless Shell 159.0.8154.6 (revision 1255) misses the trusted tab-switch `window.blur` required by the six FIX-02 slider runs. See the [FIX-01 QA results](../qa/QA-REPORT.md#task-008-fix-01-verification) for the browser comparison.

### Production smoke for QA-008-R2

At the FIX-01 handoff, production verification was **PENDING LOCAL RUN**. The following procedure remains available for reproduction. From the repository root in a regular terminal that permits the Turbopack CSS loader to bind its internal port, use the same Node.js and pnpm setup as above. Use a free port and start the server only after a successful build.

```sh
pnpm install --frozen-lockfile
pnpm run build && pnpm run start --hostname 127.0.0.1 --port 3189
```

1. In a fresh browser context, load `http://127.0.0.1:3189/` and `http://127.0.0.1:3189/spike` directly, then refresh each route. Check HTTP 200 and rendered charts and controls. Check local assets and Dashboard fonts, failed requests, console errors, and hydration exceptions.
2. On the Dashboard, open **Candle pattern**, enter `ham`, then clear the query. Check **Candle pattern results** in the accessibility tree in all three states. Select and apply Hammer, then edit and reset the forecast.
3. On `/spike`, check **Synthetic market data** at desktop and 320 CSS px. Zoom, pan, and commit an OHLC field. Record the build, server startup, and smoke results for the revision under test. The [original production gate](../qa/QA-REPORT.md#production-gate) records the sandbox failure and the optional client-transition check.

## QA-008-R2 final acceptance

December 12, 2026. **APPROVED** for the TASK-008-FIX-01 working tree on `feat/integration-qa`, based on `c5af65c`. QA-008-01 and QA-008-02 are closed. QA-008-03, the README and public setup check, was deferred by agreement to TASK-009.

QA-008-R2 confirmed 97 Vitest tests, 112 Playwright runs in installed Chrome at DPR 1 and 2, 30 viewport regression scenarios, and the targeted Chrome, Firefox, and WebKit checks. Four isolated control runs reproduced the original defects. The user confirmed a successful local production build and smoke check on the accepted working tree. The QA report records the [final results and coverage limits](../qa/QA-REPORT.md#qa-008-r2-final-acceptance) and the [Headless Shell focus limitation](../qa/QA-REPORT.md#chrome-headless-shell-focus-limitation).

TASK-008 is **READY FOR RELEASE PREPARATION**. Feature Freeze remains in effect. The next stage is [TASK-009 — Release](../ROADMAP.md#7-task-009--release).
