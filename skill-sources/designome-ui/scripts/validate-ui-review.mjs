#!/usr/bin/env node

import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { uiReviewContractVersion, validateUiPlan } from './plan-ui.mjs';

import {
  nativeScope,
  validateNativeReview,
} from './validate-native-review.mjs';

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

const defaultProcedureRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);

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
  'learn-taste',
  'checklist-design',
]);

const applicationDispositions = new Set([
  'changed',
  'verified-no-change',
  'not-applicable',
]);

const comparisonDimensions = [
  'composition',
  'product-intelligence',
  'visual-finish',
  'usability',
  'robustness',
];

const standaloneDimensionVerdicts = new Set([
  'excellent',
  'repair-required',
  'incomplete',
]);

const standaloneVerdicts = new Set(['passes', 'repair-required', 'incomplete']);

const referenceConfidenceLevels = new Set(['constrained', 'moderate', 'rich']);

const remediationKinds = new Set([
  'local-repair',
  'structural-rework',
  'verification-gap',
]);

const remediationStatuses = new Set(['pending', 'unresolved-after-attempt']);

const allowedFacilities = new Set([
  'built-in-browser',
  'playwright',
  'equivalent-browser',
  'host-device',
  'maestro',
  'detox',
  'appium',
  'platform-automation',
]);

const nativeFacilities = new Set([
  'host-device',
  'maestro',
  'detox',
  'appium',
  'platform-automation',
]);

const cardinalityRegimes = [
  'empty',
  'single',
  'few',
  'typical',
  'many',
  'extreme',
];

const brandLockupStatuses = new Set([
  'single-line',
  'functional-secondary-line',
  'not-applicable',
]);

const functionalIdentityRoles = new Set([
  'workspace',
  'organization',
  'environment',
  'account',
]);

const inventoryRelativePath = 'references/method-inventory.json';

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
  if (
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    errors.push(`${location} escapes the project root`);
    return null;
  }
  return resolved;
}

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes)
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function decodePng(bytes) {
  if (bytes.length < 8 || !bytes.subarray(0, 8).equals(pngSignature))
    throw new Error('missing PNG signature');
  let offset = 8;
  let header = null;
  let sawEnd = false;
  const compressed = [];
  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw new Error('truncated PNG chunk');
    const length = bytes.readUInt32BE(offset);
    const typeStart = offset + 4;
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const chunkEnd = dataEnd + 4;
    if (chunkEnd > bytes.length) throw new Error('truncated PNG chunk data');
    const type = bytes.subarray(typeStart, dataStart).toString('ascii');
    const expectedCrc = bytes.readUInt32BE(dataEnd);
    const actualCrc = crc32(bytes.subarray(typeStart, dataEnd));
    if (actualCrc !== expectedCrc) throw new Error(`invalid ${type} CRC`);
    const data = bytes.subarray(dataStart, dataEnd);
    if (type === 'IHDR') {
      if (header || length !== 13 || offset !== 8)
        throw new Error('invalid IHDR chunk');
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        compression: data[10],
        filter: data[11],
        interlace: data[12],
      };
    } else if (type === 'IDAT') compressed.push(data);
    else if (type === 'IEND') {
      if (length !== 0) throw new Error('invalid IEND chunk');
      sawEnd = true;
      offset = chunkEnd;
      break;
    }
    offset = chunkEnd;
  }
  if (!header || !sawEnd || compressed.length === 0)
    throw new Error('PNG is missing IHDR, IDAT, or IEND');
  if (offset !== bytes.length) throw new Error('unexpected data after IEND');
  if (header.width < 1 || header.height < 1)
    throw new Error('PNG dimensions must be positive');
  if (header.compression !== 0 || header.filter !== 0 || header.interlace !== 0)
    throw new Error('unsupported PNG compression, filter, or interlace mode');
  const allowedDepths = {
    0: new Set([1, 2, 4, 8, 16]),
    2: new Set([8, 16]),
    3: new Set([1, 2, 4, 8]),
    4: new Set([8, 16]),
    6: new Set([8, 16]),
  };
  if (!allowedDepths[header.colorType]?.has(header.bitDepth))
    throw new Error('unsupported PNG color type or bit depth');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[header.colorType];
  const rowBytes = Math.ceil((header.width * channels * header.bitDepth) / 8);
  const expectedLength = (rowBytes + 1) * header.height;
  if (!Number.isSafeInteger(expectedLength) || expectedLength > 100_000_000)
    throw new Error('PNG decoded size exceeds the evidence limit');
  let decoded;
  try {
    decoded = inflateSync(Buffer.concat(compressed), {
      maxOutputLength: expectedLength,
    });
  } catch (error) {
    throw new Error(`PNG image data could not be decoded: ${error.message}`);
  }
  if (decoded.length !== expectedLength)
    throw new Error('PNG decoded data length does not match its dimensions');
  for (let row = 0; row < header.height; row += 1) {
    const filter = decoded[row * (rowBytes + 1)];
    if (filter > 4) throw new Error(`invalid PNG row filter ${filter}`);
  }
}

async function readJson(filePath, location, errors) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    errors.push(`${location} could not be read: ${error.message}`);
    return null;
  }
}

async function verifyTextRecord(
  root,
  record,
  location,
  errors,
  { requireCompleteRead = false } = {},
) {
  if (!isRecord(record)) {
    errors.push(`${location} must be an object`);
    return null;
  }
  const absolute = safeProjectPath(
    root,
    record.path,
    `${location}.path`,
    errors,
  );
  if (!absolute) return null;
  let bytes;
  let canonicalPath;
  try {
    const [canonicalRoot, resolvedPath] = await Promise.all([
      fs.realpath(root),
      fs.realpath(absolute),
    ]);
    const relative = path.relative(canonicalRoot, resolvedPath);
    if (
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      errors.push(`${location}.path resolves outside its authorized root`);
      return null;
    }
    canonicalPath = resolvedPath;
    bytes = await fs.readFile(canonicalPath);
  } catch (error) {
    errors.push(`${location}.path could not be read: ${error.message}`);
    return null;
  }
  const text = bytes.toString('utf8');
  const actualHash = sha256(bytes);
  const actualLines = lineCount(text);
  if (actualLines < 1) errors.push(`${location}.path must not be empty`);
  if (record.sha256 !== actualHash)
    errors.push(`${location}.sha256 does not match ${record.path}`);
  if (record.lineCount !== actualLines)
    errors.push(`${location}.lineCount must equal ${actualLines}`);
  if (requireCompleteRead) {
    if (record.readStatus !== 'complete')
      errors.push(`${location}.readStatus must equal complete`);
    if (record.readLineCount !== actualLines)
      errors.push(`${location}.readLineCount must equal ${actualLines}`);
  }
  return { absolute, canonicalPath, actualHash, actualLines, text };
}

async function verifyInventoryFile(procedureRoot, file, location, errors) {
  return verifyTextRecord(procedureRoot, file, location, errors);
}

export async function validateMethodInventory({
  procedureRoot = defaultProcedureRoot,
} = {}) {
  const resolvedProcedureRoot = path.resolve(procedureRoot);
  const errors = [];
  const inventoryPath = path.join(resolvedProcedureRoot, inventoryRelativePath);
  const inventory = await readJson(inventoryPath, 'method inventory', errors);
  const byId = new Map();
  if (!isRecord(inventory)) {
    return { valid: false, errors, inventory: null, byId };
  }
  if (inventory.schemaVersion !== '1.0.0')
    errors.push('method inventory schemaVersion must equal 1.0.0');
  const methods = Array.isArray(inventory.methods) ? inventory.methods : [];
  if (!Array.isArray(inventory.methods))
    errors.push('method inventory methods must be an array');
  for (const [index, method] of methods.entries()) {
    const location = `method inventory methods[${index}]`;
    if (!isRecord(method) || !requiredMethods.includes(method.id)) {
      errors.push(`${location}.id must name a supported UI method`);
      continue;
    }
    if (byId.has(method.id)) errors.push(`${location}.id is duplicated`);
    byId.set(method.id, method);
    if (!['bundled-full', 'portable-fallback'].includes(method.distribution))
      errors.push(`${location}.distribution is invalid`);
    if (!nonEmpty(method.entrypoint))
      errors.push(`${location}.entrypoint is required`);
    if (!nonEmpty(method.portableFallback))
      errors.push(`${location}.portableFallback is required`);
    if (
      !isRecord(method.source) ||
      !nonEmpty(method.source.repository) ||
      !/^[a-f0-9]{40}$/u.test(method.source.commit ?? '') ||
      !nonEmpty(method.source.sourceUrl) ||
      !nonEmpty(method.source.license) ||
      !nonEmpty(method.source.licensePath)
    ) {
      errors.push(
        `${location}.source must declare repository, commit, sourceUrl, license, and licensePath`,
      );
    }
    for (const [field, value] of [
      ['licensePath', method.source?.licensePath],
      ['licenseDeclarationPath', method.source?.licenseDeclarationPath],
      ['portableFallback', method.portableFallback],
    ]) {
      if (!nonEmpty(value)) continue;
      const absolute = safeProjectPath(
        resolvedProcedureRoot,
        value,
        `${location}.${field}`,
        errors,
      );
      if (absolute) {
        try {
          await fs.access(absolute);
        } catch (error) {
          errors.push(
            `${location}.${field} could not be read: ${error.message}`,
          );
        }
      }
    }
    const requiredFiles = Array.isArray(method.requiredFiles)
      ? method.requiredFiles
      : [];
    const routedFiles = Array.isArray(method.routedFiles)
      ? method.routedFiles
      : [];
    if (requiredFiles.length === 0)
      errors.push(`${location}.requiredFiles must not be empty`);
    const paths = new Set();
    for (const [collection, files] of [
      ['requiredFiles', requiredFiles],
      ['routedFiles', routedFiles],
    ]) {
      for (const [fileIndex, file] of files.entries()) {
        const fileLocation = `${location}.${collection}[${fileIndex}]`;
        if (isRecord(file) && paths.has(file.path))
          errors.push(`${fileLocation}.path is duplicated`);
        if (isRecord(file)) paths.add(file.path);
        await verifyInventoryFile(
          resolvedProcedureRoot,
          file,
          fileLocation,
          errors,
        );
      }
    }
    if (!requiredFiles.some((file) => file?.path === method.entrypoint))
      errors.push(`${location}.entrypoint must be a required file`);
  }
  for (const methodId of requiredMethods)
    if (!byId.has(methodId))
      errors.push(`method inventory is missing ${methodId}`);
  for (const methodId of byId.keys())
    if (!requiredMethods.includes(methodId))
      errors.push(`method inventory contains unsupported ${methodId}`);
  return {
    valid: errors.length === 0,
    errors,
    inventory,
    byId,
  };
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
    return null;
  }
  const absolute = safeProjectPath(
    projectRoot,
    artifact.path,
    `${location}.path`,
    errors,
  );
  if (!absolute) return null;
  let canonicalPath;
  try {
    const [canonicalRoot, canonicalArtifact] = await Promise.all([
      fs.realpath(projectRoot),
      fs.realpath(absolute),
    ]);
    const relative = path.relative(canonicalRoot, canonicalArtifact);
    if (
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      errors.push(`${location}.path resolves outside the project root`);
      return null;
    }
    canonicalPath = canonicalArtifact;
  } catch (error) {
    errors.push(`${location}.path could not be resolved: ${error.message}`);
    return null;
  }
  let bytes;
  try {
    bytes = await fs.readFile(absolute);
  } catch (error) {
    errors.push(`${location}.path could not be read: ${error.message}`);
    return null;
  }
  if (!/^[a-f0-9]{64}$/u.test(artifact.sha256 ?? '')) {
    errors.push(`${location}.sha256 must be a lowercase SHA-256 digest`);
  } else if (sha256(bytes) !== artifact.sha256) {
    errors.push(`${location}.sha256 does not match ${artifact.path}`);
  }
  if (requireImage) {
    if (!/\.png$/iu.test(artifact.path))
      errors.push(`${location}.path must reference a PNG rendered image`);
    else {
      try {
        decodePng(bytes);
      } catch (error) {
        errors.push(
          `${location}.path is not a decodable PNG: ${error.message}`,
        );
      }
    }
  }
  return { canonicalPath };
}

function methodShouldApply(id, scope) {
  if (alwaysApplicable.has(id)) return true;
  if (id === 'emil-design-eng') return scope.interactive !== false;
  if (id === 'review-animations') return scope.motionPresent === true;
  if (id === 'mobile-native')
    return scope.mobileFacing === true && !nativeScope(scope);
  if (id === 'shadcn')
    return String(scope.componentSystem ?? '').toLowerCase() === 'shadcn';
  if (id === 'react-best-practices')
    return ['react', 'next', 'next.js'].includes(
      String(scope.framework ?? '').toLowerCase(),
    );
  return false;
}

async function validateSource(
  projectRoot,
  procedureRoot,
  methodInventory,
  methodId,
  source,
  externalProcedures,
  location,
  errors,
) {
  if (!isRecord(source)) {
    errors.push(`${location} is required for an applicable method`);
    return;
  }
  if (!['bundled-full', 'portable-fallback', 'external'].includes(source.kind))
    errors.push(
      `${location}.kind must equal bundled-full, portable-fallback, or external`,
    );
  const inventory = methodInventory.get(methodId);
  if (!inventory) {
    errors.push(`${location} has no method inventory entry for ${methodId}`);
    return;
  }
  if (source.kind === 'bundled-full') {
    if (inventory.distribution !== 'bundled-full')
      errors.push(`${location}.kind is not authorized by the method inventory`);
    if (
      source.version !== inventory.source.commit ||
      source.sourceUrl !== inventory.source.sourceUrl ||
      source.license !== inventory.source.license
    ) {
      errors.push(
        `${location} must match the bundled method version, sourceUrl, and license`,
      );
    }
    const files = Array.isArray(source.files) ? source.files : [];
    if (!Array.isArray(source.files))
      errors.push(`${location}.files must be an array`);
    const actualByPath = new Map();
    for (const [index, file] of files.entries()) {
      const fileLocation = `${location}.files[${index}]`;
      if (isRecord(file) && actualByPath.has(file.path))
        errors.push(`${fileLocation}.path is duplicated`);
      if (isRecord(file)) actualByPath.set(file.path, file);
    }
    for (const [index, expected] of inventory.requiredFiles.entries()) {
      const expectedAbsolute = await fs.realpath(
        path.resolve(procedureRoot, expected.path),
      );
      const record = files[index];
      const fileLocation = `${location}.files[${index}]`;
      const verified = await verifyTextRecord(
        projectRoot,
        record,
        fileLocation,
        errors,
        { requireCompleteRead: true },
      );
      if (verified && verified.canonicalPath !== expectedAbsolute)
        errors.push(
          `${fileLocation}.path must reference the bundled ${expected.path} source for ${methodId}`,
        );
      if (
        isRecord(record) &&
        (record.sha256 !== expected.sha256 ||
          record.lineCount !== expected.lineCount)
      )
        errors.push(`${fileLocation} must match the method inventory`);
    }
    if (files.length !== inventory.requiredFiles.length)
      errors.push(
        `${location}.files must contain every required bundled source exactly once`,
      );
    const selectedFiles = Array.isArray(source.selectedFiles)
      ? source.selectedFiles
      : [];
    if (
      source.selectedFiles !== undefined &&
      !Array.isArray(source.selectedFiles)
    )
      errors.push(`${location}.selectedFiles must be an array`);
    const routedByCanonicalPath = new Map();
    for (const routed of inventory.routedFiles) {
      routedByCanonicalPath.set(
        await fs.realpath(path.resolve(procedureRoot, routed.path)),
        routed,
      );
    }
    const selectedPaths = new Set();
    for (const [index, selected] of selectedFiles.entries()) {
      const selectedLocation = `${location}.selectedFiles[${index}]`;
      const verified = await verifyTextRecord(
        projectRoot,
        selected,
        selectedLocation,
        errors,
        { requireCompleteRead: true },
      );
      if (!verified) continue;
      if (selectedPaths.has(verified.canonicalPath))
        errors.push(`${selectedLocation}.path is duplicated`);
      selectedPaths.add(verified.canonicalPath);
      const routed = routedByCanonicalPath.get(verified.canonicalPath);
      if (!routed)
        errors.push(`${selectedLocation}.path is not a routed inventory file`);
      else if (
        selected.sha256 !== routed.sha256 ||
        selected.lineCount !== routed.lineCount
      )
        errors.push(`${selectedLocation} must match the method inventory`);
      if (!nonEmpty(selected.reason))
        errors.push(`${selectedLocation}.reason is required`);
    }
    if (methodId === 'checklist-design' && selectedFiles.length === 0)
      errors.push(
        `${location}.selectedFiles must include every Checklist Design checklist used for this scope`,
      );
  } else if (source.kind === 'portable-fallback') {
    if (inventory.distribution !== 'portable-fallback')
      errors.push(
        `${location}.kind is forbidden while a redistributable full source is bundled`,
      );
    if (!nonEmpty(source.fallbackReason))
      errors.push(`${location}.fallbackReason is required`);
    const expectedPath = await fs.realpath(
      path.resolve(procedureRoot, inventory.portableFallback),
    );
    const verified = await verifyTextRecord(
      projectRoot,
      source,
      location,
      errors,
      { requireCompleteRead: true },
    );
    if (verified && verified.canonicalPath !== expectedPath)
      errors.push(
        `${location}.path must reference ${inventory.portableFallback}`,
      );
  } else if (source.kind === 'external') {
    const verified = await verifyTextRecord(
      projectRoot,
      source,
      location,
      errors,
      { requireCompleteRead: true },
    );
    if (!verified) return;
    const { actualHash, actualLines, text } = verified;
    const match = externalProcedures.find(
      (entry) =>
        isRecord(entry) &&
        entry.methodId === methodId &&
        entry.path === source.path,
    );
    if (!match) {
      errors.push(
        `${location} must match an entry in ui-review-ledger.externalProcedures`,
      );
    } else {
      if (
        match.sha256 !== actualHash ||
        match.lineCount !== actualLines ||
        !nonEmpty(match.version) ||
        !nonEmpty(match.sourceUrl) ||
        !nonEmpty(match.license) ||
        match.authorization !== 'project-configured'
      ) {
        errors.push(
          `${location} external inventory entry must match the file and declare version, sourceUrl, license, and project-configured authorization`,
        );
      }
      const frontmatter = text.match(
        /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u,
      )?.[1];
      const declaredName = frontmatter?.match(
        /^name:\s*["']?([^"'\r\n]+)["']?\s*$/mu,
      )?.[1];
      if (declaredName?.trim() !== methodId)
        errors.push(
          `${location}.path external procedure frontmatter must declare name: ${methodId}`,
        );
    }
  }
}

const normalizedText = (value) =>
  String(value ?? '')
    .replace(/\s+/gu, ' ')
    .trim();

const normalizedFindingTokens = (value) =>
  new Set(
    normalizedText(value)
      .toLocaleLowerCase('en-US')
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((token) => token.length >= 4) ?? [],
  );

function findingReuseRatio(left, right) {
  const leftTokens = normalizedFindingTokens(left);
  const rightTokens = normalizedFindingTokens(right);
  if (leftTokens.size < 6 || rightTokens.size < 6) return 0;
  let shared = 0;
  for (const token of leftTokens) if (rightTokens.has(token)) shared += 1;
  return shared / Math.min(leftTokens.size, rightTokens.size);
}

function methodSourcePaths(source) {
  if (!isRecord(source)) return [];
  if (source.kind === 'bundled-full')
    return [...arrayValue(source.files), ...arrayValue(source.selectedFiles)]
      .map((file) => file?.path)
      .filter(nonEmpty);
  return nonEmpty(source.path) ? [source.path] : [];
}

async function validateMethodApplications({
  projectRoot,
  method,
  scope,
  evidenceById,
  location,
  errors,
}) {
  const applications = Array.isArray(method.applications)
    ? method.applications
    : [];
  if (!Array.isArray(method.applications) || applications.length === 0) {
    errors.push(`${location}.applications must be a non-empty array`);
    return;
  }
  const sourcePaths = [...new Set(methodSourcePaths(method.source))];
  const allowedPaths = new Set(sourcePaths);
  const covered = new Set();
  const sourceCache = new Map();
  const renderedFindings = [];

  for (const [index, application] of applications.entries()) {
    const applicationLocation = `${location}.applications[${index}]`;
    if (!isRecord(application)) {
      errors.push(`${applicationLocation} must be an object`);
      continue;
    }
    if (!scope.screens.includes(application.screen))
      errors.push(`${applicationLocation}.screen must name a scoped screen`);
    if (!applicationDispositions.has(application.disposition))
      errors.push(`${applicationLocation}.disposition is invalid`);
    if (!nonEmpty(application.decision))
      errors.push(`${applicationLocation}.decision is required`);

    const sourceRef = application.sourceRef;
    if (
      !isRecord(sourceRef) ||
      !nonEmpty(sourceRef.path) ||
      !Number.isInteger(sourceRef.lineStart) ||
      !Number.isInteger(sourceRef.lineEnd) ||
      sourceRef.lineStart < 1 ||
      sourceRef.lineEnd < sourceRef.lineStart ||
      !nonEmpty(sourceRef.quote)
    ) {
      errors.push(
        `${applicationLocation}.sourceRef requires an inventoried path, positive line range, and exact quote`,
      );
    } else if (!allowedPaths.has(sourceRef.path)) {
      errors.push(
        `${applicationLocation}.sourceRef.path must reference a source file read for this method`,
      );
    } else {
      let sourceText = sourceCache.get(sourceRef.path);
      if (sourceText === undefined) {
        const absolute = safeProjectPath(
          projectRoot,
          sourceRef.path,
          `${applicationLocation}.sourceRef.path`,
          errors,
        );
        try {
          sourceText = absolute ? await fs.readFile(absolute, 'utf8') : null;
        } catch (error) {
          errors.push(
            `${applicationLocation}.sourceRef.path could not be read: ${error.message}`,
          );
          sourceText = null;
        }
        sourceCache.set(sourceRef.path, sourceText);
      }
      if (sourceText !== null) {
        const lines = sourceText.split(/\r?\n/u);
        if (sourceRef.lineEnd > lineCount(sourceText))
          errors.push(
            `${applicationLocation}.sourceRef.lineEnd exceeds the source line count`,
          );
        else {
          const cited = lines
            .slice(sourceRef.lineStart - 1, sourceRef.lineEnd)
            .join('\n');
          if (!normalizedText(cited).includes(normalizedText(sourceRef.quote)))
            errors.push(
              `${applicationLocation}.sourceRef.quote is not present in the cited line range`,
            );
        }
      }
      covered.add(`${application.screen}\0${sourceRef.path}`);
    }

    if (application.disposition === 'not-applicable') {
      if (
        !nonEmpty(application.reason) ||
        normalizedText(application.reason).length < 20 ||
        /^(?:n\/?a|none|not applicable)$/iu.test(
          normalizedText(application.reason),
        )
      )
        errors.push(
          `${applicationLocation}.reason must explain concrete screen-level non-applicability`,
        );
    } else {
      const renderedFinding = normalizedText(application.renderedFinding);
      if (renderedFinding.length < 40)
        errors.push(
          `${applicationLocation}.renderedFinding must record a concrete screen-specific rendered observation of at least 40 characters`,
        );
      const requirementEffect = normalizedText(application.requirementEffect);
      if (requirementEffect.length < 30)
        errors.push(
          `${applicationLocation}.requirementEffect must explain how the cited requirement changes or validates this screen`,
        );
      if (renderedFinding.length >= 40) {
        for (const prior of renderedFindings) {
          if (
            prior.screen !== application.screen &&
            findingReuseRatio(prior.finding, renderedFinding) >= 0.8
          ) {
            errors.push(
              `${applicationLocation}.renderedFinding substantially reuses proof from ${prior.screen}; record a screen-specific observation instead of a template`,
            );
            break;
          }
        }
        renderedFindings.push({
          screen: application.screen,
          finding: renderedFinding,
        });
      }
      if (
        application.disposition === 'verified-no-change' &&
        normalizedText(application.noChangeReason).length < 40
      )
        errors.push(
          `${applicationLocation}.noChangeReason must justify with concrete rendered evidence why no correction was necessary`,
        );
      const refs = stringArray(
        application.evidenceRefs,
        `${applicationLocation}.evidenceRefs`,
        errors,
        { nonEmptyArray: true },
      );
      for (const ref of refs) {
        const evidence = evidenceById.get(ref);
        if (!evidence)
          errors.push(
            `${applicationLocation}.evidenceRefs contains unknown ${ref}`,
          );
        else if (evidence.screen !== application.screen)
          errors.push(
            `${applicationLocation}.evidenceRefs must cover ${application.screen}`,
          );
      }
    }

    const implementationRefs = stringArray(
      application.implementationRefs ?? [],
      `${applicationLocation}.implementationRefs`,
      errors,
      { nonEmptyArray: application.disposition === 'changed' },
    );
    for (const [refIndex, ref] of implementationRefs.entries()) {
      const absolute = safeProjectPath(
        projectRoot,
        ref,
        `${applicationLocation}.implementationRefs[${refIndex}]`,
        errors,
      );
      if (!absolute) continue;
      try {
        await fs.access(absolute);
      } catch (error) {
        errors.push(
          `${applicationLocation}.implementationRefs[${refIndex}] could not be read: ${error.message}`,
        );
      }
    }
  }

  for (const screen of scope.screens)
    for (const sourcePath of sourcePaths)
      if (!covered.has(`${screen}\0${sourcePath}`))
        errors.push(
          `${location}.applications does not apply source ${sourcePath} to screen ${screen}`,
        );
}

async function validateTasteLedger(
  projectRoot,
  taste,
  evidenceIds,
  scope,
  errors,
) {
  if (!isRecord(taste)) {
    errors.push('taste-ledger must be an object');
    return;
  }
  if (taste.schemaVersion !== '1.0.0')
    errors.push('taste-ledger.schemaVersion must equal 1.0.0');
  const review = taste.conversationReview;
  if (
    !isRecord(review) ||
    review.status !== 'complete' ||
    typeof review.confirmedCorrectionsPresent !== 'boolean' ||
    !nonEmpty(review.summary)
  )
    errors.push(
      'taste-ledger.conversationReview requires complete status, a correction boolean, and summary',
    );
  const corrections = Array.isArray(taste.corrections) ? taste.corrections : [];
  if (!Array.isArray(taste.corrections))
    errors.push('taste-ledger.corrections must be an array');
  if (review?.confirmedCorrectionsPresent === true && corrections.length === 0)
    errors.push(
      'taste-ledger.corrections must record every confirmed correction',
    );
  if (review?.confirmedCorrectionsPresent === false && corrections.length > 0)
    errors.push(
      'taste-ledger.corrections must be empty when no correction was confirmed',
    );
  if (
    typeof scope.userCorrectionsPresent === 'boolean' &&
    typeof review?.confirmedCorrectionsPresent === 'boolean' &&
    scope.userCorrectionsPresent !== review.confirmedCorrectionsPresent
  )
    errors.push(
      'taste-ledger confirmation status must match ui-review-ledger.scope.userCorrectionsPresent',
    );

  const correctionIds = new Set();
  for (const [index, correction] of corrections.entries()) {
    const location = `taste-ledger.corrections[${index}]`;
    if (!isRecord(correction) || !nonEmpty(correction.id)) {
      errors.push(`${location}.id is required`);
      continue;
    }
    if (correctionIds.has(correction.id))
      errors.push(`${location}.id is duplicated`);
    correctionIds.add(correction.id);
    if (
      !isRecord(correction.source) ||
      !['user-quote', 'user-edit', 'user-confirmation'].includes(
        correction.source.kind,
      ) ||
      !nonEmpty(correction.source.text) ||
      !nonEmpty(correction.source.reference)
    )
      errors.push(`${location}.source must preserve confirmed user evidence`);
    for (const field of [
      'rejected',
      'accepted',
      'reason',
      'rule',
      'destination',
    ])
      if (!nonEmpty(correction[field]))
        errors.push(`${location}.${field} is required`);
    if (
      !['user-provided', 'inferred-confirmed'].includes(correction.reasonStatus)
    )
      errors.push(`${location}.reasonStatus is invalid`);
    if (!['component-class', 'project'].includes(correction.scope))
      errors.push(`${location}.scope is invalid`);
    if (
      !['persisted', 'check-added', 'conflict', 'skipped'].includes(
        correction.disposition,
      )
    )
      errors.push(`${location}.disposition is invalid`);
    const refs = stringArray(
      correction.evidenceRefs,
      `${location}.evidenceRefs`,
      errors,
      { nonEmptyArray: true },
    );
    for (const ref of refs)
      if (!evidenceIds.has(ref))
        errors.push(`${location}.evidenceRefs contains unknown ${ref}`);
    if (
      correction.disposition === 'persisted' ||
      correction.disposition === 'check-added'
    ) {
      const destination = safeProjectPath(
        projectRoot,
        correction.destination.split('#')[0],
        `${location}.destination`,
        errors,
      );
      if (destination) {
        try {
          await fs.access(destination);
        } catch (error) {
          errors.push(
            `${location}.destination could not be read: ${error.message}`,
          );
        }
      }
    }
  }

  for (const [index, suggestion] of arrayValue(
    taste.agentSuggestions,
  ).entries())
    if (!isRecord(suggestion) || suggestion.status !== 'proposed')
      errors.push(
        `taste-ledger.agentSuggestions[${index}] must remain proposed until user confirmation`,
      );
}

async function validateQualityComparison(
  projectRoot,
  comparison,
  evidenceById,
  errors,
) {
  if (!isRecord(comparison)) {
    errors.push('ui-review-ledger.qualityComparison must be an object');
    return 'incomplete';
  }
  if (!['standalone', 'champion-challenger'].includes(comparison.mode))
    errors.push('ui-review-ledger.qualityComparison.mode is invalid');
  if (comparison.mode === 'standalone') {
    if (!nonEmpty(comparison.reason))
      errors.push('ui-review-ledger.qualityComparison.reason is required');
    if (
      !isRecord(comparison.reviewer) ||
      comparison.reviewer.independent !== true ||
      !nonEmpty(comparison.reviewer.name)
    )
      errors.push(
        'ui-review-ledger.qualityComparison.reviewer must name an independent standalone perceptual review',
      );
    if (comparison.standard !== 'absolute-excellence')
      errors.push(
        'ui-review-ledger.qualityComparison.standard must equal absolute-excellence in standalone mode',
      );

    const referenceContext = comparison.referenceContext;
    if (
      !isRecord(referenceContext) ||
      !Number.isInteger(referenceContext.admittedViewCount) ||
      referenceContext.admittedViewCount < 1 ||
      !referenceConfidenceLevels.has(referenceContext.confidence) ||
      normalizedText(referenceContext.statement).length < 40
    ) {
      errors.push(
        'ui-review-ledger.qualityComparison.referenceContext must record a positive admittedViewCount, constrained/moderate/rich confidence, and an honest evidence statement',
      );
    }
    const referenceLimitations = stringArray(
      referenceContext?.limitations,
      'ui-review-ledger.qualityComparison.referenceContext.limitations',
      errors,
    );
    if (
      Number.isInteger(referenceContext?.admittedViewCount) &&
      referenceContext.admittedViewCount < 2 &&
      referenceLimitations.length === 0
    )
      errors.push(
        'ui-review-ledger.qualityComparison.referenceContext.limitations must explain the uncertainty of a single admitted view',
      );

    const dimensions = Array.isArray(comparison.dimensions)
      ? comparison.dimensions
      : [];
    const byId = new Map();
    for (const [index, dimension] of dimensions.entries()) {
      const location = `ui-review-ledger.qualityComparison.dimensions[${index}]`;
      if (
        !isRecord(dimension) ||
        !comparisonDimensions.includes(dimension.id)
      ) {
        errors.push(`${location}.id is invalid`);
        continue;
      }
      if (byId.has(dimension.id)) errors.push(`${location}.id is duplicated`);
      byId.set(dimension.id, dimension);
      if (!standaloneDimensionVerdicts.has(dimension.verdict))
        errors.push(`${location}.verdict is invalid for standalone review`);
      if (normalizedText(dimension.finding).length < 40)
        errors.push(
          `${location}.finding must record a concrete perceptual judgment of at least 40 characters`,
        );
      const basis = dimension.basis;
      if (
        !isRecord(basis) ||
        !['rendered-quality', 'target-requirement'].includes(basis.kind) ||
        normalizedText(basis.statement).length < 30
      )
        errors.push(
          `${location}.basis must name rendered-quality or target-requirement with a concrete statement`,
        );
      if (
        dimension.id === 'product-intelligence' &&
        basis?.kind !== 'target-requirement'
      )
        errors.push(
          `${location}.basis must bind product-intelligence to a target requirement`,
        );
      if (basis?.kind === 'target-requirement') {
        const sourceRef = basis.sourceRef;
        if (
          !isRecord(sourceRef) ||
          !nonEmpty(sourceRef.path) ||
          !Number.isInteger(sourceRef.lineStart) ||
          !Number.isInteger(sourceRef.lineEnd) ||
          sourceRef.lineStart < 1 ||
          sourceRef.lineEnd < sourceRef.lineStart ||
          !nonEmpty(sourceRef.quote)
        ) {
          errors.push(
            `${location}.basis.sourceRef requires a project-relative target requirement, positive line range, and exact quote`,
          );
        } else {
          const absolute = safeProjectPath(
            projectRoot,
            sourceRef.path,
            `${location}.basis.sourceRef.path`,
            errors,
          );
          let text = null;
          try {
            text = absolute ? await fs.readFile(absolute, 'utf8') : null;
          } catch (error) {
            errors.push(
              `${location}.basis.sourceRef.path could not be read: ${error.message}`,
            );
          }
          if (text !== null) {
            const lines = text.split(/\r?\n/u);
            if (sourceRef.lineEnd > lineCount(text))
              errors.push(
                `${location}.basis.sourceRef.lineEnd exceeds the source line count`,
              );
            else {
              const cited = lines
                .slice(sourceRef.lineStart - 1, sourceRef.lineEnd)
                .join('\n');
              if (
                !normalizedText(cited).includes(normalizedText(sourceRef.quote))
              )
                errors.push(
                  `${location}.basis.sourceRef.quote is not present in the cited target requirement`,
                );
            }
          }
        }
      }
      const refs = stringArray(
        dimension.evidenceRefs,
        `${location}.evidenceRefs`,
        errors,
        { nonEmptyArray: true },
      );
      for (const ref of refs)
        if (!evidenceById.has(ref))
          errors.push(`${location}.evidenceRefs contains unknown ${ref}`);

      if (['repair-required', 'incomplete'].includes(dimension.verdict)) {
        const remediation = dimension.remediation;
        if (
          !isRecord(remediation) ||
          !remediationKinds.has(remediation.kind) ||
          !remediationStatuses.has(remediation.status) ||
          !nonEmpty(remediation.action) ||
          !Number.isInteger(remediation.attempts) ||
          remediation.attempts < 0
        )
          errors.push(
            `${location}.remediation must classify and track the required perceptual correction`,
          );
      } else if (dimension.remediation !== undefined) {
        errors.push(
          `${location}.remediation is allowed only for repair-required or incomplete dimensions`,
        );
      }
    }
    for (const dimension of comparisonDimensions)
      if (!byId.has(dimension))
        errors.push(
          `ui-review-ledger.qualityComparison.dimensions is missing ${dimension}`,
        );

    if (!standaloneVerdicts.has(comparison.verdict))
      errors.push(
        'ui-review-ledger.qualityComparison.verdict is invalid for standalone review',
      );
    const dimensionRows = [...byId.values()];
    const pending = dimensionRows.filter(
      (dimension) =>
        dimension.verdict === 'repair-required' &&
        dimension.remediation?.status === 'pending',
    );
    const incomplete = dimensionRows.filter(
      (dimension) => dimension.verdict === 'incomplete',
    );
    if (
      comparison.verdict === 'passes' &&
      dimensionRows.some((dimension) => dimension.verdict !== 'excellent')
    )
      errors.push(
        'ui-review-ledger.qualityComparison cannot pass standalone absolute excellence unless every dimension is excellent',
      );
    if (comparison.verdict === 'repair-required' && pending.length === 0)
      errors.push(
        'ui-review-ledger.qualityComparison repair-required needs a pending perceptual repair',
      );
    if (comparison.verdict === 'incomplete' && incomplete.length === 0)
      errors.push(
        'ui-review-ledger.qualityComparison incomplete needs an incomplete perceptual dimension',
      );
    if (comparison.verdict === 'passes') return 'complete';
    if (comparison.verdict === 'repair-required') return 'repair-required';
    return 'incomplete';
  }

  if (
    !isRecord(comparison.reviewer) ||
    comparison.reviewer.independent !== true
  )
    errors.push(
      'ui-review-ledger.qualityComparison.reviewer must be independent from generation',
    );
  const baseline = comparison.baseline;
  if (!isRecord(baseline) || !nonEmpty(baseline.name))
    errors.push('ui-review-ledger.qualityComparison.baseline.name is required');
  const artifacts = arrayValue(baseline?.artifacts);
  if (artifacts.length === 0)
    errors.push(
      'ui-review-ledger.qualityComparison.baseline.artifacts must not be empty',
    );
  for (const [index, artifact] of artifacts.entries())
    await verifyArtifact(
      projectRoot,
      artifact,
      `ui-review-ledger.qualityComparison.baseline.artifacts[${index}]`,
      errors,
      { requireImage: true },
    );

  const dimensions = Array.isArray(comparison.dimensions)
    ? comparison.dimensions
    : [];
  const byId = new Map();
  for (const [index, dimension] of dimensions.entries()) {
    const location = `ui-review-ledger.qualityComparison.dimensions[${index}]`;
    if (!isRecord(dimension) || !comparisonDimensions.includes(dimension.id)) {
      errors.push(`${location}.id is invalid`);
      continue;
    }
    if (byId.has(dimension.id)) errors.push(`${location}.id is duplicated`);
    byId.set(dimension.id, dimension);
    if (!['better', 'equal', 'worse', 'incomplete'].includes(dimension.verdict))
      errors.push(`${location}.verdict is invalid`);
    if (!nonEmpty(dimension.finding))
      errors.push(`${location}.finding is required`);
    const basis = dimension.basis;
    if (
      !isRecord(basis) ||
      !['rendered-quality', 'shared-task', 'target-requirement'].includes(
        basis.kind,
      ) ||
      !nonEmpty(basis.statement)
    ) {
      errors.push(
        `${location}.basis must name rendered-quality, shared-task, or target-requirement with a statement`,
      );
    } else {
      if (
        dimension.id === 'product-intelligence' &&
        !['shared-task', 'target-requirement'].includes(basis.kind)
      )
        errors.push(
          `${location}.basis must bind product-intelligence to the target task rather than champion feature parity`,
        );
      if (['shared-task', 'target-requirement'].includes(basis.kind)) {
        const sourceRef = basis.sourceRef;
        if (
          !isRecord(sourceRef) ||
          !nonEmpty(sourceRef.path) ||
          !Number.isInteger(sourceRef.lineStart) ||
          !Number.isInteger(sourceRef.lineEnd) ||
          sourceRef.lineStart < 1 ||
          sourceRef.lineEnd < sourceRef.lineStart ||
          !nonEmpty(sourceRef.quote)
        ) {
          errors.push(
            `${location}.basis.sourceRef requires a project-relative target requirement, positive line range, and exact quote`,
          );
        } else {
          const absolute = safeProjectPath(
            projectRoot,
            sourceRef.path,
            `${location}.basis.sourceRef.path`,
            errors,
          );
          let text = null;
          try {
            text = absolute ? await fs.readFile(absolute, 'utf8') : null;
          } catch (error) {
            errors.push(
              `${location}.basis.sourceRef.path could not be read: ${error.message}`,
            );
          }
          if (text !== null) {
            const lines = text.split(/\r?\n/u);
            if (sourceRef.lineEnd > lineCount(text))
              errors.push(
                `${location}.basis.sourceRef.lineEnd exceeds the source line count`,
              );
            else {
              const cited = lines
                .slice(sourceRef.lineStart - 1, sourceRef.lineEnd)
                .join('\n');
              if (
                !normalizedText(cited).includes(normalizedText(sourceRef.quote))
              )
                errors.push(
                  `${location}.basis.sourceRef.quote is not present in the cited target requirement`,
                );
            }
          }
        }
      }
    }
    const refs = stringArray(
      dimension.evidenceRefs,
      `${location}.evidenceRefs`,
      errors,
      { nonEmptyArray: true },
    );
    for (const ref of refs)
      if (!evidenceById.has(ref))
        errors.push(`${location}.evidenceRefs contains unknown ${ref}`);

    if (['worse', 'incomplete'].includes(dimension.verdict)) {
      const remediation = dimension.remediation;
      if (
        !isRecord(remediation) ||
        !remediationKinds.has(remediation.kind) ||
        !remediationStatuses.has(remediation.status) ||
        !nonEmpty(remediation.action) ||
        !Number.isInteger(remediation.attempts) ||
        remediation.attempts < 0
      ) {
        errors.push(
          `${location}.remediation must classify the issue, name the corrective action, track pending or unresolved-after-attempt status, and count attempts`,
        );
      } else {
        if (
          remediation.status === 'unresolved-after-attempt' &&
          remediation.attempts < 1
        )
          errors.push(
            `${location}.remediation cannot be unresolved-after-attempt before a corrective attempt`,
          );
        if (
          remediation.status === 'unresolved-after-attempt' &&
          !nonEmpty(remediation.blocker)
        )
          errors.push(
            `${location}.remediation.blocker is required after an unresolved corrective attempt`,
          );
      }
    } else if (dimension.remediation !== undefined) {
      errors.push(
        `${location}.remediation is allowed only for worse or incomplete dimensions`,
      );
    }
  }
  for (const dimension of comparisonDimensions)
    if (!byId.has(dimension))
      errors.push(
        `ui-review-ledger.qualityComparison.dimensions is missing ${dimension}`,
      );
  if (
    ![
      'surpasses',
      'repair-required',
      'does-not-surpass',
      'incomplete',
    ].includes(comparison.verdict)
  )
    errors.push('ui-review-ledger.qualityComparison.verdict is invalid');
  const verdicts = [...byId.values()].map((dimension) => dimension.verdict);
  const unresolved = [...byId.values()].filter((dimension) =>
    ['worse', 'incomplete'].includes(dimension.verdict),
  );
  const pendingRepairs = unresolved.filter(
    (dimension) => dimension.remediation?.status === 'pending',
  );
  if (
    comparison.verdict === 'surpasses' &&
    (verdicts.includes('worse') ||
      verdicts.includes('incomplete') ||
      !verdicts.includes('better'))
  )
    errors.push(
      'ui-review-ledger.qualityComparison cannot claim surpasses without an evidenced improvement and no regression',
    );
  if (
    comparison.verdict === 'repair-required' &&
    (unresolved.length === 0 || pendingRepairs.length === 0)
  )
    errors.push(
      'ui-review-ledger.qualityComparison repair-required needs at least one pending worse or incomplete dimension',
    );
  if (comparison.verdict === 'does-not-surpass' && pendingRepairs.length > 0)
    errors.push(
      'ui-review-ledger.qualityComparison cannot terminate while a corrective repair remains pending',
    );
  if (comparison.verdict === 'does-not-surpass' && unresolved.length === 0)
    errors.push(
      'ui-review-ledger.qualityComparison does-not-surpass requires an evidenced unresolved dimension',
    );
  if (comparison.verdict === 'incomplete' && unresolved.length === 0)
    errors.push(
      'ui-review-ledger.qualityComparison incomplete needs an incomplete dimension',
    );

  if (comparison.verdict === 'surpasses') return 'complete';
  if (comparison.verdict === 'repair-required') return 'repair-required';
  return 'incomplete';
}

function validateScope(scope, errors) {
  if (!isRecord(scope)) {
    errors.push('ui-review-ledger.scope must be an object');
    return {};
  }
  const screens = stringArray(
    scope.screens,
    'ui-review-ledger.scope.screens',
    errors,
    { nonEmptyArray: true },
  );
  const flows = stringArray(
    scope.flows,
    'ui-review-ledger.scope.flows',
    errors,
    {
      nonEmptyArray: true,
    },
  );
  const states = stringArray(
    scope.states,
    'ui-review-ledger.scope.states',
    errors,
    { nonEmptyArray: true },
  );
  const viewports = Array.isArray(scope.viewports) ? scope.viewports : [];
  if (!Array.isArray(scope.viewports) || viewports.length === 0)
    errors.push('ui-review-ledger.scope.viewports must be a non-empty array');
  if (!nonEmpty(scope.framework))
    errors.push('ui-review-ledger.scope.framework is required');
  if (!nonEmpty(scope.componentSystem))
    errors.push('ui-review-ledger.scope.componentSystem is required');
  const nativePlatforms = Array.isArray(scope.nativePlatforms)
    ? scope.nativePlatforms
    : [];
  if (nativeScope(scope)) {
    if (nativePlatforms.length === 0)
      errors.push(
        'ui-review-ledger.scope.nativePlatforms must declare android or ios for a native framework',
      );
    for (const [index, platform] of nativePlatforms.entries())
      if (!['android', 'ios'].includes(platform))
        errors.push(
          `ui-review-ledger.scope.nativePlatforms[${index}] must be android or ios`,
        );
    if (new Set(nativePlatforms).size !== nativePlatforms.length)
      errors.push(
        'ui-review-ledger.scope.nativePlatforms must not contain duplicates',
      );
  } else if (
    scope.nativePlatforms !== undefined &&
    nativePlatforms.length > 0
  ) {
    errors.push(
      'ui-review-ledger.scope.nativePlatforms requires a native framework',
    );
  }
  for (const key of [
    'interactive',
    'motionPresent',
    'mobileFacing',
    'userCorrectionsPresent',
  ]) {
    if (typeof scope[key] !== 'boolean')
      errors.push(`ui-review-ledger.scope.${key} must be a boolean`);
  }
  const validViewports = [];
  for (const [index, viewport] of viewports.entries()) {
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
    } else validViewports.push(viewport);
  }

  const brandLockup = scope.brandLockup;
  if (!isRecord(brandLockup)) {
    errors.push('ui-review-ledger.scope.brandLockup must be an object');
  } else {
    if (!brandLockupStatuses.has(brandLockup.status))
      errors.push(
        'ui-review-ledger.scope.brandLockup.status must be single-line, functional-secondary-line, or not-applicable',
      );
    if (!nonEmpty(brandLockup.reason))
      errors.push('ui-review-ledger.scope.brandLockup.reason is required');
    if (
      brandLockup.status !== 'not-applicable' &&
      !nonEmpty(brandLockup.evidenceRef)
    )
      errors.push(
        'ui-review-ledger.scope.brandLockup.evidenceRef is required for a rendered lockup',
      );
    if (
      brandLockup.status === 'functional-secondary-line' &&
      !functionalIdentityRoles.has(brandLockup.functionalRole)
    )
      errors.push(
        'ui-review-ledger.scope.brandLockup.functionalRole must be workspace, organization, environment, or account',
      );
  }

  const collectionReview = scope.collectionReview;
  const validCollections = [];
  if (!isRecord(collectionReview)) {
    errors.push('ui-review-ledger.scope.collectionReview must be an object');
  } else {
    if (
      !['applicable', 'not-applicable'].includes(collectionReview.applicability)
    )
      errors.push(
        'ui-review-ledger.scope.collectionReview.applicability must be applicable or not-applicable',
      );
    if (!nonEmpty(collectionReview.reason))
      errors.push('ui-review-ledger.scope.collectionReview.reason is required');
    const collections = Array.isArray(collectionReview.collections)
      ? collectionReview.collections
      : [];
    if (!Array.isArray(collectionReview.collections))
      errors.push(
        'ui-review-ledger.scope.collectionReview.collections must be an array',
      );
    if (
      collectionReview.applicability === 'applicable' &&
      collections.length === 0
    )
      errors.push(
        'ui-review-ledger.scope.collectionReview.collections must not be empty when applicable',
      );
    if (
      collectionReview.applicability === 'not-applicable' &&
      collections.length > 0
    )
      errors.push(
        'ui-review-ledger.scope.collectionReview.collections must be empty when not applicable',
      );
    const ids = new Set();
    for (const [index, collection] of collections.entries()) {
      const location = `ui-review-ledger.scope.collectionReview.collections[${index}]`;
      if (!isRecord(collection) || !nonEmpty(collection.id)) {
        errors.push(`${location}.id is required`);
        continue;
      }
      if (ids.has(collection.id)) errors.push(`${location}.id is duplicated`);
      ids.add(collection.id);
      for (const field of ['screen', 'task', 'presentation', 'growthStrategy'])
        if (!nonEmpty(collection[field]))
          errors.push(`${location}.${field} is required`);
      const cases = Array.isArray(collection.cases) ? collection.cases : [];
      if (!Array.isArray(collection.cases))
        errors.push(`${location}.cases must be an array`);
      const byRegime = new Map();
      for (const [caseIndex, item] of cases.entries()) {
        const caseLocation = `${location}.cases[${caseIndex}]`;
        if (!isRecord(item) || !cardinalityRegimes.includes(item.regime)) {
          errors.push(`${caseLocation}.regime is invalid`);
          continue;
        }
        if (byRegime.has(item.regime))
          errors.push(`${caseLocation}.regime is duplicated`);
        byRegime.set(item.regime, item);
        if (!Number.isInteger(item.count) || item.count < 0)
          errors.push(`${caseLocation}.count must be a non-negative integer`);
        if (!nonEmpty(item.evidenceRef))
          errors.push(`${caseLocation}.evidenceRef is required`);
      }
      for (const regime of cardinalityRegimes)
        if (!byRegime.has(regime))
          errors.push(`${location}.cases is missing ${regime}`);
      const counts = cardinalityRegimes.map(
        (regime) => byRegime.get(regime)?.count,
      );
      if (counts[0] !== undefined && counts[0] !== 0)
        errors.push(`${location}.cases empty count must equal 0`);
      if (counts[1] !== undefined && counts[1] !== 1)
        errors.push(`${location}.cases single count must equal 1`);
      for (let countIndex = 2; countIndex < counts.length; countIndex += 1)
        if (
          Number.isInteger(counts[countIndex - 1]) &&
          Number.isInteger(counts[countIndex]) &&
          counts[countIndex] <= counts[countIndex - 1]
        )
          errors.push(
            `${location}.cases counts must increase from few through extreme`,
          );
      validCollections.push({ ...collection, cases });
    }
  }
  return {
    ...scope,
    nativePlatforms,
    screens,
    flows,
    states,
    viewports: validViewports,
    brandLockup,
    collectionReview: isRecord(collectionReview)
      ? { ...collectionReview, collections: validCollections }
      : collectionReview,
  };
}

function validateScopeEvidence(scope, evidenceById, errors) {
  const brandLockup = scope.brandLockup;
  if (
    isRecord(brandLockup) &&
    brandLockup.status !== 'not-applicable' &&
    nonEmpty(brandLockup.evidenceRef) &&
    !evidenceById.has(brandLockup.evidenceRef)
  )
    errors.push(
      `ui-review-ledger.scope.brandLockup.evidenceRef contains unknown ${brandLockup.evidenceRef}`,
    );

  for (const [collectionIndex, collection] of arrayValue(
    scope.collectionReview?.collections,
  ).entries()) {
    const location = `ui-review-ledger.scope.collectionReview.collections[${collectionIndex}]`;
    if (!scope.screens.includes(collection.screen))
      errors.push(`${location}.screen must name a scoped screen`);
    for (const [caseIndex, item] of arrayValue(collection.cases).entries()) {
      const caseLocation = `${location}.cases[${caseIndex}]`;
      if (!nonEmpty(item.evidenceRef)) continue;
      const row = evidenceById.get(item.evidenceRef);
      if (!row) {
        errors.push(
          `${caseLocation}.evidenceRef contains unknown ${item.evidenceRef}`,
        );
        continue;
      }
      if (row.screen !== collection.screen)
        errors.push(
          `${caseLocation}.evidenceRef must cover ${collection.screen}`,
        );
      if (row.collectionRef !== collection.id)
        errors.push(
          `${caseLocation}.evidenceRef must bind collectionRef ${collection.id}`,
        );
      if (
        !isRecord(row.cardinality) ||
        row.cardinality.regime !== item.regime ||
        row.cardinality.count !== item.count
      )
        errors.push(
          `${caseLocation}.evidenceRef must bind cardinality ${item.regime} at count ${item.count}`,
        );
    }
  }
}

async function validateLedger(
  projectRoot,
  procedureRoot,
  methodInventory,
  ledger,
  errors,
) {
  if (!isRecord(ledger)) {
    errors.push('ui-review-ledger must be an object');
    return {
      evidenceIds: new Set(),
      scope: {},
      workflowStatus: 'incomplete',
    };
  }
  if (!['1.4.0', uiReviewContractVersion].includes(ledger.schemaVersion))
    errors.push(
      'ui-review-ledger.schemaVersion must equal 1.5.0 or legacy 1.4.0',
    );
  const renderedInspection = ledger.renderedInspection ?? ledger.browser;
  if (
    !isRecord(renderedInspection) ||
    !allowedFacilities.has(renderedInspection.facility) ||
    !nonEmpty(renderedInspection.reason)
  ) {
    errors.push(
      'ui-review-ledger.renderedInspection must name an authorized rendered facility and a reason',
    );
  }
  const scope = validateScope(ledger.scope, errors);
  const externalProcedures = Array.isArray(ledger.externalProcedures)
    ? ledger.externalProcedures
    : [];
  if (
    ledger.externalProcedures !== undefined &&
    !Array.isArray(ledger.externalProcedures)
  )
    errors.push('ui-review-ledger.externalProcedures must be an array');
  for (const [index, procedure] of externalProcedures.entries()) {
    const location = `ui-review-ledger.externalProcedures[${index}]`;
    if (
      !isRecord(procedure) ||
      !requiredMethods.includes(procedure.methodId) ||
      !nonEmpty(procedure.path) ||
      !/^[a-f0-9]{64}$/u.test(procedure.sha256 ?? '') ||
      !Number.isInteger(procedure.lineCount) ||
      procedure.lineCount < 1 ||
      !nonEmpty(procedure.version) ||
      !nonEmpty(procedure.sourceUrl) ||
      !nonEmpty(procedure.license) ||
      procedure.authorization !== 'project-configured'
    ) {
      errors.push(
        `${location} must declare a supported method, path, digest, positive line count, version, sourceUrl, license, and project-configured authorization`,
      );
    }
  }
  const evidence = Array.isArray(ledger.evidence) ? ledger.evidence : [];
  if (evidence.length === 0)
    errors.push('ui-review-ledger.evidence must not be empty');
  const evidenceIds = new Set();
  const evidenceById = new Map();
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
    else {
      evidenceIds.add(row.id);
      evidenceById.set(row.id, row);
    }
    if (!nonEmpty(row.screen)) errors.push(`${location}.screen is required`);
    else coveredScreens.add(row.screen);
    const flowRefs = stringArray(row.flowRefs, `${location}.flowRefs`, errors, {
      nonEmptyArray: true,
    });
    for (const flow of flowRefs) coveredFlows.add(flow);
    if (!nonEmpty(row.route)) errors.push(`${location}.route is required`);
    if (!nonEmpty(row.state)) errors.push(`${location}.state is required`);
    else coveredStates.add(row.state);
    if (row.collectionRef !== undefined || row.cardinality !== undefined) {
      if (!nonEmpty(row.collectionRef))
        errors.push(`${location}.collectionRef must be a non-empty string`);
      if (
        !isRecord(row.cardinality) ||
        !cardinalityRegimes.includes(row.cardinality.regime) ||
        !Number.isInteger(row.cardinality.count) ||
        row.cardinality.count < 0
      )
        errors.push(
          `${location}.cardinality must contain a supported regime and non-negative integer count`,
        );
    }
    if (
      !isRecord(row.viewport) ||
      !Number.isInteger(row.viewport.width) ||
      row.viewport.width < 1 ||
      !Number.isInteger(row.viewport.height) ||
      row.viewport.height < 1
    ) {
      errors.push(`${location}.viewport must contain positive dimensions`);
    } else coveredViewports.add(`${row.viewport.width}x${row.viewport.height}`);
    if (!isRecord(row.inspection)) {
      errors.push(
        `${location}.inspection requires a rendered facility, observation, structure checks, and interaction checks`,
      );
    } else {
      if (
        !allowedFacilities.has(row.inspection.facility) ||
        !nonEmpty(row.inspection.observation)
      )
        errors.push(
          `${location}.inspection requires a browser facility and observation`,
        );
      const structureChecks = nativeFacilities.has(row.inspection.facility)
        ? row.inspection.structureChecks
        : row.inspection.domChecks;
      stringArray(
        structureChecks,
        nativeFacilities.has(row.inspection.facility)
          ? `${location}.inspection.structureChecks`
          : `${location}.inspection.domChecks`,
        errors,
        { nonEmptyArray: true },
      );
      stringArray(
        row.inspection.interactionChecks,
        `${location}.inspection.interactionChecks`,
        errors,
      );
    }
    const beforeArtifact = await verifyArtifact(
      projectRoot,
      row.before,
      `${location}.before`,
      errors,
      {
        requireImage: true,
      },
    );
    const afterArtifact = await verifyArtifact(
      projectRoot,
      row.after,
      `${location}.after`,
      errors,
      {
        requireImage: true,
      },
    );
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
        beforeArtifact &&
        afterArtifact &&
        beforeArtifact.canonicalPath === afterArtifact.canonicalPath
      ) {
        errors.push(
          `${location} changed evidence must use distinct before and after artifact paths`,
        );
      }
      const correctionFiles = stringArray(
        row.correction.files,
        `${location}.correction.files`,
        errors,
      );
      for (const [fileIndex, file] of correctionFiles.entries()) {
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
    stringArray(row.limitations, `${location}.limitations`, errors);
  }
  validateScopeEvidence(scope, evidenceById, errors);
  const planned =
    ledger.schemaVersion === uiReviewContractVersion ||
    ['mode', 'impact', 'compositions'].some((key) =>
      Object.hasOwn(ledger, key),
    );
  const reviewPlan = planned
    ? validateUiPlan(ledger, evidenceById, errors, projectRoot)
    : null;
  for (const screen of scope.screens)
    if (!coveredScreens.has(screen))
      errors.push(`ui-review-ledger.evidence does not cover screen ${screen}`);
  for (const flow of scope.flows)
    if (!coveredFlows.has(flow))
      errors.push(`ui-review-ledger.evidence does not cover flow ${flow}`);
  for (const state of scope.states)
    if (!coveredStates.has(state))
      errors.push(`ui-review-ledger.evidence does not cover state ${state}`);
  for (const viewport of scope.viewports) {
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
        procedureRoot,
        methodInventory,
        id,
        method.source,
        externalProcedures,
        `${location}.source`,
        errors,
      );
      const methodEvidenceRefs = stringArray(
        method.evidenceRefs,
        `${location}.evidenceRefs`,
        errors,
        { nonEmptyArray: true },
      );
      const methodScreens = new Set();
      for (const ref of methodEvidenceRefs) {
        const row = evidenceById.get(ref);
        if (!row)
          errors.push(`${location}.evidenceRefs contains unknown ${ref}`);
        else if (nonEmpty(row.screen)) methodScreens.add(row.screen);
      }
      for (const screen of scope.screens)
        if (!methodScreens.has(screen))
          errors.push(
            `${location}.evidenceRefs does not cover screen ${screen}`,
          );
      await validateMethodApplications({
        projectRoot,
        method,
        scope,
        evidenceById,
        location,
        errors,
      });
    } else if (!nonEmpty(method.reason)) {
      errors.push(`${location}.reason must explain non-applicability`);
    }
  }
  for (const id of byId.keys())
    if (!requiredMethods.includes(id))
      errors.push(`ui-review-ledger.methods contains unsupported ${id}`);

  if (scope.interactive !== false) {
    const emil = byId.get('emil-design-eng')?.method;
    for (const ref of arrayValue(emil?.evidenceRefs)) {
      const row = evidence.find((item) => isRecord(item) && item.id === ref);
      if (arrayValue(row?.inspection?.interactionChecks).length === 0)
        errors.push(
          `emil-design-eng evidence ${ref} requires an interaction check`,
        );
    }
  }
  const workflowStatus = await validateQualityComparison(
    projectRoot,
    ledger.qualityComparison,
    evidenceById,
    errors,
  );
  return { evidenceIds, scope, workflowStatus, reviewPlan };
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
    const decisionEvidenceRefs = stringArray(
      decision.evidenceRefs,
      `${location}.evidenceRefs`,
      errors,
      { nonEmptyArray: true },
    );
    for (const ref of decisionEvidenceRefs)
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

// Resolve a retired project export in memory. Inventory path, digest, line
// count, quoted range and rendered evidence are still independently checked.
// Never redirect an external procedure or a file the user kept on disk.
async function resolveLegacySources(projectRoot, procedureRoot, ledger) {
  if (procedureRoot !== path.join(projectRoot, '.designome/ui')) return;
  for (const method of arrayValue(ledger?.methods)) {
    if (method?.source?.kind !== 'bundled-full') continue;
    const moved = new Map();
    for (const record of [
      ...arrayValue(method.source.files),
      ...arrayValue(method.source.selectedFiles),
    ]) {
      const previous = record?.path;
      if (
        !nonEmpty(previous) ||
        !/^\.(?:agents|claude)\/skills\/designome-ui\/references\//u.test(
          previous,
        ) ||
        path.posix.normalize(previous) !== previous ||
        previous.includes('\\')
      )
        continue;
      const exists = await fs
        .lstat(path.join(projectRoot, previous))
        .catch((error) => {
          if (error.code === 'ENOENT') return null;
          throw error;
        });
      if (exists) continue;
      record.path = '.designome/ui/' + previous.split('/').slice(3).join('/');
      moved.set(previous, record.path);
    }
    for (const row of arrayValue(method.applications)) {
      const ref = row?.sourceRef;
      if (moved.has(ref?.path)) ref.path = moved.get(ref.path);
    }
  }
}

export async function validateUiReview({
  projectRoot,
  procedureRoot = defaultProcedureRoot,
  ledgerPath = '.designome/ui-review-ledger.json',
  componentsPath = '.designome/component-provenance.json',
  tastePath = '.designome/taste-ledger.json',
  nativePath = '.designome/native-validation.json',
}) {
  const resolvedProject = path.resolve(projectRoot ?? process.cwd());
  const resolvedProcedureRoot = path.resolve(procedureRoot);
  const errors = [];
  let workflowStatus = 'incomplete';
  let reviewPlan = null;
  let nativeValidation = {
    applicable: false,
    valid: true,
    qualityGatePassed: true,
    workflowStatus: 'complete',
    errors: [],
  };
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
  const tasteAbsolute = safeProjectPath(
    resolvedProject,
    tastePath,
    'taste path',
    errors,
  );
  const ledger = ledgerAbsolute
    ? await readJson(ledgerAbsolute, 'ui-review-ledger', errors)
    : null;
  const provenance = componentsAbsolute
    ? await readJson(componentsAbsolute, 'component-provenance', errors)
    : null;
  const taste = tasteAbsolute
    ? await readJson(tasteAbsolute, 'taste-ledger', errors)
    : null;
  try {
    await resolveLegacySources(resolvedProject, resolvedProcedureRoot, ledger);
    const inventoryResult = await validateMethodInventory({
      procedureRoot: resolvedProcedureRoot,
    });
    errors.push(...inventoryResult.errors);
    const ledgerResult = await validateLedger(
      resolvedProject,
      resolvedProcedureRoot,
      inventoryResult.valid ? inventoryResult.byId : new Map(),
      ledger,
      errors,
    );
    const { evidenceIds, scope } = ledgerResult;
    reviewPlan = ledgerResult.reviewPlan ?? null;
    workflowStatus = ledgerResult.workflowStatus;
    await validateTasteLedger(
      resolvedProject,
      taste,
      evidenceIds,
      scope,
      errors,
    );
    await validateComponents(
      resolvedProject,
      provenance,
      evidenceIds,
      scope,
      errors,
    );
    nativeValidation = await validateNativeReview({
      projectRoot: resolvedProject,
      scope,
      ledgerPath: nativePath,
    });
    errors.push(...nativeValidation.errors);
    if (nativeValidation.workflowStatus === 'repair-required')
      workflowStatus = 'repair-required';
    else if (
      nativeValidation.workflowStatus === 'incomplete' &&
      workflowStatus === 'complete'
    )
      workflowStatus = 'incomplete';
  } catch (error) {
    errors.push(`validation could not continue safely: ${error.message}`);
  }
  const valid = errors.length === 0;
  return {
    valid,
    qualityGatePassed: valid && workflowStatus === 'complete',
    workflowStatus,
    schemaVersion: ledger?.schemaVersion ?? uiReviewContractVersion,
    reviewPlan,
    projectRoot: resolvedProject,
    procedureRoot: resolvedProcedureRoot,
    ledgerPath,
    componentsPath,
    tastePath,
    nativePath,
    nativeValidation: {
      applicable: nativeValidation.applicable,
      valid: nativeValidation.valid,
      qualityGatePassed: nativeValidation.qualityGatePassed,
      workflowStatus: nativeValidation.workflowStatus,
      ledgerPath: nativeValidation.ledgerPath,
    },
    errors,
  };
}

function parseArguments(argv) {
  const options = {
    projectRoot: process.cwd(),
    ledgerPath: '.designome/ui-review-ledger.json',
    componentsPath: '.designome/component-provenance.json',
    tastePath: '.designome/taste-ledger.json',
    nativePath: '.designome/native-validation.json',
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === '--help') return { help: true };
    const value = argv[index + 1];
    if (!value) throw new Error(`Missing value for ${argument}`);
    if (argument === '--project') options.projectRoot = value;
    else if (argument === '--ledger') options.ledgerPath = value;
    else if (argument === '--components') options.componentsPath = value;
    else if (argument === '--taste') options.tastePath = value;
    else if (argument === '--native') options.nativePath = value;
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
      'Usage: validate-ui-review.mjs [--project <path>] [--ledger <relative-path>] [--components <relative-path>] [--taste <relative-path>]',
      '       [--native <relative-path>]',
    );
    return;
  }
  const result = await validateUiReview(options);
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
