# UI review evidence contract

Every generated or materially revised interface must leave two project-local
records:

- `.designome/ui-review-ledger.json` proves that every required quality method
  was considered, fully read when applicable, exercised against rendered UI,
  corrected when needed, rerendered, and regression-tested.
- `.designome/component-provenance.json` proves how each material component
  need was satisfied by the project's configured component system.

These records are evidence indexes, not substitutes for the captures, DOM
inspection, interaction checks, or test results they reference. Use project-
relative paths and SHA-256 hashes so another agent can verify the same files.
Before and after captures must be decodable PNG files, not files that merely
have an image extension or signature. A changed correction uses distinct
before and after files after canonical path resolution; lexical aliases and
symbolic links to the same file are not distinct evidence. Their pixel hashes
may legitimately match when the fix
affects semantics, focus, keyboard behavior, or another non-pixel property.

## Review ledger

Use schema version `1.2.0`. Declare the implementation scope, browser facility,
brand-lockup decision, collection-cardinality review, method records, and
evidence rows.

```json
{
  "schemaVersion": "1.2.0",
  "browser": {
    "facility": "playwright",
    "reason": "The project already provides repeatable browser tests."
  },
  "scope": {
    "framework": "react",
    "componentSystem": "shadcn",
    "interactive": true,
    "motionPresent": true,
    "mobileFacing": true,
    "userCorrectionsPresent": false,
    "screens": ["payment detail"],
    "flows": ["refund a payment"],
    "states": ["ready"],
    "viewports": [{ "width": 1440, "height": 900 }],
    "brandLockup": {
      "status": "single-line",
      "reason": "The shell needs only the product mark and name.",
      "evidenceRef": "evidence.payment.ready"
    },
    "collectionReview": {
      "applicability": "not-applicable",
      "reason": "This scoped detail screen contains no dynamic collection.",
      "collections": []
    }
  },
  "methods": [
    {
      "id": "emil-design-eng",
      "applicability": "applicable",
      "reason": "The screen contains interactive rows and overlays.",
      "source": {
        "kind": "bundled-full",
        "version": "<pinned commit>",
        "sourceUrl": "<pinned upstream URL>",
        "license": "MIT",
        "files": [
          {
            "path": ".agents/skills/designome-ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md",
            "sha256": "<sha256>",
            "lineCount": 684,
            "readLineCount": 684,
            "readStatus": "complete"
          }
        ],
        "selectedFiles": []
      },
      "evidenceRefs": ["evidence.payment.ready"]
    }
  ],
  "evidence": [
    {
      "id": "evidence.payment.ready",
      "screen": "payment detail",
      "flowRefs": ["refund a payment"],
      "route": "/payments/PAY-1048",
      "state": "ready",
      "viewport": { "width": 1440, "height": 900 },
      "inspection": {
        "facility": "playwright",
        "observation": "Row actions retain focus and the menu opens from its trigger.",
        "domChecks": ["menu has an accessible name"],
        "interactionChecks": ["open, escape, focus restoration, rapid reopen"]
      },
      "before": { "path": "evidence/payments-before.png", "sha256": "<sha256>" },
      "correction": {
        "status": "changed",
        "summary": "Anchored the menu to its trigger and restored focus on close.",
        "files": ["src/payments.tsx"]
      },
      "after": { "path": "evidence/payments-after.png", "sha256": "<sha256>" },
      "regression": {
        "command": "pnpm playwright test",
        "result": "passed",
        "artifact": { "path": "evidence/playwright.log", "sha256": "<sha256>" }
      },
      "limitations": []
    }
  ]
}
```

For a screen with a dynamic collection, set `collectionReview.applicability` to
`applicable` and declare every surface. The task and expected growth choose the
presentation; the current fixture count does not. Each case references a
distinct evidence row whose `screen`, `collectionRef`, `cardinality.regime`, and
`cardinality.count` match the declaration.

```json
{
  "collectionReview": {
    "applicability": "applicable",
    "reason": "Operators compare payments across stable attributes.",
    "collections": [
      {
        "id": "payments",
        "screen": "payments register",
        "task": "Compare and locate transactions.",
        "presentation": "table",
        "growthStrategy": "Server pagination and sorting after the ordinary page size.",
        "cases": [
          { "regime": "empty", "count": 0, "evidenceRef": "evidence.payments.empty" },
          { "regime": "single", "count": 1, "evidenceRef": "evidence.payments.single" },
          { "regime": "few", "count": 3, "evidenceRef": "evidence.payments.few" },
          { "regime": "typical", "count": 20, "evidenceRef": "evidence.payments.typical" },
          { "regime": "many", "count": 500, "evidenceRef": "evidence.payments.many" },
          { "regime": "extreme", "count": 5000, "evidenceRef": "evidence.payments.extreme" }
        ]
      }
    ]
  },
  "evidenceRowCardinalityFields": {
    "collectionRef": "payments",
    "cardinality": { "regime": "few", "count": 3 }
  }
}
```

`empty` is exactly 0 and `single` exactly 1. `few`, `typical`, `many`, and
`extreme` use strictly increasing realistic counts. Defaults of 3, 20, 500,
and the highest realistic backend or schema bound are recommended when the
product supplies no stronger limits. The cases use the production data boundary
and component architecture; they are not hand-built markup variants.

`brandLockup.status` is `single-line`, `functional-secondary-line`, or
`not-applicable`. A functional second line must declare `functionalRole` as
`workspace`, `organization`, `environment`, or `account`. A generic category,
slogan, or descriptive sentence is never a valid functional role.

List every method below exactly once. An applicable method needs a complete
source read and must reference rendered evidence for every screen declared in
the review scope. Ledger-wide screen coverage is not enough when an individual
method skipped a screen. A method may be `not-applicable` only with a specific
scope reason; omitting it is never equivalent to not applicable.

- `better-layout`
- `better-typography`
- `better-colors`
- `better-ui`
- `better-writing`
- `better-accessibility`
- `emil-design-eng`
- `better-motion`
- `review-animations`
- `mobile-native`
- `break-ui`
- `frontend-testing-debugging`
- `shadcn`
- `react-best-practices`
- `better-interface`
- `learn-taste`
- `checklist-design`

Set `source.kind` to `bundled-full` for the pinned source described by
`references/method-inventory.json`. Copy its `version`, `sourceUrl`, and
`license`, and list every `requiredFiles` entry in inventory order with a
complete read count. The validator resolves each project-local file, verifies
its digest and line count, and binds it to that exact method.

When an inventory entry contains `routedFiles`, add every reference selected for
the current task to `source.selectedFiles`. Each selected entry contains the
same file evidence plus a concrete `reason`. Checklist Design requires at least
one matching catalogue checklist. React's full compiled guide is required;
individual rules may be selected when a focused inspection needs them.

`source.kind: portable-fallback` is legal only when the inventory explicitly
marks the method `portable-fallback` because redistribution is not authorized.
It requires the recorded fallback reason and a complete read of the exact
portable file. A portable summary cannot replace a bundled full source merely
to reduce reading effort.

`review-animations` is applicable whenever the resulting interface contains
motion. `mobile-native` is applicable to mobile-facing web UI. `shadcn` and
`react-best-practices` follow the actual component system and framework.
`learn-taste` is applicable when the work incorporates user corrections.

For `emil-design-eng`, inspect the real hover, pressed, focus, overlay origin,
tooltip delay, reversal, interruption, and feedback states that exist in scope.
Record DOM/style checks and real interaction checks. When motion exists, finish
with `review-animations`, including reduced-motion behavior. Never describe
motion absent from the source as observed Design DNA; destination motion is a
proposed product decision until validated.

When a project-configured external source method is selected, set `source.kind`
to `external` and add a matching entry to the
ledger's `externalProcedures` array. The entry declares `methodId`, `path`,
`sha256`, `lineCount`, `version`, `sourceUrl`, `license`, and
`authorization: "project-configured"`. The external file must contain YAML
frontmatter whose `name` equals the method id. Read that exact source completely
and record its actual line count and complete read count. Never claim that a
partial excerpt represents the method. The portable baseline remains available
on a machine where the external skill is not installed.

## Component provenance

Use schema version `1.0.0`. This contract is library-neutral. Name the actual
configured component system and record one decision for every material
component need.

The resolution order is mandatory:

1. reuse a suitable component already in the project;
2. search the configured library or registry;
3. install the official component when available and authorized;
4. compose official primitives when no single component fits;
5. create a custom component only with the search, rejected candidates, and
   exception documented.

Every decision identifies its need, resolution, search result, final source and
import, and rendered evidence references. A custom exception without a completed
library search fails validation.

## Validate before delivery

Run the copy installed for the active host, for example:

```bash
node .agents/skills/designome-ui/scripts/validate-ui-review.mjs --project .
```

Use `.claude/skills/designome-ui/scripts/validate-ui-review.mjs` when that is the
active installed copy. A failure blocks a completion claim. Missing browser
authorization or tooling remains an explicit incomplete result; it is never
converted to static proof or a 9/10 score.
