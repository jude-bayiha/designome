# Verified task briefs

Use the full brief unless the user or project explicitly selects `task` or
`shadow`. For broad changes, new screens with uncertain roles, or an
unavailable helper, read the complete brief named in the repository instructions.

1. Identify every affected role and state. With Node 24+, run the installed
   helper below from the project root. Use the active skill directory
   (`.agents/skills/designome-ui` or `.claude/skills/designome-ui`).
   Skip the catalog if you already know the exact IDs.

   ```bash
   helper=.agents/skills/designome-ui/scripts/ui-brief.mjs
   node "$helper" --mode catalog
   ```

2. Put one or more exact component IDs in a private task file. Omit
   `states` to include all states. Never guess IDs or silently drop a role.

   ```json
   {
     "components": [{ "id": "component.metric-card", "states": ["error"] }]
   }
   ```

3. Read the **entire** Markdown output, in chunks if necessary. In `shadow`
   the output remains the full brief. The diagnostic on stderr reports the
   actual mode, any fallback, and sizes in bytes. If the full brief itself
   fails integrity checks, stop and resolve installation drift.

   ```bash
   node "$helper" --mode task --scope scope.json
   ```

4. Check the entire requirement index against the task, including access,
   content, layout and state requirements. For a relevant `indexOnly` rule,
   add its exact ID to the top-level `ruleRefs` array and rerun. Expand
   components or states when needed. If applicability is uncertain, read the
   full brief. Follow source restrictions, open cited managed fragments, and
   preserve each field's own status and exceptions. Never use source files
   or the target code as additional visual inputs.
5. Rebuild when scope or DNA changes. For a saved view use
   `--mode task --scope scope.json --verify saved.md` and read only the
   returned output. If it falls back, discard the old view and revisit any
   decisions made from it. Record the actual mode and any fallback in the
   delivery summary.

Continue every required method read, UI review, evidence ledger, render,
Checklist Design pass and full canonical audit. Task selection never limits them.
