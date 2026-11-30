# Designome

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/brand/designome-lockup-on-dark.svg">
  <img alt="Designome logo" src="assets/brand/designome-lockup-on-light.svg" height="72">
</picture>

**Turn UI screenshots into a design grammar your coding agent can follow.**

Designome studies screenshots of interfaces you admire and extracts what makes them well designed: hierarchy, proportions, rhythm, density, surface tiers, type roles, component anatomy and chart conventions. It turns those relationships into durable rules, installs them in your project, and checks that new screens follow them. Your product keeps its own content, brand and identity; it gains the same qualities.

Designome runs inside the coding agent you already use, Codex or Claude Code. The agent's own multimodal model reads the screenshots. Designome adds specialized prompts, reviewed visual fragments, versioned contracts, on-demand bundled OpenCV and OCR helpers, and a deterministic Node runtime for validation, installation and audit. After installation, a project-local UI workflow guides implementation and requires rendered evidence before the agent can claim that a screen is complete.

## Why Designome

Coding agents can already turn a screenshot into code. What they struggle with is keeping one coherent design across many screens, sessions, real content and edge cases. Each new screen drifts a little.

Designome gives the agent a durable design contract instead of a picture to imitate:

- **Grammar, not copy.** It records the rule behind an element, such as "project icons are colored rounded-square tiles with a white glyph". It never records the logo, icon or illustration itself.
- **Rules that travel.** Rules are written to apply to screens the screenshots never showed, such as settings, tables or empty states.
- **One application, cumulative evidence.** Several views of the same product contribute to one DNA. Shared rules, view-specific details, variants and conflicts keep the sources that support them.
- **Honest about evidence.** Every rule says whether it was seen, inferred, proposed or is unknown, so the agent never presents a guess as a fact.
- **Visible details stay inspectable.** Reviewed crops can travel with accepted rules, so an agent can inspect the exact region behind a relationship without receiving the full source screenshot.
- **Implementation is verified, not assumed.** Component choices, UI methods, browser observations, corrections and stress states leave project-local evidence that another agent can validate.
- **Safe in your repository.** Generated files are checksum-managed, your overrides are preserved, and reinstalling changes nothing unless the guidance changed.

## How it works

```mermaid
flowchart LR
    A["Screenshots"] --> B["Extract<br/>your agent's model"]
    B --> C["Draft Design DNA"]
    C --> D["You review and accept"]
    D --> E["Install into your project"]
    E --> F["Agent builds and reviews<br/>new screens"]
    F --> G["Audit against the grammar"]
```

1. **Extract.** Your agent analyses every admitted view through 13 specialist axes and all 65 facets. OpenCV and OCR can propose measurable pixel evidence; the multimodal model verifies the regions and interprets their design role. Every finding retains its source, status and limits.
2. **Review and accept.** You review the rules, coverage, unknowns and any visual fragments, then accept the draft explicitly. This is the only human approval in the workflow.
3. **Install.** Designome writes the compact brief, detailed topic files, reviewed fragments, token CSS bridge, agent guidance, and project-local audit and UI skills transactionally.
4. **Build and review.** Your agent adapts the grammar to the destination task, reuses the configured component system, and verifies every affected screen in an available browser or the project's Playwright setup. It records method application and component provenance as it works.
5. **Audit.** The audit skill compares rendered screens with the accepted rules. Installation, mechanical, perceptual and usage results stay separate, and missing evidence remains incomplete rather than becoming a pass.

Extraction evidence and destination implementation never become interchangeable. The target project's existing UI may supply reusable code, but never visual truth for the DNA. In blind benchmarks, each generator receives an immutable documentation packet rather than the screenshots, raw DNA, target code or another generation; source access remains a host-enforced discipline, not an operating-system sandbox.

## See it work

The screens below were built by a coding agent that **never saw the source screenshots**. It only read the compact design brief that Designome installed in the project.

- **Source:** four screenshots of a third-party HR performance-review dashboard. They are not reproduced here because they belong to their designer.
- **Extraction:** the `designome` skill turned them into a draft Design DNA in about 6.5 minutes for $1.58 at list price.
- **Generation:** a fresh agent got an ordinary request, "build the app in this brief", for a fictional project tool called Relay. The project guidance led it to the design brief. It built five routes in about 5.5 minutes for $1.01.
- **Content:** the product, people, projects and numbers are new. Only the grammar came from the source.

![Relay tasks screen built from the extracted grammar](assets/showcase/relay-tasks.webp)

| Team                                                                                   | Reporting                                                                                        |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ![Relay team screen built from the extracted grammar](assets/showcase/relay-team.webp) | ![Relay reporting screen built from the extracted grammar](assets/showcase/relay-reporting.webp) |

Rules the extraction recorded, and how they carried over:

- **Neutral canvas, color only in data.** Near-white surfaces; saturated color only in chips, tags, status marks and progress. Relay keeps the chrome black and white and colors only projects, priorities and statuses.
- **Summary row above a dense table.** One wider featured card with a breakdown, then equal cards with a large value and a signed delta. Relay's sprint completion card follows that anatomy.
- **Status by glyph, label and tint.** Every status pairs a hue, a mark and a word, never color alone.
- **Uniform compact rows with typed columns.** IDs, people, chips, rings, badges and dates each keep one cell type. The ID rule was recorded as a pattern, an uppercase prefix with a zero-padded number, so Relay uses `RLY-0415` rather than the source's IDs.

**Not carried over:** the source had no bar chart, so the DNA had no rule for chart marks, and the agent drew the Reporting bars as solid blocks with nothing to constrain them. One run, one model and one source; the [benchmark kit](benchmarks/next-shadcn/README.md) reruns this on your own screenshots.

### Mix the parts you like from several products

You can take the tables of one product, the charts of another and the theme of a third. Tell the agent which screenshot teaches what, and Designome keeps each one to its subjects.

The Android screens below were built in Kotlin and Jetpack Compose by an agent that only read the extracted brief:

- **Sources:** eight iOS screenshots from three unrelated apps, routed by subject. They are not reproduced here because they belong to their designers.
  - A subscription tracker set the base identity: colors, surfaces, type, charts, grouped lists and comparisons.
  - A password vault taught only forms, grouped cards and the navigation shell.
  - A health app taught only progress and status displays, without its colors or type.
- **Extraction:** about 11 minutes for $2.85 at list price. The run recorded every route it rejected, such as the vault's tile hues and the health app's green.
- **Generation:** a fresh agent built Plotline, a fictional community-garden app with nothing in common with the sources, in about 8 minutes for $1.43.

![Plotline home, harvest, plot and goals screens built from three routed sources](assets/showcase/plotline-overview.webp)

![Plotline plots, comparison, form and settings screens built from three routed sources](assets/showcase/plotline-workflow.webp)

How the routes carried over:

- **Segmented progress from the health app, in the tracker's identity.** Goals, the home summary and the watering record use the segmented bars and grid, drawn in the tracker's ink and orange rather than the health app's green.
- **Forms and grouped cards from the vault.** "Log a planting" keeps the vault's label-left, value-right rows with leading icons inside one grouped card.
- **Type from the tracker only.** Large figures stay at regular weight with a smaller, lighter decimal part, and titles stay light.

**Not carried over yet:** the segmented bars use the darkest ink where the source kept it for the primary action and the active tab. The first run of this test also exposed a broader gap: rules written as adjectives, such as "weight used sparingly", let the agent fall back to bold text everywhere. Extraction now records a weight band per text role, ratios and an accent budget. Captures are JVM renders without system bars; the [Compose benchmark kit](benchmarks/compose-android/README.md) reruns the test on your own screenshots.

It also works on the web, in your own words. A person said what they liked in two screenshots: the table of one product, and the sidebar, theme and layout of another. The extraction kept the first to tables. One more sentence, "use it as the base for everything else", let it take cards, figure tiles and toggles from the second as well.

![Objects screen of Cabinet, a fictional museum registry: an open grouped table from the first source inside the shell, figure tiles and theme of the second](assets/showcase/cabinet-with-base-objects.webp)

The same Settings screen, before and after that sentence:

| Words only: the second screenshot teaches only what was named                                                                                        | With "use it as the base": it also teaches what else it shows                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![Settings screen of a museum app, built when the second source was limited to the named subjects](assets/showcase/cabinet-words-only-settings.webp) | ![The same settings screen, built when the second source was the base, with its toggles and integration cards](assets/showcase/cabinet-with-base-settings.webp) |

All three screens show Cabinet, a fictional museum registry unrelated to either source. The [web routing evaluation](docs/web-routing-evaluation.md) has every screen, the costs and the limits.

## What you get in your project

| Artifact                                                     | Purpose                                                                                                                                                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/designome/README.md`                                   | The design brief: every signature quality, token, rule, component and unknown with the screenshot regions behind it, read once in full                                                                   |
| `docs/designome/` topic files                                | Evidence, 65-facet coverage, per-domain recipes and governance, opened only when the detail is needed                                                                                                    |
| `docs/designome/visual-evidence/*.png`                       | Optional reviewed, source-verified crops linked to the accepted rules                                                                                                                                    |
| `.designome/design-dna.json`                                 | The accepted Design DNA, the canonical machine-readable source                                                                                                                                           |
| `designome.generated.css`, `designome.overrides.css`         | Managed token bridge next to your CSS entry, and a file you own for your adjustments                                                                                                                     |
| `AGENTS.md` and `CLAUDE.md` guidance block                   | Tells Codex and Claude Code to read the brief and use the UI workflow before generating UI                                                                                                               |
| `.agents/skills/` and `.claude/skills/` project-local skills | Audit plus the mandatory UI workflow when a standalone equivalent is not already installed, with pinned methods and Checklist Design available offline                                                   |
| `.designome/ui-review-ledger.json`                           | UI review contract 1.4.0: exact source requirements applied per screen, rendered observations, corrections, replays, brand lockup, cardinalities, repair continuation and task-bound champion comparison |
| `.designome/taste-ledger.json`                               | Default taste-learning pass: confirmed user corrections or an explicit reviewed-with-none result; agent ideas remain proposed                                                                            |
| `.designome/component-provenance.json`                       | Reuse, registry search, official installation, primitive composition or documented custom exception for every material component need                                                                    |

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

### 3. Review and accept

Read the signature qualities, rules, coverage, unknowns and selected fragments, then tell your agent explicitly that you accept the draft. Nothing is installed before that. Direct permission to install may skip the acceptance pause, but never the completeness review or validation.

### 4. Install

```text
/designome Install the accepted Design DNA in this project.
```

Designome detects your styling stack (plain CSS, Tailwind or shadcn/ui), verifies source-bound fragments, shows a dry run, and then writes the managed files transactionally. If anything fails, it rolls back. A second identical installation must produce no changes.

### 5. Build, review and audit

Ask your agent for new screens as usual. The installed `designome-ui` skill makes it read the brief, define the task of each screen, reuse existing project or configured-library components, and inspect the rendered result. In a shadcn project it searches and installs official registry components before allowing a documented custom exception.

For every dynamic collection, the same component architecture is exercised with `empty` (0), `single` (1), `few`, `typical`, `many` and `extreme` data. The current fixture count never decides whether the task needs a table, list, cards or master-detail. The agent records the six rendered cases and every applicable UI method in `.designome/ui-review-ledger.json`, component decisions in `.designome/component-provenance.json`, and confirmed project taste in `.designome/taste-ledger.json`. The project-local validator rejects partial reads, source files read but never applied, requirement quotes outside their cited lines, proofs attached to the wrong screen, missing rendered evidence, unreplayed corrections and undocumented custom components. When an accepted earlier interface exists, an independent champion–challenger review also blocks completion until the new result shows an evidenced improvement without regression.

The workflow is host-neutral. It can use an authorized built-in browser, the project's Playwright setup or an equivalent facility; it never requires T3 Code. After the implementation review, run the separate DNA audit:

```text
/designome Audit the new settings screen against the design grammar.
```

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
- **Not a browser or a quality guarantee.** The UI workflow and audit plan evidence; an available browser or the project's Playwright setup records it. A requested score is a target, never a substitute for complete evidence.
- **Not an operating-system sandbox.** Benchmark packets, separate contexts, hashes and explicit source-access declarations make contamination detectable and reviewable; the host still enforces which files a generator may access.

## Evidence so far

- **Next.js and shadcn/ui test:** agents that only had the compact brief, and never saw the screenshots, kept the source's palette, surface tiers, card anatomy and chart conventions across five new screens. Their clearest miss came from a rule phrased as an adjective: "thin chart bars" became thick bars. See the [Next.js and shadcn/ui evaluation](docs/next-shadcn-evaluation.md) and rerun it on your own screenshots with the [benchmark kit](benchmarks/next-shadcn/README.md).
- **Kotlin and Jetpack Compose test:** with eight screenshots from three products routed by subject, an agent that only had the brief applied each source to its subjects on an unrelated Android app. Before extraction recorded weight bands, the same test produced bold text where the sources used regular weight. See the [Compose benchmark kit](benchmarks/compose-android/README.md).
- **Web routing test:** a person's plain-language wishes per screenshot became the right routing, once one screenshot was named as the base. See the [web routing evaluation](docs/web-routing-evaluation.md).
- **Token cost:** the brief entry point fell from a 3.1 MB dossier to about 15k tokens, and extraction took 15 instead of 24 minutes in the same test.
- **Earlier runs:** see the [executed fidelity evaluation](docs/fidelity-evaluation.md) and the [v0.3 forward test](docs/v0.3-forward-test.md).
- **Current focus:** independent grammar-transfer benchmarks, complete visible-detail extraction, and stronger perceptual evidence on new products with their own content, brand and dynamic data.

## Working from this repository

Requirements: Node.js 24+ and pnpm 11.5.2.

```bash
pnpm install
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
  - [project-local UI evidence contract](skill-sources/designome-ui/references/evidence-contract.md)
  - [benchmark workflow](docs/fidelity-benchmark.md)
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
