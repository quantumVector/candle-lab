<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# CandleLab agent guide

CandleLab is a browser-based proof of concept for visualizing synthetic OHLCV data and manually modeling the next candle. It is intended for customer demos and a professional portfolio.

## Before each task

Read this guide and the context files relevant to the task. Start with [Status](docs/STATUS.md) for the current stage and check the working tree before editing.

- [Project scope and stack](docs/PROJECT.md)
- [Functional and quality requirements](docs/REQUIREMENTS.md)
- [Preliminary architecture and risks](docs/ARCHITECTURE.md)
- [Roadmap and Technical Spike](docs/ROADMAP.md)
- [Decision log](docs/DECISIONS.md)

Keep changes within the requested task and the agreed project scope. Preserve existing work and behavior outside that scope. Ask before changing the scope, starting a new stage, committing, or pushing. Preserve the managed Next.js blocks above and consult the bundled guidance before writing Next.js code. Write code, comments, and documentation in English. Communicate and report results to the user in Russian. Label assumptions and unverified technical claims explicitly.

## Code and architecture

- Use a lightweight Feature-Sliced Design approach. Keep route composition, domain logic, editor state, UI, and chart integration distinct. Reuse existing code where it fits and add modules only when they have a concrete responsibility.
- Keep synthetic market history separate from the editable candle. Route updates through shared validation and store the candle once in Jotai. Derive values such as body size and wick lengths. Let chart integration access the same state through the Jotai Store API.
- Keep chart API calls and browser event handling at the client boundary. Preserve the chart instance across React updates. Clean up chart instances, listeners, and subscriptions on unmount.
- Keep TypeScript strict. Use explicit types for domain data and public module contracts, validate input at its boundary, and handle missing or invalid values. Avoid `any`, unchecked assertions, and type suppressions.
- Use pnpm and the version declared in `package.json`. Prefer the agreed stack. Introduce or upgrade a dependency only when the task authorizes it and the need is documented. Keep the manifest and lockfile in sync when dependencies change.

## Verification and documentation

- For code changes, run `pnpm run lint` and `pnpm exec tsc --noEmit`. Use `pnpm exec next typegen` first if generated Next.js types are missing or stale. Verify changed behavior through its normal entry point. Run the production build when changes affect build behavior or release readiness.
- Once the planned test tools are in place, use Vitest for domain logic and state transitions, and Playwright for critical browser flows. Cover relevant edge cases and regressions. Record any checks that could not run and why.
- After every task, update [Status](docs/STATUS.md) with progress, verification, blockers, and the next pending task. If an architectural decision changes, update both [Decisions](docs/DECISIONS.md) and [Architecture](docs/ARCHITECTURE.md). Keep requirements and the roadmap current when an approved task changes them.

## Completion report

Report the outcome in Russian. Include a short summary, files created or changed, accepted decisions, proposals still to verify, risks or blockers, acceptance and check results, and the recommended next task. Stop at the approved stage boundary.
