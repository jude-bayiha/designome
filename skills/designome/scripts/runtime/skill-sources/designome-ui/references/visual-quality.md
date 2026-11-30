# Visual and content quality

Apply all six passes below to every affected screen. Keep the installed Design
DNA and the project's established component system authoritative for visual
choices. The defaults below are diagnostic starting points, not permission to
replace an evidenced grammar.

## Layout

1. State the screen's primary question and rank content by how directly it
   answers that question.
2. Group with proximity first, surface changes second, and separators only when
   spacing cannot carry the relationship. Make between-group space visibly
   larger than within-group space.
3. Establish a small set of shared alignment edges across titles, controls,
   tables, panels, and data values. Avoid arbitrary nested offsets.
4. Keep one dominant action per task region. Put routine secondary actions near
   the object they affect; move a large secondary set into a clearly labelled
   menu without hiding critical actions.
5. Keep visual order equal to DOM order. Use logical properties for directional
   spacing and alignment. Mirror reading-direction affordances without mirroring
   physical or universal symbols.
6. Derive breakpoints from content failure. Prefer component-level adaptation
   when the same component appears in several containers.
7. Give long text and tables a shrinkable track (`min-width: 0` or
   `minmax(0, 1fr)`). Use `100dvh` for app shells when the visible viewport must
   track browser chrome, not `100vw` or an inflexible `100vh` layout.
8. Keep controls distinct from static content and critical actions away from
   clipping, fixed-height text boxes, scroll traps, and unsupported hover-only
   disclosure.

Verify the real container width, the narrowest supported viewport, 320 CSS
pixels when relevant, 200% zoom, long translated labels, RTL, and the widest
supported layout. Record every overflow, overlap, broken grouping, hidden cue,
or unreachable action.

## Typography

The person's request and the installed Design DNA remain authoritative. When
both leave the font family and application base size unknown, use locally loaded
Rethink Sans Variable as the proposed product fallback and set the application
UI base to `0.9375rem` (15 CSS pixels at the standard browser root). Install the
face through the project's package manager or approved font pipeline rather
than assuming a remote CDN is available. Do not apply this fallback to a serif,
monospace, or other character evidenced by the DNA. Verify the computed family
and size in the rendered browser. Keep mobile form controls at 16 CSS pixels or
an equivalent accessible treatment so iOS does not zoom the page.

1. Use a compact semantic type scale. Each role owns size, line height, weight,
   case, and measure; do not style isolated tags until the hierarchy emerges.
2. Load the faces and weights the interface actually uses. Check the computed
   font rather than assuming the requested font loaded.
3. Keep heading levels visually descending. Use unitless line heights; wrapped
   body copy normally needs a more generous line height than single-line UI.
4. Keep long-form reading lines roughly 60–75 characters unless the product's
   evidenced editorial grammar says otherwise.
5. Use `tabular-nums` for changing values, amounts, timers, counters, and
   numeric comparison columns. Format locale-sensitive values with `Intl`.
6. Balance short headings, use pretty wrapping for prose, and provide break
   opportunities for URLs, identifiers, and translated compounds.
7. Any truncation must have a path to the complete value. Never truncate an
   amount, date, or value the task requires people to compare.
8. Keep mobile input text at 16 CSS pixels or apply an equivalent accessible
   solution; never disable zoom to avoid iOS input zoom.

Inspect computed font family, weight, size, line height, wrapping, truncation,
numeric alignment, and font loading in the browser with realistic content.

## Color

1. Reuse the project's notation and semantic tokens. Components consume role
   tokens, not raw hue primitives or values borrowed from unrelated roles.
2. Build only ramps the rendered product uses. One accent, a neutral ramp, and
   necessary status colors are normally enough; an extra hue needs a distinct
   information role.
3. Use one color for one meaning and pair state color with text, icon, shape, or
   position. Color never carries meaning alone.
4. Give only the dominant action in a peer group the filled emphasis treatment,
   unless several colored surfaces encode distinct data states rather than
   action priority.
5. Measure the foreground against the background that actually renders behind
   it, including transparency, images, themes, hover, disabled, focus, and
   selected states. Never report an estimated contrast ratio.
6. Validate both themes when the product supports them. A dark theme is not a
   mechanically reversed light palette.

Use WCAG 2.2 AA thresholds appropriate to the rendered role: normally 4.5:1 for
text, 3:1 for qualifying large text, and 3:1 for meaningful control boundaries
and graphics. Record the measured pair and threshold.

## Surfaces, controls, and icons

1. Preserve the Design DNA's surface hierarchy. A section does not become a
   card merely because it contains content. Use page structure, whitespace,
   restrained tints, borders, and elevation intentionally.
2. Keep nested radii optically concentric. The outer radius accounts for the
   inset and border when the two layers visibly belong together.
3. Use shadows for elevation and borders for structure. Inputs, dividers,
   tables, selected states, and forced-colors support may still require borders.
4. Use one coherent icon family per surface. Match stroke and optical size to
   adjacent text, keep fixed icon boxes from shrinking, and use `currentColor`
   for states instead of separate assets.
5. Give every interactive control visible rest, hover when supported, pressed,
   focus, selected, loading, disabled, success, and error behavior as applicable.
6. Gate hover-only styling behind hover and fine-pointer capability. Contain
   overscroll inside menus, dialogs, drawers, and side panels.
7. Inspect icon exports and the configured project library before choosing a
   substitute. A missing or invisible icon is a release-blocking defect, not
   cosmetic polish.

Review at intended scale and zoom in both themes. Check optical centering,
surface separation, border noise, icon visibility, control states, and whether
the complete page feels anchored rather than assembled from generic boxes.

## Interface writing

1. Inventory the product's nouns, action verbs, capitalization, and translation
   mechanism before adding copy. Use one term for one object and one verb for
   one action across the flow.
2. Use concise, plain language. Buttons start with the action; links name their
   destination; settings labels describe the enabled state.
3. Build translatable messages as whole strings with placeholders and locale
   plural rules. Do not concatenate sentence fragments.
4. Errors state what failed and how to recover, beside the relevant control.
   Known constraints appear as helper text before failure.
5. Empty states explain the state and give the next action. Filtered empty
   states name the active query or filter and provide a direct reset.
6. Prefer undo for routine reversible actions. Confirm destructive, costly,
   privacy-sensitive, financial, or broadly propagating actions with explicit
   consequence and verb-plus-object actions.
7. Keep serious states calm and literal. Avoid jokes, exclamation marks, vague
   “something went wrong” messages, and ambiguous “OK/Yes/No” actions.

Exercise labels, errors, success, empty, destructive, loading, and recovery
states in the rendered interface. Verify accessible names contain visible label
text and the next action remains clear.

## Accessibility

1. Use native elements first: buttons for actions, links with `href` for
   navigation, labelled inputs for data entry, and semantic tables for tabular
   comparison. Add ARIA only when native semantics cannot express the pattern.
2. Complete every primary flow with keyboard alone. Verify logical Tab order,
   visible `:focus-visible`, composite-widget key behavior, Escape handling,
   focus entry, focus trapping when truly modal, and restoration to the trigger.
3. Give every control an accessible name, role, and state. Icon-only actions
   name the action, not the glyph. Never hide a focusable subtree from assistive
   technology.
4. Keep targets at least 24×24 CSS pixels under WCAG 2.2 AA unless an exception
   applies; aim larger for touch where density permits. Expanded hit regions may
   not overlap.
5. Keep submit available and announce field errors with `aria-invalid` and
   bound descriptions. Use a stable polite status region for non-urgent updates
   and alerts only for urgent untied errors.
6. Pair color with a second cue, provide purpose-based alternative text, expose
   one primary main landmark, and offer a skip link when repeated chrome comes
   first.
7. Preserve zoom and reflow at 200% and 320 CSS pixels. Never disable browser
   zoom. Focused content must remain visible around sticky chrome.
8. Respect reduced motion, give timed or auto-updating content controls where
   required, and provide a non-drag path for drag interactions.

Inspect the accessibility tree and computed accessible names. Run a complete
keyboard walk, zoom/reflow checks, reduced-motion checks, and automated checks
where available. Report unsupported screen-reader or device verification as
not verified rather than inferred success.
