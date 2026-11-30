# Component selection

Choose a component from the user's task and interaction constraints, not from
visual resemblance alone. Record one decision for every uncertain or materially
important interaction.

## Decision record

| Field                | Required content                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------- |
| Task                 | What the person is trying to accomplish now                                                         |
| Family               | Navigation, disclosure, selection, editing, feedback, loading, data display, or overlay             |
| Constraints          | Context retention, option count, search need, comparison need, consequence, frequency, and viewport |
| Choice               | One component or composed pattern                                                                   |
| Rejected alternative | The nearest plausible alternative and why it is worse here                                          |
| Anti-pattern         | The failure mode checked in the rendered result                                                     |
| Evidence             | Route, state, viewport, and browser observation                                                     |

## Selection rules

- Use inline disclosure for short supporting content that belongs to the
  current reading flow. Use tabs only for peer sections that people switch
  between repeatedly. Use a separate page when the task has its own identity,
  URL, deep content, or navigation history.
- Use a table when people compare records across stable attributes. Use a data
  grid only when cell-level interaction, keyboard navigation, column control,
  or large-data behavior justifies it. Use a list for scanning identity and a
  small number of attributes. Use cards when each item has a distinct visual
  summary; do not turn a dense comparison task into a wall of cards.
- Choose that family from the task and expected data behavior, never from the
  number of demo rows visible today. A table with three current records remains
  a table when people compare stable attributes and the backend can grow. Do
  not replace it with cards or master-detail merely to occupy whitespace.
  Master-detail is appropriate only when keeping one selected record beside its
  collection materially improves repeated inspection or action. State how the
  same composition handles empty, single, few, typical, many, and extreme data.
- Use a tooltip only for brief, non-essential clarification. Use a popover for
  interactive or structured contextual content. Use hover-only disclosure only
  when the same information and action remain available to keyboard and touch
  users.
- Use a menu for compact, contextual actions. Use navigation for destinations.
  Never hide a primary action inside an overflow menu merely to make a header
  look cleaner.
- Use a select for a bounded set of familiar choices. Use a combobox when
  search or free input is part of the task. Use a command palette for broad,
  cross-product navigation or action search, not as a fashionable replacement
  for ordinary form controls.
- Use a side panel when a person must keep the originating collection or
  evidence visible. Use a drawer or bottom sheet when temporary work must fit a
  constrained viewport. Use a dialog only for a focused decision that blocks
  progress. Use a full page for deep, linkable, multi-step work.
- Use a toast for transient confirmation that needs no response. Use an inline
  alert when the message belongs to a particular area. Require explicit
  confirmation for irreversible or materially risky actions, and state the
  consequence in the confirmation.
- Use a skeleton when the final layout is predictable and loading is noticeable.
  Use a spinner for short indeterminate waits or compact controls. Preserve
  layout and announce meaningful asynchronous state changes.

Prefer the lightest pattern that preserves the context, comparison, safety, and
accessibility the task requires. Existing project components and the configured
component library take precedence over a custom reimplementation when they can
meet the Design DNA and task requirements.

Apply the provenance sequence mechanically for every material need: inspect
existing project components; search the configured library or registry; add the
official component when available and authorized; otherwise compose official
primitives; create custom UI only as a documented exception. Record the search
command or facility, result, final import, DOM check, and rendered evidence in
`.designome/component-provenance.json`. This applies to shadcn and to any other
component library selected by the project.

For recurring work, preserve safe re-entry context such as filters, scroll
position, selected record, and unfinished input when the product model permits
it. Define default, hover or pressed where applicable, focus, loading, disabled,
success, empty, and error states for every interactive component.

## Shell and product identity

Keep a product lockup to its mark and product name by default. A second line is
allowed only when it names a real workspace, organization, environment, or
account that changes or disambiguates the operator's current scope. When that
scope can change, expose the appropriate switch or destination instead of
presenting decorative text. Never generate a generic product category, slogan,
or descriptive sentence solely to fill the space beneath a logo.

Environment badges, account selectors, and workspace names may live elsewhere
in the shell when that placement makes their function clearer. Do not treat
their existence as permission to duplicate the same label under the brand.

## Overlay hierarchy

Escalate only as needed:

1. inline content or disclosure;
2. popover or non-modal panel;
3. side panel, drawer, or bottom sheet;
4. modal dialog;
5. dedicated page or full-screen flow.

The visual weight and interruption cost must match the importance and
reversibility of the task. Test opening, focus entry, escape or close behavior,
focus restoration, background interaction, scrolling, and narrow viewports in
the browser. Overlays in one product should share a coherent shell: surface,
border, radius, elevation progression, header anatomy, and action order. Change
anchoring, size, and blocking behavior deliberately rather than styling each
overlay as an unrelated component.

## Common anti-patterns

- choosing a component because it appears in a source screenshot;
- copying the source's card, column, chart, or navigation count;
- selecting a collection component from its current fixture count instead of
  its task and expected growth;
- filling legitimate sparse-data whitespace with invented metrics, cards,
  charts, or descriptions;
- adding a generic subtitle beneath a product name with no functional scope;
- using a modal for routine browsing or comparison;
- nesting interactive controls inside incompatible interactive ancestors;
- treating a menu as navigation or a tooltip as required help;
- inventing a custom primitive before checking the installed library;
- letting desktop hover behavior become the only way to discover an action;
- accepting a component decision without inspecting its rendered states.

## Sources and attribution

This guide synthesizes Designome's rules with the following original sources:

- Murphy Trueman, [_Component Decision Tree_](https://github.com/murphytrueman/design-system-ops/tree/HEAD/skills/component-decision-tree), MIT License.
- Impertio Studio, [_shadcn-agents-component-selector_](https://github.com/Impertio-Studio/shadcn-ui-Claude-Skill-Package/tree/main/skills/source/shadcn-agents/shadcn-agents-component-selector), MIT License.
- Skill Graph, [_Interaction Patterns_](https://cdn.jsdelivr.net/npm/@skill-graph/cli@0.5.8/marketplace/skills/interaction-patterns/SKILL.md), Apache-2.0.
- hueyexe, [_Interaction Patterns Components_](https://github.com/hueyexe/frontend-agent-skills/blob/main/interaction-patterns-components/SKILL.md), MIT License.
- Dembrandt, [_Modal and Overlay Patterns_](https://github.com/dembrandt/dembrandt-skills/blob/main/skills/modal-and-overlay-patterns/SKILL.md), MIT License.
- itsual, [_Modal and Overlay_](https://github.com/itsual/agent-skills-collection/blob/main/skills/design-ux/modal-and-overlay/SKILL.md), MIT License.

The sources inform the taxonomy and discriminators. Designome's task-first
transfer, evidence, anti-copying, and browser-verification requirements remain
authoritative for this workflow.
