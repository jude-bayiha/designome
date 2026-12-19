import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import png from '#png-codec';
import {
  prepare,
  record,
  trials,
  tree,
} from '../../benchmarks/lisipe/campaign.mjs';
import {
  captures,
  inspectReplay,
  replayTemplate,
} from '../../benchmarks/lisipe/evidence.mjs';
import { blind, evaluate, summarize } from '../../benchmarks/lisipe/review.mjs';
import {
  readJson,
  sha256File,
  writeJson,
} from '../../benchmarks/shared/lib.mjs';

function cli(...args) {
  return spawnSync(process.execPath, ['benchmarks/lisipe/cli.mjs', ...args], {
    encoding: 'utf8',
  });
}

async function temporary(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'designome-lisipe-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

function replay() {
  const rows = replayTemplate();
  for (const row of Object.values(rows)) {
    Object.assign(row, {
      payment: 'PAY-1046',
      linkedDisputes: ['LIT-1043'],
      selectedDispute: 'LIT-1043',
      openedDispute: 'LIT-1043',
      refundCents: { before: 1200, amount: 300, after: 900 },
      returnedPayment: 'PAY-1046',
    });
    for (const [key, check] of Object.entries(row.checks))
      Object.assign(check, {
        passed: true,
        observed: 'Synthetic replay for ' + key,
      });
  }
  return rows;
}

// Synthetic captures exercise dimensions, decoding and integrity only.
function synthetic(width, height, value) {
  const data = Buffer.alloc(width * height * 4, 255);
  data[0] = value;
  return png.write({ width, height, data }, { filterType: 0, deflateLevel: 1 });
}

async function evidence(directory, ordinal) {
  await writeJson(path.join(directory, 'replay.json'), replay());
  for (const [index, name] of captures.entries()) {
    const [width, height] = name.startsWith('mobile')
      ? [390, 844]
      : [1440, 900];
    await fs.writeFile(
      path.join(directory, name),
      synthetic(width, height, ordinal * 32 + index),
    );
  }
}

async function fixture(t) {
  const root = await temporary(t);
  const work = path.join(root, 'work');
  const configPath = path.join(root, 'private.json');
  const dnaPath = path.join(root, 'accepted.json');
  const dna = await readJson('examples/design-dna.reference-v0.3.json');
  dna.status = 'accepted';
  dna.sources.push({ ...dna.sources[0], id: 'source.ed-3' });
  const sources = [];
  for (const [index, source] of dna.sources.entries()) {
    source.path = '/private/northwind-' + index + '.png';
    const file = path.join(root, index + '.png');
    await fs.writeFile(file, synthetic(16, 16, index));
    source.contentHash = await sha256File(file);
    source.dimensions = { width: 16, height: 16 };
    sources.push(file);
  }
  dna.evidence[0].crop = '1,1,3,3';
  dna.evidence[0].visibleSummary += ' ' + dna.sources[0].path;
  const config = {
    version: 'test-revision',
    model: 'test-model-v1',
    configuration: {
      effort: 'medium',
      environment: 'test-container',
      browser: 'test-browser',
    },
    budget: { wallTimeSeconds: 120, tokens: 300, listCostUsd: 2 },
    sources,
    brief: path.resolve('benchmarks/lisipe/brief.md'),
    dna: './accepted.json',
    champion: {
      name: 'Lisipe',
      version: 'test-baseline',
      evidence: './baseline',
    },
  };
  await writeJson(configPath, config);
  await writeJson(dnaPath, dna);
  return { root, work, configPath, dnaPath, dna, config };
}

async function attempt(root, work, id, outcome = 'completed', previous = null) {
  const dir = await fs.mkdtemp(path.join(root, 'attempt-'));
  const run = await readJson(path.join(work, 'templates', id + '.json'));
  Object.assign(run, {
    sessionId: 'session-' + id,
    generator: 'builder-' + id,
    championAccess: false,
    sourceAccess: false,
    otherRunsAccess: false,
    critical: false,
    outcome,
    reason: outcome === 'completed' ? '' : 'Synthetic test issue',
    previous,
    wallTimeSeconds: 10,
    usage: {
      inputTokens: 20,
      outputTokens: 30,
      cacheReadTokens: 5,
      cacheWriteTokens: 1,
      listCostUsd: 0.25,
    },
  });
  await writeJson(path.join(dir, 'run.json'), run);
  if (outcome !== 'failed') {
    await fs.mkdir(path.join(dir, 'app'));
    await fs.writeFile(path.join(dir, 'app', 'index.html'), id + outcome);
  }
  return { dir, run };
}

function scores(template, labels, role) {
  const ballot = structuredClone(template);
  Object.assign(ballot, {
    role,
    reviewer: 'reviewer-' + role,
    independent: true,
    blind: true,
  });
  for (const [letter, app] of Object.entries(ballot.apps)) {
    app.critical = false;
    app.taskQuote = 'From a merchant, inspect its payments only.';
    for (const [dimension, row] of Object.entries(app.dimensions))
      Object.assign(row, {
        rank:
          labels[letter] === 'Lisipe' && dimension === 'composition' ? 2 : 1,
        finding: 'Synthetic test comparison of ' + dimension,
        evidence: [captures[0]],
      });
  }
  return ballot;
}

test('CLI exposes blank observations and checks exact payment and dispute identity in every profile', () => {
  const template = cli('template');
  assert.equal(template.status, 0, template.stderr);
  assert.deepEqual(JSON.parse(template.stdout), {
    captures,
    replay: replayTemplate(),
  });
  assert.throws(() => inspectReplay(replayTemplate()), /Missing record/);
  const rows = replay();
  assert.deepEqual(inspectReplay(rows), []);
  rows['mobile-dark'].openedDispute = 'LIT-1042';
  rows['desktop-light'].linkedDisputes.push('LIT-1042');
  rows['mobile-light'].checks.failedWriteAndRetry.passed = false;
  rows['desktop-dark'].refundCents.after = 600;
  const failures = inspectReplay(rows);
  assert.equal(failures.length, 4);
  assert.match(failures.join(' '), /partial refund/);
  assert.match(failures.join(' '), /mobile-dark.*LIT-1042/);
  delete rows['desktop-dark'];
  assert.throws(() => inspectReplay(rows), /replay/);
});

test('prepare rejects unpinned budgets, other champions, drafts, full crops and mismatched originals', async (t) => {
  const { work, configPath, config, dna, dnaPath } = await fixture(t);
  const start = () => prepare(work, configPath);
  await writeJson(configPath, { ...config, budget: null });
  await assert.rejects(start, /reference budget/);
  await writeJson(configPath, {
    ...config,
    champion: { ...config.champion, name: 'Other' },
  });
  await assert.rejects(start, /Lisipe/);
  await writeJson(configPath, {
    ...config,
    sources: config.sources.slice(0, 2),
  });
  await assert.rejects(start, /three Northwind/);
  await writeJson(configPath, config);
  await writeJson(dnaPath, { ...dna, status: 'draft' });
  await assert.rejects(start, /accepted/);
  dna.evidence[0].crop = '0,0,16,16';
  await writeJson(dnaPath, dna);
  await assert.rejects(start, /validation failed/);
  dna.evidence[0].crop = '1,1,3,3';
  await writeJson(dnaPath, dna);
  await fs.copyFile(config.sources[1], config.sources[0]);
  await assert.rejects(start, /Source mismatch/);
  await assert.rejects(fs.access(work));
});

test('five sealed trials and two blind reviews retain a failure and an in-place repair', async (t) => {
  const { root, work, configPath } = await fixture(t);
  await evidence(path.join(root, 'baseline'), 0);
  const baseline = replay();
  baseline['desktop-light'].openedDispute = 'LIT-1042';
  await writeJson(path.join(root, 'baseline', 'replay.json'), baseline);
  const prepared = cli('prepare', '--work', work, '--config', configPath);
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.deepEqual(JSON.parse(prepared.stdout).trials, trials);
  await assert.rejects(prepare(work, configPath), /new work directory/);
  const packet = path.join(work, 'packets', '1');
  assert.deepEqual((await fs.readdir(packet)).sort(), [
    '.designome',
    'brief.md',
    'designome',
    'prompt.md',
  ]);
  const skill = path.join(packet, '.designome', 'ui');
  assert.equal(
    await fs.readFile(path.join(skill, 'SKILL.md'), 'utf8'),
    await fs.readFile('skill-sources/designome-ui/skill.md', 'utf8'),
  );
  const { validateMethodInventory } = await import(
    pathToFileURL(path.join(skill, 'scripts', 'validate-ui-review.mjs'))
  );
  assert.equal((await validateMethodInventory()).valid, true);
  const guide = await fs.readFile(
    path.join(packet, 'designome', 'checklist-review.md'),
    'utf8',
  );
  assert.match(
    guide,
    /\.\.\/\.designome\/ui\/references\/vendor\/checklist-design\/procedure\.md/,
  );
  const brief = await fs.readFile(
    path.join(packet, 'designome', 'README.md'),
    'utf8',
  );
  assert.doesNotMatch(
    brief,
    /private\/northwind|test-baseline|designome-champion/,
  );
  assert.match(brief, /visual-evidence\/evidence.app-shell.png/);
  const fragment = png.read(
    await fs.readFile(
      path.join(
        packet,
        'designome',
        'visual-evidence',
        'evidence.app-shell.png',
      ),
    ),
  );
  assert.equal(fragment.width, 3);
  await fs.writeFile(path.join(packet, 'injected.md'), 'tamper');
  await assert.rejects(blind(work), /Changed packet/);
  await fs.unlink(path.join(packet, 'injected.md'));

  const initial = await attempt(root, work, '1', 'repair-required');
  const runFile = path.join(initial.dir, 'run.json');
  for (const mutate of [
    (r) => {
      r.conditions.model = 'different';
    },
    (r) => {
      r.conditions.inputHash = 'different';
    },
    (r) => {
      r.conditions.configuration.effort = 'low';
    },
    (r) => {
      r.conditions.budget.tokens++;
    },
    (r) => {
      r.conditions.version = 'different';
    },
    (r) => {
      r.usage.listCostUsd = null;
    },
  ]) {
    const changed = structuredClone(initial.run);
    mutate(changed);
    await writeJson(runFile, changed);
    await assert.rejects(record(work, '1', initial.dir), /conditions|cost/);
  }
  await writeJson(runFile, initial.run);
  const receipt = await record(work, '1', initial.dir);
  await assert.rejects(blind(work), /awaiting repair/);
  await assert.rejects(record(work, '1', initial.dir), /same pending trial/);
  for (const id of trials) {
    const { dir, run } = await attempt(
      root,
      work,
      id,
      id === '5' ? 'failed' : 'completed',
      id === '1' ? receipt.hash : null,
    );
    if (id === '1') {
      await writeJson(path.join(dir, 'run.json'), {
        ...run,
        sessionId: 'new-session',
      });
      await assert.rejects(record(work, id, dir), /same pending trial/);
      await writeJson(path.join(dir, 'run.json'), run);
      await assert.rejects(record(work, id, dir), /replay evidence/);
    }
    if (id !== '5') await evidence(path.join(dir, 'evidence'), Number(id));
    await record(work, id, dir);
    if (id === '1') await assert.rejects(blind(work), /Incomplete campaign/);
  }
  const last = path.join(work, 'runs', '5', '1');
  const runPath = path.join(last, 'archive', 'run.json');
  const receiptPath = path.join(last, 'receipt.json');
  const original = await readJson(runPath);
  const originalReceipt = await readJson(receiptPath);
  await writeJson(runPath, { ...original, sessionId: 'session-1' });
  await writeJson(receiptPath, {
    ...originalReceipt,
    hash: await tree(path.join(last, 'archive')),
  });
  await assert.rejects(blind(work), /fresh session/);
  await writeJson(runPath, original);
  await writeJson(receiptPath, originalReceipt);

  const archived = path.join(work, 'runs', '1', '2');
  const archive = path.join(archived, 'archive');
  const originalFiles = path.join(root, 'original-files');
  const backup = await readJson(path.join(archived, 'receipt.json'));
  await fs.rename(path.join(archive, 'evidence'), originalFiles);
  await fs.cp(path.join(root, 'baseline'), path.join(archive, 'evidence'), {
    recursive: true,
  });
  await writeJson(path.join(archive, 'evidence', 'replay.json'), replay());
  await writeJson(path.join(archived, 'receipt.json'), {
    ...backup,
    hash: await tree(archive),
  });
  await assert.rejects(blind(work), /Repeated capture/);
  await fs.rm(path.join(archive, 'evidence'), { recursive: true });
  await fs.rename(originalFiles, path.join(archive, 'evidence'));
  await writeJson(path.join(archived, 'receipt.json'), backup);

  await blind(work);
  await assert.rejects(blind(work), /already prepared/);
  const { letters } = await readJson(path.join(work, 'key.json'));
  assert.deepEqual(Object.values(letters).sort(), [
    '1',
    '2',
    '3',
    '4',
    'Lisipe',
  ]);
  const board = path.join(work, 'review');
  assert.deepEqual((await fs.readdir(board)).sort(), [
    'apps',
    'ballot.json',
    'brief.md',
    'rubric.md',
  ]);
  const template = await readJson(path.join(board, 'ballot.json'));
  const evaluator = scores(template, letters, 'evaluator');
  const human = scores(template, letters, 'human');
  const a = path.join(root, 'a.json');
  const b = path.join(root, 'b.json');
  await writeJson(a, evaluator);
  await assert.rejects(evaluate(work, a), /Both evaluator/);
  for (const mutate of [
    (r) => {
      r.reviewer = 'builder-1';
    },
    (r) => {
      r.reviewer = evaluator.reviewer;
    },
    (r) => {
      r.blind = false;
    },
    (r) => {
      r.apps.A.taskQuote = 'A feature found only in an older app.';
    },
    (r) => {
      delete r.apps.A.dimensions.robustness;
    },
    (r) => {
      r.apps.A.dimensions.usability.evidence = ['absent.png'];
    },
  ]) {
    const bad = structuredClone(human);
    mutate(bad);
    await writeJson(b, bad);
    await assert.rejects(
      evaluate(work, a, b),
      /independent|task quote|dimensions|capture/,
    );
  }
  const blockedWork = path.join(root, 'blocked');
  await fs.cp(work, blockedWork, { recursive: true });
  const veto = structuredClone(human);
  const champion = Object.keys(letters).find(
    (key) => letters[key] === 'Lisipe',
  );
  const challenger = Object.keys(letters).find((key) => letters[key] === '1');
  veto.apps[challenger].critical = true;
  veto.apps[challenger].reason = 'Synthetic critical finding in a challenger';
  await writeJson(b, veto);
  const blocked = cli(
    'evaluate',
    '--work',
    blockedWork,
    '--evaluator',
    a,
    '--human',
    b,
  );
  assert.equal(blocked.status, 2, blocked.stderr);
  const blockedReport = JSON.parse(blocked.stdout);
  assert.equal(blockedReport.repeatability.passed, 3);
  assert.equal(blockedReport.decision, 'blocked');
  const stored = await readJson(path.join(blockedWork, 'result.json'));
  stored.ballots[0].apps.A.dimensions.composition.finding = 'Changed judgment';
  await writeJson(path.join(blockedWork, 'result.json'), stored);
  await assert.rejects(evaluate(blockedWork), /differs/);

  human.apps[champion].critical = true;
  human.apps[champion].reason = 'Synthetic baseline record mismatch';
  await writeJson(b, human);
  const report = await evaluate(work, a, b);
  assert.match(report.champion.replayFailures[0], /LIT-1042/);
  assert.match(report.championFindings[0], /baseline record mismatch/);
  assert.equal(report.decision, 'eligible-for-human-decision');
  assert.equal(report.automaticPromotion, false);
  assert.deepEqual(report.repeatability, { passed: 4, required: 4, total: 5 });
  assert.equal(report.results[0].attempts.length, 2);
  assert.equal(report.results[4].outcome, 'failed');
  assert.deepEqual(report.totals, {
    wallTimeSeconds: 60,
    inputTokens: 120,
    outputTokens: 180,
    cacheReadTokens: 30,
    cacheWriteTokens: 6,
    tokens: 336,
    listCostUsd: 1.5,
  });
  const replayed = cli('evaluate', '--work', work);
  assert.equal(replayed.status, 0, replayed.stderr);
  assert.deepEqual(JSON.parse(replayed.stdout), report);
  const summary = cli('summary', '--work', work);
  assert.equal(summary.status, 0, summary.stderr);
  assert.deepEqual(JSON.parse(summary.stdout).totals, report.totals);
  assert.equal(JSON.parse(summary.stdout).trials.length, 5);
  assert.doesNotMatch(
    summary.stdout,
    /reviewer-human|Synthetic|test-container|LIT-1042/,
  );
  await assert.rejects(evaluate(work, a, b), /frozen/);
  await fs.writeFile(path.join(board, 'injected'), 'tampered');
  await assert.rejects(evaluate(work), /board changed/);
  await fs.unlink(path.join(board, 'injected'));
  await fs.appendFile(
    path.join(work, 'runs', '1', '1', 'archive', 'run.json'),
    ' ',
  );
  await assert.rejects(evaluate(work), /Changed trial/);
});

test('a good average cannot hide a critical regression, contamination, excess spend, a tie or an omitted ballot', () => {
  const plan = {
    conditions: { budget: { tokens: 30, wallTimeSeconds: 60, listCostUsd: 1 } },
  };
  const all = Object.fromEntries(
    trials.map((id) => [
      id,
      [
        {
          outcome: 'completed',
          failures: [],
          wallTimeSeconds: 10,
          usage: {
            inputTokens: 10,
            outputTokens: 10,
            cacheReadTokens: 0,
            cacheWriteTokens: 0,
            listCostUsd: 0.5,
          },
        },
      ],
    ]),
  );
  const letters = { A: '1', B: '2', C: '3', D: '4', E: '5', F: 'Lisipe' };
  const ballots = ['evaluator', 'human'].map((role) => ({
    role,
    apps: Object.fromEntries(
      Object.keys(letters).map((key) => [
        key,
        {
          critical: false,
          dimensions: Object.fromEntries(
            [
              'composition',
              'product-intelligence',
              'visual-finish',
              'usability',
              'robustness',
            ].map((name) => [
              name,
              { rank: key === 'F' && name === 'composition' ? 2 : 1 },
            ]),
          ),
        },
      ]),
    ),
  }));
  const run = () => summarize(plan, all, letters, ballots);
  assert.equal(run().repeatability.passed, 5);
  assert.throws(() => summarize(plan, all, letters, []), /two blind/);
  const fifth = all['5'][0];
  const rows = replay();
  rows['mobile-dark'].openedDispute = 'LIT-1042';
  fifth.failures = inspectReplay(rows);
  assert.equal(run().repeatability.passed, 4);
  assert.equal(run().decision, 'blocked');
  assert.match(run().blockers.join(' '), /LIT-1042/);
  fifth.failures = [];
  fifth.championAccess = true;
  assert.equal(run().decision, 'blocked');
  fifth.championAccess = false;
  fifth.usage.cacheWriteTokens = 11;
  assert.match(run().blockers.join(' '), /budget/);
  fifth.usage.cacheWriteTokens = 0;
  ballots[1].apps.E.critical = true;
  assert.equal(run().decision, 'blocked');
  ballots[1].apps.E.critical = false;
  ballots[1].apps.E.dimensions.usability.rank = 2;
  assert.equal(run().repeatability.passed, 4);
  ballots[0].apps.E.dimensions.usability.rank = 2;
  assert.equal(run().decision, 'blocked');
  assert.match(run().blockers.join(' '), /regression in usability/);
  ballots[0].apps.E.dimensions.usability.rank = 1;
  ballots[0].apps.D.dimensions.composition.rank = 2;
  assert.equal(run().repeatability.passed, 3);
  assert.equal(run().decision, 'blocked');
  assert.equal(run().automaticPromotion, false);
});
