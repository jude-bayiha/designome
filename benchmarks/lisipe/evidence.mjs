// The operator supplies observations from a real browser. No default is a pass.
import fs from 'node:fs/promises';
import path from 'node:path';
import { decodeMeasurementImage } from '../../src/runtime/source-measurement.mjs';
import { readJson } from '../shared/lib.mjs';

export function check(condition, message) {
  if (!condition) throw new Error(message);
}

export function text(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function exactKeys(object, keys, label) {
  check(
    object &&
      typeof object === 'object' &&
      !Array.isArray(object) &&
      Object.keys(object).length === keys.length &&
      keys.every((key) => Object.hasOwn(object, key)),
    `Expected ${label} to contain exactly ${keys.join(', ')}`,
  );
}

const profiles = {
  'desktop-light': [1440, 900],
  'desktop-dark': [1440, 900],
  'mobile-light': [390, 844],
  'mobile-dark': [390, 844],
};

const screens = [
  'pilotage',
  'filters',
  'payment',
  'dispute',
  'refund',
  'payout',
  'merchant',
  'recovery',
];
export const captures = Object.keys(profiles).flatMap((profile) =>
  screens.map((screen) => `${profile}-${screen}.png`),
);

const checks = [
  'periodAndReconciliation',
  'queueToFilteredRegister',
  'searchFiltersResetAndBack',
  'merchantPaymentsOnly',
  'refundValidationAndCancellation',
  'singleRefundAndUpdatedBalance',
  'contextualOrClearlyGlobalAction',
  'disputeResponseAndRelease',
  'payoutHoldAndResume',
  'failedWriteAndRetry',
  'keyboardAndFocusReturn',
  'themePersistenceAndReflow',
  'emptySingleFewTypicalManyExtreme',
];

export function replayTemplate() {
  return Object.fromEntries(
    Object.keys(profiles).map((profile) => [
      profile,
      {
        payment: null,
        linkedDisputes: null,
        selectedDispute: null,
        openedDispute: null,
        returnedPayment: null,
        refundCents: { before: null, amount: null, after: null },
        checks: Object.fromEntries(
          checks.map((key) => [key, { passed: null, observed: '' }]),
        ),
      },
    ]),
  );
}

// Preserve negative observations as data. Incomplete or malformed evidence
// cannot stand in for a failed replay or a successful run.
export async function inspectEvidence(directory, sourceHashes) {
  const names = await fs.readdir(directory);
  check(
    names.length === captures.length + 1 &&
      names.includes('replay.json') &&
      captures.every((name) => names.includes(name)),
    'Expected replay.json and all desktop/mobile light/dark PNG captures',
  );
  const replay = await readJson(path.join(directory, 'replay.json'));
  const failures = inspectReplay(replay);
  const seen = new Set();
  for (const [profile, [width, height]] of Object.entries(profiles)) {
    for (const screen of screens) {
      const name = `${profile}-${screen}.png`;
      const { source } = await decodeMeasurementImage(
        path.join(directory, name),
      );
      check(
        source.format === 'png' &&
          source.width === width &&
          source.height === height,
        `${name} must be a ${width}x${height} PNG`,
      );
      check(
        !sourceHashes.includes(source.contentHash) &&
          !seen.has(source.contentHash),
        `Original or duplicate screenshot: ${name}`,
      );
      seen.add(source.contentHash);
    }
  }
  return failures;
}

export function inspectReplay(replay) {
  exactKeys(replay, Object.keys(profiles), 'replay');
  const failures = [];
  const template = replayTemplate();
  for (const profile of Object.keys(profiles)) {
    const row = replay[profile];
    exactKeys(row, Object.keys(template[profile]), profile);
    check(
      [
        row.payment,
        row.selectedDispute,
        row.openedDispute,
        row.returnedPayment,
      ].every(text) &&
        Array.isArray(row.linkedDisputes) &&
        row.linkedDisputes.every(text),
      `Missing record identities for ${profile}`,
    );
    if (
      row.payment !== 'PAY-1046' ||
      row.returnedPayment !== 'PAY-1046' ||
      row.selectedDispute !== 'LIT-1043' ||
      row.openedDispute !== 'LIT-1043' ||
      row.linkedDisputes.length !== 1 ||
      row.linkedDisputes[0] !== 'LIT-1043'
    ) {
      failures.push(
        `${profile}: expected PAY-1046 → LIT-1043 → PAY-1046, observed ${row.payment} → [${row.linkedDisputes}] → selected ${row.selectedDispute} → opened ${row.openedDispute} → ${row.returnedPayment}`,
      );
    }
    exactKeys(
      row.refundCents,
      ['before', 'amount', 'after'],
      profile + '.refundCents',
    );
    check(
      Object.values(row.refundCents).every(Number.isSafeInteger),
      'Expected refund balances in integer cents',
    );
    const { before, amount, after } = row.refundCents;
    if (amount <= 0 || amount >= before || before - amount !== after)
      failures.push(
        `${profile}: partial refund of ${amount} cents changed ${before} to ${after}`,
      );
    exactKeys(row.checks, checks, profile + '.checks');
    for (const name of checks) {
      const result = row.checks[name];
      exactKeys(result, ['passed', 'observed'], name);
      check(
        typeof result.passed === 'boolean' && text(result.observed),
        `Missing observed outcome: ${profile} ${name}`,
      );
      if (!result.passed)
        failures.push(`${profile} ${name}: ${result.observed}`);
    }
  }
  return failures;
}
