# Responsive, mobile, and adverse-data testing

Every affected screen is tested with realistic hostile content and constrained
viewports. The objective is not to invent absurd strings; it is to reveal
assumptions hidden by kind demo data.

## Map the rendered data surface

List every rendered field and its source, type, backend or schema limit,
optional status, formatting rule, and display priority. Include header counts,
status labels, relative time, tooltip content, images, collection length, and
actions whose label contains data.

Build fixtures through the same data boundary as normal data. Never edit markup
or CSS merely to manufacture a failure.

## Required states

Use realistic examples for all applicable cases:

- long, short, missing, whitespace-only, accented, CJK, RTL, emoji, and
  translated names and labels;
- long emails, URLs, identifiers, file names, and unbreakable compounds;
- zero, one, negative, extreme, null, invalid, and live-changing numbers;
- empty, one-item, page-boundary, large, duplicated, and partially populated
  collections;
- loading, error, permission-limited, every-status-at-once, stale, and retry
  states;
- missing, broken, panoramic, tall, transparent, and slow media;
- now, distant, future, timezone-boundary, and zero timestamps.

Format locale-sensitive values with platform internationalization APIs. Preserve
full comparison values. Decide wrap, end truncation, middle truncation, clamp,
or no truncation per field and provide a path to any hidden content.

## Required environments

Render the component at its real container width, the narrowest supported
viewport, the widest supported viewport, and 200% zoom. Also inspect dark theme,
RTL, reduced motion, keyboard, coarse pointer, and touch behavior where the
product supports them.

For mobile-facing web UI, verify:

- hover states do not latch after tapping;
- tap feedback is immediate and the browser tap flash does not fight it;
- app shells use dynamic viewport units where appropriate;
- inputs do not trigger unwanted page zoom;
- inner scroll areas contain overscroll and critical actions survive the
  software keyboard;
- safe areas require `viewport-fit=cover` before their insets can work;
- controls do not select text or open a callout on long press while content
  remains selectable;
- gestures declare the axis the browser retains;
- theme and status-bar colors match each supported appearance.

Device emulation verifies responsive structure, not native touch feel, browser
chrome, rubber-banding, safe areas, or software-keyboard behavior. Use physical
hardware for those claims or mark them not verified.

## Failure ledger

Record each break with severity, field, fixture, viewport/state, visible effect,
root cause, correction, and replay evidence. Common causes include shrinking
fixed icons, missing `min-width: 0`, absent break opportunities, wrapped badges,
fixed-height text containers, missing media fallbacks, raw number formatting,
hard-coded plurals, and unbounded collection rendering.

After correcting a break, replay both adverse and ordinary data. A stress fix
that damages the normal state does not pass.
