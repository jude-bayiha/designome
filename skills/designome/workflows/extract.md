# Extract Design DNA

Treat supplied screenshots as the only source of visual truth. Use the host model for visual reasoning and the bundled Node helper for deterministic operations.

## Read before analysis

Context mode defaults to `full`. If the user or run plan explicitly selects `lossless-pack` or `shadow`, first read `scripts/runtime/docs/lossless-context.md` completely. In `shadow`, continue full reads. In `lossless-pack`, read each validated `viewPath` completely in place of the canonical matrix/prompt files listed below. The integrity pack is for validation. Invalid packs or views require rebuilding. The workflow and guardrails below still apply.

In one uninterrupted `lossless-pack` context, optionally use `context-session` and read its entire `readPath` at each step. Pass the latest `retain` as `--retained` only while that complete view remains present in the same host context. Apply the inherited documents, checklist and matrix fields together with the current supplement. After compaction, a handoff, a resume or any doubt, omit the receipt and read the standalone view. Never reuse an earlier step's evidence permissions.

When measuring an extraction, retain each step's spec and actual read path, including resets and repairs. Use `context-compare --run` with the original envelopes through synthesis. Keep host-reported tokens, time and cost separate from serialized bytes.

In full mode, read completely before analysis:

1. `scripts/runtime/prompts/_shared-contract.md`
2. `scripts/runtime/prompts/00-orchestrator.md`
3. `scripts/runtime/prompts/01-source-evidence.md`
4. the concept-matrix extraction brief. Generate it once, outside the run directory, with `node <designome-plugin-root>/bin/designome.mjs matrix-brief --output <file>.md`. It carries every axis, facet, concept, UI-domain and category identifier with its inspection questions and screenshot limits; open `scripts/runtime/concepts/concept-matrix.v0.3.json` only to resolve a detail the brief does not show.
5. `scripts/runtime/schemas/request-contract.schema.json`
6. `scripts/runtime/docs/conversational-request-contract.md`

Read `scripts/runtime/prompts/_finish-checklist.md` completely before the first axis prompt and again before synthesis. Read each axis prompt only when the orchestrator routes that axis. Read `scripts/runtime/prompts/15-synthesis.md` before synthesis and `scripts/runtime/schemas/design-dna.schema.json` before writing Design DNA.

## Workflow

1. Interpret the complete conversational request once. Normalize its screenshot paths, optional target-use-case sentence, adaptation mode, motion mode, constraints, global focus, and per-source evidence directives into an `extract` request contract. Map ordinary language to canonical axis, concept, UI-domain, token-category, and rule-category references. Use `all` for unrestricted captures, `only` or `exclude` as hard routing, and `prefer` as a priority. A phrase such as "for a corporate website" is usable intent; a fragment such as "jjjggjgmsmssnfndndndnsnddjdjd" is an ignored fragment and never becomes a use case, selector, claim, or permission.
2. Validate the request contract before visual analysis:

   ```bash
   node <designome-plugin-root>/bin/designome.mjs validate-request \
     --file <request-contract.json> \
     --operation extract
   ```

3. Confirm readable screenshot paths and select motion mode: `off`, `observed-only`, or `auto`. Default to `off` when the user does not request motion guidance. Create a unique local run directory. Keep the initial request contract outside that empty directory; initialization copies it into the run. Do not commit private screenshots or `.designome/runs/` artifacts.
4. Initialize deterministic source metadata. For an explicitly selected experimental mode, also pass `--context-mode lossless-pack` or `--context-mode shadow` to match the plan.

   ```bash
   node <designome-plugin-root>/bin/designome.mjs init-run \
     --output <run-directory> \
     --request <request-contract.json> \
     --motion <mode> \
     --image <absolute-image-path> [--image <another-path>]
   ```

5. Inspect every screenshot and write `evidence-index.json` with stable region IDs. Keep interpretations out of visible summaries. Classify each source surface (`website`, `web-app`, `mobile-app`, `desktop-app`, `other`, or `unknown`), infer an archetype only when visible structure supports it, record confidence and basis, and detect every applicable UI domain. A narrow capture may suggest mobile, but dimensions alone do not prove native mobile, responsive web, or WebView.
   - Inventory visible product regions and design-relevant details before selecting fragments. Never begin with a fixed crop, fragment, rule, token, component-pattern, or facet target. Counts are consequences of the evidence review, not extraction budgets. A script may automate reviewed coordinates; it may not hard-code a maximum or substitute a preselected list for visual inspection.
   - Identify the product surface first. If it sits on a presentation background, inspect the original to confirm its bounds and record the rectangle in original image pixels. Use that rectangle or a verified interior subregion for every specialist observation, palette sample, contour and OCR pass. Keep exterior colors, margins, shadows, captions and device chrome out of the DNA. Preserve genuine whitespace inside the product. For rounded corners or overlapping decoration, sample only confirmed product pixels. If the boundary is ambiguous, limit claims to clearly identifiable interior regions.
   - When a significant proportion, repeated alignment or surface distinction needs checking, use the bundled [source measurement command](scripts/runtime/docs/runtime.md#measure-screenshot-regions) on the admitted image region. Keep JSON and optional annotations in the private run directory. Check the source hash against `source-manifest.json`, visually confirm candidates, and associate confirmed measurements with the existing region ID. Cite that region in specialist claims. Express useful same-capture relationships as ratios, orders or bounds; retain image-pixel measurements as provenance. Continue with visual inspection and state the limitation if measurement is unavailable or ambiguous.
   - Use [contour and OCR inspection](scripts/runtime/docs/runtime.md#inspect-contours-and-text) to locate candidate panel boundaries and text when investigating layout, component anatomy or typography. Choose the relevant engine, crop to the region when needed, and visually verify its boxes and labels. Cite the private report, source hash and region ID for confirmed relationships. Keep source copy private.
   - For visual evidence the user wants to carry into the target project, prepare reviewable PNG fragments with `crop-source`. Cover every visible detail that materially determines the rendering and cannot be verified adequately from text or measurement alone. Use a wider region for composition or rhythm and tight regions for differences in state, alignment, typography, color, iconography, or finish. Link rules to the evidence IDs and add `crop` with the reviewed `x,y,width,height` source bounds to those evidence entries in the draft. Reuse a region across related rules only when opening it makes every linked detail legible. Keep the presentation surround and private source content outside shared fragments. Show the user the selected fragments during DNA review. There is no minimum or maximum fragment count.
   - For sidebar proportions, repeated gutters, separator alignment and surface contrast, prepare a private [composition plan](scripts/runtime/docs/runtime.md#measure-composition). Measure the admitted image and confirm the regions visually. In the claim evidence cite the source region, image hash, report and relation ID. Carry ratios and bounds into the DNA. Record an incomplete measurement when the pixels cannot support a relation.
6. Write `compatibility-report.json` against the requested use case. In `direct` mode, do not claim destination accuracy when matching source families are missing. Say this concretely: a corporate website needs representative corporate/marketing website captures; a mobile app needs representative mobile-app captures. A dashboard capture may still contribute only its explicitly routed statistics, charts, colors, components, or other visible subjects. In explicit `adapt` mode, preserve source observations and keep cross-surface additions `proposed` with a forward-test requirement.
7. Apply per-source routing before every claim. For example, "capture 1 and 2 only for stats, capture 3 only for the theme and colors" maps the first sources to `domain.stats-kpis` and relevant data-display selectors, and the third to the color/surface axis and requested token categories. A source may support several visible UI domains. `only` never leaks into unrelated facets; `exclude` can never be used to support the excluded subject.
8. Execute the routed axis prompts independently. Run every axis required by admitted visual evidence or global focus, and always run system governance. Evaluate all five facets of each selected axis. Every unselected or unsupported facet must still appear in final coverage as `unknown` or `not-applicable`; do not silently omit it.
9. Run synthesis. Write the draft as `design-dna.authoring.json` using the assertion authoring shorthand in `scripts/runtime/docs/fidelity-contract.md`: give each assertion its statement, status and evidence, and add confidence only when its status differs from the owner claim. Also produce `design-rules.md`, `confidence-report.md`, `unknowns.md`, and `coverage-report.md`. The Design DNA must contain exact coverage records for all 13 axes, all 65 facets, and all 20 UI domains, including domains that are not applicable.
10. Expand and validate the candidate. The helper fills inherited assertion fields and legacy mirrors deterministically, writes the canonical `design-dna.json`, and validates it. Fix reported errors in the authoring file and rerun; never hand-edit the expanded file:

    ```bash
    node <designome-plugin-root>/bin/designome.mjs expand-dna \
      --file <run-directory>/design-dna.authoring.json \
      --output <run-directory>/design-dna.json --require-fidelity
    ```

11. Before acceptance, assess whether pending calibrations or ambiguous signature rules need a small rendered probe. Read `scripts/runtime/prompts/18-render-calibration.md` and use `calibration-prepare --dna <draft.json> --output <new-directory> --platform <web|native>`. Give only each packet to its generator context; capture ready states and obtain independent review with the existing benchmark evaluator. Record unexecuted calibration as incomplete and explain the concrete missing prerequisite. Keep the draft and every calibration status unchanged unless separately reviewed and explicitly accepted.
12. Review every facet against every admitted screenshot before presenting the draft. Produce an extraction-completeness ledger that lists all 65 facets and every admitted source, with the visible details captured, their claim and evidence or fragment references, and the exact reason for each unknown, not-applicable, or unresolved part. `Unknown` is valid only after the relevant admitted sources were inspected and only when no usable evidence or canonical artifact answers any part; it can never mean that no preselected crop or rule happened to cover the facet. As soon as one sub-question has supported content, classify the facet `partial`, record each visible design-relevant detail as an observed claim, and enumerate the missing parts separately. Pending destination or runtime validation remains a validation gap and never erases source evidence. Use `not-applicable` only for an evidenced scope exclusion with a concrete reason. Check the actual pixels for hierarchy, spacing, typography, colors, icons, contrast, component anatomy, content pressure, and visible states, including in regions already indexed. A visible detail missing from the draft is an extraction gap to fix before review. Link each claim to evidence that makes the detail verifiable. When sharing fragments is authorized, open the linked crop to check that it shows the claimed detail at a legible scale. Reuse a crop where it suffices and add a tighter one when it does not. Measure details when the pixels support a reliable measurement. For unresolved gaps, name the missing view, state, interaction or runtime evidence and its concrete effect on the next design test. For a multi-view extraction of one application, check each admitted source against the final DNA. The coverage report identifies the shared claims each view supports, the details it uniquely contributes, and any variants or unresolved conflicts between views.
13. When an earlier extraction with the same source hashes is available, compare facet statuses, evidence regions, fragments, rules, tokens, component patterns, and each source's unique contributions. Any reduction must identify the exact removed detail and an evidence-based or user-approved reason. An unexplained regression blocks presentation, acceptance, installation, and generation. Direct authorization to install skips only the acceptance pause; it never skips this completeness review.
14. Report request interpretation, per-source routing, source-to-destination compatibility, detected UI domains, facet and domain coverage, conflicts, unknowns, unperformed validation, the extraction-completeness ledger, any same-source regression comparison, and the exact files produced. Lead the coverage report with the actual facet counts from `validate-dna`, total fragments, tokens, rules, component patterns, and the important remaining gaps. Flag production decisions affected by partial or unknown coverage before requesting acceptance. Leave the Design DNA as `draft` until the user explicitly accepts it. After acceptance, continue with `workflows/install.md` only when the user asks for installation.

When invoked from `designome run`, write the draft to the `expectedArtifact` path in the current host handoff, then call `designome run --resume`. The runtime detects and validates the artifact deterministically. It does not perform this workflow's visual reasoning.

## Guardrails

- New extraction emits Fidelity Contract `1.0.0` with ranked source-specific qualities, proposed calibration bounds and independent requirement/component assertions. Read `scripts/runtime/docs/fidelity-contract.md` before synthesis. Legacy DNA remains readable but is never upgraded through automatic status promotion.
- Report structural completeness, benchmark readiness and rendered fidelity separately. If a benchmark is requested, follow `scripts/runtime/docs/fidelity-benchmark.md`; keep generator contexts isolated from screenshots and bind all evidence to immutable packets.
- Require evidence references for observed and inferred claims.
- The bundled `validate-dna` command performs dependency-light semantic contract checks. Do not call it full JSON Schema validation unless a separate schema validator actually ran.
- Never identify exact fonts, icon packages, CSS values, breakpoints, motion curves, or implementation libraries from resemblance alone.
- Do not create page inventories, role families, speculative screens, or target-project visual rules.
- Never let a target use case rewrite source observations. Destination-specific rules absent from matching captures remain proposed.
- Never imply that a dashboard establishes a corporate marketing architecture, or that a desktop/web capture establishes a mobile-native shell. Reuse only explicitly routed visible grammar.
- Never use a capture outside its `only` or `exclude` evidence boundary, even when another prompt would normally inspect it.
- Do not reduce deep extraction to palette, spacing, and generic components. Preserve typed component anatomy, variants, states, composition, content constraints, adaptation, accessibility, anti-patterns, data meaning, trust boundaries, and coverage gaps whenever supported.
- Never cap or preallocate the number of fragments, crops, rules, tokens, component patterns, evidenced facets, or source contributions. Never use a hard-coded crop list as the extraction plan. Evidence determines the count.
- Never accept a coverage regression for identical source hashes merely because a later run used a shorter script or fewer fragments. Explain and review every reduction before continuing.
- A target-project path may inform later technical installation, never extraction.
- Do not install artifacts during extraction.
