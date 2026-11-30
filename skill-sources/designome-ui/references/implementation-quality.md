# Component-system and framework quality

Apply this guide after the product task and component family are known. The
project's repository instructions, package manager, framework, aliases, styling
system, and installed component library remain authoritative.

## Component-system workflow

1. Inspect the existing components, tokens, aliases, icon library, and usage
   patterns before adding anything.
2. Reuse an existing primitive when it meets the task. Compose established
   primitives before creating a custom substitute.
3. Use built-in variants and semantic theme roles before component-local color,
   typography, radius, shadow, or z-index overrides.
4. Preserve the primitive's semantics, keyboard behavior, focus management, and
   state API when adapting its visual treatment to the Design DNA.
5. Read any added registry source, correct imports and icon packages, and inspect
   the rendered component. Installation success does not prove composition.
6. Keep third-party updates reviewable. Preview diffs and preserve intentional
   local changes; never overwrite modified components without authorization.

For every material component need, write a decision to
`.designome/component-provenance.json`. The order is mandatory and independent
of the chosen library: suitable local component, configured library or registry
search, official component installation when authorized, composition from
official primitives, then a custom exception. A custom exception records the
completed search, rejected candidates, reason, final import, DOM evidence, and
rendered evidence. Do not claim library reuse merely because a dependency or
generated source file exists.

## shadcn projects

When `components.json` exists or shadcn is explicitly required:

1. Run the project's package runner with `shadcn info` and use its actual base,
   style, Tailwind version, aliases, icon library, framework, and resolved paths.
2. Check installed components, search the configured registries, and read the
   current component documentation before implementing. Do not guess an API from
   memory.
3. Add the official primitive when authorized instead of copying markup. Keep
   groups, titles, field wrappers, fallbacks, and overlay anatomy required by
   the primitive.
4. Use project semantic tokens, `gap` for layout spacing, existing icon handling,
   and the library's composition API. Do not replace a library component with a
   styled `div`, manually recreate a toast, skeleton, empty state, badge, or
   separator, or impose raw palette values.
5. Verify dialogs, sheets, and drawers have accessible titles; avatars have a
   fallback; inputs expose invalid and disabled state; button loading composes a
   spinner and disables duplicate submission.

Initialize shadcn only when the requested project setup includes it. In an
existing project, initialization, preset switching, dependency installation,
and component overwrite remain explicit mutations subject to the user's scope.

## React and Next.js

For React or Next.js implementation:

- derive values during render instead of duplicating them in state or effects;
- keep stable list identity and do not declare component types inside another
  component;
- place interaction logic in event handlers rather than effects when the event
  is the cause;
- initialize expensive state lazily and avoid memoizing trivial expressions;
- use functional state updates when the next value depends on the previous one;
- start independent asynchronous work together and avoid serial waterfalls;
- import heavy or optional features only when needed and avoid broad barrel
  imports that pull large client bundles;
- keep transient high-frequency values out of render state when they do not
  affect output;
- preserve server/client boundaries, minimize serialized client data, and
  authenticate server actions like other endpoints;
- use transitions or deferred values only when they keep urgent interaction
  responsive, not as a substitute for correcting expensive rendering;
- provide explicit dimensions and efficient assets to avoid layout shift.

Measure before claiming a performance improvement. A performance refactor must
preserve the rendered task, semantics, and Design DNA.

## Verification

Inspect the DOM to confirm that the expected library primitive and semantics are
actually present. Check console errors, hydration warnings, duplicate event
listeners, loading behavior, interaction latency, bundle impact when material,
and the rendered states required by the component. Record provenance for every
new primitive and icon family.

Run the UI evidence validator after the final rendered pass. Missing component
decisions, undocumented custom substitutes, or evidence references that do not
resolve block completion.
