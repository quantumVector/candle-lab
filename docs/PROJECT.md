# CandleLab

CandleLab is an interactive web application for visualizing financial data and manually modeling the next candlestick. The proof of concept demonstrates chart integration, direct manipulation, and synchronized controls to a potential customer and serves as a portfolio project.

## Demo scope

The prototype shows synthetic OHLCV history and a volume histogram. A user picks a single-candle pattern, places it in the next time slot, and edits it either on the chart or in a control panel. A separate panel displays sample probabilities for UP, DOWN, and FLAT and clearly labels them as demonstration data. See [Requirements](REQUIREMENTS.md) for acceptance behavior.

## Agreed stack

| Area | Technology |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Editor state | Jotai |
| Financial chart | TradingView Lightweight Charts |
| Custom rendering and gestures | Canvas API, Pointer Events API |
| Styling and icons | Tailwind CSS, Lucide React |
| Package management | pnpm |

Later stages plan to use Vitest for unit tests, Playwright for end-to-end tests, and Vercel for hosting. Radix UI is optional if a concrete UI need arises. [Status](STATUS.md) records the verified local setup.

## Out of scope

Backend, databases, authentication and registration, user roles, real exchange data, WebSocket integrations, trading operations, ML forecasting, real probability calculation, AWS infrastructure, and multi-candle patterns require separate approval for design or implementation.

TASK-001 covers repository review and project documentation. [Roadmap](ROADMAP.md) defines the follow-on Technical Spike and delivery stages.
