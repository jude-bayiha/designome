import path from 'node:path';
import {
  compileContext,
  contextHash,
  contextView,
  contextViewText,
  loadContextInput,
} from './context.mjs';
import { sessionDelivery } from './context-session.mjs';
import { DesignomeError } from './errors.mjs';
import { readJson, readTextIfExists } from './files.mjs';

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
export async function compareContext({ specPaths, runPaths, usagePath }) {
  if (runPaths !== undefined) {
    check(specPaths === undefined, 'Choose either --spec or --run');
    return compareRecordedRuns(runPaths, usagePath);
  }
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

// Mode-bound envelopes must come from the original execution of each arm.
// Never change their hashes to simulate another run or assume retention.
async function compareRecordedRuns(runPaths, usagePath) {
  check(Array.isArray(runPaths) && runPaths.length, 'Supply a context run');
  const runs = [];
  const totalBytes = {};
  let requestHash;
  for (const file of runPaths) {
    const manifest = await readJson(file);
    const { strategy, steps } = manifest ?? {};
    check(
      strategies.includes(strategy) &&
        Object.keys(manifest).length === 2 &&
        !Object.hasOwn(totalBytes, strategy),
      'Use one run per known strategy',
    );
    check(Array.isArray(steps) && steps.length, 'Missing context deliveries');
    const mode = strategy === 'session' ? 'lossless-pack' : strategy;
    const resolve = (name) => path.resolve(path.dirname(file), name);
    const deliveries = [];
    const packs = new Set();
    let base = null;
    let sourced = false;
    for (const step of steps) {
      check(
        typeof step?.spec === 'string' &&
          step.spec.trim() &&
          typeof step.readPath === 'string' &&
          step.readPath.trim() &&
          Object.keys(step).length === 2,
        'Supply spec and readPath for each delivery',
      );
      const input = await loadContextInput(resolve(step.spec));
      check(
        input.mode === mode,
        'Context strategy does not match the recorded spec',
      );
      if (input.request) {
        const hash = contextHash([input.request, input.sourceHashes]);
        requestHash ??= hash;
        check(
          requestHash === hash,
          'Recorded runs require identical requests and sources',
        );
      }
      const view = contextView(await compileContext(input));
      const text = await readTextIfExists(resolve(step.readPath));
      const standalone = text === contextViewText(view);
      check(
        standalone ||
          (strategy === 'session' &&
            base &&
            text === sessionDelivery(base, view).text),
        'Recorded delivery differs from its verified view or supplement',
      );
      if (view.phase === 'source') sourced = true;
      if (['synthesis', 'governance'].includes(view.phase))
        check(
          sourced &&
            input.fragments.every(
              (entry) =>
                entry.executionStatus === 'skipped' ||
                packs.has(entry.packHash),
            ),
          'Missing upstream delivery for a recorded envelope',
        );
      deliveries.push({
        phase: view.phase,
        axisRef: view.axisRef,
        packHash: view.packHash,
        delivery: standalone ? 'standalone' : 'supplement',
        readBytes: Buffer.byteLength(text),
      });
      packs.add(view.packHash);
      base = view;
    }
    totalBytes[strategy] = deliveries.reduce(
      (sum, item) => sum + item.readBytes,
      0,
    );
    runs.push({ strategy, deliveries });
  }
  const scopes = runs.map(({ deliveries }) =>
    contextHash(
      [
        ...new Set(
          deliveries.map(({ phase, axisRef }) =>
            JSON.stringify([phase, axisRef]),
          ),
        ),
      ].sort(),
    ),
  );
  check(
    new Set(scopes).size === 1,
    'Recorded runs must cover the same phases and axes',
  );
  const sequenceHash = contextHash(runs);
  const hostReported = usagePath
    ? usageReports(await readJson(usagePath), sequenceHash)
    : null;
  check(
    !hostReported ||
      hostReported.every((report) =>
        Object.hasOwn(totalBytes, report.strategy),
      ),
    'Usage references a strategy without a recorded run',
  );
  return {
    sequenceHash,
    measurement: 'recorded-utf8-view-files',
    semanticParity: 'not-established',
    runs,
    totalBytes,
    hostReported,
  };
}
