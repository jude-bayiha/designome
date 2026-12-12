import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import png from '#png-codec';
import configFixture from '../../examples/audit-config.v2.reference.json' with { type: 'json' };
import configSchema from '../../schemas/audit-config.schema.json' with { type: 'json' };
import planSchema from '../../schemas/audit-plan.schema.json' with { type: 'json' };
import evidenceSchema from '../../schemas/audit-evidence.schema.json' with { type: 'json' };
import {
  buildAuditVerification,
  createCaptureSession,
  designDnaFingerprint,
  evaluateAuditVerification,
  fingerprintFromPlan,
  validateAuditEvidence,
  validateAuditVerificationEvidence,
} from '../../src/index.mjs';
import { sha256 } from '../../src/runtime/files.mjs';

const ajv = addFormats(new Ajv2020({ strict: false, allErrors: true }));
const validConfig = ajv.compile(configSchema);
const validEvidence = ajv.compile(evidenceSchema);
const dna = { sources: [{ id: 'source.one', path: 'source.png' }] };
const reference = configFixture.verification.businessChecks[0];
const [context] = reference.targetContexts;
const digest = (value) => 'sha256:' + sha256(value);

function configuration(expect) {
  const config = structuredClone(configFixture);
  config.verification = {
    bindings: [],
    dnaFingerprint: designDnaFingerprint(dna),
    businessChecks: [{ ...structuredClone(reference), expect }],
  };
  return config;
}

function prepare(config) {
  const { routes, baseUrl, auditContractVersion } = config;
  return {
    baseUrl,
    routes,
    config,
    auditContractVersion,
    designDnaFingerprint: designDnaFingerprint(dna),
    verification: buildAuditVerification({ dna, config, routes }),
  };
}

function interaction(check, business) {
  return {
    id: 'interaction.one',
    routeId: context.routeId,
    flowId: reference.flowId,
    kind: 'other',
    expected: 'The control responds.',
    observed: 'The control responded.',
    passed: true,
    captureRef: 'rendered',
    checkRefs: [check.id],
    ...(business !== undefined ? { business } : {}),
  };
}

// Keep unit cases independent of unrelated visual obligations. A separate
// browser test exercises the installer, capture files, CLI audit and reports.
function evaluate(expect, business) {
  const config = configuration(expect);
  assert.equal(validConfig(config), true, JSON.stringify(validConfig.errors));
  const { verification } = prepare(config);
  const [check] = verification.checks;
  const evidence = {
    captures: [{ ...context, id: 'rendered' }],
    interactions: [interaction(check, business)],
  };
  return evaluateAuditVerification({ verification, evidence, dna }).checks[0];
}

test('business requirements are plan-bound and independent of screenshot claims', () => {
  const config = configuration(reference.expect);
  const original = prepare(config);
  assert.deepEqual(
    configSchema.$defs.businessExpectations,
    planSchema.$defs.businessExpectations,
  );
  const { verification } = original;
  assert.equal(verification.businessContractVersion, '1.0.0');
  assert.deepEqual(verification.checks[0].sourceRefs, []);
  assert.deepEqual(verification.checks[0].implementationRefs, [
    reference.taskRef,
    reference.dataRef,
  ]);
  assert.equal(verification.obligations[0].epistemicStatus, 'unknown');
  assert.equal(verification.obligations[0].disposition, 'requirement');
  for (const key of ['taskRef', 'dataRef']) {
    const changed = structuredClone(config);
    changed.verification.businessChecks[0][key] += '-changed';
    assert.notEqual(
      fingerprintFromPlan(prepare(changed)),
      fingerprintFromPlan(original),
    );
  }
  delete config.verification.businessChecks;
  const legacy = prepare(config);
  assert.equal(legacy.verification.checks.length, 0);
  assert.equal(
    Object.hasOwn(legacy.verification, 'businessContractVersion'),
    false,
  );
  config.verification.businessChecks = [];
  config.layers.usage = false;
  assert.equal(validConfig(config), true, JSON.stringify(validConfig.errors));
  assert.equal(
    fingerprintFromPlan(prepare(config)),
    fingerprintFromPlan(legacy),
  );
  config.auditContractVersion = '1.0.0';
  assert.equal(validConfig(config), true);
  assert.equal(prepare(config).verification, null);
  config.layers.usage = true;
  for (const entries of [[reference], null, {}]) {
    config.verification.businessChecks = entries;
    assert.equal(validConfig(config), false);
    assert.throws(() => prepare(config), /Audit Contract 2.0/u);
  }
});

test('invalid plans cannot bypass a business check or use source captures as the basis', () => {
  for (const [key, value] of [
    ['sourceRefs', ['source.one']],
    ['taskRef', 'source.one'],
    ['dataRef', 'source.png'],
    ['flowId', 'unplanned'],
    ['targetContexts', []],
    ['targetContexts', [{ ...context, scenario: 'error' }]],
    ['expect', {}],
    ['expect', { action: { scope: 'global', recordId: 'a' } }],
    [
      'expect',
      {
        action: { ...reference.expect.action, recordId: 'LIT-1042' },
        filter: reference.expect.filter,
      },
    ],
    [
      'expect',
      { filter: { ...reference.expect.filter, recordIds: ['a', 'a'] } },
    ],
    [
      'expect',
      { transition: { recordId: 'a', from: 'pending', allowedTo: [] } },
    ],
    ['expect', { preserveInputs: [] }],
    ['expect', { total: { scope: 'all', currency: 'USD', amountCents: 1.5 } }],
  ]) {
    const config = configuration(reference.expect);
    config.verification.businessChecks[0][key] = value;
    assert.throws(() => prepare(config), {
      code: 'INVALID_AUDIT_VERIFICATION',
    });
  }
  const config = configuration(reference.expect);
  config.layers.usage = false;
  assert.equal(validConfig(config), false);
  assert.throws(() => prepare(config), { code: 'INVALID_AUDIT_VERIFICATION' });
  config.layers.usage = true;
  config.verification.businessChecks.push(reference);
  assert.throws(() => prepare(config), /Duplicate business/u);
});

test('contextual actions require the selection or sole filtered record and the opened IDs', () => {
  const expect = { action: { scope: 'contextual', recordId: 'a' } };
  const action = { selectedId: 'a', openedId: 'a' };
  assert.equal(evaluate(expect, { action }).result, 'passed');
  assert.equal(
    evaluate(expect, { action: { openedId: 'a' } }).result,
    'incomplete',
  );
  assert.equal(
    evaluate(expect, { action: { selectedId: 'b', openedId: 'a' } }).result,
    'failed',
  );
  const filter = reference.expect.filter;
  const correct = { openedId: 'LIT-1043', relatedId: 'PAY-1046' };
  assert.equal(
    evaluate(reference.expect, { filter, action: correct }).result,
    'passed',
  );
  assert.equal(
    evaluate(reference.expect, {
      filter,
      action: { openedId: correct.openedId },
    }).result,
    'incomplete',
  );
  assert.equal(
    evaluate(reference.expect, {
      filter,
      action: { ...correct, relatedId: 'PAY-1045' },
    }).result,
    'failed',
  );
  assert.equal(
    evaluate(reference.expect, { action: { openedId: 'LIT-1042' } }).result,
    'failed',
  );
});

test('each viewport needs its own execution and a failed attempt cannot be hidden by another', () => {
  const config = configuration(reference.expect);
  const phone = { ...context, viewport: { width: 390, height: 844 } };
  config.routes[0].viewports.push({ name: 'phone', ...phone.viewport });
  config.verification.businessChecks[0].targetContexts.push(phone);
  const { verification } = prepare(config);
  const [desktopCheck, phoneCheck] = verification.checks;
  const business = {
    filter: reference.expect.filter,
    action: { openedId: 'LIT-1043', relatedId: 'PAY-1046' },
  };
  const desktop = interaction(desktopCheck, business);
  const evidence = {
    captures: [
      { id: 'rendered', ...context },
      { id: 'mobile', ...phone },
    ],
    interactions: [desktop],
  };
  const run = () => evaluateAuditVerification({ verification, evidence });
  assert.deepEqual(
    run().checks.map(({ result }) => result),
    ['passed', 'incomplete'],
  );
  const mobile = { ...interaction(phoneCheck, business), id: 'phone' };
  evidence.interactions.push(mobile);
  assert.throws(run, { code: 'INVALID_AUDIT_VERIFICATION' });
  mobile.captureRef = 'mobile';
  assert.equal(run().status, 'passed');
  evidence.interactions.push({ ...mobile, id: 'retry', business: {} });
  assert.equal(run().status, 'incomplete');
  evidence.interactions.push({
    ...mobile,
    id: 'wrong',
    business: { action: { openedId: 'LIT-1042' } },
  });
  assert.equal(run().status, 'failed');
});

test('the same payout reconciles on every bound route and a one-cent discrepancy fails the flow', () => {
  const total = { scope: 'november', currency: 'EUR', amountCents: 1860108 };
  const config = configuration({ total });
  const payout = { ...context, routeId: 'payout' };
  config.routes.push({
    ...config.routes[0],
    id: payout.routeId,
    path: '/payout',
  });
  config.verification.businessChecks[0].targetContexts.push(payout);
  const { verification } = prepare(config);
  const [overview, detail] = verification.checks;
  const business = {
    total: { ...total, partsCents: [2592047, -67394, -286890, -377655] },
  };
  const evidence = {
    captures: [
      { ...context, id: 'rendered' },
      { ...payout, id: 'detail' },
    ],
    interactions: [interaction(overview, business)],
  };
  const run = () => evaluateAuditVerification({ verification, evidence });
  assert.equal(run().status, 'incomplete');
  const second = {
    ...interaction(detail, structuredClone(business)),
    id: 'detail-replay',
    routeId: payout.routeId,
    captureRef: 'detail',
  };
  evidence.interactions.push(second);
  assert.equal(run().status, 'passed');
  second.business.total.amountCents += 1;
  assert.deepEqual(
    run().checks.map(({ result }) => result),
    ['passed', 'failed'],
  );
});

test('a global action can target another record only with the planned visible cue', () => {
  const filter = reference.expect.filter;
  const scopeLabel = 'Next in all disputes';
  const expect = {
    filter,
    action: { scope: 'global', recordId: 'LIT-1042', scopeLabel },
  };
  const action = { openedId: 'LIT-1042' };
  assert.equal(
    evaluate(expect, { filter, action: { ...action, scopeLabel } }).result,
    'passed',
  );
  assert.equal(evaluate(expect, { filter, action }).result, 'incomplete');
  for (const label of ['', 'Prepare reply'])
    assert.equal(
      evaluate(expect, { filter, action: { ...action, scopeLabel: label } })
        .result,
      'failed',
    );
  assert.equal(
    evaluate(expect, { filter, action: { openedId: 'LIT-1043', scopeLabel } })
      .result,
    'failed',
  );
});

test('filters compare exact membership, criteria and scope including empty and reset states', () => {
  const filter = { scope: 'queue', value: '', recordIds: ['a', 'b'] };
  const result = (patch) =>
    evaluate({ filter }, { filter: { ...filter, ...patch } }).result;
  assert.equal(result({ recordIds: ['b', 'a'] }), 'passed');
  for (const patch of [
    { value: 'x' },
    { scope: 'all' },
    { recordIds: ['a'] },
    { recordIds: ['a', 'b', 'b'] },
    { recordIds: ['a', 'a'] },
  ])
    assert.equal(result(patch), 'failed');
  const empty = { ...filter, value: 'none', recordIds: [] };
  assert.equal(evaluate({ filter: empty }, { filter: empty }).result, 'passed');
  assert.equal(
    evaluate({ filter: empty }, { filter: { scope: 'queue', value: 'none' } })
      .result,
    'incomplete',
  );
});

test('totals use exact signed cents, including offsets beyond intermediate safe integers', () => {
  const total = { scope: 'filtered', currency: 'EUR', amountCents: 30 };
  const result = (patch) =>
    evaluate(
      { total },
      { total: { ...total, partsCents: [10, 25, -5], ...patch } },
    ).result;
  assert.equal(result({}), 'passed');
  const max = Number.MAX_SAFE_INTEGER;
  assert.equal(result({ partsCents: [max, 30, -max] }), 'passed');
  assert.equal(result({ partsCents: [] }), 'incomplete');
  for (const patch of [
    { amountCents: 29 },
    { partsCents: [10, 19] },
    { scope: 'all' },
    { currency: 'USD' },
    { amountCents: 31, partsCents: [31] },
  ])
    assert.equal(result(patch), 'failed');
  for (const value of [0.1, '10', max + 1, Infinity])
    assert.throws(() => result({ partsCents: [value] }), {
      code: 'INVALID_AUDIT_VERIFICATION',
    });
});

test('transitions must start and end in allowed states for the expected record', () => {
  const expect = {
    transition: { recordId: 'a', from: 'draft', allowedTo: ['queued', 'sent'] },
  };
  const transition = { recordId: 'a', from: 'draft' };
  assert.equal(evaluate(expect, { transition }).result, 'incomplete');
  for (const to of ['queued', 'sent'])
    assert.equal(
      evaluate(expect, { transition: { ...transition, to } }).result,
      'passed',
    );
  for (const patch of [{ recordId: 'b' }, { from: 'closed' }, { to: 'closed' }])
    assert.equal(
      evaluate(expect, { transition: { ...transition, to: 'sent', ...patch } })
        .result,
      'failed',
    );
});

test('a real error and nonempty before/after evidence are required for each preserved field', () => {
  const expect = { preserveInputs: ['draft', 'choice'] };
  const draft = { beforeHash: digest('work'), afterHash: digest('work') };
  const choice = { beforeHash: digest('b'), afterHash: digest('b') };
  const result = (inputs, outcome = 'error') =>
    evaluate(expect, { recovery: { outcome, inputs } }).result;
  assert.equal(result({ draft, choice }), 'passed');
  assert.equal(result({ draft, choice }, 'success'), 'incomplete');
  assert.equal(result({ draft }), 'incomplete');
  assert.equal(
    result({
      draft: { beforeHash: digest(''), afterHash: digest('') },
      choice,
    }),
    'incomplete',
  );
  assert.equal(
    result({ draft: { ...draft, afterHash: digest('') }, choice }),
    'failed',
  );
  assert.throws(() => result({ draft: { before: 'private' }, choice }), {
    code: 'INVALID_AUDIT_VERIFICATION',
  });
});

test('the adapter separates missing proof from invalid references even with allowIncomplete', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'business-check-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const screenshotPath = path.join(directory, 'target.png');
  await fs.writeFile(
    screenshotPath,
    png.write({ width: 1, height: 1, data: Buffer.alloc(4, 255) }),
  );
  const config = configuration(reference.expect);
  config.routes[0].flows.push('alternative');
  const plan = prepare(config);
  const { verification } = plan;
  const [check] = verification.checks;
  const session = createCaptureSession(plan);
  const capture = {
    id: 'rendered',
    ...context,
    screenshotPath,
    document: {
      scrollWidth: 1280,
      clientWidth: 1280,
      scrollHeight: 900,
      clientHeight: 900,
    },
  };
  await session.recordCapture(capture);
  const observation = interaction(check);
  await session.recordInteraction(observation);
  await session.recordInteraction({
    ...observation,
    id: 'alternative',
    flowId: 'alternative',
    checkRefs: [],
  });
  assert.equal(session.coverage().complete, true);
  await assert.rejects(session.finalize(), {
    code: 'INCOMPLETE_AUDIT_VERIFICATION',
  });
  const evidence = await session.finalize({ allowIncomplete: true });
  assert.equal(
    evaluateAuditVerification({ verification, evidence }).status,
    'incomplete',
  );
  for (const patch of [
    { flowId: 'alternative' },
    { routeId: 'another' },
    { captureRef: 'other' },
  ]) {
    const changed = structuredClone(evidence);
    Object.assign(changed.interactions[0], patch);
    assert.throws(
      () =>
        validateAuditVerificationEvidence({ verification, evidence: changed }),
      { code: 'INVALID_AUDIT_VERIFICATION' },
    );
    assert.throws(
      () => evaluateAuditVerification({ verification, evidence: changed }),
      { code: 'INVALID_AUDIT_VERIFICATION' },
    );
  }
  const malformed = structuredClone(evidence);
  malformed.interactions[0].business = { total: { amountCents: 0.5 } };
  assert.equal(validEvidence(malformed), false);
  assert.throws(() => validateAuditEvidence(malformed, { plan }), {
    code: 'INVALID_AUDIT_VERIFICATION',
  });
  const outside = createCaptureSession(plan);
  await outside.recordCapture(capture);
  await outside.recordInteraction({ ...observation, flowId: 'alternative' });
  await assert.rejects(outside.finalize({ allowIncomplete: true }), {
    code: 'INVALID_AUDIT_VERIFICATION',
  });
});
