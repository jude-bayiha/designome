# Learning validated project taste

Durable taste rules come from user corrections and confirmed decisions, not
from the agent's preferences or one benchmark screenshot.

Run this pass after every generated or materially revised interface. It is
never silently not applicable. First review the complete available conversation
for user corrections and confirmations. Then create
`.designome/taste-ledger.json` with one of two honest outcomes:

- confirmed corrections were found, preserved, classified, and processed; or
- no confirmed correction was found after review.

The second outcome is valid evidence. Omitting the pass is not.

## Collect and classify

For each correction, preserve the user's words or exact diff, the implementation
that was rejected, the accepted alternative, and any reason the user supplied.

Keep a candidate only when a fresh agent could repeat the same mistake on a
different component in the same project. Classify it as:

- a one-off decision to skip;
- an existing rule that needs stricter wording;
- a conflict with an existing rule;
- a mechanically detectable check candidate;
- a project-level rule requiring approval.

## Generalize narrowly

Write the narrowest component-class rule that would have prevented the repeated
mistake. Avoid instance-only rules and universal rules that break legitimate
exceptions. Include exact tokens, values, component classes, or prohibited
patterns when the evidence supports them.

Use the user's reason. If the reason is missing, mark any proposed explanation
as inferred and obtain confirmation before writing it. Never convert a generic
best practice into “the user's taste”.

## Persist only with approval

Present the proposed rule, reason, scope, destination, conflicts, and potential
automated check. Write only the approved rules to the project's established
design guidance or project skill. Prefer a lint rule or test when a violation is
mechanically detectable, while retaining a short human-readable reason.

Implementation fixes and taste-rule persistence are separate actions. A UI task
may apply an authorized correction immediately, but it does not silently create
a universal rule from that correction.

Keep agent-originated improvement ideas separate with `status: proposed`. They
cannot be used to claim that the user's taste was learned, and they cannot be
persisted as user taste without confirmation.
