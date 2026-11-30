#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const requiredMethods = [
  'better-layout',
  'better-typography',
  'better-colors',
  'better-ui',
  'better-writing',
  'better-accessibility',
  'emil-design-eng',
  'better-motion',
  'review-animations',
  'mobile-native',
  'break-ui',
  'frontend-testing-debugging',
  'shadcn',
  'react-best-practices',
  'better-interface',
  'learn-taste',
  'checklist-design',
];

const alwaysApplicable = new Set([
  'better-layout',
  'better-typography',
  'better-colors',
  'better-ui',
  'better-writing',
  'better-accessibility',
  'better-motion',
  'break-ui',
  'frontend-testing-debugging',
  'better-interface',
  'checklist-design',
]);

const allowedFacilities = new Set([
  'built-in-browser',
  'playwright',
  'equivalent-browser',
]);

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

const lineCount = (text) => {
  if (text.length === 0) return 0;
  const count = text.split(/\r?\n/u).length;
  return /\r?\n$/u.test(text) ? count - 1 : count;
};

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function safeProjectPath(projectRoot, relativePath, location, errors) {
  if (!nonEmpty(relativePath)) {
    errors.push(`${location} must be a non-empty project-relative path`);
    return null;
  }
  if (path.isAbsolute(relativePath)) {
    errors.push(`${location} must be project-relative`);
    return null;
  }
  const resolved = path.resolve(projectRoot, relativePath);
  const relative = path.relative(projectRoot, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    errors.push(`${location} escapes the project root`);
    return null;
  }
  return resolved;
}

async function readJson(filePath, location, errors) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    errors.push(`${location} could not be read: ${error.message}`);
    return null;
  }
}

async function verifyArtifact(
  projectRoot,
  artifact,
  location,
  errors,
  { requireImage = false } = {},
) {
  if (!isRecord(artifact)) {
    errors.push(`${location} must be an object`);
    return;
  }
  const absolute = safeProjectPath(
    projectRoot,
    artifact.path,
    `${location}.path`,
    errors,
  );
  if (!absolute) return;
  let bytes;
  try {
    bytes = await fs.readFile(absolute);
  } catch (error) {
    errors.push(`${location}.path could not be read: ${error.message}`);
    return;
  }
  if (!/^[a-f0-9]{64}$/u.test(artifact.sha256 ?? '')) {
    errors.push(`${location}.sha256 must be a lowercase SHA-256 digest`);
  } else if (sha256(bytes) !== artifact.sha256) {
    errors.push(`${location}.sha256 does not match ${artifact.path}`);
  }
  if (requireImage && !/\.(?:png|jpe?g|webp)$/iu.test(artifact.path)) {
    errors.push(`${location}.path must reference a rendered image`);
  }
  if (requireImage) {
    const png =
      bytes.length >= 8 &&
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg =
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
    const webp =
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!png && !jpeg && !webp)
      errors.push(`${location}.path is not a supported rendered image`);
  }
}

function methodShouldApply(id, scope) {
  if (alwaysApplicable.has(id)) return true;
  if (id === 'emil-design-eng') return scope.interactive !== false;
  if (id === 'review-animations') return scope.motionPresent === true;
  if (id === 'mobile-native') return scope.mobileFacing === true;
  if (id === 'shadcn')
    return String(scope.componentSystem ?? '').toLowerCase() === 'shadcn';
  if (id === 'react-best-practices')
    return ['react', 'next', 'next.js'].includes(
      String(scope.framework ?? '').toLowerCase(),
    );
  if (id === 'learn-taste') return scope.userCorrectionsPresent === true;
  return false;
}

async function validateSource(projectRoot, source, location, errors) {
  if (!isRecord(source)) {
    errors.push(`${location} is required for an applicable method`);
    return;
  }
  const absolute = safeProjectPath(
    projectRoot,
    source.path,
    `${location}.path`,
    errors,
  );
  if (!absolute) return;
  let text;
  try {
    text = await fs.readFile(absolute, 'utf8');
  } catch (error) {
    errors.push(`${location}.path could not be read: ${error.message}`);
    return;
  }
  const actualLines = lineCount(text);
  const actualHash = sha256(Buffer.from(text));
  if (source.sha256 !== actualHash)
    errors.push(`${location}.sha256 does not match ${source.path}`);
  if (source.lineCount !== actualLines)
    errors.push(`${location}.lineCount must equal ${actualLines}`);
  if (source.readStatus !== 'complete')
    errors.push(`${location}.readStatus must equal complete`);
  if (source.readLineCount !== actualLines)
    errors.push(`${location}.readLineCount must equal ${actualLines}`);
}

function validateScope(scope, errors) {
  if (!isRecord(scope)) {
    errors.push('ui-review-ledger.scope must be an object');
    return {};
  }
  for (const key of ['screens', 'flows', 'states', 'viewports']) {
    if (!Array.isArray(scope[key]) || scope[key].length === 0)
      errors.push(`ui-review-ledger.scope.${key} must be a non-empty array`);
  }
  if (!nonEmpty(scope.framework))
    errors.push('ui-review-ledger.scope.framework is required');
  if (!nonEmpty(scope.componentSystem))
    errors.push('ui-review-ledger.scope.componentSystem is required');
  for (const key of [
    'interactive',
    'motionPresent',
    'mobileFacing',
    'userCorrectionsPresent',
  ]) {
    if (typeof scope[key] !== 'boolean')
      errors.push(`ui-review-ledger.scope.${key} must be a boolean`);
  }
  for (const [index, viewport] of (scope.viewports ?? []).entries()) {
    if (
      !isRecord(viewport) ||
      !Number.isInteger(viewport.width) ||
      viewport.width < 1 ||
      !Number.isInteger(viewport.height) ||
      viewport.height < 1
    ) {
      errors.push(
        `ui-review-ledger.scope.viewports[${index}] must have positive integer width and height`,
      );
    }
  }
  return scope;
}

async function validateLedger(projectRoot, ledger, errors) {
  if (!isRecord(ledger)) {
    errors.push('ui-review-ledger must be an object');
    return { evidenceIds: new Set(), scope: {} };
  }
  if (ledger.schemaVersion !== '1.0.0')
    errors.push('ui-review-ledger.schemaVersion must equal 1.0.0');
  if (
    !isRecord(ledger.browser) ||
    !allowedFacilities.has(ledger.browser.facility) ||
    !nonEmpty(ledger.browser.reason)
  ) {
    errors.push(
      'ui-review-ledger.browser must name an authorized browser facility and a reason',
    );
  }
  const scope = validateScope(ledger.scope, errors);
  const evidence = Array.isArray(ledger.evidence) ? ledger.evidence : [];
  if (evidence.length === 0)
    errors.push('ui-review-ledger.evidence must not be empty');
  const evidenceIds = new Set();
  const coveredScreens = new Set();
  const coveredFlows = new Set();
  const coveredStates = new Set();
  const coveredViewports = new Set();
  for (const [index, row] of evidence.entries()) {
    const location = `ui-review-ledger.evidence[${index}]`;
    if (!isRecord(row) || !nonEmpty(row.id)) {
      errors.push(`${location}.id must be a non-empty string`);
      continue;
    }
    if (evidenceIds.has(row.id)) errors.push(`${location}.id is duplicated`);
    evidenceIds.add(row.id);
    if (!nonEmpty(row.screen)) errors.push(`${location}.screen is required`);
    else coveredScreens.add(row.screen);
    if (!Array.isArray(row.flowRefs) || row.flowRefs.length === 0)
      errors.push(`${location}.flowRefs must be a non-empty array`);
    else for (const flow of row.flowRefs) coveredFlows.add(flow);
    if (!nonEmpty(row.route)) errors.push(`${location}.route is required`);
    if (!nonEmpty(row.state)) errors.push(`${location}.state is required`);
    else coveredStates.add(row.state);
    if (
      !isRecord(row.viewport) ||
      !Number.isInteger(row.viewport.width) ||
      row.viewport.width < 1 ||
      !Number.isInteger(row.viewport.height) ||
      row.viewport.height < 1
    ) {
      errors.push(`${location}.viewport must contain positive dimensions`);
    } else coveredViewports.add(`${row.viewport.width}x${row.viewport.height}`);
    if (
      !isRecord(row.inspection) ||
      !allowedFacilities.has(row.inspection.facility) ||
      !nonEmpty(row.inspection.observation) ||
      !Array.isArray(row.inspection.domChecks) ||
      row.inspection.domChecks.length === 0 ||
      !Array.isArray(row.inspection.interactionChecks)
    ) {
      errors.push(
        `${location}.inspection requires a browser facility, observation, DOM checks, and interaction checks`,
      );
    }
    await verifyArtifact(
      projectRoot,
      row.before,
      `${location}.before`,
      errors,
      {
        requireImage: true,
      },
    );
    await verifyArtifact(projectRoot, row.after, `${location}.after`, errors, {
      requireImage: true,
    });
    if (
      !isRecord(row.correction) ||
      !['changed', 'no-change'].includes(row.correction.status) ||
      !nonEmpty(row.correction.summary) ||
      !Array.isArray(row.correction.files)
    ) {
      errors.push(
        `${location}.correction requires status, summary, and a files array`,
      );
    } else {
      if (
        row.correction.status === 'changed' &&
        row.correction.files.length === 0
      ) {
        errors.push(
          `${location}.correction.files must name changed implementation files`,
        );
      }
      if (
        row.correction.status === 'changed' &&
        row.before?.sha256 === row.after?.sha256
      ) {
        errors.push(
          `${location} changed evidence must use a rerendered after artifact`,
        );
      }
      for (const [fileIndex, file] of row.correction.files.entries()) {
        const correctedPath = safeProjectPath(
          projectRoot,
          file,
          `${location}.correction.files[${fileIndex}]`,
          errors,
        );
        if (correctedPath) {
          try {
            await fs.access(correctedPath);
          } catch (error) {
            errors.push(
              `${location}.correction.files[${fileIndex}] could not be read: ${error.message}`,
            );
          }
        }
      }
    }
    if (
      !isRecord(row.regression) ||
      !nonEmpty(row.regression.command) ||
      row.regression.result !== 'passed'
    ) {
      errors.push(`${location}.regression must record a passed command`);
    } else {
      await verifyArtifact(
        projectRoot,
        row.regression.artifact,
        `${location}.regression.artifact`,
        errors,
      );
    }
    if (!Array.isArray(row.limitations))
      errors.push(`${location}.limitations must be an array`);
  }
  for (const screen of scope.screens ?? [])
    if (!coveredScreens.has(screen))
      errors.push(`ui-review-ledger.evidence does not cover screen ${screen}`);
  for (const flow of scope.flows ?? [])
    if (!coveredFlows.has(flow))
      errors.push(`ui-review-ledger.evidence does not cover flow ${flow}`);
  for (const state of scope.states ?? [])
    if (!coveredStates.has(state))
      errors.push(`ui-review-ledger.evidence does not cover state ${state}`);
  for (const viewport of scope.viewports ?? []) {
    const key = `${viewport.width}x${viewport.height}`;
    if (!coveredViewports.has(key))
      errors.push(`ui-review-ledger.evidence does not cover viewport ${key}`);
  }

  const methods = Array.isArray(ledger.methods) ? ledger.methods : [];
  const byId = new Map();
  for (const [index, method] of methods.entries()) {
    const location = `ui-review-ledger.methods[${index}]`;
    if (!isRecord(method) || !nonEmpty(method.id)) {
      errors.push(`${location}.id must be a non-empty string`);
      continue;
    }
    if (byId.has(method.id)) errors.push(`${location}.id is duplicated`);
    byId.set(method.id, { method, location });
  }
  for (const id of requiredMethods) {
    const entry = byId.get(id);
    if (!entry) {
      errors.push(`ui-review-ledger.methods is missing ${id}`);
      continue;
    }
    const { method, location } = entry;
    const shouldApply = methodShouldApply(id, scope);
    if (!['applicable', 'not-applicable'].includes(method.applicability))
      errors.push(`${location}.applicability is invalid`);
    if (!nonEmpty(method.reason)) errors.push(`${location}.reason is required`);
    if (shouldApply && method.applicability !== 'applicable')
      errors.push(`${location} must be applicable for the declared scope`);
    if (method.applicability === 'applicable') {
      await validateSource(
        projectRoot,
        method.source,
        `${location}.source`,
        errors,
      );
      if (
        !Array.isArray(method.evidenceRefs) ||
        method.evidenceRefs.length === 0
      )
        errors.push(`${location}.evidenceRefs must not be empty`);
      for (const ref of method.evidenceRefs ?? [])
        if (!evidenceIds.has(ref))
          errors.push(`${location}.evidenceRefs contains unknown ${ref}`);
    } else if (!nonEmpty(method.reason)) {
      errors.push(`${location}.reason must explain non-applicability`);
    }
  }
  for (const id of byId.keys())
    if (!requiredMethods.includes(id))
      errors.push(`ui-review-ledger.methods contains unsupported ${id}`);

  if (scope.interactive !== false) {
    const emil = byId.get('emil-design-eng')?.method;
    for (const ref of emil?.evidenceRefs ?? []) {
      const row = evidence.find((item) => item.id === ref);
      if ((row?.inspection?.interactionChecks?.length ?? 0) === 0)
        errors.push(
          `emil-design-eng evidence ${ref} requires an interaction check`,
        );
    }
  }
  return { evidenceIds, scope };
}

async function validateComponents(
  projectRoot,
  provenance,
  evidenceIds,
  scope,
  errors,
) {
  if (!isRecord(provenance)) {
    errors.push('component-provenance must be an object');
    return;
  }
  if (provenance.schemaVersion !== '1.0.0')
    errors.push('component-provenance.schemaVersion must equal 1.0.0');
  if (!nonEmpty(provenance.framework))
    errors.push('component-provenance.framework is required');
  else if (
    nonEmpty(scope.framework) &&
    provenance.framework.toLowerCase() !== scope.framework.toLowerCase()
  )
    errors.push(
      'component-provenance.framework must match ui-review-ledger.scope.framework',
    );
  if (
    !isRecord(provenance.library) ||
    !nonEmpty(provenance.library.name) ||
    !nonEmpty(provenance.library.configurationSource)
  ) {
    errors.push(
      'component-provenance.library requires name and configurationSource',
    );
  } else {
    if (
      nonEmpty(scope.componentSystem) &&
      provenance.library.name.toLowerCase() !==
        scope.componentSystem.toLowerCase()
    ) {
      errors.push(
        'component-provenance.library.name must match ui-review-ledger.scope.componentSystem',
      );
    }
    const configurationPath = safeProjectPath(
      projectRoot,
      provenance.library.configurationSource,
      'component-provenance.library.configurationSource',
      errors,
    );
    if (configurationPath) {
      try {
        await fs.access(configurationPath);
      } catch (error) {
        errors.push(
          `component-provenance.library.configurationSource could not be read: ${error.message}`,
        );
      }
    }
  }
  const decisions = Array.isArray(provenance.decisions)
    ? provenance.decisions
    : [];
  if (decisions.length === 0)
    errors.push('component-provenance.decisions must not be empty');
  const ids = new Set();
  const resolutions = new Set([
    'existing',
    'official-registry',
    'composed-primitives',
    'custom-exception',
    'native-platform',
  ]);
  for (const [index, decision] of decisions.entries()) {
    const location = `component-provenance.decisions[${index}]`;
    if (!isRecord(decision) || !nonEmpty(decision.id)) {
      errors.push(`${location}.id is required`);
      continue;
    }
    if (ids.has(decision.id)) errors.push(`${location}.id is duplicated`);
    ids.add(decision.id);
    if (!nonEmpty(decision.need)) errors.push(`${location}.need is required`);
    if (!resolutions.has(decision.resolution))
      errors.push(`${location}.resolution is invalid`);
    if (
      !isRecord(decision.implementation) ||
      !nonEmpty(decision.implementation.path) ||
      !nonEmpty(decision.implementation.import) ||
      !Array.isArray(decision.implementation.primitives)
    ) {
      errors.push(
        `${location}.implementation requires path, import, and primitives`,
      );
    } else {
      const implementationPath = safeProjectPath(
        projectRoot,
        decision.implementation.path,
        `${location}.implementation.path`,
        errors,
      );
      if (implementationPath) {
        try {
          await fs.access(implementationPath);
        } catch (error) {
          errors.push(
            `${location}.implementation.path could not be read: ${error.message}`,
          );
        }
      }
    }
    if (
      !Array.isArray(decision.evidenceRefs) ||
      decision.evidenceRefs.length === 0
    )
      errors.push(`${location}.evidenceRefs must not be empty`);
    for (const ref of decision.evidenceRefs ?? [])
      if (!evidenceIds.has(ref))
        errors.push(`${location}.evidenceRefs contains unknown ${ref}`);

    const searchRequired = [
      'official-registry',
      'composed-primitives',
      'custom-exception',
    ].includes(decision.resolution);
    if (
      !isRecord(decision.search) ||
      !['not-needed', 'completed'].includes(decision.search.status)
    ) {
      errors.push(`${location}.search must record a valid status`);
    } else if (
      searchRequired &&
      (decision.search.status !== 'completed' ||
        !nonEmpty(decision.search.command) ||
        !nonEmpty(decision.search.result))
    ) {
      errors.push(
        `${location}.search must record the completed configured-library search`,
      );
    }
    if (
      decision.resolution === 'composed-primitives' &&
      decision.implementation?.primitives?.length === 0
    ) {
      errors.push(`${location} must name the official primitives composed`);
    }
    if (
      decision.resolution === 'custom-exception' &&
      (!isRecord(decision.exception) ||
        !nonEmpty(decision.exception.reason) ||
        !Array.isArray(decision.exception.rejectedCandidates) ||
        decision.exception.rejectedCandidates.length === 0)
    ) {
      errors.push(
        `${location}.exception must justify custom UI and rejected official candidates`,
      );
    }
  }
}

export async function validateUiReview({
  projectRoot,
  ledgerPath = '.designome/ui-review-ledger.json',
  componentsPath = '.designome/component-provenance.json',
}) {
  const resolvedProject = path.resolve(projectRoot);
  const errors = [];
  const ledgerAbsolute = safeProjectPath(
    resolvedProject,
    ledgerPath,
    'ledger path',
    errors,
  );
  const componentsAbsolute = safeProjectPath(
    resolvedProject,
    componentsPath,
    'components path',
    errors,
  );
  const ledger = ledgerAbsolute
    ? await readJson(ledgerAbsolute, 'ui-review-ledger', errors)
    : null;
  const provenance = componentsAbsolute
    ? await readJson(componentsAbsolute, 'component-provenance', errors)
    : null;
  const { evidenceIds, scope } = await validateLedger(
    resolvedProject,
    ledger,
    errors,
  );
  await validateComponents(
    resolvedProject,
    provenance,
    evidenceIds,
    scope,
    errors,
  );
  return {
    valid: errors.length === 0,
    schemaVersion: '1.0.0',
    projectRoot: resolvedProject,
    ledgerPath,
    componentsPath,
    errors,
  };
}

function parseArguments(argv) {
  const options = {
    projectRoot: process.cwd(),
    ledgerPath: '.designome/ui-review-ledger.json',
    componentsPath: '.designome/component-provenance.json',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help') return { help: true };
    const value = argv[index + 1];
    if (!value) throw new Error(`Missing value for ${argument}`);
    if (argument === '--project') options.projectRoot = value;
    else if (argument === '--ledger') options.ledgerPath = value;
    else if (argument === '--components') options.componentsPath = value;
    else throw new Error(`Unknown option ${argument}`);
    index += 1;
  }
  return options;
}

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  if (options.help) {
    console.log(
      'Usage: validate-ui-review.mjs [--project <path>] [--ledger <relative-path>] [--components <relative-path>]',
    );
    return;
  }
  const result = await validateUiReview(options);
  console.log(JSON.stringify(result, null, 2));
  if (!result.valid) process.exitCode = 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
