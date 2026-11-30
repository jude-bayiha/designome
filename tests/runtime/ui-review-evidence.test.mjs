import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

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

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function fixture(t) {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-ui-evidence-'),
  );
  t.after(() => fs.rm(projectRoot, { force: true, recursive: true }));
  await fs.mkdir(path.join(projectRoot, '.designome'), { recursive: true });
  await fs.mkdir(path.join(projectRoot, 'review'), { recursive: true });
  await fs.mkdir(path.join(projectRoot, 'src'), { recursive: true });
  const source = '# Review method\n\nInspect rendered UI.\n';
  const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const before = Buffer.concat([pngSignature, Buffer.from('before-render')]);
  const after = Buffer.concat([pngSignature, Buffer.from('after-render')]);
  await fs.writeFile(path.join(projectRoot, 'review/method.md'), source);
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
    methods: methodIds.map((id) => ({
      id,
      applicability: 'applicable',
      reason: `${id} applies to the rendered register.`,
      source: {
        path: 'review/method.md',
        sha256: digest(Buffer.from(source)),
        lineCount: 3,
        readLineCount: 3,
        readStatus: 'complete',
      },
      evidenceRefs: ['evidence.register.ready'],
    })),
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
  return { projectRoot, ledger, components, write };
}

test('UI review evidence contract accepts complete rendered proof', async (t) => {
  const { projectRoot } = await fixture(t);
  const result = await validateUiReview({ projectRoot });
  assert.equal(result.valid, true, result.errors.join('\n'));
});

test('UI review evidence contract rejects a partially read selected method', async (t) => {
  const { projectRoot, ledger, write } = await fixture(t);
  ledger.methods.find(
    (method) => method.id === 'emil-design-eng',
  ).source.readLineCount = 1;
  await write();
  const result = await validateUiReview({ projectRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('readLineCount must equal 3')),
  );
});

test('UI review evidence contract rejects undocumented custom components', async (t) => {
  const { projectRoot, components, write } = await fixture(t);
  const decision = components.decisions[0];
  decision.resolution = 'custom-exception';
  decision.search = { status: 'not-needed' };
  await write();
  const result = await validateUiReview({ projectRoot });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) => error.includes('configured-library search')),
  );
  assert.ok(result.errors.some((error) => error.includes('justify custom UI')));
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
