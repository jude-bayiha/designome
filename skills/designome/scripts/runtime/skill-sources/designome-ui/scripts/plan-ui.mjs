#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const list = (value) => (Array.isArray(value) ? value : []);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const distinct = (values) => [...new Set(values)];
const paths = (values) => list(values).length > 0 && values.every(validPath);
const validPath = (file) =>
  text(file) &&
  !path.win32.isAbsolute(file) &&
  !file.includes('\\') &&
  file !== '.' &&
  file !== '..' &&
  !file.startsWith('../') &&
  path.posix.normalize(file) === file;
const globalFile =
  /(?:^|\/)(?:globals?|theme|tokens?|design-tokens|tailwind\.config|(?:index|app|root)\.(?:css|scss|less))(?:[./-]|$)/iu;
const structural = new Set(['strategic', 'redesign']);
export const uiReviewContractVersion = '1.5.0';

// Dependencies describe the destination application. They are never used to
// infer visual rules from the implementation. A cycle only needs one visit.
function inputsFor(screen, dependencies) {
  const visited = new Set(list(screen.files));
  for (const file of visited) {
    for (const dependency of list(dependencies.get(file)))
      visited.add(dependency);
  }
  return visited;
}

const reviewRecords = new Set([
  '.designome/ui-review-ledger.json',
  '.designome/component-provenance.json',
  '.designome/taste-ledger.json',
  '.designome/native-validation.json',
]);

// A fixed commit lets the last review detect files added after the first
// inventory. Use only path names, including both sides of a rename.
function checkChangedPaths(impact, inventory, root, unresolved) {
  if (!Object.hasOwn(impact ?? {}, 'baseCommit')) return;
  if (
    !text(impact.baseCommit) ||
    !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/u.test(impact.baseCommit)
  ) {
    unresolved.push('Supply the full pre-change commit ID.');
    return;
  }
  const paths = new Set(list(impact.changes).map((change) => change?.file));
  for (const item of list(impact.nonUi)) {
    if (
      !validPath(item?.file) ||
      !text(item.reason) ||
      paths.has(item.file) ||
      globalFile.test(item.file) ||
      [...inventory.values()].some((screen) => screen.inputs.has(item.file))
    ) {
      unresolved.push(
        'Justify each unrelated path outside the UI dependency graph.',
      );
      continue;
    }
    paths.add(item.file);
  }
  const names = (...args) =>
    execFileSync(
      'git',
      [
        '--no-optional-locks',
        '-c',
        'core.fsmonitor=false',
        ...args,
        '-z',
        '--',
        '.',
      ],
      {
        cwd: root,
        env: {
          ...process.env,
          GIT_NO_LAZY_FETCH: '1',
          GIT_TERMINAL_PROMPT: '0',
        },
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
      .split('\0')
      .filter(Boolean);
  try {
    const tracked = names(
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--relative',
      '--no-renames',
      '--name-only',
      impact.baseCommit,
    );
    const added = names('ls-files', '--others', '--exclude-standard');
    for (const file of [...tracked, ...added]) {
      if (!paths.has(file) && !reviewRecords.has(file))
        unresolved.push('Unplanned file in the project diff: ' + file);
    }
  } catch {
    unresolved.push(
      'Could not inspect the project diff against the recorded commit.',
    );
  }
}

export function planUiReview(impact, projectRoot = process.cwd()) {
  const unresolved = [];
  const reasons = [];
  if (impact?.complete !== true || !text(impact.basis))
    unresolved.push('Confirm the consumer inventory and cite its basis.');
  const kind = impact?.kind;
  if (!['local', 'feature', 'product', 'redesign'].includes(kind))
    unresolved.push('Establish the type of change.');
  const deps = impact?.dependencies ?? {};
  if (!deps || typeof deps !== 'object' || Array.isArray(deps))
    unresolved.push('Invalid dependency map.');
  const dependencies = new Map(Object.entries(deps));
  for (const [file, targets] of dependencies) {
    if (
      !validPath(file) ||
      !Array.isArray(targets) ||
      !targets.every(validPath)
    )
      unresolved.push('Resolve invalid dependency paths.');
  }
  const inventory = new Map();
  for (const screen of list(impact?.screens)) {
    if (
      !text(screen?.name) ||
      inventory.has(screen.name) ||
      !paths(screen.files) ||
      !list(screen.flows).length ||
      !screen.flows.every(text) ||
      !['preserve', 'strategic', 'redesign', 'fixed'].includes(
        screen.composition,
      ) ||
      (screen.composition === 'fixed' && !text(screen.constraint))
    ) {
      unresolved.push(
        'Declare unique screens, files, flows and composition decisions.',
      );
      continue;
    }
    inventory.set(screen.name, {
      ...screen,
      inputs: inputsFor(screen, dependencies),
    });
  }
  if (!inventory.size) unresolved.push('Identify the destination screens.');
  checkChangedPaths(impact, inventory, projectRoot, unresolved);
  const changes = list(impact?.changes);
  if (!changes.length) unresolved.push('Identify implementation changes.');
  const touched = new Set();
  let shared = false;
  for (const change of changes) {
    if (
      !validPath(change?.file) ||
      !['local', 'shared', 'global'].includes(change.reach)
    ) {
      unresolved.push('Resolve unknown change scope.');
      continue;
    }
    if (change.reach === 'global' || globalFile.test(change.file)) {
      reasons.push('Global dependency: ' + change.file);
      continue;
    }
    const consumers = [...inventory.values()].filter((s) =>
      s.inputs.has(change.file),
    );
    if (!consumers.length) unresolved.push('Unmapped change: ' + change.file);
    for (const screen of consumers) touched.add(screen.name);
    if (change.reach === 'shared' || consumers.length > 1) shared = true;
  }
  if (kind === 'product' || kind === 'redesign') {
    reasons.push('Product-level composition change.');
    if (
      ![...inventory.values()].some(
        (screen) =>
          structural.has(screen.composition) || screen.composition === 'fixed',
      )
    )
      unresolved.push(
        'Identify the strategic composition or the explicit layout constraint.',
      );
  }
  let mode = 'patch';
  if (reasons.length || unresolved.length) mode = 'full';
  else if (
    kind === 'feature' ||
    shared ||
    touched.size !== 1 ||
    [...touched].some((name) => structural.has(inventory.get(name).composition))
  )
    mode = 'feature';

  const selected = mode === 'full' ? new Set(inventory.keys()) : touched;
  if (mode === 'feature') {
    // Include both ends of affected journeys, including return destinations.
    const flows = new Set();
    for (const name of selected) {
      for (const flow of inventory.get(name).flows) {
        if (flows.has(flow)) continue;
        flows.add(flow);
        for (const screen of inventory.values()) {
          if (screen.flows.includes(flow)) selected.add(screen.name);
        }
      }
    }
    reasons.push('Review consumers and connected journeys.');
  } else if (mode === 'patch') reasons.push('One verified local consumer.');
  const screens = [...inventory.values()].filter((s) => selected.has(s.name));
  return {
    mode,
    reasons: distinct(reasons),
    unresolved: distinct(unresolved),
    screens: screens.map((s) => s.name),
    flows: distinct(screens.flatMap((s) => s.flows)),
    explore: screens
      .filter((s) => structural.has(s.composition))
      .map((s) => s.name),
  };
}

function validateChoice(choice, evidence, errors) {
  const prefix = 'composition for ' + choice.screen;
  for (const field of [
    'question',
    'answer',
    'signature',
    'reason',
    'renderedFinding',
  ]) {
    if (!text(choice[field])) errors.push(prefix + ' needs ' + field);
  }
  const options = list(choice.options);
  const normalize = (value) =>
    String(value).trim().toLowerCase().replace(/\s+/gu, ' ');
  if (
    options.length < 2 ||
    options.length > 3 ||
    options.some(
      (option) =>
        !text(option?.id) || !text(option.layout) || !text(option.tradeoff),
    ) ||
    distinct(options.map((option) => normalize(option?.id))).length !==
      options.length ||
    distinct(options.map((option) => normalize(option?.layout))).length !==
      options.length ||
    !options.some((option) => text(option?.id) && option.id === choice.selected)
  ) {
    errors.push(
      prefix +
        ' requires two or three distinct layouts with tradeoffs and an explicit selection',
    );
  }
  const row = evidence.get(choice.evidenceRef);
  if (!row || row.screen !== choice.screen || !row.after)
    errors.push(prefix + ' needs rendered evidence from that screen');
}

// Recompute the minimum scope at delivery. No mode suppresses the existing
// rendered-evidence, method, native, accessibility or comparison gates.
export function validateUiPlan(ledger, evidence, errors, projectRoot) {
  const { impact, scope } = ledger;
  const plan = planUiReview(impact, projectRoot);
  errors.push(...plan.unresolved);
  if (ledger.mode !== plan.mode)
    errors.push('Replan UI work in ' + plan.mode + ' mode.');
  for (const name of plan.screens) {
    if (!list(scope?.screens).includes(name))
      errors.push('Missing affected screen: ' + name);
  }
  for (const flow of plan.flows) {
    if (!list(scope?.flows).includes(flow))
      errors.push('Missing affected flow: ' + flow);
  }
  const inventory = new Map(
    list(impact?.screens).map((screen) => [screen?.name, screen]),
  );
  for (const name of list(scope?.screens))
    if (!inventory.has(name))
      errors.push('Screen outside impact inventory: ' + name);
  const changes = new Set(list(impact?.changes).map((change) => change?.file));
  for (const row of evidence.values()) {
    if (!list(scope?.screens).includes(row.screen))
      errors.push('Evidence outside declared scope: ' + row.screen);
    for (const file of list(row.correction?.files)) {
      if (!changes.has(file))
        errors.push('Replan after additional change: ' + file);
    }
  }
  const choices = new Set();
  for (const choice of list(ledger.compositions)) {
    if (
      !text(choice?.screen) ||
      !list(scope?.screens).includes(choice.screen) ||
      inventory.get(choice.screen)?.composition === 'fixed' ||
      choices.has(choice.screen)
    ) {
      errors.push(
        'Composition must name a unique scoped screen without a fixed layout.',
      );
      continue;
    }
    choices.add(choice.screen);
    validateChoice(choice, evidence, errors);
  }
  for (const screen of list(impact?.screens)) {
    if (!screen || !list(scope?.screens).includes(screen.name)) continue;
    for (const flow of list(screen.flows)) {
      if (
        ![...evidence.values()].some(
          (row) =>
            row.screen === screen.name && list(row.flowRefs).includes(flow),
        )
      )
        errors.push('Missing flow evidence for ' + screen.name + ': ' + flow);
    }
    if (structural.has(screen.composition) && !choices.has(screen.name))
      errors.push('Missing composition review for ' + screen.name);
  }
  return plan;
}

// Copy only routing and inventory facts. Read status, applicability, design
// choices and rendered outcomes are deliberately unset in a new ledger.
export async function scaffoldUiReview(impact, projectRoot = process.cwd()) {
  const plan = planUiReview(impact, projectRoot);
  if (plan.unresolved.length) throw new Error(plan.unresolved.join(' '));
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const prefix = path.relative(projectRoot, root).split(path.sep).join('/');
  if (prefix && !validPath(prefix))
    throw new Error('Run from the installed project root.');
  const inventory = JSON.parse(
    await fs.readFile(
      path.join(root, 'references/method-inventory.json'),
      'utf8',
    ),
  );
  return {
    schemaVersion: uiReviewContractVersion,
    impact,
    mode: plan.mode,
    scope: {
      screens: plan.screens,
      flows: plan.flows,
      states: [],
      viewports: [],
    },
    compositions: plan.explore.map((screen) => ({
      screen,
      question: '',
      answer: '',
      signature: '',
      options: [],
      selected: null,
      reason: '',
      evidenceRef: null,
      renderedFinding: '',
    })),
    methods: inventory.methods.map(
      ({ id, distribution, source, requiredFiles }) => ({
        id,
        applicability: null,
        reason: '',
        source:
          distribution === 'bundled-full'
            ? {
                kind: distribution,
                version: source.commit,
                sourceUrl: source.sourceUrl,
                license: source.license,
                files: requiredFiles.map((file) => ({
                  ...file,
                  path: path.posix.join(prefix, file.path),
                  readLineCount: 0,
                  readStatus: null,
                })),
                selectedFiles: [],
              }
            : null,
        evidenceRefs: [],
        applications: [],
      }),
    ),
    evidence: [],
  };
}

export async function main() {
  const { values } = parseArgs({
    options: {
      input: { type: 'string', default: '.designome/ui-review-ledger.json' },
      scaffold: { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(
      'Usage: plan-ui.mjs [--input <impact-or-ledger.json>] [--scaffold <new-ledger.json>]',
    );
    return;
  }
  const input = JSON.parse(await fs.readFile(values.input, 'utf8'));
  const impact = input?.impact ?? input;
  const plan = planUiReview(impact);
  if (values.scaffold && !plan.unresolved.length) {
    const ledger = await scaffoldUiReview(impact);
    await fs.writeFile(
      values.scaffold,
      JSON.stringify(ledger, null, 2) + '\n',
      { flag: 'wx' },
    );
  }
  console.log(JSON.stringify(plan, null, 2));
  if (plan.unresolved.length) process.exitCode = 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
