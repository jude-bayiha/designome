# Rendered evidence

Every applicable quality-domain decision must be checked against the rendered
interface. This workflow is host-neutral and never requires T3 Code or another
named agent product. For web UI, choose an authorized built-in browser or DOM
facility when it offers the strongest inspection, the target project's existing
Playwright setup, or equivalent browser automation. For native UI, follow
[native application validation](native-validation.md) and choose an authorized
device facility or configured native automation harness. Use the available
repeatable path for interaction, viewport, semantics, keyboard, focus,
screenshot, and regression evidence. Record the chosen facility and why. Do not
install dependencies, SDKs, or devices without authorization.

When both a built-in browser and Playwright are available, use their strengths
together: direct visual, DOM, accessibility, and console inspection in the
built-in browser; repeatable scenarios and assertions in Playwright. When
neither is available, mark rendered checks incomplete rather than substituting
source inspection or guaranteeing a score. A browser render never substitutes
for a native target.

Create `.designome/ui-review-ledger.json` and
`.designome/component-provenance.json`, plus `.designome/taste-ledger.json`,
before the first rendered pass. Follow
[the evidence contract](evidence-contract.md). Keep the records synchronized
with the work instead of writing a retrospective claim after implementation.
Create `.designome/native-validation.json` at the same time when a native
runtime is in scope.

## Evidence row

Record the following for each applicable domain and affected screen:

- route or entry point;
- task and state;
- viewport and relevant theme or motion preference;
- rendered-inspection and automation method;
- observation or measurement;
- defect and impact, when present;
- correction made;
- post-correction result and artifact path or assertion;
- anything not verified and why.

One browser or native-device session may support several evidence rows, but a
generic screenshot cannot prove keyboard behavior, DOM or native semantics,
focus restoration, persistence, or reduced-motion behavior.

Each applicable method application must also state what was actually visible on
that screen and how the cited requirement changed or validated it. A
`verified-no-change` result explains why the rendered result already satisfies
the requirement. Do not duplicate the same sentence across routes: substantially
reused, screen-agnostic observations are treated as missing proof.

## Minimum scenario set

For each affected primary flow, verify at least:

1. ready state at the intended desktop width;
2. the most constrained supported width;
3. primary action completion and feedback;
4. keyboard traversal and visible focus;
5. empty, loading, error, and recovery states when reachable;
6. long or extreme content and localized text;
7. opening and closing every new overlay, including focus restoration;
8. back navigation and state preservation where the workflow depends on them;
9. reduced motion when animation is present;
10. console and page errors.

Add product-specific cases for destructive actions, permissions, real-time
updates, charts, uploads, financial decisions, or sensitive data.

## Quality gate

A screen does not pass merely because it builds, tests functionally, resembles
a screenshot, or uses the requested component library. It passes only when:

- every scoped domain has evidence or an explicit not-applicable reason;
- primary tasks complete without misleading, blocking, or inaccessible states;
- no unresolved high-impact visual or interaction defect remains;
- responsive and stress-data checks do not break the information hierarchy;
- corrections were replayed in the rendered target;
- limitations are reported honestly.

When there is no accepted champion, run a separate independent perceptual pass
over the same evidence. Judge composition, product intelligence, visual finish,
usability, and robustness against absolute excellence. Functional success and
ledger completeness cannot compensate for a generic, poorly composed, or
visually unfinished whole. Record a repair and rerender instead of awarding a
pass from method counts.

Before delivery, run the installed `scripts/validate-ui-review.mjs` against the
project. It verifies complete method reads, exact source requirements applied
per screen, source hashes, evidence links, rendered before/after artifacts,
replay results, component provenance, taste review, and any champion comparison. A
failed validator is a failed quality gate.

A requested 9/10, 9.5/10, or 10/10 is a quality target, never a guaranteed
output. Do not assign the score when evidence is incomplete. When a lower score
is warranted and the remaining work is in scope, continue the correction loop
instead of hiding the gap.

A single admitted source view is a valid starting point, not proof of unseen
states. Record the view count and uncertainty. Additional coherent views usually
provide more evidence about hierarchy, repeated components, responsive choices,
and state variation, which raises the odds of a faithful result without turning
quality into a guarantee.
