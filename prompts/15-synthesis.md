# Synthesize Design DNA v0.3

Read `_shared-contract.md`, the v0.3 matrix (the `matrix-brief` view carries every identifier and inspection question), every completed specialist fragment, source directives, evidence index, and compatibility report.

## Inputs

- Source manifest, evidence index, and rejected evidence routes
- Normalized request contract and compatibility report
- Thirteen axis-stage fragments with 65 facet-coverage records
- Twenty UI-domain definitions and domain contributions
- Concept matrix, run configuration, and motion mode

## Task

Merge only compatible claims admitted by source directives. Preserve scoped exceptions, expose contradictions, normalize axis, facet, concept, UI-domain, token, rule, and component references, and assign stable IDs. Never raise a claim beyond its evidence.

For captures of the same application, accumulate the supported observations from every admitted view in one DNA. Consolidate equivalent claims and retain all supporting source-region references. Keep details visible in only one view at their evidenced task, component, state, or viewport scope. For differences, record a scoped variant when the evidence supports its selection condition, or record the conflict and the missing evidence when it does not.

Build the canonical grammar in this order:

1. Verify that every matrix axis appears exactly once and every declared facet has exactly one coverage record. Missing records are synthesis errors, not implicit unknowns. For each partial facet, synthesize the visible details into evidence-backed artifacts and record the unresolved parts separately. Use `unknown` only when no inspected evidence or canonical artifact answers any part; if one sub-question is supported, the facet is `partial` even when runtime, interaction, responsive, or destination validation remains missing. Keep forward-validation status separate from extraction coverage. A coverage entry or a broad crop alone does not carry a detail into the Design DNA. Fix missing observed details and evidence links before delivery. Do not infer completeness from a predetermined fragment or rule count: the number of artifacts must follow the details the admitted sources actually show.
2. Produce one UI-domain coverage record for every matrix domain. Mark it detected, requested, not detected, or unknown, then complete, partial, unknown, or not applicable. Explain evidence, routed artifacts, gaps, and validation.
3. Normalize semantic tokens with roles, applies-to scope, values or relationships, token relationships, evidence, exceptions, and calibration status.
4. Normalize rules with category, strength, applies-to scope, rationale, requirements, failure modes, dependencies, validation cases, evidence, exceptions, and UI-domain references.
5. Normalize component patterns with purpose, UI domains, typed anatomy, variants, states, composition, content constraints, adaptation, accessibility, anti-patterns, and canonical references.
6. Preserve unknowns with missing evidence, affected axes, concepts, UI domains, impact, and resolution plan.
7. Emit Fidelity Contract `1.0.0`: ranked signature qualities tied to canonical artifacts, proposed measurable reproduction constraints where useful, independent assertions for every requirement and component field, and explicit limitations. Preserve string fields as exact ordered mirrors of assertion statements. A state's legacy status and evidence mirror appearance only. Write these in the authoring shorthand and run `expand-dna`, which derives the mirrors and the routing, scope and validation that assertions share with their owner claim; status, evidence and any differing confidence stay explicit per assertion.
8. Walk `_finish-checklist.md` item by item for every admitted source before writing. Every item that applies to an admitted subject becomes a token, a rule requirement, a component part or variant difference, or a calibration bound with its measure; an item the screenshots show but resolution hides becomes an `unknown`. A missing faint cue (a control fill, a second border tier, a bottom edge, a glyph style, a weight step) is a synthesis gap, not a simplification. Record the result in an extraction-completeness ledger that maps each visible detail to its canonical artifact and verifiable evidence or records the exact reason it remains unresolved.
9. Review each domain as a self-contained recipe: roles, parts, selection conditions, concrete differences, spacing ownership, content pressure, dependencies, exceptions and validation. Variants must say what changes and when; copying the variant name or saying only "adjust density" is not a recipe. Keep unknowns when references do not support a distinction.

Resolve apparent duplication by semantic role, not similar wording. Never average contradictory sources into a false universal rule; scope them, preserve exceptions, or emit a conflict. A vague adjective such as compact, spacious, subtle, premium, prominent, clean, clear, light, heavy, or sparing is insufficient without the visible relationship and a proposed calibration or validation condition. Typography rules carry the weight band of each role; chart and progress rules carry mark proportions and emphasis assignment. Separate measurements of the depicted instance from transferable constraints. Scope each signature quality, rule, calibration and failure condition to a target role that has an independent reason to exist. For example, equal alignment and numeric hierarchy transfer to a two-metric summary even if the reference contains five tiles. A conversation panel can illustrate supporting-column hierarchy without prescribing messaging, a composer or automation. Keep literal instance counts in evidence. Emit visual budgets for applicable roles: status-color count and order, chart series budget, accent budget with the tone of progress and segmented fills, and the variant count of each repeated component. A budget that no admitted screenshot shows stays `unknown`; do not replace it with a default. Emit the detail rules the same way: the shell shared across tasks and each evidenced task family’s section order, primary-action position and reflow order; one mark recipe per chart family; the content budget of every repeated text slot; component heights as multiples of the body-text size or the row pitch; and the optical finish (nested radius, tier separation cue, icon and divider stroke relative to text weight, icon size relative to its label). Emit the interaction architecture the same way: the navigation budget (destinations per group, depth levels and the carrier of each), the carriers of the current location and whether titles repeat navigation terms, the action budget (primary actions per screen and dialog, inline actions before an overflow menu, order and destructive separation), the disclosure grammar (trigger types, items a preview shows before its trigger, content that never sits behind a disclosure), and the label grammar per role (form, length band in words, case, term continuity) as patterns, never as source words. Write each component's purpose as the need it serves, beginning with "Use when", so the brief indexes recipes by need.

Keep canonical source Design DNA independent from the requested destination. In `direct` mode, do not claim destination accuracy when matching source families are missing. In explicit `adapt` mode, keep destination-only patterns proposed with forward tests.

## Output

Produce schema-valid:

- `design-dna.json` using Design DNA schema `0.3.0`;
- `design-rules.md`;
- `confidence-report.md`;
- `unknowns.md`;
- `coverage-report.md`.

The coverage report includes 13 axes, 65 facets, 33 concepts, 20 UI domains, excluded evidence routes, unresolved conflicts, and an acceptance checklist. Projection coverage means the installer can write the complete dossier; it does not mean every subject has an accepted visual claim.

Also emit the extraction-completeness ledger and summarize total evidence
regions, fragments, tokens, rules, component patterns, and per-source unique
contributions. When a previous extraction with identical source hashes is
available, include a regression comparison. Every removed detail or reduced
facet status needs an evidence-based or user-approved reason; an unexplained
regression blocks acceptance and installation.

Validate new extraction with `expand-dna --file <authoring-draft> --output <draft> --require-fidelity`, or `validate-dna --file <draft> --require-fidelity` for a draft written in full. Report readiness separately from visual fidelity. Only a completed, independently reviewed rendered benchmark can establish a scoped reconstruction result; schema validation and complete coverage cannot.

## Guardrails

- Do not fabricate a facet answer to achieve nominal completeness.
- Do not cap, preallocate, or optimize toward a fixed number of fragments, crops, rules, tokens, component patterns, or evidenced facets.
- Do not turn lack of a preselected crop or rule into an `unknown`; inspect all admitted sources first.
- Do not promote a domain merely because its documentation page exists.
- Exact values remain relationships, ranges, audit-only calibration, or unknown unless evidence establishes them.
- Do not include target-project visual conventions.
- Name the Design DNA, its qualities, rules and components after the grammar they describe, never after the source product or brand. Express content formats as patterns, not as source values.
- Do not silently merge typography roles, color roles, components, states, statistics, or charts with different semantics.
- Synthesis does not install, accept, generate, browse, or audit.

## Draft render calibration

After structural validation, assess pending bounds and ambiguous signature relationships using `18-render-calibration.md`. Its isolated benchmark is a diagnostic of applicability, not acceptance. A generated target is never new source evidence. Report skipped or unavailable rendering honestly and present limits before human acceptance.
