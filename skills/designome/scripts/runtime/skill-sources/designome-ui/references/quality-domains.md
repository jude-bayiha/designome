# Quality domains

Apply every domain below to every affected screen. Mark a domain `not
applicable` only with a concrete reason. Reading a guide or inspecting source
code is preparation, not completion; each applicable domain needs rendered
evidence.

This one workflow embeds pinned, licensed copies of the required methods routed
through
`better-layout`, `better-typography`, `better-colors`, `better-ui`,
`better-writing`, `better-accessibility`, `emil-design-eng`, `better-motion`,
`review-animations`, `mobile-native`, `break-ui`,
`frontend-testing-debugging`, `shadcn`, `react-best-practices`,
`better-interface`, and `learn-taste`. Open
[the method inventory](method-inventory.json), then read every required file for
an applicable method before its pass. Read and record any routed file selected
for the task. External or global copies are not required. A method name or
source review never counts as completion: rendered evidence is still required.
Every method below appears exactly once in the UI review ledger with either a
complete-read source and rendered evidence or a concrete not-applicable reason.
For every source file read, the ledger also cites an exact line range and
requirement, records its decision for every scoped screen, and links the
rendered and implementation evidence. The project-local validator rejects
silent omissions, partial reads, uncited source files, generic proof, and
claims whose evidence belongs to another screen. It also rejects a
`verified-no-change` claim without a concrete rendered justification and
substantially reused observations that merely fill every screen row with the
same template.

- [Visual and content quality](visual-quality.md): layout, typography, color,
  surface and icon polish, writing, and accessibility.
- [Interaction craft and motion](interaction-motion.md): task completion,
  component states, feedback, recovery, motion construction, and review.
- [Responsive and adverse-data testing](responsive-stress.md): mobile platform
  behavior, viewports, real-device limits, and realistic hostile content.
- [Native application validation](native-validation.md): capability-driven
  simulator, emulator, or physical-device inspection for native runtimes.
- [Component-system and framework quality](implementation-quality.md): existing
  design systems, shadcn, React, and Next.js.
- [Holistic interface review](holistic-review.md): consolidated ranking and the
  evidence threshold for a 9/10 claim.
- [Learning validated project taste](taste-learning.md): durable corrections
  that require user confirmation.
- [Method provenance](source-provenance.md): the pinned full sources, reading
  policy, attribution, and portable fallback rules.
- [UI review evidence contract](evidence-contract.md): deterministic ledgers,
  component provenance, and the portable validation command.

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
6. Review the complete screen and primary flow with
   [the embedded holistic method](holistic-review.md), then run the installed
   Checklist Design review.
7. Always run [the embedded taste-learning method](taste-learning.md). Persist
   recurring validated corrections, or record explicitly that no confirmed
   correction was found.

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
