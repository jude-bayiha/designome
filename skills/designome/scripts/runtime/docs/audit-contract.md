# Rendered audit contract

Designome audits accepted Design DNA against implementation evidence without turning implementation values into screenshot evidence. Request contract v1.1 can focus the audit by axes, concepts, and UI domains while retaining applicable exceptions, stress tests, and coverage gaps. The executable helper initializes deterministic artifacts and evaluates normalized measurements; the host agent or a target-project browser runner performs the actual navigation and capture work.

## Four independent audit layers

| Layer        | Evidence owner                             | What it can establish                                                                                                                                     |
| ------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Installation | Deterministic runtime                      | Accepted DNA validity, managed ownership, manifest, checksums, conflicts, idempotence, and artifact integrity                                             |
| Mechanical   | Runtime evaluation of browser measurements | Reflow, clipping, overflow, geometry, measurable typography, avatars, console errors, and essential elements                                              |
| Perceptual   | Host-agent multimodal reasoning            | Hierarchy, density, composition, proportions, rhythm, contrast, palette, surfaces, component fidelity, and cross-screen coherence                         |
| Usage        | Executed host browser                      | Navigation, filters, search, dialogs, panels, focus return, accessibility semantics, states, recovery, responsive behavior, extreme content, LTR, and RTL |

Each layer uses only `passed`, `failed`, `incomplete`, `not-requested`, or `unavailable`. A mechanical pass never implies perceptual or usage validation. The global result preserves `failed` and `incomplete` layers.

## Canonical provider state

Provider state uses `not-requested`, `provider-unavailable`, `awaiting-evidence`, `evidence-received`, `running`, `passed`, `failed`, or `incomplete`. Allowed external execution normally follows:

```text
awaiting-evidence
→ evidence-received
→ running
→ passed | failed | incomplete
```

Transitions are validated. A valid external file records provider name and reception time, then coverage is calculated from actual routes, viewports, scenarios, directions, and flows. The JSON report is canonical; Markdown is rendered from that same object and cannot retain a stale pending label.

## Browser provider order

1. Reuse Playwright already installed in the target project.
2. Otherwise select the product-neutral `external-browser` provider and use any
   authorized browser or browser-automation facility available to the host or
   project.
3. Use Designome-managed Playwright only after explicit dependency
   authorization.
4. Use `static` only when the caller explicitly requests a clearly labeled
   static-only audit.

The CLI does not silently install Playwright and never requires T3 Code or
another named agent product. `external-browser` means the host agent owns
captures without prescribing its browser tool. `in-app-browser` remains a
backward-compatible explicit provider. `existing-playwright` means the project
owns its runner and dependencies. An unavailable provider remains resumable.

## Audit Contract 2.0 verification registry

New audit configurations and plans use Audit Contract `2.0.0` as an additive capability. Design DNA remains `0.3.0`, Fidelity Contract remains `1.0.0`, and the request and context contracts remain at their existing versions. The generated project configuration records the installed Design DNA fingerprint and starts with an empty `verification.bindings` array. The host agent fills that array from the dry-run plan before capturing; an empty or missing binding leaves the corresponding requirement unresolved.

The plan contains `verification.obligations`, `checks`, `exclusions`, and `unresolved`. An obligation has a deterministic owner and JSON claim path, its source status, priority, exceptions, disposition, layer, and expected method. Established `observed` or `inferred` claims and accepted numeric constraints become requirements when explicitly bound. Pending constraints remain calibration, rejected constraints remain excluded with their acceptance basis, and proposed or unknown claims remain diagnostics. A binding names exact route, CSS viewport, scenario, direction, method, source references, and optional implementation references. Context exclusions require a reason and references; they are visible scope decisions rather than successes.

The shared runtime identity excludes timestamps, evaluated results, and output directories. It includes the Audit Contract version, canonical Design DNA content hash, source identities and known hashes, URL, requested layers, routes, dimensions, scenarios, directions, flows, focus, obligations, bindings, and exclusions. A changed DNA statement, tolerance, acceptance, scope, or binding therefore invalidates the prior evidence. New evidence declares the same contract and DNA fingerprint and cannot be supplied by changing a legacy JSON version field.

The adapter adds `checkRef` to perceptual observations and `recordFidelityMeasurement({ id, checkRef, captureRef, target, property, unit, value, provenance, limitations })` for planned numeric checks. A perceptual `passed` or `failed` result requires `observed` or `inferred` status, host provenance, source references, target references, an explanation, and a matching planned check. `unknown` and `proposed` observations use `incomplete`. Capture records include a SHA-256 content hash and native image dimensions while retaining the CSS viewport; a native image size may differ from that viewport. The runtime checks file identity and references but performs no pixel or visual classification.

Verification evaluates each obligation and exact target context independently. Ratios use measurements from one capture; missing values, incompatible units, zero denominators, and relationships that need host judgment remain incomplete. An established failure yields a finding and failed layer even when another check is missing. Otherwise an uncovered requirement or unresolved mapping yields incomplete. The canonical JSON report exposes the detailed verification coverage, evidence references, exclusions, and unresolved mappings; Markdown is rendered from that report.

Configurations and evidence from schema `0.1.0` or Audit Contract `1.0.0` remain readable for historical runs and are normalized in memory without overwriting user files. A legacy evidence file presented to a `2.0.0` plan returns `AUDIT_EVIDENCE_RECAPTURE_REQUIRED`; extraction, acceptance, installation, and implementation can be resumed without repeating completed steps. `allowIncomplete: true` records a valid missing-evidence report but never suppresses invalid references, stale hashes, or contract mismatches.

## Mechanical measurements

Normalized evidence supports the following implementation-level risks:

- document `scrollWidth` greater than `clientWidth`, while preserving explicit local scrollers;
- clipped or unavailable actions, labels, and statuses;
- avatars that lose square geometry, shrink in flexible rows, or fail to center fallback initials;
- browser console or page errors;
- executed interactions whose observable or programmatic result does not change;
- failed keyboard, focus, accessible-name, role, state, or relationship checks.

These are observed mechanical risks when the browser measurement actually ran. They are not screenshot-observed visual rules.

Typography bounds linked to accepted `observed` or `inferred` Design DNA tokens can produce design-deviation findings. A value linked only to a `proposed` token remains a calibration candidate. Without an accepted token, table-text and section-gap heuristics can propose a candidate but cannot fail the implementation.

## Interaction contracts

| Contract      | Minimum executed result                                            |
| ------------- | ------------------------------------------------------------------ |
| Navigation    | URL or location changes and the matching navigation item is active |
| Disclosure    | Content visibility and `aria-expanded` change together             |
| Filter/search | The collection changes, including a no-results case                |
| Selection     | Visual selection and programmatic selected or pressed state agree  |
| Modal         | Dialog opens, closes, traps appropriate focus, and returns focus   |
| Master-detail | Selecting an item updates the associated detail surface            |

The evidence artifact records expected and observed outcomes. Failed executed contracts are `observed` findings. Configured but unexecuted contracts make the usage layer `incomplete`; they are not fabricated findings.

### Business checks for target tasks

For every consequential interaction, establish the expected outcome from the requested task and controlled target data before capture. Use a known fixture or an independently verified target response. A screenshot cannot establish which records should match, the arithmetic behind a KPI or an allowed workflow. Keep uncertain requirements in the task review until resolved. Never infer them from the behavior under test.

Use Audit Contract 2.0 with `layers.usage: true`. Put each flow ID in the route's `flows` and declare `verification.businessChecks` alongside `bindings`. Each entry has a unique `id`, a `taskRef` naming the accepted task, an optional `dataRef` naming its fixture or data revision, a `flowId`, exact `targetContexts` and a nonempty `expect`. See the [complete configuration](../examples/audit-config.v2.reference.json). Use distinct flows for different criteria, including reset and no results.

The runtime creates a usage obligation and an interaction check for each bound context. The registry records `businessContractVersion: 1.0.0` when these checks are present. The source status remains `unknown`. The accepted target task establishes the requirement, with task and data references in `implementationRefs` and empty `sourceRefs`. These checks need no additional DNA binding. Changing a task, fixture reference, expectation or context changes the plan fingerprint and requires fresh evidence. Existing configurations without business checks keep their prior behavior and establish no business result.

Combine related expectations in one check when a single execution must establish all of them. For a balance repeated in a summary and a detail view, bind the same total and flow to both route contexts. Provide the displayed amount and signed parts for each capture. An absent detail result stays incomplete even if the summary reconciles.

| Field in `expect` | Required test                                                                                                                                                                                                                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `filter`          | Match the collection `scope`, active `value` and exact `recordIds`. Order may change. Extra, missing or duplicate rows fail. Use `[]` for a confirmed empty result and `""` for a cleared query.                                                                                                                                                             |
| `action`          | For `scope: "contextual"`, match `recordId` to the selected or sole filtered record and to the opened record. Include `relatedId` for a linked parent. For `scope: "global"`, specify the destination `recordId` and an explicit visible `scopeLabel` such as `Next in all disputes`. The reviewer must confirm that this text communicates the wider scope. |
| `total`           | Match `scope`, the three-letter `currency` and the expected `amountCents` to the displayed amount and the sum of the signed parts. Use safe integer cents for two-decimal currencies. A one-cent difference fails.                                                                                                                                           |
| `transition`      | Read the same `recordId` before and after. Its initial state must equal `from` and the resulting state must belong to `allowedTo`.                                                                                                                                                                                                                           |
| `preserveInputs`  | Name the nonempty fields to preserve. Exercise a failed submission and compare each field before and after the error. A successful submission leaves recovery untested.                                                                                                                                                                                      |

For example, filtering disputes by `PAY-1046` leaves only `LIT-1043`. If **Prepare reply** opens `LIT-1042` for `PAY-1045`, the dialog can work and still produce a usage failure. A legitimate global action needs its own planned scope, visible cue and independently established destination. Do not relabel the contextual action after seeing the failure.

The [adapter](browser-evidence-adapter.md#recording-business-outcomes) links each execution to its check and target capture. Every linked execution must supply the planned values. A contradiction fails even alongside missing evidence. Missing values alone leave the check incomplete. Inspect `results.verification.checks` in the JSON report for context, flow, interaction, capture and task references and the reason. The Markdown report lists the business verdicts. Technical flow coverage alone cannot establish them.

## Artifact ownership

- `.designome/audit.config.json` is project-owned and preserved after its first creation.
- `audit/plan.json` records routes, viewports, provider, and expected layers.
- the official adapter writes an external evidence artifact; the audit normalizes it to `audit/evidence.json`;
- `audit/findings.json` separates observed findings from proposed calibration candidates.
- `audit/report.json` is the canonical provider, coverage, layer, and result state.
- `audit/report.md` is generated exclusively from `audit/report.json` state.

Audit output is working evidence and should not be committed by default. Use a new output directory per independent run or pass `--overwrite` only when replacing a known audit run intentionally.

## Bounded repair mode

Repair requires `--mode repair --implementation-authorized`. The generated `repair-plan.json` contains only observed finding IDs, excludes proposed calibration candidates, limits the loop to one-to-three passes, and sets `designDnaMutationAllowed` to `false`. The agent applies the smallest implementation patch, runs target checks, and recaptures affected evidence. The loop stops on success, the configured pass limit, or a new authorization or product decision.

Managed Playwright remains a separate setup decision. `--browser-install-authorized` records an authorized proposal for `@playwright/test` and Chromium, but the audit command itself never edits dependencies or downloads a browser.

See [Browser evidence adapter](browser-evidence-adapter.md) for the stable host integration surface and schema migration behavior.

## Regional visual evidence and ready captures

New plans advertise additive `visualReviewContractVersion: 1.0.0` in their
verification registry. DNA, request and Audit Contract versions remain unchanged.
Old evidence does not establish this stronger completeness gate: regenerate the
plan and recapture. A missing regional review leaves the perceptual layer
`incomplete`, including when interactions and geometric checks pass.

Each verdict's `comparison` records the host's assertion that source and target
images were opened, reviewer identity, review mode (`same-context`,
`independent-context`, or `human`), and regional comparisons. Each region binds a
source reference, target capture, source/target region descriptions, rule basis,
perceptual observation, optional measurements and explicit limitations. All target
references in the observation need a region. These records describe review work;
they cannot prove that the host looked carefully or make a model independent of
itself. A same-context judgment remains identified as such. A failed host finding
retains its certainty and limitations rather than receiving runtime certainty 1.

Open the original source and the freshly captured regions. Compare navigation,
cards, controls, tables and charts where applicable, including useful plotting
area, row occupancy, insets, rhythm, actual fonts and available weights, surface
contrast, borders, shadow tiers and radii. Record threshold-minus-one, threshold
and threshold-plus-one captures for changed media queries; also inspect a larger
viewport. An override requires the actual user request, the model's implementation
choice and its dependent effects. A request to reduce a sidebar does not approve
a particular numeric width. An approved font substitution still needs checks of
wrapping, weight synthesis, hierarchy and optical density.

See [browser execution](browser-evidence.md) for the executable adapter and
[target discovery](project-discovery.md) for capability states. These augment the
existing four layers; they do not create a second audit pipeline or a visual score.

New plans bind `targetIdentity.version: 1.0.0` into their semantic fingerprint:
canonical installation/workspace/frontend roots, frontend package name and
platform. This applies to newly prepared v1 and v2 plans. Changing the frontend
at an unchanged URL invalidates previous evidence. Historical unbound plans remain
readable through the adapter; the runtime never assigns a new target to old
captures. Regenerate the plan and recapture when updating the skill.
