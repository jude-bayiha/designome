import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import png from '#png-codec';

import {
  validateMethodInventory,
  validateUiReview,
} from '../../skill-sources/designome-ui/scripts/validate-ui-review.mjs';

const methodIds = [
  'better-layout',
  'better-typography',
  'better-colors',
  'better-ui',
  'better-writing',
  'better-accessibility',
  'emil-design-eng',
  'better-motion',
  'review-animations',
  'mobile-native',
  'break-ui',
  'frontend-testing-debugging',
  'shadcn',
  'react-best-practices',
  'better-interface',
  'learn-taste',
  'checklist-design',
];

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

const countLines = (text) =>
  text.endsWith('\n') ? text.split('\n').length - 1 : text.split('\n').length;

test('canonical UI method inventory matches every bundled source', async () => {
  const result = await validateMethodInventory();
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.deepEqual([...result.byId.keys()].sort(), [...methodIds].sort());
});

async function fixture(t) {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-ui-evidence-'),
  );
  t.after(() => fs.rm(projectRoot, { force: true, recursive: true }));
  await fs.mkdir(path.join(projectRoot, '.designome'), { recursive: true });
  await fs.mkdir(path.join(projectRoot, 'review'), { recursive: true });
  const procedureRoot = path.join(projectRoot, 'review-skill');
  await fs.mkdir(path.join(procedureRoot, 'references'), { recursive: true });
  await fs.mkdir(path.join(projectRoot, 'src'), { recursive: true });
  const portableFallback = 'references/portable.md';
  await fs.writeFile(
    path.join(procedureRoot, portableFallback),
    '# Portable fallback\n',
  );
  await fs.mkdir(path.join(procedureRoot, 'references/vendor/test'), {
    recursive: true,
  });
  await fs.writeFile(
    path.join(procedureRoot, 'references/vendor/test/LICENSE'),
    'MIT License\n',
  );
  const methodInventory = {
    schemaVersion: '1.0.0',
    policy: {
      default: 'bundled-full',
      fallback:
        'portable-fallback is allowed only when redistribution is not authorized',
    },
    methods: [],
  };
  const sourceRecords = new Map();
  for (const id of methodIds) {
    const directory = `references/vendor/test/${id}`;
    await fs.mkdir(path.join(procedureRoot, directory), { recursive: true });
    const procedure = `# ${id}\n\nInspect the rendered interface completely.\n`;
    const procedurePath = `${directory}/procedure.md`;
    await fs.writeFile(path.join(procedureRoot, procedurePath), procedure);
    const requiredFiles = [
      {
        path: procedurePath,
        sha256: digest(Buffer.from(procedure)),
        lineCount: countLines(procedure),
      },
    ];
    if (id === 'emil-design-eng') {
      const details = '# Interaction details\n\nInspect every state.\n';
      const detailsPath = `${directory}/details.md`;
      await fs.writeFile(path.join(procedureRoot, detailsPath), details);
      requiredFiles.push({
        path: detailsPath,
        sha256: digest(Buffer.from(details)),
        lineCount: countLines(details),
      });
    }
    const routedFiles = [];
    if (id === 'checklist-design') {
      const checklist = '# Data table checklist\n\nInspect comparison.\n';
      const checklistPath = `${directory}/data-table.md`;
      await fs.writeFile(path.join(procedureRoot, checklistPath), checklist);
      routedFiles.push({
        path: checklistPath,
        sha256: digest(Buffer.from(checklist)),
        lineCount: countLines(checklist),
      });
    }
    const source = {
      repository: 'https://example.test/ui-methods',
      commit: 'a'.repeat(40),
      sourceUrl: `https://example.test/ui-methods/tree/${'a'.repeat(40)}/${id}`,
      license: 'MIT',
      licensePath: 'references/vendor/test/LICENSE',
    };
    methodInventory.methods.push({
      id,
      distribution: 'bundled-full',
      entrypoint: procedurePath,
      portableFallback,
      source,
      requiredFiles,
      routedFiles,
    });
    sourceRecords.set(id, {
      kind: 'bundled-full',
      version: source.commit,
      sourceUrl: source.sourceUrl,
      license: source.license,
      files: requiredFiles.map((file) => ({
        ...file,
        path: `review-skill/${file.path}`,
        readLineCount: file.lineCount,
        readStatus: 'complete',
      })),
      selectedFiles: routedFiles.map((file) => ({
        ...file,
        path: `review-skill/${file.path}`,
        readLineCount: file.lineCount,
        readStatus: 'complete',
        reason: 'This checklist matches the rendered register.',
      })),
    });
  }
  await fs.writeFile(
    path.join(procedureRoot, 'references/method-inventory.json'),
    `${JSON.stringify(methodInventory, null, 2)}\n`,
  );
  const before = png.write({
    width: 2,
    height: 1,
    data: Buffer.from([12, 24, 36, 255, 48, 60, 72, 255]),
  });
  const after = png.write({
    width: 2,
    height: 1,
    data: Buffer.from([13, 25, 37, 255, 49, 61, 73, 255]),
  });
  await fs.writeFile(path.join(projectRoot, 'review/before.png'), before);
  await fs.writeFile(path.join(projectRoot, 'review/after.png'), after);
  const regressionLog = Buffer.from('3 browser checks passed\n');
  await fs.writeFile(
    path.join(projectRoot, 'review/playwright.log'),
    regressionLog,
  );
  await fs.writeFile(
    path.join(projectRoot, 'src/Button.tsx'),
    'export const Button = () => null;\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'DESIGN.md'),
    '# Project taste\n\n- Restore focus after contextual actions close.\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'benchmark-brief.md'),
    '# Benchmark brief\n\nOperators compare records and return to the same row.\n',
  );
  await fs.writeFile(path.join(projectRoot, 'components.json'), '{}\n');
  const cardinalityCases = [
    ['empty', 0],
    ['single', 1],
    ['few', 3],
    ['typical', 20],
    ['many', 500],
    ['extreme', 5000],
  ].map(([regime, count]) => ({
    regime,
    count,
    evidenceRef: `evidence.register.${regime}`,
  }));
  const cardinalityEvidence = cardinalityCases.map(
    ({ regime, count, evidenceRef }) => ({
      id: evidenceRef,
      screen: 'register',
      flowRefs: ['open a row'],
      route: '/register',
      state: `cardinality-${regime}`,
      collectionRef: 'records',
      cardinality: { regime, count },
      viewport: { width: 1440, height: 900 },
      inspection: {
        facility: 'playwright',
        observation: `The register remains usable with ${count} records.`,
        domChecks: ['collection count and structure match the fixture'],
        interactionChecks: ['exercise available collection controls'],
      },
      before: {
        path: 'review/before.png',
        sha256: digest(before),
      },
      correction: {
        status: 'no-change',
        summary: 'The scalable register requires no correction for this case.',
        files: [],
      },
      after: { path: 'review/before.png', sha256: digest(before) },
      regression: {
        command: 'pnpm test:browser',
        result: 'passed',
        artifact: {
          path: 'review/playwright.log',
          sha256: digest(regressionLog),
        },
      },
      limitations: [],
    }),
  );
  const ledger = {
    schemaVersion: '1.4.0',
    browser: {
      facility: 'playwright',
      reason: 'The project supplies repeatable browser automation.',
    },
    scope: {
      framework: 'react',
      componentSystem: 'shadcn',
      interactive: true,
      motionPresent: true,
      mobileFacing: true,
      userCorrectionsPresent: true,
      screens: ['register'],
      flows: ['open a row'],
      states: ['ready'],
      viewports: [{ width: 1440, height: 900 }],
      brandLockup: {
        status: 'single-line',
        reason: 'The shell needs only its product mark and name.',
        evidenceRef: 'evidence.register.ready',
      },
      collectionReview: {
        applicability: 'applicable',
        reason: 'The register compares records across stable attributes.',
        collections: [
          {
            id: 'records',
            screen: 'register',
            task: 'Compare and open records.',
            presentation: 'table',
            growthStrategy: 'Paginate after the ordinary page size.',
            cases: cardinalityCases,
          },
        ],
      },
    },
    methods: methodIds.map((id) => {
      const source = structuredClone(sourceRecords.get(id));
      return {
        id,
        applicability: 'applicable',
        reason: `${id} applies to the rendered register.`,
        source,
        evidenceRefs: ['evidence.register.ready'],
        applications: [...source.files, ...source.selectedFiles].map(
          (file) => ({
            screen: 'register',
            sourceRef: {
              path: file.path,
              lineStart: 3,
              lineEnd: 3,
              quote: file.path.endsWith('/details.md')
                ? 'Inspect every state.'
                : file.path.endsWith('/data-table.md')
                  ? 'Inspect comparison.'
                  : 'Inspect the rendered interface completely.',
            },
            disposition: 'verified-no-change',
            decision: `Applied the cited ${id} requirement to the register.`,
            renderedFinding: `The rendered register applies the cited ${id} requirement without clipping the primary row action or weakening its reading order.`,
            requirementEffect: `The cited ${id} requirement validates the register hierarchy and interaction behavior in this rendered state.`,
            noChangeReason: `The rendered evidence already satisfies the cited ${id} requirement, so changing the implementation would add no user benefit.`,
            evidenceRefs: ['evidence.register.ready'],
            implementationRefs: [],
          }),
        ),
      };
    }),
    evidence: [
      {
        id: 'evidence.register.ready',
        screen: 'register',
        flowRefs: ['open a row'],
        route: '/register',
        state: 'ready',
        viewport: { width: 1440, height: 900 },
        inspection: {
          facility: 'playwright',
          observation:
            'The row action restores focus after the overlay closes.',
          domChecks: ['button has an accessible name'],
          interactionChecks: ['open, escape, and verify focus restoration'],
        },
        before: {
          path: 'review/before.png',
          sha256: digest(before),
        },
        correction: {
          status: 'changed',
          summary: 'Restored focus to the row action.',
          files: ['src/Button.tsx'],
        },
        after: { path: 'review/after.png', sha256: digest(after) },
        regression: {
          command: 'pnpm test:browser',
          result: 'passed',
          artifact: {
            path: 'review/playwright.log',
            sha256: digest(regressionLog),
          },
        },
        limitations: [],
      },
      ...cardinalityEvidence,
    ],
    qualityComparison: {
      mode: 'standalone',
      reason: 'No accepted earlier interface exists for this fixture.',
      reviewer: {
        independent: true,
        name: 'independent absolute review',
      },
      standard: 'absolute-excellence',
      referenceContext: {
        admittedViewCount: 1,
        confidence: 'constrained',
        statement:
          'One admitted view defines the visible grammar while leaving broader variants uncertain.',
        limitations: [
          'A single admitted view does not establish every responsive or alternate-state design decision.',
        ],
      },
      dimensions: [
        'composition',
        'product-intelligence',
        'visual-finish',
        'usability',
        'robustness',
      ].map((id) => ({
        id,
        verdict: 'excellent',
        finding: `The independently reviewed register reaches the absolute excellence bar for ${id} in the scoped task and rendered state.`,
        basis:
          id === 'product-intelligence'
            ? {
                kind: 'target-requirement',
                statement:
                  'Operators must compare records and return to the same row.',
                sourceRef: {
                  path: 'benchmark-brief.md',
                  lineStart: 3,
                  lineEnd: 3,
                  quote:
                    'Operators compare records and return to the same row.',
                },
              }
            : {
                kind: 'rendered-quality',
                statement: `The rendered register was inspected independently for ${id}.`,
              },
        evidenceRefs: ['evidence.register.ready'],
      })),
      verdict: 'passes',
    },
  };
  const components = {
    schemaVersion: '1.0.0',
    framework: 'react',
    library: {
      name: 'shadcn',
      configurationSource: 'components.json',
      registry: 'official',
    },
    decisions: [
      {
        id: 'component.row-action',
        need: 'Open contextual row actions.',
        resolution: 'existing',
        search: { status: 'not-needed' },
        implementation: {
          path: 'src/Button.tsx',
          import: '@/components/ui/button',
          primitives: ['Button'],
        },
        evidenceRefs: ['evidence.register.ready'],
      },
    ],
  };
  const taste = {
    schemaVersion: '1.0.0',
    conversationReview: {
      status: 'complete',
      confirmedCorrectionsPresent: true,
      summary: 'One confirmed focus-restoration correction applies.',
    },
    corrections: [
      {
        id: 'taste.focus-restoration',
        source: {
          kind: 'user-confirmation',
          text: 'Restore focus after contextual actions close.',
          reference: 'fixture:user-confirmation:1',
        },
        rejected: 'Closing the contextual action loses keyboard position.',
        accepted: 'Focus returns to the invoking row action.',
        reason: 'The operator must continue from the same row.',
        reasonStatus: 'user-provided',
        scope: 'component-class',
        disposition: 'persisted',
        rule: 'Contextual actions restore focus to their trigger on close.',
        destination: 'DESIGN.md#project-taste',
        evidenceRefs: ['evidence.register.ready'],
      },
    ],
    agentSuggestions: [],
  };
  const write = async () => {
    await fs.writeFile(
      path.join(projectRoot, '.designome/ui-review-ledger.json'),
      `${JSON.stringify(ledger, null, 2)}\n`,
    );
    await fs.writeFile(
      path.join(projectRoot, '.designome/component-provenance.json'),
      `${JSON.stringify(components, null, 2)}\n`,
    );
    await fs.writeFile(
      path.join(projectRoot, '.designome/taste-ledger.json'),
      `${JSON.stringify(taste, null, 2)}\n`,
    );
  };
  await write();
  return {
    projectRoot,
    procedureRoot,
    ledger,
    components,
    taste,
    methodInventory,
    write,
  };
}

test('UI review evidence contract accepts complete rendered proof', async (t) => {
  const { projectRoot, procedureRoot } = await fixture(t);
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('legacy read records survive a resource move only with the original hashes and quotes', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const shared = path.join(projectRoot, '.designome/ui');
  await fs.rename(procedureRoot, shared);
  for (const method of ledger.methods) {
    for (const ref of [
      ...method.source.files,
      ...method.source.selectedFiles,
      ...method.applications.map((a) => a.sourceRef),
    ]) {
      ref.path = ref.path.replace(
        'review-skill/',
        '.agents/skills/designome-ui/',
      );
    }
  }
  await write();
  const options = { projectRoot, procedureRoot: shared };
  const result = await validateUiReview(options);
  assert.equal(result.valid, true, result.errors.join('\n'));
  ledger.methods[0].source.files[0].sha256 = '1'.repeat(64);
  await write();
  assert.equal((await validateUiReview(options)).valid, false);
});

test('UI review evidence contract requires native target proof for React Native', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.scope.framework = 'React Native + Expo';
  ledger.scope.componentSystem = 'React Native';
  ledger.scope.nativePlatforms = ['android'];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('native-validation could not be read'),
    ),
  );
});

test('standalone quality review requires an independent absolute reviewer', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.qualityComparison.reviewer.independent = false;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('must name an independent standalone perceptual review'),
    ),
  );
});

test('standalone quality review declares the uncertainty of one admitted view', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.qualityComparison.referenceContext.limitations = [];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('must explain the uncertainty of a single admitted view'),
    ),
  );
});

test('standalone quality review cannot pass with a perceptual regression', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.qualityComparison.dimensions[0] = {
    ...ledger.qualityComparison.dimensions[0],
    verdict: 'repair-required',
    remediation: {
      kind: 'local-repair',
      action: 'Recompose the register header and replay the rendered review.',
      status: 'pending',
      attempts: 0,
    },
  };
  await write();
  let result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('cannot pass standalone absolute excellence'),
    ),
  );

  ledger.qualityComparison.verdict = 'repair-required';
  await write();
  result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, false);
  assert.equal(result.workflowStatus, 'repair-required');
});

test('verified no-change applications require concrete rendered justification', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  delete ledger.methods[0].applications[0].noChangeReason;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'noChangeReason must justify with concrete rendered evidence',
      ),
    ),
  );
});

test('method applications reject repeated screen-agnostic proof', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.scope.screens.push('detail');
  ledger.evidence.push({
    ...structuredClone(ledger.evidence[0]),
    id: 'evidence.detail.ready',
    screen: 'detail',
    route: '/register/run-1',
  });
  for (const method of ledger.methods) {
    method.evidenceRefs.push('evidence.detail.ready');
    method.applications.push(
      ...method.applications.map((application) => ({
        ...structuredClone(application),
        screen: 'detail',
        evidenceRefs: ['evidence.detail.ready'],
      })),
    );
  }
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('substantially reuses proof from register'),
    ),
  );
});

test('UI review evidence contract requires an explicit brand lockup decision', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  delete ledger.scope.brandLockup;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('brandLockup must be an object'),
    ),
  );
});

test('UI review evidence contract rejects decorative secondary brand text', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.scope.brandLockup = {
    status: 'functional-secondary-line',
    functionalRole: 'tagline',
    reason: 'Fill the space under the product name.',
    evidenceRef: 'evidence.register.ready',
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'functionalRole must be workspace, organization, environment, or account',
      ),
    ),
  );
});

test('UI review evidence contract requires every collection cardinality', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.scope.collectionReview.collections[0].cases.pop();
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('cases is missing extreme')),
  );
});

test('UI review evidence contract binds cardinality declarations to rendered evidence', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const row = ledger.evidence.find(
    (candidate) => candidate.id === 'evidence.register.many',
  );
  row.cardinality.count = 20;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('must bind cardinality many at count 500'),
    ),
  );
});

test('UI review evidence contract requires every method on every scoped screen', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.scope.screens.push('detail');
  ledger.evidence.push({
    ...structuredClone(ledger.evidence[0]),
    id: 'evidence.detail.ready',
    screen: 'detail',
    route: '/register/run-1',
  });
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('methods[0].evidenceRefs does not cover screen detail'),
    ),
  );
});

test('UI review evidence contract rejects a partially read selected method', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.methods.find(
    (method) => method.id === 'emil-design-eng',
  ).source.files[1].readLineCount = 1;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('readLineCount must equal 3')),
  );
});

test('UI review evidence contract rejects a method with no requirement applications', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  delete ledger.methods[0].applications;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('applications must be a non-empty array'),
    ),
  );
});

test('UI review evidence contract rejects a source file skipped after reading', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const emil = ledger.methods.find((method) => method.id === 'emil-design-eng');
  emil.applications = emil.applications.filter(
    (application) => !application.sourceRef.path.endsWith('/details.md'),
  );
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some(
      (error) =>
        error.includes('does not apply source') && error.includes('details.md'),
    ),
  );
});

test('UI review evidence contract verifies the exact cited requirement', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.methods[0].applications[0].sourceRef.quote =
    'A requirement that does not occur in the source.';
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('quote is not present in the cited line range'),
    ),
  );
});

test('UI review evidence contract binds application proof to the reviewed screen', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.evidence.push({
    ...structuredClone(ledger.evidence[0]),
    id: 'evidence.detail.ready',
    screen: 'detail',
    route: '/register/run-1',
  });
  ledger.methods[0].applications[0].evidenceRefs = ['evidence.detail.ready'];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('evidenceRefs must cover register'),
    ),
  );
});

test('UI review evidence contract requires code provenance for a changed application', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.methods[0].applications[0].disposition = 'changed';
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('implementationRefs must be a non-empty array'),
    ),
  );
});

test('learn-taste remains mandatory when the conversation contains no correction', async (t) => {
  const { projectRoot, procedureRoot, ledger, taste, write } = await fixture(t);
  ledger.scope.userCorrectionsPresent = false;
  taste.conversationReview.confirmedCorrectionsPresent = false;
  taste.conversationReview.summary =
    'The conversation was reviewed and contains no confirmed correction.';
  taste.corrections = [];
  await write();
  let result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));

  ledger.methods.find((method) => method.id === 'learn-taste').applicability =
    'not-applicable';
  await write();
  result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('must be applicable for the declared scope'),
    ),
  );
});

test('taste ledger rejects a claimed correction with no durable record', async (t) => {
  const { projectRoot, procedureRoot, taste, write } = await fixture(t);
  taste.corrections = [];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('must record every confirmed correction'),
    ),
  );
});

test('champion comparison requires an independent evidenced improvement without regression', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const baseline = await fs.readFile(
    path.join(projectRoot, 'review/before.png'),
  );
  ledger.qualityComparison = {
    mode: 'champion-challenger',
    reviewer: { independent: true, name: 'independent review pass' },
    baseline: {
      name: 'accepted champion',
      artifacts: [{ path: 'review/before.png', sha256: digest(baseline) }],
    },
    dimensions: [
      'composition',
      'product-intelligence',
      'visual-finish',
      'usability',
      'robustness',
    ].map((id) => ({
      id,
      verdict: 'equal',
      finding: `The challenger matches the champion on ${id}.`,
      basis:
        id === 'product-intelligence'
          ? {
              kind: 'target-requirement',
              statement: 'Operators must compare records and resume in place.',
              sourceRef: {
                path: 'benchmark-brief.md',
                lineStart: 3,
                lineEnd: 3,
                quote: 'Operators compare records and return to the same row.',
              },
            }
          : {
              kind: 'rendered-quality',
              statement: `Rendered comparison for ${id}.`,
            },
      evidenceRefs: ['evidence.register.ready'],
    })),
    verdict: 'surpasses',
  };
  await write();
  let result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('without an evidenced improvement and no regression'),
    ),
  );

  ledger.qualityComparison.dimensions[0].verdict = 'better';
  await write();
  result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, true);
  assert.equal(result.workflowStatus, 'complete');
});

test('champion comparison rejects product intelligence based on feature parity', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const baseline = await fs.readFile(
    path.join(projectRoot, 'review/before.png'),
  );
  ledger.qualityComparison = {
    mode: 'champion-challenger',
    reviewer: { independent: true, name: 'independent review pass' },
    baseline: {
      name: 'accepted champion',
      artifacts: [{ path: 'review/before.png', sha256: digest(baseline) }],
    },
    dimensions: [
      'composition',
      'product-intelligence',
      'visual-finish',
      'usability',
      'robustness',
    ].map((id) => ({
      id,
      verdict: id === 'composition' ? 'better' : 'equal',
      finding: `Comparison finding for ${id}.`,
      basis: {
        kind: 'rendered-quality',
        statement: `Rendered comparison for ${id}.`,
      },
      evidenceRefs: ['evidence.register.ready'],
    })),
    verdict: 'surpasses',
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('bind product-intelligence to the target task'),
    ),
  );
});

test('repairable comparison findings continue the same workflow', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const baseline = await fs.readFile(
    path.join(projectRoot, 'review/before.png'),
  );
  ledger.qualityComparison = {
    mode: 'champion-challenger',
    reviewer: { independent: true, name: 'independent review pass' },
    baseline: {
      name: 'accepted champion',
      artifacts: [{ path: 'review/before.png', sha256: digest(baseline) }],
    },
    dimensions: [
      'composition',
      'product-intelligence',
      'visual-finish',
      'usability',
      'robustness',
    ].map((id) => ({
      id,
      verdict: id === 'usability' ? 'worse' : 'equal',
      finding:
        id === 'usability'
          ? 'The amount column lacks sorting.'
          : `The challenger matches the champion on ${id}.`,
      basis:
        id === 'product-intelligence'
          ? {
              kind: 'shared-task',
              statement: 'Operators compare the same records.',
              sourceRef: {
                path: 'benchmark-brief.md',
                lineStart: 3,
                lineEnd: 3,
                quote: 'Operators compare records',
              },
            }
          : {
              kind: 'rendered-quality',
              statement: `Rendered comparison for ${id}.`,
            },
      ...(id === 'usability'
        ? {
            remediation: {
              kind: 'local-repair',
              action: 'Add amount sorting and replay the register checks.',
              status: 'pending',
              attempts: 0,
            },
          }
        : {}),
      evidenceRefs: ['evidence.register.ready'],
    })),
    verdict: 'repair-required',
  };
  await write();
  let result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, false);
  assert.equal(result.workflowStatus, 'repair-required');

  ledger.qualityComparison.verdict = 'does-not-surpass';
  await write();
  result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'cannot terminate while a corrective repair remains pending',
      ),
    ),
  );
});

test('UI review evidence contract rejects undocumented custom components', async (t) => {
  const { projectRoot, procedureRoot, components, write } = await fixture(t);
  const decision = components.decisions[0];
  decision.resolution = 'custom-exception';
  decision.search = { status: 'not-needed' };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('configured-library search')),
  );
  assert.ok(result.errors.some((error) => error.includes('justify custom UI')));
});

test('UI review evidence contract binds a bundled method to its procedure', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const method = ledger.methods.find(
    (candidate) => candidate.id === 'better-layout',
  );
  const wrongMethod = ledger.methods.find(
    (candidate) => candidate.id === 'better-motion',
  );
  method.source.files[0] = structuredClone(wrongMethod.source.files[0]);
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'must reference the bundled references/vendor/test/better-layout/procedure.md source for better-layout',
      ),
    ),
  );
});

test('UI review evidence contract accepts an inventoried external method', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const externalSource = Buffer.from(
    '---\nname: emil-design-eng\n---\n\n# External method\n\nInspect interactions.\n',
  );
  await fs.mkdir(path.join(projectRoot, 'external/emil-design-eng'), {
    recursive: true,
  });
  await fs.writeFile(
    path.join(projectRoot, 'external/emil-design-eng/SKILL.md'),
    externalSource,
  );
  const source = {
    kind: 'external',
    path: 'external/emil-design-eng/SKILL.md',
    sha256: digest(externalSource),
    lineCount: 7,
    readLineCount: 7,
    readStatus: 'complete',
  };
  const emil = ledger.methods.find((method) => method.id === 'emil-design-eng');
  emil.source = source;
  emil.applications = [
    {
      screen: 'register',
      sourceRef: {
        path: source.path,
        lineStart: 7,
        lineEnd: 7,
        quote: 'Inspect interactions.',
      },
      disposition: 'verified-no-change',
      decision: 'Applied the external interaction requirement to the register.',
      renderedFinding:
        'The rendered register keeps the contextual action anchored to its row and restores focus after dismissal.',
      requirementEffect:
        'The external interaction requirement validates the row action behavior in the rendered register.',
      noChangeReason:
        'The rendered interaction already satisfies the cited external requirement without requiring another correction.',
      evidenceRefs: ['evidence.register.ready'],
      implementationRefs: [],
    },
  ];
  ledger.externalProcedures = [
    {
      methodId: 'emil-design-eng',
      path: source.path,
      sha256: source.sha256,
      lineCount: source.lineCount,
      version: '1.0.0',
      sourceUrl: 'https://example.test/emil-design-eng',
      license: 'MIT',
      authorization: 'project-configured',
    },
  ];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('UI review evidence contract rejects a portable summary when a full source is bundled', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const portable = Buffer.from('# Portable fallback\n');
  ledger.methods.find((method) => method.id === 'better-layout').source = {
    kind: 'portable-fallback',
    path: 'review-skill/references/portable.md',
    sha256: digest(portable),
    lineCount: 1,
    readLineCount: 1,
    readStatus: 'complete',
    fallbackReason: 'Shorter reading.',
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'forbidden while a redistributable full source is bundled',
      ),
    ),
  );
});

test('UI review evidence contract requires a routed Checklist Design selection', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.methods.find(
    (method) => method.id === 'checklist-design',
  ).source.selectedFiles = [];
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('selectedFiles must include every Checklist Design'),
    ),
  );
});

test('method inventory rejects a modified bundled source', async (t) => {
  const { procedureRoot, methodInventory } = await fixture(t);
  const sourcePath = methodInventory.methods[0].requiredFiles[0].path;
  await fs.appendFile(path.join(procedureRoot, sourcePath), 'Changed.\n');
  const result = await validateMethodInventory({ procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('sha256 does not match')),
  );
});

test('UI review evidence contract decodes screenshots instead of trusting signatures', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const fakeImage = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    Buffer.from('not-a-rendered-image'),
  ]);
  await fs.writeFile(path.join(projectRoot, 'review/before.png'), fakeImage);
  ledger.evidence[0].before.sha256 = digest(fakeImage);
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('is not a decodable PNG')),
  );
});

test('UI review evidence contract allows visually identical rerenders', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const before = await fs.readFile(path.join(projectRoot, 'review/before.png'));
  await fs.writeFile(path.join(projectRoot, 'review/after.png'), before);
  ledger.evidence[0].after.sha256 = digest(before);
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('UI review evidence contract rejects lexical aliases of one changed artifact', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const before = await fs.readFile(path.join(projectRoot, 'review/before.png'));
  ledger.evidence[0].after = {
    path: './review/before.png',
    sha256: digest(before),
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('distinct before and after artifact paths'),
    ),
  );
});

test('UI review evidence contract rejects symlink aliases of one changed artifact', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const before = await fs.readFile(path.join(projectRoot, 'review/before.png'));
  await fs.symlink(
    'before.png',
    path.join(projectRoot, 'review/after-alias.png'),
  );
  ledger.evidence[0].after = {
    path: 'review/after-alias.png',
    sha256: digest(before),
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('distinct before and after artifact paths'),
    ),
  );
});

test('UI review evidence contract reports malformed collections without throwing', async (t) => {
  const { projectRoot, procedureRoot, ledger, components, write } =
    await fixture(t);
  ledger.scope.viewports = [null];
  ledger.evidence[0].flowRefs = {};
  ledger.methods[0].evidenceRefs = {};
  components.decisions[0].evidenceRefs = {};
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('scope.viewports[0] must have positive integer'),
    ),
  );
  assert.ok(
    result.errors.some((error) => error.includes('flowRefs must be an array')),
  );
  assert.ok(
    result.errors.some((error) =>
      error.includes('methods[0].evidenceRefs must be an array'),
    ),
  );
});

test('UI review evidence contract accepts names beginning with two dots inside the project', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  await fs.mkdir(path.join(projectRoot, '..captures'));
  const image = await fs.readFile(path.join(projectRoot, 'review/before.png'));
  await fs.writeFile(path.join(projectRoot, '..captures/before.png'), image);
  ledger.evidence[0].before = {
    path: '..captures/before.png',
    sha256: digest(image),
  };
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('UI review evidence contract fails closed when ledgers are absent', async (t) => {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-ui-evidence-missing-'),
  );
  t.after(() => fs.rm(projectRoot, { force: true, recursive: true }));
  const result = await validateUiReview({ projectRoot });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('could not be read')));
});

test('a scoped patch still requires all rendered checks, with no undeclared repairs', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const run = async () => {
    await write();
    return validateUiReview({ projectRoot, procedureRoot });
  };
  ledger.schemaVersion = '1.5.0';
  ledger.mode = 'patch';
  ledger.impact = {
    complete: true,
    kind: 'local',
    basis: 'The control has one local consumer.',
    changes: [{ file: 'src/Button.tsx', reach: 'local' }],
    screens: [
      {
        name: 'register',
        files: ['src/Button.tsx'],
        flows: ['open a row'],
        composition: 'preserve',
      },
    ],
  };
  const ok = await run();
  assert.equal(ok.qualityGatePassed, true, ok.errors.join('\n'));
  assert.equal(ok.reviewPlan.mode, 'patch');
  ledger.impact.changes.push({ file: 'src/tokens.css', reach: 'local' });
  assert.ok(
    (await run()).errors.some((message) => message.includes('full mode')),
  );
  ledger.mode = 'full';
  ledger.impact.changes.shift();
  assert.ok(
    (await run()).errors.some((message) =>
      message.includes('additional change'),
    ),
  );
  ledger.impact.changes.push({ file: 'src/Button.tsx', reach: 'local' });
  ledger.scope.collectionReview.collections[0].cases.pop();
  assert.ok(
    (await run()).errors.some((message) =>
      message.includes('cases is missing extreme'),
    ),
  );
});

test('strategic work requires distinct options, an actual selection and same-screen rendered proof', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  const run = async () => {
    await write();
    return validateUiReview({ projectRoot, procedureRoot });
  };
  Object.assign(ledger, {
    schemaVersion: '1.5.0',
    mode: 'feature',
    impact: {
      complete: true,
      kind: 'feature',
      basis: 'Register review at the changed control.',
      changes: [{ file: 'src/Button.tsx', reach: 'shared' }],
      screens: [
        {
          name: 'register',
          files: ['src/Button.tsx'],
          flows: ['open a row'],
          composition: 'strategic',
        },
      ],
    },
  });
  assert.ok(
    (await run()).errors.some((message) =>
      message.includes('Missing composition'),
    ),
  );
  const choice = {
    screen: 'register',
    question: 'What must be resolved first?',
    answer: 'Deadline order and amount.',
    signature: 'The date tile anchors each row.',
    reason: 'A queue keeps all deadlines visible.',
    options: [
      { id: 'queue', layout: 'One ordered queue', tradeoff: 'Fewer details.' },
      {
        id: 'split',
        layout: 'Split with details',
        tradeoff: 'Less room for dates.',
      },
    ],
    selected: 'queue',
    evidenceRef: 'evidence.register.ready',
    renderedFinding: 'Dates align on the left across all rows.',
  };
  ledger.compositions = [choice];
  const result = await run();
  assert.equal(result.qualityGatePassed, true, result.errors.join('\n'));
  choice.selected = 'missing';
  assert.equal((await run()).qualityGatePassed, false);
  choice.selected = 'queue';
  choice.evidenceRef = 'missing';
  assert.equal((await run()).qualityGatePassed, false);
  choice.evidenceRef = 'evidence.register.ready';
  choice.options[1].layout = 'ONE  ORDERED QUEUE';
  assert.equal((await run()).qualityGatePassed, false);
  ledger.impact.screens.push({
    name: 'detail',
    files: ['src/Detail.tsx'],
    flows: ['open a row'],
    composition: 'preserve',
  });
  assert.ok(
    (await run()).errors.some((message) =>
      message.includes('Missing affected screen: detail'),
    ),
  );
});
