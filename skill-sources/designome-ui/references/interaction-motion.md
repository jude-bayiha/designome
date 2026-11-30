# Interaction craft and motion

Interaction quality is the combination of correct pattern choice, immediate
feedback, safe recovery, coherent component states, and motion that preserves
orientation without slowing routine work.

Read [component selection](component-selection.md) first whenever the carrier of
an action or detail is not already established.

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

Block release for unjustified high-frequency motion, missing reduced-motion
handling, a trigger-anchored overlay moving from the wrong origin, inaccessible
hover-only behavior, uninterruptible rapid state changes, or an easy-to-fix
layout animation causing visible frame loss.
