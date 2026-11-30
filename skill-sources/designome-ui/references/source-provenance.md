# Method provenance

`designome-ui` is self-contained. It combines a small Designome router with
pinned, licensed, project-local copies of the complete upstream methods. It has
no runtime dependency on globally installed skills. External copies are
optional and are not required after Design DNA installation.

The synthesis was reviewed against these method families on 2026-11-30:

- `better-accessibility`, `better-colors`, `better-interface`, `better-layout`,
  `better-motion`, `better-typography`, `better-ui`, and `better-writing`;
- `emil-design-eng` and `review-animations`;
- `mobile-native` and `break-ui`;
- `frontend-testing-debugging`, `react-best-practices`, and `shadcn`;
- `learn-taste`;
- Checklist Design, distributed separately under its bundled license;
- the component-selection sources listed in
  [component-selection.md](component-selection.md).

The authoritative versions, commits, licenses, paths, SHA-256 digests, required
files, and routed files are recorded in
[method-inventory.json](method-inventory.json). Full sources live below
`references/vendor/`, alongside their licenses. Their entry point is named
`procedure.md` so hosts do not discover them as competing global skills.

Designome's shorter domain references remain the router and minimum guaranteed
fallback. They do not count as a complete read while a redistributable full
source is bundled. A portable fallback may replace a full source only when the
inventory records that redistribution is not authorized; the ledger must state
the reason rather than claiming complete upstream coverage.

For a concrete generation, provenance becomes executable rather than
declarative: every applicable method records the pinned version, source URL,
license, every required local file, SHA-256, actual line count, complete read
count, selected routed references, and rendered evidence in the UI review
ledger. An optional project-configured external source may be used, but it must
satisfy the same complete-read and evidence requirements. Portability never
depends on that external installation.

For React, the required `AGENTS.md` is the upstream full compiled rule set;
individual rule files remain bundled and may be selected for focused work. For
Checklist Design, the guide, audit, critique, and index are required; select and
read every catalogue checklist that answers a distinct question in the current
scope. Reading the entire unrelated catalogue would weaken rather than improve
the routed review.
