import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  planUiReview,
  scaffoldUiReview,
  validateUiPlan,
} from '../../skill-sources/designome-ui/scripts/plan-ui.mjs';

function impact() {
  return {
    kind: 'local',
    complete: true,
    basis: 'Verified consumers and the return journey.',
    changes: [{ file: 'ui/Amount.tsx', reach: 'local' }],
    dependencies: {
      'ui/Row.tsx': ['ui/Amount.tsx'],
      'ui/Amount.tsx': ['ui/Row.tsx'],
    },
    screens: [
      {
        name: 'register',
        files: ['ui/Row.tsx'],
        flows: ['open case'],
        composition: 'preserve',
      },
      {
        name: 'case',
        files: ['ui/Case.tsx'],
        flows: ['open case', 'open payment'],
        composition: 'preserve',
      },
      {
        name: 'payment',
        files: ['ui/Payment.tsx'],
        flows: ['open payment'],
        composition: 'preserve',
      },
      {
        name: 'other',
        files: ['ui/Other.tsx'],
        flows: ['other flow'],
        composition: 'preserve',
      },
    ],
  };
}

test('local cyclic imports yield one patch and shared controls expand to all connected journeys', () => {
  const input = impact();
  const patch = planUiReview(input);
  assert.equal(patch.mode, 'patch');
  assert.deepEqual(patch.screens, ['register']);
  input.screens[1].files.push('ui/Amount.tsx');
  const feature = planUiReview(input);
  assert.equal(feature.mode, 'feature');
  assert.deepEqual(feature.screens, ['register', 'case', 'payment']);
  assert.deepEqual(feature.flows, ['open case', 'open payment']);
  assert.deepEqual(feature.explore, []);
});

test('unknown dependencies, global tokens, misleading reach and new products cannot use patch', () => {
  for (const change of [
    { file: 'src/styles/tokens.css', reach: 'local' },
    { file: 'app/theme.ts', reach: 'shared' },
    { file: 'src/shell.tsx', reach: 'global' },
  ]) {
    const plan = planUiReview({ ...impact(), changes: [change] });
    assert.equal(plan.mode, 'full');
    assert.deepEqual(plan.unresolved, []);
    assert.equal(plan.screens.length, 4);
  }
  for (const example of [
    null,
    {},
    { ...impact(), complete: false },
    { ...impact(), changes: [{ file: 'new.jsx', reach: 'local' }] },
    { ...impact(), kind: 'unknown' },
    { ...impact(), changes: [{ file: '../outside', reach: 'shared' }] },
    { ...impact(), kind: 'product' },
  ]) {
    const plan = planUiReview(example);
    assert.equal(plan.mode, 'full');
    assert.ok(plan.unresolved.length);
  }
  const product = impact();
  product.kind = 'product';
  product.screens[0].composition = 'strategic';
  const full = planUiReview(product);
  assert.deepEqual(full.explore, ['register']);
  assert.deepEqual(full.unresolved, []);
  assert.equal(full.mode, 'full');
  product.screens[0].composition = 'fixed';
  assert.ok(planUiReview(product).unresolved.length);
  product.screens[0].constraint = 'The supplied brief fixes the split view.';
  assert.deepEqual(planUiReview(product).explore, []);
  assert.deepEqual(planUiReview(product).unresolved, []);
});

test('a scaffold computes references without claiming work or accepting an unlisted screen', async () => {
  const input = impact();
  input.screens[0].composition = 'strategic';
  const ledger = await scaffoldUiReview(input);
  assert.equal(ledger.mode, 'feature');
  assert.deepEqual(ledger.evidence, []);
  assert.equal(ledger.compositions[0].screen, 'register');
  assert.equal(ledger.compositions[0].selected, null);
  assert.equal(ledger.methods.length, 17);
  for (const method of ledger.methods) {
    assert.equal(method.applicability, null);
    for (const file of method.source.files) {
      assert.equal(file.readStatus, null);
      assert.equal(file.readLineCount, 0);
      assert.match(file.sha256, /^[a-f0-9]{64}$/u);
    }
  }
  ledger.scope.screens.push('outside');
  const errors = [];
  validateUiPlan(ledger, new Map(), errors);
  assert.ok(errors.includes('Screen outside impact inventory: outside'));
  assert.ok(errors.some((message) => message.includes('rendered evidence')));
  await assert.rejects(
    scaffoldUiReview({ ...input, complete: false }),
    /consumer inventory/,
  );
});

test('a recorded Git base exposes unlisted edits and new files at final review', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'designome-diff-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const write = (file, body) => fs.writeFile(path.join(root, file), body);
  await fs.mkdir(path.join(root, 'ui'));
  await write('ui/Amount.tsx', 'before');
  await write('ui/tokens.css', 'base');
  git('init', '--quiet');
  git('add', '--', 'ui');
  git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.com',
    '-c',
    'commit.gpgSign=false',
    'commit',
    '--quiet',
    '-m',
    'fixture',
  );
  const input = { ...impact(), baseCommit: git('rev-parse', 'HEAD') };
  await write('ui/Amount.tsx', 'after');
  assert.equal(planUiReview(input, root).mode, 'patch');
  await write('review notes.txt', 'notes');
  assert.equal(planUiReview(input, root).mode, 'full');
  input.nonUi = [{ file: 'review notes.txt', reason: 'Test log' }];
  assert.equal(planUiReview(input, root).mode, 'patch');
  await write('ui/tokens.css', 'changed');
  const errors = [];
  const plan = validateUiPlan(
    { impact: input, mode: 'patch' },
    new Map(),
    errors,
    root,
  );
  assert.equal(plan.mode, 'full');
  assert.ok(errors.some((error) => error.includes('ui/tokens.css')));
  input.nonUi.push({
    file: 'ui/tokens.css',
    reason: 'Hide an affected global',
  });
  assert.ok(planUiReview(input, root).unresolved.length);
  input.nonUi.pop();
  input.changes.push({ file: 'ui/tokens.css', reach: 'local' });
  assert.deepEqual(planUiReview(input, root).unresolved, []);
  assert.equal(planUiReview(input, root).mode, 'full');
  input.baseCommit = '0'.repeat(40);
  assert.ok(planUiReview(input, root).unresolved.length);
});
