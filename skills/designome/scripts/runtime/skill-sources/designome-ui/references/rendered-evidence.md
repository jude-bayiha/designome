# Rendered evidence

Every applicable quality-domain decision must be checked against the rendered
interface. Prefer the integrated browser when it provides the clearest visual,
DOM, and accessibility inspection. Use Playwright for reproducible interaction,
viewport, style, keyboard, focus, screenshot, and regression evidence. They are
complementary rather than interchangeable.

## Evidence row

Record the following for each applicable domain and affected screen:

- route or entry point;
- task and state;
- viewport and relevant theme or motion preference;
- browser or Playwright method;
- observation or measurement;
- defect and impact, when present;
- correction made;
- post-correction result and artifact path or assertion;
- anything not verified and why.

One browser session may support several evidence rows, but a generic screenshot
cannot prove keyboard behavior, DOM semantics, focus restoration, persistence,
or reduced-motion behavior.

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
- corrections were replayed in the browser;
- limitations are reported honestly.

A requested 9/10, 9.5/10, or 10/10 is a quality target, never a guaranteed
output. Do not assign the score when evidence is incomplete. When a lower score
is warranted and the remaining work is in scope, continue the correction loop
instead of hiding the gap.
