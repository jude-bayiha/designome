import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import {
  assertValidDesignDna,
  validateDesignDna,
} from '../../src/runtime/design-dna.mjs';
import { evaluateAuditEvidence, runAudit } from '../../src/runtime/audit.mjs';
import {
  installDesignDna,
  planInstallation,
  verifyInstallation,
} from '../../src/runtime/install.mjs';
import { inspectImageBuffer } from '../../src/runtime/images.mjs';
import { initializeRun } from '../../src/runtime/run.mjs';
import { sha256 } from '../../src/runtime/files.mjs';
import {
  assertValidRequestContract,
  loadRequestContract,
  validateRequestContract,
} from '../../src/runtime/request-contract.mjs';

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
);

const conceptMatrix = JSON.parse(
  await fs.readFile(
    path.join(repositoryRoot, 'concepts', 'concept-matrix.v0.3.json'),
    'utf8',
  ),
);
const expectedDocumentationPaths = [
  'README.md',
  ...conceptMatrix.documentationProjection.map((entry) => entry.path),
].sort();

async function listFiles(directory, prefix = '') {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relativePath = path.posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      files.push(
        ...(await listFiles(path.join(directory, entry.name), relativePath)),
      );
    } else {
      files.push(relativePath);
    }
  }
  return files.sort();
}

async function temporaryDirectory(t, prefix) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rm(directory, { force: true, recursive: true }));
  return directory;
}

async function referenceDna() {
  return JSON.parse(
    await fs.readFile(
      path.join(repositoryRoot, 'examples', 'design-dna.reference-v0.3.json'),
      'utf8',
    ),
  );
}

function webpBuffer(chunkType, payload) {
  const padding = payload.length % 2;
  const buffer = Buffer.alloc(20 + payload.length + padding);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WEBP', 8, 'ascii');
  buffer.write(chunkType, 12, 'ascii');
  buffer.writeUInt32LE(payload.length, 16);
  payload.copy(buffer, 20);
  return buffer;
}

test('image inspection reads extended, lossless, and lossy WebP dimensions', () => {
  const extended = Buffer.alloc(10);
  extended.writeUIntLE(1023, 4, 3);
  extended.writeUIntLE(767, 7, 3);

  const lossless = Buffer.alloc(5);
  lossless[0] = 0x2f;
  lossless.writeUInt32LE(639 | (479 << 14), 1);

  const lossy = Buffer.alloc(10);
  lossy.set([0x9d, 0x01, 0x2a], 3);
  lossy.writeUInt16LE(320, 6);
  lossy.writeUInt16LE(240, 8);

  assert.deepEqual(inspectImageBuffer(webpBuffer('VP8X', extended)), {
    format: 'webp',
    width: 1024,
    height: 768,
  });
  assert.deepEqual(inspectImageBuffer(webpBuffer('VP8L', lossless)), {
    format: 'webp',
    width: 640,
    height: 480,
  });
  assert.deepEqual(inspectImageBuffer(webpBuffer('VP8 ', lossy)), {
    format: 'webp',
    width: 320,
    height: 240,
  });
});

test('init-run records image metadata and is idempotent', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-run-test-');
  const imagePath = path.join(temporaryRoot, 'reference.png');
  const outputDirectory = path.join(temporaryRoot, 'run-001');
  await fs.writeFile(
    imagePath,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
      'base64',
    ),
  );
  const requestContractPath = path.join(temporaryRoot, 'request-contract.json');
  const requestContract = {
    schemaVersion: '1.0.0',
    requestId: 'request.runtime-test',
    operation: 'extract',
    normalizedAt: '2026-09-01T12:00:00.000Z',
    summary: 'Extract color evidence from one screenshot.',
    interpretation: {
      status: 'ready',
      ambiguities: [],
      ignoredFragments: [],
    },
    constraints: [],
    parameters: {
      kind: 'extract',
      motionMode: 'off',
      adaptationMode: 'direct',
      sources: [
        {
          path: imagePath,
          evidenceMode: 'only',
          conceptRefs: [],
          tokenCategories: ['color'],
          ruleCategories: [],
        },
      ],
    },
  };
  await fs.writeFile(
    requestContractPath,
    `${JSON.stringify(requestContract, null, 2)}\n`,
  );

  const first = await initializeRun({
    imagePaths: [imagePath, imagePath],
    motionMode: 'off',
    outputDirectory,
    requestContractPath,
  });
  assert.equal(first.sourceCount, 1);
  assert.equal(first.duplicateSourceCount, 1);
  assert.deepEqual(
    first.actions.map((action) => action.action),
    ['create', 'create', 'create', 'create', 'create'],
  );
  assert.match(
    await fs.readFile(path.join(outputDirectory, '.gitignore'), 'utf8'),
    /^\*$/mu,
  );

  const manifest = JSON.parse(
    await fs.readFile(
      path.join(outputDirectory, 'source-manifest.json'),
      'utf8',
    ),
  );
  assert.deepEqual(manifest.sources[0].dimensions, { width: 1, height: 1 });
  assert.equal(manifest.sources[0].format, 'png');

  const second = await initializeRun({
    imagePaths: [imagePath, imagePath],
    motionMode: 'off',
    outputDirectory,
    requestContractPath,
  });
  assert.deepEqual(
    second.actions.map((action) => action.action),
    ['unchanged', 'unchanged', 'unchanged', 'unchanged', 'unchanged'],
  );

  await assert.rejects(
    initializeRun({
      imagePaths: [imagePath],
      motionMode: 'auto',
      outputDirectory,
    }),
    (error) => error.code === 'RUN_INPUT_CONFLICT',
  );

  const unrelatedDirectory = path.join(temporaryRoot, 'unrelated');
  await fs.mkdir(unrelatedDirectory);
  await fs.writeFile(path.join(unrelatedDirectory, 'keep.txt'), 'keep\n');
  await assert.rejects(
    initializeRun({
      imagePaths: [imagePath],
      outputDirectory: unrelatedDirectory,
    }),
    (error) => error.code === 'RUN_OUTPUT_NOT_EMPTY',
  );
});

test('init-run narrows only-scoped sources to matrix axes and UI domains', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-routing-test-');
  const imagePath = path.join(temporaryRoot, 'stats.png');
  await fs.writeFile(
    imagePath,
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=',
      'base64',
    ),
  );
  const request = JSON.parse(
    await fs.readFile(
      path.join(
        repositoryRoot,
        'examples',
        'request-contract.extract.reference.json',
      ),
      'utf8',
    ),
  );
  request.parameters.sources = [
    {
      path: imagePath,
      evidenceMode: 'only',
      axisRefs: ['axis.data-display-visualization'],
      conceptRefs: [],
      uiDomainRefs: ['domain.stats-kpis'],
      tokenCategories: [],
      ruleCategories: [],
      note: 'Use only for statistics and KPI grammar.',
    },
  ];
  request.parameters.focusAxisRefs = [];
  request.parameters.focusUiDomainRefs = [];
  const requestPath = path.join(temporaryRoot, 'request.json');
  await fs.writeFile(requestPath, `${JSON.stringify(request, null, 2)}\n`);
  const outputDirectory = path.join(temporaryRoot, 'run');

  await initializeRun({
    imagePaths: [imagePath],
    motionMode: 'off',
    outputDirectory,
    requestContractPath: requestPath,
  });

  const plan = JSON.parse(
    await fs.readFile(path.join(outputDirectory, 'run-plan.json'), 'utf8'),
  );
  assert.equal(plan.schemaVersion, '0.2.0');
  assert.equal(plan.routing.status, 'contract-routed');
  assert.deepEqual(plan.routing.requestedUiDomainRefs, ['domain.stats-kpis']);
  assert.equal(
    plan.stages.find((stage) => stage.id === 'prompt.spatial-composition')
      .enabled,
    false,
  );
  assert.deepEqual(
    plan.stages.find(
      (stage) => stage.id === 'prompt.data-display-visualization',
    ).routing,
    {
      axisRef: 'axis.data-display-visualization',
      facetRefs: conceptMatrix.axes
        .find((axis) => axis.id === 'axis.data-display-visualization')
        .facets.map((facet) => facet.id),
      requestedUiDomainRefs: ['domain.stats-kpis'],
      admission: 'contract',
    },
  );
  assert.equal(
    plan.stages.find((stage) => stage.id === 'prompt.system-governance').routing
      .admission,
    'required',
  );
});

test('request contracts preserve scoped evidence and reject invented authority', async (t) => {
  const extract = JSON.parse(
    await fs.readFile(
      path.join(
        repositoryRoot,
        'examples',
        'request-contract.extract.reference.json',
      ),
      'utf8',
    ),
  );
  assert.deepEqual(await validateRequestContract(extract), []);
  await assertValidRequestContract(extract);

  const unscopedOnly = structuredClone(extract);
  unscopedOnly.parameters.sources[0].axisRefs = [];
  unscopedOnly.parameters.sources[0].conceptRefs = [];
  unscopedOnly.parameters.sources[0].uiDomainRefs = [];
  unscopedOnly.parameters.sources[0].tokenCategories = [];
  unscopedOnly.parameters.sources[0].ruleCategories = [];
  assert.ok(
    (await validateRequestContract(unscopedOnly)).some((error) =>
      error.includes(
        'must select at least one axis, concept, UI domain, token, or rule category',
      ),
    ),
  );

  const inventedUseCase = structuredClone(extract);
  inventedUseCase.parameters.targetUseCase.interpretationStatus = 'unusable';
  assert.ok(
    (await validateRequestContract(inventedUseCase)).some((error) =>
      error.includes('must keep surface unknown and archetype null'),
    ),
  );

  const audit = JSON.parse(
    await fs.readFile(
      path.join(
        repositoryRoot,
        'examples',
        'request-contract.audit.reference.json',
      ),
      'utf8',
    ),
  );
  audit.parameters.provider = 'external-browser';
  assert.deepEqual(await validateRequestContract(audit), []);
  audit.parameters.mode = 'repair';
  assert.ok(
    (await validateRequestContract(audit)).includes(
      'parameters.implementationAuthorized must be true when mode is repair',
    ),
  );

  const blocked = structuredClone(extract);
  blocked.interpretation.status = 'blocked';
  const temporaryRoot = await temporaryDirectory(t, 'designome-request-test-');
  const blockedPath = path.join(temporaryRoot, 'blocked-request.json');
  await fs.writeFile(blockedPath, `${JSON.stringify(blocked, null, 2)}\n`);
  await assert.rejects(
    loadRequestContract(blockedPath, {
      expectedOperation: 'extract',
      requireExecutable: true,
    }),
    (error) => error.code === 'REQUEST_CONTRACT_BLOCKED',
  );
});

test('runtime Design DNA validation enforces evidence and acceptance', async () => {
  const dna = await referenceDna();
  assert.deepEqual(await validateDesignDna(dna), []);

  const missingEvidence = structuredClone(dna);
  missingEvidence.tokens[0].claim.evidenceRefs = [];
  const evidenceErrors = await validateDesignDna(missingEvidence);
  assert.ok(
    evidenceErrors.includes(
      'tokens[0].claim.evidenceRefs is required for observed claims',
    ),
  );

  const invalidValue = structuredClone(dna);
  invalidValue.tokens[0].value = { kind: 'exact' };
  assert.ok(
    (await validateDesignDna(invalidValue)).includes(
      'tokens[0].value.value must be a string, number, or boolean',
    ),
  );

  const reversedRange = structuredClone(dna);
  reversedRange.tokens[0].value = {
    kind: 'range',
    minimum: 24,
    maximum: 16,
    unit: 'px',
  };
  assert.ok(
    (await validateDesignDna(reversedRange)).includes(
      'tokens[0].value.minimum must not exceed maximum',
    ),
  );

  const preferredOutsideRange = structuredClone(dna);
  preferredOutsideRange.tokens[0].value = {
    kind: 'range',
    minimum: 12,
    maximum: 16,
    preferred: 10,
    strategy: 'bounded',
    unit: 'px',
  };
  assert.ok(
    (await validateDesignDna(preferredOutsideRange)).includes(
      'tokens[0].value.preferred must be within the range',
    ),
  );

  const leakedOnlySource = structuredClone(dna);
  leakedOnlySource.sources[0].directive = {
    evidenceMode: 'only',
    axisRefs: ['axis.forms-input-workflows'],
    conceptRefs: [],
    uiDomainRefs: [],
    tokenCategories: [],
    ruleCategories: [],
  };
  assert.ok(
    (await validateDesignDna(leakedOnlySource)).includes(
      'tokens[0].claim.evidenceRefs uses source.ed-1 outside its only directive',
    ),
  );

  const leakedOnlyDomain = structuredClone(dna);
  leakedOnlyDomain.sources[0].directive = {
    evidenceMode: 'only',
    axisRefs: [],
    conceptRefs: [],
    uiDomainRefs: ['domain.stats-kpis'],
    tokenCategories: [],
    ruleCategories: [],
  };
  assert.ok(
    (await validateDesignDna(leakedOnlyDomain)).includes(
      'tokens[0].claim.uiDomainRefs leaks source.ed-1 evidence outside its only UI domains',
    ),
  );

  const leakedExcludedSource = structuredClone(dna);
  leakedExcludedSource.sources[0].directive = {
    evidenceMode: 'exclude',
    axisRefs: [],
    conceptRefs: [],
    uiDomainRefs: ['domain.stats-kpis'],
    tokenCategories: [],
    ruleCategories: [],
  };
  assert.ok(
    (await validateDesignDna(leakedExcludedSource)).includes(
      'tokens[0].claim.evidenceRefs uses source.ed-1 for a subject excluded by its directive',
    ),
  );

  const missingAxisCoverage = structuredClone(dna);
  missingAxisCoverage.coverage.axes.pop();
  const missingAxisErrors = await validateDesignDna(missingAxisCoverage);
  assert.ok(
    missingAxisErrors.includes(
      'coverage.axes must contain exactly 13 axis records',
    ),
  );
  assert.ok(
    missingAxisErrors.includes(
      'coverage.axes is missing axis.system-governance',
    ),
  );

  const duplicateDomainCoverage = structuredClone(dna);
  duplicateDomainCoverage.coverage.uiDomains[1].domainRef =
    duplicateDomainCoverage.coverage.uiDomains[0].domainRef;
  assert.ok(
    (await validateDesignDna(duplicateDomainCoverage)).includes(
      'coverage.uiDomains contains duplicate domain domain.app-shell-navigation',
    ),
  );

  await assert.rejects(
    assertValidDesignDna(dna, { requireAccepted: true }),
    (error) =>
      error.code === 'INVALID_DESIGN_DNA' &&
      error.details.includes('status must be accepted for this operation'),
  );
});

test('installation is idempotent, preserves overrides, and detects conflicts', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-install-test-');
  const projectRoot = path.join(temporaryRoot, 'target-project');
  const cssDirectory = path.join(projectRoot, 'src', 'styles');
  await fs.mkdir(cssDirectory, { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'package.json'),
    '{"name":"target-project","private":true,"devDependencies":{"tailwindcss":"^4.0.0","@tailwindcss/postcss":"^4.0.0"}}\n',
  );
  await fs.writeFile(
    path.join(cssDirectory, 'globals.css'),
    '@charset "UTF-8";\n@import "tailwindcss";\n\nbody { margin: 0; }\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'AGENTS.md'),
    '# Target project instructions\n',
  );
  await fs.mkdir(path.join(projectRoot, 'docs', 'ui'), { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'docs', 'ui', 'core.md'),
    '# Existing UI rules\n',
  );

  const dna = await referenceDna();
  dna.status = 'accepted';
  dna.tokens[0].value = { kind: 'exact', value: '#225ea8' };
  dna.tokens[1].value = {
    kind: 'range',
    minimum: 20,
    maximum: 32,
    preferred: 24,
    strategy: 'bounded',
    unit: 'px',
  };
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);
  const integrationOptions = {
    documentationDirectory: 'docs/ui/generated',
    existingRulePaths: ['docs/ui/core.md'],
    rulePrecedence: 'existing-first',
    stylingStrategy: 'auto',
  };

  const dryRun = await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    dryRun: true,
  });
  assert.equal(dryRun.status, 'ready');
  assert.equal(
    await fs.stat(path.join(projectRoot, '.designome')).catch(() => null),
    null,
  );
  const first = await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    instructionsReviewed: true,
  });
  assert.equal(first.status, 'installed');
  assert.equal(first.verification, 'passed');

  const verification = await verifyInstallation({ projectPath: projectRoot });
  assert.equal(verification.valid, true, verification.errors.join('\n'));

  const cssEntry = await fs.readFile(
    path.join(cssDirectory, 'globals.css'),
    'utf8',
  );
  assert.equal(cssEntry.match(/designome:generated-import:start/gu)?.length, 1);
  assert.ok(cssEntry.indexOf('@charset') < cssEntry.indexOf('@import'));

  const generatedCss = await fs.readFile(
    path.join(cssDirectory, 'designome.generated.css'),
    'utf8',
  );
  assert.match(generatedCss, /--designome-surface-hierarchy: #225ea8;/u);
  assert.match(generatedCss, /--designome-spacing-rhythm: 24px;/u);
  assert.match(generatedCss, /spacing-rhythm bounds: 20 to 32 px/u);
  assert.match(generatedCss, /Styling adapter: tailwind-utilities/u);

  const generatedDocumentation = await fs.readFile(
    path.join(
      projectRoot,
      'docs',
      'ui',
      'generated',
      'governance',
      'integration.md',
    ),
    'utf8',
  );
  assert.match(generatedDocumentation, /Detected system: `tailwind`/u);
  assert.match(generatedDocumentation, /Policy: `existing-first`/u);
  assert.match(generatedDocumentation, /`docs\/ui\/core.md`/u);
  assert.deepEqual(
    (await listFiles(path.join(projectRoot, 'docs', 'ui', 'generated'))).filter(
      (name) =>
        name !== 'checklist-review.md' &&
        !name.startsWith('vendor/checklist-design/'),
    ),
    expectedDocumentationPaths,
  );
  assert.equal(expectedDocumentationPaths.length, 52);
  const checklistFiles = path.join(projectRoot, 'docs/ui/generated');
  assert.match(
    await fs.readFile(path.join(checklistFiles, 'checklist-review.md'), 'utf8'),
    /\.\.\/\.\.\/\.\.\/\.designome\/ui\/references\/vendor\/checklist-design\/procedure\.md/u,
  );
  assert.match(
    await fs.readFile(
      path.join(
        projectRoot,
        '.designome/ui/references/vendor/checklist-design/references/checklists/web-app-dashboard.md',
      ),
      'utf8',
    ),
    /Key metrics/u,
  );
  for (const documentationPath of expectedDocumentationPaths) {
    const content = await fs.readFile(
      path.join(projectRoot, 'docs', 'ui', 'generated', documentationPath),
      'utf8',
    );
    assert.ok(content.length > 120, documentationPath);
    assert.match(content, /^# /u, documentationPath);
    assert.match(
      content,
      /`(?:observed|inferred|proposed|unknown)`/u,
      documentationPath,
    );
  }
  assert.match(
    await fs.readFile(
      path.join(
        projectRoot,
        'docs',
        'ui',
        'generated',
        'governance',
        'rules.md',
      ),
      'utf8',
    ),
    /Epistemic status: `observed`/u,
  );
  const componentDocumentation = await fs.readFile(
    path.join(
      projectRoot,
      'docs',
      'ui',
      'generated',
      'components',
      'catalogue.md',
    ),
    'utf8',
  );
  assert.match(componentDocumentation, /^# Component catalogue\n\n/u);
  assert.doesNotMatch(componentDocumentation, /\n#\n \nC\no\nm\np/u);

  assert.deepEqual(
    (
      await fs.readdir(
        path.join(projectRoot, '.agents', 'skills', 'designome-audit'),
      )
    ).sort(),
    ['SKILL.md', 'agents', 'contract.json'],
  );
  assert.match(
    await fs.readFile(
      path.join(
        projectRoot,
        '.agents',
        'skills',
        'designome-audit',
        'SKILL.md',
      ),
      'utf8',
    ),
    /Project-local mode/u,
  );
  assert.deepEqual(
    (
      await fs.readdir(
        path.join(projectRoot, '.designome', 'audit', 'references'),
      )
    ).sort(),
    [
      'audit-config.schema.json',
      'audit-config.v2.reference.json',
      'conversational-request-contract.md',
      'request-contract.schema.json',
    ],
  );
  assert.deepEqual(
    (
      await fs.readdir(
        path.join(projectRoot, '.agents', 'skills', 'designome-ui'),
      )
    ).sort(),
    ['SKILL.md', 'agents', 'scripts'],
  );
  assert.deepEqual(
    (
      await fs.readdir(path.join(projectRoot, '.designome', 'ui', 'references'))
    ).sort(),
    [
      'component-selection.md',
      'evidence-contract.md',
      'holistic-review.md',
      'impact.md',
      'implementation-quality.md',
      'interaction-motion.md',
      'method-inventory.json',
      'native-validation.md',
      'quality-domains.md',
      'rendered-evidence.md',
      'responsive-stress.md',
      'source-provenance.md',
      'taste-learning.md',
      'vendor',
      'visual-quality.md',
    ],
  );

  const agents = await fs.readFile(path.join(projectRoot, 'AGENTS.md'), 'utf8');
  assert.equal(agents.match(/designome:guidance:start/gu)?.length, 1);
  assert.match(agents, /docs\/ui\/generated\/README.md/u);
  assert.match(agents, /tailwind-utilities/u);
  assert.match(agents, /project-local `designome-ui` skill/u);

  const auditConfigPath = path.join(
    projectRoot,
    '.designome',
    'audit.config.json',
  );
  const auditConfig = JSON.parse(await fs.readFile(auditConfigPath, 'utf8'));
  assert.equal(auditConfig.auditContractVersion, '2.0.0');
  assert.equal(auditConfig.verification.dnaFingerprint.length, 64);
  assert.deepEqual(auditConfig.verification.bindings, []);
  assert.deepEqual(auditConfig.verification.businessChecks, []);
  assert.match(agents, /Audit Contract 2\.0/u);
  auditConfig.routes.push({
    id: 'people',
    path: '/people',
    viewports: [{ name: 'desktop', width: 1280, height: 900 }],
    flows: ['filter the collection'],
  });
  await fs.writeFile(
    auditConfigPath,
    `${JSON.stringify(auditConfig, null, 2)}\n`,
  );

  const second = await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    instructionsReviewed: true,
  });
  assert.equal(second.status, 'installed');
  assert.equal(
    second.actions.filter((action) =>
      ['create', 'update', 'delete', 'conflict'].includes(action.action),
    ).length,
    0,
  );
  assert.match(await fs.readFile(auditConfigPath, 'utf8'), /"\/people"/u);

  const overridesPath = path.join(cssDirectory, 'designome.overrides.css');
  await fs.appendFile(
    overridesPath,
    '\n.custom-rule { color: rebeccapurple; }\n',
  );
  const afterOverride = await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    instructionsReviewed: true,
  });
  assert.equal(
    afterOverride.actions.find(
      (action) => action.path === 'src/styles/designome.overrides.css',
    ).action,
    'preserve',
  );
  assert.match(await fs.readFile(overridesPath, 'utf8'), /rebeccapurple/u);

  const generatedPath = path.join(cssDirectory, 'designome.generated.css');
  await fs.appendFile(generatedPath, '\n/* manual edit */\n');
  const conflict = await planInstallation({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    instructionsReviewed: true,
  });
  assert.equal(conflict.status, 'conflict');
  assert.equal(
    conflict.publicPlan.actions.find(
      (action) => action.path === 'src/styles/designome.generated.css',
    ).action,
    'conflict',
  );

  const failedVerification = await verifyInstallation({
    projectPath: projectRoot,
  });
  assert.equal(failedVerification.valid, false);
  assert.ok(
    failedVerification.errors.includes(
      'Managed file checksum mismatch: src/styles/designome.generated.css',
    ),
  );
  const auditSkillPath = path.join(
    projectRoot,
    '.agents',
    'skills',
    'designome-audit',
    'SKILL.md',
  );
  await fs.appendFile(auditSkillPath, '\n<!-- manual edit -->\n');
  const skillConflict = await planInstallation({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    ...integrationOptions,
    instructionsReviewed: true,
  });
  assert.equal(skillConflict.status, 'conflict');
  assert.equal(
    skillConflict.publicPlan.actions.find(
      (action) => action.path === '.agents/skills/designome-audit/SKILL.md',
    ).action,
    'conflict',
  );
});

test('installation gives Codex and Claude Code the same project skills and guidance', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-hosts-test-');
  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);
  const createProject = async (name, files = {}) => {
    const projectRoot = path.join(temporaryRoot, name);
    await fs.mkdir(projectRoot, { recursive: true });
    await fs.writeFile(
      path.join(projectRoot, 'package.json'),
      `{"name":"${name}","private":true}\n`,
    );
    await fs.writeFile(path.join(projectRoot, 'styles.css'), ':root {}\n');
    for (const [file, content] of Object.entries(files)) {
      await fs.writeFile(path.join(projectRoot, file), content);
    }
    return projectRoot;
  };
  const options = (projectRoot) => ({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'styles.css',
    instructionsReviewed: true,
  });
  const read = (projectRoot, file) =>
    fs.readFile(path.join(projectRoot, file), 'utf8');
  const guidanceCount = async (projectRoot, file) =>
    (await read(projectRoot, file)).match(/designome:guidance:start/gu)
      ?.length ?? 0;
  const manifestOf = async (projectRoot) =>
    JSON.parse(await read(projectRoot, '.designome/manifest.json'));

  // Without agent instructions, both hosts still receive their entry points.
  const fresh = await createProject('fresh');
  await installDesignDna(options(fresh));
  assert.deepEqual(
    (
      await fs.readdir(path.join(fresh, '.agents/skills/designome-audit'))
    ).sort(),
    ['SKILL.md', 'agents', 'contract.json'],
  );
  assert.deepEqual(
    (
      await fs.readdir(path.join(fresh, '.claude/skills/designome-audit'))
    ).sort(),
    ['SKILL.md', 'contract.json'],
  );
  assert.equal(
    await read(fresh, '.claude/skills/designome-audit/SKILL.md'),
    await read(fresh, '.agents/skills/designome-audit/SKILL.md'),
  );
  assert.deepEqual(
    (await fs.readdir(path.join(fresh, '.agents/skills/designome-ui'))).sort(),
    ['SKILL.md', 'agents', 'scripts'],
  );
  assert.deepEqual(
    (await fs.readdir(path.join(fresh, '.claude/skills/designome-ui'))).sort(),
    ['SKILL.md', 'scripts'],
  );
  assert.equal(
    await read(fresh, '.claude/skills/designome-ui/SKILL.md'),
    await read(fresh, '.agents/skills/designome-ui/SKILL.md'),
  );
  for (const host of ['.agents', '.claude']) {
    const entry = `${host}/skills/designome-ui`;
    const instruction = await read(fresh, `${entry}/SKILL.md`);
    for (const [, href] of instruction.matchAll(/\]\(([^)]+)\)/gu)) {
      if (!href.startsWith('https:'))
        await fs.access(path.resolve(fresh, entry, href));
    }
    const { validateMethodInventory } = await import(
      pathToFileURL(path.join(fresh, entry, 'scripts/validate-ui-review.mjs'))
    );
    const inventory = await validateMethodInventory();
    assert.deepEqual(inventory.errors, []);
    assert.equal(inventory.valid, true);
  }
  const files = await listFiles(fresh);
  assert.equal(
    files.filter((name) => name.endsWith('checklists/web-app-dashboard.md'))
      .length,
    1,
  );
  assert.equal(
    files.filter((name) => name.endsWith('method-inventory.json')).length,
    1,
  );
  assert.match(
    await read(fresh, '.designome/ui/references/component-selection.md'),
    /Component Decision Tree/u,
  );
  assert.equal(
    await read(fresh, '.designome/ui/references/method-inventory.json'),
    await fs.readFile(
      path.join(
        repositoryRoot,
        'skill-sources/designome-ui/references/method-inventory.json',
      ),
      'utf8',
    ),
  );
  assert.equal(
    await read(
      fresh,
      '.designome/ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md',
    ),
    await fs.readFile(
      path.join(
        repositoryRoot,
        'skill-sources/designome-ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md',
      ),
      'utf8',
    ),
  );
  assert.equal(
    await read(
      fresh,
      '.claude/skills/designome-ui/scripts/validate-ui-review.mjs',
    ),
    await read(
      fresh,
      '.agents/skills/designome-ui/scripts/validate-ui-review.mjs',
    ),
  );
  assert.equal(await guidanceCount(fresh, 'AGENTS.md'), 1);
  assert.equal(await guidanceCount(fresh, 'CLAUDE.md'), 1);
  assert.equal(await read(fresh, 'CLAUDE.md'), await read(fresh, 'AGENTS.md'));
  assert.match(
    await read(fresh, 'CLAUDE.md'),
    /`\$designome-audit` in Codex, `\/designome-audit` in Claude Code/u,
  );
  assert.match(
    await read(fresh, 'CLAUDE.md'),
    /`\$designome-ui` in Codex, `\/designome-ui` in Claude Code/u,
  );
  const freshManifest = await manifestOf(fresh);
  assert.deepEqual(freshManifest.adapter.instructionFiles, [
    'AGENTS.md',
    'CLAUDE.md',
  ]);
  assert.ok(
    freshManifest.managedArtifacts.some(
      (artifact) => artifact.path === 'CLAUDE.md' && artifact.kind === 'block',
    ),
  );
  const second = await installDesignDna(options(fresh));
  assert.equal(
    second.actions.filter((action) =>
      ['create', 'update', 'delete', 'conflict'].includes(action.action),
    ).length,
    0,
  );
  assert.equal((await verifyInstallation({ projectPath: fresh })).valid, true);

  // Existing Claude Code instructions are preserved around one managed block.
  const existing = await createProject('existing', {
    'CLAUDE.md': '# Team rules\n\nKeep tests green.\n',
  });
  await installDesignDna(options(existing));
  assert.match(
    await read(existing, 'CLAUDE.md'),
    /^# Team rules\n\nKeep tests green\.\n/u,
  );
  assert.equal(await guidanceCount(existing, 'CLAUDE.md'), 1);

  // A CLAUDE.md that imports AGENTS.md already reaches the shared block.
  const importing = await createProject('importing', {
    'AGENTS.md': '# Shared rules\n',
    'CLAUDE.md': '@AGENTS.md\n',
  });
  await installDesignDna(options(importing));
  assert.equal(await read(importing, 'CLAUDE.md'), '@AGENTS.md\n');
  assert.equal(await guidanceCount(importing, 'AGENTS.md'), 1);
  const importingManifest = await manifestOf(importing);
  assert.deepEqual(importingManifest.adapter.instructionFiles, [
    'AGENTS.md',
    'CLAUDE.md',
  ]);
  assert.ok(
    !importingManifest.managedArtifacts.some(
      (artifact) => artifact.path === 'CLAUDE.md',
    ),
  );
  assert.ok(
    importingManifest.managedArtifacts.some(
      (artifact) => artifact.path === '.claude/skills/designome-audit/SKILL.md',
    ),
  );

  // A manual edit to the Claude Code copy is a conflict, never overwritten.
  await fs.appendFile(
    path.join(fresh, '.claude/skills/designome-audit/SKILL.md'),
    '\n<!-- manual edit -->\n',
  );
  const conflict = await planInstallation(options(fresh));
  assert.equal(conflict.status, 'conflict');
  assert.equal(
    conflict.publicPlan.actions.find(
      (action) => action.path === '.claude/skills/designome-audit/SKILL.md',
    ).action,
    'conflict',
  );
});

test('the project-local audit skill shares the unified audit workflow and yields to a standalone designome skill', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-unified-test-');
  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);
  const createProject = async (name) => {
    const projectRoot = path.join(temporaryRoot, name);
    await fs.mkdir(projectRoot, { recursive: true });
    await fs.writeFile(
      path.join(projectRoot, 'package.json'),
      `{"name":"${name}","private":true}\n`,
    );
    await fs.writeFile(path.join(projectRoot, 'styles.css'), ':root {}\n');
    return projectRoot;
  };
  const options = (projectRoot) => ({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'styles.css',
    instructionsReviewed: true,
  });
  const read = (projectRoot, file) =>
    fs.readFile(path.join(projectRoot, file), 'utf8');
  const managedPaths = async (projectRoot) =>
    JSON.parse(
      await read(projectRoot, '.designome/manifest.json'),
    ).managedArtifacts.map((artifact) => artifact.path);

  // The exported SKILL.md is the audit frontmatter plus the shared workflow.
  const plain = await createProject('plain');
  await installDesignDna(options(plain));
  const exported = await read(plain, '.claude/skills/designome-audit/SKILL.md');
  assert.equal(
    exported.replaceAll('../../../.designome/audit/references/', 'references/'),
    `${await fs.readFile(
      path.join(repositoryRoot, 'skill-sources/project-audit/frontmatter.md'),
      'utf8',
    )}\n${await fs.readFile(
      path.join(repositoryRoot, 'skill-sources/designome/workflows/audit.md'),
      'utf8',
    )}`,
  );
  assert.match(exported, /^---\nname: designome-audit\n/u);
  assert.match(exported, /Project-local mode/u);

  // A standalone designome skill already serves its host; the other host
  // still receives the project-local audit skill.
  const standalone = await createProject('standalone');
  const bundleDirectory = path.join(standalone, '.claude/skills/designome');
  await fs.mkdir(bundleDirectory, { recursive: true });
  await fs.writeFile(path.join(bundleDirectory, 'SKILL.md'), 'standalone\n');
  await fs.writeFile(
    path.join(bundleDirectory, 'bundle-manifest.json'),
    JSON.stringify({ bundleFormatVersion: '1.0.0', skill: 'designome' }),
  );
  await installDesignDna(options(standalone));
  const standalonePaths = await managedPaths(standalone);
  assert.ok(
    !standalonePaths.includes('.claude/skills/designome-audit/SKILL.md'),
  );
  assert.ok(standalonePaths.includes('.claude/skills/designome-ui/SKILL.md'));
  assert.ok(
    standalonePaths.includes('.agents/skills/designome-audit/SKILL.md'),
  );
  assert.equal(
    await read(standalone, '.claude/skills/designome/SKILL.md'),
    'standalone\n',
  );
  await assert.rejects(
    fs.access(path.join(standalone, '.claude/skills/designome-audit')),
  );
  assert.match(
    await read(standalone, 'CLAUDE.md'),
    /audit operation of the `designome` skill/u,
  );

  // A standalone designome-ui skill suppresses only the local UI export for
  // its host; the audit skill and the other host's UI copy remain managed.
  const standaloneUi = await createProject('standalone-ui');
  const standaloneUiDirectory = path.join(
    standaloneUi,
    '.claude/skills/designome-ui',
  );
  await fs.mkdir(standaloneUiDirectory, { recursive: true });
  await fs.writeFile(
    path.join(standaloneUiDirectory, 'SKILL.md'),
    'standalone ui\n',
  );
  await fs.writeFile(
    path.join(standaloneUiDirectory, 'bundle-manifest.json'),
    JSON.stringify({ bundleFormatVersion: '1.0.0', skill: 'designome-ui' }),
  );
  await installDesignDna(options(standaloneUi));
  const standaloneUiPaths = await managedPaths(standaloneUi);
  assert.ok(
    !standaloneUiPaths.includes('.claude/skills/designome-ui/SKILL.md'),
  );
  assert.ok(
    standaloneUiPaths.includes('.claude/skills/designome-audit/SKILL.md'),
  );
  assert.ok(standaloneUiPaths.includes('.agents/skills/designome-ui/SKILL.md'));
  assert.equal(
    await read(standaloneUi, '.claude/skills/designome-ui/SKILL.md'),
    'standalone ui\n',
  );

  // An unrelated bundle manifest is not a standalone audit skill.
  const unrelated = await createProject('unrelated');
  await fs.mkdir(path.join(unrelated, '.claude/skills/designome'), {
    recursive: true,
  });
  await fs.writeFile(
    path.join(unrelated, '.claude/skills/designome/bundle-manifest.json'),
    JSON.stringify({ bundleFormatVersion: '1.0.0', skill: 'other' }),
  );
  await installDesignDna(options(unrelated));
  assert.ok(
    (await managedPaths(unrelated)).includes(
      '.claude/skills/designome-audit/SKILL.md',
    ),
  );

  // Once exported, the project-local skill stays managed after the full skill
  // is added, so reinstalling neither orphans nor rewrites it.
  await fs.mkdir(path.join(plain, '.claude/skills/designome'), {
    recursive: true,
  });
  await fs.writeFile(
    path.join(plain, '.claude/skills/designome/bundle-manifest.json'),
    JSON.stringify({ bundleFormatVersion: '1.0.0', skill: 'designome' }),
  );
  const replan = await planInstallation(options(plain));
  assert.equal(replan.status, 'ready');
  assert.ok(
    replan.publicPlan.actions
      .filter((action) => action.path.includes('/designome-audit/'))
      .every((action) => action.action === 'unchanged'),
  );
  assert.ok(
    (await managedPaths(plain)).includes(
      '.claude/skills/designome-audit/SKILL.md',
    ),
  );
});

test('documentation migration deletes only checksum-matching obsolete files', async (t) => {
  const temporaryRoot = await temporaryDirectory(
    t,
    'designome-docs-migration-test-',
  );
  const projectRoot = path.join(temporaryRoot, 'target-project');
  await fs.mkdir(path.join(projectRoot, 'src', 'styles'), { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'package.json'),
    '{"name":"target-project","private":true}\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'src', 'styles', 'globals.css'),
    'body { margin: 0; }\n',
  );
  await fs.writeFile(path.join(projectRoot, 'AGENTS.md'), '# Instructions\n');
  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);
  const options = {
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    instructionsReviewed: true,
  };
  await installDesignDna(options);

  const manifestPath = path.join(projectRoot, '.designome', 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const obsoletePath = 'docs/designome/visual-foundations.md';
  const obsoleteContent = '# Legacy visual foundations\n\nManaged content.\n';
  await fs.writeFile(path.join(projectRoot, obsoletePath), obsoleteContent);
  manifest.managedArtifacts.push({
    path: obsoletePath,
    kind: 'file',
    sha256: sha256(obsoleteContent),
  });
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const migrationPlan = await planInstallation(options);
  assert.equal(migrationPlan.status, 'ready');
  assert.equal(
    migrationPlan.publicPlan.actions.find(
      (action) => action.path === obsoletePath,
    ).action,
    'delete',
  );
  await installDesignDna(options);
  assert.equal(
    await fs.stat(path.join(projectRoot, obsoletePath)).catch(() => null),
    null,
  );

  const protectedManifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const protectedPath = 'docs/designome/typography.md';
  const protectedContent = '# Legacy typography\n\nManaged content.\n';
  await fs.writeFile(path.join(projectRoot, protectedPath), protectedContent);
  protectedManifest.managedArtifacts.push({
    path: protectedPath,
    kind: 'file',
    sha256: sha256(protectedContent),
  });
  await fs.writeFile(
    manifestPath,
    `${JSON.stringify(protectedManifest, null, 2)}\n`,
  );
  await fs.appendFile(path.join(projectRoot, protectedPath), 'Manual edit.\n');

  const protectedPlan = await planInstallation(options);
  assert.equal(protectedPlan.status, 'conflict');
  assert.equal(
    protectedPlan.publicPlan.actions.find(
      (action) => action.path === protectedPath,
    ).action,
    'conflict',
  );
  assert.match(
    await fs.readFile(path.join(projectRoot, protectedPath), 'utf8'),
    /Manual edit\./u,
  );
});

test('shared skill migration preserves edited and unmanaged files and verifies the offline decoder', async (t) => {
  const root = await temporaryDirectory(t, 'designome-shared-');
  const projectPath = path.join(root, 'project');
  await fs.mkdir(projectPath);
  const file = (name) => path.join(projectPath, name);
  const dnaPath = path.join(root, 'accepted.json');
  await fs.writeFile(
    dnaPath,
    JSON.stringify({ ...(await referenceDna()), status: 'accepted' }),
  );
  await fs.writeFile(file('package.json'), '{"name":"test","type":"module"}');
  await fs.writeFile(file('styles.css'), 'body{}');
  const options = {
    projectPath,
    dnaPath,
    cssEntry: 'styles.css',
    instructionsReviewed: true,
  };
  await installDesignDna(options);
  const manifestPath = file('.designome/manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath));
  const legacy =
    '.claude/skills/designome-ui/references/component-selection.md';
  const bytes = await fs.readFile(
    file('.designome/ui/references/component-selection.md'),
  );
  await fs.mkdir(path.dirname(file(legacy)), { recursive: true });
  await fs.writeFile(file(legacy), 'local edit');
  const personal = file('.claude/skills/designome-ui/references/my-rules.md');
  await fs.writeFile(personal, 'preserve');
  manifest.managedArtifacts.push({
    kind: 'file',
    path: legacy,
    sha256: sha256(bytes),
  });
  delete manifest.adapter.resourceLayout;
  await fs.writeFile(manifestPath, JSON.stringify(manifest));
  assert.equal((await installDesignDna(options)).status, 'conflict');
  assert.equal(await fs.readFile(file(legacy), 'utf8'), 'local edit');
  await fs.writeFile(file(legacy), bytes);
  const dry = await installDesignDna({ ...options, dryRun: true });
  assert.equal(dry.actions.find((a) => a.path === legacy).action, 'delete');
  assert.deepEqual(await fs.readFile(file(legacy)), bytes);
  await installDesignDna(options);
  await assert.rejects(fs.access(file(legacy)), { code: 'ENOENT' });
  assert.equal(await fs.readFile(personal, 'utf8'), 'preserve');
  assert.equal((await verifyInstallation({ projectPath })).valid, true);
  const decoder = file('.designome/ui/vendor/pngjs/lib/png-sync.js');
  await fs.appendFile(decoder, '// edited');
  assert.equal((await verifyInstallation({ projectPath })).valid, false);
  assert.equal((await planInstallation(options)).status, 'conflict');
});

test('installation planning detects shadcn project context without mutating it', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-shadcn-test-');
  const projectRoot = path.join(temporaryRoot, 'target-project');
  await fs.mkdir(path.join(projectRoot, 'src', 'app'), { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'package.json'),
    '{"name":"target-project","private":true,"devDependencies":{"tailwindcss":"^4.0.0"}}\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'src', 'app', 'globals.css'),
    '@import "tailwindcss";\n',
  );
  await fs.writeFile(path.join(projectRoot, 'AGENTS.md'), '# Instructions\n');
  await fs.writeFile(
    path.join(projectRoot, 'components.json'),
    `${JSON.stringify(
      {
        style: 'nova',
        base: 'radix',
        iconLibrary: 'lucide',
        rsc: true,
        tailwind: { css: 'src/app/globals.css', cssVariables: true },
        aliases: { ui: '@/components/ui', utils: '@/lib/utils' },
      },
      null,
      2,
    )}\n`,
  );
  await fs.mkdir(path.join(projectRoot, 'src', 'components', 'ui'), {
    recursive: true,
  });
  await fs.writeFile(
    path.join(projectRoot, 'src', 'components', 'ui', 'button.tsx'),
    'export function Button() { return null; }\n',
  );

  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);

  const plan = await planInstallation({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/app/globals.css',
    stylingStrategy: 'auto',
  });

  assert.equal(plan.publicPlan.adapter.styling.system, 'shadcn');
  assert.equal(plan.publicPlan.adapter.styling.strategy, 'shadcn-components');
  assert.equal(plan.publicPlan.adapter.styling.shadcn.style, 'nova');
  assert.equal(plan.publicPlan.adapter.styling.shadcn.iconLibrary, 'lucide');
  assert.deepEqual(plan.publicPlan.adapter.styling.shadcn.installedComponents, [
    'button',
  ]);
  const disabledPlan = await planInstallation({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/app/globals.css',
    stylingStrategy: 'auto',
    uiKitPreference: 'none',
  });
  assert.equal(
    disabledPlan.publicPlan.adapter.styling.strategy,
    'tailwind-utilities',
  );
  assert.equal(
    disabledPlan.publicPlan.adapter.styling.uiKit.status,
    'disabled',
  );
  assert.equal(
    await fs.stat(path.join(projectRoot, '.designome')).catch(() => null),
    null,
  );
  await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/app/globals.css',
    stylingStrategy: 'auto',
    instructionsReviewed: true,
  });
  const componentMapping = await fs.readFile(
    path.join(
      projectRoot,
      'docs',
      'designome',
      'components',
      'component-mapping.md',
    ),
    'utf8',
  );
  assert.match(
    componentMapping,
    /Installed shadcn\/ui sources detected: `button`/u,
  );
  assert.match(componentMapping, /technical implementation guidance/u);
});

test('shadcn setup defaults to compatible web targets and stays read-only', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-uikit-test-');
  const projectRoot = path.join(temporaryRoot, 'target-project');
  await fs.mkdir(path.join(projectRoot, 'src', 'styles'), { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'package.json'),
    '{"name":"target-project","private":true}\n',
  );
  await fs.writeFile(
    path.join(projectRoot, 'src', 'styles', 'globals.css'),
    'body { margin: 0; }\n',
  );
  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);

  const options = {
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
  };
  const plain = await planInstallation(options);
  assert.equal(plain.publicPlan.adapter.styling.uiKit.status, 'not-detected');

  const plan = await planInstallation({
    ...options,
    uiKitPreference: 'shadcn',
  });
  assert.equal(plan.publicPlan.adapter.styling.strategy, 'css-variables');
  assert.equal(plan.publicPlan.adapter.styling.uiKit.status, 'proposed');

  const packagePath = path.join(projectRoot, 'package.json');
  await fs.writeFile(
    packagePath,
    '{"name":"target-project","private":true,"dependencies":{"next":"^16.0.0","@mui/material":"^7.0.0"}}\n',
  );
  const next = await planInstallation(options);
  assert.equal(next.publicPlan.adapter.styling.uiKit.status, 'proposed');

  const optOut = await planInstallation({
    ...options,
    uiKitPreference: 'none',
  });
  assert.equal(optOut.publicPlan.adapter.styling.uiKit.status, 'not-detected');
  const explicitCss = await planInstallation({
    ...options,
    stylingStrategy: 'css-variables',
  });
  assert.equal(
    explicitCss.publicPlan.adapter.styling.uiKit.status,
    'not-detected',
  );

  await fs.mkdir(path.join(projectRoot, 'src', 'app'));
  await fs.writeFile(
    path.join(projectRoot, 'src', 'app', 'page.tsx'),
    "import Button from '@mui/material/Button';\nexport default Button;\n",
  );
  const establishedKit = await planInstallation(options);
  assert.equal(
    establishedKit.publicPlan.adapter.styling.uiKit.status,
    'not-detected',
  );
  assert.equal(
    await fs.stat(path.join(projectRoot, 'components.json')).catch(() => null),
    null,
  );
});

test('executable audit resolves providers and initializes evidence artifacts', async (t) => {
  const temporaryRoot = await temporaryDirectory(t, 'designome-audit-test-');
  const projectRoot = path.join(temporaryRoot, 'target-project');
  await fs.mkdir(path.join(projectRoot, 'src', 'styles'), { recursive: true });
  await fs.writeFile(
    path.join(projectRoot, 'package.json'),
    JSON.stringify({
      name: 'target-project',
      private: true,
      devDependencies: {
        '@playwright/test': '^1.58.0',
      },
    }),
  );
  await fs.writeFile(
    path.join(projectRoot, 'src', 'styles', 'globals.css'),
    'body { margin: 0; }\n',
  );
  await fs.writeFile(path.join(projectRoot, 'AGENTS.md'), '# Instructions\n');
  await fs.writeFile(
    path.join(projectRoot, 'playwright.config.ts'),
    'export default {};\n',
  );
  const dna = await referenceDna();
  dna.status = 'accepted';
  const dnaPath = path.join(temporaryRoot, 'accepted-design-dna.json');
  await fs.writeFile(dnaPath, `${JSON.stringify(dna, null, 2)}\n`);
  await installDesignDna({
    dnaPath,
    projectPath: projectRoot,
    cssEntry: 'src/styles/globals.css',
    instructionsReviewed: true,
  });

  const dryRun = await runAudit({ projectPath: projectRoot, dryRun: true });
  assert.equal(dryRun.status, 'ready');
  assert.equal(dryRun.provider.selected, 'existing-playwright');
  assert.deepEqual(dryRun.provider.playwright.configs, [
    'playwright.config.ts',
  ]);

  const initialized = await runAudit({
    projectPath: projectRoot,
    provider: 'in-app-browser',
  });
  assert.equal(initialized.status, 'awaiting-evidence');
  assert.equal(initialized.provider.executionOwner, 'host-agent');
  assert.deepEqual((await fs.readdir(path.join(projectRoot, 'audit'))).sort(), [
    'findings.json',
    'plan.json',
    'report.json',
    'report.md',
  ]);
  const report = JSON.parse(
    await fs.readFile(path.join(projectRoot, 'audit', 'report.json'), 'utf8'),
  );
  assert.equal(report.provider.name, 'in-app-browser');
  assert.equal(report.provider.status, 'awaiting-evidence');

  const external = await runAudit({
    projectPath: projectRoot,
    outputDirectory: 'audit-external',
    provider: 'external-browser',
  });
  assert.equal(external.status, 'awaiting-evidence');
  assert.equal(external.provider.selected, 'external-browser');
  assert.equal(external.provider.executionOwner, 'host-agent');
  assert.match(external.provider.reason, /no named agent product is required/u);

  await assert.rejects(
    runAudit({ projectPath: projectRoot }),
    (error) => error.code === 'AUDIT_OUTPUT_CONFLICT',
  );

  await assert.rejects(
    runAudit({
      projectPath: projectRoot,
      outputDirectory: 'audit-repair',
      mode: 'repair',
    }),
    (error) => error.code === 'IMPLEMENTATION_AUTHORIZATION_REQUIRED',
  );
  const managed = await runAudit({
    projectPath: projectRoot,
    outputDirectory: 'audit-repair',
    provider: 'managed-playwright',
    browserInstallAuthorized: true,
    dryRun: true,
  });
  assert.equal(managed.provider.status, 'provider-unavailable');
});

test('mechanical audit separates observed risks from calibration proposals', async () => {
  const dna = await referenceDna();
  dna.status = 'accepted';
  const result = evaluateAuditEvidence({
    dna,
    evidence: {
      schemaVersion: '1.0.0',
      generatedAt: new Date().toISOString(),
      adapter: {
        name: '@designome/audit-browser-adapter',
        version: '1.0.0',
        evidenceSchemaVersion: '1.0.0',
      },
      plan: {
        schemaVersion: '1.0.0',
        fingerprint: '0'.repeat(64),
      },
      provider: {
        name: 'in-app-browser',
        kind: 'external',
        executionOwner: 'host-agent',
        status: 'evidence-received',
        receivedAt: new Date().toISOString(),
      },
      coverage: {
        complete: true,
        expected: { captures: [], interactions: [] },
        actual: { captures: [], interactions: [] },
        missing: { captures: [], interactions: [] },
      },
      captures: [
        {
          id: 'capture.people.mobile',
          routeId: 'people',
          viewport: { width: 390, height: 844 },
          screenshotPath: 'audit/screenshots/people-mobile.png',
          document: {
            scrollWidth: 794,
            clientWidth: 390,
            scrollHeight: 1200,
            clientHeight: 844,
          },
          elements: [
            {
              id: 'invite-action',
              role: 'action',
              visible: true,
              clipped: true,
              rect: { width: 90, height: 40 },
            },
            {
              id: 'person-avatar',
              role: 'avatar',
              visible: true,
              clipped: false,
              rect: { width: 240, height: 34 },
              flexShrink: 1,
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              textAlign: 'left',
            },
            {
              id: 'person-name',
              role: 'table-primary-text',
              visible: true,
              clipped: false,
              rect: { width: 120, height: 18 },
              fontSize: 12,
            },
            {
              id: 'statistics-section',
              role: 'section',
              visible: true,
              clipped: false,
              rect: { width: 360, height: 120 },
              gapBefore: 8,
              panelPadding: 20,
            },
          ],
        },
      ],
      interactions: [
        {
          id: 'select-person',
          flowId: 'select-person',
          routeId: 'people',
          kind: 'selection',
          expected: 'aria-pressed becomes true',
          observed: 'aria-pressed remained false',
          passed: false,
          ruleRefs: [],
        },
      ],
      consoleMessages: [
        {
          routeId: 'people',
          level: 'error',
          message: 'Hydration failed',
          source: 'browser-console',
          recordedAt: new Date().toISOString(),
        },
      ],
      accessibilityChecks: [
        {
          id: 'modal-focus-return',
          routeId: 'people',
          expected: 'focus returns to invite trigger',
          observed: 'focus moved to body',
          passed: false,
          ruleRefs: [],
        },
      ],
      perceptualObservations: [],
    },
  });
  assert.equal(result.findings.length, 8);
  assert.equal(result.calibrationCandidates.length, 2);
  assert.ok(
    result.findings.every((finding) => finding.epistemicStatus === 'observed'),
  );
  assert.ok(
    result.calibrationCandidates.every(
      (candidate) =>
        candidate.epistemicStatus === 'proposed' &&
        candidate.acceptanceRequired,
    ),
  );
});
