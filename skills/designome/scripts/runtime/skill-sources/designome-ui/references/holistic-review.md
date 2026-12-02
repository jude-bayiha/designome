# Holistic interface review

Run this review only after the domain passes and rendered correction loop. It
does not replace them.

## Scope and coverage

Name every affected screen, primary flow, state, viewport, theme, and data mode.
Inspect the complete scope in every domain. If the scope cannot be reviewed
credibly, narrow it to one complete primary flow and state exactly what remains
unreviewed.

For a product shell, verify that brand text has a functional role rather than
decorating empty space. For every dynamic collection, verify all six declared
cardinalities and confirm that the component family still follows the task as
the count changes. Sparse data is not a defect by itself; filler content and a
layout that fails when the backend grows are defects.

Record how many admitted reference views informed the Design DNA. One view can
define a useful grammar and must not be rejected merely for being alone, but it
cannot establish every unseen state, viewport, theme, or interaction. Mark that
evidence `constrained` and name the uncertainty. Two or three coherent views can
move confidence to `moderate` or `rich` when they actually expose repeated
patterns or variants. Never infer confidence from the count alone or promise a
score because more images were supplied.

Judge every route by its own primary question. Reject the repeated fallback of
“page title + metrics + full-width table + generic detail page” when the task
needs a different composition. On desktop, empty space may be intentionally calm
but cannot excuse missing task-relevant context such as the selected record,
next deadline, history, recovery action, or priority cue. Verify that signed-in
shells provide coherent account actions, sign-out, actionable notifications,
and theme control when the product supports them; do not add decorative status
copy merely to fill a top bar.

The owning procedures are:

1. accessibility;
2. layout and responsive structure;
3. writing and recovery;
4. typography;
5. color;
6. surfaces, controls, and icons;
7. interaction and motion;
8. mobile and adverse data;
9. framework and component-system integrity.

A domain is `Clear`, `Finding`, `Not applicable`, or `Not reviewed`. It can be
`Clear` only when the rendered evidence ledger identifies what was inspected.
The review is incomplete until the project-local ledger validator passes.

## Severity

- **High:** blocks or misleads a task, hides content or controls, risks data
  loss, prevents keyboard use, fails required contrast, leaves focus invisible,
  clips critical content, removes recovery, or creates a repeated systemic
  failure.
- **Medium:** materially harms comprehension, efficiency, adaptability, or
  consistency.
- **Low:** isolated polish with limited task impact.

Consolidate one root cause into one finding with every confirmed location. Rank
systemic and high-impact fixes before isolated polish.

## Fix preference

When several fixes work, prefer in order:

1. remove unnecessary UI or behavior;
2. use the native platform;
3. reuse the project's established primitive or token;
4. correct the existing value or state;
5. add a new abstraction only when the earlier choices cannot solve it.

## Final verdict

Produce one ranked table containing the visible problem, user impact, evidence,
affected locations, correction, and replay result. Then run the installed
Checklist Design review against the affected screen families and flows.

Before a 9/10 claim, inspect every supported theme on every affected screen,
the continuity from collection to detail and back, overlay origin and focus,
loading and failure recovery, the six collection cardinalities, and a real
screen-reader path when available. Mark unavailable assistive-technology or
physical-device checks incomplete instead of inferring them from markup or
emulation.

Approve a 9/10-or-better claim only when every scoped domain has rendered
evidence, all high-impact findings are resolved, ordinary and adverse states
pass, and unverified claims are clearly excluded. The score communicates the
evidenced result; it never substitutes for findings or guarantees perfection.

When no champion exists, an independent reviewer still judges the complete
rendered product against an absolute-excellence standard. Every dimension—
composition, product intelligence, visual finish, usability, and robustness—
must be excellent before the standalone gate passes. Bind product intelligence
to the target brief so the reviewer does not reward invented features. Return
repairable shortcomings to the current implementation, rerender, and review
again. A completed checklist or a large evidence count does not overrule a
weak holistic result.

When a champion exists, finish with an independent champion–challenger review.
Technical robustness cannot compensate for worse composition, product
intelligence, or visual finish. A challenger that does not surpass the champion
is not the final result. First separate fixable local defects from structural
rework and verification gaps. Keep the existing implementation and route local
defects back to its agent for a focused correction, rerender, and replay.
Missing sorting, small targets, contrast flashes, clipped text, focus loss, and
similar localized findings do not justify restarting the project. Record
`repair-required`, continue the same run, and compare again. Use terminal
`does-not-surpass` only after a documented attempt remains unresolved or a
concrete blocker prevents further in-scope work. The best accepted interface is
a moving floor, never a ceiling on ambition.

Compare quality within the target product's own tasks. Do not penalize a
challenger for lacking a champion-only feature that the target brief does not
require. Product-intelligence findings must cite the exact target requirement or
shared task they improve or violate. Keep useful champion-only capabilities as
proposals; never convert the comparison into feature parity or source-product
copying.
