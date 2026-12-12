import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from '../../src/runtime/files.mjs';
import { exists, readJson, sha256File, writeJson } from '../shared/lib.mjs';
import {
  history,
  loadCampaign,
  tokenFields,
  tree,
  trials,
} from './campaign.mjs';
import { captures, check, exactKeys, text } from './evidence.mjs';

export const dimensions = [
  'composition',
  'product-intelligence',
  'visual-finish',
  'usability',
  'robustness',
];
const roles = ['evaluator', 'human'];

function assignment(seed, ids) {
  const order = ids
    .map((id) => ({ id, rank: sha256(seed + id) }))
    .sort((a, b) => a.rank.localeCompare(b.rank));
  return Object.fromEntries(
    order.map(({ id }, index) => [String.fromCharCode(65 + index), id]),
  );
}

async function snapshot(work, seed) {
  const plan = await loadCampaign(work);
  const all = {};
  const entrants = { Lisipe: plan.paths.champion };
  const sessions = new Set();
  const hashes = {};
  for (const id of trials) {
    const attempts = await history(work, plan, id);
    const final = attempts.at(-1);
    check(
      final && final.outcome !== 'repair-required',
      `Incomplete campaign: trial ${id} is missing or awaiting repair`,
    );
    check(
      !sessions.has(final.sessionId.trim()),
      'Each trial requires a fresh session',
    );
    sessions.add(final.sessionId.trim());
    all[id] = attempts;
    hashes[id] = attempts.map(({ hash }) => hash);
    if (final.outcome === 'completed')
      entrants[id] = path.join(final.archive, 'evidence');
  }
  // Compare image sets separately so editing the replay cannot mask reused captures.
  const sets = new Set();
  for (const directory of Object.values(entrants)) {
    const images = [];
    for (const file of captures)
      images.push(await sha256File(path.join(directory, file)));
    const signature = sha256(images.sort().join(''));
    check(!sets.has(signature), 'Repeated capture set across entries');
    sets.add(signature);
  }
  const letters = assignment(seed, Object.keys(entrants));
  return {
    plan,
    all,
    entrants,
    key: { seed, planHash: plan.planHash, hashes, letters },
  };
}

export async function blind(work) {
  const board = path.join(work, 'review');
  const keyPath = path.join(work, 'key.json');
  check(
    !(await exists(keyPath)) && !(await exists(board)),
    'Blind review already prepared',
  );
  const { plan, entrants, key } = await snapshot(work, randomUUID());
  const ballot = {
    boardId: randomUUID(),
    role: null,
    reviewer: null,
    independent: null,
    blind: null,
    apps: {},
  };
  await fs.mkdir(board);
  await fs.copyFile(plan.paths.brief, path.join(board, 'brief.md'));
  await fs.copyFile(
    path.join(work, 'rubric.md'),
    path.join(board, 'rubric.md'),
  );
  for (const [letter, id] of Object.entries(key.letters)) {
    const target = path.join(board, 'apps', letter);
    await fs.mkdir(target, { recursive: true });
    for (const file of ['replay.json', ...captures])
      await fs.copyFile(path.join(entrants[id], file), path.join(target, file));
    ballot.apps[letter] = {
      critical: null,
      reason: '',
      taskQuote: '',
      dimensions: Object.fromEntries(
        dimensions.map((name) => [
          name,
          { rank: null, finding: '', evidence: [] },
        ]),
      ),
    };
  }
  await writeJson(path.join(board, 'ballot.json'), ballot);
  const boardHash = await tree(board);
  await writeJson(keyPath, { ...key, boardHash });
  return {
    boardId: ballot.boardId,
    boardHash,
    entries: Object.keys(entrants).length,
  };
}

function validateBallot(ballot, role, template, brief, used) {
  const identity =
    text(ballot.reviewer) && ballot.reviewer.trim().toLowerCase();
  check(
    identity &&
      !used.has(identity) &&
      ballot.role === role &&
      ballot.independent === true &&
      ballot.blind === true,
    `Expected a distinct independent blind ${role}`,
  );
  used.add(identity);
  check(
    ballot.boardId === template.boardId,
    'Review belongs to a different board',
  );
  const letters = Object.keys(template.apps);
  exactKeys(ballot.apps, letters, 'anonymous entries');
  for (const [letter, app] of Object.entries(ballot.apps)) {
    check(
      typeof app.critical === 'boolean' && (!app.critical || text(app.reason)),
      `Missing critical finding declaration for ${letter}`,
    );
    check(
      text(app.taskQuote) &&
        app.taskQuote.trim().length >= 16 &&
        brief.includes(app.taskQuote),
      `Product intelligence for ${letter} requires an exact task quote from the frozen brief`,
    );
    exactKeys(app.dimensions, dimensions, letter + '.dimensions');
    for (const [name, row] of Object.entries(app.dimensions)) {
      check(
        Number.isInteger(row.rank) &&
          row.rank >= 1 &&
          row.rank <= letters.length &&
          text(row.finding) &&
          Array.isArray(row.evidence) &&
          row.evidence.length > 0 &&
          row.evidence.every((file) => captures.includes(file)),
        `Missing rank, finding or capture for ${letter} ${name}`,
      );
    }
  }
}

function compare(ballot, candidate, baseline) {
  const ranks = (letter) => ballot.apps[letter].dimensions;
  const verdicts = Object.fromEntries(
    dimensions.map((name) => {
      const delta = ranks(candidate)[name].rank - ranks(baseline)[name].rank;
      return [name, delta < 0 ? 'better' : delta > 0 ? 'worse' : 'equal'];
    }),
  );
  const values = Object.values(verdicts);
  return {
    verdicts,
    surpasses: values.includes('better') && !values.includes('worse'),
  };
}

function totals(attempts) {
  const sum = (fn) => attempts.reduce((total, item) => total + fn(item), 0);
  const usage = Object.fromEntries(
    tokenFields.map((field) => [field, sum((a) => a.usage[field])]),
  );
  return {
    wallTimeSeconds: sum((a) => a.wallTimeSeconds),
    ...usage,
    tokens: Object.values(usage).reduce((a, b) => a + b, 0),
    listCostUsd: sum((a) => a.usage.listCostUsd),
  };
}

export function summarize(plan, all, letters, ballots) {
  check(
    ballots.length === 2 && roles.every((role, i) => ballots[i].role === role),
    'Require two blind reviews',
  );
  const byId = Object.fromEntries(
    Object.entries(letters).map(([letter, id]) => [id, letter]),
  );
  const blockers = [];
  const championFindings = [];
  for (const ballot of ballots)
    for (const [letter, entry] of Object.entries(ballot.apps))
      if (entry.critical)
        (letter === byId.Lisipe ? championFindings : blockers).push(
          `${letter} (${ballot.role}): ${entry.reason}`,
        );
  const results = trials.map((id) => {
    const attempts = all[id];
    const final = attempts.at(-1);
    const letter = byId[id];
    const usage = totals(attempts);
    const exceeded = Object.entries(plan.conditions.budget)
      .filter(([key, max]) => usage[key] > max + 1e-9)
      .map(([key]) => key);
    if (exceeded.length)
      blockers.push(`Trial ${id} exceeded its budget: ${exceeded.join(', ')}`);
    for (const attempt of attempts) {
      if (
        attempt.sourceAccess ||
        attempt.championAccess ||
        attempt.otherRunsAccess
      )
        blockers.push(`Trial ${id} broke isolation`);
      if (attempt.critical) blockers.push(`Trial ${id}: ${attempt.reason}`);
      for (const failure of attempt.failures)
        blockers.push(`Trial ${id}: ${failure}`);
    }
    const comparisons = letter
      ? ballots.map((b) => ({
          role: b.role,
          ...compare(b, letter, byId.Lisipe),
        }))
      : [];
    for (const dimension of dimensions) {
      if (
        comparisons.length &&
        comparisons.every((review) => review.verdicts[dimension] === 'worse')
      )
        blockers.push(
          `Both reviewers found a regression in ${dimension} on trial ${id}`,
        );
    }
    const passed =
      final.outcome === 'completed' &&
      !exceeded.length &&
      attempts.every(
        (a) =>
          !a.critical &&
          !a.failures.length &&
          !a.sourceAccess &&
          !a.championAccess &&
          !a.otherRunsAccess,
      ) &&
      ballots.every((b) => !b.apps[letter].critical) &&
      comparisons.every((c) => c.surpasses);
    return {
      id,
      letter: letter ?? null,
      passed,
      outcome: final.outcome,
      comparisons,
      usage,
      attempts: attempts.map(
        ({ hash, outputHash, outcome, reason, wallTimeSeconds, usage }) => ({
          hash,
          outputHash,
          outcome,
          reason,
          wallTimeSeconds,
          usage,
        }),
      ),
    };
  });
  const passed = results.filter((run) => run.passed).length;
  if (passed < 4)
    blockers.push(
      'Fewer than four of five trials surpassed Lisipe in both reviews',
    );
  return {
    champion: plan.champion,
    championFindings,
    planHash: plan.planHash,
    ballotHash: 'sha256:' + sha256(JSON.stringify(ballots)),
    conditions: plan.conditions,
    failed: results.filter((run) => run.outcome === 'failed').length,
    passedWithoutRepair: results.filter(
      (run) => run.passed && run.attempts.length === 1,
    ).length,
    repeatability: { passed, total: trials.length, required: 4 },
    decision: blockers.length ? 'blocked' : 'eligible-for-human-decision',
    automaticPromotion: false,
    blockers,
    results,
    totals: totals(Object.values(all).flat()),
  };
}

// Use a positive field list. A private ballot, a command or a finding may
// include an operator name, a task quote or a machine-specific path.
export function publicationSummary(report) {
  return {
    planHash: report.planHash,
    version: report.conditions.version,
    model: report.conditions.model,
    champion: {
      name: report.champion.name,
      version: report.champion.version,
      failedChecks: report.champion.replayFailures.length,
      criticalFindings: report.championFindings.length,
    },
    decision: report.decision,
    automaticPromotion: false,
    blockerCount: report.blockers.length,
    repeatability: report.repeatability,
    failed: report.failed,
    passedWithoutRepair: report.passedWithoutRepair,
    perTrialBudget: report.conditions.budget,
    totals: report.totals,
    trials: report.results.map(
      ({ id, outcome, passed, comparisons, attempts, usage }) => ({
        id,
        outcome,
        passed,
        comparisons,
        attempts: attempts.length,
        usage,
      }),
    ),
  };
}

export async function evaluate(work, evaluator, human) {
  const key = await readJson(path.join(work, 'key.json'));
  const { plan, all, key: expected } = await snapshot(work, key.seed);
  const board = path.join(work, 'review');
  check(
    isDeepStrictEqual(key, { ...expected, boardHash: await tree(board) }),
    'Frozen attempts, assignment or review board changed',
  );
  const template = await readJson(path.join(board, 'ballot.json'));
  const brief = await fs.readFile(path.join(board, 'brief.md'), 'utf8');
  const used = new Set(
    Object.values(all).flatMap(([first]) =>
      [first.generator, first.sessionId].map((s) => s.trim().toLowerCase()),
    ),
  );
  const resultPath = path.join(work, 'result.json');
  const archive = (await exists(resultPath))
    ? await readJson(resultPath)
    : null;
  check(
    !archive || (!evaluator && !human),
    'Reviews are frozen. Re-evaluate with --work alone',
  );
  check(
    archive || (evaluator && human),
    'Both evaluator and human ballots are required',
  );
  const ballots = archive?.ballots ?? [
    await readJson(evaluator),
    await readJson(human),
  ];
  check(ballots.length === 2, 'Expected two ballots');
  roles.forEach((role, i) =>
    validateBallot(ballots[i], role, template, brief, used),
  );
  const report = summarize(plan, all, key.letters, ballots);
  if (archive)
    check(
      isDeepStrictEqual(archive.report, report),
      'Stored report differs from evaluation',
    );
  else
    await fs.writeFile(
      resultPath,
      JSON.stringify({ report, ballots }, null, 2) + '\n',
      { flag: 'wx' },
    );
  return report;
}
