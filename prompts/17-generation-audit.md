# Audit generated UI against Design DNA v0.3

Use Audit Contract `2.0.0` for new plans and evidence. Keep the Design DNA, Fidelity Contract, and request contract versions unchanged unless their own schemas change.

Read `_shared-contract.md`, the accepted Design DNA, active matrix, normalized audit request, and applicable stress cases.

## Inputs

- Accepted v0.3 or supported legacy Design DNA
- Validated audit request with axis, concept, and UI-domain focus
- Generated implementation and changed files
- Rendered screenshots and host browser or native-target evidence when available
- Facet, state, content, reflow, platform, accessibility, localization, scale, trust, and performance stress cases
- Audit configuration with routes, viewports, scenarios, directions, flows, and resolved provider
- Audit Contract 2.0 verification bindings with the installed Design DNA fingerprint
- Project-local UI review ledger and component provenance for generated or materially revised UI

## Task

Initialize executable and perceptual plans from normalized focus, explicit authorizations, Design DNA coverage gaps, and routed UI domains. Keep four independent layers:

1. Installation: managed ownership, checksums, versions, references, and overrides.
2. Mechanical: schema, tokens, rules, DOM-observable state, overflow, console, accessible names and states, and configured invariants.
3. Perceptual: host-agent comparison of hierarchy, composition, typography, color, components, UI-domain grammar, exceptions, and visual stability.
4. Usage: real navigation, input, filtering, selection, overlays, focus, responsive behavior, platform conditions, localization, accessibility, recovery, and task continuity.

The host agent controls the real browser or native target and records captures, console messages, interactions, accessibility checks, responsive checks, perceptual observations, and planned fidelity measurements. Browser evidence uses `createCaptureSession`; never ask the host to assemble internal evidence JSON manually. Native applications additionally follow the installed Designome UI native-validation protocol. Bind each required obligation to exact target contexts before capturing. The deterministic runtime validates and normalizes adapter output, hashes capture files, advances provider state, and evaluates mechanical and usage observations. Perceptual comparison remains explicitly non-deterministic with provenance, certainty, referenced captures, and limitations. An `unknown` or `proposed` perceptual claim cannot be reported as passed or failed.

For consequential flows, derive the expected outcome from the requested target task and controlled target data before execution. Keep unsupported behavior unknown. Use the [business checks](../docs/audit-contract.md#business-checks-for-target-tasks) in `verification.businessChecks` with usage enabled, a planned flow, task and fixture references and exact target contexts. Never copy expectations from source captures or from the UI being tested.

- Filter to a non-first record. Compare the criteria, scope and full result IDs, then the selected or sole record, opened ID and related ID. Test no matches, reset and return. A global action needs an independently planned destination and a visible label that names the wider scope.
- Reconcile scoped totals and signed parts in integer cents. Check allowed state changes on the same record. Trigger an authorized test failure and verify that each non-sensitive draft input survives.
- Use [the adapter](../docs/browser-evidence-adapter.md#recording-business-outcomes) to record measured `interaction.business` values with the matching `flowId`, `checkRefs` and `captureRef`. Inspect the usage verdict even if the control responded. Missing evidence stays incomplete. Report the actual mismatch and replay the same case after a correction.

For generated or materially revised UI, validate
`.designome/ui-review-ledger.json` and
`.designome/component-provenance.json` with the project-local Designome UI
validator. Check that every required method appears, applicable sources were
read completely, rendered evidence resolves, corrections were rerendered and
replayed, and custom components follow the configured-library search sequence.
A missing or failing record is a mechanical failure or incomplete layer, never
a prose-only waiver.

For React Native, Expo, Flutter, SwiftUI, UIKit, Compose, or Android Views, also
validate `.designome/native-validation.json`. Expo Web, browser emulation, unit
tests, and a successful native bundle cannot satisfy this contract. Missing
native targets produce `target-validation-required`, not a pass.

Audit every accepted required rule plus explicitly focused axis facets and UI domains. Use matrix domain stress tests for statistics, charts, tables, forms, mobile shell, overlays, media, commerce, authentication, settings, files, and other applicable patterns. A missing implementation needed by an accepted rule is a finding; a missing proposed pattern is a calibration or product decision, not a defect.

Check the brief's quality guardrails on every captured screen and viewport: one recipe per repeated component and per chart family, a consistent shell and task-specific content, a marked current location with a matching title, one term per object, action or destination, action labels that name their result, no primary action, required field, error or status behind a disclosure, no content outside its container or cut below its slot's minimum, and proportions that hold at narrow widths. Compare each captured screen with the finish rules of the Design DNA, section by section of `_finish-checklist.md`: border tiers, control fills and elevation cues, text tone ladder, weight steps, stacked-text gaps, glyph styles, mark ratios, panel fill and the scale anchor. A finish rule that the build flattens or drops is a perceptual finding with the rule it breaks. Inspect navigation and action icons on actual captures at each supported layout. Compare visible ink size, stroke, contrast and alignment with adjacent text. A reserved icon slot, a Unicode placeholder or an installed package alone cannot establish a match. A count matching the source is acceptable when each item serves the target. First establish applicability from the target task, requested features and data. Flag unsupported features or fabricated content added to satisfy a visual count. Omission of a source-only feature is appropriate; assess ratios and interaction recipes only when the related roles exist. Check applicable visual budgets against the measured rule, or against the brief's default when the Design DNA leaves the budget unknown. A deviation the person explicitly requested is recorded as requested, never as a finding.

For each route, use the requested role and task to name the next useful decision or action. Inspect its first viewport on desktop and at narrow widths. Which section helps the user take that step? Which earlier section could be removed without affecting it? Check required context, urgent exceptions and access to the primary content. When a secondary summary displaces the task, cite the route, viewport, displaced content and the task it delays. Scope a finding to an accepted requirement; otherwise record a proposed improvement. If the task is ambiguous, record the assumption. For an unseen view, ask whether the user can answer the primary question with the rendered content. Record the answer or the specific missing evidence separately from visual fidelity. A held-out reference illustrates one possible composition.

Classify deviations by layer, impact, confidence, scope, provenance, and affected axis, facet, concept, UI domain, token, rule, or component. Propose the smallest corrective change. In explicitly authorized repair mode, limit the loop to one to three passes, patch only observed scoped findings, run target checks, and recapture affected evidence.

## Output

Produce `audit/plan.json`, adapter-generated evidence, canonical report JSON and Markdown, findings, coverage deltas, a revision proposal, and proposed calibration patches. Keep failures, incomplete evidence, unknowns, and calibration candidates distinct.

## Guardrails

- Do not claim rendered, responsive, keyboard, screen-reader, motion, platform, performance, or runtime validation unless executed.
- A code-level match does not prove perceptual fidelity or usability.
- Proposals are not failures until accepted as requirements.
- Preserve documented exceptions and source-routing limits.
- Do not mutate the implementation without separate repair authorization.
- Never mutate accepted Design DNA during repair.
- Missing configured routes, viewports, scenarios, directions, or flows produce `incomplete`.
- A passing mechanical layer never implies a passing perceptual or usage layer.
- A missing or ambiguous obligation binding is `unresolved` and keeps the affected layer `incomplete`; a justified exclusion is visible and is never a pass.
- Measurements are scoped by capture context. Ratios use numerator and denominator values from the same capture; missing or incompatible values are `incomplete`.
- A legacy evidence file cannot be promoted to Audit Contract 2.0; recapture through the current adapter after regenerating the plan.

## Regional evidence completeness

New plans require the regional `comparison` record documented in `../docs/audit-contract.md`: opened original/target images, reviewer identity and review mode, source and target regions, rule basis, measured evidence where available, perceptual observation and limitations. Missing regional evidence stays incomplete even when all technical checks pass. Use `capturePlaywrightPage` with defined font/data/chart readiness when the authorized provider is a project Playwright page. Capture around changed breakpoint thresholds; record actual user requests separately from model-selected exact values. A request to reduce a sidebar does not establish approval of a specific width. Preserve approved font substitutions and evaluate their dependent typography and density relations.

Bind capture evidence to the plan's resolved target identity. A different frontend
or installation/workspace root requires a new plan and capture, even when the
base URL is unchanged. Never relabel previous captures for the new target.
