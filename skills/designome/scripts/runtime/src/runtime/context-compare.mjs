import {
  compileContext,
  contextHash,
  contextView,
  contextViewText,
  loadContextInput,
} from './context.mjs';
import { sessionDelivery } from './context-session.mjs';
import { DesignomeError } from './errors.mjs';
import { readJson } from './files.mjs';

const modes = ['full', 'shadow', 'lossless-pack'];
const strategies = [...modes, 'session'];

function check(condition, message) {
  if (!condition)
    throw new DesignomeError(message, { code: 'INVALID_CONTEXT' });
}

function usageReports(usage, sequenceHash) {
  check(
    usage?.sequenceHash === sequenceHash &&
      Object.keys(usage).every((key) =>
        ['sequenceHash', 'reports'].includes(key),
      ) &&
      Array.isArray(usage.reports) &&
      usage.reports.length > 0,
    'Host usage requires this sequenceHash and at least one report',
  );
  const metrics = [
    'durationMs',
    'inputTokens',
    'cachedInputTokens',
    'outputTokens',
    'costUsd',
  ];
  for (const report of usage.reports) {
    check(
      strategies.includes(report?.strategy) &&
        typeof report.host === 'string' &&
        report.host.trim() &&
        Object.keys(report).every((key) =>
          ['strategy', 'host', ...metrics].includes(key),
        ) &&
        metrics.some((key) => Object.hasOwn(report, key)),
      'Each report needs a strategy, host and measured usage',
    );
    for (const key of metrics) {
      if (!Object.hasOwn(report, key)) continue;
      const value = report[key];
      check(
        Number.isFinite(value) &&
          value >= 0 &&
          (!key.endsWith('Tokens') || Number.isSafeInteger(value)),
        `Invalid host measurement: ${key}`,
      );
    }
  }
  return usage.reports;
}

// Simulate one uninterrupted context. No host runs, pack writes or estimates.
export async function compareContext({ specPaths, usagePath }) {
  check(
    Array.isArray(specPaths) &&
      specPaths.length > 0 &&
      specPaths.every((spec) => typeof spec === 'string' && spec.trim()),
    'Supply at least one context spec path',
  );
  const steps = [];
  const hashes = [];
  let base = null;
  for (const specPath of specPaths) {
    const input = await loadContextInput(specPath);
    check(modes.includes(input.mode), 'Unknown context mode');
    check(
      !['governance', 'synthesis'].includes(input.phase),
      'Compare governance and synthesis separately with their original mode-bound envelopes',
    );
    const bytes = {};
    for (const mode of modes) {
      const pack = await compileContext({ ...input, mode });
      hashes.push(pack.packHash);
      const view = contextView(pack);
      bytes[mode] = Buffer.byteLength(contextViewText(view));
      if (mode !== 'lossless-pack') continue;
      const delivery = sessionDelivery(base, view);
      bytes.session = Buffer.byteLength(delivery.text);
      base = view;
    }
    steps.push({ phase: input.phase, axisRef: input.axisRef, bytes });
  }
  const sequenceHash = contextHash(hashes);
  const totalBytes = Object.fromEntries(
    strategies.map((strategy) => [
      strategy,
      steps.reduce((sum, step) => sum + step.bytes[strategy], 0),
    ]),
  );
  return {
    sequenceHash,
    measurement: 'utf8-view-files-only',
    semanticParity: 'not-established',
    steps,
    totalBytes,
    hostReported: usagePath
      ? usageReports(await readJson(usagePath), sequenceHash)
      : null,
  };
}
