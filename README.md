# Designome

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/designome-lockup-on-dark.svg">
  <img alt="Designome logo" src="assets/brand/designome-lockup-on-light.svg" height="72">
</picture>

**Turn screenshots you admire into a visual grammar your coding agent can apply across an entire product.**

[Quick start](#quick-start) · [Live champion](https://judebayiha.com/designome-champion/pilotage) · [Engineering evolution](https://judebayiha.com/en/work/designome/evolution) · [Documentation](#documentation)

Have you ever seen a SaaS or dashboard screenshot online and thought, “I want that level of quality in my own product”? You may not have the original designer or a complete design system. Designome starts from the screenshots you do have.

It studies the relationships that make those interfaces work: hierarchy, proportions, rhythm, density, surface tiers, type roles, component anatomy and data-display conventions. It turns those relationships into durable rules, keeps the visible evidence beside them, installs the resulting design contract in your project, and checks the rendered product against it. Your product keeps its own content, brand and workflows; it inherits the qualities, not the source interface.

Designome runs inside the coding agent you already use, Codex or Claude Code. The agent's own multimodal model reads the screenshots. Designome adds specialized prompts, reviewed visual fragments, versioned contracts, on-demand bundled OpenCV and OCR helpers, and a deterministic Node runtime for validation, installation and audit. After installation, a project-local UI workflow guides implementation and requires rendered evidence before the agent can claim that a screen is complete.

## Why Designome

Coding agents can already turn a screenshot into code. What they struggle with is keeping one coherent design across many screens, sessions, real content and edge cases. Each new screen drifts a little.

A sharper screenshot does not solve that problem by itself. An agent can copy the source product too literally, or reduce its design to vague adjectives and lose the proportions, density and component anatomy that made the reference compelling.

Designome gives the agent a durable design contract instead of a picture to imitate:

- **Grammar, not copy.** It records the rule behind an element, such as "project icons are colored rounded-square tiles with a white glyph". It never records the logo, icon or illustration itself.
- **Rules that travel.** Rules are written to apply to screens the screenshots never showed, such as settings, tables or empty states.
- **One application, cumulative evidence.** Several views of the same product contribute to one DNA. Shared rules, view-specific details, variants and conflicts keep the sources that support them.
- **Evidence that survives handoff.** Reviewed image fragments stay linked to the rules they support, so another agent can inspect the visible detail instead of guessing from prose alone.
- **Honest about evidence.** Every rule says whether it was seen, inferred, proposed or is unknown, so the agent never presents a guess as a fact.
- **Rendered quality must be proven.** UI methods, component choices and corrections are recorded against a real browser or native target; claiming that a review happened is not enough.
- **Safe in your repository.** Generated files are checksum-managed, your overrides are preserved, and reinstalling changes nothing unless the guidance changed.

## How it works

```mermaid
flowchart LR
    A["Screenshots"] --> B["Measure and interpret<br/>pixels, text and regions"]
    B --> C["Draft Design DNA<br/>rules, fragments, coverage"]
    C --> D["You review and accept"]
    D --> E["Install into your project"]
    E --> F["Agent builds new screens"]
    F --> G["Review rendered states<br/>in a browser or native target"]
    G --> H["Repair or audit<br/>against the grammar"]
```

1. **Extract.** Your agent analyses every admitted view through 13 specialist axes and all 65 facets. OpenCV and OCR can propose measurable pixel evidence; the multimodal model verifies the regions and interprets their design role. Every finding retains its source, status and limits.
2. **Review and accept.** You review the rules, coverage, unknowns and any visual fragments, then accept the draft explicitly. This is the only human approval in the workflow.
3. **Install.** Designome writes the compact brief, detailed topic files, reviewed fragments, token CSS bridge, agent guidance, and project-local audit and UI skills transactionally.
4. **Build.** Your agent adapts the grammar to the destination task and reuses the configured component system rather than copying the source content.
5. **Review and repair.** Applicable UI methods must be read in full and exercised on rendered screens in an available browser or actual native target. Component provenance, before/after evidence and replayed corrections are recorded in project-local ledgers. Expo Web and browser emulation remain supplemental when the product uses a native runtime.
6. **Audit.** The audit skill compares rendered screens with the accepted rules. Installation, mechanical, perceptual and usage results stay separate, and missing evidence remains incomplete rather than becoming a pass.

Extraction evidence and destination implementation never become interchangeable. The target project's existing UI may supply reusable code, but never visual truth for the DNA. In blind benchmarks, each generator receives an immutable documentation packet rather than the screenshots, raw DNA, target code or another generation; source access remains a host-enforced discipline, not an operating-system sandbox.

## Why the workflow became evidence-driven

Designome did not begin with this workflow. Each failed benchmark exposed a different kind of information loss.

| Stage                      | What failed                                                                                                                            | What changed                                                                                                                                        |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Direct imitation           | The agent copied visible product details, including content that had nothing to do with the target application.                        | Extraction was reframed around transferable visual grammar rather than screen reproduction.                                                         |
| Text-only Design DNA       | The meaning survived, but proportions, density, icon treatment and component anatomy drifted when the original screenshot disappeared. | Reviewed image fragments were attached to the rules and verified by hash.                                                                           |
| Single-view extraction     | One screen could not establish which decisions were global and which belonged to one page family.                                      | Evidence became cumulative across every supplied view, with scoped variants and conflicts.                                                          |
| Unmeasured coverage        | Missing details stayed invisible until a weak implementation exposed them.                                                             | Extraction began reporting all 65 facets as complete, partial, unknown or not applicable.                                                           |
| Self-reported UI review    | An agent could name many design methods without reading them fully or proving their effect on the rendered interface.                  | Method provenance, browser evidence and component provenance became machine-validated contracts.                                                    |
| Browser-only native review | A React Native or other native app could pass from an Expo Web render without ever opening on its target platform.                     | Native scopes now require capability discovery, an opened emulator, simulator or device, screenshots, semantic trees and replayed target scenarios. |
| One-shot generation        | A technically valid challenger could still feel emptier or less intelligent than the previous result.                                  | Independent champion–challenger reviews required targeted repair and replay instead of another random generation.                                   |

The [full engineering evolution](https://judebayiha.com/en/work/designome/evolution) shows the intermediate interfaces, regressions, discarded hypotheses and pull requests behind these decisions.

## The benchmark that produced Lisipe

The final Northwind benchmark was designed to test transfer, not screenshot similarity. Three views of the same source application produced one cumulative Design DNA. The destination brief described a fictional payment-operations product with different navigation, records and workflows.

The protocol separated the roles:

1. A **source holder** extracted, reviewed, accepted and installed the DNA. It kept the original screenshots and private extraction artifacts outside the generator's environment.
2. A **generator** received only the accepted DNA, its reviewed fragments and the destination brief. It could not inspect previous benchmark apps or champion screenshots.
3. Browser runs covered desktop and narrow layouts, light and dark themes, keyboard paths, failure recovery and changing data cardinalities.
4. An **independent reviewer** compared composition, product intelligence, visual finish, usability and robustness. A local defect produced `repair-required`; source contamination invalidated the run.
5. The same challenger was repaired and replayed until the comparison produced no regression.

| Final benchmark evidence                          | Result                       |
| ------------------------------------------------- | ---------------------------- |
| Facets examined                                   | 65                           |
| Reviewed visual fragments in the cumulative DNA   | 51                           |
| Official comparison against the previous champion | 3 better · 0 worse · 2 equal |

These figures describe one controlled benchmark, not a universal quality guarantee. Its value is the audit trail: the system could reject its own output, identify a local defect, repair the same implementation and ask an independent reviewer to decide again.

[![Lisipe, the current Designome benchmark champion](https://judebayiha.com/images/designome-evolution/09-lisipe.png)](https://judebayiha.com/designome-champion/pilotage)

The [repeatability protocol](benchmarks/lisipe/README.md) keeps Lisipe as the sole reference for five isolated generations. Each candidate receives the same brief, dossier, reviewed fragments and versioned UI workflow. The original screenshots, the champion and other runs stay outside the generator's environment. An independent evaluator and a human review the anonymized results. At least four trials must surpass Lisipe in both reviews, with no confirmed regressions, critical failures or budget overruns. The protocol preserves failures and repairs, reports measured usage and reserves promotion for a separate human decision. The historical results above predate this protocol.

**[Open the live Lisipe champion](https://judebayiha.com/designome-champion/pilotage)** — search, filters, linked records, dark mode and simulated payment operations run directly in the browser with fictional data.

## Earlier portability evaluations

Before the Lisipe benchmark, smaller experiments established that the grammar could travel across products, stacks and combinations of sources. Their methods, costs and limitations remain in the linked reports, while the historical captures stay in [`assets/showcase`](assets/showcase). The README keeps the current champion as its primary visual proof.

| Evaluation                                                                    | What it established                                                                                                                                                     | What it exposed                                                                                                                           |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| [Relay · Next.js and shadcn/ui](docs/next-shadcn-evaluation.md)               | A fresh agent that never saw the source screenshots could carry a neutral canvas, compact data rows, card anatomy and status conventions into a fictional project tool. | The source showed no bar chart, so unconstrained chart marks drifted. This led to more explicit data-display rules.                       |
| [Plotline · Kotlin and Jetpack Compose](benchmarks/compose-android/README.md) | Eight screenshots from three unrelated apps could be routed by subject: one source for identity, another for forms and another for progress displays.                   | Vague typography language produced excessive bold text. Extraction began recording weight bands, ratios and accent budgets per text role. |
| [Cabinet · conversational web routing](docs/web-routing-evaluation.md)        | Plain-language instructions could scope one screenshot to tables and another to the global shell, then deliberately promote a source to the base grammar.               | The test clarified that routing must record both what a source teaches and what it must not influence.                                    |

These runs are retained as engineering evidence, not presented as the current quality bar. The [complete evolution](https://judebayiha.com/en/work/designome/evolution) shows how their failures informed visual fragments, cumulative coverage and independent champion–challenger review.

## What you get in your project

| Artifact                                                     | Purpose                                                                                                                                                                   |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/designome/README.md`                                   | The design brief: every signature quality, token, rule, component and unknown with the screenshot regions behind it, read once in full                                    |
| `docs/designome/` topic files                                | Evidence, 65-facet coverage, per-domain recipes and governance, opened only when the detail is needed                                                                     |
| `docs/designome/visual-evidence/*.png`                       | Optional reviewed, source-verified crops linked to the accepted rules                                                                                                     |
| `.designome/design-dna.json`                                 | The accepted Design DNA, the canonical machine-readable source                                                                                                            |
| `designome.generated.css`, `designome.overrides.css`         | Managed token bridge next to your CSS entry, and a file you own for your adjustments                                                                                      |
| `AGENTS.md` and `CLAUDE.md` guidance block                   | Tells Codex and Claude Code to read the brief and use the UI workflow before generating UI                                                                                |
| `.agents/skills/` and `.claude/skills/` project-local skills | Audit plus the mandatory UI workflow when a standalone equivalent is not already installed, with pinned methods and Checklist Design available offline                    |
| `.designome/ui/` and `.designome/audit/`                     | Shared offline procedures, licenses, validators and contract references used by the project-local skills                                                                  |
| `.designome/ui-review-ledger.json`                           | UI review contract 1.5.0 tracks impact, strategic compositions, method application by screen, cardinalities, correction history, rendered evidence and independent review |
| `.designome/taste-ledger.json`                               | Default taste-learning pass: confirmed user corrections or an explicit reviewed-with-none result; agent ideas remain proposed                                             |
| `.designome/component-provenance.json`                       | Reuse, registry search, official installation, primitive composition or documented custom exception for every material component need                                     |
| `.designome/native-validation.json`                          | Conditional native contract: target discovery, opened devices, platform matrix, screenshots, accessibility trees, interactions, limitations and repair status             |

## Quick start

### 1. Install the skill

From your project, with Node.js 24 or newer:

```bash
npx skills@latest add https://github.com/jude-bayiha/designome --agent claude-code
# or
npx skills@latest add https://github.com/jude-bayiha/designome --agent codex
```

Designome is one skill, `designome`, with three operations: extract, install and audit. It ships its own runtime, prompts and schemas; nothing else needs to be installed. Claude Code can also install Designome as a plugin:

```text
/plugin marketplace add jude-bayiha/designome
/plugin install designome@designome
```

| Host        | Skill directory   | Invocation                                          |
| ----------- | ----------------- | --------------------------------------------------- |
| Claude Code | `.claude/skills/` | `/designome`, or `/designome:designome` as a plugin |
| Codex       | `.agents/skills/` | `$designome`                                        |

Name the operation in your request, as in the examples below; the skill reads only the instructions of that operation. Upgrading from a version with three skills? Remove `designome-extract`, `designome-install` and `designome-audit` from your skill directories, then install `designome`.

### 2. Extract the grammar

Ask your agent in plain language:

```text
/designome Extract the design grammar of these screenshots of a
project-management web app: ./refs/overview.png ./refs/tasks.png ./refs/details.png.
No motion.
```

You can route each screenshot to the subjects it should teach:

```text
/designome Extract for a corporate website.
Use dashboard-1.png only for statistics and charts.
Use theme.png only for colors and surfaces.
```

When the screenshots show one application, their evidence is cumulative: each view can strengthen a shared rule, add a unique detail or establish a scoped variant. The agent reviews all 65 facets against every admitted source, produces exact `complete`, `partial`, `unknown` and `not-applicable` coverage counts, and creates as many evidence fragments as the visible details require. There is no fixed crop budget. Run artifacts stay local and are ignored by git.

Extraction uses `full` context by default. With explicit `lossless-pack` opt-in, [context sessions](docs/lossless-context.md#reuse-in-one-host-context) can reuse verified instructions within one uninterrupted context. Stage data and source restrictions travel in full. A missing or invalid receipt triggers a standalone read. `context-compare` measures actual file bytes and accepts separate, host-reported time, token and cost data.

### 3. Review and accept

Read the signature qualities, rules, coverage, unknowns and selected fragments, then tell your agent explicitly that you accept the draft. Nothing is installed before that. Direct permission to install may skip the acceptance pause, but never the completeness review or validation.

### 4. Install

```text
/designome Install the accepted Design DNA in this project.
```

Designome detects your styling stack (plain CSS, Tailwind or shadcn/ui), verifies source-bound fragments, shows a dry run, and then writes the managed files transactionally. If anything fails, it rolls back. A second identical installation must produce no changes. Codex and Claude Code keep their own entry points and share one local copy of the methods, validators and Checklist Design. During an upgrade, only obsolete copies owned by the manifest with matching checksums are removed. Edited managed files stop the migration. See the [installation contract](docs/installation-contract.md).

### 5. Build, review and audit

Ask your agent for new screens as usual. The installed `designome-ui` skill makes it read the brief, define the task of each screen, reuse existing project or configured-library components, and inspect the rendered result. In a shadcn project it searches and installs official registry components before allowing a documented custom exception.

The [impact planner](skill-sources/designome-ui/references/impact.md) computes the scope from the change list and a consumer inventory verified by the host. With a known Git starting commit, it also checks for omitted changed files at final review. A `patch` covers a local change with one consumer. A `feature` includes all affected screens and connected journeys. New products, redesigns, global tokens and uncertainty trigger `full`. Unresolved dependencies block sign-off. The same evidence checks apply in every mode. For a strategic screen, compare two or three structural layouts against the user’s task and accepted grammar, then check the selected layout in the rendered product. Respect explicit layout constraints.

For every dynamic collection, the same component architecture is exercised with `empty` (0), `single` (1), `few`, `typical`, `many` and `extreme` data. The current fixture count never decides whether the task needs a table, list, cards or master-detail. The agent records the six rendered cases and every applicable UI method in `.designome/ui-review-ledger.json`, component decisions in `.designome/component-provenance.json`, and confirmed project taste in `.designome/taste-ledger.json`. The project-local validator rejects partial reads, source files read but never applied, requirement quotes outside their cited lines, proofs attached to the wrong screen, missing rendered evidence, unreplayed corrections and undocumented custom components. When an accepted earlier interface exists, an independent champion–challenger review also blocks completion until the new result shows an evidenced improvement without regression.

The workflow is host-neutral. Web projects can use an authorized built-in browser, the project's Playwright setup or an equivalent facility. Native projects select the strongest authorized host-device, Maestro, Detox, Appium or platform automation path. It never requires T3 Code or treats Expo Web as native proof. When no target is available, the valid result is explicitly `target-validation-required`, and the quality gate remains incomplete. After the implementation review, run the separate DNA audit:

```text
/designome Audit the new settings screen against the design grammar.
```

For consequential flows, [business checks](docs/audit-contract.md#business-checks-for-target-tasks) compare what happened with the target brief and known fixture data. For example, a filtered reply action can open a dialog successfully and still fail by opening the wrong dispute. Configure `verification.businessChecks` to check selected and related records, global scope labels, filtered results, balances in cents, allowed transitions and preserved inputs after errors. A missing observation leaves a planned check incomplete. Existing configurations retain their behavior until the relevant checks are planned.

## Principles

- **Screenshots are the only source of visual truth.** Your project's existing CSS, components or UI never become evidence for the extracted grammar.
- **Multiple views accumulate deliberately.** Shared claims may cite several screenshots; unique details and variants retain the view where they apply. An unexplained coverage regression for the same source hashes blocks installation.
- **One status per claim.** The status tells the agent how far a rule can be trusted:

  | Status     | Meaning                                                                    |
  | ---------- | -------------------------------------------------------------------------- |
  | `observed` | Directly visible in a screenshot, with the region that shows it            |
  | `inferred` | The best explanation of repeated visible evidence                          |
  | `proposed` | A useful rule the screenshots do not show, such as an empty or error state |
  | `unknown`  | Not established; the agent must not invent it                              |

- **Static images prove appearance, not behavior.** Motion, responsiveness, accessibility semantics and runtime states stay `proposed` or `unknown` until they are verified.
- **Measurable beats vague.** "Bars are hairline strokes at most 4 px wide" survives a new screen; "bars are thin" often does not.
- **The destination task chooses the component.** A three-row comparison can still be a table that must support 500 records. Sparse data does not justify invented cards, charts or descriptions.
- **You stay in control.** The single human approval is acceptance. Generated files, your overrides and the guidance block stay separate, and managed files are checksum-tracked so manual edits are detected, never overwritten.

## What Designome is not

- **Not screenshot-to-code.** It does not reproduce the source screen, its logo, icons, copy or data.
- **Host-owned visual reasoning.** The standalone skill bundles PNG, JPEG, GIF and WebP decoders, OpenCV and an English OCR model for on-demand candidate measurements. Your agent verifies those observations and derives the design grammar; the runtime never promotes pixels into meaning by itself.
- **Not a page generator.** It does not invent page families, roles or flows the screenshots do not show.
- **Not a browser, device farm or quality guarantee.** The UI workflow plans evidence; an available browser or native-device facility records it. A requested score is a target, never a substitute for complete evidence.
- **Not an operating-system sandbox.** Benchmark packets, separate contexts, hashes and explicit source-access declarations make contamination detectable and reviewable; the host still enforces which files a generator may access.

## Evidence so far

- **Cumulative Northwind benchmark:** three source views produced one DNA with 51 reviewed fragments and explicit coverage across 65 facets. An isolated generator built a different payment-operations product; independent reviews rejected local defects, requested targeted repairs and eventually promoted Lisipe with three dimensions better, none worse and two equal. Explore the [complete engineering evolution](https://judebayiha.com/en/work/designome/evolution) or [use the live champion](https://judebayiha.com/designome-champion/pilotage).
- **Next.js and shadcn/ui test:** agents that only had the compact brief, and never saw the screenshots, kept the source's palette, surface tiers, card anatomy and chart conventions across five new screens. Their clearest miss came from a rule phrased as an adjective: "thin chart bars" became thick bars. See the [Next.js and shadcn/ui evaluation](docs/next-shadcn-evaluation.md) and rerun it on your own screenshots with the [benchmark kit](benchmarks/next-shadcn/README.md).
- **Kotlin and Jetpack Compose test:** with eight screenshots from three products routed by subject, an agent that only had the brief applied each source to its subjects on an unrelated Android app. Before extraction recorded weight bands, the same test produced bold text where the sources used regular weight. See the [Compose benchmark kit](benchmarks/compose-android/README.md).
- **Web routing test:** a person's plain-language wishes per screenshot became the right routing, once one screenshot was named as the base. See the [web routing evaluation](docs/web-routing-evaluation.md).
- **Token cost:** the brief entry point fell from a 3.1 MB dossier to about 15k tokens, and extraction took 15 instead of 24 minutes in the same test.
- **Earlier runs:** see the [executed fidelity evaluation](docs/fidelity-evaluation.md) and the [v0.3 forward test](docs/v0.3-forward-test.md).
- **Current focus:** broadening independent grammar-transfer benchmarks while keeping every visual claim traceable to reviewed evidence and every quality claim traceable to a rendered state in products with their own content, brand and dynamic data.

## Working from this repository

Use Node.js 24+ and the pnpm version pinned in `package.json`.

```bash
pnpm install
pnpm exec playwright install chromium
pnpm check            # format, lint, contract validation, skill bundles, tests
pnpm designome --help
```

`designome run` drives the whole workflow from a workspace. It stops at each step that belongs to your agent or to you, then resumes where it left off:

```bash
pnpm designome run --source /abs/ref.png --project /abs/app --workspace /abs/ws
pnpm designome run --resume --workspace /abs/ws              # after the draft DNA is written
pnpm designome run --resume --workspace /abs/ws --accept-dna # your acceptance
```

Use [`discover`](docs/project-discovery.md) to resolve monorepo frontends and existing UI sources. [`capturePlaywrightPage`](docs/browser-evidence.md) executes ready captures through the existing adapter. Draft [`calibration-prepare`](docs/fidelity-benchmark.md) uses the benchmark to expose ambiguous rules before human acceptance. See the [discovery and visual-evidence investigation](docs/discovery-visual-evidence-evaluation.md) for executed checks and remaining limits.

For a blind comparison, use the [benchmark workflow](docs/fidelity-benchmark.md): it hash-binds immutable docs-only packets, requires separate generator contexts and keeps screenshots, raw DNA, target code and other generations out of generator inputs. This proves the recorded protocol and artifacts, not model independence or filesystem isolation.

Other commands include `doctor` (a read-only diagnostic), `install`, `audit`, `matrix-brief`, `expand-dna` and `validate-dna`. See [Runtime and CLI](docs/runtime.md).

## Documentation

- **Understand:** [product foundation](docs/product-foundation.md), [architecture and methodology](docs/architecture-and-methodology.md), [concept matrix](docs/concept-matrix.md).
- **Use:**
  - [conversational requests](docs/conversational-request-contract.md)
  - [installation contract](docs/installation-contract.md)
  - [transactional installation and doctor](docs/transactional-installation.md)
  - [integration and calibration](docs/integration-and-calibration-matrix.md)
  - [skill distribution](docs/skill-distribution.md)
  - [UI critique, checklist review and verified corrections](docs/checklist-review.md)
  - [runtime and CLI](docs/runtime.md)
- **Verify:**
  - [fidelity contract](docs/fidelity-contract.md)
  - [audit contract](docs/audit-contract.md)
  - [browser evidence adapter](docs/browser-evidence-adapter.md)
  - [review scope and composition decisions](skill-sources/designome-ui/references/impact.md)
  - [project-local UI evidence contract](skill-sources/designome-ui/references/evidence-contract.md)
  - [native application validation](skill-sources/designome-ui/references/native-validation.md)
  - [benchmark workflow](docs/fidelity-benchmark.md)
  - [Lisipe repeatability protocol](benchmarks/lisipe/README.md)
  - [orchestration and host contract](docs/orchestration-and-host-contract.md)
- **Experimental:** [lossless context compiler](docs/lossless-context.md) and its [non-regression assessment](docs/context-non-regression.md).
- **Examples:** [Design DNA v0.3](examples/design-dna.reference-v0.3.json) and [reference screenshot analysis](docs/reference-analysis.md).

## Repository layout

```text
skill-sources/    Canonical skill instructions, workflows and contracts
skills/designome/ Generated standalone skill bundle (do not edit by hand)
prompts/          Specialized extraction, synthesis, integration and audit prompts
concepts/         Versioned concept matrix: axes, facets, concepts, UI domains
schemas/          JSON Schemas for every contract
src/runtime/      Deterministic runtime: validation, installation, audit
bin/              designome CLI
docs/             Product, contracts and evaluations
examples/         Schema-valid reference artifacts
benchmarks/       Reusable generation benchmarks
scripts/, tests/  Repository validation and tests
.codex-plugin/    Codex plugin manifest
.claude-plugin/   Claude Code plugin and marketplace manifests
```

## Contributing

Read [AGENTS.md](AGENTS.md) first: it states the product philosophy and the working rules for people and agents. Use Conventional Commits, run `pnpm check`, and deliver every change through a pull request. Husky formats staged files and checks commit messages, CI runs the same checks, and Release Please prepares releases from `main`.
