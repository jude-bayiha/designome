# Verified task briefs for installed UI generation

UI Brief Contract 1.0.0 is experimental. The default is still the full brief.
Use a task brief for a bounded change to known components, such as revising
the failure state of a metric card. The helper runs inside the installed UI
skill with Node 24+ and no packages. It never writes the DNA, the dossier or
the audit configuration.

## Choose the read

Follow the [installed instructions](../skill-sources/designome-ui/references/ui-brief.md).
From the project root, substitute the active host directory as appropriate.
Use a private working directory for any saved scopes, views and graphs.

```bash
helper=.agents/skills/designome-ui/scripts/ui-brief.mjs
node "$helper" --mode catalog
node "$helper" --mode shadow --scope scope.json
node "$helper" --mode task --scope scope.json
```

Run only the command needed. No arguments or `--mode full` returns the
complete installed Markdown. The catalog lists component IDs, purposes and
state names. In shadow mode the helper builds and checks the candidate,
reports its hash and size on stderr, and prints the full brief on stdout.
In task mode consume stdout once, in full. Sizes are UTF-8 bytes. Some small
dossiers and broad tasks cost more with projection, particularly after
catalog discovery or fallback.

The [scope schema](../schemas/ui-brief-scope.schema.json) and
[example](../examples/ui-brief-scope.reference.json) use exact IDs and
case-sensitive state names. Omit `states` for all states. A relevant rule
discovered in the index can be expanded explicitly.

```json
{
  "components": [{ "id": "component.metric-card", "states": ["error"] }],
  "ruleRefs": ["rule.semantic-reflow"]
}
```

For a saved copy, pass the original scope independently. Consume only the
returned Markdown. Never use an unchecked cache or a partial terminal preview.

```bash
node "$helper" --mode task --scope scope.json --verify saved.md
```

## What stays in context

- The same precedence, defaults, guardrails and evidence instructions as the
  full brief, every signature quality, calibration bound, acceptance decision,
  fidelity limitation, motion policy, source restriction and unknown.
- An ordered index with every rule statement, requirement, applicability,
  strength and field assertion. Check it against the whole task. A matching
  `indexOnly` entry requires expansion or a full read before implementation.
  It retains evidence IDs while deferring region detail, rationale, failure
  modes, validation cases and dependencies until expansion.
- Full rules and tokens for the original components' domains, global rules and
  tokens, motion rules and explicit rule selectors. Include component anatomy,
  variants, requested states, every unknown state of a selected component,
  names and statuses of sibling states, and all states of dependent components.
- Follow component and part references, both directions of rule dependencies
  and token relationships, and exact component IDs in `appliesTo`. Free text
  cannot safely select a component. A shared token or region does not bring
  in every other consumer. Fidelity artifact IDs describe the subjects of
  global measurements and qualities without selecting unrelated recipes.
- Include evidence for all materialized claims, including nested assertions.
  Sources retain hashes, dimensions, directives and limitations. Only the
  installer's reviewed crop mapping supplies fragment paths, relative to the
  installation root. Original screenshot paths and pixels stay out.

The Markdown contains compact JSON records. Each `via` or numeric assertion
references a zero-based claim context. For example, `"behavior": 4` inside
`assertions` binds that state's behavior text to context 4. Equal context
records share storage. Different confidence, status, scope, exceptions,
evidence or validation status remain distinct. An appearance claim never
establishes behavior. Legacy notes without field assertions remain unknown.
Routing and validation methods remain in the full dossier and canonical DNA.

## Integrity and recovery

The manifest is the local trust anchor. The helper checks managed bytes for
the full brief, the installed scripts, the accepted v0.3 DNA, the shared
guidance and each included crop. The task view binds the document ID,
revision, DNA SHA-256 and requested scope. The verifier reconstructs the view
from the installation, checks coverage against the canonical records outside
the graph walk and compares saved bytes exactly. It never trusts a submitted
hash alone. This assumes a trusted installation and manifest.

Missing, repeated or ambiguous selectors, unsupported extensions, unresolved
links, stale inputs and altered views return the full verified brief with a
fallback reason on stderr. Resolve managed-file drift before delivery.
If the full brief or manifest is unavailable or invalid, stop and repair the
installation. Missing helpers in older or separately managed skills require
the normal complete read. Extraction context packs remain separate. No mode
changes the 52-file dossier, mandatory UI reviews or canonical audit.

## Optional graph export

```bash
node "$helper" --mode graphify > graph.json
```

This exports the installed dependency graph as directed node-link JSON
using [Graphify's nodes and links convention](https://github.com/Graphify-Labs/graphify/blob/v8/graphify/skills/vscode/references/query.md).
State nodes retain their own evidence edges. The graph can contain private
names and relationships. Keep it local. It is never read back as authority.

## Reproducible replay

The [browser regression](../tests/browser/ui-brief-replay.test.mjs) uses a
synthetic 12-component fixture, including nine extra unrelated row recipes.
A deterministic renderer receives one brief at a time in fresh browser contexts.
It applies a type ratio, comparison context, recovery and geometry decisions.
The test compares screenshots, content, canonical audit layers and findings
at two widths, including an intentional overflow probe. Both widths must
produce the same detected defect in all three arms. Perceptual review remains
incomplete. This is a narrow transfer test.

To measure the text exposed in this replay, choose a new trace path and run
the optional tokenizer separately from the installed skill.

```bash
trace=$(mktemp -d)/reads.json
DESIGNOME_BRIEF_TRACE="$trace" node --test tests/browser/ui-brief-replay.test.mjs
uv run --no-project --with tiktoken python - "$trace" <<'PY'
import json, sys, tiktoken
encoder = tiktoken.get_encoding("o200k_base")
with open(sys.argv[1]) as source:
    for mode, reads in json.load(source).items():
        costs = {k: len(encoder.encode_ordinary(v)) for k, v in reads.items()}
        print(mode, costs, sum(costs.values()))
PY
```

The trace counts catalog discovery, scope, preparation and verification
diagnostics, the actual read including fallback, and a compact audit summary.
The cache fixture stays machine-side. A later fallback after reading a
candidate would also incur that candidate read. Before any default change,
repeat matched tasks with independent generators, new content and multiple
DNA sizes. Compare rendered results, missed obligations, corrections,
perceptual review and total host usage including tools, methods, evidence
reads, retries and fallback. This replay cannot establish those savings.
