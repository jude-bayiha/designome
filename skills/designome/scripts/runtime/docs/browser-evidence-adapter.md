# Browser evidence adapter 1.0 / Audit Contract 2.0

The official `designome/audit` export removes manual assembly of `audit-evidence.json`. It is a normalization boundary, not a browser driver.

## Contract

The runtime writes `audit/plan.json`. The host agent uses its actual browser controller and records observations through the adapter:

```js
import { createCaptureSession } from 'designome/audit';

const session = createCaptureSession(plan, {
  provider: 'external-browser',
  outputPath: 'audit/external-evidence.json',
});

await session.recordCapture(capture);
await session.recordInteraction(interaction);
await session.recordConsoleMessage(consoleMessage);
await session.recordAccessibilityCheck(accessibilityCheck);
await session.recordPerceptualObservation(perceptualObservation);
await session.finalize();
```

`finalize()` validates plan routes, viewports, scenarios, LTR or RTL direction, configured flows, screenshot existence, document dimensions, element geometry and visibility, console severity, interaction outcomes, accessible names and states, focus metadata, and host-agent perceptual provenance. It normalizes and writes evidence schema `1.0.0`.

When `plan.auditContractVersion` is `2.0.0`, the same adapter also enforces the verification registry. Before capture, bind established obligations to exact contexts in `.designome/audit.config.json` and regenerate the plan. Each perceptual observation has one `checkRef`, source references and target capture references; an `observed` or `inferred` pass/fail must be explained and traceable. `unknown` and `proposed` observations are recorded as `incomplete`. Numeric checks use `recordFidelityMeasurement({ id, checkRef, captureRef, target, property, unit, value, provenance, limitations })`; ratios are evaluated only within one capture context. Interactions and accessibility checks that satisfy a planned obligation carry `checkRefs` and `captureRef`.

Target captures receive a `sha256:<digest>` content hash and native image metadata (`png`, `jpeg`, `gif`, or `webp`) in addition to their CSS viewport. Native dimensions identify the file and may differ from CSS dimensions. The adapter re-reads those files at finalization, and the audit command re-checks them at ingestion. A hash proves file identity; it does not establish a browser origin or visual fidelity.

The complete runnable example is `examples/browser-adapter.reference.mjs`.

## Recording business outcomes

Define [target expectations](audit-contract.md#business-checks-for-target-tasks) before running the flow. Find the matching `plan.verification.checks` entry by `business.flowId`, obligation and exact context. Execute the interaction and record it with `session.recordInteraction`. Supply the usual `id`, `routeId`, `kind`, `expected`, `observed` and `passed`, plus the planned `flowId`, `checkRefs: [check.id]`, target `captureRef` and a `business` object. The boolean describes the immediate control response. The runtime independently compares the following observations with the plan.

| Field in `business` | Read from this execution                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `filter`            | Record `scope`, `value` and all matching `recordIds` after the results settle. Use an explicit page or collection scope for pagination. If the full set is unknown, omit `recordIds`.                                                                                                                                                                         |
| `action`            | Record `selectedId` before activation and `openedId` and any planned `relatedId` from the destination. A sole result in the same planned filter can establish the contextual record without a selection. For global actions record the visible `scopeLabel` at activation. Use an empty string for a confirmed missing cue and omit the field if uninspected. |
| `total`             | Read `scope`, `currency`, displayed `amountCents` and a nonempty `partsCents` array for the same scope and currency. Parse decimal text into integer cents without floating-point rounding. Include fees, refunds and adjustments with their signs.                                                                                                           |
| `transition`        | Record `recordId`, `from` and `to` after waiting for the actual resulting state.                                                                                                                                                                                                                                                                              |
| `recovery`          | Record `outcome` as `error` or `success`. Key `inputs` by each planned field name and supply `beforeHash` and `afterHash` of the exact UTF-8 field values. Use `sha256:` plus 64 lowercase hex characters.                                                                                                                                                    |

Use non-sensitive synthetic values for recovery. Never submit real secrets or personal data, even hashed. An empty starting value cannot prove preservation. With `expect.preserveInputs: ["reply"]`, read the field before submission and again after the error appears.

```js
import { createHash } from 'node:crypto';

const digest = (value) => 'sha256:' + createHash('sha256').update(value, 'utf8').digest('hex');
const beforeHash = digest(await reply.inputValue());
await submit.click();
await errorMessage.waitFor({ state: 'visible' });
const afterHash = digest(await reply.inputValue());
const recovery = { outcome: 'error', inputs: { reply: { beforeHash, afterHash } } };
// Include business: { recovery } on the linked interaction.
```

Unobserved fields may be omitted for an incomplete report. Invalid types, extra fields, unplanned links and mismatched contexts are rejected even with `allowIncomplete: true`. A host assertion or screenshot hash cannot establish the correctness of target data. Keep the independent fixture and the executed observations traceable.

## Coverage and errors

The adapter derives expected coverage from the capture plan. Missing route, viewport, scenario, direction, or interaction coverage raises `INCOMPLETE_AUDIT_EVIDENCE` and does not finalize by default. A host may call `finalize({ allowIncomplete: true })` only when it intentionally wants the audit report to record an `incomplete` result.

Other stable errors include:

- `CAPTURE_ROUTE_NOT_PLANNED`
- `CAPTURE_VIEWPORT_NOT_PLANNED`
- `CAPTURE_SCENARIO_NOT_PLANNED`
- `CAPTURE_DIRECTION_NOT_PLANNED`
- `CAPTURE_SCREENSHOT_MISSING`
- `PERCEPTUAL_ASPECT_NOT_PLANNED`
- `INVALID_CAPTURE_OBSERVATION`
- `INCOMPATIBLE_AUDIT_EVIDENCE_VERSION`
- `AUDIT_EVIDENCE_PROVIDER_MISMATCH`
- `AUDIT_EVIDENCE_PLAN_MISMATCH`
- `AUDIT_EVIDENCE_RECAPTURE_REQUIRED`
- `AUDIT_CAPTURE_FILE_MISMATCH`
- `INVALID_AUDIT_VERIFICATION`
- `INCOMPLETE_AUDIT_VERIFICATION`
- `UNESTABLISHED_PERCEPTUAL_VERDICT`

Evidence `0.1.0` remains accepted by the CLI through an explicit in-memory migration to `1.0.0`. A legacy evidence file cannot satisfy a `2.0.0` plan and returns `AUDIT_EVIDENCE_RECAPTURE_REQUIRED`; the original file remains untouched. Unknown versions fail closed. `allowIncomplete: true` permits a structurally valid missing-evidence report but never suppresses invalid links, stale hashes, duplicate contexts, or contract mismatches.

## Perceptual observations

Perceptual comparison is performed by the host agent. Each observation records one planned aspect, source and target capture references, Design DNA rule or token references, exactly one epistemic status, certainty from zero to one, result, evaluator provenance, and limitations. The runtime stores and reports these observations but never describes them as deterministic.
