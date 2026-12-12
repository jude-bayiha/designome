# Target-project installation contract

Installation converts an accepted Design DNA into technical artifacts for a specific project. It is optional for extraction and mandatory before Designome writes to a target project.

The host agent first normalizes conversational installation instructions into a validated request contract. The target path, Design DNA path, integration preferences, and write authorization passed to the runtime must match that contract. Ambiguity never authorizes a target write.

## Ownership boundary

| Artifact                            | Owner                               | Rewrite policy                                                   |
| ----------------------------------- | ----------------------------------- | ---------------------------------------------------------------- |
| Accepted `design-dna.json`          | Designome run plus human acceptance | Replace only with a newly accepted revision                      |
| Generated CSS                       | Designome                           | Replace only when the stored checksum matches the current file   |
| Designome agent guidance block      | Designome                           | Replace the single managed block in place                        |
| Designome skill export              | Designome                           | Regenerate as a versioned unit                                   |
| Generated design documentation      | Designome                           | Replace only when the stored checksum matches the current file   |
| Project-local audit skill           | Designome                           | Replace only when the stored checksum matches the current file   |
| Overrides CSS                       | Target-project user                 | Create once if absent; never rewrite                             |
| Audit configuration                 | Target-project user                 | Create once if absent; preserve project routes and flows         |
| Existing design documentation       | Target-project user                 | Read only when declared; never rewrite or use as source evidence |
| Existing project CSS and components | Target-project user                 | Do not mine for visual rules or overwrite                        |

## Required transactional sequence

1. Run a read-only diagnostic.
2. Resolve and validate the explicit target path and `package.json` prerequisite.
3. Read repository and nested agent instructions applicable to planned files.
4. Inspect technical facts only and produce `integration-plan.json` plus dry-run diff.
5. Stop on ambiguity, prohibited scope, manual modification conflict, or duplicate unmanaged integration.
6. Prepare files in an isolated temporary directory and validate prepared contents.
7. Journal original content, recheck planned checksums, and apply each path atomically.
8. Write `.designome/manifest.json` as the last planned target artifact.
9. Verify the complete installation and rollback every applied action on failure.
10. Remove transaction and staging artifacts, run project checks, and require a second-run zero diff.

The current helper exposes the plan as JSON on standard output. The invoking skill may save that output in the extraction run as `integration-plan.json`.

## Project-local design documentation

The installed `checklist-review.md` points to the single offline catalogue in `.designome/ui/references/vendor/checklist-design`. Its relative path follows the configured documentation directory. The catalogue is present even when both hosts have standalone UI skills.

With `adapter.resourceLayout` set to `shared-v1`, Codex and Claude Code keep separate discoverable entry points and CLI launchers. Each exported UI skill reads the same `.designome/ui/references` and runs the same `.designome/ui/scripts`. Audit references live in `.designome/audit/references`. Keep the shared files with the project when moving it. All licenses, method line ranges and source checksums still apply. The installer needs no symlinks, cache or global installation.

The first upgrade stages the shared resources alongside updates to the host entry points. Its preview also lists retiring copies under previously managed skill references and documentation. Each removal requires a prior manifest entry and a matching checksum, with rollback through the same journal. A missing or edited copy blocks the entire change. Untracked files, standalone skills, evidence ledgers and CSS overrides remain project-owned.

An accepted v0.3 evidence entry can include an optional `crop` in `x,y,width,height` source pixels. The installer verifies the source screenshot hash and dimensions, extracts the checked region, and stages the PNG under `visual-evidence/` inside the documentation directory. The design brief links each evidence ID to its fragment and explains how to inspect it. Identical bounds from the same source share one file. Fragments participate in checksum verification, conflict detection, rollback, and obsolete-document cleanup. The source screenshot must be accessible at install time. A DNA without crop markers installs the textual dossier by itself.

Installation writes human-readable documentation inside the target repository. The default directory is `docs/designome`; repository instructions may select another visible project-relative directory with `--docs-dir`. The v0.3 concept matrix owns a versioned, mandatory projection. The installer always writes a compact design brief as `README.md` plus all 51 projected documents (52 files total). The brief is the entry point: it lists every signature quality, token, rule, component, calibration bound and unknown with its epistemic status, scope, exceptions and evidence references, and a "What the screenshots show" section with every evidence region and its visible summary. It also carries token relationships, rule rationale and dependencies, component part constraints and variant conditions, so it is the only file a generator must read in full. On a real three-region extraction it weighed 88 KB. Confidence, routing, coverage and validation details stay in the topic files, where each token, rule, component and fidelity contract is rendered in full once, in its home file, and every other file that routes it carries one line with its value or statement and a link to that home. The same extraction's dossier fell from 2.4 MB to 0.84 MB with no field lost:

```text
docs/designome/
├── README.md
├── foundations/
│   ├── spatial-composition.md
│   ├── typography.md
│   ├── color-and-themes.md
│   ├── surfaces-and-depth.md
│   ├── iconography-and-assets.md
│   ├── visual-identity.md
│   └── motion.md
├── components/
│   ├── catalogue.md
│   ├── anatomy.md
│   ├── variants-and-density.md
│   ├── states.md
│   ├── composition-and-anti-patterns.md
│   └── component-mapping.md
├── patterns/
│   ├── app-shell-and-navigation.md
│   ├── marketing-and-editorial.md
│   ├── actions-and-controls.md
│   ├── forms-and-data-entry.md
│   ├── search-filter-and-sort.md
│   ├── tables-and-lists.md
│   ├── cards-and-collections.md
│   ├── stats-and-kpis.md
│   ├── charts-and-data-visualization.md
│   ├── status-and-progress.md
│   ├── overlays-and-disclosure.md
│   ├── media-and-galleries.md
│   ├── messaging-and-notifications.md
│   ├── calendars-and-timelines.md
│   ├── maps-and-spatial-ui.md
│   ├── commerce-and-transactions.md
│   ├── authentication-and-onboarding.md
│   ├── settings-and-configuration.md
│   ├── mobile-native-shell.md
│   └── files-and-content-management.md
├── behavior/
│   ├── task-and-information-architecture.md
│   ├── interaction-contracts.md
│   ├── responsive-reflow.md
│   ├── platform-adaptation.md
│   ├── accessibility.md
│   ├── localization.md
│   ├── content-and-voice.md
│   ├── trust-privacy-and-ethics.md
│   ├── content-resilience.md
│   ├── loading-errors-recovery.md
│   └── performance-and-stability.md
└── governance/
    ├── coverage.md
    ├── rules.md
    ├── evidence-and-confidence.md
    ├── unknowns-and-exceptions.md
    ├── calibration.md
    ├── source-routing.md
    └── integration.md
```

Completeness is structural, not evidentiary inflation. The pattern documents expose the 20 UI-domain inspection contracts; `governance/coverage.md` exposes all 65 facets and 20 domain records; `governance/source-routing.md` preserves each screenshot directive. A projected document may contain only `unknown` boundaries and `proposed` stress tests when the accepted Design DNA does not support a stronger claim. It must still exist so agents and humans have a stable place to review and regenerate the subject.

Generated documentation is managed and checksum-protected. Existing project documentation is user-owned. Declare existing paths with repeatable `--existing-rules` options and resolve one precedence policy:

- `complement` keeps existing rules authoritative where they speak and uses Designome for documented gaps;
- `existing-first` makes existing rules authoritative on conflicts;
- `designome-first` makes accepted Designome rules authoritative for generated UI while still reporting conflicts.

Precedence never authorizes deletion or silent rewriting of existing documentation. Applicable `AGENTS.md` instructions may specify these choices in natural language; the invoking agent must pass the resolved values explicitly and the manifest records them.

Installation also exports the project-local `designome-audit` skill to both `.agents/skills/designome-audit` and `.claude/skills/designome-audit`. Codex and Claude Code sessions started inside the target repository can therefore discover the audit workflow without relying on global plugin discovery. Its instructions are the audit workflow of the `designome` skill. Both copies have the same instructions, contract, and references; only the Codex copy carries the Codex-specific `agents/openai.yaml` metadata. Each copy is a checksum-managed artifact. A host directory that already holds a standalone `designome` skill receives no copy, because that skill already provides the audit operation; see [the distribution contract](skill-distribution.md). The exported skill resolves the accepted Design DNA and generated documentation from the project; it never treats implementation code as screenshot evidence.

Installation also exports `designome-ui` to `.agents/skills/designome-ui` and
`.claude/skills/designome-ui`. This project-local skill makes the task-first
component decision, self-contained quality-domain passes, host-neutral rendered
inspection, repeatable browser automation when available, stress states,
responsive checks, final Checklist Design review, and evidence-based quality
gate mandatory for every affected screen and primary flow. It never requires T3
Code or another named agent product. It carries attributed component-selection
references and records rejected alternatives instead of selecting primitives
from resemblance alone. A
recognized standalone `designome-ui` distribution remains owned by the skill
manager and is not overwritten. Once exported, each copy is checksum-managed by
the DNA installation; only the Codex copy includes `agents/openai.yaml`.

An independently installed [standalone audit or UI distribution](skill-distribution.md) remains owned by the skill manager and is preserved when its bundle marker is present and its entry point is not already DNA-managed. DNA installation does not downgrade it to the lightweight export or claim its files in the DNA manifest. Existing DNA-managed skill conflicts still require resolution.

The installer creates `.designome/audit.config.json` once as a project-owned starting point. Projects may change the URL, routes, viewports, scenarios, LTR or RTL directions, flows, requested audit layers, and output directory without triggering a managed-file conflict. Verification requires the file to remain present but never rewrites its contents.

## Repository-native styling

The `auto` styling strategy detects supported technical markers. A `components.json` file selects the `shadcn-components` adapter, Tailwind dependencies or directives select `tailwind-utilities`, and other projects receive `css-variables`. An explicit strategy may be passed when repository instructions require it.

`--ui-kit auto` reuses detected shadcn/ui source components. With automatic styling, it also proposes shadcn/ui setup for a React web target when no existing kit is detected. An explicit styling strategy takes precedence over the automatic proposal. `--ui-kit none` disables the automatic shadcn/ui preference, and `--ui-kit shadcn` records an explicit setup preference when no `components.json` exists. The installer records proposals and leaves dependency changes to authorized UI implementation.

The generated CSS is a semantic token bridge. In Tailwind projects, generation guidance requires existing utilities and theme conventions before new component CSS. In shadcn/ui projects, guidance also preserves installed source components, semantic variables, aliases, primitive base, and icon library. Detection changes the implementation adapter only and never turns target CSS or components into visual evidence.

Generated `components/component-mapping.md` carries proposed technical guidance, including how to select a compatible icon family from official catalogs using the accepted Iconography document. Reuse an existing family if it fits. A new choice requires checking exports, coverage and license, then validating representative glyphs in the rendered UI.

## Portable CSS rules

- Prefix custom properties with `--designome-`.
- Place generated rules in a named layer such as `@layer designome.tokens` and `@layer designome.components`.
- Support an optional `[data-designome]` scope when the user does not want global tokens.
- Keep generated CSS separate from `designome.overrides.css`.
- Add an import once, using stable managed markers when an existing entry file must be edited.
- Emit semantic relationships from accepted Design DNA; do not invent exact values during installation.

The first adapter accepts exactly `:root` or `[data-designome]` as scope. It discovers one supported global CSS entry or requires an explicit project-relative `--css-entry` when discovery is missing or ambiguous.

Example managed import:

```css
/* designome:generated-import:start */
@import './designome.generated.css';
/* designome:generated-import:end */
```

## Managed agent guidance

The installer adds the same compact block to `AGENTS.md`, read by Codex, and to `CLAUDE.md`, read by Claude Code. It creates either file when it is missing. When `CLAUDE.md` already imports `AGENTS.md` with an `@AGENTS.md` line and does not yet contain a managed block, the installer leaves `CLAUDE.md` unchanged because Claude Code already reads the `AGENTS.md` block:

```markdown
<!-- designome:guidance:start -->

## Designome-generated UI

Read `.designome/design-dna.json` and the installed Designome skill before generating UI. Preserve claim status, use the generated CSS tokens, cover applicable business states and stress cases, and run the Designome audit after generation.
<!-- designome:guidance:end -->
```

On later runs, replace the content between the same markers. Never append a second block. If no safe applicable instruction file exists, create a scoped file only when repository rules allow it.

Guidance is not enforcement. Critical requirements also need schema validation, project checks, and generation audit.

## Manifest and conflict handling

The manifest records at least:

- Design DNA ID, revision, and content hash;
- documentation-layout and installer versions;
- generated documentation directory, styling adapter, existing-rule paths, and precedence policy;
- managed path, ownership class, and last written hash;
- import target and marker IDs;
- target-project technical adapter;
- creation time and latest successful verification.

Before replacing a managed file, compare its current hash with the manifest. A mismatch means the file was modified outside Designome. The default action is `conflict`: preserve the file, write nothing to it, and report the exact resolution choices. Adoption or forced replacement requires explicit authorization.

When a layout upgrade makes a previously managed documentation path obsolete, the installer deletes it only if the previous manifest owns it and its current checksum still matches. A missing or manually edited obsolete file is a blocking conflict. The migration therefore does not weaken managed-file protection or silently discard human edits.

Writes require `--instructions-reviewed`. A conflict blocks the complete installation and returns exit code 2. The manifest is written last, and a failed write or post-install verification rolls completed changes back.

`designome doctor` never repairs or writes. It reports an interrupted transaction as `INSTALLATION_RECOVERY_REQUIRED`. The next write-authorized install or orchestrated resume uses the journal to restore backups before it replans. See [Transactional installation and doctor](transactional-installation.md).

## Regeneration behavior

New screenshots create a new candidate Design DNA; they do not mutate an accepted contract silently. After review and acceptance:

- update managed files in place;
- preserve all user-owned overrides;
- replace, never duplicate, marker blocks and imports;
- list semantic changes and migration impact;
- rerun project validation and the second-run no-diff test.

Removing Designome should be equally bounded: delete only manifest-owned generated files and managed marker blocks, then report any preserved overrides or conflicts.

## Workspace-aware integration

Use [target discovery](project-discovery.md) before selecting styling or component
implementations. The supplied project path owns DNA and instructions; it need not
be the frontend package. An explicit CSS entry selects its owning declared
workspace package. Multiple frontend candidates require selection. Reuse paths
and import evidence appear in the integration dossier and managed agent guidance.
Package declarations and library configurations establish technical facts only;
they neither prove usage nor establish visual fidelity.
