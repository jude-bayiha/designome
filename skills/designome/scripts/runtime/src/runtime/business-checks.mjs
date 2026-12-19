import { auditContextKey } from './audit-contract.mjs';
import { DesignomeError } from './errors.mjs';
import { sha256 } from './files.mjs';

export const businessContractVersion = '1.0.0';

const string = (value) => typeof value === 'string';
const text = (value) => string(value) && value.trim() !== '';
const object = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const strings = (value) => Array.isArray(value) && [...value].every(text);
const unique = (value) =>
  strings(value) && new Set(value).size === value.length;
const nonempty = (value) => unique(value) && value.length > 0;
const currency = (value) => string(value) && /^[A-Z]{3}$/u.test(value);
const digest = (value) => string(value) && /^sha256:[a-f0-9]{64}$/u.test(value);
const emptyDigest = 'sha256:' + sha256('');

function invalid(message) {
  throw new DesignomeError(message, { code: 'INVALID_AUDIT_VERIFICATION' });
}

// Reject unknown fields on both sides. Partial observations are useful evidence,
// but every planned comparison still needs its operands to pass.
function fields(value, label, validators, required = []) {
  if (!object(value)) invalid(`${label} must be an object`);
  for (const key of required)
    if (!Object.hasOwn(value, key)) invalid(`${label} requires ${key}`);
  for (const [key, item] of Object.entries(value))
    if (!Object.hasOwn(validators, key) || !validators[key](item))
      invalid(`Invalid ${label}.${key}`);
}

const filter = { scope: text, value: string, recordIds: strings };
const total = { scope: text, currency, amountCents: Number.isSafeInteger };

function validateExpectations(expect) {
  fields(expect, 'business expectation', {
    action: object,
    filter: object,
    total: object,
    transition: object,
    preserveInputs: nonempty,
  });
  if (!Object.keys(expect).length)
    invalid('A business check needs an expectation');
  if (expect.filter)
    fields(
      expect.filter,
      'expected filter',
      { ...filter, recordIds: unique },
      Object.keys(filter),
    );
  if (expect.total)
    fields(expect.total, 'expected total', total, Object.keys(total));
  if (expect.transition)
    fields(
      expect.transition,
      'expected transition',
      { recordId: text, from: text, allowedTo: nonempty },
      ['recordId', 'from', 'allowedTo'],
    );
  if (expect.action) {
    const global = expect.action.scope === 'global';
    fields(
      expect.action,
      'expected action',
      {
        scope: (value) => ['contextual', 'global'].includes(value),
        recordId: text,
        relatedId: text,
        ...(global ? { scopeLabel: text } : {}),
      },
      ['scope', 'recordId', ...(global ? ['scopeLabel'] : [])],
    );
    if (
      !global &&
      expect.filter &&
      !expect.filter.recordIds.includes(expect.action.recordId)
    )
      invalid(
        'The contextual action must target a record in the planned filter results',
      );
  }
}

// A new installation exposes an empty list. Switching to a legacy provider
// with that untouched template must remain a no-op. Never drop real checks.
export function hasBusinessChecks(config) {
  const entries = config?.verification?.businessChecks;
  return (
    entries !== undefined && (!Array.isArray(entries) || entries.length > 0)
  );
}

export function validateBusinessChecks(config, routes, dna) {
  const entries = config.verification.businessChecks;
  if (entries === undefined) return [];
  if (!Array.isArray(entries))
    invalid('verification.businessChecks must be an array');
  if (entries.length && config.layers?.usage !== true)
    invalid('Business checks require the usage layer');
  const sources = new Set(
    (dna.sources ?? []).flatMap(({ id, path, contentHash }) => [
      id,
      path,
      contentHash,
    ]),
  );
  const targetRef = (ref) => text(ref) && !sources.has(ref.trim());
  for (const entry of entries) {
    fields(
      entry,
      'business check',
      {
        id: (value) => string(value) && /^[a-z][a-z0-9-]*$/u.test(value),
        taskRef: targetRef,
        dataRef: targetRef,
        flowId: text,
        targetContexts: Array.isArray,
        expect: object,
      },
      ['id', 'taskRef', 'flowId', 'targetContexts', 'expect'],
    );
    validateExpectations(entry.expect);
    for (const context of entry.targetContexts) {
      const route = routes.find(({ id }) => id === context?.routeId);
      if (!Array.isArray(route?.flows) || !route.flows.includes(entry.flowId))
        invalid(`Business check ${entry.id} references an unplanned flow`);
      if (!text(context.scenario) || !text(context.direction))
        invalid(
          `Business check ${entry.id} needs an explicit scenario and direction`,
        );
    }
  }
  return entries;
}

export function validateBusinessEvidence(business) {
  fields(business, 'interaction.business', {
    action: object,
    filter: object,
    total: object,
    transition: object,
    recovery: object,
  });
  if (business.action)
    fields(business.action, 'observed action', {
      selectedId: text,
      openedId: text,
      relatedId: text,
      scopeLabel: string,
    });
  if (business.filter) fields(business.filter, 'observed filter', filter);
  if (business.total)
    fields(business.total, 'observed total', {
      ...total,
      partsCents: (value) =>
        Array.isArray(value) && [...value].every(Number.isSafeInteger),
    });
  if (business.transition)
    fields(business.transition, 'observed transition', {
      recordId: text,
      from: text,
      to: text,
    });
  if (business.recovery) {
    fields(business.recovery, 'observed recovery', {
      outcome: (value) => ['error', 'success'].includes(value),
      inputs: object,
    });
    for (const [name, input] of Object.entries(
      business.recovery.inputs ?? {},
    )) {
      if (!text(name)) invalid('Input names cannot be blank');
      fields(input, 'observed recovery input', {
        beforeHash: digest,
        afterHash: digest,
      });
    }
  }
}

export function validateBusinessLink(check, interaction, capture) {
  if (
    !text(interaction.id) ||
    !text(interaction.captureRef) ||
    !capture ||
    interaction.routeId !== capture.routeId ||
    interaction.flowId !== check.business.flowId ||
    auditContextKey(capture) !== auditContextKey(check.targetContexts[0])
  )
    invalid(
      `Interaction ${interaction.id} is outside the planned business flow or context`,
    );
}

function compare(expect, observed, failures, missing) {
  function match(field, expected, actual) {
    if (actual === undefined) missing.push(field);
    else if (actual !== expected)
      failures.push(
        `${field} expected ${JSON.stringify(expected)}, observed ${JSON.stringify(actual)}`,
      );
  }
  if (expect.filter) {
    const actual = observed.filter;
    match('filter scope', expect.filter.scope, actual?.scope);
    match('filter value', expect.filter.value, actual?.value);
    if (!actual?.recordIds) missing.push('filtered record IDs');
    else {
      const ids = new Set(actual.recordIds);
      if (
        actual.recordIds.length !== expect.filter.recordIds.length ||
        expect.filter.recordIds.some((id) => !ids.has(id))
      )
        failures.push(
          `Filtered records expected ${JSON.stringify(expect.filter.recordIds)}, observed ${JSON.stringify(actual.recordIds)}`,
        );
    }
  }
  if (expect.action) {
    const { recordId, relatedId, scope, scopeLabel } = expect.action;
    const actual = observed.action;
    if (scope === 'global')
      match('global scope label', scopeLabel, actual?.scopeLabel);
    else {
      const soleResult =
        expect.filter && observed.filter?.recordIds?.length === 1
          ? observed.filter.recordIds[0]
          : undefined;
      match(
        'selected or sole filtered record',
        recordId,
        actual?.selectedId ?? soleResult,
      );
    }
    match('opened record', recordId, actual?.openedId);
    if (relatedId) match('related record', relatedId, actual?.relatedId);
  }
  if (expect.total) {
    const actual = observed.total;
    match('total scope', expect.total.scope, actual?.scope);
    match('currency', expect.total.currency, actual?.currency);
    match('total in cents', expect.total.amountCents, actual?.amountCents);
    if (!actual?.partsCents?.length) missing.push('amounts in cents');
    else {
      // Signed adjustments can push intermediate sums outside Number's exact range.
      const sum = actual.partsCents.reduce(
        (acc, cents) => acc + BigInt(cents),
        0n,
      );
      if (sum !== BigInt(expect.total.amountCents))
        failures.push(
          `Expected ${expect.total.amountCents} cents, parts sum to ${sum} cents`,
        );
    }
  }
  if (expect.transition) {
    const { recordId, from, allowedTo } = expect.transition;
    const actual = observed.transition;
    match('transition record', recordId, actual?.recordId);
    match('initial state', from, actual?.from);
    if (!actual?.to) missing.push('resulting state');
    else if (!allowedTo.includes(actual.to))
      failures.push(
        `Transition to ${actual.to} is outside ${JSON.stringify(allowedTo)}`,
      );
  }
  if (expect.preserveInputs) {
    const recovery = observed.recovery;
    // A successful save can legitimately clear inputs. Only an observed error
    // exercises this requirement.
    if (recovery?.outcome !== 'error') missing.push('failed submission');
    else {
      for (const name of expect.preserveInputs) {
        const input = recovery.inputs?.[name];
        if (
          !input?.beforeHash ||
          input.beforeHash === emptyDigest ||
          !input.afterHash
        )
          missing.push(`before/after input evidence for ${name}`);
        else if (input.beforeHash !== input.afterHash)
          failures.push(`Input ${name} changed after the failed submission`);
      }
    }
  }
}

export function evaluateBusinessCheck(check, interactions, captures) {
  const failures = [];
  const missing = [];
  if (!interactions.length) missing.push('linked interaction');
  validateExpectations(check.business.expect);
  for (const item of interactions) {
    validateBusinessLink(check, item, captures.get(item.captureRef));
    if (item.business !== undefined) validateBusinessEvidence(item.business);
    if (item.passed === false) failures.push('The linked interaction failed');
    if (typeof item.passed !== 'boolean') missing.push('interaction result');
    compare(check.business.expect, item.business ?? {}, failures, missing);
  }
  return {
    result: failures.length
      ? 'failed'
      : missing.length
        ? 'incomplete'
        : 'passed',
    evidenceRefs: interactions.map(({ id }) => id),
    captureRefs: [...new Set(interactions.map(({ captureRef }) => captureRef))],
    flowId: check.business.flowId,
    implementationRefs: check.implementationRefs,
    reason:
      [
        ...failures,
        ...(missing.length ? [`Missing ${missing.join(', ')}`] : []),
      ].join('. ') || 'The recorded values satisfy the target task.',
  };
}
