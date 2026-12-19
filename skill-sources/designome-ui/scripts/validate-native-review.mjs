#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import png from '#png-codec';

const nativeFrameworkPattern =
  /(?:react[ -]?native|expo|flutter|swiftui|uikit|jetpack[ -]?compose|android[ -]?views)/iu;
const platforms = new Set(['android', 'ios']);
const statuses = new Set([
  'complete',
  'repair-required',
  'target-validation-required',
]);
const targetKinds = new Set(['emulator', 'simulator', 'physical']);
const requiredCapabilities = new Set([
  'launch',
  'tap',
  'type',
  'screenshot',
  'accessibility-tree',
  'relaunch',
]);

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function arrayValue(value) {
  return Array.isArray(value) ? value : [];
}

function stringArray(value, location, errors, { nonEmptyArray = false } = {}) {
  if (!Array.isArray(value)) {
    errors.push(`${location} must be an array`);
    return [];
  }
  if (nonEmptyArray && value.length === 0)
    errors.push(`${location} must be a non-empty array`);
  const result = [];
  for (const [index, item] of value.entries()) {
    if (!nonEmpty(item))
      errors.push(`${location}[${index}] must be a non-empty string`);
    else result.push(item);
  }
  return result;
}

function uniqueArray(value, location, errors, options) {
  const result = stringArray(value, location, errors, options);
  if (new Set(result).size !== result.length)
    errors.push(`${location} must not contain duplicates`);
  return result;
}

function safeProjectPath(projectRoot, relativePath, location, errors) {
  if (!nonEmpty(relativePath)) {
    errors.push(`${location}.path must be a non-empty project-relative path`);
    return null;
  }
  if (path.isAbsolute(relativePath)) {
    errors.push(`${location}.path must be project-relative`);
    return null;
  }
  const resolved = path.resolve(projectRoot, relativePath);
  const relative = path.relative(projectRoot, resolved);
  if (
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    errors.push(`${location}.path escapes the project root`);
    return null;
  }
  return resolved;
}

async function verifyArtifact(
  projectRoot,
  artifact,
  location,
  errors,
  { image = false } = {},
) {
  if (!isRecord(artifact)) {
    errors.push(`${location} must reference an artifact`);
    return null;
  }
  const absolute = safeProjectPath(
    projectRoot,
    artifact.path,
    location,
    errors,
  );
  if (!absolute) return null;
  let bytes;
  try {
    bytes = await fs.readFile(absolute);
  } catch (error) {
    errors.push(`${location}.path could not be read: ${error.message}`);
    return null;
  }
  if (!/^[a-f0-9]{64}$/u.test(artifact.sha256 ?? ''))
    errors.push(`${location}.sha256 must be a lowercase SHA-256 digest`);
  else if (sha256(bytes) !== artifact.sha256)
    errors.push(`${location}.sha256 does not match ${artifact.path}`);
  if (image) {
    if (!/\.png$/iu.test(artifact.path))
      errors.push(`${location}.path must reference a PNG image`);
    else {
      try {
        png.read(bytes);
      } catch (error) {
        errors.push(
          `${location}.path is not a decodable PNG: ${error.message}`,
        );
      }
    }
  }
  return absolute;
}

export function nativeScope(scope) {
  return (
    arrayValue(scope?.nativePlatforms).length > 0 ||
    nativeFrameworkPattern.test(String(scope?.framework ?? ''))
  );
}

function validateMatrix(matrix, errors) {
  if (!isRecord(matrix)) {
    errors.push('native-validation.matrix must be an object');
    return {};
  }
  const themes = uniqueArray(
    matrix.themes,
    'native-validation.matrix.themes',
    errors,
    { nonEmptyArray: true },
  );
  const orientations = uniqueArray(
    matrix.orientations,
    'native-validation.matrix.orientations',
    errors,
    { nonEmptyArray: true },
  );
  for (const value of orientations)
    if (!['portrait', 'landscape'].includes(value))
      errors.push(`native-validation.matrix.orientations contains ${value}`);
  const fontScales = Array.isArray(matrix.fontScales) ? matrix.fontScales : [];
  if (!Array.isArray(matrix.fontScales) || fontScales.length === 0)
    errors.push(
      'native-validation.matrix.fontScales must be a non-empty array',
    );
  for (const [index, value] of fontScales.entries())
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 1)
      errors.push(
        `native-validation.matrix.fontScales[${index}] must be a number at least 1`,
      );
  if (new Set(fontScales).size !== fontScales.length)
    errors.push(
      'native-validation.matrix.fontScales must not contain duplicates',
    );
  for (const key of ['reducedMotion', 'softwareKeyboard']) {
    if (
      !Array.isArray(matrix[key]) ||
      matrix[key].length === 0 ||
      matrix[key].some((value) => typeof value !== 'boolean')
    )
      errors.push(
        `native-validation.matrix.${key} must be a non-empty boolean array`,
      );
  }
  if (typeof matrix.screenReader !== 'boolean')
    errors.push('native-validation.matrix.screenReader must be a boolean');
  return {
    themes,
    orientations,
    fontScales,
    reducedMotion: arrayValue(matrix.reducedMotion),
    softwareKeyboard: arrayValue(matrix.softwareKeyboard),
    screenReader: matrix.screenReader,
  };
}

function checkMatrixCoverage(matrix, scenarios, errors, suffix = '') {
  const dimensions = [
    ['themes', 'theme'],
    ['orientations', 'orientation'],
    ['fontScales', 'fontScale'],
    ['reducedMotion', 'reducedMotion'],
    ['softwareKeyboard', 'softwareKeyboard'],
  ];
  for (const [matrixKey, scenarioKey] of dimensions)
    for (const value of arrayValue(matrix[matrixKey]))
      if (!scenarios.some((scenario) => scenario[scenarioKey] === value))
        errors.push(
          `native-validation.scenarios do not cover ${matrixKey} value ${String(value)}${suffix}`,
        );
  if (
    matrix.screenReader === true &&
    !scenarios.some((scenario) => scenario.screenReader === true)
  )
    errors.push(
      `native-validation.scenarios must include a screen-reader scenario${suffix}`,
    );
}

export async function validateNativeReview({
  projectRoot,
  scope,
  ledgerPath = '.designome/native-validation.json',
  ledger: suppliedLedger,
}) {
  const resolvedProject = path.resolve(projectRoot ?? process.cwd());
  const errors = [];
  if (!nativeScope(scope))
    return {
      applicable: false,
      valid: true,
      qualityGatePassed: true,
      workflowStatus: 'complete',
      schemaVersion: '1.0.0',
      ledgerPath,
      errors,
    };

  let ledger = suppliedLedger;
  if (ledger === undefined) {
    const ledgerAbsolute = safeProjectPath(
      resolvedProject,
      ledgerPath,
      'native-validation ledger',
      errors,
    );
    if (ledgerAbsolute)
      try {
        ledger = JSON.parse(await fs.readFile(ledgerAbsolute, 'utf8'));
      } catch (error) {
        errors.push(`native-validation could not be read: ${error.message}`);
      }
  }
  if (!isRecord(ledger)) {
    errors.push('native-validation must be an object for a native scope');
    return {
      applicable: true,
      valid: false,
      qualityGatePassed: false,
      workflowStatus: 'incomplete',
      schemaVersion: '1.0.0',
      ledgerPath,
      errors,
    };
  }
  if (ledger.schemaVersion !== '1.0.0')
    errors.push('native-validation.schemaVersion must equal 1.0.0');
  if (!statuses.has(ledger.status))
    errors.push(
      'native-validation.status must be complete, repair-required, or target-validation-required',
    );
  if (!nonEmpty(ledger.framework))
    errors.push('native-validation.framework is required');

  const declaredPlatforms = uniqueArray(
    ledger.platforms,
    'native-validation.platforms',
    errors,
    { nonEmptyArray: true },
  );
  for (const platform of declaredPlatforms)
    if (!platforms.has(platform))
      errors.push(`native-validation.platforms contains ${platform}`);
  const scopedPlatforms = uniqueArray(
    scope?.nativePlatforms,
    'ui-review-ledger.scope.nativePlatforms',
    errors,
    { nonEmptyArray: true },
  );
  for (const platform of scopedPlatforms)
    if (!platforms.has(platform))
      errors.push(
        `ui-review-ledger.scope.nativePlatforms contains ${platform}`,
      );
  if (
    declaredPlatforms.length > 0 &&
    scopedPlatforms.length > 0 &&
    (declaredPlatforms.length !== scopedPlatforms.length ||
      declaredPlatforms.some((platform) => !scopedPlatforms.includes(platform)))
  )
    errors.push(
      'native-validation.platforms must match ui-review-ledger.scope.nativePlatforms',
    );

  if (!isRecord(ledger.capabilityDiscovery)) {
    errors.push('native-validation.capabilityDiscovery must be an object');
  } else {
    if (
      ledger.status !== 'target-validation-required' &&
      !nonEmpty(ledger.capabilityDiscovery.selectedFacility)
    )
      errors.push(
        'native-validation.capabilityDiscovery.selectedFacility is required',
      );
    if (!nonEmpty(ledger.capabilityDiscovery.reason))
      errors.push('native-validation.capabilityDiscovery.reason is required');
    await verifyArtifact(
      resolvedProject,
      ledger.capabilityDiscovery.artifact,
      'native-validation.capabilityDiscovery.artifact',
      errors,
    );
  }

  const matrix = validateMatrix(ledger.matrix, errors);
  const targetList = Array.isArray(ledger.targets) ? ledger.targets : [];
  const targets = new Map();
  if (!Array.isArray(ledger.targets))
    errors.push('native-validation.targets must be an array');
  for (const [index, target] of targetList.entries()) {
    const location = `native-validation.targets[${index}]`;
    if (!isRecord(target) || !nonEmpty(target.id)) {
      errors.push(`${location}.id is required`);
      continue;
    }
    if (targets.has(target.id)) errors.push(`${location}.id is duplicated`);
    targets.set(target.id, target);
    if (!platforms.has(target.platform))
      errors.push(`${location}.platform must be android or ios`);
    if (!declaredPlatforms.includes(target.platform))
      errors.push(`${location}.platform is not declared by the ledger`);
    if (!targetKinds.has(target.kind))
      errors.push(`${location}.kind must be emulator, simulator, or physical`);
    for (const field of ['name', 'osVersion', 'navigationMode', 'facility'])
      if (!nonEmpty(target[field]))
        errors.push(`${location}.${field} is required`);
    if (!nonEmpty(target.screenReader))
      errors.push(`${location}.screenReader is required`);
    if (
      !isRecord(target.resolution) ||
      !Number.isInteger(target.resolution.width) ||
      target.resolution.width < 1 ||
      !Number.isInteger(target.resolution.height) ||
      target.resolution.height < 1
    )
      errors.push(`${location}.resolution must contain positive dimensions`);
    if (typeof target.density !== 'number' || target.density <= 0)
      errors.push(`${location}.density must be positive`);
    if (typeof target.fontScale !== 'number' || target.fontScale < 1)
      errors.push(`${location}.fontScale must be at least 1`);
    const capabilities = new Set(
      uniqueArray(target.capabilities, `${location}.capabilities`, errors, {
        nonEmptyArray: true,
      }),
    );
    for (const capability of requiredCapabilities)
      if (!capabilities.has(capability))
        errors.push(`${location}.capabilities is missing ${capability}`);
  }

  const scenarioList = Array.isArray(ledger.scenarios) ? ledger.scenarios : [];
  if (!Array.isArray(ledger.scenarios))
    errors.push('native-validation.scenarios must be an array');
  const scenarios = [];
  const scenarioIds = new Set();
  for (const [index, scenario] of scenarioList.entries()) {
    const location = `native-validation.scenarios[${index}]`;
    if (!isRecord(scenario) || !nonEmpty(scenario.id)) {
      errors.push(`${location}.id is required`);
      continue;
    }
    if (scenarioIds.has(scenario.id))
      errors.push(`${location}.id is duplicated`);
    scenarioIds.add(scenario.id);
    scenarios.push(scenario);
    const target = targets.get(scenario.targetRef);
    if (!target) errors.push(`${location}.targetRef is unknown`);
    for (const field of ['screen', 'state', 'theme', 'orientation'])
      if (!nonEmpty(scenario[field]))
        errors.push(`${location}.${field} is required`);
    stringArray(scenario.flowRefs, `${location}.flowRefs`, errors, {
      nonEmptyArray: true,
    });
    stringArray(scenario.actions, `${location}.actions`, errors, {
      nonEmptyArray: true,
    });
    stringArray(scenario.assertions, `${location}.assertions`, errors, {
      nonEmptyArray: true,
    });
    stringArray(scenario.limitations, `${location}.limitations`, errors);
    if (!['passed', 'failed'].includes(scenario.result))
      errors.push(`${location}.result must be passed or failed`);
    if (typeof scenario.fontScale !== 'number' || scenario.fontScale < 1)
      errors.push(`${location}.fontScale must be at least 1`);
    for (const key of ['reducedMotion', 'softwareKeyboard', 'screenReader'])
      if (typeof scenario[key] !== 'boolean')
        errors.push(`${location}.${key} must be a boolean`);
    await verifyArtifact(
      resolvedProject,
      scenario.screenshot,
      `${location}.screenshot`,
      errors,
      { image: true },
    );
    await verifyArtifact(
      resolvedProject,
      scenario.accessibilityTree,
      `${location}.accessibilityTree`,
      errors,
    );
  }
  stringArray(ledger.limitations, 'native-validation.limitations', errors);

  if (ledger.status === 'target-validation-required') {
    if (targetList.length > 0 || scenarioList.length > 0)
      errors.push(
        'target-validation-required must not claim opened targets or scenarios',
      );
    if (arrayValue(ledger.limitations).length === 0)
      errors.push(
        'target-validation-required must state the unverified native limitations',
      );
  } else {
    if (targetList.length === 0)
      errors.push('native-validation.targets must not be empty');
    if (scenarioList.length === 0)
      errors.push('native-validation.scenarios must not be empty');
    for (const platform of declaredPlatforms)
      if (![...targets.values()].some((target) => target.platform === platform))
        errors.push(`native-validation.targets do not cover ${platform}`);
    const passed = scenarios.filter((scenario) => scenario.result === 'passed');
    const coverageScenarios =
      ledger.status === 'repair-required' ? scenarios : passed;
    for (const platform of declaredPlatforms) {
      const targetIds = new Set(
        [...targets]
          .filter(([, target]) => target.platform === platform)
          .map(([id]) => id),
      );
      const platformScenarios = coverageScenarios.filter((scenario) =>
        targetIds.has(scenario.targetRef),
      );
      for (const screen of arrayValue(scope?.screens))
        if (!platformScenarios.some((scenario) => scenario.screen === screen))
          errors.push(
            `native-validation does not cover screen ${screen} on ${platform}`,
          );
      for (const flow of arrayValue(scope?.flows))
        if (
          !platformScenarios.some((scenario) =>
            scenario.flowRefs?.includes(flow),
          )
        )
          errors.push(
            `native-validation does not cover flow ${flow} on ${platform}`,
          );
      for (const state of arrayValue(scope?.states))
        if (!platformScenarios.some((scenario) => scenario.state === state))
          errors.push(
            `native-validation does not cover state ${state} on ${platform}`,
          );
      checkMatrixCoverage(matrix, platformScenarios, errors, ` on ${platform}`);
    }
  }
  const failed = scenarios.filter((scenario) => scenario.result === 'failed');
  if (ledger.status === 'complete' && failed.length > 0)
    errors.push(
      'native-validation complete status cannot contain failed scenarios',
    );
  if (ledger.status === 'repair-required' && failed.length === 0)
    errors.push('native-validation repair-required needs a failed scenario');

  const valid = errors.length === 0;
  const workflowStatus =
    ledger.status === 'complete'
      ? 'complete'
      : ledger.status === 'repair-required'
        ? 'repair-required'
        : 'incomplete';
  return {
    applicable: true,
    valid,
    qualityGatePassed: valid && workflowStatus === 'complete',
    workflowStatus,
    schemaVersion: '1.0.0',
    projectRoot: resolvedProject,
    ledgerPath,
    errors,
  };
}

function parseArguments(argv) {
  const options = {
    projectRoot: process.cwd(),
    ledgerPath: '.designome/native-validation.json',
    uiLedgerPath: '.designome/ui-review-ledger.json',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help') return { help: true };
    const value = argv[index + 1];
    if (!value) throw new Error(`Missing value for ${argument}`);
    if (argument === '--project') options.projectRoot = value;
    else if (argument === '--ledger') options.ledgerPath = value;
    else if (argument === '--ui-ledger') options.uiLedgerPath = value;
    else throw new Error(`Unknown option ${argument}`);
    index += 1;
  }
  return options;
}

export async function main() {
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
      'Usage: validate-native-review.mjs [--project <path>] [--ledger <relative-path>] [--ui-ledger <relative-path>]',
    );
    return;
  }
  let scope;
  try {
    const uiLedger = JSON.parse(
      await fs.readFile(
        path.resolve(options.projectRoot, options.uiLedgerPath),
        'utf8',
      ),
    );
    scope = uiLedger.scope;
  } catch (error) {
    console.error(`Could not read UI review scope: ${error.message}`);
    process.exitCode = 2;
    return;
  }
  const result = await validateNativeReview({ ...options, scope });
  console.log(JSON.stringify(result, null, 2));
  if (!result.valid) process.exitCode = 1;
  else if (result.workflowStatus === 'repair-required') process.exitCode = 3;
  else if (!result.qualityGatePassed) process.exitCode = 1;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
