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
| Hosted build and smoke | Pending TASK-009-B. |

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
2. In **Settings → Build and Deployment**, select **Node.js 24.x**. The project manifest leaves this setting to Vercel. Node.js 24.24.0 passed the local install and build using the commands below. [Supported Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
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

The [public CandleLab demo](https://candle-lab-alpha.vercel.app/) is online and listed in the README. On December 12, 2026, direct HTTP requests to `/` and `/spike` both returned 200. The returned HTML included route-specific titles, descriptions, text Open Graph tags, favicon and stylesheet links, and synthetic-data disclosures. The dashboard also included the illustrative probabilities label and TradingView attribution.

TASK-009-B remains open for confirmation of the deployed Git revision and completion of the [hosted browser smoke checklist](#hosted-smoke-checklist). Canonical URLs and URL-dependent Open Graph metadata are pending.

## TASK-009-C — Portfolio & Presentation

Pending TASK-009-B and separate approval. Use the live demo, case study, and five screenshots to prepare the portfolio presentation. Record the final materials and links.
