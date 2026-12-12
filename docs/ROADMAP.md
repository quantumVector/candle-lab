# Roadmap

**COMPLETED.** All stages from TASK-001 through TASK-009 are accepted. Feature Freeze remains in effect. [Project closure](STATUS.md#project-closure)

| Stage | Outcome |
| --- | --- |
| 1. TASK-001, project context | Completed. Reviewed the starter and dependencies and established the project scope, requirements, architecture, decisions, agent rules, and status. |
| 2. TASK-002, Technical Spike | Completed. REVIEW-002-R2 approved the spike and the three TASK-002-FIX-01 fixes. |
| 3. TASK-003, chart foundation | Completed. REVIEW-003-R5 approved the chart foundation and the viewport fixes. |
| 4. Candle editing and pattern placement | Completed. TASK-004 and TASK-005 were approved. REVIEW-006 approved the searchable pattern picker, Apply, and chart drop. |
| 5. TASK-007, Dashboard UI and Candle Controls | Completed. REVIEW-007-R3 approved all 25 criteria and closed all findings. Feature Freeze is in effect. |
| 6. TASK-008 — Integration Testing & QA | Completed. QA-008-R2 returned **APPROVED**. The user confirmed the local production build and smoke. TASK-009-A closed QA-008-03. |
| 7. TASK-009 — Release | **APPROVED**. Release preparation and production verification are complete. REVIEW-009-C-R2 approved the portfolio package. |

## 2. Technical Spike

Use the installed chart and editor-state libraries and a small synthetic fixture. TASK-002 uses the isolated `/spike` route with one editable candle and four OHLC fields to exercise both update directions. The full pattern library, controls, probability panel, and release work belong to later stages.

| Check | Evidence to record |
| --- | --- |
| Next time slot | Reserve the next timestamp with whitespace and confirm placement immediately after history without adding an OHLC or volume value there. Record any effect on the time range and price autoscaling. |
| Rendering and coordinates | Try a Series Primitive. Place the candle using the time and price scales, then pan, zoom, and resize. Check alignment, clipping, handle hit targets, and a high-density viewport. If the primitive fails these checks, test a Canvas overlay against the same cases. |
| Gestures | Drag the candle vertically, adjust its body and each wick, and exercise release outside the chart and pointer cancellation. Confirm normal chart navigation before and after editing and record mouse and touch results where available. |
| Store and lifecycle | Update the Jotai store from the chart and the OHLC fields, verify that both views reflect the same valid OHLC, and confirm unchanged history and a stable chart instance. Remount and check that resources and listeners are cleaned up. |

Record the environment, steps to reproduce, observed results, and unresolved issues. Update [Decisions](DECISIONS.md), [Architecture](ARCHITECTURE.md), and [Status](STATUS.md). The spike is complete when each candidate has an evidence-backed decision or a documented blocker with a specific follow-up. Resolve blockers that affect the chart foundation before implementing the affected behavior.

## 3. Chart foundation

The main route displays 500 deterministic one-minute bars, an aligned volume histogram, and the OHLCV readout. Reset returns to the latest 80 bars and applies price autoscaling. The next minute is reserved for the editable forecast. REVIEW-003-R5 approved TASK-003. The [compatibility report](research/volume-primitive-compatibility.md) records the isolated check of the spike primitive with volume.

## 4. Candle editing

[TASK-004](tasks/TASK-004.md) implements the forecast domain and Store. [TASK-005](tasks/TASK-005.md) adds the forecast primitive, Pointer Events, synchronized controls, and browser regressions. REVIEW-004-R2 and REVIEW-005-R2 approved those stages. REVIEW-006 approved [TASK-006](tasks/TASK-006.md), which adds searchable single-candle templates, a keyboard-accessible Apply action, and mouse and touch placement.

## 5. Dashboard UI and Candle Controls

REVIEW-007-R3 approved [TASK-007](tasks/TASK-007.md#review-007-r3-final-acceptance) after FIX-01 and FIX-02. The task record preserves the earlier review findings, fixes, and verification results.

## 6. TASK-008 — Integration Testing & QA

QA-008-R2 approved TASK-008-FIX-01 and closed QA-008-01 and QA-008-02. The user confirmed the local production build and smoke on the accepted working tree. The [final QA record](qa/QA-REPORT.md#qa-008-r2-final-acceptance) includes the verification results, coverage limits, and deferral of QA-008-03 to TASK-009.

**Feature Freeze** is in effect. The agreed MVP functionality is implemented. Further changes are limited to defect fixes, testing, and release preparation.

## 7. TASK-009 — Release

Feature Freeze remains in effect. The [release task](tasks/TASK-009.md) tracks three stages.

| Stage | Deliverables and gate |
| --- | --- |
| [TASK-009-A — Release Preparation](tasks/TASK-009.md#task-009-a--release-preparation) | Completed. [REVIEW-009-A](tasks/TASK-009.md#review-009-a-final-acceptance) approved the release materials, closed QA-008-03, and confirmed the local production build and smoke. |
| [TASK-009-B — Deployment](tasks/TASK-009.md#task-009-b--deployment) | **APPROVED**. The first deployment at `70d14f1` passed the full hosted smoke on Node.js 26.x. The [final acceptance](tasks/TASK-009.md#task-009-b-final-acceptance) confirmed the current deployment at `70557ce` on Node.js 24.x and passed the targeted smoke. |
| [TASK-009-B-FINAL — Release Metadata and Environment Alignment](tasks/TASK-009.md#task-009-b-final--release-metadata-and-environment-alignment) | Complete. Both routes passed the final hosted canonical, Open Graph, X metadata, and social preview checks. |
| [TASK-009-C — Portfolio & Presentation](tasks/TASK-009.md#task-009-c--portfolio--presentation) | **APPROVED** by [REVIEW-009-C-R2](tasks/TASK-009.md#review-009-c-r2-final-acceptance). Upwork copy, covers, gallery, demo script, engineering summary, and proposal templates are accepted. |

Upwork publication, video recording, and proposal submission remain pending owner actions. [Owner handoff](STATUS.md#pending-owner-actions)
