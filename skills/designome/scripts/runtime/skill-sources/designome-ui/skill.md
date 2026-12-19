---
name: designome-ui
description: Build or revise a rendered product interface from installed Designome Design DNA, choose interaction components deliberately, and verify every affected screen in a real browser or native target. Use for UI implementation, screen generation, component selection, responsive adaptation, or visual polish inside a project that contains .designome/design-dna.json.
---

# Designome UI

Produce task-appropriate screens from the installed visual grammar and verify the
rendered result. The source screenshots define grammar, not product features,
component counts, copy, or assets.

One admitted reference view is sufficient to run the workflow, but it carries
more uncertainty than two or three coherent views. Never reject a legitimate
single-view project or pretend it proves unseen responsive, interaction, theme,
or state decisions. Record the admitted view count and its limitations. Treat
additional coherent views as richer evidence that increases the chance of a
faithful result, not as a guarantee of quality.

## Read before implementation

1. Read the repository instructions and the installed Designome brief named in
   them. Read the linked component, integration, evidence, and confidence
   documents needed for the affected screens.
2. Read [component selection](references/component-selection.md) before choosing
   a component whose interaction family is not already established.
3. Read [quality domains](references/quality-domains.md) before the first rendered
   implementation pass. It routes through the portable Designome summaries to
   pinned, licensed, project-local copies of the complete source methods; no
   globally installed UI skill is required.
4. Read [rendered evidence](references/rendered-evidence.md) before choosing the
   browser verification path.
5. For React Native, Expo, Flutter, SwiftUI, UIKit, Compose, or Android Views,
   read [native application validation](references/native-validation.md). A web
   render is supplemental evidence and never replaces a native target.
6. Read [the UI review evidence contract](references/evidence-contract.md)
   before the first implementation pass. Create its three ledgers immediately and
   update them during the work; reconstructing evidence from memory at the end
   is not acceptable.
7. Read [the holistic review](references/holistic-review.md) before deciding
   what a standalone product must prove. Passing technical checks or completing
   every method row cannot replace independent perceptual judgment.

## Plan the affected scope

Before coding, follow [impact and composition](references/impact.md). Inventory the
changed files, actual consumers and connected journeys. Run the installed
`scripts/plan-ui.mjs` against that inventory. In a Git project with a known
starting point, record `impact.baseCommit` for an automatic diff check.
Use its computed `patch`, `feature`
or `full` scope and expand it when dependencies are uncertain. Populate a 1.5.0
review ledger. Repeat planning whenever the diff widens. Even a local patch
requires the rendered checks and independent review below for its affected scope.

## Define the screen before composing it

For every affected screen, write one sentence each for:

- the person and task;
- the primary question the screen must answer;
- the evidence or action that answers it;
- the states and viewports in scope.

For each strategic or redesigned surface in the plan, explore two or three
structurally different compositions before implementation. Record their tradeoffs,
the chosen answer to the user's question, the distinguishing visual relationship
from the accepted DNA, and the reason for selection. Honor an explicitly fixed
layout. Revisit the decision against its final rendered evidence.

For every dynamic collection on those screens, also declare the comparison or
scanning task, the presentation chosen for that task, the expected growth
strategy, and the empty, single, few, typical, many, and extreme cardinalities
that will be rendered. Read [responsive and adverse-data testing](references/responsive-stress.md)
before implementing a collection. The current fixture count never decides the
component family by itself: a comparison task may still require a table when it
contains three records today, and a master-detail composition is justified only
when keeping a selected record beside its collection serves the task at every
expected scale.

Choose content and components from that task. Preserve evidenced relationships,
density, hierarchy, finish, and component morphology from the Design DNA.
Do not reproduce source-only features, widgets, column counts, card counts,
charts, chat panels, or navigation groups merely because they appear in a
reference.

Treat the application identity with the same discipline. A product lockup is
single-line by default. Add a secondary line only when it identifies a real
workspace, organization, environment, or account in the destination product;
never add a generic category label, slogan, or product description merely to
fill space under the name. Record the decision and rendered evidence in the UI
review ledger.

## Choose components deliberately

Classify each uncertain interaction before selecting a primitive. Record the
family, discriminating criteria, chosen component, rejected alternative, and
anti-pattern checked. Prefer an existing project component or configured
component library. In a shadcn project, inspect the installed registry context
and add the appropriate official primitive when authorized before creating a
custom substitute.

Use the lightest interaction that completes the task while preserving required
context. A detail opened from a comparison list normally keeps that list
available when the operator must compare or move between records. A blocking
dialog is appropriate only when progress genuinely waits for a focused decision.

## Implement through domain passes

Apply every domain in [quality domains](references/quality-domains.md) to every
affected screen. A domain may be `not applicable`, but it may not be silently
skipped. Inspect implementation context as needed, then verify the result in the
rendered application. Source review alone cannot complete a rendered domain.

For every selected method, open
[the method inventory](references/method-inventory.json), read every required
source file completely, and record its path, SHA-256, actual line count, and
complete read in `.designome/ui-review-ledger.json`. Read each routed reference
selected for the task and record why it was selected. Partial reading blocks
completion. The portable Designome summaries route the workflow and provide a
minimum legal fallback; they never impersonate a bundled full source. Every
method still needs its own applicability decision and evidence references.
For every required or selected source file, cite at least one exact requirement
and record its application to every scoped screen. Each application records a
screen-specific rendered finding, the requirement's effect on that screen, and,
for `verified-no-change`, a concrete reason that changing the implementation
would not improve the rendered result. Repeating a generic finding across
screens is not proof. A complete read without these screen-level application
records is an unproven read and blocks completion.

Use framework and component-library guidance when it matches the target. For
React, keep derived data out of redundant state, preserve stable list identity,
and avoid work that blocks interaction. Include realistic empty, loading, error,
long-content, zero, extreme-number, and localized-text states when the product
can reach them. A dynamic collection must additionally pass the cardinality
matrix recorded in the ledger; ordinary and adverse cases use the same data
boundary and component architecture.

## Run the rendered-evidence loop

As soon as an affected screen is testable:

1. Choose an authorized rendered-inspection path already available in the host.
   For web UI, use a built-in browser and DOM facility, the target project's
   Playwright setup, or equivalent browser automation. For native UI, use the
   strongest available host device facility or configured Maestro, Detox,
   Appium, or platform automation. Never require T3 Code, a named proprietary
   plugin, or a particular agent product.
2. Prefer the built-in browser when it provides the strongest visual, DOM, and
   accessibility inspection. Use Playwright or the equivalent available tool
   for repeatable viewport, computed-style, keyboard, focus, interaction,
   overflow, contrast-input, motion-preference, and screenshot evidence. Record
   the selected path and why; do not install a browser dependency without
   authorization.
3. For a native scope, create `.designome/native-validation.json`, open the
   actual application on every scoped platform, and validate it with the
   installed `scripts/validate-native-review.mjs`. Expo Web, responsive browser
   emulation, unit tests, and a successful native bundle do not count as opening
   the native application. If no target exists, record
   `target-validation-required`; do not claim completion or 9/10.
4. Link every domain decision to a route, state, viewport, observation or
   measurement, correction, and post-correction result.
5. Fix observed defects and recapture the affected evidence. Continue until the
   quality gate passes or report the concrete unresolved blocker.

Before exercising a consequential flow, derive the expected outcome from the
destination brief and controlled data. Plan `verification.businessChecks` with
the audit workflow. Trace the selected record through filters, linked details
and return navigation. Verify global actions have an unambiguous scope, totals
agree between views, transitions are allowed and failed writes preserve input.
Record the actual IDs and amounts. Replay the same case after a correction.
Missing observations leave the affected flow incomplete.

Record every pass in `.designome/ui-review-ledger.json`. Record every material
component choice in `.designome/component-provenance.json`, including the actual
configured-library search before a custom exception. Validate all three records with
the installed `scripts/validate-ui-review.mjs` before delivery. Review the
conversation with `learn-taste` after every generated or materially revised UI
and record the result in `.designome/taste-ledger.json`, including an explicit
no-confirmed-corrections result when appropriate. A missing or
failing record blocks a completion or 9/10 claim.

Several domain checks may share one browser session. Merely listing a skill,
reading source, producing a screenshot, or passing functional tests is not
evidence that its UI guidance was applied. When no authorized rendered path is
available, mark the rendered domains incomplete and do not claim a 9/10 result.

## Final quality gate

Review every affected rendered screen and primary flow holistically, then run
the installed Checklist Design procedure. Keep Design DNA compliance, product
usability, and Checklist findings separate. Apply authorized corrections and
replay the relevant browser checks.

When no accepted champion exists, do not waive comparison quality as
`not-compared`. Run an independent standalone review against the absolute
excellence standard on composition, product intelligence, visual finish,
usability, and robustness. Product-intelligence judgments cite the target brief,
not an invented feature. Every dimension must be `excellent` before the
standalone quality gate passes. A repairable dimension continues the current
implementation as `repair-required`; an unverified dimension remains
`incomplete`.

When an accepted earlier interface exists, keep it as the champion. The
generator may remain blind when the benchmark requires it, but an independent
reviewer must compare the challenger afterward on composition, product
intelligence, visual finish, usability, and robustness. The champion is the
minimum acceptable result, not the target ceiling. A regression or incomplete
dimension blocks delivery even when technical checks pass, but it does not
discard the implementation. Classify each finding as a local repair,
structural rework, or verification gap. Local repairs such as a missing sort,
undersized target, contrast defect, theme flash, or clipped label must return
to the current implementation agent and worktree for correction, rerendering,
and focused replay. Do not restart the application or end the run for a
fixable local defect.

Record `repair-required` while any corrective action is pending. The validator
uses exit code 3 for that state: continue the same run, apply the correction,
update the evidence, and compare again. Reserve terminal `does-not-surpass` for
an unresolved result after at least one documented correction attempt or a
concrete blocker outside the authorized scope. A comparison failure is never,
by itself, permission to regenerate from zero.

Target a 9/10 or better interface. Aim for an honestly evidenced 9.5/10-level
result without treating the number as a contractual guarantee. Never
manufacture that score. A 9/10 claim
requires all scoped screens and primary states to have rendered evidence, no
unresolved high-impact finding, no known task-blocking or misleading behavior,
and documented limitations. A lower result triggers another correction pass
when the remaining work is in scope. A numerical score never replaces findings
or evidence.

Run the taste-learning pass by default. Record recurring, validated design
corrections and their reason in the project's established taste or design
guidance. Keep one-off preferences and unverified hypotheses out of durable
rules, and never mark the pass not applicable merely because the agent did not
notice a preference.

Run the project-local UI evidence validator after the final rerender and after
any later correction that changes an affected screen. Do not waive a failure in
prose; fix the evidence or report the workflow incomplete.

## Deliver

Report:

- affected screens, states, flows, and viewports;
- component decisions and rejected alternatives;
- evidence and correction for every quality domain;
- build, lint, browser, keyboard, responsive, stress-data, and motion results;
- native target, device matrix, accessibility-tree, keyboard, orientation,
  font-scale, and screen-reader results when native validation applies;
- Design DNA audit and Checklist Design results;
- unresolved findings and everything not verified.
