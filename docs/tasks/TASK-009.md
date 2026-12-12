# TASK-009 — Release

## TASK-009-A — Release Preparation

The release work starts from `60c483b` on `feat/release`, with a clean initial working tree. That merge includes TASK-008-FIX-01 from `ee9e1e4`. The spike discloses synthetic data and the pattern picker exposes a stable listbox name. [QA-008-R2](../qa/QA-REPORT.md#qa-008-r2-final-acceptance) approved the prior accepted working tree and records the owner's local production build and smoke check.

The release diff fulfills QA-008-03 by replacing the starter README with accurate repository setup, demo scope, verification instructions, and a deployment runbook. It adds an engineering case study, captures the current product, and updates the page titles, descriptions, application name, text Open Graph tags, and favicon. The starter graphics were unreferenced and removed. The public URL, canonical URL, and URL-dependent social preview image can be set when the production origin is known. Feature Freeze remains in effect.

### Presentation assets

All captures show the actual Dashboard in installed Chrome from the local production server.

| Capture | View |
| --- | --- |
| [Desktop dashboard](../assets/dashboard-desktop.png) | Full dashboard at a 1440 CSS px viewport width |
| [Mobile dashboard](../assets/dashboard-mobile.png) | Full page at a 390 CSS px mobile viewport width |
| [Pattern Library](../assets/pattern-library.png) | Detail of the open seven-option picker |
| [Forecast candle](../assets/forecast-candle.png) | Chart detail during direct manipulation |
| [Candle Editor](../assets/candle-editor.png) | OHLC fields, direction, dimension sliders, and Reset candle |

### Release preparation verification

The full browser matrix uses installed Google Chrome 158.0.8127.108 and both configured DPR projects. The recorded host uses macOS arm64, Node.js 26.11.1, and pnpm 12.10.1. The first install attempt could not use the offline cache or reach the registry from the restricted shell. The frozen install passed with host access. The established port 3127 was occupied by another server, so the browser matrix and viewport replay used an isolated copy of the current source on port 3137.

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | PASS. Reinstalled the locked dependency graph with host access. |
| `pnpm test` | PASS. 97 Vitest tests. |
| `pnpm test:e2e --workers=2` | PASS. 112 Playwright runs in installed Chrome, including six trusted tab-blur checks. |
| `node scripts/check-viewport-races.mjs` | PASS. 30 scenarios across DPR 1 and 2. |
| `pnpm run lint`, `pnpm exec next typegen`, `pnpm exec tsc --noEmit` | PASS. |
| Production build | PASS. The working tree built on Node.js 26.11.1. The pinned Vercel install and build commands also passed in a clean local copy on Node.js 24.24.0 with pnpm 12.10.1. Both builds prerendered `/` and `/spike`. |
| Production smoke | PASS in installed Chrome against `next start`. Both routes returned 200 with the expected text metadata and favicon. Scripts, CSS, Geist fonts, and chart canvases loaded with zero console, page, or failed-request errors in the exercised flows. Dashboard Apply, drag and drop, chart editing, Reset candle, and reload passed. The mobile layout fit 390 CSS px. The spike accepted an OHLC field commit and wheel and pan input. Its synthetic-data label was visible at desktop and 320 CSS px. |
| Markdown and repository checks | PASS. Rendered the release Markdown, checked relative targets and anchors, decoded all five linked PNGs, and ran `git diff --check`. |
| Hosted build and smoke | See the [TASK-009-B verification](#task-009-b--deployment). |

To replay viewport regressions, run the normal dev server on port 3127 or set `CANDLELAB_BASE_URL` to the address of an already running dev server for this checkout. The script accepts a path to the Playwright package resolved through the repository's direct test dependency.

```sh
chrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
CANDLELAB_CHROME_PATH="$chrome" \
  CANDLELAB_PLAYWRIGHT_PATH="$(node -p 'require.resolve("playwright", { paths: [require.resolve("@playwright/test")] })')" \
  node scripts/check-viewport-races.mjs
```

See the [documented Playwright setup](TASK-008.md#full-playwright-matrix-in-installed-chrome) for the native tab-blur requirement and the [QA coverage record](../qa/QA-REPORT.md#not-verified) for remaining browser, device, and accessibility limits.

### Vercel deployment instructions

Use this runbook during TASK-009-B once publication is authorized. Start with the reviewed release revision on the connected Git host. Confirm which branch will serve production. Vercel's Git integration can deploy on import or push, so choose the target environment and repository revision before triggering a build. [Vercel Git deployments](https://vercel.com/docs/git)

1. In Vercel, add a project and import the approved repository. Use **Next.js** as the framework preset and the repository root (`.`) as the Root Directory. Leave Output Directory at the framework default. The existing Next.js configuration uses the App Router, Cache Components, partial prefetching, and a Turbopack CSS rule.
2. The project owner selects **Node.js 24.x** in **Settings → Build and Deployment**. The project manifest leaves this setting to Vercel. Node.js 24.24.0 passed the local install and build using the commands below. Verify the selected version on the next deployment. [Supported Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
3. Set **Install Command** to `npx --yes --package=pnpm@12.10.1 -- pnpm install --frozen-lockfile`. Set **Build Command** to `npx --yes --package=pnpm@12.10.1 -- pnpm run build` (`next build`). Both commands select the manifest's exact pnpm version through npm's package runner. Vercel's documented lockfile autodetection may select pnpm 9 or 10 for this lockfile format. Check the install log for pnpm 12.10.1. [Vercel package managers](https://vercel.com/docs/package-managers), [build settings](https://vercel.com/docs/builds/configure-a-build)
4. No application environment variables, keys, or secrets are required. The `CANDLELAB_*` overrides belong to local test tooling. The app uses repository-relative imports. The build needs registry access and may fetch Geist and Geist Mono through `next/font`. The browser loads the resulting font assets from the deployment.
5. Build the approved revision in Vercel. Review the install and build logs, confirm that `/` and `/spike` prerender, and use the actual deployment URL to run the smoke checklist below. Once the production URL passes, add it to the README's **Live Demo** section and verify URL-dependent sharing metadata.

### Hosted smoke checklist

- Direct-load `/` and `/spike` with a fresh browser session. Confirm HTTP 200, route-specific titles and descriptions, text Open Graph tags, the CandleLab favicon, styles, and Geist fonts. Inspect the network and console for failed local assets, hydration errors, and unexpected runtime errors.
- On `/`, confirm the synthetic-data label, the fixed illustrative probabilities, and TradingView attribution. Select and apply a pattern, place one by drag and drop, edit the forecast on the chart, and check the OHLC fields. Verify Reset view, Reset candle, and reload. Check the layout at 1440 and 390 CSS px.
- On `/spike`, confirm its synthetic-data label, wheel zoom, pan, and a committed OHLC field edit. Record the deployment revision, environment, URL, and results.

### REVIEW-009-A final acceptance

December 12, 2026. **APPROVED** for the TASK-009-A working tree on `feat/release`, based on `60c483b`. TASK-009-A is complete with no blocking findings. Feature Freeze remains in effect.

| Item | Final result |
| --- | --- |
| [QA-008-03](../qa/QA-REPORT.md#qa-008-03--starter-readme-misstates-the-project-entry-point) | **CLOSED**. The README and runbook provide verified public setup, test, and deployment instructions. |
| Release materials | **ACCEPTED**. The review confirmed the README, engineering case study, five screenshots, and production metadata. Markdown and relative links passed. |
| Independent checks | **PASS**. The reviewer verified the isolated copies against the working tree and confirmed 97 Vitest tests, 112 Playwright runs in installed Chrome at DPR 1 and 2, 30 viewport replays, ESLint, route type generation, TypeScript, and whitespace checks. |
| Local production build and smoke | **PASS**. The documented Vercel install and build commands passed locally on Node.js 24.24.0 with pnpm 12.10.1. Installed Chrome confirmed HTTP 200 and the expected metadata, favicon, and core interactions on `/` and `/spike`. |
| Hosted verification | **PENDING TASK-009-B**. Vercel deployment, hosted smoke, the verified Live Demo URL, and URL-dependent metadata are part of the next stage. |

## TASK-009-B — Deployment

**APPROVED** on December 12, 2026. The [final acceptance](#task-009-b-final-acceptance) records the current production revision. The sections below preserve the first public deployment and its full hosted smoke results.

### Production revision and environment

[Vercel Deployment Details](https://vercel.com/quantumvector-6584s-projects/candle-lab/B9Dga7moreDJsNrbM8T3WfLqKqMU) showed **Ready**, **Production**, and **Current** for `dpl_B9Dga7moreDJsNrbM8T3WfLqKqMU` at the first smoke check. It listed `candle-lab-alpha.vercel.app` under Domains and `main` at [`70d14f1bc8c06335b0ad98197ae39726b7defc2c`](https://github.com/quantumVector/candle-lab/commit/70d14f1bc8c06335b0ad98197ae39726b7defc2c) under Source. The [GitHub commit status](https://api.github.com/repos/quantumVector/candle-lab/commits/70d14f1bc8c06335b0ad98197ae39726b7defc2c/status) links the same successful deployment. This SHA matched the public release revision on `main` at that check. The comparison with the accepted release merge `1661923` contains repository presentation and cleanup changes.

Vercel used the documented pinned install and build commands, pnpm `12.10.1`, and Next.js `16.5.0`. The build prerendered both routes and finished with two npm warnings about the `cache-dir` environment setting. Deployment Settings showed Node.js `26.x` for this deployment. The exact deployed Node.js patch version was not verified.

### Public smoke results

Playwright drove installed Google Chrome `158.0.8127.108` against the public production URL in fresh contexts. The layout check covered both routes at 1440 × 900 CSS px on desktop and 390 × 844 CSS px under mobile emulation with touch enabled. The interaction steps used desktop mouse and keyboard input.

| Checklist item | Result |
| --- | --- |
| Direct load and assets | **PASS**. [`/`](https://candle-lab-alpha.vercel.app/) and [`/spike`](https://candle-lab-alpha.vercel.app/spike) returned HTTP 200 directly at both sizes. Scripts, CSS, both Geist font files, and the CandleLab favicon loaded. The Dashboard renders Geist and Geist Mono. The Spike preloads the same files and renders its UI in Arial. |
| Dashboard disclosures | **PASS**. The synthetic-data label and TradingView attribution link were present. UP 62%, DOWN 25%, and FLAT 13% stayed fixed through candle edits and reload. The panel labels the values as illustrative and says they are not a market forecast. |
| Dashboard editing | **PASS**. Selected Hammer from seven patterns, applied it, and placed it on the chart by drag and drop. Dragging the forecast body upward moved the candle and increased all four OHLC fields by 1.00. |
| Dashboard resets and reload | **PASS**. Reset view restored the time axis after wheel zoom and preserved the edited OHLC. Reset candle restored baseline OHLC. Reload after a fresh edit restored the baseline again. |
| Spike | **PASS**. The synthetic-data label was visible. Wheel zoom and plot pan each changed the time axis. Enter committed High from 93.25 to 94.50 and updated the chart. |
| Desktop and mobile layout | **PASS**. The Dashboard placed its three panels beside the chart on desktop and stacked them under the chart on mobile. The forecast and all four handles were visible. The Spike arranged inputs in one row on desktop and a two-by-two grid on mobile. Neither page overflowed horizontally at the checked widths. |
| Browser diagnostics | **PASS**. Zero application console errors, uncaught exceptions, hydration errors, failed requests, or HTTP responses at or above 400 in the exercised browser sessions. The Dashboard smoke script triggered a Chrome Canvas2D performance warning when reading pixels to locate the forecast handle. |
| Public README and Live Demo | **PASS** for the demo description, synthetic-data disclaimer, and Live Demo URL. The [GitHub README](https://github.com/quantumVector/candle-lab/blob/main/README.md) matched the release README and linked to the checked production URL. Relative documentation and screenshot links passed validation against the release tree. The Node.js parity wording differed from the deployed setting at the time of the check. |

### Metadata on the first verified deployment

Both routes serve distinct titles and descriptions in the initial HTML, with matching `og:title` and `og:description`. `og:type=website`, `og:site_name=CandleLab`, `application-name=CandleLab`, `lang=en`, UTF-8, the responsive viewport, and the CandleLab favicon were verified. The X card metadata contains `twitter:card=summary`, `twitter:title`, and `twitter:description` on both routes.

| Item | Observed result on `70d14f1` |
| --- | --- |
| Canonical URLs | Neither route served `rel=canonical` in the document head or HTTP Link header. |
| Open Graph page URLs | Neither route served `og:url`. |
| Social preview images | Neither route served `og:image`, `og:image:alt`, `twitter:image`, or `twitter:image:alt`. |

## TASK-009-B-FINAL — Release Metadata and Environment Alignment

The root layout declares the production metadata base and application name. Each page declares a complete canonical, Open Graph, and X metadata object for its own route. Both pages use the same [1200 × 630 social preview](../../public/social-preview.png), composed from the actual [Dashboard screenshot](../assets/dashboard-desktop.png), with alternative text that describes the Dashboard shown in the image.

Node.js 24.x is the agreed target for Vercel. The owner updated the Vercel setting, and final acceptance confirmed it on the new deployment. The first verified public deployment used Node.js 26.x and its smoke results are recorded above.

### Local production verification

December 12, 2026. Verified with Node.js 24.24.0, pnpm 12.10.1, and Next.js 16.5.0.

| Check | Result |
| --- | --- |
| ESLint, Next.js typegen, TypeScript, and Vitest | **PASS**. All 97 tests passed. |
| Production build | **PASS**. Turbopack prerendered both routes from an isolated copy of the working source and public assets. Attempts in the main checkout hit the CSS loader port restriction. |
| Canonical and Open Graph | **PASS**. Both routes returned HTTP 200 from `next start`. Each served one canonical and one `og:url` for its route, with the expected title, description, site name, and website type. Next.js serializes the root URL as the bare origin. |
| Social image and X card | **PASS**. Both routes publish the same absolute production image URL, image type, dimensions, and alt text for Open Graph and X. Both X cards use `summary_large_image`. The local image response returned HTTP 200 and matched the 1200 × 630 PNG in the repository. |
| Initial HTML and existing metadata | **PASS**. Direct requests with generic, Twitterbot, and Facebook crawler user agents returned one instance of each checked tag in the document head. Existing titles, descriptions, application name, and favicon matched the first verified release. |
| Markdown links and `git diff --check` | **PASS**. |

### Post-deployment verification

1. Confirm that the production domain serves the intended new revision and that its Vercel Deployment Settings show Node.js 24.x.
2. Direct-load `/` and `/spike` and verify the title, description, canonical, Open Graph, and X tags in the initial HTML. Each route must have exactly one canonical and one `og:url` matching its public URL.
3. Fetch the shared image at its absolute public URL and confirm HTTP 200, `image/png`, 1200 × 630 pixels, and descriptive alt text in both sets of tags. Verify the rendered sharing card and record the deployed SHA and results.

### TASK-009-B final acceptance

December 12, 2026. **APPROVED** for [`70557ce2c398881ef9befd4ef7518015d044ca58`](https://github.com/quantumVector/candle-lab/commit/70557ce2c398881ef9befd4ef7518015d044ca58). TASK-009-B is closed.

| Check | Result |
| --- | --- |
| Production revision | **PASS**. Vercel shows deployment `dpl_A4BLbQfuR8jcNQuR2qL6toLe1gWu` as Ready, Production, and Current, with `candle-lab-alpha.vercel.app` assigned. Source and GitHub's current `main` resolve to the same full SHA as the local `main` and `origin/main`. GitHub reports a successful Vercel status for that SHA. [Deployment details](https://vercel.com/quantumvector-6584s-projects/candle-lab/A4BLbQfuR8jcNQuR2qL6toLe1gWu), [GitHub main](https://github.com/quantumVector/candle-lab/tree/main) |
| Vercel environment | **PASS**. Deployment Settings shows Node.js 24.x for the current production deployment. |
| Public responses | **PASS**. [Dashboard](https://candle-lab-alpha.vercel.app/), [Technical Spike](https://candle-lab-alpha.vercel.app/spike), and the [social preview](https://candle-lab-alpha.vercel.app/social-preview.png) returned HTTP 200 directly. |
| Canonical, Open Graph, and X | **PASS**. Both routes served one canonical matching their own `og:url`, route-specific titles and descriptions, `og:type=website`, the CandleLab site name, and an X `summary_large_image` card. The initial HTML had one instance of each checked tag for generic, Twitterbot, and Facebook crawler user agents. The Open Graph and X image tags use the absolute production image URL, matching dimensions and media type, and descriptive alt text. The application name and favicon matched the release. |
| Published preview | **PASS**. The response is `image/png`, decodes in Chrome at 1200 × 630 pixels, and matches the repository PNG byte for byte. The Vercel preview showed each route's title and the shared brand image. [Vercel Open Graph preview](https://vercel.com/quantumvector-6584s-projects/candle-lab/A4BLbQfuR8jcNQuR2qL6toLe1gWu/og) |
| Targeted browser smoke | **PASS** in Google Chrome 158.0.8127.108. On the Dashboard, applying and dropping Hammer, dragging the forecast, and resetting the candle updated the OHLC fields as expected. On the Spike, the High edit committed from 93.25 to 94.50 and wheel zoom changed the time axis. The exercised flows had zero application errors, failed requests, or HTTP errors. |

## TASK-009-C — Portfolio & Presentation

December 12, 2026. **APPROVED** by [REVIEW-009-C-R2](#review-009-c-r2-final-acceptance). The portfolio package uses the approved [production demo](https://candle-lab-alpha.vercel.app/) at `70557ce` and positions CandleLab as an independent frontend project focused on interactive financial visualization, React, and TypeScript.

| Material | Deliverable |
| --- | --- |
| Upwork portfolio copy | [English fields and extended description, Russian translation, captions, and publication instructions](../portfolio/UPWORK.md). Official limits were confirmed. Title 42/70, role 69/100, description 463/600 after FIX-01, and five skill tags. |
| Covers | [1600 × 1200 for Upwork](../portfolio/assets/cover-1600x1200.png) and [1920 × 1080 for widescreen](../portfolio/assets/cover-1920x1080.png). Both use the live Dashboard and carry forward the release social preview style. Readability was checked at 320 px wide. |
| Gallery | [Five presentation images with captions](../portfolio/UPWORK.md#media-and-upload-order) taken from the live Dashboard in Chrome. The gallery shows the desktop, an active candle edit, a real pattern drag, synchronized OHLC controls, and two scroll positions at an emulated 390 CSS px width. |
| Demo video | [56-second silent shot list and OBS setup for macOS](../portfolio/DEMO-SCRIPT.md). Recording and editing are pending. |
| Engineering summary | [Architecture, interaction design, accepted QA evidence, and the AI-assisted workflow](../portfolio/ENGINEERING-SUMMARY.md). |
| Freelance proposals | [Three English templates with Russian translations](../portfolio/PROPOSALS.md) for fintech dashboards, interactive React applications, and custom chart interactions. |

Package verification passed for Markdown links, field lengths, all seven PNG dimensions, the 56-second shot list, and `git diff --check`. Upwork preview, link acceptance, publication, and proposal submission remain with the owner. Video recording is pending. Feature Freeze remains in effect.

### TASK-009-C-FIX-01

REVIEW-009-C returned **CHANGES REQUIRED** and requested a revised Upwork description that makes the developer's contribution clear. FIX-01 uses the owner's English copy and updates the Russian translation. The third proposal identifies the Lightweight Charts series primitive and explains that users can resume panning and zooming after releasing a handle. The README and case study now reference the approved Node.js 24.x deployment. [Upwork copy](../portfolio/UPWORK.md#project-description-463600), [third proposal](../portfolio/PROPOSALS.md#data-visualization-and-custom-chart-interactions), [deployment acceptance](#task-009-b-final-acceptance)

Field limits, translation alignment, Markdown links, and `git diff --check` passed at the FIX-01 handoff.

### REVIEW-009-C-R2 final acceptance

December 12, 2026. **APPROVED.** The owner accepted the final portfolio corrections and confirmed that all blocking findings are closed. TASK-009-C is closed, and all project stages from TASK-001 through TASK-009 are accepted. CandleLab is **COMPLETED**. Feature Freeze remains in effect. [Project results and known limitations](../STATUS.md#project-closure)

Upwork Portfolio publication, video recording, and proposal submission remain pending. [Pending owner actions](../STATUS.md#pending-owner-actions)
