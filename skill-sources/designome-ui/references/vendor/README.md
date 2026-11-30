# Bundled UI method sources

Designome bundles pinned copies of UI review methods whose upstream metadata
authorizes redistribution. Each source is installed with its license and is
indexed by `../method-inventory.json`. The inventory records the upstream
repository, commit, source URL, license, file hashes, and reading policy.

The upstream entry point is named `procedure.md` inside this bundle instead of
`SKILL.md`. This prevents host skill discovery from treating each vendored
method as a separate global skill; `designome-ui` remains the single router.

Do not edit vendored source text directly. Update the pinned source, refresh
the complete method directory and license, rebuild the inventory, and review
the upstream change as one maintenance operation.
