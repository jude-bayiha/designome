import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import {
  assertValidDesignDna,
  summarizeFacetCoverage,
  validateDesignDna,
} from './design-dna.mjs';
import {
  claimDetails,
  renderTokenContract,
  renderRuleContract,
  renderStateContract,
  renderAssertions,
  domainRecipe,
  renderFidelityContract,
  homeLink,
  renderArtifactReference,
} from './documentation.mjs';
import { fidelityReadiness } from './fidelity.mjs';
import { renderDesignBrief } from './design-brief.mjs';
import {
  decodeMeasurementImage,
  encodeSourceCrop,
  parseRegion,
} from './source-measurement.mjs';
import { DesignomeError } from './errors.mjs';
import { discoverProject, requireFrontend } from './project-context.mjs';
import {
  auditContractVersion,
  designDnaFingerprint,
} from './audit-contract.mjs';
import {
  atomicWrite,
  jsonText,
  pathExists,
  pluginRoot,
  readJson,
  readTextIfExists,
  relativeInside,
  resolveProjectPath,
  sha256,
  toPosixPath,
} from './files.mjs';
import { inspectManagedBlock, upsertManagedBlock } from './markers.mjs';

const manifestRelativePath = '.designome/manifest.json';
const installedDnaRelativePath = '.designome/design-dna.json';
const auditConfigRelativePath = '.designome/audit.config.json';
const defaultDocumentationDirectory = 'docs/designome';
// Codex discovers project skills in .agents/skills and Claude Code in
// .claude/skills; both hosts receive the project-local audit skill unless the
// full designome skill, or a legacy standalone audit skill, already serves them.
const auditSkillTargets = [
  {
    skillsDirectory: '.agents/skills',
    directory: '.agents/skills/designome-audit',
    excludedFiles: new Set(),
  },
  {
    skillsDirectory: '.claude/skills',
    directory: '.claude/skills/designome-audit',
    excludedFiles: new Set(['agents/openai.yaml']),
  },
];
const standaloneAuditSkills = ['designome', 'designome-audit'];
const uiSkillTargets = [
  {
    skillsDirectory: '.agents/skills',
    directory: '.agents/skills/designome-ui',
    excludedFiles: new Set(),
  },
  {
    skillsDirectory: '.claude/skills',
    directory: '.claude/skills/designome-ui',
    excludedFiles: new Set(['agents/openai.yaml']),
  },
];
const standaloneUiSkills = ['designome-ui'];
const sharedUi = '.designome/ui';
const sharedAudit = '.designome/audit';
const checklistRoot = `${sharedUi}/references/vendor/checklist-design`;
const claudeInstructionsRelativePath = 'CLAUDE.md';
const agentsImportPattern = /^[ \t]*@(?:\.\/)?AGENTS\.md[ \t]*$/mu;
const transactionRelativePath = '.designome/install-transaction.json';
const supportedManifestVersions = new Set(['0.1.0', '0.2.0', '0.3.0']);
const cssStartMarker = '/* designome:generated-import:start */';
const cssEndMarker = '/* designome:generated-import:end */';
const guidanceStartMarker = '<!-- designome:guidance:start -->';
const guidanceEndMarker = '<!-- designome:guidance:end -->';

const cssCandidates = [
  'src/app/globals.css',
  'app/globals.css',
  'src/styles/globals.css',
  'styles/globals.css',
  'src/index.css',
  'src/main.css',
];

function safeCssComment(value) {
  return String(value)
    .replace(/\*\//gu, '* /')
    .replace(/[\r\n]+/gu, ' ');
}

function cssName(tokenId) {
  return tokenId
    .replace(/^token\./u, '')
    .replace(/[^a-zA-Z0-9-]+/gu, '-')
    .replace(/-+/gu, '-')
    .replace(/^-|-$/gu, '')
    .toLowerCase();
}

function cssValue(value, tokenId) {
  const rendered = String(value);
  if (
    /[;{}\r\n]/u.test(rendered) ||
    rendered.includes('/*') ||
    rendered.includes('*/')
  ) {
    throw new DesignomeError(`Unsafe literal CSS value in ${tokenId}`, {
      code: 'UNSAFE_CSS_TOKEN',
    });
  }
  return rendered;
}

function renderGeneratedCss(dna, scope, styling) {
  const exactTokens = [];
  const nonLiteralTokens = [];
  const generatedNames = new Set();
  for (const token of dna.tokens) {
    const generatedName = cssName(token.id);
    if (generatedNames.has(generatedName)) {
      throw new DesignomeError(`CSS token name collision for ${token.id}`, {
        code: 'CSS_TOKEN_COLLISION',
      });
    }
    generatedNames.add(generatedName);
    if (token.value?.kind === 'exact') {
      exactTokens.push(
        `    --designome-${generatedName}: ${cssValue(token.value.value, token.id)};`,
      );
    } else if (
      token.value?.kind === 'range' &&
      token.value.strategy === 'bounded' &&
      Number.isFinite(token.value.preferred)
    ) {
      exactTokens.push(
        `    --designome-${generatedName}: ${cssValue(`${token.value.preferred}${token.value.unit}`, token.id)};`,
      );
      nonLiteralTokens.push(
        `  /* ${safeCssComment(token.id)} bounds: ${token.value.minimum} to ${token.value.maximum} ${safeCssComment(token.value.unit)} */`,
      );
    } else {
      const explanation =
        token.value?.expression ??
        token.value?.reason ??
        (token.value?.kind === 'range'
          ? `${token.value.minimum} to ${token.value.maximum} ${token.value.unit}`
          : 'No literal CSS value is available.');
      nonLiteralTokens.push(
        `  /* ${safeCssComment(token.id)}: ${safeCssComment(explanation)} */`,
      );
    }
  }

  const lines = [
    `/* Generated by Designome from ${safeCssComment(dna.documentId)} revision ${dna.revision.number}. */`,
    '/* Do not edit this file. Put project-owned changes in designome.overrides.css. */',
    `/* Styling adapter: ${safeCssComment(styling.strategy)} (${safeCssComment(styling.system)} detected). */`,
    '',
    '@layer designome.tokens {',
    `  ${scope} {`,
    ...(exactTokens.length > 0
      ? exactTokens
      : ['    /* No exact token values were accepted. */']),
    '  }',
    ...(nonLiteralTokens.length > 0 ? ['', ...nonLiteralTokens] : []),
    '}',
    '',
  ];
  return lines.join('\n');
}

function renderOverridesCss() {
  return [
    '/* Project-owned Designome overrides. This file is never overwritten. */',
    '@layer designome.overrides {',
    '  /* Add intentional local overrides here. */',
    '}',
    '',
  ].join('\n');
}

function renderAuditConfig(dna) {
  return jsonText({
    schemaVersion: '1.0.0',
    auditContractVersion,
    baseUrl: 'http://127.0.0.1:3000',
    outputDirectory: 'audit',
    layers: {
      installation: true,
      mechanical: true,
      perceptual: true,
      usage: true,
    },
    routes: [
      {
        id: 'overview',
        path: '/',
        viewports: [
          { name: 'desktop', width: 1440, height: 1000 },
          { name: 'mobile', width: 390, height: 844 },
        ],
        flows: ['load the route'],
        scenarios: ['default', 'loading', 'empty', 'error', 'recovery'],
        directions: ['ltr'],
      },
    ],
    verification: {
      dnaFingerprint: designDnaFingerprint(dna),
      bindings: [],
      businessChecks: [],
    },
  });
}

function renderCssImportBlock(generatedName, overridesName) {
  return [
    cssStartMarker,
    `@import "./${generatedName}";`,
    `@import "./${overridesName}";`,
    cssEndMarker,
    '',
  ].join('\n');
}

function renderGuidanceBlock({
  documentationDirectory,
  integrationPolicy,
  styling,
}) {
  const existingRules = integrationPolicy.existingRulePaths.length
    ? integrationPolicy.existingRulePaths
        .map((item) => `\`${item}\``)
        .join(', ')
    : 'none declared';
  const stylingInstruction =
    styling.strategy === 'shadcn-components'
      ? 'Reuse installed shadcn/ui components, semantic theme tokens, and configured aliases. Search the official registry for missing primitives before creating custom components.'
      : styling.system === 'tailwind'
        ? "Prefer the project's existing Tailwind utilities and theme conventions before adding new component CSS."
        : "Prefer the project's existing styling primitives before adding a parallel component system.";
  const uiKitInstruction =
    styling.uiKit?.status === 'proposed'
      ? ' Use shadcn/ui as the component baseline once setup is authorized. The Design DNA installer does not initialize it.'
      : '';
  return [
    guidanceStartMarker,
    '## Designome-generated UI',
    '',
    `Before generating UI, read \`${documentationDirectory}/README.md\`, the design brief, completely: it carries every measure, relationship and recipe. Open its linked topic files or \`.designome/design-dna.json\` only for the confidence, routing or validation behind an entry.`,
    `Repository rule precedence is \`${integrationPolicy.rulePrecedence}\`; declared existing UI rules: ${existingRules}.`,
    `The detected styling adapter is \`${styling.strategy}\`. ${stylingInstruction}${uiKitInstruction}`,
    `Before implementing functional icons, follow the library selection and render checks in \`${documentationDirectory}/components/component-mapping.md\`.`,
    'For every UI implementation or revision, use the project-local `designome-ui` skill (`$designome-ui` in Codex, `/designome-ui` in Claude Code). Its task-first component selection, self-contained quality-domain procedures, host-neutral rendered inspection, repeatable browser-automation evidence when available, stress states, responsive checks, final holistic review, and honest quality gate are mandatory for every affected screen and primary flow.',
    'Run the active UI skill’s `scripts/plan-ui.mjs` against the verified diff and consumers. Recheck scope after corrections. Compare two or three layouts for strategic screens unless the brief fixes the layout. Maintain `.designome/ui-review-ledger.json` (1.5.0), `.designome/component-provenance.json` and `.designome/taste-ledger.json`. Before delivery run its `scripts/validate-ui-review.mjs` to verify methods, source applications, rendered evidence and replays.',
    'For consequential flows plan `verification.businessChecks` from the target task and known data. Check record identity, scope, totals, transitions and recovery on the rendered product. A missing observation leaves the outcome incomplete.',
    'Preserve claim status, cover applicable business states and stress cases, and audit before delivery with the project-local `designome-audit` skill (`$designome-audit` in Codex, `/designome-audit` in Claude Code) or, when it is installed instead, the audit operation of the `designome` skill. New audit plans use Audit Contract 2.0: bind established obligations to exact contexts, record real capture hashes and measurements, and leave unresolved or perceptual unknowns incomplete.',
    `After every UI generation, complete a Checklist Design review of the affected rendered screens and primary flows before delivery. Follow \`${documentationDirectory}/checklist-review.md\`, record the evidence and findings, and replay authorized corrections. Mark the review incomplete when required evidence is unavailable.`,
    ...(styling.projectContext
      ? [
          `Frontend: \`${styling.projectContext.frontend.path}\`. Read \`${documentationDirectory}/governance/integration.md\` for resolved shared UI sources, aliases and reuse paths before choosing components.`,
        ]
      : []),
    guidanceEndMarker,
    '',
  ].join('\n');
}

function renderRulesDocument(dna) {
  return [
    '# UI rules',
    '',
    `Design DNA: \`${dna.documentId}\` revision ${dna.revision.number}; status \`${dna.status}\`.`,
    '',
    ...dna.rules.map((rule) => renderRuleContract(rule, '##')),
    '',
  ].join('\n');
}

function renderIntegrationDocument({
  dna,
  styling,
  integrationPolicy,
  documentationDirectory,
}) {
  const evidence = styling.evidence.length
    ? styling.evidence.map((item) => `- ${item}`)
    : ['- No styling-system marker was detected.'];
  const existing = integrationPolicy.existingRulePaths.length
    ? integrationPolicy.existingRulePaths.map((item) => `- \`${item}\``)
    : ['- None declared.'];
  return [
    '# Repository integration',
    '',
    `This project installs \`${dna.documentId}\` revision ${dna.revision.number}. Designome documentation is managed in \`${documentationDirectory}\`.`,
    '',
    '- Technical context status: `observed` in the target repository; it is not screenshot evidence.',
    '',
    ...(styling.projectContext
      ? [
          '## Resolved technical paths',
          '',
          `- Workspace: \`${styling.projectContext.workspaceRoot}\``,
          `- Frontend and test cwd: \`${styling.projectContext.frontend.path}\``,
          `- DNA: \`${styling.projectContext.dnaPath}\``,
          ...styling.projectContext.sharedPackages.map(
            (item) => `- Shared package (${item.usage}): \`${item.path}\``,
          ),
          ...[
            ...styling.projectContext.components,
            ...styling.projectContext.reuseCandidates,
          ].map(
            (item) =>
              `- Reuse \`${item.name}\`: \`${item.path}\`; ${item.importPath ? `frontend import \`${item.importPath}\`` : 'frontend import unknown; resolve from the destination file'} (${item.usedBy.length} resolved imports).` +
              (item.importExamples?.length
                ? ` Existing import examples: ${item.importExamples.map((example) => `\`${example.specifier}\` from \`${example.from}\``).join(', ')}.`
                : ''),
          ),
          ...styling.projectContext.instructions.map(
            (file) => `- Read applicable instructions: \`${file}\``,
          ),
          ...styling.projectContext.libraries
            .filter((library) => library.imports.length)
            .map(
              (library) =>
                `- Imported dependency: \`${library.name}\` (${library.imports.length} source imports).`,
            ),
          'Default library appearance must be adapted to the DNA. Never reset, reinitialize or replace existing components silently.',
          '',
        ]
      : []),
    '## Styling context',
    '',
    `- Detected system: \`${styling.system}\``,
    `- Integration strategy: \`${styling.strategy}\``,
    `- Detected version: ${styling.version ? `\`${styling.version}\`` : 'unknown'}`,
    `- UI kit preference: \`${styling.uiKit?.preference ?? 'auto'}\``,
    `- UI kit status: \`${styling.uiKit?.status ?? 'not-detected'}\``,
    ...evidence,
    '',
    styling.strategy === 'shadcn-components'
      ? 'Reuse installed shadcn/ui source components and semantic theme tokens first. Respect the configured aliases, React Server Components mode, primitive base, and icon library. Adding or updating components requires a dry-run and explicit authorization; never reinitialize or overwrite a customized component silently.'
      : styling.system === 'tailwind'
        ? 'Use existing Tailwind utilities and theme conventions first. Treat `designome.generated.css` as a namespaced semantic-token bridge, not as permission to build a parallel raw-CSS component system.'
        : 'Use the project styling primitives first. Keep Designome CSS namespaced and avoid creating a parallel component system.',
    '',
    '## Rule precedence',
    '',
    `Policy: \`${integrationPolicy.rulePrecedence}\`.`,
    '',
    integrationPolicy.rulePrecedence === 'complement'
      ? 'Existing repository rules remain authoritative where they speak; Designome fills documented gaps. Contradictions require explicit review.'
      : integrationPolicy.rulePrecedence === 'existing-first'
        ? 'Existing repository rules take precedence. Designome deviations must be recorded in the audit.'
        : 'Accepted Designome rules take precedence for generated UI. Existing-rule conflicts must still be reported and never trigger silent rewrites.',
    '',
    '### Declared existing UI rules',
    '',
    ...existing,
    '',
    'Never mine existing project CSS or components as screenshot evidence. Repository context changes implementation shape, not the meaning or epistemic status of the Design DNA.',
    '',
  ].join('\n');
}

function renderComponentMappingDocument(dna, styling) {
  const installed = styling.shadcn?.installedComponents ?? [];
  const patterns = dna.componentPatterns ?? [];
  const iconGuidance = [
    '## Functional icons',
    '',
    'Read [Iconography and assets](../foundations/iconography-and-assets.md) for the accepted visual rules. Compare outline and fill by role, stroke against adjacent text, caps and corners, glyph size, state variants, and the set of functional glyphs needed for the target UI.',
    'Render functional icons from the selected set. A text character used as a stand-in does not reproduce a pictogram. Inspect the rendered mark beside its label at desktop and compact widths, including inactive items. Check the configured shadcn/ui icon library and actual project imports first. If the existing set is missing or a poor fit, look up representative icons in official catalogs such as [Lucide](https://lucide.dev/icons/), [Phosphor](https://phosphoricons.com/), or [Tabler](https://tabler.io/icons). Check the package and named exports for the target framework, required glyph coverage, and license.',
    'Record the selected library, package and representative glyphs with the reason for the choice as a proposed implementation decision. A visual match does not identify the library used in the reference screenshot.',
    'Reuse the best compatible set, or install only the selected package through the target workspace package manager when authorized. Keep one coherent family per surface and use named imports. Keep library-generated controls consistent with that family and check stroke, legibility, optical alignment, and active states at the actual rendered sizes.',
    '',
  ];
  if (styling.strategy !== 'shadcn-components') {
    const proposal =
      styling.uiKit?.status === 'proposed'
        ? 'Use shadcn/ui as the component baseline once setup is authorized. Check the official registry for the smallest set of accessible primitives that implements the target states. Map the accepted Design DNA to the semantic theme and component variants before relying on the kit’s appearance.'
        : "No shadcn/ui adapter is active. Use the project's current component and styling primitives.";
    return [
      '# Component mapping',
      '',
      `- Adapter status: \`${styling.uiKit?.status ?? 'not-detected'}\``,
      '- Epistemic status: `proposed`',
      '',
      proposal,
      '',
      ...iconGuidance,
    ].join('\n');
  }
  const candidateNames = [
    ['button', 'button'],
    ['action', 'button'],
    ['dialog', 'dialog'],
    ['modal', 'dialog'],
    ['table', 'table'],
    ['list', 'table'],
    ['avatar', 'avatar'],
    ['status', 'badge'],
    ['badge', 'badge'],
    ['search', 'input'],
    ['filter', 'input'],
  ];
  const rows = patterns.map((pattern) => {
    const haystack = `${pattern.id} ${pattern.name}`.toLowerCase();
    const candidate = candidateNames.find(([term]) => haystack.includes(term));
    const component = candidate?.[1] ?? null;
    const available = component ? installed.includes(component) : false;
    return `| ${pattern.name} | ${component ? `\`${component}\`` : 'No direct candidate'} | ${available ? 'Reuse installed source' : component ? 'Propose review; do not install automatically' : 'Implement with existing project primitives'} | \`proposed\` |`;
  });
  return [
    '# Component mapping',
    '',
    'This is technical implementation guidance, not screenshot evidence. Every mapping remains `proposed` until reviewed in the target repository.',
    '',
    `Installed shadcn/ui sources detected: ${installed.length ? installed.map((item) => `\`${item}\``).join(', ') : 'none'}.`,
    '',
    '| Designome pattern | shadcn/ui candidate | Decision | Status |',
    '| ------------------ | ------------------- | -------- | ------ |',
    ...(rows.length
      ? rows
      : [
          '| No canonical component patterns | No direct candidate | Reuse only explicit project components | `proposed` |',
        ]),
    '',
    'Respect configured aliases, React Server Components mode, primitive base, icon library, semantic variables, and local source customizations. Never initialize, add, or overwrite a component without separate authorization.',
    '',
    ...iconGuidance,
  ].join('\n');
}

function sharesValue(left = [], right = []) {
  const rightValues = new Set(right);
  return left.some((item) => rightValues.has(item));
}

function relevantConcepts(matrix, entry) {
  return matrix.concepts.filter((concept) =>
    entry.conceptRefs.includes(concept.id),
  );
}

function renderRelevantUnknowns(unknowns) {
  if (!unknowns.length) {
    return [
      '## Relevant unknowns',
      '',
      '- Status: `unknown`',
      '- No unresolved question is currently routed to this document. Absence of an unknown is not evidence that every behavior has been observed.',
    ].join('\n');
  }
  return [
    '## Relevant unknowns',
    '',
    ...unknowns.flatMap((item) => [
      `### ${item.question}`,
      '',
      '- Status: `unknown`',
      `- Unknown ID: \`${item.id}\``,
      `- Impact: \`${item.impact}\``,
      `- Missing evidence: ${(item.missingEvidence ?? []).join('; ') || 'Not documented in legacy DNA.'}`,
      `- Affected axes: ${(item.axisRefs ?? []).join(', ')}`,
      `- Concepts: ${item.conceptRefs.join(', ')}`,
      `- UI domains: ${(item.uiDomainRefs ?? []).join(', ')}`,
      `- Resolution: ${item.resolutionPlan}`,
      '',
    ]),
  ].join('\n');
}

function renderStressTests(concepts) {
  const tests = [
    ...new Set(concepts.flatMap((concept) => concept.stressTests)),
  ];
  return [
    '## Required stress tests',
    '',
    ...(tests.length
      ? tests.map((item) => `- Status: \`proposed\` — ${item}`)
      : [
          '- Status: `proposed` — Validate this guidance against the generated implementation before promotion.',
        ]),
  ].join('\n');
}

function tokenRoutedTo(token, entry) {
  return (
    entry.tokenCategories.includes(token.category) ||
    sharesValue(token.claim.conceptRefs, entry.conceptRefs) ||
    sharesValue(token.claim.uiDomainRefs, entry.uiDomainRefs)
  );
}

// One home file per artifact: rules in the rules document, components in the
// catalogue, the fidelity contract in calibration, and each token in the first
// foundation that owns its category. Other files link to the home.
export function artifactHomes(dna, matrix) {
  const projection = matrix.documentationProjection;
  const pathOf = (renderer) =>
    projection.find((entry) => entry.renderer === renderer)?.path;
  const generic = projection.filter((entry) => entry.renderer === 'generic');
  const homes = new Map();
  const set = (id, home) => home && homes.set(id, home);
  for (const rule of dna.rules) set(rule.id, pathOf('rules'));
  for (const component of dna.componentPatterns ?? [])
    set(component.id, pathOf('component-catalogue'));
  for (const token of dna.tokens)
    set(
      token.id,
      generic.find((entry) => entry.tokenCategories.includes(token.category))
        ?.path ??
        generic.find((entry) => tokenRoutedTo(token, entry))?.path ??
        pathOf('calibration'),
    );
  set('fidelity', pathOf('calibration'));
  return homes;
}

function renderHomedArtifacts(kind, items, homes, from, renderFull) {
  const full = items.filter(
    (item) => !homes?.has(item.id) || homes.get(item.id) === from,
  );
  const linked = items.filter(
    (item) => homes?.has(item.id) && homes.get(item.id) !== from,
  );
  return {
    full: full.map((item) => renderFull(item)),
    linked: linked.map((item) =>
      renderArtifactReference(kind, item, homeLink(from, homes.get(item.id))),
    ),
  };
}

function renderGenericDocument(dna, matrix, entry, homes) {
  const tokens = dna.tokens.filter((token) => tokenRoutedTo(token, entry));
  const rules = dna.rules.filter(
    (rule) =>
      entry.ruleCategories.includes(rule.category) ||
      sharesValue(rule.claim.conceptRefs, entry.conceptRefs) ||
      sharesValue(rule.claim.uiDomainRefs, entry.uiDomainRefs),
  );
  const unknowns = dna.unknowns.filter(
    (item) =>
      sharesValue(item.conceptRefs, entry.conceptRefs) ||
      sharesValue(item.uiDomainRefs, entry.uiDomainRefs),
  );
  const tokenSections = renderHomedArtifacts(
    'token',
    tokens,
    homes,
    entry.path,
    (token) => renderTokenContract(token),
  );
  const ruleSections = renderHomedArtifacts(
    'rule',
    rules,
    homes,
    entry.path,
    (rule) => renderRuleContract(rule),
  );
  const full = [...tokenSections.full, ...ruleSections.full];
  const linked = [...tokenSections.linked, ...ruleSections.linked];
  return [
    `# ${entry.title}`,
    '',
    entry.purpose,
    '',
    '## Routed Design DNA guidance',
    '',
    ...(full.length || linked.length
      ? [
          ...full,
          ...(linked.length
            ? [
                '### Also routed here',
                '',
                'These artifacts are rendered in full once, in the file each line links to.',
                '',
                ...linked,
                '',
              ]
            : []),
        ]
      : [
          '- Status: `unknown`',
          '- No accepted token or rule currently covers this subject. Use the proposed stress tests below; do not treat them as screenshot evidence.',
          '',
        ]),
    renderStressTests(relevantConcepts(matrix, entry)),
    '',
    renderRelevantUnknowns(unknowns),
    '',
  ].join('\n');
}

function renderComponentCatalogue(dna) {
  const components = dna.componentPatterns ?? [];
  return [
    '# Component catalogue',
    '',
    'Reusable patterns supported by accepted Design DNA. This is not permission to invent additional page families or roles.',
    '',
    ...(components.length
      ? components.flatMap((component) => [
          `## ${component.name}`,
          '',
          component.claim.statement,
          '',
          `- Component ID: \`${component.id}\``,
          `- Purpose: ${component.purpose ?? 'Not separately documented.'}`,
          `- UI domains: ${
            component.uiDomainRefs?.length
              ? component.uiDomainRefs.map((item) => `\`${item}\``).join(', ')
              : 'none'
          }`,
          `- Variants: ${
            component.variants
              .map((variant) =>
                typeof variant === 'string' ? variant : variant.name,
              )
              .join('; ') || 'none'
          }`,
          `- Rule references: ${component.ruleRefs.map((item) => `\`${item}\``).join(', ') || 'none'}`,
          `- Token references: ${component.tokenRefs.map((item) => `\`${item}\``).join(', ') || 'none'}`,
          claimDetails(component.claim),
          '',
        ])
      : [
          '## No accepted component pattern',
          '',
          '- Status: `unknown`',
          '- The screenshots and accepted synthesis do not support a reusable component catalogue yet.',
          '',
        ]),
  ].join('\n');
}

function renderComponentAnatomy(dna) {
  const components = dna.componentPatterns ?? [];
  return [
    '# Component anatomy',
    '',
    'Anatomy inherits the epistemic status, evidence, scope, and exceptions of its component claim.',
    '',
    ...(components.length
      ? components.flatMap((component) => [
          `## ${component.name}`,
          '',
          ...component.anatomy.flatMap((item) =>
            typeof item === 'string'
              ? [`- ${item}`]
              : [
                  `### ${item.name}`,
                  '',
                  `- Part ID: \`${item.id}\``,
                  `- Requirement: \`${item.requirement}\``,
                  `- Purpose: ${item.purpose}`,
                  ...renderAssertions(
                    item,
                    'contentConstraints',
                    'Content constraints',
                  ),
                  `- Token references: ${
                    item.tokenRefs?.length
                      ? item.tokenRefs
                          .map((tokenRef) => `\`${tokenRef}\``)
                          .join(', ')
                      : 'none'
                  }`,
                  '',
                ],
          ),
          '',
          claimDetails(component.claim),
          '',
        ])
      : [
          '- Status: `unknown`',
          '- No component anatomy has been accepted.',
          '',
        ]),
  ].join('\n');
}

function renderComponentVariants(dna) {
  const components = dna.componentPatterns ?? [];
  return [
    '# Component variants and density',
    '',
    'Variants are explicit semantic adaptations of a canonical component. Similar geometry alone does not authorize reuse.',
    '',
    ...(components.length
      ? components.flatMap((component) => [
          `## ${component.name}`,
          '',
          `- Component status: \`${component.claim.epistemicStatus}\``,
          ...(component.variants.length
            ? component.variants.flatMap((variant) =>
                typeof variant === 'string'
                  ? [
                      `### ${variant}`,
                      '',
                      '- Status: `unknown`',
                      '- The legacy Design DNA names this variant but does not type its purpose, conditions, differences, or evidence.',
                      '',
                    ]
                  : [
                      `### ${variant.name}`,
                      '',
                      `- Status: \`${variant.epistemicStatus}\``,
                      `- Purpose: ${variant.purpose}`,
                      ...renderAssertions(variant, 'conditions', 'Conditions'),
                      ...renderAssertions(
                        variant,
                        'differences',
                        'Differences',
                      ),
                      `- Evidence: ${
                        variant.evidenceRefs.length
                          ? variant.evidenceRefs
                              .map((item) => `\`${item}\``)
                              .join(', ')
                          : 'none'
                      }`,
                      '',
                    ],
              )
            : [
                '- Status: `unknown`',
                '- No accepted variant contract is available.',
                '',
              ]),
        ])
      : [
          '- Status: `unknown`',
          '- No component family is available for variant analysis.',
          '',
        ]),
  ].join('\n');
}

function renderComponentStates(dna) {
  return [
    '# Component states',
    '',
    'Every state aspect carries an independent assertion. Legacy appearance labels never establish triggers, transitions or programmatic semantics.',
    '',
    ...(dna.componentPatterns ?? []).flatMap((component) => [
      `## ${component.name}`,
      '',
      claimDetails(component.claim),
      '',
      ...component.states.map((state) => renderStateContract(state, '###')),
    ]),
    '',
  ].join('\n');
}

function renderComponentComposition(dna) {
  return [
    '# Component composition and anti-patterns',
    '',
    ...(dna.componentPatterns ?? []).flatMap((component) => [
      `## ${component.name}`,
      '',
      claimDetails(component.claim),
      '',
      ...renderAssertions(component, 'compositionRules', 'Composition rules'),
      ...renderAssertions(
        component,
        'contentConstraints',
        'Content constraints',
      ),
      ...renderAssertions(component, 'adaptationRules', 'Adaptation rules'),
      ...renderAssertions(
        component,
        'accessibilityRequirements',
        'Accessibility requirements',
      ),
      ...renderAssertions(component, 'antiPatterns', 'Anti-patterns'),
    ]),
    '',
  ].join('\n');
}

function artifactRowsForDomain(dna, domainRef) {
  const artifacts = [
    ...dna.tokens
      .filter((item) => item.claim.uiDomainRefs?.includes(domainRef))
      .map((item) => ({
        kind: 'Token',
        id: item.id,
        name: item.name,
        status: item.claim.epistemicStatus,
      })),
    ...dna.rules
      .filter((item) => item.claim.uiDomainRefs?.includes(domainRef))
      .map((item) => ({
        kind: 'Rule',
        id: item.id,
        name: item.name,
        status: item.claim.epistemicStatus,
      })),
    ...(dna.componentPatterns ?? [])
      .filter(
        (item) =>
          item.uiDomainRefs?.includes(domainRef) ||
          item.claim.uiDomainRefs?.includes(domainRef),
      )
      .map((item) => ({
        kind: 'Component',
        id: item.id,
        name: item.name,
        status: item.claim.epistemicStatus,
      })),
  ];
  return artifacts.length
    ? artifacts.map(
        (item) =>
          `- ${item.kind}: \`${item.id}\` — ${item.name} — Status: \`${item.status}\``,
      )
    : [
        '- Status: `unknown` — No accepted artifact is routed to this UI domain.',
      ];
}

function renderUiDomainDocument(dna, matrix, entry, homes) {
  const domains = entry.uiDomainRefs
    .map((domainRef) =>
      matrix.uiDomains.find((domain) => domain.id === domainRef),
    )
    .filter(Boolean);
  return [
    `# ${entry.title}`,
    '',
    entry.purpose,
    '',
    ...(domains.length
      ? domains.flatMap((domain) => {
          const coverage = dna.coverage?.uiDomains?.find(
            (item) => item.domainRef === domain.id,
          );
          const evidence = dna.evidence.filter((item) =>
            item.uiDomainRefs?.includes(domain.id),
          );
          const unknowns = dna.unknowns.filter((item) =>
            item.uiDomainRefs?.includes(domain.id),
          );
          return [
            `## ${domain.name}`,
            '',
            domain.description,
            '',
            `- Applicability: \`${coverage?.applicability ?? 'unknown'}\``,
            `- Coverage: \`${coverage?.coverageStatus ?? 'unknown'}\``,
            `- Epistemic status: \`${coverage?.epistemicStatus ?? 'unknown'}\``,
            `- Summary: ${
              coverage?.summary ??
              'This Design DNA predates typed UI-domain coverage.'
            }`,
            '',
            '### Detection cues',
            '',
            ...domain.detectionCues.map((item) => `- ${item}`),
            '',
            '### Senior inspection contract',
            '',
            ...domain.inspect.map((item) => `- ${item}`),
            '',
            '### Accepted routed artifacts',
            '',
            ...artifactRowsForDomain(dna, domain.id),
            '',
            domainRecipe(dna, domain.id, { homes, from: entry.path }),
            '',
            '### Visible evidence',
            '',
            ...(evidence.length
              ? evidence.map(
                  (item) =>
                    `- \`${item.id}\` — ${item.region}: ${item.visibleSummary}`,
                )
              : [
                  '- Status: `unknown` — No visible evidence is routed to this domain.',
                ]),
            '',
            '### Gaps and limits',
            '',
            ...(coverage?.gaps?.length
              ? coverage.gaps.map((item) => `- ${item}`)
              : [
                  '- Status: `unknown` — Domain-specific gaps are not recorded.',
                ]),
            ...domain.screenshotLimits.map(
              (item) => `- Screenshot limit: ${item}`,
            ),
            '',
            '### Required stress tests',
            '',
            ...domain.stressTests.map(
              (item) => `- Status: \`proposed\` — ${item}`,
            ),
            '',
            `### Validation — Status: \`${
              coverage?.validation?.status ?? 'pending'
            }\``,
            '',
            coverage?.validation?.method ??
              'Obtain matching evidence and forward-test this domain before promotion.',
            '',
            ...(unknowns.length ? [renderRelevantUnknowns(unknowns), ''] : []),
          ];
        })
      : [
          '- Status: `unknown`',
          '- The documentation projection does not route a recognized UI domain.',
          '',
        ]),
  ].join('\n');
}

function renderEvidenceDocument(dna) {
  const evidenceBySource = new Map(
    dna.sources.map((source) => [source.id, []]),
  );
  for (const evidence of dna.evidence) {
    if (!evidenceBySource.has(evidence.sourceRef)) {
      evidenceBySource.set(evidence.sourceRef, []);
    }
    evidenceBySource.get(evidence.sourceRef).push(evidence);
  }
  const confidenceClaims = [
    ...dna.tokens.map((item) => ({ id: item.id, claim: item.claim })),
    ...dna.rules.map((item) => ({ id: item.id, claim: item.claim })),
    ...(dna.componentPatterns ?? []).map((item) => ({
      id: item.id,
      claim: item.claim,
    })),
  ];
  return [
    '# Evidence and confidence',
    '',
    'Screenshot regions are the only source of visual truth. Repository code and styling affect integration only.',
    '',
    '## Evidence register',
    '',
    ...dna.sources.flatMap((source) => [
      `### ${source.label}`,
      '',
      '- Status: `observed`',
      `- Source ID: \`${source.id}\``,
      `- Kind: \`${source.kind}\``,
      `- Limitations: ${source.limitations.join('; ')}`,
      '',
      ...(evidenceBySource.get(source.id) ?? []).flatMap((evidence) => [
        `#### ${evidence.region}`,
        '',
        `- Evidence ID: \`${evidence.id}\``,
        `- Visible summary: ${evidence.visibleSummary}`,
        `- Limitations: ${evidence.limitations.join('; ')}`,
        '',
      ]),
    ]),
    '## Claim confidence register',
    '',
    ...confidenceClaims.map(
      ({ id, claim }) =>
        `- \`${id}\` — Status: \`${claim.epistemicStatus}\`; confidence: ${claim.confidence.score}; basis: ${claim.confidence.basis}`,
    ),
    '',
  ].join('\n');
}

function renderUnknownsDocument(dna) {
  const claims = [
    ...dna.tokens.map((item) => ({ id: item.id, claim: item.claim })),
    ...dna.rules.map((item) => ({ id: item.id, claim: item.claim })),
    ...(dna.componentPatterns ?? []).map((item) => ({
      id: item.id,
      claim: item.claim,
    })),
  ];
  const exceptions = claims.filter(({ claim }) => claim.exceptions.length);
  return [
    '# Unknowns and exceptions',
    '',
    'Unknowns are unresolved questions. They are not the same as facet coverage: a facet is `partial` as soon as any visible or otherwise supported part is documented, while its remaining questions may still appear below. Exceptions preserve the stated limits of accepted claims.',
    '',
    renderRelevantUnknowns(dna.unknowns),
    '',
    '## Claim exceptions',
    '',
    ...(exceptions.length
      ? exceptions.flatMap(({ id, claim }) => [
          `### ${id}`,
          '',
          `- Claim status: \`${claim.epistemicStatus}\``,
          ...claim.exceptions.map((item) => `- Exception: ${item}`),
          '',
        ])
      : [
          '- Status: `unknown`',
          '- No exception is documented; this does not prove that no exception exists.',
          '',
        ]),
  ].join('\n');
}

function renderCoverageDocument(dna, matrix) {
  const coverage = summarizeFacetCoverage(dna);
  const facetValidation = (dna.coverage?.axes ?? []).flatMap((axis) =>
    axis.facets.map((facet) => facet.validation?.status ?? 'pending'),
  );
  const validationCounts = Object.fromEntries(
    ['pending', 'passed', 'failed', 'not-applicable'].map((status) => [
      status,
      facetValidation.filter((item) => item === status).length,
    ]),
  );
  return [
    '# Grammar coverage',
    '',
    'Coverage is explicit for every axis facet and every routable UI domain. A missing or unobserved area remains `unknown` or `not-applicable`; it is never silently treated as complete.',
    '',
    '## Status meanings',
    '',
    '- `partial`: at least one part is supported by evidence or a canonical artifact, and the remaining gaps are listed.',
    '- `unknown`: no usable evidence or canonical artifact answers any part of the facet. Visible supported details must never be hidden under this status.',
    '- `not-applicable`: the facet is outside the admitted source or destination scope, with a concrete reason.',
    '- Destination validation is reported separately. Pending validation does not erase source evidence or turn a partial facet into unknown.',
    '',
    ...(coverage.total
      ? [
          '## Coverage summary',
          '',
          `Of ${coverage.total} facets, ${coverage.complete} are complete, ${coverage.partial} partial, ${coverage.unknown} unknown, and ${coverage['not-applicable']} not applicable.`,
          `Of the documented facets, ${coverage.documentedWithFragment} link to a declared fragment and ${coverage.documentedWithoutFragment} have no fragment link.`,
          'A fragment link identifies evidence to inspect. It does not establish that every detail of the facet has been verified.',
          '',
        ]
      : []),
    '## Destination validation summary',
    '',
    `Of ${facetValidation.length} facet validations, ${validationCounts.passed} passed, ${validationCounts.failed} failed, ${validationCounts.pending} remain pending, and ${validationCounts['not-applicable']} are not applicable.`,
    'These statuses describe forward validation on the destination product; they do not change what the source screenshots visibly established.',
    '',
    '## Axis and facet coverage',
    '',
    ...matrix.axes.flatMap((axis) => {
      const axisCoverage = dna.coverage?.axes?.find(
        (item) => item.axisRef === axis.id,
      );
      return [
        `### ${axis.order}. ${axis.name}`,
        '',
        `- Axis: \`${axis.id}\``,
        `- Coverage: \`${axisCoverage?.coverageStatus ?? 'unknown'}\``,
        `- Purpose: ${axis.purpose}`,
        '',
        ...axis.facets.flatMap((facet) => {
          const facetCoverage = axisCoverage?.facets?.find(
            (item) => item.facetRef === facet.id,
          );
          return [
            `#### ${facet.name}`,
            '',
            `- Facet: \`${facet.id}\``,
            `- Coverage: \`${facetCoverage?.coverageStatus ?? 'unknown'}\``,
            `- Epistemic status: \`${
              facetCoverage?.epistemicStatus ?? 'unknown'
            }\``,
            `- Question: ${facet.question}`,
            `- Summary: ${
              facetCoverage?.summary ??
              'No typed coverage entry exists for this facet.'
            }`,
            `- Evidence: ${
              facetCoverage?.evidenceRefs?.length
                ? facetCoverage.evidenceRefs
                    .map((item) => `\`${item}\``)
                    .join(', ')
                : 'none'
            }`,
            `- Artifacts: ${
              facetCoverage?.artifactRefs?.length
                ? facetCoverage.artifactRefs
                    .map((item) => `\`${item}\``)
                    .join(', ')
                : 'none'
            }`,
            ...(facetCoverage?.gaps?.length
              ? facetCoverage.gaps.map((item) => `- Gap: ${item}`)
              : ['- Gap: Coverage evidence has not been supplied.']),
            ...facet.screenshotLimits.map(
              (item) => `- Screenshot limit: ${item}`,
            ),
            `- Validation status: \`${
              facetCoverage?.validation?.status ?? 'pending'
            }\``,
            `- Validation method: ${
              facetCoverage?.validation?.method ??
              'Obtain matching evidence or execute a forward test.'
            }`,
            '',
          ];
        }),
      ];
    }),
    '## UI-domain coverage',
    '',
    ...matrix.uiDomains.flatMap((domain) => {
      const coverage = dna.coverage?.uiDomains?.find(
        (item) => item.domainRef === domain.id,
      );
      return [
        `### ${domain.name}`,
        '',
        `- Domain: \`${domain.id}\``,
        `- Applicability: \`${coverage?.applicability ?? 'unknown'}\``,
        `- Coverage: \`${coverage?.coverageStatus ?? 'unknown'}\``,
        `- Epistemic status: \`${coverage?.epistemicStatus ?? 'unknown'}\``,
        `- Summary: ${
          coverage?.summary ?? 'No typed UI-domain coverage entry exists.'
        }`,
        `- Evidence: ${
          coverage?.evidenceRefs?.length
            ? coverage.evidenceRefs.map((item) => `\`${item}\``).join(', ')
            : 'none'
        }`,
        `- Artifacts: ${
          coverage?.artifactRefs?.length
            ? coverage.artifactRefs.map((item) => `\`${item}\``).join(', ')
            : 'none'
        }`,
        ...(coverage?.gaps?.length
          ? coverage.gaps.map((item) => `- Gap: ${item}`)
          : ['- Gap: Domain evidence has not been supplied.']),
        `- Validation status: \`${coverage?.validation?.status ?? 'pending'}\``,
        `- Validation method: ${
          coverage?.validation?.method ??
          'Supply matching references if this domain becomes applicable.'
        }`,
        '',
      ];
    }),
  ].join('\n');
}

function renderSourceRoutingDocument(dna, matrix) {
  return [
    '# Source routing',
    '',
    'Each source records what it may contribute. A per-source `only`, `prefer`, or `exclude` directive scopes evidence without changing what is visibly true.',
    '',
    ...dna.sources.flatMap((source) => {
      const classification = source.classification;
      const directive = source.directive;
      const evidence = dna.evidence.filter(
        (item) => item.sourceRef === source.id,
      );
      const detectedDomains = (source.detectedUiDomainRefs ?? [])
        .map((domainRef) =>
          matrix.uiDomains.find((domain) => domain.id === domainRef),
        )
        .filter(Boolean);
      return [
        `## ${source.label}`,
        '',
        `- Source: \`${source.id}\``,
        `- Kind: \`${source.kind}\``,
        `- Classification status: \`${
          classification?.epistemicStatus ?? 'unknown'
        }\``,
        `- Surface: \`${classification?.surface ?? 'unknown'}\``,
        `- Archetype: ${classification?.archetype ?? 'unknown'}`,
        `- Classification confidence: ${
          classification?.confidence ?? 'unknown'
        }`,
        `- Classification basis: ${
          classification?.basis ??
          'The legacy source does not carry a typed classification.'
        }`,
        `- Limitations: ${source.limitations.join('; ')}`,
        '',
        '### Detected UI domains',
        '',
        ...(detectedDomains.length
          ? detectedDomains.map(
              (domain) => `- \`${domain.id}\` — ${domain.name}`,
            )
          : [
              '- Status: `unknown` — No typed UI domain was detected for this source.',
            ]),
        '',
        '### Evidence directive',
        '',
        `- Directive status: \`${directive ? 'observed' : 'unknown'}\``,
        `- Evidence mode: \`${directive?.evidenceMode ?? 'all'}\``,
        `- Axes: ${
          directive?.axisRefs?.length
            ? directive.axisRefs.map((item) => `\`${item}\``).join(', ')
            : 'none'
        }`,
        `- Concepts: ${
          directive?.conceptRefs?.length
            ? directive.conceptRefs.map((item) => `\`${item}\``).join(', ')
            : 'none'
        }`,
        `- UI domains: ${
          directive?.uiDomainRefs?.length
            ? directive.uiDomainRefs.map((item) => `\`${item}\``).join(', ')
            : 'none'
        }`,
        `- Token categories: ${
          directive?.tokenCategories?.join(', ') || 'none'
        }`,
        `- Rule categories: ${directive?.ruleCategories?.join(', ') || 'none'}`,
        '',
        '### Routed visible evidence',
        '',
        ...(evidence.length
          ? evidence.map(
              (item) =>
                `- \`${item.id}\` — ${item.region}: ${item.visibleSummary}`,
            )
          : ['- Status: `unknown` — No visible evidence was registered.']),
        '',
      ];
    }),
  ].join('\n');
}

function renderCalibrationDocument(dna, matrix, entry, homes) {
  const tokens = dna.tokens.filter((token) =>
    entry.tokenCategories.includes(token.category),
  );
  const rules = dna.rules.filter((rule) =>
    entry.ruleCategories.includes(rule.category),
  );
  const tokenSections = renderHomedArtifacts(
    'token',
    tokens,
    homes,
    entry.path,
    (token) => renderTokenContract(token),
  );
  return [
    '# Calibration',
    '',
    'Calibration never promotes a measured or proposed value to observed. Exact values require accepted Design DNA evidence.',
    '',
    renderFidelityContract(dna),
    '',
    '## Current calibration inputs',
    '',
    ...(tokens.length
      ? [...tokenSections.full, ...tokenSections.linked, '']
      : [
          '- Status: `unknown`',
          '- No bounded typography, spacing, or size calibration is currently accepted.',
          '',
        ]),
    '## Calibration rules',
    '',
    ...(rules.length
      ? rules.map(
          (rule) =>
            `- \`${rule.id}\` — Status: \`${rule.claim.epistemicStatus}\` — ${rule.claim.statement}`,
        )
      : ['- Status: `unknown` — No dedicated calibration rule is accepted.']),
    '',
    renderStressTests(relevantConcepts(matrix, entry)),
    '',
  ].join('\n');
}

export function renderDocumentation({
  dna,
  styling,
  integrationPolicy,
  documentationDirectory = defaultDocumentationDirectory,
  matrix,
  fragmentPaths = new Map(),
}) {
  const homes = artifactHomes(dna, matrix);
  const documents = new Map([
    [
      'README.md',
      renderDesignBrief(dna, matrix, {
        fidelityStatus: fidelityReadiness(dna).status,
        fragmentPaths,
      }),
    ],
  ]);
  for (const entry of matrix.documentationProjection) {
    const content =
      entry.renderer === 'component-catalogue'
        ? renderComponentCatalogue(dna)
        : entry.renderer === 'component-anatomy'
          ? renderComponentAnatomy(dna)
          : entry.renderer === 'component-variants'
            ? renderComponentVariants(dna)
            : entry.renderer === 'component-states'
              ? renderComponentStates(dna)
              : entry.renderer === 'component-composition'
                ? renderComponentComposition(dna)
                : entry.renderer === 'component-mapping'
                  ? renderComponentMappingDocument(dna, styling)
                  : entry.renderer === 'ui-domain'
                    ? renderUiDomainDocument(dna, matrix, entry, homes)
                    : entry.renderer === 'coverage'
                      ? renderCoverageDocument(dna, matrix)
                      : entry.renderer === 'rules'
                        ? renderRulesDocument(dna)
                        : entry.renderer === 'evidence'
                          ? renderEvidenceDocument(dna)
                          : entry.renderer === 'unknowns'
                            ? renderUnknownsDocument(dna)
                            : entry.renderer === 'calibration'
                              ? renderCalibrationDocument(
                                  dna,
                                  matrix,
                                  entry,
                                  homes,
                                )
                              : entry.renderer === 'source-routing'
                                ? renderSourceRoutingDocument(dna, matrix)
                                : entry.renderer === 'integration'
                                  ? renderIntegrationDocument({
                                      dna,
                                      styling,
                                      integrationPolicy,
                                      documentationDirectory,
                                    })
                                  : renderGenericDocument(
                                      dna,
                                      matrix,
                                      entry,
                                      homes,
                                    );
    documents.set(entry.path, content);
  }
  return documents;
}

export async function projectDocumentation(
  dna,
  { rootDirectory = pluginRoot } = {},
) {
  await assertValidDesignDna(dna, { rootDirectory });
  const matrix = await readJson(
    path.join(rootDirectory, 'concepts/concept-matrix.v0.3.json'),
  );
  const documents = renderDocumentation({
    dna,
    matrix,
    styling: { strategy: 'guidance-only', system: 'unknown', evidence: [] },
    integrationPolicy: { existingRulePaths: [], rulePrecedence: 'complement' },
  });
  const integrationEntry = matrix.documentationProjection.find(
    (entry) => entry.renderer === 'integration',
  );
  if (integrationEntry)
    documents.set(
      integrationEntry.path,
      '# Repository integration\n\n- Status: `unknown` — This is a documentation-only projection. No target project was inspected or installed. The Design DNA acceptance status remains unchanged.\n',
    );
  return documents;
}

async function detectStylingContext(
  projectRoot,
  cssEntryPath,
  requestedStrategy,
  uiKitPreference,
  projectContext,
) {
  const frontendRoot = requireFrontend(projectContext);
  const packagePath = path.join(frontendRoot, 'package.json');
  const packageJson = (await pathExists(packagePath))
    ? await readJson(packagePath)
    : {};
  const dependencies = {
    ...(packageJson.dependencies ?? {}),
    ...(packageJson.devDependencies ?? {}),
  };
  const css = (await readTextIfExists(cssEntryPath)) ?? '';
  const shadcnConfig = projectContext.shadcn;
  const tailwindVersion = dependencies.tailwindcss ?? null;
  const tailwindEvidence = [];
  if (tailwindVersion)
    tailwindEvidence.push(
      `package.json declares tailwindcss ${tailwindVersion}`,
    );
  if (dependencies['@tailwindcss/postcss'])
    tailwindEvidence.push('package.json declares @tailwindcss/postcss');
  if (
    /@import\s+["']tailwindcss["']/u.test(css) ||
    /@tailwind\s+(?:base|components|utilities)/u.test(css)
  )
    tailwindEvidence.push('The CSS entry contains a Tailwind directive');
  const detectedSystem = shadcnConfig
    ? 'shadcn'
    : tailwindEvidence.length
      ? 'tailwind'
      : 'css';
  const shadcnEvidence = shadcnConfig
    ? [
        'components.json declares a shadcn/ui project',
        ...(shadcnConfig.tailwind?.cssVariables === true
          ? ['components.json enables CSS-variable theming']
          : []),
      ]
    : [];
  const strategy =
    requestedStrategy === 'auto'
      ? detectedSystem === 'shadcn' && uiKitPreference !== 'none'
        ? 'shadcn-components'
        : tailwindEvidence.length > 0
          ? 'tailwind-utilities'
          : 'css-variables'
      : requestedStrategy;
  if (
    strategy === 'tailwind-utilities' &&
    !['tailwind', 'shadcn'].includes(detectedSystem)
  ) {
    throw new DesignomeError(
      'Tailwind strategy was requested but Tailwind was not detected',
      { code: 'STYLE_STRATEGY_UNAVAILABLE' },
    );
  }
  if (strategy === 'shadcn-components' && !shadcnConfig) {
    throw new DesignomeError(
      'shadcn/ui strategy was requested but components.json was not detected',
      { code: 'STYLE_STRATEGY_UNAVAILABLE' },
    );
  }
  const installedComponents = new Set(
    projectContext.components.map((component) => component.name),
  );
  const usesOtherComponentKit = projectContext.libraries.some(
    ({ name, imports }) =>
      imports.length > 0 &&
      /^(?:@mui\/|@chakra-ui\/|@mantine\/|@heroui\/|antd$)/u.test(name),
  );
  const preferShadcnForReact =
    uiKitPreference === 'auto' &&
    requestedStrategy === 'auto' &&
    projectContext.frontend.platform === 'web' &&
    (dependencies.next || (dependencies.react && dependencies['react-dom'])) &&
    !usesOtherComponentKit;
  return {
    projectContext,
    system: detectedSystem,
    strategy,
    version: tailwindVersion,
    evidence: [...shadcnEvidence, ...tailwindEvidence],
    uiKit: shadcnConfig
      ? {
          preference: uiKitPreference,
          status: strategy === 'shadcn-components' ? 'reuse' : 'disabled',
        }
      : uiKitPreference === 'shadcn' || preferShadcnForReact
        ? {
            preference: uiKitPreference,
            status: 'proposed',
            requiredAction:
              'Review and explicitly authorize shadcn/ui initialization before changing the target project.',
          }
        : { preference: uiKitPreference, status: 'not-detected' },
    ...(shadcnConfig
      ? {
          shadcn: {
            style: shadcnConfig.style ?? null,
            base: shadcnConfig.base ?? null,
            iconLibrary: shadcnConfig.iconLibrary ?? null,
            rsc: shadcnConfig.rsc ?? null,
            cssVariables: shadcnConfig.tailwind?.cssVariables ?? null,
            aliases: shadcnConfig.aliases ?? {},
            installedComponents: [...installedComponents].sort(),
          },
        }
      : {}),
  };
}

async function assertProjectRoot(projectRoot) {
  const requested = path.resolve(projectRoot);
  const resolved = await fs.realpath(requested).catch(() => requested);
  const filesystemRoot = path.parse(resolved).root;
  if (resolved === filesystemRoot || resolved === path.resolve(os.homedir())) {
    throw new DesignomeError(
      'Refusing to use a broad filesystem or home directory as a target project',
      {
        code: 'UNSAFE_TARGET_PROJECT',
      },
    );
  }
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat?.isDirectory()) {
    throw new DesignomeError(`Target project is not a directory: ${resolved}`, {
      code: 'TARGET_PROJECT_MISSING',
    });
  }
  const packagePath = path.join(resolved, 'package.json');
  if (!(await pathExists(packagePath))) {
    throw new DesignomeError('Target project is missing package.json', {
      code: 'PROJECT_PACKAGE_JSON_MISSING',
      details: {
        checkedPath: packagePath,
        prerequisite:
          'Designome installation and audit require a JavaScript package root with package.json.',
        resolution:
          'Pass the application package root or create package.json before retrying.',
        writesPerformed: false,
      },
    });
  }
  return resolved;
}

async function assertManagedDirectorySafe(projectRoot) {
  const managedDirectory = path.join(projectRoot, '.designome');
  if (!(await pathExists(managedDirectory))) return;
  const stat = await fs.stat(managedDirectory);
  if (!stat.isDirectory()) {
    throw new DesignomeError('.designome exists but is not a directory', {
      code: 'UNSAFE_MANAGED_DIRECTORY',
    });
  }
  const realManagedDirectory = await fs.realpath(managedDirectory);
  relativeInside(projectRoot, realManagedDirectory, '.designome directory');
}

async function resolveCssEntry(projectRoot, requestedEntry) {
  if (requestedEntry) {
    const candidate = resolveProjectPath(
      projectRoot,
      requestedEntry,
      '--css-entry',
    );
    if (!(await pathExists(candidate))) {
      throw new DesignomeError(`CSS entry does not exist: ${requestedEntry}`, {
        code: 'CSS_ENTRY_MISSING',
      });
    }
    const resolved = await fs.realpath(candidate);
    relativeInside(projectRoot, resolved, '--css-entry');
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) {
      throw new DesignomeError(`CSS entry is not a file: ${requestedEntry}`, {
        code: 'INVALID_CSS_ENTRY',
      });
    }
    return resolved;
  }

  const matches = [];
  for (const candidate of cssCandidates) {
    const candidatePath = path.join(projectRoot, candidate);
    if (await pathExists(candidatePath)) {
      const resolvedCandidate = await fs.realpath(candidatePath);
      relativeInside(projectRoot, resolvedCandidate, 'discovered CSS entry');
      matches.push(resolvedCandidate);
    }
  }
  if (matches.length !== 1) {
    throw new DesignomeError(
      matches.length === 0
        ? 'No supported CSS entry was discovered; pass --css-entry'
        : 'Multiple CSS entries were discovered; pass --css-entry',
      {
        code: 'CSS_ENTRY_AMBIGUOUS',
        details: matches.map((match) =>
          toPosixPath(path.relative(projectRoot, match)),
        ),
      },
    );
  }
  return matches[0];
}

async function discoverInstructionFiles(projectRoot, cssEntryPath) {
  const results = [];
  const relativeDirectory = path.relative(
    projectRoot,
    path.dirname(cssEntryPath),
  );
  const segments =
    relativeDirectory === '' ? [] : relativeDirectory.split(path.sep);
  let current = projectRoot;
  for (const segment of ['', ...segments]) {
    if (segment) current = path.join(current, segment);
    for (const name of ['AGENTS.md', 'CLAUDE.md']) {
      const candidate = path.join(current, name);
      if ((await pathExists(candidate)) && !results.includes(candidate))
        results.push(candidate);
    }
  }
  return results.map((result) =>
    toPosixPath(path.relative(projectRoot, result)),
  );
}

async function readBytesIfExists(filePath) {
  try {
    return await fs.readFile(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function collectVisualFragments(dna, dnaDirectory) {
  const files = new Map();
  const fragmentPaths = new Map();
  if (dna.schemaVersion !== '0.3.0') return { files, fragmentPaths };
  for (const source of dna.sources) {
    const regions = dna.evidence.filter(
      (entry) => entry.sourceRef === source.id && entry.crop !== undefined,
    );
    if (!regions.length) continue;
    const decoded = await decodeMeasurementImage(
      path.resolve(dnaDirectory, source.path),
    );
    if (
      decoded.source.contentHash !== source.contentHash ||
      decoded.source.width !== source.dimensions.width ||
      decoded.source.height !== source.dimensions.height
    ) {
      throw new DesignomeError(
        'Screenshot no longer matches accepted evidence: ' + source.id,
        {
          code: 'VISUAL_EVIDENCE_SOURCE_MISMATCH',
        },
      );
    }
    const byBounds = new Map();
    for (const entry of regions) {
      const region = parseRegion(
        entry.crop,
        decoded.source.width,
        decoded.source.height,
      );
      const bounds = [region.x, region.y, region.width, region.height].join(
        ',',
      );
      if (!byBounds.has(bounds)) {
        const filename = 'visual-evidence/' + entry.id + '.png';
        files.set(
          filename,
          await encodeSourceCrop(decoded.pixels, decoded.source.width, region),
        );
        byBounds.set(bounds, filename);
      }
      fragmentPaths.set(entry.id, byBounds.get(bounds));
    }
  }
  return { files, fragmentPaths };
}

function manifestArtifact(manifest, relativePath, kind) {
  return manifest?.managedArtifacts?.find(
    (artifact) => artifact.path === relativePath && artifact.kind === kind,
  );
}

async function inspectOwnedFile(
  projectRoot,
  relativePath,
  desiredContent,
  previousManifest,
) {
  const absolutePath = path.join(projectRoot, relativePath);
  await assertResourceInside(projectRoot, absolutePath);
  const current = await readBytesIfExists(absolutePath);
  const previous = manifestArtifact(previousManifest, relativePath, 'file');
  const desiredChecksum = sha256(desiredContent);
  const observedChecksum = current === null ? null : sha256(current);
  if (!previous && current !== null) {
    return {
      path: relativePath,
      kind: 'file',
      action: 'conflict',
      reason: 'Existing file is not owned by the manifest.',
      expectedOwner: 'designome',
      recordedChecksum: null,
      observedChecksum,
      nature: 'unmanaged-file-collision',
      refusedOperations: ['overwrite'],
      safeResolutions: [
        'Move or rename the unmanaged file after review.',
        'Choose a different Designome installation path.',
      ],
    };
  }
  if (previous && current === null) {
    return {
      path: relativePath,
      kind: 'file',
      action: 'conflict',
      reason: 'Previously managed file is missing.',
      expectedOwner: 'designome',
      recordedChecksum: previous.sha256,
      observedChecksum: null,
      nature: 'managed-file-missing',
      refusedOperations: ['overwrite', 'delete'],
      safeResolutions: [
        'Restore the manifest-owned file from version control.',
        'Perform an explicit ownership migration before reinstalling.',
      ],
    };
  }
  if (previous && observedChecksum !== previous.sha256) {
    return {
      path: relativePath,
      kind: 'file',
      action: 'conflict',
      reason: 'Managed file was modified outside Designome.',
      expectedOwner: 'designome',
      recordedChecksum: previous.sha256,
      observedChecksum,
      nature: 'managed-file-modified',
      refusedOperations: ['overwrite', 'delete'],
      safeResolutions: [
        'Move intentional changes to a user-owned override and restore the managed file.',
        'Review and explicitly migrate ownership before reinstalling.',
      ],
    };
  }
  return {
    path: relativePath,
    kind: 'file',
    action:
      current === null
        ? 'create'
        : observedChecksum === desiredChecksum
          ? 'unchanged'
          : 'update',
    content: desiredContent,
    sha256: desiredChecksum,
    observedChecksum,
  };
}

async function hasStandaloneSkill(
  projectRoot,
  skillsDirectory,
  standaloneSkills,
) {
  for (const skill of standaloneSkills) {
    const bundleManifestPath = path.join(
      projectRoot,
      skillsDirectory,
      skill,
      'bundle-manifest.json',
    );
    if (!(await pathExists(bundleManifestPath))) continue;
    const bundleManifest = await readJson(bundleManifestPath).catch(() => null);
    if (
      bundleManifest?.bundleFormatVersion === '1.0.0' &&
      bundleManifest.skill === skill
    )
      return true;
  }
  return false;
}

async function hasStandaloneAuditSkill(projectRoot, skillsDirectory) {
  return hasStandaloneSkill(
    projectRoot,
    skillsDirectory,
    standaloneAuditSkills,
  );
}

async function hasStandaloneUiSkill(projectRoot, skillsDirectory) {
  return hasStandaloneSkill(projectRoot, skillsDirectory, standaloneUiSkills);
}

// A legacy directory may have been replaced by a symlink since its last
// installation. Never move, create, or prune resources through such a path.
async function assertResourceInside(root, absolute) {
  let parent = path.dirname(absolute);
  while (parent !== root) {
    const real = await fs.realpath(parent).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (real) {
      if (real !== parent)
        throw new DesignomeError('Managed resource directory is redirected', {
          code: 'UNSAFE_MANAGED_DIRECTORY',
          details: { path: parent },
        });
      break;
    }
    const next = path.dirname(parent);
    if (next === parent)
      throw new DesignomeError('Invalid managed path', {
        code: 'INVALID_MANAGED_PATH',
      });
    parent = next;
  }
}

// Native evidence uses the same decoder as the plugin. Give it a private
// import map so importing the validator never depends on the target package.
async function addReviewCodec(shared) {
  const lib = path.dirname(fileURLToPath(import.meta.resolve('#png-codec')));
  const root = path.dirname(lib);
  const { name, version, license } = await readJson(
    path.join(root, 'package.json'),
  );
  const vendor = `${sharedUi}/vendor/pngjs`;
  shared.set(
    `${sharedUi}/package.json`,
    jsonText({
      private: true,
      type: 'module',
      imports: { '#png-codec': './vendor/pngjs/lib/png-sync.js' },
    }),
  );
  shared.set(
    `${vendor}/package.json`,
    jsonText({ name, version, license, type: 'commonjs' }),
  );
  shared.set(
    `${vendor}/LICENSE`,
    await fs.readFile(path.join(root, 'LICENSE')),
  );
  for (const file of (await fs.readdir(lib)).sort()) {
    if (file.endsWith('.js'))
      shared.set(
        `${vendor}/lib/${file}`,
        await fs.readFile(path.join(lib, file)),
      );
  }
}

async function checklistGuide(documentationRelative) {
  const guide = path.posix.relative(
    documentationRelative,
    `${checklistRoot}/procedure.md`,
  );
  return (
    await fs.readFile(path.join(pluginRoot, 'docs/checklist-review.md'), 'utf8')
  ).replaceAll('vendor/checklist-design/guide.md', guide);
}

async function readUiSkill() {
  const projectUiSource = path.join(
    pluginRoot,
    'skill-sources',
    'designome-ui',
  );
  const projectUiReferences = path.join(projectUiSource, 'references');
  const projectUiScripts = path.join(projectUiSource, 'scripts');
  const uiSkill = new Map([
    [
      'SKILL.md',
      await fs.readFile(path.join(projectUiSource, 'skill.md'), 'utf8'),
    ],
    [
      'agents/openai.yaml',
      await fs.readFile(
        path.join(projectUiSource, 'agents', 'openai.yaml'),
        'utf8',
      ),
    ],
  ]);
  const projectUiReferenceFiles = (
    await fs.readdir(projectUiReferences, {
      recursive: true,
      withFileTypes: true,
    })
  )
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort();
  for (const absolutePath of projectUiReferenceFiles) {
    const filename = toPosixPath(
      path.relative(projectUiReferences, absolutePath),
    );
    uiSkill.set(`references/${filename}`, await fs.readFile(absolutePath));
  }
  const projectUiScriptFiles = (await fs.readdir(projectUiScripts))
    .filter((filename) => filename.endsWith('.mjs'))
    .sort();
  for (const filename of projectUiScriptFiles) {
    uiSkill.set(
      `scripts/${filename}`,
      await fs.readFile(path.join(projectUiScripts, filename), 'utf8'),
    );
  }
  return uiSkill;
}

// Isolated generators need the exact candidate workflow without the plugin,
// the raw DNA, a host-specific installation or any target implementation.
export async function projectUiPacket(documentationDirectory) {
  const files = new Map();
  for (const [name, bytes] of await readUiSkill())
    files.set(`${sharedUi}/${name}`, bytes);
  await addReviewCodec(files);
  files.set(
    `${documentationDirectory}/checklist-review.md`,
    await checklistGuide(documentationDirectory),
  );
  return files;
}

function scriptLauncher(relativePath) {
  const specifier = JSON.stringify(relativePath);
  return `#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from ${specifier};
export * from ${specifier};
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
`;
}

async function inspectObsoleteFiles({
  projectRoot,
  previousManifest,
  documentationRelative,
  desiredPaths,
}) {
  if (!previousManifest) return [];
  const previousDirectory =
    previousManifest.adapter?.documentationDirectory ?? documentationRelative;
  const prefix = `${previousDirectory.replace(/\/$/u, '')}/`;
  // Only retire exports owned by an actual managed host entry. Standalone
  // skills and untracked files in the same directory remain user-owned.
  const ownedRoots = [
    prefix,
    `${sharedUi}/references/`,
    `${sharedUi}/scripts/`,
    `${sharedUi}/vendor/pngjs/`,
    `${sharedAudit}/references/`,
  ];
  for (const { directory } of [...uiSkillTargets, ...auditSkillTargets]) {
    if (manifestArtifact(previousManifest, `${directory}/SKILL.md`, 'file')) {
      ownedRoots.push(`${directory}/references/`);
    }
  }
  const obsolete = (previousManifest.managedArtifacts ?? []).filter(
    (artifact) =>
      artifact.kind === 'file' &&
      ownedRoots.some((root) => artifact.path.startsWith(root)) &&
      !desiredPaths.has(artifact.path),
  );
  const actions = [];
  for (const artifact of obsolete) {
    const absolutePath = resolveProjectPath(
      projectRoot,
      artifact.path,
      'obsolete managed path',
    );
    if (toPosixPath(path.relative(projectRoot, absolutePath)) !== artifact.path)
      throw new DesignomeError('Non-canonical obsolete managed path', {
        code: 'INVALID_MANAGED_PATH',
      });
    await assertResourceInside(projectRoot, absolutePath);
    const current = await readBytesIfExists(absolutePath);
    if (current === null) {
      actions.push({
        path: artifact.path,
        kind: 'file',
        action: 'conflict',
        reason: 'Previously managed resource is missing.',
        expectedOwner: 'designome',
        recordedChecksum: artifact.sha256,
        observedChecksum: null,
        nature: 'managed-file-missing',
        refusedOperations: ['delete', 'overwrite'],
        safeResolutions: [
          'Restore the managed file before retrying the migration.',
          'Review an explicit ownership migration.',
        ],
      });
    } else if (sha256(current) !== artifact.sha256) {
      actions.push({
        path: artifact.path,
        kind: 'file',
        action: 'conflict',
        reason: 'Managed resource was modified outside Designome.',
        expectedOwner: 'designome',
        recordedChecksum: artifact.sha256,
        observedChecksum: sha256(current),
        nature: 'managed-file-modified',
        refusedOperations: ['delete', 'overwrite'],
        safeResolutions: [
          'Move intentional changes to user-owned documentation and restore the managed file.',
          'Review an explicit ownership migration.',
        ],
      });
    } else {
      actions.push({
        path: artifact.path,
        kind: 'file',
        action: 'delete',
        observedChecksum: sha256(current),
      });
    }
  }
  return actions;
}

async function inspectBlockFile({
  projectRoot,
  relativePath,
  desiredBlock,
  startMarker,
  endMarker,
  placement,
  previousManifest,
}) {
  const absolutePath = path.join(projectRoot, relativePath);
  const current = (await readTextIfExists(absolutePath)) ?? '';
  const inspection = inspectManagedBlock(current, startMarker, endMarker);
  const previous = manifestArtifact(previousManifest, relativePath, 'block');

  if (!previous && (inspection.startCount !== 0 || inspection.endCount !== 0)) {
    return {
      path: relativePath,
      kind: 'block',
      action: 'conflict',
      reason: 'Existing managed markers are not owned by the manifest.',
      expectedOwner: 'designome',
      recordedChecksum: null,
      observedChecksum: inspection.block ? sha256(inspection.block) : null,
      nature: 'unmanaged-marker-collision',
      refusedOperations: ['overwrite'],
      safeResolutions: [
        'Remove or rename the unmanaged markers after review.',
        'Adopt the block only through an explicit ownership migration.',
      ],
    };
  }
  if (previous) {
    if (
      inspection.startCount !== 1 ||
      inspection.endCount !== 1 ||
      inspection.block === null
    ) {
      return {
        path: relativePath,
        kind: 'block',
        action: 'conflict',
        reason: 'Managed markers are missing or duplicated.',
        expectedOwner: 'designome',
        recordedChecksum: previous.sha256,
        observedChecksum: inspection.block ? sha256(inspection.block) : null,
        nature: 'managed-marker-structure-changed',
        refusedOperations: ['overwrite'],
        safeResolutions: [
          'Restore exactly one manifest-owned marker block.',
          'Review an explicit ownership migration.',
        ],
      };
    }
    if (sha256(inspection.block) !== previous.sha256) {
      return {
        path: relativePath,
        kind: 'block',
        action: 'conflict',
        reason: 'Managed block was modified outside Designome.',
        expectedOwner: 'designome',
        recordedChecksum: previous.sha256,
        observedChecksum: sha256(inspection.block),
        nature: 'managed-block-modified',
        refusedOperations: ['overwrite'],
        safeResolutions: [
          'Move intentional changes outside the managed block and restore it.',
          'Review an explicit ownership migration.',
        ],
      };
    }
  }

  let desiredContent;
  try {
    desiredContent = upsertManagedBlock(
      current,
      desiredBlock,
      startMarker,
      endMarker,
      { placement },
    );
  } catch (error) {
    return {
      path: relativePath,
      kind: 'block',
      action: 'conflict',
      reason: error.message,
      expectedOwner: 'designome',
      recordedChecksum: previous?.sha256 ?? null,
      observedChecksum: inspection.block ? sha256(inspection.block) : null,
      nature: 'managed-block-invalid',
      refusedOperations: ['overwrite'],
      safeResolutions: ['Repair the marker structure and retry the dry-run.'],
    };
  }
  return {
    path: relativePath,
    kind: 'block',
    action:
      current === ''
        ? 'create'
        : current === desiredContent
          ? 'unchanged'
          : 'update',
    content: desiredContent,
    blockSha256: sha256(desiredBlock),
    startMarker,
    endMarker,
    observedChecksum: current === '' ? null : sha256(current),
  };
}

function publicAction(action) {
  const {
    content,
    blockSha256,
    startMarker,
    endMarker,
    sha256: contentSha,
    ...safe
  } = action;
  return safe;
}

async function removeEmptyParents(projectRoot, absolutePath) {
  let current = path.dirname(absolutePath);
  while (
    current !== projectRoot &&
    current.startsWith(`${projectRoot}${path.sep}`)
  ) {
    const entries = await fs.readdir(current).catch(() => null);
    if (!entries || entries.length > 0) break;
    await fs.rmdir(current).catch(() => {});
    current = path.dirname(current);
  }
}

async function writeTransactionJournal(projectRoot, journal) {
  await atomicWrite(
    path.join(projectRoot, transactionRelativePath),
    jsonText(journal),
  );
}

async function rollbackTransaction(projectRoot, journal) {
  const rollbackErrors = [];
  for (const backup of [...journal.backups].reverse()) {
    let absolutePath;
    try {
      if (
        typeof backup.path !== 'string' ||
        (backup.content !== null && typeof backup.content !== 'string')
      ) {
        throw new Error('Transaction backup entry is invalid');
      }
      absolutePath = resolveProjectPath(
        projectRoot,
        backup.path,
        'transaction backup path',
      );
      if (backup.content === null) {
        await fs.rm(absolutePath, { force: true });
        await removeEmptyParents(projectRoot, absolutePath);
      } else {
        const content =
          backup.encoding === 'base64'
            ? Buffer.from(backup.content, 'base64')
            : backup.content;
        await atomicWrite(absolutePath, content);
      }
    } catch (error) {
      rollbackErrors.push(`${backup.path}: ${error.message}`);
    }
  }
  if (rollbackErrors.length > 0) {
    throw new DesignomeError('Installation rollback was incomplete', {
      code: 'INSTALLATION_ROLLBACK_FAILED',
      details: rollbackErrors,
    });
  }
}

export async function recoverInterruptedInstallation({ projectPath }) {
  const projectRoot = await assertProjectRoot(projectPath);
  const journalPath = path.join(projectRoot, transactionRelativePath);
  if (!(await pathExists(journalPath))) {
    return { status: 'not-required', recovered: false };
  }
  let journal;
  try {
    journal = await readJson(journalPath);
  } catch (error) {
    throw new DesignomeError('Interrupted installation journal is unreadable', {
      code: 'INSTALLATION_JOURNAL_UNREADABLE',
      details: [error.message],
    });
  }
  if (journal.schemaVersion !== '1.0.0' || !Array.isArray(journal.backups)) {
    throw new DesignomeError(
      'Interrupted installation journal is incompatible',
      {
        code: 'INSTALLATION_JOURNAL_INCOMPATIBLE',
        details: { schemaVersion: journal.schemaVersion ?? null },
      },
    );
  }
  if (journal.owner !== 'designome') {
    throw new DesignomeError(
      'Interrupted installation journal owner is invalid',
      {
        code: 'INSTALLATION_JOURNAL_INCOMPATIBLE',
        details: { owner: journal.owner ?? null },
      },
    );
  }
  await rollbackTransaction(projectRoot, journal);
  await fs.rm(journalPath, { force: true });
  await removeEmptyParents(projectRoot, journalPath);
  return {
    status: 'recovered',
    recovered: true,
    transactionId: journal.transactionId,
    restoredArtifactCount: journal.backups.length,
  };
}

async function prepareInstallation(plan, writeActions, transactionId) {
  const stagingDirectory = await fs.mkdtemp(
    path.join(os.tmpdir(), `designome-install-${transactionId}-`),
  );
  const prepared = [];
  try {
    for (const [index, action] of writeActions.entries()) {
      if (action.action === 'delete') {
        prepared.push({ ...action, stagedPath: null });
        continue;
      }
      const stagedPath = path.join(stagingDirectory, String(index));
      await atomicWrite(stagedPath, action.content);
      const stagedContent = await fs.readFile(stagedPath);
      if (sha256(stagedContent) !== sha256(action.content)) {
        throw new DesignomeError(
          'Prepared installation artifact failed validation',
          {
            code: 'INSTALLATION_PREPARATION_INVALID',
            details: { path: action.path },
          },
        );
      }
      prepared.push({ ...action, stagedPath });
    }
    return { stagingDirectory, prepared };
  } catch (error) {
    await fs.rm(stagingDirectory, { force: true, recursive: true });
    throw error;
  }
}

async function assertPlanStillCurrent(projectRoot, action) {
  const absolutePath = path.join(projectRoot, action.path);
  if (action.kind === 'file')
    await assertResourceInside(projectRoot, absolutePath);
  const current = await readBytesIfExists(absolutePath);
  const observed = current === null ? null : sha256(current);
  if (observed !== (action.observedChecksum ?? null)) {
    throw new DesignomeError('Target changed after installation planning', {
      code: 'INSTALLATION_PLAN_STALE',
      details: {
        path: action.path,
        plannedChecksum: action.observedChecksum ?? null,
        observedChecksum: observed,
        refusedOperations: [action.action],
        resolution: 'Run a new diagnostic and dry-run before retrying.',
      },
    });
  }
}

async function verifyAppliedActions(projectRoot, actions) {
  const errors = [];
  for (const action of actions) {
    const absolutePath = path.join(projectRoot, action.path);
    const current = await readBytesIfExists(absolutePath);
    if (action.action === 'delete') {
      if (current !== null) errors.push(`${action.path} was not deleted`);
    } else if (current === null || sha256(current) !== sha256(action.content)) {
      errors.push(`${action.path} does not match its prepared content`);
    }
  }
  if (errors.length > 0) {
    throw new DesignomeError(
      'Applied installation files failed validation before manifest commit',
      {
        code: 'INSTALLATION_APPLY_VERIFICATION_FAILED',
        details: errors,
      },
    );
  }
}

export async function planInstallation({
  dnaPath,
  projectPath,
  cssEntry,
  scope = ':root',
  documentationDirectory = defaultDocumentationDirectory,
  rulePrecedence = 'complement',
  existingRulePaths = [],
  stylingStrategy = 'auto',
  uiKitPreference = 'auto',
  instructionsReviewed = false,
}) {
  if (![':root', '[data-designome]'].includes(scope)) {
    throw new DesignomeError(
      'CSS scope must be either :root or [data-designome]',
      { code: 'INVALID_CSS_SCOPE' },
    );
  }
  if (
    !['complement', 'existing-first', 'designome-first'].includes(
      rulePrecedence,
    )
  ) {
    throw new DesignomeError(
      'Rule precedence must be complement, existing-first, or designome-first',
      {
        code: 'INVALID_RULE_PRECEDENCE',
      },
    );
  }
  if (!['auto', 'none', 'shadcn'].includes(uiKitPreference)) {
    throw new DesignomeError(
      'UI kit preference must be auto, none, or shadcn',
      { code: 'INVALID_UI_KIT_PREFERENCE' },
    );
  }
  if (
    ![
      'auto',
      'css-variables',
      'tailwind-utilities',
      'shadcn-components',
    ].includes(stylingStrategy)
  ) {
    throw new DesignomeError(
      'Styling strategy must be auto, css-variables, tailwind-utilities, or shadcn-components',
      {
        code: 'INVALID_STYLE_STRATEGY',
      },
    );
  }

  const projectRoot = await assertProjectRoot(projectPath);
  await assertManagedDirectorySafe(projectRoot);
  const resolvedDnaPath = path.resolve(dnaPath);
  const dna = await readJson(resolvedDnaPath).catch((error) => {
    throw new DesignomeError(`Cannot read Design DNA: ${resolvedDnaPath}`, {
      code: 'DESIGN_DNA_UNREADABLE',
      details: [error.message],
    });
  });
  await assertValidDesignDna(dna, { requireAccepted: true });
  const conceptMatrix = await readJson(
    path.join(pluginRoot, 'concepts', 'concept-matrix.v0.3.json'),
  );

  const projectContext = await discoverProject({
    projectPath: projectRoot,
    cssEntry,
  });
  const frontendRoot = requireFrontend(projectContext);
  const discoveredCssEntry =
    !cssEntry && projectContext.frontend.cssEntries.length === 1
      ? path.relative(projectRoot, projectContext.frontend.cssEntries[0])
      : cssEntry;
  if (!cssEntry && frontendRoot !== projectRoot && !discoveredCssEntry)
    throw new DesignomeError(
      'Selected frontend has multiple or missing CSS entries; pass --css-entry',
      {
        code: 'CSS_ENTRY_AMBIGUOUS',
        details: projectContext.frontend.cssEntries,
      },
    );
  const resolvedCssEntry = await resolveCssEntry(
    projectRoot,
    discoveredCssEntry,
  );
  const cssEntryRelative = toPosixPath(
    relativeInside(projectRoot, resolvedCssEntry, 'CSS entry'),
  );
  const cssDirectory = path.dirname(resolvedCssEntry);
  const resolvedDocumentationDirectory = resolveProjectPath(
    projectRoot,
    documentationDirectory,
    '--docs-dir',
  );
  const documentationRelative = toPosixPath(
    relativeInside(projectRoot, resolvedDocumentationDirectory, '--docs-dir'),
  );
  if (
    !documentationRelative ||
    documentationRelative === '.' ||
    documentationRelative.startsWith('.designome')
  ) {
    throw new DesignomeError(
      'Documentation directory must be a visible project-relative directory outside .designome',
      {
        code: 'INVALID_DOCUMENTATION_DIRECTORY',
      },
    );
  }
  const normalizedExistingRulePaths = [];
  for (const rulePath of existingRulePaths) {
    const absoluteRulePath = resolveProjectPath(
      projectRoot,
      rulePath,
      '--existing-rules',
    );
    if (!(await pathExists(absoluteRulePath))) {
      throw new DesignomeError(
        `Declared existing rule path does not exist: ${rulePath}`,
        {
          code: 'EXISTING_RULE_PATH_MISSING',
        },
      );
    }
    normalizedExistingRulePaths.push(
      toPosixPath(
        relativeInside(
          projectRoot,
          await fs.realpath(absoluteRulePath),
          '--existing-rules',
        ),
      ),
    );
  }
  const styling = await detectStylingContext(
    projectRoot,
    resolvedCssEntry,
    stylingStrategy,
    uiKitPreference,
    projectContext,
  );
  projectContext.instructions = [
    ...new Set([
      ...projectContext.instructions,
      path.join(projectRoot, 'AGENTS.md'),
      path.join(projectRoot, 'CLAUDE.md'),
    ]),
  ].sort();
  const integrationPolicy = {
    documentationLayout: 'complete-v1',
    rulePrecedence,
    existingRulePaths: [...new Set(normalizedExistingRulePaths)].sort(),
    uiKitPreference,
  };
  const generatedCssPath = path.join(cssDirectory, 'designome.generated.css');
  const overridesCssPath = path.join(cssDirectory, 'designome.overrides.css');
  if (
    resolvedCssEntry === generatedCssPath ||
    resolvedCssEntry === overridesCssPath
  ) {
    throw new DesignomeError(
      'The CSS entry cannot be a Designome-managed CSS file',
      {
        code: 'INVALID_CSS_ENTRY',
      },
    );
  }

  const generatedCssRelative = toPosixPath(
    relativeInside(projectRoot, generatedCssPath),
  );
  const overridesCssRelative = toPosixPath(
    relativeInside(projectRoot, overridesCssPath),
  );
  const agentsRelative = 'AGENTS.md';
  const manifestPath = path.join(projectRoot, manifestRelativePath);
  const previousManifest = (await pathExists(manifestPath))
    ? await readJson(manifestPath)
    : null;
  if (
    previousManifest &&
    !supportedManifestVersions.has(previousManifest.schemaVersion)
  ) {
    throw new DesignomeError('Installed manifest version is unsupported', {
      code: 'UNSUPPORTED_MANIFEST',
    });
  }

  const generatedCss = renderGeneratedCss(dna, scope, styling);
  const dnaText = jsonText(dna);
  const importBlock = renderCssImportBlock(
    path.basename(generatedCssPath),
    path.basename(overridesCssPath),
  );
  const guidanceBlock = renderGuidanceBlock({
    documentationDirectory: documentationRelative,
    integrationPolicy,
    styling,
  });
  const { files: visualFragments, fragmentPaths } =
    await collectVisualFragments(dna, path.dirname(resolvedDnaPath));
  const documentation = renderDocumentation({
    dna,
    fragmentPaths,
    styling,
    integrationPolicy,
    documentationDirectory: documentationRelative,
    matrix: conceptMatrix,
  });
  for (const [filename, bytes] of visualFragments)
    documentation.set(filename, bytes);
  documentation.set(
    'checklist-review.md',
    await checklistGuide(documentationRelative),
  );

  // The catalogue is needed even when both hosts supply standalone skills.
  const shared = new Map();
  // The project-local audit skill shares the audit workflow of the unified
  // designome skill, so both always carry the same instructions.
  const projectAuditSource = path.join(
    pluginRoot,
    'skill-sources',
    'project-audit',
  );
  const auditSkill = new Map([
    [
      'SKILL.md',
      `${await fs.readFile(
        path.join(projectAuditSource, 'frontmatter.md'),
        'utf8',
      )}\n${await fs.readFile(
        path.join(
          pluginRoot,
          'skill-sources',
          'designome',
          'workflows',
          'audit.md',
        ),
        'utf8',
      )}`,
    ],
    [
      'agents/openai.yaml',
      await fs.readFile(
        path.join(projectAuditSource, 'agents', 'openai.yaml'),
        'utf8',
      ),
    ],
    [
      'contract.json',
      await fs.readFile(path.join(projectAuditSource, 'contract.json'), 'utf8'),
    ],
    [
      'references/request-contract.schema.json',
      await fs.readFile(
        path.join(pluginRoot, 'schemas', 'request-contract.schema.json'),
        'utf8',
      ),
    ],
    [
      'references/audit-config.schema.json',
      await fs.readFile(
        path.join(pluginRoot, 'schemas', 'audit-config.schema.json'),
        'utf8',
      ),
    ],
    [
      'references/audit-config.v2.reference.json',
      await fs.readFile(
        path.join(pluginRoot, 'examples', 'audit-config.v2.reference.json'),
        'utf8',
      ),
    ],
    [
      'references/conversational-request-contract.md',
      await fs.readFile(
        path.join(pluginRoot, 'docs', 'conversational-request-contract.md'),
        'utf8',
      ),
    ],
  ]);
  const uiSkill = await readUiSkill();
  const instructionFiles = await discoverInstructionFiles(
    projectRoot,
    resolvedCssEntry,
  );
  // The manifest describes the installed state, including the guidance file
  // created by this transaction, so the next identical install stays unchanged.
  if (!instructionFiles.includes(agentsRelative)) {
    instructionFiles.unshift(agentsRelative);
  }
  // Claude Code reads CLAUDE.md rather than AGENTS.md. Skip a duplicate block
  // when CLAUDE.md already imports AGENTS.md, unless the block is managed.
  const claudeInstructions = await readTextIfExists(
    path.join(projectRoot, claudeInstructionsRelativePath),
  );
  const writeClaudeGuidance =
    Boolean(
      manifestArtifact(
        previousManifest,
        claudeInstructionsRelativePath,
        'block',
      ),
    ) || !agentsImportPattern.test(claudeInstructions ?? '');
  if (
    writeClaudeGuidance &&
    !instructionFiles.includes(claudeInstructionsRelativePath)
  ) {
    instructionFiles.splice(
      instructionFiles.indexOf(agentsRelative) + 1,
      0,
      claudeInstructionsRelativePath,
    );
  }

  const actions = [];
  actions.push(
    await inspectOwnedFile(
      projectRoot,
      installedDnaRelativePath,
      dnaText,
      previousManifest,
    ),
  );
  for (const [filename, content] of documentation) {
    actions.push(
      await inspectOwnedFile(
        projectRoot,
        toPosixPath(path.join(documentationRelative, filename)),
        content,
        previousManifest,
      ),
    );
  }
  // Share immutable procedures across both hosts. Keep host discovery,
  // command paths, and the protection of standalone bundles unchanged.
  for (const [filename, content] of uiSkill) {
    if (filename.startsWith('references/vendor/checklist-design/'))
      shared.set(`${sharedUi}/${filename}`, content);
  }
  for (const [targets, files, base, standalone] of [
    [auditSkillTargets, auditSkill, sharedAudit, hasStandaloneAuditSkill],
    [uiSkillTargets, uiSkill, sharedUi, hasStandaloneUiSkill],
  ]) {
    for (const target of targets) {
      const previouslyExported = manifestArtifact(
        previousManifest,
        `${target.directory}/SKILL.md`,
        'file',
      );
      if (
        !previouslyExported &&
        (await standalone(projectRoot, target.skillsDirectory))
      )
        continue;
      const relativeBase = path.posix.relative(target.directory, base);
      for (const [filename, content] of files) {
        if (target.excludedFiles.has(filename)) continue;
        let installed = content;
        if (filename.startsWith('references/')) {
          shared.set(`${base}/${filename}`, content);
          continue;
        }
        if (filename.startsWith('scripts/')) {
          shared.set(`${base}/${filename}`, content);
          installed = scriptLauncher(
            `${path.posix.relative(target.directory + '/scripts', base)}/${filename}`,
          );
        } else if (filename === 'SKILL.md') {
          installed = content.replaceAll(
            'references/',
            `${relativeBase}/references/`,
          );
        }
        actions.push(
          await inspectOwnedFile(
            projectRoot,
            `${target.directory}/${filename}`,
            installed,
            previousManifest,
          ),
        );
      }
    }
  }
  if (shared.has(`${sharedUi}/scripts/validate-native-review.mjs`))
    await addReviewCodec(shared);
  for (const [filename, content] of shared) {
    actions.push(
      await inspectOwnedFile(projectRoot, filename, content, previousManifest),
    );
  }
  actions.push(
    ...(await inspectObsoleteFiles({
      projectRoot,
      previousManifest,
      documentationRelative,
      desiredPaths: new Set(actions.map(({ path }) => path)),
    })),
  );
  actions.push(
    await inspectOwnedFile(
      projectRoot,
      generatedCssRelative,
      generatedCss,
      previousManifest,
    ),
  );
  actions.push(
    await inspectBlockFile({
      projectRoot,
      relativePath: cssEntryRelative,
      desiredBlock: importBlock,
      startMarker: cssStartMarker,
      endMarker: cssEndMarker,
      placement: 'css-top',
      previousManifest,
    }),
  );
  for (const relativePath of writeClaudeGuidance
    ? [agentsRelative, claudeInstructionsRelativePath]
    : [agentsRelative]) {
    actions.push(
      await inspectBlockFile({
        projectRoot,
        relativePath,
        desiredBlock: guidanceBlock,
        startMarker: guidanceStartMarker,
        endMarker: guidanceEndMarker,
        placement: 'append',
        previousManifest,
      }),
    );
  }

  const overridesCurrent = await readTextIfExists(overridesCssPath);
  actions.push({
    path: overridesCssRelative,
    kind: 'user-owned',
    action: overridesCurrent === null ? 'create' : 'preserve',
    content: overridesCurrent === null ? renderOverridesCss() : null,
    observedChecksum:
      overridesCurrent === null ? null : sha256(overridesCurrent),
  });
  const auditConfigPath = path.join(projectRoot, auditConfigRelativePath);
  const auditConfigCurrent = await readTextIfExists(auditConfigPath);
  actions.push({
    path: auditConfigRelativePath,
    kind: 'user-owned',
    action: auditConfigCurrent === null ? 'create' : 'preserve',
    content: auditConfigCurrent === null ? renderAuditConfig(dna) : null,
    observedChecksum:
      auditConfigCurrent === null ? null : sha256(auditConfigCurrent),
  });

  const conflicts = actions.filter((action) => action.action === 'conflict');
  const packageJson = await readJson(path.join(pluginRoot, 'package.json'));
  const dnaHash = sha256(dnaText);
  const configurationFingerprint = sha256(
    jsonText({
      dnaHash,
      cssEntryRelative,
      generatedCssRelative,
      overridesCssRelative,
      scope,
      documentationRelative,
      documentationLayoutVersion: conceptMatrix.documentationLayoutVersion,
      resourceLayout: 'shared-v1',
      integrationPolicy,
      styling,
    }),
  );
  const installedAt =
    previousManifest?.configurationFingerprint === configurationFingerprint
      ? previousManifest.installedAt
      : new Date().toISOString();

  const managedArtifacts = actions
    .filter((action) => action.kind === 'file' || action.kind === 'block')
    .filter(
      (action) => action.action !== 'conflict' && action.action !== 'delete',
    )
    .map((action) =>
      action.kind === 'file'
        ? { path: action.path, kind: 'file', sha256: action.sha256 }
        : {
            path: action.path,
            kind: 'block',
            sha256: action.blockSha256,
            startMarker: action.startMarker,
            endMarker: action.endMarker,
          },
    );
  const manifest = {
    schemaVersion: '0.3.0',
    pluginVersion: packageJson.version,
    installedAt,
    configurationFingerprint,
    dna: {
      documentId: dna.documentId,
      revision: dna.revision.number,
      sha256: dnaHash,
    },
    adapter: {
      cssEntry: cssEntryRelative,
      generatedCss: generatedCssRelative,
      overridesCss: overridesCssRelative,
      scope,
      documentationDirectory: documentationRelative,
      documentationLayoutVersion: conceptMatrix.documentationLayoutVersion,
      resourceLayout: 'shared-v1',
      styling,
      integrationPolicy,
      instructionFiles,
      instructionsReviewed:
        instructionsReviewed ||
        previousManifest?.adapter?.instructionsReviewed === true,
    },
    managedArtifacts,
    userOwnedArtifacts: [
      { path: overridesCssRelative, kind: 'file', rewritePolicy: 'preserve' },
      {
        path: auditConfigRelativePath,
        kind: 'file',
        rewritePolicy: 'preserve',
      },
    ],
  };
  const manifestText = jsonText(manifest);
  const currentManifestText = await readTextIfExists(manifestPath);
  const manifestAction = {
    path: manifestRelativePath,
    kind: 'manifest',
    action:
      conflicts.length > 0
        ? 'blocked'
        : currentManifestText === null
          ? 'create'
          : currentManifestText === manifestText
            ? 'unchanged'
            : 'update',
    content: manifestText,
    observedChecksum:
      currentManifestText === null ? null : sha256(currentManifestText),
  };
  actions.push(manifestAction);

  return {
    status: conflicts.length > 0 ? 'conflict' : 'ready',
    projectRoot,
    dnaPath: resolvedDnaPath,
    dna,
    manifest,
    actions,
    publicPlan: {
      status: conflicts.length > 0 ? 'conflict' : 'ready',
      dna: manifest.dna,
      adapter: manifest.adapter,
      actions: actions.map(publicAction),
      conflictCount: conflicts.length,
      transaction: {
        schemaVersion: '1.0.0',
        phases: [
          'diagnostic',
          'preflight',
          'plan',
          'prepare',
          'validate-prepared',
          'apply',
          'verify',
          'commit-manifest',
          'cleanup',
        ],
        manifestWrittenLast: true,
        rollbackOnFailure: true,
      },
    },
  };
}

export async function installDesignDna(options) {
  const transactionPath = path.join(
    path.resolve(options.projectPath),
    transactionRelativePath,
  );
  const recovery = options.dryRun
    ? {
        status: (await pathExists(transactionPath))
          ? 'recovery-required'
          : 'not-required',
        recovered: false,
        readOnly: true,
      }
    : await recoverInterruptedInstallation({
        projectPath: options.projectPath,
      });
  const plan = await planInstallation(options);
  if (plan.status === 'conflict' || options.dryRun) {
    return { ...plan.publicPlan, recovery };
  }
  if (!options.instructionsReviewed) {
    throw new DesignomeError(
      'Writing requires --instructions-reviewed after the dry-run and instruction review',
      {
        code: 'INSTRUCTIONS_NOT_REVIEWED',
      },
    );
  }

  const writeActions = plan.actions.filter((action) =>
    ['create', 'update', 'delete'].includes(action.action),
  );
  const transactionId = randomUUID();
  let prepared;
  try {
    if (options.failureInjection === 'prepare') {
      throw new Error('Injected preparation failure');
    }
    prepared = await prepareInstallation(plan, writeActions, transactionId);
  } catch (error) {
    throw new DesignomeError(
      'Installation preparation failed before target writes',
      {
        code: 'INSTALLATION_PREPARATION_FAILED',
        details: {
          cause: error.message,
          projectModified: false,
          transactionId,
        },
      },
    );
  }

  const journal = {
    schemaVersion: '1.0.0',
    transactionId,
    owner: 'designome',
    projectRoot: plan.projectRoot,
    createdAt: new Date().toISOString(),
    status: 'applying',
    currentAction: null,
    backups: [],
  };
  try {
    await writeTransactionJournal(plan.projectRoot, journal);
    const appliedBeforeManifest = [];
    for (const [index, action] of prepared.prepared.entries()) {
      const absolutePath = path.join(plan.projectRoot, action.path);
      if (action.kind === 'manifest') {
        journal.status = 'verifying-before-manifest';
        await writeTransactionJournal(plan.projectRoot, journal);
        await verifyAppliedActions(plan.projectRoot, appliedBeforeManifest);
        journal.status = 'committing-manifest';
        await writeTransactionJournal(plan.projectRoot, journal);
      }
      await assertPlanStillCurrent(plan.projectRoot, action);
      journal.currentAction = action.path;
      const previousBytes = await readBytesIfExists(absolutePath);
      journal.backups.push({
        path: action.path,
        content: previousBytes?.toString('base64') ?? null,
        encoding: 'base64',
      });
      await writeTransactionJournal(plan.projectRoot, journal);
      if (options.failureInjection === 'apply' && index === 1) {
        throw new Error('Injected application failure');
      }
      if (action.action === 'delete') {
        await fs.rm(absolutePath, { force: true });
      } else {
        await atomicWrite(absolutePath, await fs.readFile(action.stagedPath));
      }
      if (action.kind !== 'manifest') appliedBeforeManifest.push(action);
    }
  } catch (error) {
    await rollbackTransaction(plan.projectRoot, journal);
    await fs.rm(path.join(plan.projectRoot, transactionRelativePath), {
      force: true,
    });
    await removeEmptyParents(
      plan.projectRoot,
      path.join(plan.projectRoot, transactionRelativePath),
    );
    throw new DesignomeError(
      'Installation failed and completed writes were rolled back',
      {
        code: 'INSTALLATION_ROLLED_BACK',
        details: {
          cause: error.message,
          transactionId,
          rollback: 'completed',
          projectModified: false,
        },
      },
    );
  } finally {
    await fs.rm(prepared.stagingDirectory, { force: true, recursive: true });
  }

  const verification = await verifyInstallation({
    projectPath: plan.projectRoot,
  });
  if (!verification.valid) {
    await rollbackTransaction(plan.projectRoot, journal);
    await fs.rm(path.join(plan.projectRoot, transactionRelativePath), {
      force: true,
    });
    await removeEmptyParents(
      plan.projectRoot,
      path.join(plan.projectRoot, transactionRelativePath),
    );
    throw new DesignomeError(
      'Post-install verification failed and installation was rolled back',
      {
        code: 'POST_INSTALL_VERIFICATION_FAILED',
        details: {
          verificationErrors: verification.errors,
          transactionId,
          rollback: 'completed',
          projectModified: false,
        },
      },
    );
  }

  await fs.rm(path.join(plan.projectRoot, transactionRelativePath), {
    force: true,
  });

  return {
    ...plan.publicPlan,
    status: 'installed',
    verification: 'passed',
    recovery,
    transaction: {
      ...plan.publicPlan.transaction,
      transactionId,
      status: 'committed',
      preparedArtifactCount: writeActions.length,
      appliedArtifactCount: writeActions.length,
      rollback: 'not-required',
    },
  };
}

export async function verifyInstallation({ projectPath }) {
  const projectRoot = await assertProjectRoot(projectPath);
  await assertManagedDirectorySafe(projectRoot);
  const errors = [];
  const manifestPath = path.join(projectRoot, manifestRelativePath);
  if (!(await pathExists(manifestPath))) {
    return {
      valid: false,
      projectRoot,
      errors: ['.designome/manifest.json is missing'],
    };
  }

  let manifest;
  try {
    manifest = await readJson(manifestPath);
  } catch (error) {
    return {
      valid: false,
      projectRoot,
      errors: [`Cannot parse manifest: ${error.message}`],
    };
  }
  if (!supportedManifestVersions.has(manifest.schemaVersion))
    errors.push('Unsupported manifest schemaVersion');

  for (const artifact of manifest.managedArtifacts ?? []) {
    let absolutePath;
    try {
      absolutePath = resolveProjectPath(
        projectRoot,
        artifact.path,
        'managed artifact path',
      );
    } catch (error) {
      errors.push(`Unsafe managed artifact path: ${String(artifact.path)}`);
      continue;
    }
    const content = await readBytesIfExists(absolutePath);
    if (content === null) {
      errors.push(`Managed artifact is missing: ${artifact.path}`);
      continue;
    }
    if (artifact.kind === 'file') {
      if (sha256(content) !== artifact.sha256)
        errors.push(`Managed file checksum mismatch: ${artifact.path}`);
      continue;
    }
    if (artifact.kind === 'block') {
      const block = inspectManagedBlock(
        content.toString('utf8'),
        artifact.startMarker,
        artifact.endMarker,
      );
      if (
        block.startCount !== 1 ||
        block.endCount !== 1 ||
        block.block === null
      ) {
        errors.push(
          `Managed block markers are missing or duplicated: ${artifact.path}`,
        );
      } else if (sha256(block.block) !== artifact.sha256) {
        errors.push(`Managed block checksum mismatch: ${artifact.path}`);
      }
    }
  }

  for (const artifact of manifest.userOwnedArtifacts ?? []) {
    let absolutePath;
    try {
      absolutePath = resolveProjectPath(
        projectRoot,
        artifact.path,
        'user-owned artifact path',
      );
    } catch (error) {
      errors.push(`Unsafe user-owned artifact path: ${String(artifact.path)}`);
      continue;
    }
    if (!(await pathExists(absolutePath))) {
      errors.push(`User-owned override artifact is missing: ${artifact.path}`);
    }
  }

  const installedDnaPath = path.join(projectRoot, installedDnaRelativePath);
  if (await pathExists(installedDnaPath)) {
    try {
      const dna = await readJson(installedDnaPath);
      errors.push(
        ...(await validateDesignDna(dna, { requireAccepted: true })).map(
          (error) => `Design DNA: ${error}`,
        ),
      );
      if (sha256(jsonText(dna)) !== manifest.dna?.sha256)
        errors.push('Installed Design DNA does not match manifest DNA hash');
    } catch (error) {
      errors.push(`Cannot validate installed Design DNA: ${error.message}`);
    }
  }

  return {
    valid: errors.length === 0,
    projectRoot,
    documentId: manifest.dna?.documentId ?? null,
    revision: manifest.dna?.revision ?? null,
    managedArtifactCount: manifest.managedArtifacts?.length ?? 0,
    errors,
  };
}
