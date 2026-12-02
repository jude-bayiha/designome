# Orchestration and host-agent contract

`designome run` coordinates the complete Designome workflow without moving visual reasoning or UI generation into the deterministic runtime.

## Responsibility boundary

| Actor             | Responsibilities                                                                                                                                                                                                                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Designome runtime | Environment diagnostic, run initialization, semantic validation, persistent state transitions, transactional installation, capture plan, evidence normalization checks, mechanical evaluation, report generation                        |
| Host agent        | Conversational request normalization, screenshot reasoning through the extract operation of the `designome` skill, target-interface implementation, real browser or native-device control, interaction execution, perceptual comparison |
| Human             | One mandatory normal-workflow decision: accept or reject the draft Design DNA                                                                                                                                                           |
| Browser adapter   | Stable typed recording surface that normalizes host-browser observations into audit evidence 1.0 and Audit Contract 2.0 verification links                                                                                              |

The runtime never claims to generate the target interface, control the host's integrated browser or device facility, or make a deterministic perceptual judgment.

Native runtimes use the capability-driven protocol in
`skill-sources/designome-ui/references/native-validation.md`. The host selects an
authorized device facility or configured automation harness and records the
actual target. Expo Web, a responsive browser, unit tests and a successful
bundle cannot substitute for opening the native application. If the host has no
native target, the workflow remains `target-validation-required` rather than
claiming completion.

## Persistent workflow

Start a run from the directory that should own the local active-run pointer:

```bash
designome run \
  --source /absolute/reference.png \
  --request /absolute/request-contract.json \
  --project /absolute/target-project \
  --css-entry src/styles/globals.css
```

The command creates `.designome/runs/<workflow-id>/workflow-state.json`. Every step records an owner, status, attempts, artifacts, timestamps, and an actionable error. `run-plan.json` separately records request-routed axes/domains, all five facet IDs for each axis stage, and whether final visual routing is deferred to source evidence. `designome run --resume` loads `.designome/active-run.json`, validates version `1.0.0`, and resumes the first non-completed step.

The ordered steps are:

1. `doctor`
2. `initialize-run`
3. `extract-design-dna` — host-agent handoff
4. `accept-design-dna` — human handoff
5. `install-design-dna`
6. `implement-interface` — host-agent handoff
7. `capture-browser-evidence` — host-agent and adapter handoff
8. `evaluate-audit`
9. `finalize`

Inside `extract-design-dna`, the host follows the 18-stage v0.3 prompt plan: orchestration, source evidence, 13 independently routed specialist axes, synthesis, optional integration, and later audit. An all-purpose source defers specialist admission until visible regions are classified. A request made exclusively of `only` directives can pre-route the affected axes and UI domains. System governance always runs, and final synthesis still emits all 65 facet and 20 domain coverage records.

The state machine uses `pending`, `in-progress`, `awaiting`, `completed`, `failed`, and `skipped` per step. Workflow state uses `running`, `awaiting-human`, `awaiting-host`, `failed`, or `completed`. Completed steps are not rerun. A failed deterministic step is replanned and retried on resume.

## Normal handoffs

The extraction handoff names `skill: designome` and `operation: extract`. After the host agent writes the draft `design-dna.json` to the path in that handoff:

```bash
designome run --resume
designome run --resume --accept-dna
```

The second command is the explicit human acceptance. It records the actor, time, workflow ID, document ID, and revision under `extensions.designomeAcceptance` before installation.

After the host agent completes the target interface:

```bash
designome run --resume --host-event implementation-complete
```

The returned capture handoff contains `planPath`, the `designome/audit` adapter export, and the required evidence output path. After the adapter finalizes real observations:

```bash
designome run --resume \
  --host-event evidence-complete \
  --evidence /absolute/target-project/.designome/runs/<workflow-id>/audit/external-evidence.json
```

Additional human approval is required only for a destructive write, ownership conflict, applicable repository instruction, or real product decision. Host handoffs are execution boundaries, not approval prompts.

For a 2.0 plan, prepare `verification.bindings` from the generated obligation IDs before the final capture. Bindings name exact target contexts and source references; they do not count as evidence. The adapter records `checkRef` on perceptual observations, `captureRef` on context-specific interaction or accessibility checks, and `recordFidelityMeasurement` values for measurement checks. Legacy evidence cannot be promoted by changing a version field.

## Interrupted and resumed example

If installation fails after application starts, the transaction rolls back and the step is stored as `failed`. The next `designome run --resume` re-runs read-only diagnostic and planning, recovers an interrupted journal if present, and retries from installation. It does not repeat extraction or acceptance.

An executable integration test covers this sequence in `tests/runtime/orchestration-transaction-audit.test.mjs`.

If evaluation rejects an old, stale, malformed, or changed evidence file, the capture step returns to an explicit host handoff with `AUDIT_EVIDENCE_RECAPTURE_REQUIRED` or the relevant validation code. The state preserves completed extraction, acceptance, installation, and implementation steps. Resuming with `--host-event evidence-complete` requires a newly supplied evidence path, so the workflow does not loop over an already rejected file.
