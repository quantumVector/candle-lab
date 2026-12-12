# CandleLab Engineering Case Study

## Product brief

CandleLab was built as a browser-based portfolio proof of concept for a financial charting workflow. The brief was to explore a synthetic OHLCV history, place a single-candle pattern in the next minute, and edit it through the chart or a control panel. The two inputs needed to stay in sync through pan, zoom, resize, gesture cancellation, and overlapping actions. An independent panel displays fixed illustrative probabilities. [Project scope](PROJECT.md), [requirements](REQUIREMENTS.md)

## Architecture and technology choices

Next.js App Router composes the Dashboard and the isolated `/spike` research route. React owns the controls and client chart lifecycle. TypeScript defines the domain and command contracts. The project uses Feature-Sliced Design to keep chart integration, domain, editor state, and UI responsibilities distinct. Tailwind CSS implements the responsive layout and Lucide React supplies interface icons. Jotai's vanilla Store API lets Canvas event handlers use the same state as React controls. Vitest covers pure rules and Store transitions, and Playwright exercises the real chart and browser input. [Architecture](ARCHITECTURE.md), [decision log](DECISIONS.md)

## Chart integration

The spike verified that a Lightweight Charts Series Primitive could draw a candle and its handles on the chart's canvas. The Dashboard mounts one chart instance. It places candles and volume in the same pane with a shared time scale and an independent overlay scale for volume. A trailing whitespace point reserves the next minute while the historical candle and volume series keep only their original values. The crosshair reads historical OHLCV by timestamp and falls back to the latest historical bar outside history. [Spike report](research/interactive-candle-spike.md), [volume compatibility report](research/volume-primitive-compatibility.md)

The forecast primitive draws the reserved slot, the outlined candle, and four handles using the library's coordinate conversions. Drawing, hit testing, and autoscale share the same horizontal footprint and chart-price eligibility. Pointer capture keeps edits active across the plot boundary. The controller freezes autoscale during a drag, then restores the previous scale mode when the transaction ends. Chart mount and cleanup own subscriptions, listeners, and pending frames. [Chart foundation](tasks/TASK-003.md), [interactive editor](tasks/TASK-005.md)

## OHLC and Jotai

History consists of 500 seeded, immutable one-minute bars with UTC timestamps and volume. The editable forecast is a separate immutable OHLC snapshot. Its factory checks finite prices, safe quarter-point ticks and range, and the invariant `Low <= min(Open, Close) <= max(Open, Close) <= High`. Equality allows Doji bodies and zero-length wicks. Body size, wick lengths, and direction are derived. The same tick rules validate field changes and generate pattern snapshots from seven templates. [Domain contract](tasks/TASK-004.md#domain-contract), [pattern catalog](tasks/TASK-006.md#catalog)

Each Dashboard chart and its React controls share one vanilla Jotai Store. It holds the current OHLC snapshot, the reset baseline, and the transaction start when one is active. Chart movement, field edits, sliders, direction changes, and pattern application route through Store commands. Equal OHLC preserves the current snapshot reference to avoid redundant updates. Reset candle restores the original baseline, while Reset view restores navigation and autoscaling. [Store lifecycle](tasks/TASK-004.md#jotai-store-and-edit-lifecycle), [editor integration](tasks/TASK-005.md#gesture-and-field-lifecycle)

## Transactions and overlapping input

- **Chart gestures.** Begin returns a token and captures the starting snapshot. Updates derive from that snapshot. Commit keeps the current preview and Cancel restores the start. Update, Commit, and Cancel require the current token. A field command during a gesture applies to its start snapshot and invalidates the token. Pattern Apply and Reset also invalidate it. The chart controller observes invalidation and releases pointer capture and the autoscale hold.
- **Field drafts.** A draft records the Store's committed revision. Before submitting on Enter or blur, the field compares its revision with the live Store, including the interval before React updates. Preview changes leave the revision intact. A changed commit, changed field command, pattern Apply, or Reset advances the revision.
- **Sliders.** The control holds its range during an active pointer or keyboard interaction. A newer committed revision ends the hold. The control tracks the old pointer separately so delayed native range events cannot overwrite newer state or block a subsequent valid gesture.
- **Viewport.** Restore and Reset share a tracked time-scale queue. A later navigation event can supersede a queued range before the chart paints it. On resize, the chart can retain a temporarily clipped custom range and restore it when space allows.

[Editor revision fix](tasks/TASK-005.md#task-005-fix-01), [slider focus regression](tasks/TASK-007.md#task-007-fix-02), [viewport queue contract](tasks/TASK-003.md#queue-contract)

## Responsive layout and accessibility

The chart stays first at every width. The Pattern Library, Candle Editor, and probability panel sit beside it on desktop and stack below it on narrow screens. The chart permits page scrolling for vertical touch gestures and retains horizontal panning and pinch zoom. Both layouts share the same editor and placement code. The QA matrix covered widths from 320 to 1440 CSS px, a short viewport, 200% browser zoom, and emulated mobile touch. [Responsive QA](qa/QA-REPORT.md#responsive-checks)

The searchable combobox, keyboard Apply action, labeled OHLC fields and sliders, focus indicators, and linked field errors provide a keyboard path through the edit workflow. QA verified focus order and tested the listbox's computed accessible name. Direct manipulation on canvas uses pointer input. Physical-device testing, screen reader announcements, and full accessibility conformance remain open coverage items. [Accessibility QA](qa/QA-REPORT.md#accessibility), [coverage limits](qa/QA-REPORT.md#not-verified)

## Testing and review workflow

The project owner controlled scope, stage acceptance, and Feature Freeze. The AI-assisted Developer role implemented scoped tasks and fixes and reported checks. The Reviewer role independently checked the acceptance criteria, reproduced failures, and requested changes before approving the affected stages. QA ran integrated workflows, compared browser behavior, and documented verified results and gaps. The owner confirmed the local production build and smoke for the accepted TASK-008 working tree. [Agent guide](../AGENTS.md), [final QA acceptance](qa/QA-REPORT.md#qa-008-r2-final-acceptance)

Vitest tests domain invariants, command lifecycles, and Store notifications. Playwright covers chart geometry and gestures, pattern Apply and placement, reset behavior, focus loss, and overlapping inputs at two device pixel ratios. Deterministic viewport replays hold animation frames to exercise resize and navigation order. Isolated controls reproduce selected failures before a fix so the team can verify that the checks detect the original defect. Targeted Firefox and WebKit smoke complements the full installed-Chrome matrix. [Viewport replay](../scripts/check-viewport-races.mjs), [browser matrix](qa/QA-REPORT.md#browser-matrix)

## Defects found and fixed

| Finding | Fix and evidence |
| --- | --- |
| A field draft could overwrite a completed chart edit when it blurred immediately after the chart commit. | Stamp drafts with the committed revision and check the live Store at submission. Isolated browser controls reproduced the overwrite with the guard removed. [TASK-005-FIX-01](tasks/TASK-005.md#task-005-fix-01) |
| An earlier viewport reset could overwrite newer wheel or pan input while a chart frame was held. | Route Restore and Reset through the same tracked draw queue. Replays at both pixel ratios confirmed the newer input survived the released frame. [TASK-003-FIX-04](tasks/TASK-003.md#task-003-fix-04) |
| A cancelled slider interaction could publish stale input after a tab switch. The initial pointer guard also rejected a fresh touch. | Release the range hold on trusted blur and track obsolete physical input independently. The installed Chrome matrix includes the native tab-blur cases. [TASK-007-FIX-02](tasks/TASK-007.md#task-007-fix-02) |
| The spike lacked a visible synthetic-data label and the pattern results had an unstable accessible name. | Add visible disclosure and a stable listbox name. Both checks passed in targeted Chromium, Firefox, and WebKit runs and failed as expected against the earlier revision. [QA-008-R2](qa/QA-REPORT.md#qa-008-r2-final-acceptance) |

## Outcome

The accepted MVP delivers the complete manual editing workflow with synthetic history, seven templates, synchronized controls, and a responsive layout. QA-008-R2 recorded 97 Vitest tests, 112 Playwright runs at DPR 1 and 2, 30 viewport regressions, and five integrated workflows. Release preparation added public documentation, screenshots, and deployment instructions. [QA report](qa/QA-REPORT.md#qa-008-r2-final-acceptance), [release handoff](tasks/TASK-009.md)

The first verified Vercel deployment used Node.js 26.x and passed the public smoke on the Dashboard and Technical Spike. The release follow-up added distinct canonical URLs and a shared social preview made from the production Dashboard screenshot. TASK-009-B approved the follow-up deployment on Node.js 24.x after verifying the published metadata and running a targeted browser smoke check. [Live demo](https://candle-lab-alpha.vercel.app/), [final release acceptance](tasks/TASK-009.md#task-009-b-final-acceptance), [social preview](../public/social-preview.png)
