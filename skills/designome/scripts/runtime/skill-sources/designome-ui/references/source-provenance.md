# Method provenance

`designome-ui` is self-contained. Its procedures are a Designome synthesis, not
a runtime dependency on globally installed skills. External copies of the
methods below are optional and are not required after Design DNA installation.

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

The source skills informed the decision criteria and verification coverage. The
text in this project-local skill is maintained as Designome documentation rather
than a verbatim mirror, so future Designome releases can reconcile upstream
changes deliberately instead of depending on whichever global version happens
to be installed on a machine.

For a concrete generation, provenance becomes executable rather than
declarative: every applicable method records the exact local source path,
SHA-256, actual line count, complete read count, and rendered evidence in the UI
review ledger. An optional external source may be used when available, but it
must satisfy the same complete-read and evidence requirements. Portability never
depends on that external installation.
