# Install Design DNA

Install accepted guidance without treating the target project's existing UI as visual evidence.

## Read before installation

Context mode defaults to `full`. For explicitly selected experimental packs, first read `scripts/runtime/docs/lossless-context.md` and validate an `install` pack against the request and accepted DNA. Installation packs retain the full matrix, schema and DNA; preflight and ownership checks below remain mandatory.

Read completely before installation:

1. `scripts/runtime/prompts/_shared-contract.md`
2. `scripts/runtime/prompts/16-project-integration.md`
3. `scripts/runtime/docs/installation-contract.md`
4. `scripts/runtime/schemas/request-contract.schema.json`
5. `scripts/runtime/docs/conversational-request-contract.md`
6. The accepted Design DNA supplied by the user

## Workflow

1. Interpret the complete conversational request once. Normalize the target and Design DNA paths, constraints, integration preferences, and explicit write authorization into an `install` request contract. Ambiguous language never grants writes or permission to initialize dependencies.
2. Validate the contract with `validate-request --file <request-contract.json> --operation install`. Stop before target writes when its interpretation is blocked.
3. Require an explicit target-project path and a Design DNA whose status is `accepted`. Confirm that source paths and notes contain no secret or private metadata that must be removed before the accepted file is copied into the target.
   - Each accepted evidence entry with a `crop` exports that fragment into the target documentation. Confirm that the reviewed crops are cleared for the project and their source images are accessible. The installer verifies the original image hash and dimensions.
4. Run `discover --project <target-project>` and resolve the frontend, workspace, shared UI packages and test cwd. If several applications match, select explicitly with an installation CSS entry. Read the concrete component paths, aliases and import evidence; a dependency declaration alone is not usage. Inspect technical facts only: framework, package manager, source roots, CSS entry points, aliases, scripts, installed compatible libraries, styling systems such as Tailwind, existing UI-documentation paths, and applicable agent instructions.
5. Read every `AGENTS.md` and `CLAUDE.md` that applies to the planned target files. Resolve the documentation directory, rule precedence (`complement`, `existing-first`, or `designome-first`), declared existing-rule paths, and styling strategy before writing. Pass the validated contract explicitly to the deterministic helper.
6. Run the read-only diagnostic before the dry-run:

   ```bash
   node <designome-plugin-root>/bin/designome.mjs doctor \
     --project <target-project> \
     --dna <accepted-design-dna.json>
   ```

7. Run a dry-run. Pass `--css-entry` when discovery is absent or ambiguous:

   ```bash
   node <designome-plugin-root>/bin/designome.mjs install \
     --dna <accepted-design-dna.json> \
     --project <target-project> \
     --request <request-contract.json> \
     [--css-entry <project-relative-css-entry>] \
     [--scope <css-selector>] \
     [--docs-dir <project-relative-directory>] \
     [--rule-precedence <complement|existing-first|designome-first>] \
     [--existing-rules <project-relative-path>] \
     [--styling <auto|css-variables|tailwind-utilities|shadcn-components>] \
     [--ui-kit <auto|none|shadcn>] \
     --dry-run
   ```

8. Review every planned create, update, delete, preserve, unchanged, and conflict action. A delete is valid only for obsolete documentation or migrated skill resources owned by the previous manifest whose checksum still matches. Stop on any conflict. When `writesAuthorized` is false, report the preview and stop here.
9. Execute the same command without `--dry-run` and add `--instructions-reviewed` only when `writesAuthorized` is true. The runtime stages and validates files outside the project, journals application, writes the manifest last, verifies the result, cleans temporary state, and rolls back automatically on failure.
10. Verify managed files and marker blocks:

    ```bash
    node <designome-plugin-root>/bin/designome.mjs verify-install \
      --project <target-project>
    ```

11. Verify that the configured documentation directory contains the generated index plus all 51 paths in the v0.3 matrix `documentationProjection` (52 files total). The dossier must include foundations, typed component contracts, 20 UI-domain pattern documents, behavior, coverage, source routing, and governance. Every file must preserve explicit epistemic status; an `unknown` boundary or `proposed` stress test is valid when no accepted claim covers the subject.
12. Execute the install command a second time. Require zero creates, updates, or deletes and a successful verification.
13. Run the target project's relevant checks and report static validation separately from rendered or interaction validation. Audit generated screens later with `workflows/audit.md`.

## Guardrails

- Never install a `draft` or `superseded` Design DNA.
- Never execute a path, preference, or write that differs from the validated request contract.
- Never overwrite a checksum conflict or manually modified managed block.
- Verify both host entry points against the shared resources under `.designome/ui` and `.designome/audit` when exported. Never preserve a stale flat generated document silently. Delete it only through checksum-verified manifest migration; otherwise stop with a conflict.
- Never rewrite `designome.overrides.css` after creating it.
- Never append duplicate imports or Designome guidance blocks.
- Do not inspect target CSS, components, or rendered UI for design extraction.
- Do not copy existing design documentation into the Design DNA. Record it as implementation context and apply the resolved precedence policy.
- When Tailwind is detected, prefer utilities and theme conventions; generated CSS remains a semantic token bridge, not a parallel component system.
- When `components.json` is detected, resolve shadcn/ui project context and prefer installed components, semantic variables, configured aliases, primitive base, and icon library. Never initialize or overwrite components without explicit authorization.
- For compatible React web projects without an established component kit, `--ui-kit auto` proposes shadcn/ui as the implementation baseline. Use `--ui-kit none` to opt out and `--ui-kit shadcn` to express an explicit preference. The Design DNA installer records setup as a proposal. During authorized UI implementation, use the target workspace's package runner and the official shadcn registry to add the needed primitives, then theme them with the accepted DNA.
- Use the accepted iconography rules and the generated `components/component-mapping.md` when selecting icons. Compare real catalog glyphs with the recorded visual traits and check the rendered size before settling on a family.
- Do not add a dependency merely because the target project already uses it.
- Stop when repository instructions prohibit or materially alter the planned writes.
- `doctor` and `--dry-run` are strictly read-only. A missing `package.json` must fail before `.designome`, documentation, CSS, guidance, or manifest files are created.
- A conflict report must preserve the expected owner, recorded checksum, observed checksum, refused operation, and safe resolutions. Never use force overwrite as a silent fallback.
