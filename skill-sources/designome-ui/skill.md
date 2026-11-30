---
name: designome-ui
description: Build or revise a rendered product interface from installed Designome Design DNA, choose interaction components deliberately, and verify every affected screen in a real browser. Use for UI implementation, screen generation, component selection, responsive adaptation, or visual polish inside a project that contains .designome/design-dna.json.
---

# Designome UI

Produce task-appropriate screens from the installed visual grammar and verify the
rendered result. The source screenshots define grammar, not product features,
component counts, copy, or assets.

## Read before implementation

1. Read the repository instructions and the installed Designome brief named in
   them. Read the linked component, integration, evidence, and confidence
   documents needed for the affected screens.
2. Read [component selection](references/component-selection.md) before choosing
   a component whose interaction family is not already established.
3. Read [quality domains](references/quality-domains.md) before the first rendered
   implementation pass.
4. Read [rendered evidence](references/rendered-evidence.md) before browser
   verification.

## Define the screen before composing it

For every affected screen, write one sentence each for:

- the person and task;
- the primary question the screen must answer;
- the evidence or action that answers it;
- the states and viewports in scope.

Choose content and components from that task. Preserve evidenced relationships,
density, hierarchy, finish, and component morphology from the Design DNA.
Do not reproduce source-only features, widgets, column counts, card counts,
charts, chat panels, or navigation groups merely because they appear in a
reference.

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
browser. Source review alone cannot complete a rendered domain.

Use framework and component-library guidance when it matches the target. For
React, keep derived data out of redundant state, preserve stable list identity,
and avoid work that blocks interaction. Include realistic empty, loading, error,
long-content, zero, extreme-number, and localized-text states when the product
can reach them.

## Run the rendered-evidence loop

As soon as an affected screen is testable:

1. Open it in the integrated browser when available and inspect the visible
   result, accessibility tree, and DOM structure.
2. Use Playwright for repeatable viewport, computed-style, keyboard, focus,
   interaction, overflow, contrast-input, motion-preference, and screenshot
   evidence. If another browser facility provides stronger evidence for a
   particular check, use it and record why.
3. Link every domain decision to a route, state, viewport, observation or
   measurement, correction, and post-correction result.
4. Fix observed defects and recapture the affected evidence. Continue until the
   quality gate passes or report the concrete unresolved blocker.

Several domain checks may share one browser session. Merely listing a skill,
reading source, producing a screenshot, or passing functional tests is not
evidence that its UI guidance was applied.

## Final quality gate

Review every affected rendered screen and primary flow holistically, then run
the installed Checklist Design procedure. Keep Design DNA compliance, product
usability, and Checklist findings separate. Apply authorized corrections and
replay the relevant browser checks.

Target a 9/10 or better interface. Never manufacture that score. A 9/10 claim
requires all scoped screens and primary states to have rendered evidence, no
unresolved high-impact finding, no known task-blocking or misleading behavior,
and documented limitations. A lower result triggers another correction pass
when the remaining work is in scope. A numerical score never replaces findings
or evidence.

Record recurring, validated design corrections and their reason in the
project's established taste or design guidance. Keep one-off preferences and
unverified hypotheses out of durable rules.

## Deliver

Report:

- affected screens, states, flows, and viewports;
- component decisions and rejected alternatives;
- evidence and correction for every quality domain;
- build, lint, browser, keyboard, responsive, stress-data, and motion results;
- Design DNA audit and Checklist Design results;
- unresolved findings and everything not verified.
