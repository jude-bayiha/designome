import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import Ajv2020 from 'ajv/dist/2020.js';
import {
  compileContext,
  contextHash,
  contextView,
  contextViewText,
  loadContextInput,
  matrixFile,
  validateContextView,
} from '../../src/runtime/context.mjs';
import { stageScaffold } from '../../src/runtime/context-stage.mjs';
import {
  compareContext,
  restoreContextView,
  writeContextSession,
} from '../../src/index.mjs';
import { pluginRoot, readJson, sha256 } from '../../src/runtime/files.mjs';

const schema = await readJson(
  path.join(pluginRoot, 'schemas/context-contract.schema.json'),
);
const ajv = new Ajv2020({ allErrors: true }).addSchema(schema);
const validateSupplement = ajv.compile({
  $ref: `${schema.$id}#/$defs/supplement`,
});
const validateUsage = ajv.compile({ $ref: `${schema.$id}#/$defs/hostUsage` });
const execute = promisify(execFile);
const axisRef = 'axis.data-display-visualization';

async function cli(...args) {
  const { stdout } = await execute(process.execPath, [
    path.join(pluginRoot, 'bin/designome.mjs'),
    ...args,
  ]);
  return JSON.parse(stdout);
}

async function fixture(t) {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-session-'),
  );
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const save = async (name, value) => {
    const file = path.join(directory, name);
    await fs.writeFile(file, JSON.stringify(value));
    return file;
  };
  const request = await readJson(
    path.join(pluginRoot, 'examples/request-contract.extract.reference.json'),
  );
  const bytes = Buffer.from('synthetic screenshot bytes');
  const paths = [path.join(directory, 'a.png'), path.join(directory, 'b.png')];
  for (const file of paths) await fs.writeFile(file, bytes);
  request.parameters.focusUiDomainRefs = [];
  request.parameters.sources = paths.map((file, i) => ({
    path: file,
    evidenceMode: i ? 'exclude' : 'only',
    axisRefs: [],
    conceptRefs: [],
    uiDomainRefs: ['domain.stats-kpis'],
    tokenCategories: [],
    ruleCategories: [],
  }));
  await save('request.json', request);
  await save('evidence.json', {
    schemaVersion: '1.0.0',
    sources: paths.map((file) => ({
      path: file,
      contentHash: `sha256:${sha256(bytes)}`,
      complete: true,
      basis: 'Fixture without visual review',
    })),
    regions: paths.map((sourcePath, i) => ({
      id: `evidence.kpi-${i}`,
      sourcePath,
      region: 'KPI row',
      basis: 'Synthetic',
      confidence: 0.9,
      axisRefs: [axisRef],
      conceptRefs: [],
      uiDomainRefs: ['domain.stats-kpis'],
      tokenCategories: [],
      ruleCategories: [],
      limitations: ['Unknown state 🧭'],
    })),
  });
  const mode = 'lossless-pack';
  const source = { phase: 'source', mode, requestPath: 'request.json' };
  return {
    save,
    request,
    paths,
    bootstrap: await save('bootstrap.json', { phase: 'request', mode }),
    source: await save('source.json', source),
    analysis: await save('analysis.json', {
      ...source,
      phase: 'analysis',
      axisRef,
      evidencePath: 'evidence.json',
    }),
    options: {
      outputDirectory: path.join(directory, 'context'),
      hostContext: 'host-1/thread-4/window-1',
    },
  };
}

async function verifyDelivery(result, specPath, base = null) {
  const input = await loadContextInput(specPath);
  const expected = contextView(await compileContext(input));
  const text = await fs.readFile(result.readPath, 'utf8');
  assert.equal(result.readBytes, Buffer.byteLength(text));
  assert.equal(result.savedBytes, result.viewBytes - result.readBytes);
  assert.equal(result.metrics.semanticParity, 'not-established');
  const delivered = JSON.parse(text);
  let view = delivered;
  if (base) {
    assert.equal(result.delivery, 'supplement');
    assert.ok(result.retain.startsWith(`${result.packHash}.`));
    assert.equal(
      validateSupplement(delivered),
      true,
      JSON.stringify(validateSupplement.errors),
    );
    view = restoreContextView(await readJson(base.viewPath), delivered);
  } else {
    assert.equal(result.delivery, 'standalone');
    assert.equal(result.readPath, result.viewPath);
    assert.equal(result.savedBytes, 0);
  }
  assert.deepEqual(view, expected);
  assert.equal(
    contextViewText(view),
    await fs.readFile(result.viewPath, 'utf8'),
  );
  await validateContextView(view, await readJson(result.packPath), input);
  return delivered;
}

test('CLI delivers exact source and analysis supplements without reading a chain of files', async (t) => {
  const { options, bootstrap, source, analysis, paths } = await fixture(t);
  const run = (spec, ...args) =>
    cli(
      'context-session',
      '--spec',
      spec,
      '--output',
      options.outputDirectory,
      '--host-context',
      options.hostContext,
      ...args,
    );
  const base = await run(bootstrap);
  const first = await verifyDelivery(base, bootstrap);
  const second = await run(source, '--retained', base.retain);
  const supplement = await verifyDelivery(second, source, base);
  assert.deepEqual(supplement.fromBase.documents, [
    'docs/conversational-request-contract.md',
    'prompts/_finish-checklist.md',
    'prompts/_shared-contract.md',
    'schemas/request-contract.schema.json',
  ]);
  const documents = Object.fromEntries(
    supplement.fromBase.documents.map((key) => [key, first.context[key]]),
  );
  assert.ok(second.savedBytes > Buffer.byteLength(contextViewText(documents)));
  assert.deepEqual(Object.keys(supplement.context[matrixFile]), ['uiDomains']);
  assert.deepEqual(Object.keys(supplement.payload.sourceHashes), paths);
  const repeat = await run(source, '--retained', base.retain);
  assert.equal(repeat.action, 'unchanged');
  assert.equal(repeat.readPath, second.readPath);
  assert.equal(repeat.retain, second.retain);
  await fs.unlink(second.readPath);
  const third = await run(analysis, '--retained', second.retain);
  const specialist = await verifyDelivery(third, analysis, second);
  assert.equal(specialist.fromBase.packHash, second.packHash);
  assert.ok(specialist.fromBase.replaceById.includes('axes'));
  assert.ok(specialist.context[matrixFile].axes[0].facets[0].screenshotLimits);
  assert.deepEqual(
    specialist.routing.decisions.map((item) => item.disposition),
    ['admitted', 'hard-excluded'],
  );
  assert.equal(specialist.payload.evidence.regions.length, 2);
  assert.throws(
    () => restoreContextView({ ...first, packHash: 'wrong' }, specialist),
    /Wrong retained context/,
  );
  t.diagnostic(
    JSON.stringify({
      sharedDocumentBytes: Buffer.byteLength(contextViewText(documents)),
      sourceSavedBytes: second.savedBytes,
      analysisSavedBytes: third.savedBytes,
    }),
  );
});

test('host changes, unconfirmed retention and resume always return standalone views', async (t) => {
  const { options, bootstrap, source, save } = await fixture(t);
  const base = await writeContextSession({ ...options, specPath: bootstrap });
  for (const change of [
    { hostContext: 'other-host' },
    { hostContext: null },
    { retained: undefined },
    { retained: '../not-a-receipt' },
    { resume: true },
  ]) {
    const result = await writeContextSession({
      ...options,
      specPath: source,
      retained: base.retain,
      ...change,
    });
    await verifyDelivery(result, source);
  }
  for (const mode of [undefined, 'shadow']) {
    const specPath = await save('mode.json', { phase: 'request', mode });
    const result = await writeContextSession({
      ...options,
      specPath,
      retained: base.retain,
    });
    const view = await verifyDelivery(result, specPath);
    assert.equal(view.mode, mode ?? 'full');
    assert.equal(result.retain, null);
    if (mode === 'shadow') {
      assert.equal(result.comparison.executionMode, 'full');
      assert.ok(result.comparison.candidateViewBytes < result.readBytes);
    }
  }
});

test('absent, corrupt and rehashed base artifacts or corrupt supplements force standalone reads', async (t) => {
  const { options, bootstrap, source } = await fixture(t);
  const prepare = () =>
    writeContextSession({ ...options, specPath: bootstrap });
  const run = (retained) =>
    writeContextSession({ ...options, specPath: source, retained });
  for (const damage of [
    (base) => fs.unlink(base.viewPath),
    (base) => fs.unlink(base.packPath),
    (base) => fs.writeFile(base.packPath, '{'),
    (base) => fs.appendFile(base.viewPath, ' '),
    async (base) => {
      const pack = await readJson(base.packPath);
      pack.nodes.pop();
      const { packHash, metrics, ...body } = pack;
      pack.packHash = contextHash(body);
      const view = contextView(pack);
      const prefix = path.join(options.outputDirectory, pack.packHash);
      await fs.writeFile(`${prefix}.json`, JSON.stringify(pack));
      await fs.writeFile(`${prefix}.view.json`, contextViewText(view));
      base.retain = `${pack.packHash}.${contextHash({
        hostContext: options.hostContext,
        view,
      })}`;
    },
  ]) {
    const base = await prepare();
    await damage(base);
    const result = await run(base.retain);
    assert.equal(result.reason, 'unverified-base');
    await verifyDelivery(result, source);
  }
  const base = await prepare();
  const second = await run(base.retain);
  const damaged = await readJson(second.readPath);
  damaged.payload.sourceHashes = {};
  await fs.writeFile(second.readPath, JSON.stringify(damaged));
  const recovered = await run(base.retain);
  assert.equal(recovered.reason, 'invalid-supplement');
  await verifyDelivery(recovered, source);
  await fs.writeFile(second.packPath, '{}');
  const repaired = await run(base.retain);
  assert.equal(repaired.reason, 'invalid-pack');
  await verifyDelivery(repaired, source);
});

test('changed screenshot bindings invalidate reuse and stale evidence still fails', async (t) => {
  const { options, source, analysis, paths } = await fixture(t);
  const base = await writeContextSession({ ...options, specPath: source });
  const run = (specPath) =>
    writeContextSession({ ...options, specPath, retained: base.retain });
  await verifyDelivery(await run(analysis), analysis, base);
  await fs.appendFile(paths[0], 'new capture');
  const result = await run(source);
  assert.equal(result.reason, 'changed-inputs');
  await verifyDelivery(result, source);
  await assert.rejects(run(analysis), /Screenshot changed/);
  await fs.unlink(paths[1]);
  await assert.rejects(run(source), { code: 'ENOENT' });
});

test('governance to synthesis reuses the complete matrix and schema without dropping any fragment', async (t) => {
  const { options, source, request, save } = await fixture(t);
  for (const directive of request.parameters.sources)
    directive.evidenceMode = 'exclude';
  await save('request.json', request);
  await save('compatibility.json', { status: 'unknown' });
  const common = {
    ...(await readJson(source)),
    evidencePath: 'evidence.json',
    compatibilityPath: 'compatibility.json',
  };
  const reviewed = await save('reviewed.json', common);
  const start = await writeContextSession({ ...options, specPath: reviewed });
  const ledger = stageScaffold(await readJson(start.packPath));
  const fragmentPaths = [];
  const governance = ledger.find(
    (item) => item.axisRef === 'axis.system-governance',
  );
  for (const item of ledger.filter((item) => item !== governance)) {
    assert.equal(item.executionStatus, 'skipped');
    fragmentPaths.push(await save(`${item.axisRef}.json`, item));
  }
  const governanceSpec = await save('governance.json', {
    ...common,
    phase: 'governance',
    fragmentPaths,
  });
  const base = await writeContextSession({
    ...options,
    specPath: governanceSpec,
    retained: start.retain,
  });
  await verifyDelivery(base, governanceSpec, start);
  governance.executionStatus = 'partial';
  governance.packHash = base.packHash;
  governance.inputHash = (await readJson(base.packPath)).inputHash;
  governance.fragment = {
    stageId: 'prompt.system-governance',
    status: 'partial',
    claims: [],
    unknowns: ['Unresolved evidence'],
    conflicts: [{ resolution: 'pending' }],
    facetCoverage: governance.facetCoverage,
    uiDomainContributions: [],
    handoff: [],
    extra: { exceptions: ['Preserve this field'] },
  };
  const envelope = await save('governance-envelope.json', governance);
  const synthesis = await save('synthesis.json', {
    ...common,
    phase: 'synthesis',
    fragmentPaths: [...fragmentPaths, envelope],
  });
  const run = () =>
    writeContextSession({
      ...options,
      specPath: synthesis,
      retained: base.retain,
    });
  const final = await run();
  const supplement = await verifyDelivery(final, synthesis, base);
  assert.deepEqual(supplement.context[matrixFile], {});
  assert.ok(
    supplement.fromBase.documents.includes('schemas/design-dna.schema.json'),
  );
  assert.equal(supplement.payload.fragments.length, 13);
  assert.deepEqual(supplement.payload.fragments.at(-1), governance);
  const steps = [
    { spec: reviewed, readPath: start.readPath },
    { spec: governanceSpec, readPath: base.readPath },
    { spec: synthesis, readPath: final.readPath },
  ];
  const recorded = await save('deliveries.json', {
    strategy: 'session',
    steps,
  });
  const report = await cli('context-compare', '--run', recorded);
  assert.equal(
    report.totalBytes.session,
    start.readBytes + base.readBytes + final.readBytes,
  );
  const missing = await save('missing.json', {
    strategy: 'lossless-pack',
    steps: [steps[0], { spec: synthesis, readPath: final.viewPath }],
  });
  await assert.rejects(
    compareContext({ runPaths: [missing] }),
    /upstream delivery/,
  );
  governance.inputHash = 'a'.repeat(64);
  await save('governance-envelope.json', governance);
  await assert.rejects(run(), /different context/);
});

test('comparison counts cold and warm UTF-8 files, preserves measured host usage and rejects rebinding', async (t) => {
  await assert.rejects(compareContext({ specPaths: [] }), /context spec/);
  await assert.rejects(cli('context-compare', '--spec'), /Missing value/);
  const { options, bootstrap, source, analysis, save } = await fixture(t);
  const specPaths = [bootstrap, source, analysis];
  const args = specPaths.flatMap((spec) => ['--spec', spec]);
  const report = await cli('context-compare', ...args);
  assert.equal(report.semanticParity, 'not-established');
  assert.equal(report.hostReported, null);
  assert.equal(
    report.steps[0].bytes.session,
    report.steps[0].bytes['lossless-pack'],
  );
  const totals = { full: 0, shadow: 0, 'lossless-pack': 0, session: 0 };
  let retained;
  for (const specPath of specPaths) {
    const result = await writeContextSession({
      ...options,
      specPath,
      retained,
    });
    retained = result.retain;
    totals.session += (await fs.stat(result.readPath)).size;
    for (const mode of ['full', 'shadow', 'lossless-pack']) {
      const input = await loadContextInput(specPath);
      const view = contextView(await compileContext({ ...input, mode }));
      totals[mode] += Buffer.byteLength(contextViewText(view));
    }
  }
  assert.deepEqual(report.totalBytes, totals);
  assert.ok(totals.session < totals['lossless-pack']);
  assert.ok(totals['lossless-pack'] < totals.full);
  t.diagnostic(JSON.stringify({ steps: report.steps, totals }));
  const sample = {
    sequenceHash: report.sequenceHash,
    reports: [
      {
        strategy: 'session',
        host: 'test fixture, no host executed',
        durationMs: 230,
        costUsd: 0,
        inputTokens: 42,
      },
    ],
  };
  assert.equal(validateUsage(sample), true);
  const usagePath = await save('usage.json', sample);
  assert.deepEqual(
    (await cli('context-compare', ...args, '--usage', usagePath)).hostReported,
    sample.reports,
  );
  await assert.rejects(
    compareContext({ specPaths: [bootstrap], usagePath }),
    /sequenceHash/,
  );
  sample.reports[0].inputTokens = 1.5;
  await save('usage.json', sample);
  await assert.rejects(compareContext({ specPaths, usagePath }), /inputTokens/);
  const modeBound = await save('global.json', { phase: 'synthesis' });
  await assert.rejects(
    compareContext({ specPaths: [modeBound] }),
    /mode-bound envelopes/,
  );
});

test('recorded comparison counts resets, checks source identity and rejects altered deliveries', async (t) => {
  const { options, bootstrap, source, analysis, save } = await fixture(t);
  const steps = [];
  const standalone = [];
  let retained;
  for (const spec of [bootstrap, source, analysis]) {
    const item = await writeContextSession({
      ...options,
      specPath: spec,
      retained,
      resume: spec === analysis,
    });
    retained = item.retain;
    steps.push({ spec, readPath: item.readPath });
    standalone.push({ spec, readPath: item.viewPath });
  }
  const session = await save('session.json', { strategy: 'session', steps });
  const cold = await save('cold.json', {
    strategy: 'lossless-pack',
    steps: standalone,
  });
  const runPaths = [session, cold];
  const partial = await save('partial.json', {
    strategy: 'lossless-pack',
    steps: standalone.slice(0, 2),
  });
  await assert.rejects(
    compareContext({ runPaths: [session, partial] }),
    /same phases and axes/,
  );
  const report = await compareContext({ runPaths });
  assert.deepEqual(
    report.runs[0].deliveries.map((entry) => entry.delivery),
    ['standalone', 'supplement', 'standalone'],
  );
  assert.ok(report.totalBytes.session < report.totalBytes['lossless-pack']);
  const usagePath = await save('usage.json', {
    sequenceHash: report.sequenceHash,
    reports: [{ strategy: 'full', host: 'test', costUsd: 0.11 }],
  });
  await assert.rejects(
    compareContext({ runPaths, usagePath }),
    /without a recorded run/,
  );
  await assert.rejects(
    compareContext({ runPaths, specPaths: [source] }),
    /either/,
  );
  await assert.rejects(compareContext({ runPaths: [cold, cold] }), /one run/);
  const other = await fixture(t);
  const item = await writeContextSession({
    ...other.options,
    specPath: other.source,
  });
  const different = await other.save('other.json', {
    strategy: 'lossless-pack',
    steps: [{ spec: other.source, readPath: item.viewPath }],
  });
  await assert.rejects(
    compareContext({ runPaths: [session, different] }),
    /identical requests/,
  );
  await fs.appendFile(steps[1].readPath, ' ');
  await assert.rejects(compareContext({ runPaths }), /differs/);
});
