# Interaction craft and motion

Interaction quality is the combination of correct pattern choice, immediate
feedback, safe recovery, coherent component states, and motion that preserves
orientation without slowing routine work.

Read [component selection](component-selection.md) first whenever the carrier of
an action or detail is not already established.

## Deep design-engineering pass

Treat this pass as required for any interactive screen. Before changing it,
read this complete reference and record the source hash and line count in the UI
review ledger. Capture the rendered starting state, then inspect the real DOM,
computed styles, and interactions. Source code or a screenshot alone cannot
complete this pass.

Exercise every in-scope hover, pressed, focus, selected, pending, disabled,
success, error, and recovery state. For overlays, inspect trigger anchoring,
transform origin, focus entry, escape or close, focus restoration, rapid reopen,
and interruption. For tooltips, inspect delay, dismissal, keyboard and touch
access. For reversible state changes, reverse them rapidly and verify that
feedback never waits for animation to finish.

Record a before/after row for each correction. A row with no correction still
needs a concrete rendered observation, DOM or style check, interaction result,
and rerendered final evidence. When motion exists, run the animation review
after this pass and test reduced motion. Motion not established by the source
remains a proposed destination decision; never relabel it as observed Design
DNA.

Present review findings as one Markdown table with `Before`, `After`, and `Why`
columns. Include exact properties, states, timings, origins, or interaction
behavior rather than vague polish language. Keep the machine-readable evidence
row linked to the same correction.

## Interaction pass

1. Exercise the task from entry to completion, cancellation, failure, retry,
   back navigation, and re-entry. Preserve filters, selected records, scroll
   position, and safe unfinished work when the product model requires it.
2. Put actions close to the object they affect. Keep primary actions visible and
   use overflow only for genuinely secondary actions.
3. Prefer preview, undo, cancellation, and reversible actions. Add confirmation
   only when consequence or irreversibility justifies interruption.
4. Give every asynchronous action immediate pending feedback, prevent duplicate
   submission, preserve input on failure, and leave a clear recovery action.
5. Define default, hover where supported, pressed, focus, loading, disabled,
   selected, success, empty, and error states for every new or changed
   interactive component.
6. Keep one component family coherent across the product. Overlay surfaces share
   their surface, border, radius, header structure, close affordance, and action
   order; only modality, anchoring, size, and task-specific anatomy change.

## Decide whether motion belongs

Motion needs one defensible purpose: spatial continuity, state indication,
explanation, feedback, or softening an otherwise jarring change.

- High-frequency and keyboard-initiated actions normally update instantly.
- Frequently repeated hover, row, tab-content, and typing feedback is instant or
  limited to a short color/opacity transition.
- Occasional drawers, dialogs, menus, and state changes may animate.
- Rare onboarding or celebratory moments may carry more expression when the
  product tone supports it.

Deleting an animation is a valid quality improvement. Motion can never be the
only carrier of state.

## Motion construction

1. Reuse project tokens and motion conventions when they are coherent. Otherwise
   choose exact properties, duration, easing, distance, and origin deliberately.
2. Use transitions or interruptible springs for reversible interaction. Reserve
   keyframes for one-way sequences.
3. Entrances respond immediately with a strong ease-out; on-screen movement may
   use ease-in-out; constant motion uses linear. Avoid ease-in for UI feedback.
4. Keep ordinary UI under roughly 300 ms. Small controls and tooltips are
   faster; drawers, dialogs, sheets, and deliberate gestures may take longer.
   Exits are normally shorter and travel less than entrances.
5. Animate transform and opacity when possible. Name exact transition
   properties; never use `transition: all`. Measured height, clip paths, and
   explicitly justified layout animation are exceptions.
6. Popovers, menus, and tooltips transform from their trigger. Centered dialogs
   remain centered. Never enter from `scale(0)`.
7. Press feedback is subtle and fast, using the project's established scale or
   approximately 0.96–0.97 when no value exists. Disabled controls do not press.
8. Gate movement, blur, and travel behind the user's motion preference. The
   reduced-motion form retains necessary opacity or color feedback without
   positional movement.
9. Gate hover motion behind hover and fine-pointer capability. Touch receives a
   pressed state instead of a latched hover state.
10. Use springs for interruptible physical gestures, not for color or opacity.
    Avoid bounce in routine professional UI.

## Rendered review

For every changed animation:

- state why it animates and how frequently it appears;
- trigger it normally and rapidly reverse or interrupt it;
- inspect its origin, timing, exit, focus, pointer, and reduced-motion variant;
- replay it slowed down or in the browser animation inspector;
- look for frame drops, layout work, delayed feedback, overlapping states, and
  interaction blocked until the animation ends;
- test touch gestures on real hardware when they matter, or mark them not
  verified.

Record the replay and its non-regression command in
`.designome/ui-review-ledger.json`. The ledger validator rejects a selected
design-engineering method without a complete read, DOM evidence, interaction
evidence, before and after artifacts, and a passing replay.

Block release for unjustified high-frequency motion, missing reduced-motion
handling, a trigger-anchored overlay moving from the wrong origin, inaccessible
hover-only behavior, uninterruptible rapid state changes, or an easy-to-fix
layout animation causing visible frame loss.
