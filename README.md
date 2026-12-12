# CandleLab

CandleLab is an interactive candlestick editor for exploring synthetic OHLCV history and manually shaping the next candle. It is a frontend portfolio proof of concept focused on financial chart integration, direct manipulation, and reliable editing across inputs.

## Live Demo

Open the [CandleLab live demo](https://candle-lab-alpha.vercel.app/).

## Product Overview

Explore a chart of 500 seeded one-minute bars, then use the reserved next minute as a workspace. Choose a candlestick pattern, place it on the chart, and refine it with on-chart handles or the editor panel. The historical series stays intact throughout the session.

## Key Features

- **Interactive candlestick editor** with vertical body dragging, four price handles, OHLC fields, three size sliders, and a bullish/bearish toggle.
- **Drag-and-drop candlestick patterns** from a searchable library of seven templates with visual previews and a keyboard-accessible Apply action.
- **Real-time OHLC synchronization** between chart gestures and the control panel. Edits snap to quarter-point ticks and preserve valid candle bounds.
- **Transactional state management** with gesture previews, commit and rollback, and guards against superseded input.
- **Responsive dashboard** with aligned candle and volume series, a historical crosshair readout, and separate resets for the chart view and the editable candle.

## Screenshots

![CandleLab desktop dashboard with candlestick chart, volume, and editing controls](docs/assets/dashboard-desktop.png)

![Close-up of the forecast candle and its OHLC handles during a drag](docs/assets/forecast-candle.png)

[Mobile dashboard at 390 px](docs/assets/dashboard-mobile.png) · [Open Pattern Library](docs/assets/pattern-library.png) · [Candle Editor controls](docs/assets/candle-editor.png)

[Social preview (1200 × 630)](public/social-preview.png)

## Technology Stack

| Area | Technology |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Chart and input | TradingView Lightweight Charts, Canvas API, Pointer Events |
| Editor state | Jotai |
| Styling | Tailwind CSS and Lucide React |
| Tooling and tests | pnpm, Vitest, Playwright, ESLint |

## Architecture

The App Router composes the dashboard in [`src/app/page.tsx`](src/app/page.tsx). The chart and editor run at the client boundary. Domain modules generate immutable history and validate OHLC. A single Jotai Store instance connects the React controls to the chart primitive and pointer controller. The probability panel receives an independent demo fixture.

## Engineering Decisions

- **Preserve the chart instance.** Mount and dispose it with its host. Update the forecast without resetting chart navigation or rewriting historical data.
- **Reserve the next timestamp with whitespace.** Draw the candle as a series primitive and share its geometry across drawing, hit testing, and autoscale.
- **Treat a drag as a transaction.** Start from a validated snapshot. Use transaction tokens and committed revisions to keep late pointer events and stale field drafts from overwriting a newer edit.

The [engineering case study](docs/CASE-STUDY.md) explains the trade-offs and review findings behind these choices.

## Getting Started

Use Node.js 24.x to match the verified Vercel production environment. Use pnpm 12.10.1, as pinned in [`package.json`](package.json). No application environment variables are required. A fresh build may need network access for the Geist fonts fetched by `next/font`.

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

Open [the Dashboard](http://localhost:3000/) or [the Technical Spike](http://localhost:3000/spike). The production commands are `pnpm run build` followed by `pnpm run start`. See the [Vercel instructions](docs/tasks/TASK-009.md#vercel-deployment-instructions) for the hosted build settings and smoke checklist.

The first verified public deployment used Node.js 26.x and passed the hosted smoke checklist. TASK-009-B approved the follow-up deployment on Node.js 24.x after verifying the published sharing metadata and running a targeted browser smoke check. [Final release acceptance](docs/tasks/TASK-009.md#task-009-b-final-acceptance)

## Testing & Quality Assurance

```sh
pnpm test
pnpm run lint
pnpm exec next typegen
pnpm exec tsc --noEmit
```

Run the browser suite in installed Google Chrome. The macOS example below selects the browser for both device pixel ratios. The test runner starts a local development server on port 3127 if needed.

```sh
CANDLELAB_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  pnpm test:e2e --workers=2
```

QA-008-R2 approved 97 Vitest tests, 112 Playwright runs in Chrome, 30 viewport regression scenarios, and five integrated user workflows. It also recorded targeted checks in Firefox and WebKit. See the [QA report](docs/qa/QA-REPORT.md#qa-008-r2-final-acceptance) and [release verification](docs/tasks/TASK-009.md#release-preparation-verification) for details, including the viewport replay command.

## AI-Assisted Development Workflow

The project used AI agents in Developer, Reviewer, and QA roles. The Developer worked from task requirements. Independent AI-assisted code reviews checked acceptance criteria and reproduced defects, which prompted fixes and targeted retests. QA exercised integrated workflows and documented coverage limits. The project owner controlled scope and stage acceptance and confirmed the accepted QA build and smoke check locally.

## Known Limitations

- The editor supports one in-session candle and seven single-candle templates. Reloading restores the baseline.
- The chart plots editable OHLC within ±1,000,000. Valid prices beyond that chart interval can still be edited in the panel.
- Direct canvas editing uses pointer gestures. Pattern Apply and the editor panel provide keyboard access to candle editing. Physical-device and assistive technology coverage remains limited. See the [QA coverage record](docs/qa/QA-REPORT.md#not-verified).

## Data Disclaimer

All OHLCV history is synthetic. The editable candle models a user-defined scenario. The UP, DOWN, and FLAT percentages are fixed illustrative values. CandleLab has no predictive model, live market feed, or trading integration.

## Copyright

© 2026 CandleLab. All rights reserved.

The dashboard includes TradingView Lightweight Charts attribution.
