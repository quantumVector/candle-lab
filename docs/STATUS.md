# Project status

Updated December 12, 2026.

## Project closure

**COMPLETED.** The owner accepted all stages from TASK-001 through TASK-009. REVIEW-009-C-R2 approved TASK-009-C and closed the remaining portfolio findings. Feature Freeze remains in effect. [Final portfolio acceptance](tasks/TASK-009.md#review-009-c-r2-final-acceptance) · [Roadmap](ROADMAP.md)

### Final results

- The accepted MVP delivers a responsive candlestick dashboard with 500 synthetic one-minute bars, a volume chart, seven candle patterns, and one editable next candle. Chart gestures, OHLC fields, and sliders share a transactional editor. The isolated Technical Spike remains available at `/spike`. [Live demo](https://candle-lab-alpha.vercel.app/) · [Case study](CASE-STUDY.md)
- The accepted QA record includes 97 Vitest tests, 112 Playwright runs in installed Chrome at two device pixel ratios, and 30 viewport regression scenarios. TASK-009-B approved the Vercel deployment at `70557ce2c398881ef9befd4ef7518015d044ca58` on Node.js 24.x after verifying both routes, the hosted smoke flows, the sharing metadata, and the social preview. [QA acceptance](qa/QA-REPORT.md#qa-008-r2-final-acceptance) · [Deployment acceptance](tasks/TASK-009.md#task-009-b-final-acceptance)
- The approved portfolio package includes bilingual Upwork copy, two covers, five gallery images, a 56-second recording script, an engineering summary, and three bilingual proposal templates. [Portfolio handoff](tasks/TASK-009.md#task-009-c--portfolio--presentation)

### Known limitations

- Market history is synthetic and the probability values are fixed examples. The editor supports one in-session candle. Reloading restores its baseline. Plotting is limited to OHLC within ±1,000,000, while the editor panel accepts valid prices beyond the chart interval. [Product limitations](../README.md#known-limitations) · [Data disclaimer](../README.md#data-disclaimer)
- Direct canvas editing uses a pointer. Pattern Apply and the form controls provide a keyboard editing path. Coverage gaps include physical touch and pen, physical iPhone Safari, native tab blur during chart capture in Firefox and WebKit, assistive technology announcements, full accessibility conformance, long-running memory profiling, and alternative pane layouts. [QA coverage limits](qa/QA-REPORT.md#not-verified)

### Pending owner actions

1. Publish the approved Upwork Portfolio entry after checking the draft preview and its links. [Publication instructions](portfolio/UPWORK.md#publication-instructions)
2. Record and edit the demo video using the approved 56-second script. [Recording plan](portfolio/DEMO-SCRIPT.md)
3. Adapt the three proposal templates to specific jobs and send proposals from the owner's account. [Proposal templates](portfolio/PROPOSALS.md)

## Development and acceptance history

The implementation and the reasons for design choices are recorded in the [architecture](ARCHITECTURE.md) and [decision log](DECISIONS.md).

**TASK-009-B is closed as APPROVED.** The current [production deployment](https://candle-lab-alpha.vercel.app/) uses Node.js 24.x and matches GitHub `main` at `70557ce2c398881ef9befd4ef7518015d044ca58`. Both routes and the 1200 × 630 social preview returned HTTP 200. Canonical, Open Graph, X, and the targeted Chrome smoke passed. See the [final acceptance](tasks/TASK-009.md#task-009-b-final-acceptance).

The first verified public deployment at `70d14f1` used Node.js 26.x and passed the full hosted smoke on both routes, including 1440 and 390 CSS px layouts. The metadata follow-up passed local checks on Node.js 24.24.0, including all 97 Vitest tests and the production build. [First hosted smoke](tasks/TASK-009.md#public-smoke-results), [local verification](tasks/TASK-009.md#local-production-verification)

**TASK-009-A is complete.** **REVIEW-009-A** returned **APPROVED** for the working tree on `feat/release` based on `60c483b`. QA-008-03 is closed. The independent review confirmed the local production build and smoke on both routes, 97 Vitest tests, 112 Playwright runs in installed Chrome, 30 viewport replays, and static checks. The documented Vercel install and build commands passed locally on Node.js 24.24.0 with pnpm 12.10.1. See the [final acceptance record](tasks/TASK-009.md#review-009-a-final-acceptance).

**TASK-008 is complete.** **QA-008-R2** returned **APPROVED** for the TASK-008-FIX-01 working tree on `feat/integration-qa`, based on `c5af65c`. QA-008-01 and QA-008-02 are closed. The user confirmed a successful local production build and smoke check on the accepted working tree. QA-008-03, the README and public setup check, was deferred by agreement to TASK-009 and closed in TASK-009-A. See the [final QA acceptance](tasks/TASK-008.md#qa-008-r2-final-acceptance) and [QA report](qa/QA-REPORT.md#qa-008-r2-final-acceptance).

**TASK-007 Dashboard UI and Candle Controls** is complete and accepted. **REVIEW-007-R3** returned **APPROVED**, confirmed all 25 criteria, and closed all REVIEW-007 and REVIEW-007-R2 findings. The independent review confirmed 97 Vitest tests, 108 Playwright runs, and 30 viewport regression scenarios. The user reported a successful local production build and smoke check. See the [TASK-007 final acceptance record](tasks/TASK-007.md#review-007-r3-final-acceptance).

**Feature Freeze** is in effect. The agreed MVP functionality is implemented. Further changes are limited to defect fixes, testing, and release preparation.

**TASK-006 Pattern Library and Drag and Drop** is complete and accepted. REVIEW-006 returned **APPROVED**, confirmed all 25 criteria, and reported no blocking defects. Both non-blocking P3 findings are closed. See the [TASK-006 acceptance record](tasks/TASK-006.md#review-006-final-acceptance).

**TASK-005 Interactive Candle Editor** is complete and accepted. REVIEW-005-R2 returned **APPROVED**, confirmed all 25 criteria, and closed the P2 finding that a stale field draft could overwrite a chart commit. The user reported a successful local production build and smoke test. See the [TASK-005 acceptance record](tasks/TASK-005.md#review-005-r2-final-acceptance).

TASK-004 Editor Domain and Jotai is complete and accepted. REVIEW-004-R2 returned **APPROVED**, and the user reported a successful local production build. See the [TASK-004 acceptance record](tasks/TASK-004.md#review-004-r2-and-final-acceptance).

TASK-003 Chart Foundation is complete and merged. REVIEW-003-R5 returned **APPROVED**, as recorded in the TASK-004 handoff. The main route displays 500 deterministic minute bars with OHLCV, a volume histogram on a separate scale in the same pane, and a reserved next minute. The crosshair updates the OHLCV readout, and Reset view restores the latest 80 bars, the right margin, and price autoscaling.

TASK-002 is complete. Independent REVIEW-002 initially requested changes. REVIEW-002-R2 approved TASK-002-FIX-01 after confirming field commits during a drag, resize cancellation, and shared partial-visibility behavior for drawing, hit testing, and autoscale. The [spike report](research/interactive-candle-spike.md) preserves the original findings, regression checks, build history, and the non-blocking right-axis expansion observed with extreme price labels. The isolated `/spike` editor remains available.

## TASK-008 verification

Initial QA at `c5af65c` returned **CHANGES REQUIRED**.

| Check | Result |
| --- | --- |
| Automated baseline | PASS. 97 Vitest tests, 108 Playwright runs in installed Chrome, 30 viewport replays, lint, type generation, TypeScript with six negative checks, and whitespace checks. The bundled Headless Shell missed all six trusted tab-blur prerequisites. |
| Integration, browser and layout | PASS. All five integrated workflows in Chromium, targeted Firefox and WebKit smoke, five supported widths, short viewport, 200% page zoom, and Chromium-emulated mobile touch. |
| Security and dependencies | PASS. Frozen install, scoped tracked-file scan, production registry audit with zero reported advisories, and browser network and TradingView attribution checks. |
| Public disclosure, accessibility and setup documentation | FAIL. See the [confirmed findings](qa/QA-REPORT.md#confirmed-defects). |
| Production | BLOCKED. Standard and escalated builds hit the existing loader port restriction. `next start` found no production artifact for the reviewed revision. |

## TASK-008-FIX-01 verification

| Check | Result |
| --- | --- |
| Vitest, viewport replay, and static checks | PASS. 97 Vitest cases, 30 viewport scenarios, ESLint, Next.js route type generation, TypeScript, and whitespace checks. |
| Full Playwright matrix | PASS. 112 runs in installed Chrome at DPR 1 and 2, including all 108 baseline runs and all six native tab-blur checks. [Reproduction commands](tasks/TASK-008.md#full-playwright-matrix-in-installed-chrome). |
| Targeted regressions and isolated control | Both new cases passed in Chromium, Firefox, and WebKit. Both failed for the expected reasons at both DPRs in the isolated `c5af65c` control. |
| Bundled Headless Shell | The six targeted native tab-switch tests again stopped at zero trusted `window.blur` events. A page without application code reproduced the browser-specific difference. |
| Production | Pending local verification at the FIX-01 handoff. The user later confirmed **PASS** for the local build and smoke at [QA-008-R2 final acceptance](qa/QA-REPORT.md#qa-008-r2-final-acceptance). |

## TASK-007-FIX-02 verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. All 97 Vitest tests. |
| `pnpm test:e2e` | PASS. 108 Chromium runs at DPR 1 and 2, including six new tab and pointer regression runs. |
| Isolated controls | The pre-fix policy reproduced the overwrite at both DPRs. The blur-only fix with the former pointer ID guard rejected fresh touch input at both DPRs. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 scenarios. |
| ESLint, Next.js type generation, TypeScript, and whitespace checks | PASS. |

## TASK-007-FIX-01 verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. All 97 Vitest tests. |
| `pnpm test:e2e` | PASS. 102 runs at DPR 1 and 2, including all 96 prior runs and six new regression runs. |
| Isolated controls | All six runs failed as expected on the three pre-fix behaviors. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 scenarios. |
| ESLint, Next.js type generation, TypeScript, and whitespace checks | PASS. |
| Browser screenshots | Ordinary prices and long signed prices captured on desktop and mobile. |

## TASK-007 verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 97 tests, including the original 77 and 20 new slider range and probability contract cases. |
| `pnpm test:e2e` | PASS. 96 runs at DPR 1 and 2, including all 76 prior runs and 20 new dashboard runs. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 scenarios, including wide-range restoration and rapid resize. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Browser smoke and screenshots | PASS. Checked `/` at 320, 390, 768, 1280, and 1440 CSS px and committed a field on `/spike`. No console or page errors. |
| Production build | Pending during initial TASK-007 verification. The user later confirmed the build and smoke check at final acceptance. |

## TASK-006 verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 77 tests, including 11 pattern domain and four new Store cases. |
| `pnpm test:e2e` | PASS. 76 runs across DPR 1 and 2, including 28 pattern runs. Both routes were exercised. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 existing cases. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Isolated controls | Two Vitest and four Chromium control runs reproduced the stale draft and late transaction regressions as expected. |
| REVIEW-006 P3 follow-up | PASS. GFM renders all 16 decisions in one table. Exact preview color checks passed in Chromium at DPR 1 and 2. ESLint, TypeScript, and whitespace checks passed. |
| Production build | Pending local verification. |

## TASK-005 initial verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 59 tests, including all 55 TASK-004 cases. |
| `pnpm test:e2e` | PASS. 32 Chromium runs across DPR 1 and 2, covering mouse and emulated touch. The browser checks reported no console or page errors. |
| `scripts/check-viewport-races.mjs` | PASS. 30 cases across DPR 1 and 2. The unmount assertion checks frames held before navigation to exclude the destination chart's own frames. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Production build | Deferred to local verification at this stage given the known Turbopack port restriction. |

## TASK-005-FIX-01 verification

REVIEW-005 returned **CHANGES REQUIRED** with 24 of 25 criteria confirmed. The remaining P2 allowed a focused field draft to overwrite a chart commit on blur. The fix added a Store revision to expire drafts after a confirmed change or Reset candle. The [TASK-005 record](tasks/TASK-005.md#task-005-fix-01) documents the contract and both isolated control runs.

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 62 cases, including three new Store revision tests. |
| `pnpm test:e2e` | PASS. 48 runs across both DPRs, including 18 targeted field-draft runs. |
| Isolated control | The six selected browser runs reproduced stale Open once revision-based draft handling was disabled in the copy. |
| `scripts/check-viewport-races.mjs` | PASS. All 30 cases. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |

## REVIEW-005-R2 final acceptance

- **APPROVED.** All 25 TASK-005 criteria were confirmed and the P2 finding was closed.
- **PASS.** The independent review confirmed 62 Vitest tests, 48 Playwright runs, and 30 viewport regression scenarios.
- **PASS.** The user reported a successful local production build and smoke test.

## TASK-004 verification

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 33 domain tests and 11 Store tests, including all requested transaction regressions. |
| `pnpm test:watch` | PASS. Ran the suite and entered interactive watch mode. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |
| Chrome development routes | PASS. Checked the chart, readout, Reset view, mobile widths, and `/spike` rendering and OHLC field editing. The three targeted spike regressions passed at DPR 2. The existing viewport replay passed 30 cases across DPR 1 and 2. |

## TASK-004-FIX-01 verification

REVIEW-004 returned **CHANGES REQUIRED** after reproducing a spread copy that retained the validated type and confirming that the original tests missed duplicate OHLC notifications when the publication guard was removed. FIX-01 introduced frozen forecast snapshots with a private field and added Store subscription tests that detect duplicate publications.

| Check | Result |
| --- | --- |
| `pnpm test` | PASS. 55 tests, including 42 domain tests and 13 Store tests. All original 44 cases remain covered. |
| Negative type checks | PASS. Project TypeScript checked six negative cases. The isolated compile with directives removed exposed six expected diagnostics. |
| Store publication control | PASS. Both targeted tests detected extra notifications when the OHLC comparison was removed in a temporary copy. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit`, `git diff --check` | PASS. |

## REVIEW-004-R2 final acceptance

- **APPROVED.** The independent review closed both findings and confirmed 55 automated tests, six negative TypeScript checks, and the Jotai notification regression tests.
- **PASS.** The user reported a successful local production build.

## TASK-003 implementation verification

| Check | Result |
| --- | --- |
| `pnpm run lint` | PASS |
| `pnpm exec next typegen` | PASS |
| `pnpm exec tsc --noEmit` | PASS |
| `pnpm run build` | PASS on the successful run, with both routes prerendered. FAIL on repeat in the managed environment, where the Turbopack CSS loader was denied permission to bind its internal port. |
| `git diff --check` | PASS |
| Domain assertions | PASS. Verified default and custom parameters, determinism, frozen history, OHLC and tick rules, unique minute times, volume, and invalid input rejection. |
| Chrome development and production | PASS. Checked crosshair and reset, zoom, pan, price-scale drag, resize, stable chart lifecycle, and `/spike` navigation and field editing. Inspected 1280, 390, and 320 CSS-pixel widths. No console errors in the exercised flows. |
| Compatibility probe | PASS at DPR 1 and 2. The spike primitive aligned with the reserved minute and coexisted with the separate volume scale. See the [compatibility report](research/volume-primitive-compatibility.md). |

## REVIEW-003 verification and findings

- Reviewed the working tree against `ace7aaa`, including untracked source and research files. Lint, Next.js type generation, TypeScript, and whitespace checks passed. Domain assertions covered 128 seeds, custom fixture inputs, immutability, OHLC order, quarter-point prices, minute timestamps, and volume.
- Chrome development checks passed for historical candle and volume alignment, independent price and volume scales, the empty next slot, crosshair and fallback readout, pan, zoom, price-scale drag, Reset view, resize, and Strict Mode and route cleanup. `/spike` navigation, field editing, and the three targeted REVIEW-002-R2 regression checks passed. The compatibility probe confirmed coordinate alignment, shared clipping and hit testing, and forecast autoscale at DPR 1 and 2. A late primitive attachment needed an explicit redraw, as recorded in the compatibility report.
- **P2.** At 320 and 390 CSS-pixel viewport widths, the reserved slot has 16.7 and 21.9 CSS pixels to the right pane edge after mount and Reset view. The spike primitive needs 31 CSS pixels for its Close handle. With the primitive attached in a browser probe, the handle disappeared completely at 320 px and was partially clipped at 390 px. Resizing from desktop to 320 px reproduced the issue.
- **P3.** In Chrome touch emulation at 320 × 450 CSS pixels, a vertical swipe over the plot left the page at `scrollY = 0`. The same swipe in the page gutter reached `scrollY = 163`. Temporarily setting `handleScroll.vertTouchDrag` to `false` restored page scrolling over the plot and preserved horizontal chart panning.
- The review attempt to build production stopped at the existing Turbopack CSS loader's internal port bind, including the escalated retry. Production browser verification remains pending for REVIEW-003. The review used the requirements and roadmap for coverage. The separately reported 20-item acceptance checklist was unavailable in the repository.

## TASK-003-FIX-01 verification

- PASS. The revised default uses the actual plot width to fit the full forecast footprint. A temporary spike primitive confirmed fit on load, reset, and resize at 320, 390, 768, 1280, and 1440 CSS px at DPR 1 and 2. The custom zoomed and panned range survived resize, including when it put the forecast outside the plot.
- PASS. Chrome touch emulation reproduced `scrollY = 0` over the plot before the fix. Afterwards, vertical swipes over the plot and price axis reached `scrollY = 163`. Horizontal chart pan, pinch, vertical scrolling after pan, and desktop mouse navigation passed.
- PASS. All 20 original acceptance checks and the three targeted REVIEW-002-R2 cases on `/spike` passed. The [TASK-003 record](tasks/TASK-003.md) includes the checklist, before-and-after measurements, and review results.
- PASS. Lint, route type generation, TypeScript, and whitespace checks.
- FAIL. The standard and escalated production builds both ended at the Turbopack CSS loader port bind with `Operation not permitted`. Production browser verification for this fix is **NOT VERIFIED**.

## REVIEW-003-R2 and TASK-003-FIX-02

- REVIEW-003-R2 confirmed the default forecast fit and vertical page scroll fixes, all 20 original criteria, and the three spike regressions. It found that the 0.5 minimum bar spacing at 320 CSS px clipped a wide custom range and the clipped range persisted on return to desktop.
- PASS. In Chrome at DPR 1 and 2, the range [−17.9946, 504.3007] temporarily clipped to [85.3007, 504.3007] at 320 CSS px and restored at 768 CSS px. Pan and zoom after clipping took precedence over the original range. Reset restored the adaptive default. Six rapid resize bursts showed no endpoint drift or repeated range writes after settling.
- PASS. Forecast geometry, touch gestures, manual price scaling, chart identity, and resize, crosshair, and logical-range subscription cleanup. See the [FIX-02 measurements and targeted checks](tasks/TASK-003.md#task-003-fix-02).
- PASS. Lint, route type generation, TypeScript, and whitespace checks.
- FAIL. Both FIX-02 build attempts were blocked by the Turbopack CSS loader port bind. Production browser verification for FIX-02 is **NOT VERIFIED**.

## REVIEW-003-R3 and TASK-003-FIX-03

- REVIEW-003-R3 passed scenarios A, C, D, and E and sequential navigation in B. It found a P2 when a new wheel zoom arrived after restoration had entered the chart library's queue.
- PASS at DPR 1 and 2. A deterministic browser probe reproduced the overwrite before FIX-03. After the fix, zoom, pan, Reset view, and multiple actions held their resulting range after the queued draw ran. All 20 observed trusted-wheel overlaps in a separate normal-frame run also preserved the new zoom.
- PASS. The no-input restore and rapid resize regressions kept their original bounds. Route unmount cancelled the queued chart draw and its tracking callback. The [FIX-03 record](tasks/TASK-003.md#task-003-fix-03) contains the measured ranges and test steps.
- PASS. Lint, route type generation, TypeScript, and whitespace checks. Production validation for FIX-03 was left for the local terminal.

## REVIEW-003-R4 and TASK-003-FIX-04

- REVIEW-003-R4 confirmed the Restore fix. It found that Reset still bypassed the tracked queue and overwrote later zoom or pan in the same draw interval.
- PASS at DPR 1 and 2. All 12 sequences, including unmount from both Restore and Reset, passed the deterministic browser replay. No obsolete range was published after releasing the held draw. Ordinary wide restoration, rapid resize, and the adaptive default also passed.
- The [FIX-04 record](tasks/TASK-003.md#task-003-fix-04) contains the expected and actual ranges, the replay command, and the queue contract. Lint, route type generation, TypeScript, and whitespace checks passed. Production validation remains with the local terminal.

## Public repository preparation

The public repository cleanup verified that WebStorm project files are ignored and excluded from the Git index. It checked tracked files, locally available Git history, and image contents and metadata. ESLint, TypeScript, all 97 Vitest tests, Markdown links in the updated documents, and staged and unstaged whitespace checks passed.
