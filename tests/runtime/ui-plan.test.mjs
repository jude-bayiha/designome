import assert from 'node:assert/strict';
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
