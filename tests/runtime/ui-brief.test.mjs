import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { briefContext } from '../../src/runtime/design-brief.mjs';
import { installDesignDna } from '../../src/runtime/install.mjs';
import { readJson, pluginRoot } from '../../src/runtime/files.mjs';
import { validateDesignDna } from '../../src/runtime/design-dna.mjs';
import {
  checkCoverage,
  graphify,
  projectBrief,
  renderTaskBrief,
} from '../../skill-sources/designome-ui/scripts/brief-projection.mjs';

const execute = promisify(execFile);
const reference = () =>
  readJson(
    path.join(pluginRoot, 'examples/design-dna.fidelity.reference.json'),
  );
const scope = await readJson(
  path.join(pluginRoot, 'examples/ui-brief-scope.reference.json'),
);
const matrix = await readJson(
  path.join(pluginRoot, 'concepts/concept-matrix.v0.3.json'),
);

async function fixture() {
  const dna = await reference();
  dna.status = 'accepted';
  const component = dna.componentPatterns[0];
  const reverse = dna.rules.find((r) => r.id === 'rule.semantic-reflow');
  reverse.dependsOn = [component.id];
  const state = structuredClone(component.states[1]);
  state.name = 'offline';
  state.epistemicStatus = 'unknown';
  state.assertions.appearance.epistemicStatus = 'unknown';
  component.states.push(state);
  return dna;
}

test('selected state, reverse references, remote requirements and uncertain behavior survive projection', async () => {
  const dna = await fixture();
  assert.deepEqual(await validateDesignDna(dna), []);
  const view = projectBrief(dna, scope);
  checkCoverage(dna, scope, view);
  assert.deepEqual(
    view.components.map((item) => item.id),
    ['component.metric-card'],
  );
  assert.deepEqual(
    view.components[0].states.map((s) => s.name),
    ['stable', 'error', 'offline'],
  );
  assert.deepEqual(view.components[0].otherStates, [
    { name: 'loading', epistemicStatus: 'proposed' },
  ]);
  assert.deepEqual(view.unknowns, dna.unknowns);
  assert.deepEqual(view.fidelity, dna.fidelity);
  assert.deepEqual(
    view.rules.map((item) => item.requirements),
    dna.rules.map((item) => item.requirements),
  );
  const detail = view.rules.filter((r) => !r.indexOnly).map((r) => r.id);
  assert.ok(detail.includes('rule.kpi.context')); // Missing from component.ruleRefs.
  assert.ok(detail.includes('rule.semantic-reflow')); // Reverse-only.
  assert.ok(!detail.includes('rule.chart.encoding-context'));
  const expanded = projectBrief(dna, {
    ...scope,
    ruleRefs: ['rule.chart.encoding-context'],
  });
  assert.deepEqual(expanded.rules.at(-1), dna.rules.at(-1));
  const inputs = {
    dna,
    scope,
    guidance: briefContext(matrix, new Map(), 'partial'),
    directory: 'docs/ui',
  };
  const { text } = renderTaskBrief(inputs);
  assert.equal(text, renderTaskBrief(inputs).text);
  const lines = text
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line));
  const contexts = lines.filter((record) => Number.isInteger(record.via));
  const state = lines.find((record) => record.id === 'component.metric-card')
    .states[0];
  for (const key of ['behavior', 'trigger', 'programmaticState']) {
    const assertion = dna.componentPatterns[0].states[0].assertions[key];
    const metadata = contexts[state.assertions[key]];
    assert.equal(state[key], assertion.statement);
    for (const field of [
      'epistemicStatus',
      'confidence',
      'scope',
      'exceptions',
      'evidenceRefs',
    ])
      assert.deepEqual(metadata[field], assertion[field]);
  }
  for (const item of [
    ...dna.unknowns,
    ...dna.rules.flatMap((r) => r.requirements),
  ])
    assert.ok(text.includes(item.question ?? item));
  for (const source of dna.sources) assert.ok(!text.includes(source.path));
  assert.ok(
    text.includes(JSON.stringify(dna.fidelity.constraints[0].measurement)),
  );
});

test('unrelated token consumers stay out, nested evidence and bidirectional dependencies close over cycles', async () => {
  const dna = await fixture();
  const token = structuredClone(dna.tokens.at(-1));
  token.id = 'token.external';
  token.relationships = [
    {
      kind: 'pair',
      targetRef: 'token.spacing-rhythm',
      expression: 'A paired measure.',
    },
  ];
  const nested = structuredClone(token);
  nested.id = 'token.nested';
  nested.relationships = [];
  dna.tokens.push(token, nested);
  dna.componentPatterns[0].anatomy[0].tokenRefs.push(nested.id);
  const region = structuredClone(dna.evidence[0]);
  region.id = 'evidence.nested';
  dna.evidence.push(region);
  dna.componentPatterns[0].states[0].assertions.behavior.evidenceRefs.push(
    region.id,
  );
  const rule = dna.rules.at(-1);
  rule.dependsOn.push(token.id);
  dna.rules[0].dependsOn.push(rule.id);
  rule.dependsOn.push(dna.rules[0].id);
  const view = projectBrief(dna, scope);
  assert.ok(view.evidence.some((e) => e.id === region.id));
  assert.ok(view.tokens.some((t) => t.id === token.id));
  assert.ok(view.tokens.some((t) => t.id === nested.id));
  assert.equal(view.components.length, 1);
  assert.equal(view.rules.at(-1).indexOnly, undefined);
  checkCoverage(dna, scope, view);
  for (const change of [
    (v) => v.evidence.pop(),
    (v) => v.rules[0].requirements.pop(),
    (v) =>
      (v.rules.find((r) => r.id === 'rule.semantic-reflow').indexOnly = true),
    (v) => v.components[0].states.pop(),
    (v) => v.tokens.pop(),
  ]) {
    const tampered = structuredClone(view);
    change(tampered);
    assert.throws(
      () => checkCoverage(dna, scope, tampered),
      /Missing|Incomplete/,
    );
  }
  const graph = graphify(dna, { revision: 2 });
  assert.ok(
    graph.links.some(
      (edge) => edge.source.endsWith('#states/0') && edge.target === region.id,
    ),
  );
  assert.ok(
    graph.links.some(
      (edge) => edge.source === rule.id && edge.target === token.id,
    ),
  );
  const ids = new Set(graph.nodes.map((node) => node.id));
  assert.ok(
    graph.links.every((edge) => ids.has(edge.source) && ids.has(edge.target)),
  );
  assert.ok(!JSON.stringify(graph).includes(dna.sources[0].path));
});

test('unresolved references, draft DNA and ambiguous selectors are never projected', async () => {
  const dna = await fixture();
  for (const invalid of [
    {},
    { components: [] },
    { components: [scope.components[0], scope.components[0]] },
    { components: [{ id: 'component.metric-card', states: [] }] },
    { components: [{ id: 'component.metric-card', states: ['unknown'] }] },
    { components: [{ id: 'component.metric-card', state: 'stable' }] },
    { components: [{ id: 'component.missing' }] },
    { ...scope, ruleRefs: ['rule.missing'] },
  ])
    assert.throws(() => projectBrief(dna, invalid));
  for (const change of [
    (d) => (d.status = 'draft'),
    (d) => d.componentPatterns[0].states.push(d.componentPatterns[0].states[0]),
    (d) => d.rules.at(-1).dependsOn.push('component.missing'),
    (d) =>
      d.componentPatterns
        .at(-1)
        .states[0].evidenceRefs.push('evidence.missing'),
    (d) => d.tokens[0].relationships.push({ targetRef: 'token.missing' }),
    (d) => d.fidelity.constraints[0].artifactRefs.push('token.missing'),
  ]) {
    const invalid = structuredClone(dna);
    change(invalid);
    assert.throws(() => projectBrief(invalid, scope));
  }
});

test('both installed hosts verify the current project independently of cwd, reject stale views and preserve the full default', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'designome-task-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const project = path.join(root, 'project');
  await fs.mkdir(project);
  const dna = await fixture();
  const dnaPath = path.join(root, 'accepted.json');
  const scopePath = path.join(root, 'scope.json');
  const cache = path.join(root, 'view.md');
  const fullPath = path.join(project, 'guides/ui/README.md');
  await fs.writeFile(dnaPath, JSON.stringify(dna));
  await fs.writeFile(scopePath, JSON.stringify(scope));
  await fs.writeFile(
    path.join(project, 'package.json'),
    '{"name":"fixture","private":true}',
  );
  await fs.writeFile(path.join(project, 'styles.css'), 'body {}');
  const install = () =>
    installDesignDna({
      dnaPath,
      projectPath: project,
      cssEntry: 'styles.css',
      instructionsReviewed: true,
      documentationDirectory: 'guides/ui',
    });
  await install();
  assert.equal((await install()).transaction.appliedArtifactCount, 0);
  const full = await fs.readFile(fullPath, 'utf8');
  const run = async (args, host = '.agents') =>
    execute(
      process.execPath,
      [
        path.join(project, host, 'skills/designome-ui/scripts/ui-brief.mjs'),
        ...args,
      ],
      { cwd: root },
    );
  assert.equal((await run([])).stdout, full);
  const args = ['--mode', 'task', '--scope', scopePath];
  const { stdout: text, stderr } = await run(args);
  const report = JSON.parse(stderr);
  assert.equal(report.mode, 'task', stderr);
  assert.ok(text.includes(report.mode + ' brief'));
  assert.equal((await run(args, '.claude')).stdout, text);
  assert.equal(
    JSON.parse((await run(['--mode', 'catalog'])).stdout).components.length,
    3,
  );
  const graph = JSON.parse((await run(['--mode', 'graphify'])).stdout);
  assert.ok(graph.links.length > 0);
  assert.ok(text.includes(graph.graph.sha256));
  const shadow = await run(['--mode', 'shadow', '--scope', scopePath]);
  assert.equal(shadow.stdout, full);
  assert.equal(JSON.parse(shadow.stderr).candidateHash, report.candidateHash);
  const verify = [...args, '--verify', cache];
  await fs.writeFile(cache, text);
  assert.equal((await run(verify)).stdout, text);
  async function fallback(input) {
    const result = await run(input);
    assert.equal(JSON.parse(result.stderr).fallback, true);
    assert.equal(result.stdout, full);
  }
  await fs.appendFile(cache, 'extra');
  await fallback(verify);
  await fs.writeFile(cache, text);
  await fs.writeFile(
    scopePath,
    JSON.stringify({ components: [{ id: 'component.data-row' }] }),
  );
  await fallback(verify);
  await fs.writeFile(scopePath, '{}');
  await fallback(args);
  await fs.writeFile(scopePath, JSON.stringify(scope));
  const installed = path.join(project, '.designome/design-dna.json');
  const original = await fs.readFile(installed);
  await fs.appendFile(installed, ' ');
  await fallback(args);
  await fs.writeFile(installed, original);
  dna.revision.number++;
  await fs.writeFile(dnaPath, JSON.stringify(dna));
  await install();
  const stale = await run(verify);
  assert.equal(JSON.parse(stale.stderr).fallback, true);
  assert.equal(stale.stdout, await fs.readFile(fullPath, 'utf8'));
  await fs.appendFile(fullPath, 'unmanaged');
  await assert.rejects(run(args), /Modified managed file/);
});

test('index-only evidence loads on expansion, including exact reverse applicability', async () => {
  const dna = await fixture();
  const rule = dna.rules.at(-1);
  const region = {
    ...dna.evidence.at(-1),
    id: 'evidence.remote',
    visibleSummary: 'Off-task chart detail',
  };
  dna.evidence.push(region);
  rule.claim.evidenceRefs = [region.id];
  const initial = projectBrief(dna, scope);
  checkCoverage(dna, scope, initial);
  assert.equal(initial.rules.at(-1).indexOnly, true);
  assert.deepEqual(initial.rules.at(-1).claim.evidenceRefs, [region.id]);
  assert.ok(!initial.evidence.some((e) => e.id === region.id));
  const expanded = projectBrief(dna, { ...scope, ruleRefs: [rule.id] });
  assert.ok(expanded.evidence.some((e) => e.id === region.id));
  rule.appliesTo.push(scope.components[0].id);
  const linked = projectBrief(dna, scope);
  checkCoverage(dna, scope, linked);
  assert.deepEqual(linked.rules.at(-1), rule);
  assert.ok(linked.evidence.some((e) => e.id === region.id));
});
