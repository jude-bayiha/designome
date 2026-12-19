# Impact and composition

Use the destination task, planned diff, actual imports, style scope, route
configuration and component consumers to determine the smallest safe review
scope. The screenshots supply visual grammar only. The impact map describes
existing dependencies and requested work. Never generate unrelated screens to
complete it.

## Plan before implementation

Write `impact` into the review ledger, or prepare this input separately.
Use project-relative paths with forward slashes. Include all consumers of
shared files, including indirect imports and dynamic routes. Where static
imports are insufficient, verify the bindings against the running product.

```json
{
  "kind": "feature",
  "complete": true,
  "basis": "Both routes use the operation filter. The detail link returns to the filtered register.",
  "changes": [{ "file": "src/Filter.tsx", "reach": "shared" }],
  "dependencies": { "src/Register.tsx": ["src/Filter.tsx"] },
  "screens": [
    {
      "name": "register",
      "files": ["src/Register.tsx"],
      "flows": ["open a filtered record"],
      "composition": "strategic"
    },
    {
      "name": "record",
      "files": ["src/Record.tsx"],
      "flows": ["open a filtered record"],
      "composition": "preserve"
    }
  ]
}
```

From the target root run the project-local helper for the active host.
The default input is `.designome/ui-review-ledger.json`.

```bash
node .agents/skills/designome-ui/scripts/plan-ui.mjs --input impact.json
# Claude Code
node .claude/skills/designome-ui/scripts/plan-ui.mjs --input impact.json
```

For a new ledger add `--scaffold .designome/ui-review-ledger.json`. This
copies the scope, strategic screen names and pinned method metadata, including
file paths, line counts and hashes. It refuses to overwrite an existing file.
It never certifies a read, chooses a layout or supplies an observation. Complete
the remaining fields using the [evidence contract](evidence-contract.md).
For an existing ledger, run the planner without `--scaffold` and retain the
history of corrections.

Record the input as `impact` and the computed `mode` in the 1.5.0 ledger.
Include at least the returned screens and flows in the review scope. The
planner follows `dependencies` from each screen file to its imports. Include
implicit consumers in `files` when a dependency has no static import.
The planner works from supplied facts. Verify those facts again against the
actual diff before delivery, including any files changed during repair.

When the work starts from a known Git revision, set `baseCommit` to the full
pre-change commit ID. Both the planner and final validator then check the
project's tracked changes and untracked, non-ignored files against the inventory.
An unlisted path, unreadable diff or missing revision forces an unresolved
`full` review. Include additions and deletions when renaming a file. Put
unrelated paths such as test logs in `nonUi` with a `file` and a concrete
`reason` for each. The four standard review records are already excluded.
Keep temporary planner inputs outside the project or list them too. When Git is
unavailable, inspect the change list directly and document its basis. Git can
detect an omitted file but cannot determine every dynamic consumer.

- `patch` requires a `local` change with one verified consumer. Inspect the
  affected screen, control, relevant states and its journeys.
- `feature` covers a feature, structural choice, shared change or multiple
  consumers. Replay connected journeys including detail, return and recovery.
- `full` covers a new `product`, `redesign`, a `global` dependency or any
  uncertainty. Include all relevant destination screens. Classify tokens,
  theme providers, shared root styles and application shells as global even
  when names obscure their reach. An incomplete map returns a conservative
  plan with unresolved questions and exit code 1. Resolve them before claiming
  complete coverage. Never mark completeness on the basis of one known import.

Each mode preserves the same method, accessibility, native, component,
collection, taste, evidence and independent comparison checks on its scope.
The validator recalculates the plan and checks each declared screen and flow
against the rendered evidence. Prior 1.4.0 records remain readable. They
do not establish a 1.5.0 plan or a creative decision.

## Compare meaningful compositions

Mark existing layouts `preserve`, new key decisions `strategic` and redesigned
surfaces `redesign`. Use `fixed` with an explicit `constraint` only when the
user or brief prescribes the composition. Do not invent alternatives to a
fixed requirement. For a new product or redesign, identify the principal
surface even when the rest of the work reuses an established pattern.

For each screen in `explore`, add one entry to the ledger's `compositions`.
Sketch two or three arrangements using the same task, content and accepted
rules. Vary information order, grouping, comparison or navigation. Swapping
colors or rounding corners is insufficient. Decide what can be removed and
which relationship gives this product a recognizable identity. Compare the
ease of answering the primary question, fidelity, density, narrow layout and
failure states. Do this before building a single selected implementation.
Use a small rendered probe when the choice depends on uncertain geometry.
Record the final observation after inspecting the selected implementation.

```json
{
  "screen": "register",
  "question": "Which disputed payments require my response today?",
  "answer": "Due date, amount at risk and a direct way to open the case.",
  "signature": "Use the accepted compact date tile and right-aligned tabular amount.",
  "options": [
    {
      "id": "queue",
      "layout": "Deadline groups lead into one chronological register.",
      "tradeoff": "Immediate urgency, with a longer path to compare merchants."
    },
    {
      "id": "split",
      "layout": "Merchant list with a persistent dispute detail pane.",
      "tradeoff": "Easy within-merchant review, with cross-merchant deadlines hidden."
    }
  ],
  "selected": "queue",
  "reason": "The task spans merchants. A single ordered queue keeps the nearest deadline first at narrow widths.",
  "evidenceRef": "evidence.register.ready",
  "renderedFinding": "The first due case, amount and action are visible together above the next deadline group."
}
```

Bind the final observation to a real evidence row for this screen. The
independent reviewer checks that the proposed tradeoffs hold on the rendered
result, including the primary mobile view. A valid record alone cannot
establish that a design decision was good.
