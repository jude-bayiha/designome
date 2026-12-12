# Lisipe non-regression benchmark

Lisipe is the sole champion. Each campaign compares one pinned Designome revision with that same accepted product on a financial operations simulation. Five independent generations measure repeatability. Every result stays in the denominator. The [task brief](brief.md) is a reusable proposed specification. The original private brief, three Northwind screenshots, accepted cumulative DNA, champion evidence and reference budget are not distributed. There are no published scores for this protocol in this directory.

The local CLI prepares inputs, archives attempts, builds a blind comparison and checks the decision. It never calls a model, visits the live champion or simulates a browser pass. The source holder, generation host, browser operator and two reviewers supply their own evidence. Use Node 24+ with repository dependencies installed. Run commands from the repository root.

## 1. Pin the private inputs

```bash
CLI=benchmarks/lisipe/cli.mjs
PRIVATE="$HOME/designome-bench/lisipe"
WORK="$PRIVATE/campaign-01"
mkdir -p "$PRIVATE"
cp benchmarks/lisipe/config.example.json "$PRIVATE/config.json"
node "$CLI" template > "$PRIVATE/capture-template.json"
```

Fill [the configuration](config.example.json) locally. Paths resolve relative to that file. Leave all private artifacts outside the repository.

- Set `version` to the exact candidate revision, `model` to its pinned model ID and `configuration` to the reasoning effort, locked environment or scaffold digest, browser build and all other fixed host settings. Include the locale, fixture clock and generation command without secrets. Reuse them for all five trials.
- Enter the actual per-trial budget in seconds, total tokens and USD at list price. Include repairs in that allocation. Missing or unknown values cannot be used as zero.
- Supply the private brief, accepted v0.3 DNA with reviewed crop markers, and three original files in DNA order. To establish a new series using the public brief, explicitly set `brief` to its absolute path and record that change. Only compare campaigns with equivalent inputs. Never describe the public brief as the original.
- Pin `champion.version` to the accepted Lisipe build. Put its real browser evidence in `champion.evidence` following the contract below. Keep the same frozen set for subsequent comparable campaigns. Do not substitute another product, a previous challenger or a moving URL.

## 2. Capture the champion and every completed trial

Use a clean browser profile and deterministic data for each replay. Capture the visible viewport at device scale 1 for desktop (1440 × 900) and phone (390 × 844), each in light and dark. The template lists all 32 required PNG filenames. Use its `replay` object as the starting content of `replay.json` in the same directory. Keep raw traces and other files outside this directory. Omit identifying metadata, paths, build labels and reviewer hints from screenshots and observations.

| Capture suffix | Evidence to collect in each profile                                                                                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pilotage`     | Change the period, reconcile displayed balances and follow a signal to its scoped queue.                                                                                                                                   |
| `filters`      | Search and combine constraints, check the count and export, trigger zero matches, reset and verify Back restores the filtered context.                                                                                     |
| `payment`      | Open PAY-1046 by keyboard and follow its related disputes. Record the actual payment and all linked dispute IDs.                                                                                                           |
| `dispute`      | Record the selected dispute and the record actually opened by the response action in that context, then the payment reached on return. Only LIT-1043 belongs to PAY-1046. Send the response and verify release on closure. |
| `refund`       | Cancel, reject invalid amounts, then confirm a valid partial refund once. Record the refundable balance before and after and the applied amount as positive integer euro cents. Check the payout and activity log too.     |
| `payout`       | Suspend and resume the correct batch. Verify the reason, state and journal.                                                                                                                                                |
| `merchant`     | Follow a merchant into its scoped payments. Exclude unrelated records.                                                                                                                                                     |
| `recovery`     | Force a failed submission, preserve inputs and retry once. Check focus, theme persistence, reflow and empty, single, few, typical, many and extreme record counts.                                                         |

Exercise the response action from the filtered dispute queue before opening a row directly. Record the actual result even if a different path reaches the intended case. In `contextualOrClearlyGlobalAction`, record the visible label, active filter and opened case. An action presented as contextual must respect the selected or sole filtered record. For an explicitly global shortcut, verify that its scope and destination are clear, and separately exercise the contextual path for `openedDispute`. An ambiguous scope fails the check. LIT-1042 is the negative control.

For every check supply a Boolean `passed` and a concrete `observed` result with the relevant state, record IDs, counts or measurements. Record what actually happened, including wrong IDs and financial effects. The CLI checks dimensions, decodability, distinct images, the contextual relationship and refund arithmetic. It rejects missing evidence. It cannot derive interactions from pixels. Keep the original browser traces for independent verification.

## 3. Prepare and record five trials

```bash
node "$CLI" prepare --work "$WORK" --config "$PRIVATE/config.json"
```

Preparation refuses an existing workspace. It checks source hashes and dimensions against accepted DNA, projects the written dossier and extracts only accepted subregions. It freezes the private plan, including hashes of the brief, configuration, DNA, originals, champion evidence and generator packet. Retain these files and command receipts. The host must inspect the packets before handoff and enforce isolation.

Give each fresh, network-isolated generation session **only its own** `packets/1` through `packets/5` and the same neutral technical environment. Each packet contains [generation instructions](generator.md), the frozen product brief, the dossier with reviewed fragments and the candidate UI workflow in `.designome/ui`, including offline methods, licenses, the impact planner and validators. The packet hash covers all these files. Retain the generator’s ledgers and validator output while independent comparison is pending. Do not mount the repository, original screenshots, raw DNA, work directory, other sessions, champion, evaluation files or key. The CLI checks declared identities and hashes. Filesystem isolation, truthful host records and reviewer independence require operator controls.

For trial 1, create a separate staging directory and use its private template after generation.

```bash
ATTEMPT="$PRIVATE/trial-1-initial"
mkdir "$ATTEMPT"
cp "$WORK/templates/1.json" "$ATTEMPT/run.json"
# Fill run.json, add the application snapshot and real browser evidence.
node "$CLI" record --work "$WORK" --run 1 --attempt "$ATTEMPT"
```

Repeat for trials 2 through 5. In each attempt directory supply the following.

- `run.json` with the unchanged plan and observed conditions, actual generator and unique fresh session ID, explicit access declarations, critical flag, outcome and reason. If the observed settings diverged, preserve the evidence and stop the comparison. Do not relabel a changed run.
- Measured incremental `wallTimeSeconds` and `usage` on every attempt, including failures. Follow the [shared runner](../shared/run-arm.mjs) fields. Count input, output, cache reads and cache writes once, including subagents, with `listCostUsd` for the same scope. Preserve raw host logs privately.
- `app/` with a runnable snapshot, lockfile and reset instructions, excluding dependencies, build caches, secrets and symlinks. `evidence/` contains the exact capture set and replay. Both are required for `completed`. Every archived file is hashed.
- Use `repair-required` with a specific finding and the current app for a local correction. Keep incomplete traces in a separate `logs/` folder. Continue in the same session on the same app. Stage a fresh attempt directory, set `previous` to the previous receipt's `hash`, record only incremental usage and replay the corrected result. Never replace the original archive or count a repair as a new trial.
- Use terminal `failed` with a concrete reason for an exhausted or blocked attempt. Retain any partial app and logs. A failed trial counts as zero. A completed weak app must stay in the blind comparison. Missing records, unmeasured usage and pending repairs keep the campaign incomplete.

## 4. Review and decide

```bash
node "$CLI" blind --work "$WORK"
# Collect the two independently completed ballot copies outside review/.
node "$CLI" evaluate --work "$WORK" \
  --evaluator "$PRIVATE/evaluator.json" --human "$PRIVATE/human.json"
# Recheck the archived ballots and report against the same evidence.
node "$CLI" evaluate --work "$WORK"
# Produce a report for review before publication, including failed trials.
node "$CLI" summary --work "$WORK" > "$PRIVATE/summary.json"
```

The blind board shuffles the champion and every completed trial together once. Give only a read-only copy of `review/` to an independent evaluator and a separate human reviewer. Both use the [same rubric](rubric.md) and complete a private copy of `ballot.json`. Keep `key.json`, costs, identities, failure logs, rankings and provenance hidden until both ballots are final. Report prior recognition of an interface as a limitation. The first valid evaluation archives both ballots and the report in `result.json` without overwriting earlier results.

Each reviewer must find at least one better dimension and no worse dimension for a trial to surpass Lisipe. An all-equal comparison cannot win. The report includes each dimension, first-pass successes, every failure and repair, and aggregate time, token and cost measurements. **At least 4 of 5** must surpass Lisipe in both reviews. Any candidate critical finding, failed required replay, isolation breach or budget overrun blocks the whole campaign, including earlier attempts. The report retains negative champion observations in `champion.replayFailures` and `championFindings`. The champion must supply complete evidence even for failed actions. Its defects never relax candidate requirements. Technical checks never override the two judgments.

If both reviewers identify a regression on the same dimension, the campaign is blocked even if the other four trials win. The summary includes the pinned versions and model, budget, verdicts and measured time, tokens and list cost for each trial, including repairs and failures. Check those identifiers before sharing. Keep the full report, private settings, evidence and free-text reviews local.

Exit 1 means invalid or incomplete evidence. Exit 2 means a valid blocked report. Exit 0 on evaluation means eligibility for a separate human decision. The CLI never promotes a challenger or changes the champion. Archive unsuccessful campaigns too. Five repetitions describe this task and setup only.

Run the offline checks with `node --test tests/benchmarks/lisipe*.test.mjs`. Their temporary images, usage and votes are synthetic contract fixtures.
