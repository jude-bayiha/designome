import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { hashBenchmarkDirectory } from '../../src/runtime/benchmark.mjs';
import {
  assertValidDesignDna,
  loadConceptMatrix,
} from '../../src/runtime/design-dna.mjs';
import {
  projectUiPacket,
  renderDocumentation,
} from '../../src/runtime/install.mjs';
import {
  decodeMeasurementImage,
  encodeSourceCrop,
  parseRegion,
} from '../../src/runtime/source-measurement.mjs';
import {
  exists,
  readJson,
  repositoryRoot,
  sha256File,
  writeJson,
} from '../shared/lib.mjs';
import {
  check,
  exactKeys,
  inspectEvidence,
  inspectReplay,
  text,
} from './evidence.mjs';

export const trials = ['1', '2', '3', '4', '5'];
export const tokenFields = [
  'inputTokens',
  'outputTokens',
  'cacheReadTokens',
  'cacheWriteTokens',
];

export async function tree(directory) {
  check(
    (await fs.lstat(directory)).isDirectory(),
    `Expected a directory without links: ${directory}`,
  );
  return 'sha256:' + (await hashBenchmarkDirectory(directory));
}

function validateSettings(config) {
  const { version, model, configuration, budget, champion, sources } = config;
  check(
    [
      version,
      model,
      configuration?.effort,
      configuration?.environment,
      configuration?.browser,
    ].every(text),
    'Pin the version, model, effort, environment and browser',
  );
  check(
    champion?.name === 'Lisipe' &&
      text(champion.version) &&
      text(champion.evidence),
    'Only a versioned Lisipe champion is allowed',
  );
  check(
    Array.isArray(sources) && sources.length === 3 && sources.every(text),
    'Supply three Northwind source paths in DNA order',
  );
  exactKeys(
    budget,
    ['wallTimeSeconds', 'tokens', 'listCostUsd'],
    'reference budget',
  );
  check(
    Object.values(budget).every((n) => Number.isFinite(n) && n > 0) &&
      Number.isSafeInteger(budget.tokens),
    'Supply a positive reference budget',
  );
  return { version, model, configuration, budget };
}

// Project the accepted DNA with the installer's renderers. Only crop markers
// from that DNA can produce image files. Never copy a user-supplied directory.
async function generatorPacket(paths) {
  const dna = await readJson(paths.dna);
  check(
    dna.schemaVersion === '0.3.0' &&
      dna.sources?.length === 3 &&
      dna.status === 'accepted',
    'Expected accepted v0.3 DNA for three sources',
  );
  await assertValidDesignDna(dna, { requireAccepted: true });
  const sourceHashes = dna.sources.map((item) => item.contentHash);
  check(
    new Set(sourceHashes).size === 3,
    'Expected three different source hashes',
  );
  const files = await projectUiPacket('designome');
  const fragmentPaths = new Map();
  const privatePaths = [paths.champion, paths.dna, ...paths.sources];
  for (const [index, reference] of dna.sources.entries()) {
    const { source, pixels } = await decodeMeasurementImage(
      paths.sources[index],
    );
    check(
      source.contentHash === reference.contentHash &&
        source.width === reference.dimensions.width &&
        source.height === reference.dimensions.height,
      `Source mismatch for ${reference.id}`,
    );
    privatePaths.push(reference.path);
    const byBounds = new Map();
    for (const entry of dna.evidence.filter(
      (e) => e.sourceRef === reference.id && e.crop,
    )) {
      if (!byBounds.has(entry.crop)) {
        const name = `visual-evidence/${entry.id}.png`;
        const region = parseRegion(entry.crop, source.width, source.height);
        files.set(
          'designome/' + name,
          await encodeSourceCrop(pixels, source.width, region),
        );
        byBounds.set(entry.crop, name);
      }
      fragmentPaths.set(entry.id, byBounds.get(entry.crop));
    }
  }
  check(
    fragmentPaths.size > 0,
    'Expected reviewed visual fragments in the accepted DNA',
  );
  const documents = renderDocumentation({
    dna,
    fragmentPaths,
    documentationDirectory: 'designome',
    matrix: await loadConceptMatrix(),
    styling: { strategy: 'guidance-only', system: 'unknown', evidence: [] },
    integrationPolicy: { existingRulePaths: [], rulePrecedence: 'complement' },
  });
  const brief = await fs.readFile(paths.brief, 'utf8');
  check(
    text(brief) && !brief.includes('\0'),
    'Expected a non-empty text brief',
  );
  files.set('brief.md', brief);
  files.set(
    'prompt.md',
    await fs.readFile(path.join(import.meta.dirname, 'generator.md'), 'utf8'),
  );
  for (const [name, document] of documents) {
    let content = document;
    for (const location of privatePaths)
      content = content.replaceAll(location, '[private source]');
    files.set('designome/' + name, content);
  }
  for (const [name, content] of files) {
    if (typeof content !== 'string') continue;
    check(
      !privatePaths.some((location) => content.includes(location)) &&
        !/data:image\/|designome-champion|09-lisipe\.png/iu.test(content),
      `Private reference in ${name}`,
    );
  }
  return { files, sourceHashes, fragmentCount: fragmentPaths.size };
}

export async function prepare(work, configPath) {
  const config = await readJson(configPath);
  const settings = validateSettings(config);
  const resolve = (name) => path.resolve(path.dirname(configPath), name);
  const paths = {
    config: path.resolve(configPath),
    dna: resolve(config.dna),
    brief: resolve(config.brief),
    sources: config.sources.map(resolve),
    champion: resolve(config.champion.evidence),
  };
  check(!(await exists(work)), 'A campaign requires a new work directory');
  const destination = path.join(
    await fs.realpath(path.dirname(work)),
    path.basename(work),
  );
  check(
    !destination.startsWith(repositoryRoot + path.sep),
    'Keep private campaigns outside the repository',
  );
  const { files, sourceHashes, fragmentCount } = await generatorPacket(paths);
  const championHash = await tree(paths.champion);
  // Missing evidence invalidates the comparison. A reproduced baseline defect
  // must remain visible without becoming an acceptable candidate behavior.
  const replayFailures = await inspectEvidence(paths.champion, sourceHashes);
  await fs.mkdir(work, { mode: 0o700 });
  for (const id of trials) {
    const packet = path.join(work, 'packets', id);
    if (id === '1') {
      for (const [name, bytes] of files) {
        const file = path.join(packet, name);
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file, bytes, { flag: 'wx' });
      }
    } else {
      await fs.cp(path.join(work, 'packets', '1'), packet, { recursive: true });
    }
    await fs.mkdir(path.join(work, 'runs', id), { recursive: true });
  }
  const rubric = path.join(work, 'rubric.md');
  await fs.copyFile(path.join(import.meta.dirname, 'rubric.md'), rubric);
  const conditions = {
    rubricHash: await sha256File(rubric),
    campaignId: randomUUID(),
    ...settings,
    inputHash: await tree(path.join(work, 'packets', '1')),
    briefHash: await sha256File(paths.brief),
    dnaHash: await sha256File(paths.dna),
    configHash: await sha256File(paths.config),
  };
  const plan = {
    schemaVersion: '1.0.0',
    conditions,
    paths,
    sourceHashes,
    fragmentCount,
    champion: {
      name: 'Lisipe',
      version: config.champion.version,
      hash: championHash,
      replayFailures,
    },
  };
  await writeJson(path.join(work, 'plan.json'), plan);
  const planHash = await sha256File(path.join(work, 'plan.json'));
  for (const id of trials) {
    await writeJson(path.join(work, 'templates', id + '.json'), {
      id,
      conditions,
      planHash,
      sessionId: null,
      generator: null,
      sourceAccess: null,
      championAccess: null,
      otherRunsAccess: null,
      previous: null,
      outcome: null,
      reason: '',
      critical: null,
      wallTimeSeconds: null,
      usage: Object.fromEntries(
        [...tokenFields, 'listCostUsd'].map((field) => [field, null]),
      ),
    });
  }
  return {
    planHash,
    conditions,
    fragmentCount,
    trials,
    champion: plan.champion,
  };
}

export async function loadCampaign(work) {
  const planPath = path.join(work, 'plan.json');
  const plan = await readJson(planPath);
  const { paths, conditions, champion, sourceHashes } = plan;
  check(
    plan.schemaVersion === '1.0.0' && champion.name === 'Lisipe',
    'Invalid campaign plan',
  );
  const config = await readJson(paths.config);
  const settings = validateSettings(config);
  check(
    Object.entries(settings).every(([key, value]) =>
      isDeepStrictEqual(conditions[key], value),
    ) && champion.version === config.champion.version,
    'Plan settings changed',
  );
  check(
    (await sha256File(path.join(work, 'rubric.md'))) === conditions.rubricHash,
    'Changed rubric',
  );
  for (const key of ['config', 'brief', 'dna'])
    check(
      (await sha256File(paths[key])) === conditions[key + 'Hash'],
      `Changed ${key}`,
    );
  for (const [index, source] of paths.sources.entries())
    check((await sha256File(source)) === sourceHashes[index], 'Changed source');
  check(
    (await tree(paths.champion)) === champion.hash &&
      isDeepStrictEqual(
        champion.replayFailures,
        inspectReplay(await readJson(path.join(paths.champion, 'replay.json'))),
      ),
    'Changed champion evidence',
  );
  for (const group of ['packets', 'runs'])
    check(
      isDeepStrictEqual(
        (await fs.readdir(path.join(work, group))).sort(),
        trials,
      ),
      'Expected exactly five trials',
    );
  for (const id of trials)
    check(
      (await tree(path.join(work, 'packets', id))) === conditions.inputHash,
      `Changed packet ${id}`,
    );
  return { ...plan, planHash: await sha256File(planPath) };
}

function validateAttempt(run, plan, id, previous) {
  check(
    run.id === id &&
      run.planHash === plan.planHash &&
      isDeepStrictEqual(run.conditions, plan.conditions),
    `Trial ${id} does not match the frozen plan and generation conditions`,
  );
  check(
    text(run.generator) && text(run.sessionId),
    'Missing generator or session ID',
  );
  check(
    ['sourceAccess', 'championAccess', 'otherRunsAccess', 'critical'].every(
      (key) => typeof run[key] === 'boolean',
    ),
    'Record isolation and critical findings explicitly',
  );
  check(
    ['completed', 'failed', 'repair-required'].includes(run.outcome) &&
      ((run.outcome === 'completed' && !run.critical) || text(run.reason)),
    'Record outcome and failure, repair or critical reason',
  );
  check(
    run.previous === (previous?.hash ?? null) &&
      (!previous ||
        (previous.outcome === 'repair-required' &&
          run.sessionId === previous.sessionId &&
          run.generator === previous.generator)),
    'Repairs must continue the same pending trial and cite its previous hash',
  );
  exactKeys(run.usage, [...tokenFields, 'listCostUsd'], 'usage');
  check(
    Number.isFinite(run.wallTimeSeconds) &&
      run.wallTimeSeconds > 0 &&
      Number.isFinite(run.usage.listCostUsd) &&
      run.usage.listCostUsd >= 0 &&
      tokenFields.every(
        (key) => Number.isSafeInteger(run.usage[key]) && run.usage[key] >= 0,
      ),
    'Record measured time, tokens and cost for every attempt',
  );
}

export async function history(work, plan, id) {
  check(trials.includes(id), 'Expected a trial number from 1 through 5');
  const folder = path.join(work, 'runs', id);
  const attempts = [];
  for (
    let index = 1, count = (await fs.readdir(folder)).length;
    index <= count;
    index++
  ) {
    const directory = path.join(folder, String(index));
    const receipt = await readJson(path.join(directory, 'receipt.json'));
    exactKeys(receipt, ['hash', 'outputHash', 'failures'], 'attempt receipt');
    const archive = path.join(directory, 'archive');
    check(
      (await tree(archive)) === receipt.hash,
      `Changed trial ${id}, attempt ${index}`,
    );
    const run = await readJson(path.join(archive, 'run.json'));
    validateAttempt(run, plan, id, attempts.at(-1));
    const app = path.join(archive, 'app');
    const replay = path.join(archive, 'evidence', 'replay.json');
    const failures = (await exists(replay))
      ? inspectReplay(await readJson(replay))
      : [];
    check(
      receipt.outputHash === ((await exists(app)) ? await tree(app) : null) &&
        isDeepStrictEqual(receipt.failures, failures),
      'Changed attempt receipt',
    );
    attempts.push({ ...run, ...receipt, archive });
  }
  return attempts;
}

export async function record(work, id, attempt) {
  check(!(await exists(path.join(work, 'key.json'))), 'The board is frozen');
  const plan = await loadCampaign(work);
  const prior = await history(work, plan, id);
  const hash = await tree(attempt);
  const run = await readJson(path.join(attempt, 'run.json'));
  validateAttempt(run, plan, id, prior.at(-1));
  const complete = run.outcome === 'completed';
  const app = path.join(attempt, 'app');
  const evidence = path.join(attempt, 'evidence');
  const hasEvidence = await exists(evidence);
  check(!complete || hasEvidence, 'Completed trials require replay evidence');
  const failures = hasEvidence
    ? await inspectEvidence(evidence, plan.sourceHashes)
    : [];
  const outputHash = (await exists(app)) ? await tree(app) : null;
  if (run.outcome !== 'failed')
    check(
      outputHash &&
        (await fs.readdir(app, { recursive: true, withFileTypes: true })).some(
          (entry) => entry.isFile(),
        ),
      'Keep the same implementation for replay and repair',
    );
  const destination = path.join(work, 'runs', id, String(prior.length + 1));
  await fs.mkdir(destination);
  const archive = path.join(destination, 'archive');
  await fs.cp(attempt, archive, { recursive: true });
  check((await tree(archive)) === hash, 'Attempt changed while being archived');
  const receipt = { hash, outputHash, failures };
  await writeJson(path.join(destination, 'receipt.json'), receipt);
  return receipt;
}
