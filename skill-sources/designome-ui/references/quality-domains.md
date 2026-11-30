# Quality domains

Apply every domain below to every affected screen. Mark a domain `not
applicable` only with a concrete reason. Reading a guide or inspecting source
code is preparation, not completion; each applicable domain needs rendered
evidence.

This one workflow consolidates the required methods normally routed through
`better-layout`, `better-typography`, `better-colors`, `better-ui`,
`better-writing`, `better-accessibility`, `emil-design-eng`, `better-motion`,
`review-animations`, `mobile-native`, `break-ui`,
`frontend-testing-debugging`, `shadcn`, `react-best-practices`,
`better-interface`, and `learn-taste`. When those skills are installed and
applicable, use their detailed procedure inside the corresponding pass. Their
names or source review never count as completion: the evidence table below is
still required.

| Domain                 | Required decisions                                                                         | Rendered verification                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Information and layout | Primary question, reading order, grouping, density, alignment, responsive structure        | Inspect hierarchy, gutters, edge collisions, overflow, translations, and compact reflow                |
| Typography             | Type roles, size and weight contrast, line length, wrapping, numeric treatment             | Inspect actual font loading, line boxes, truncation, long labels, and tabular numbers                  |
| Color                  | Semantic tokens, contrast, status redundancy, light and dark behavior when supported       | Measure contrast where possible and inspect states, disabled content, charts, badges, and themes       |
| UI finish              | Surface hierarchy, borders, radii, shadows, icon family, optical alignment, control states | Inspect at intended scale and zoom; verify icons, focus, hover, pressed, selected, and disabled states |
| Writing                | Labels, instructions, errors, empty states, confirmations, voice                           | Exercise success, empty, invalid, risky, and recovery states; confirm the next action is clear         |
| Accessibility          | Landmarks, names, semantics, keyboard order, focus, announcements, zoom, reduced motion    | Use the accessibility tree and keyboard; test focus entry/restoration, 200% zoom, and status updates   |
| Interaction            | Task completion, component choice, feedback, undo or recovery, state persistence           | Complete the primary flow, reload when persistence matters, go back, cancel, retry, and recover        |
| Motion                 | Purpose, trigger, duration, easing, origin, interruption, reduced-motion fallback          | Observe enters, exits, swaps, overlays, and reduced-motion behavior; remove ornamental delay           |
| Mobile and touch       | Viewport, safe areas, target sizes, virtual keyboard, touch scrolling, browser chrome      | Test narrow widths and touch assumptions; inspect fixed areas, inputs, sheets, and horizontal content  |
| Stress data            | Empty, loading, error, long, missing, zero, extreme, localized, non-Latin, and emoji data  | Render reachable worst cases and fix clipping, overlap, ambiguity, and broken alignment                |
| Implementation         | Component-library reuse, framework correctness, performance, stable identity               | Inspect DOM structure, console, hydration, interaction latency, and component-library provenance       |

When the target uses React, shadcn/ui, or another established component system,
apply its relevant implementation guidance during the corresponding pass. Do
not restyle a library component blindly: preserve its semantics and behavior,
then adapt its tokens and composition to the installed Design DNA.

## Pass order

1. Establish task, content, information architecture, and component decisions.
2. Make layout, typography, color, and surface hierarchy coherent.
3. Complete interaction, writing, states, accessibility, and recovery.
4. Add only purposeful motion and mobile adaptations.
5. Stress the implementation with adverse data and viewports.
6. Review the complete screen and primary flow holistically using the
   `better-interface` method, then run the installed Checklist Design review.
7. Record recurring, validated corrections with the `learn-taste` method.

Do not polish a structurally wrong screen. Do not declare the screen complete
after isolated domain fixes if the whole still feels fragmented, weightless,
over-carded, cramped, generic, or inconsistent with the Design DNA.

## Holistic review questions

- Can the intended person identify the screen's purpose and next action quickly?
- Does the important content have enough visual weight without becoming a wall
  of disconnected cards?
- Are components anchored to the page structure rather than floating as generic
  boxes?
- Are dense areas intentionally dense and spacious areas intentionally calm?
- Does every icon remain visible, aligned, recognizable, and supported by text
  when meaning is not universal?
- Are secondary screens, overlays, empty states, errors, and narrow layouts part
  of the same visual system?
- Did the implementation adapt the source grammar to the product instead of
  copying source-only features or discarding useful grammar?
