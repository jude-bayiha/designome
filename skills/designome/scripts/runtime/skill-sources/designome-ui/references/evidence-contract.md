# UI review evidence contract

Every generated or materially revised interface must leave three project-local
records, plus a fourth record when the target has a native runtime:

- `.designome/ui-review-ledger.json` proves that every required quality method
  was considered, fully read when applicable, exercised against rendered UI,
  corrected when needed, rerendered, and regression-tested.
- `.designome/component-provenance.json` proves how each material component
  need was satisfied by the project's configured component system.
- `.designome/taste-ledger.json` proves that the conversation was reviewed for
  confirmed design corrections, even when no correction was found.
- `.designome/native-validation.json` proves that a native application was
  opened, controlled, captured, and inspected on each scoped platform. Read
  [native application validation](native-validation.md) for its conditional
  contract. Expo Web and browser emulation cannot satisfy it.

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

Use schema version `1.5.0`. Record [impact and composition](impact.md) before
implementation. Declare the implementation scope, rendered facility,
brand-lockup decision, collection-cardinality review, method records, and
evidence rows.

```json
{
  "schemaVersion": "1.5.0",
  "mode": "patch",
  "impact": {
    "kind": "local",
    "complete": true,
    "basis": "Only payment detail imports this action. No shared style changed.",
    "changes": [{ "file": "src/payments.tsx", "reach": "local" }],
    "screens": [
      {
        "name": "payment detail",
        "files": ["src/payments.tsx"],
        "flows": ["refund a payment"],
        "composition": "preserve"
      }
    ]
  },
  "renderedInspection": {
    "facility": "playwright",
    "reason": "The project already provides repeatable browser tests."
  },
  "scope": {
    "framework": "react",
    "componentSystem": "shadcn",
    "interactive": true,
    "motionPresent": true,
    "mobileFacing": true,
    "nativePlatforms": [],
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
            "path": ".designome/ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md",
            "sha256": "<sha256>",
            "lineCount": 684,
            "readLineCount": 684,
            "readStatus": "complete"
          }
        ],
        "selectedFiles": []
      },
      "evidenceRefs": ["evidence.payment.ready"],
      "applications": [
        {
          "screen": "payment detail",
          "sourceRef": {
            "path": ".designome/ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md",
            "lineStart": 214,
            "lineEnd": 220,
            "quote": "Animate from the trigger origin."
          },
          "disposition": "changed",
          "decision": "The refund menu now scales from its invoking control.",
          "renderedFinding": "The refund menu previously appeared detached from its trigger and now opens from the invoking control without covering the amount.",
          "requirementEffect": "The cited origin requirement determines the menu transform origin and preserves the payment context.",
          "evidenceRefs": ["evidence.payment.ready"],
          "implementationRefs": ["src/payments.tsx"]
        }
      ]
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
  ],
  "qualityComparison": {
    "mode": "standalone",
    "reason": "No accepted earlier interface exists for this product.",
    "reviewer": {
      "independent": true,
      "name": "independent absolute review"
    },
    "standard": "absolute-excellence",
    "referenceContext": {
      "admittedViewCount": 1,
      "confidence": "constrained",
      "statement": "One admitted view establishes the visible grammar while leaving unseen variants uncertain.",
      "limitations": ["The source does not establish responsive, dark-theme, or alternate-state behavior."]
    },
    "dimensions": [
      {
        "id": "composition",
        "verdict": "excellent",
        "finding": "The rendered payment detail establishes one dominant decision area without fragmenting the supporting evidence into equal-weight cards.",
        "basis": {
          "kind": "rendered-quality",
          "statement": "The complete rendered screen was independently inspected at the intended desktop and constrained widths."
        },
        "evidenceRefs": ["evidence.payment.ready"]
      }
    ],
    "verdict": "passes"
  }
}
```

The abbreviated example shows one dimension for readability. A valid standalone
ledger includes exactly these five: `composition`, `product-intelligence`,
`visual-finish`, `usability`, and `robustness`. Every dimension needs a concrete
finding and rendered evidence. `product-intelligence` also needs a
`target-requirement` basis with an exact project-relative brief quote. All five
must be `excellent` for `passes`. Use `repair-required` with a pending
remediation for an actionable defect, or `incomplete` when the judgment cannot
yet be evidenced.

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
source read, rendered evidence for every screen, and an `applications` record
for every selected source file on every scoped screen. Each application cites
an exact source path, line range, and verbatim requirement, then records the
screen-level decision, a concrete `renderedFinding`, and the
`requirementEffect` on that screen. `changed` requires rendered evidence and
implementation paths; `verified-no-change` additionally requires a concrete
`noChangeReason`; `not-applicable`
requires a concrete screen-level reason. The validator opens the cited source,
checks that the quote occurs inside the stated lines, binds evidence to the same
screen, rejects substantially reused screen-agnostic findings, and fails when a
completely read file was never applied. Ledger-wide screen coverage, repeated
boilerplate, or a generic screenshot is not enough.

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
motion. `mobile-native` is applicable to mobile-facing web UI, never to React
Native or another native runtime. Native scopes instead use the native
validation protocol and must declare `scope.nativePlatforms`. `shadcn` and
`react-best-practices` follow the actual component system and framework.
`learn-taste` is always applicable. It must review the conversation and either
record every confirmed correction in the taste ledger or explicitly record that
no confirmed correction exists. Agent suggestions remain `proposed` until the
user confirms them.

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

## Taste ledger

Use schema version `1.0.0`. `conversationReview.status` is always `complete`,
with a summary and `confirmedCorrectionsPresent`. When it is true, preserve the
user evidence, rejected and accepted alternatives, reason, scope, durable rule,
destination, disposition, and rendered evidence for every correction. When it
is false, `corrections` is empty and the summary explicitly says the
conversation was reviewed. Its boolean must match
`ui-review-ledger.scope.userCorrectionsPresent`. A persisted rule must point to
an existing project file. Unconfirmed agent ideas belong only in
`agentSuggestions` with `status: proposed`.

## Champion–challenger comparison

When an accepted earlier interface exists, use
`qualityComparison.mode: champion-challenger`. Keep the generator blind to the
champion when the benchmark requires it, then use an independent review pass to
compare composition, product intelligence, visual finish, usability, and
robustness. Each dimension needs a finding, a basis and rendered evidence.
`rendered-quality` may ground perceptual and interaction craft. `shared-task` or
`target-requirement` must cite an exact project-relative brief path, line range
and quote. Product-intelligence judgments always use one of those task-bound
bases. A capability present only in the champion cannot make the challenger
`worse` unless the target brief or shared task independently requires it; record
it as a proposed opportunity instead. This prevents a quality comparison from
turning into feature copying. The champion is a floor, never a ceiling.
`surpasses` requires at least one evidenced improvement and no regression or
incomplete dimension. A `worse` or `incomplete` dimension also needs a
`remediation` object with `kind` (`local-repair`, `structural-rework`, or
`verification-gap`), `action`, `status` (`pending` or
`unresolved-after-attempt`), and `attempts`. An unresolved attempt also records
the concrete `blocker`; a generic quality judgment is not a blocker.

Use top-level `repair-required` while an actionable issue is pending. The
validator returns a valid contract with `workflowStatus: repair-required` and
exit code 3. This is a continuation signal: keep the current project and agent,
apply the correction, rerender the affected scope, replay the focused tests,
and compare again. Do not treat it as a failed run or regenerate from zero.
Reserve terminal `does-not-surpass` for findings still unresolved after at
least one documented attempt or for a concrete blocker outside the authorized
scope.

Use `standalone` only when no accepted baseline exists. It still requires an
independent absolute-excellence review; the absence of a champion is not a
quality waiver. Record `referenceContext.admittedViewCount`, evidence
confidence, a truthful statement, and limitations. One admitted view is valid,
but it must declare what that source cannot establish. Two or three coherent
views usually constrain more of the grammar and improve the chance of a strong
result; they never guarantee one and are not required to begin.

## Validate before delivery

Run the copy installed for the active host, for example:

```bash
node .agents/skills/designome-ui/scripts/validate-ui-review.mjs --project .
```

Use `.claude/skills/designome-ui/scripts/validate-ui-review.mjs` when that is the
active installed copy. Exit code 3 means the evidence contract is valid but the
same run must continue through a corrective pass. Other failures block a
completion claim. Missing browser authorization or tooling remains an explicit
incomplete result; it is never converted to static proof or a 9/10 score.
