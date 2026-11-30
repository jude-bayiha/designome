import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import png from '#png-codec';

import { validateUiReview } from '../../skill-sources/designome-ui/scripts/validate-ui-review.mjs';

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

const bundledReferenceByMethod = new Map([
  ['better-layout', 'visual-quality.md'],
  ['better-typography', 'visual-quality.md'],
  ['better-colors', 'visual-quality.md'],
  ['better-ui', 'visual-quality.md'],
  ['better-writing', 'visual-quality.md'],
  ['better-accessibility', 'visual-quality.md'],
  ['emil-design-eng', 'interaction-motion.md'],
  ['better-motion', 'interaction-motion.md'],
  ['review-animations', 'interaction-motion.md'],
  ['mobile-native', 'responsive-stress.md'],
  ['break-ui', 'responsive-stress.md'],
  ['frontend-testing-debugging', 'rendered-evidence.md'],
  ['shadcn', 'implementation-quality.md'],
  ['react-best-practices', 'implementation-quality.md'],
  ['better-interface', 'holistic-review.md'],
  ['learn-taste', 'taste-learning.md'],
  ['checklist-design', 'holistic-review.md'],
]);

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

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
  const sources = new Map();
  for (const reference of new Set(bundledReferenceByMethod.values())) {
    const source = `# ${reference}\n\nInspect the rendered interface completely.\n`;
    sources.set(reference, source);
    await fs.writeFile(
      path.join(procedureRoot, 'references', reference),
      source,
    );
  }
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
  await fs.writeFile(path.join(projectRoot, 'components.json'), '{}\n');
  const ledger = {
    schemaVersion: '1.0.0',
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
    },
    methods: methodIds.map((id) => {
      const reference = bundledReferenceByMethod.get(id);
      const source = sources.get(reference);
      return {
        id,
        applicability: 'applicable',
        reason: `${id} applies to the rendered register.`,
        source: {
          kind: 'bundled',
          path: `review-skill/references/${reference}`,
          sha256: digest(Buffer.from(source)),
          lineCount: 3,
          readLineCount: 3,
          readStatus: 'complete',
        },
        evidenceRefs: ['evidence.register.ready'],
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
    ],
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
  const write = async () => {
    await fs.writeFile(
      path.join(projectRoot, '.designome/ui-review-ledger.json'),
      `${JSON.stringify(ledger, null, 2)}\n`,
    );
    await fs.writeFile(
      path.join(projectRoot, '.designome/component-provenance.json'),
      `${JSON.stringify(components, null, 2)}\n`,
    );
  };
  await write();
  return { projectRoot, procedureRoot, ledger, components, write };
}

test('UI review evidence contract accepts complete rendered proof', async (t) => {
  const { projectRoot, procedureRoot } = await fixture(t);
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('UI review evidence contract rejects a partially read selected method', async (t) => {
  const { projectRoot, procedureRoot, ledger, write } = await fixture(t);
  ledger.methods.find(
    (method) => method.id === 'emil-design-eng',
  ).source.readLineCount = 1;
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('readLineCount must equal 3')),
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
  const wrongSource = await fs.readFile(
    path.join(procedureRoot, 'references/interaction-motion.md'),
  );
  method.source.path = 'review-skill/references/interaction-motion.md';
  method.source.sha256 = digest(wrongSource);
  await write();
  const result = await validateUiReview({ projectRoot, procedureRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes(
        'must reference the bundled visual-quality.md procedure for better-layout',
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
  ledger.methods.find((method) => method.id === 'emil-design-eng').source =
    source;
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
