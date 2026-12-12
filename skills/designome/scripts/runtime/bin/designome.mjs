#!/usr/bin/env node

import path from 'node:path';
import {
  loadContextInput,
  validateContext,
  validateContextView,
  writeContext,
} from '../src/runtime/context.mjs';
import { compareContext } from '../src/runtime/context-compare.mjs';
import { writeContextSession } from '../src/runtime/context-session.mjs';
import {
  stageScaffold,
  validateStageEnvelope,
} from '../src/runtime/context-stage.mjs';
import { writeIfChanged, writeJsonIfChanged } from '../src/runtime/files.mjs';

import { runAudit } from '../src/runtime/audit.mjs';
import {
  assertValidDesignDna,
  loadConceptMatrix,
  summarizeFacetCoverage,
  validateDesignDna,
} from '../src/runtime/design-dna.mjs';
import { expandDesignDna } from '../src/runtime/dna-authoring.mjs';
import { renderMatrixBrief } from '../src/runtime/matrix-brief.mjs';
import { fidelityReadiness } from '../src/runtime/fidelity.mjs';
import {
  prepareCalibration,
  prepareBenchmark,
  evaluateBenchmark,
} from '../src/runtime/benchmark.mjs';
import { discoverProject } from '../src/runtime/project-context.mjs';
import { doctorProject } from '../src/runtime/doctor.mjs';
import { DesignomeError } from '../src/runtime/errors.mjs';
import { readJson } from '../src/runtime/files.mjs';
import {
  installDesignDna,
  verifyInstallation,
} from '../src/runtime/install.mjs';
import { initializeRun } from '../src/runtime/run.mjs';
import { loadRequestContract } from '../src/runtime/request-contract.mjs';
import { measureComposition } from '../src/runtime/composition.mjs';
import {
  cropSource,
  measureSource,
} from '../src/runtime/source-measurement.mjs';
import {
  initializeWorkflow,
  resumeWorkflow,
} from '../src/runtime/orchestrator.mjs';

function parseArguments(values) {
  const options = new Map();
  const positionals = [];
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (!value.startsWith('--')) {
      positionals.push(value);
      continue;
    }
    const name = value.slice(2);
    if (
      [
        'dry-run',
        'instructions-reviewed',
        'implementation-authorized',
        'browser-install-authorized',
        'overwrite',
        'require-accepted',
        'require-fidelity',
        'resume',
        'accept-dna',
        'help',
      ].includes(name)
    ) {
      options.set(name, true);
      continue;
    }
    const next = values[index + 1];
    if (next === undefined || next.startsWith('--')) {
      throw new DesignomeError(`Missing value for --${name}`, {
        code: 'INVALID_ARGUMENTS',
      });
    }
    index += 1;
    const existing = options.get(name);
    options.set(
      name,
      existing === undefined
        ? next
        : Array.isArray(existing)
          ? [...existing, next]
          : [existing, next],
    );
  }
  return { options, positionals };
}

function option(
  parsed,
  name,
  { required = false, multiple = false, fallback = undefined } = {},
) {
  const value = parsed.options.get(name);
  if (value === undefined) {
    if (required)
      throw new DesignomeError(`--${name} is required`, {
        code: 'INVALID_ARGUMENTS',
      });
    return fallback;
  }
  if (multiple) return Array.isArray(value) ? value : [value];
  if (Array.isArray(value)) {
    throw new DesignomeError(`--${name} may only be supplied once`, {
      code: 'INVALID_ARGUMENTS',
    });
  }
  return value;
}

function assertArguments(parsed, allowedOptions) {
  if (parsed.positionals.length > 0) {
    throw new DesignomeError(
      `Unexpected positional arguments: ${parsed.positionals.join(', ')}`,
      { code: 'INVALID_ARGUMENTS' },
    );
  }
  for (const name of parsed.options.keys()) {
    if (!allowedOptions.includes(name)) {
      throw new DesignomeError(`Unknown option: --${name}`, {
        code: 'INVALID_ARGUMENTS',
      });
    }
  }
}

function assertSamePath(actual, expected, label) {
  if (path.resolve(actual) !== path.resolve(expected)) {
    throw new DesignomeError(`${label} does not match the request contract`, {
      code: 'REQUEST_INPUT_MISMATCH',
      details: {
        actual: path.resolve(actual),
        expected: path.resolve(expected),
      },
    });
  }
}

function assertSameValue(actual, expected, label) {
  if (actual !== expected) {
    throw new DesignomeError(`${label} does not match the request contract`, {
      code: 'REQUEST_INPUT_MISMATCH',
      details: { actual, expected },
    });
  }
}

function assertSameStringList(actual, expected, label) {
  const actualValues = [...actual].sort();
  const expectedValues = [...expected].sort();
  if (JSON.stringify(actualValues) !== JSON.stringify(expectedValues)) {
    throw new DesignomeError(`${label} does not match the request contract`, {
      code: 'REQUEST_INPUT_MISMATCH',
      details: { actual: actualValues, expected: expectedValues },
    });
  }
}

function printHelp() {
  process.stdout.write(`Designome deterministic helper\n\nCommands:\n`);
  process.stdout.write(
    '  calibration-prepare --dna <draft.json> --output <new-directory> [--platform <web|native>]\n',
  );
  process.stdout.write(
    '  benchmark-prepare --dna <draft-or-accepted.json> --corpus <corpus.json> --output <new-directory>\n  benchmark-evaluate --plan <plan.json> --evidence <evidence.json> --output <report.json>\n',
  );
  process.stdout.write(
    '  context --spec <context-input.json> --output <directory>\n' +
      '  context-session --spec <context-input.json> --output <directory> [--host-context <id>] [--retained <receipt>] [--resume]\n' +
      '    Read readPath completely. Only confirm a retained base in the same uninterrupted host context.\n' +
      '  context-compare --spec <context-input.json> [--spec <next.json>] [--usage <host-usage.json>]\n' +
      '  context-compare --run <deliveries.json> [--run <other.json>] [--usage <host-usage.json>]\n' +
      '  validate-context --spec <context-input.json> --file <pack.json> [--view <view.json>]\n' +
      '  context-stages --spec <context-input.json> --pack <pack.json> --output <ledger.json>\n' +
      '  validate-stage --spec <context-input.json> --pack <pack.json> --file <stage.json>\n',
  );
  process.stdout.write(
    '  Extraction context option: --context-mode full|lossless-pack|shadow (default: full)\n',
  );
  process.stdout.write(
    `  run --source <capture> [--source <capture>] --project <dir> [--workspace <dir>] [--request <normalized-request.json>] [--provider <name>] [--css-entry <file>]\n`,
  );
  process.stdout.write(
    `  run --resume [--workspace <dir>] [--accept-dna] [--host-event <event>] [--evidence <file>]\n`,
  );
  process.stdout.write(
    `  extract --output <dir> --source <capture> [--source <capture>] [--request <normalized-request.json>] [--motion <mode>] [--project <dir>]\n`,
  );
  process.stdout.write(
    `  init-run --output <dir> --image <file> [--image <file>] [--request <normalized-request.json>] [--motion <mode>] [--project <dir>]\n`,
  );
  process.stdout.write(
    '  crop-source --image <image> --region <x,y,width,height> --out <new.png>\n' +
      '  inspect-vision --image <image> --mode <contours|ocr|both> [--region <x,y,width,height>]\n' +
      '  measure-composition --plan <json> --image <source-image> [--render <render-image>]\n' +
      '  measure-source --image <image> [--region <x,y,width,height>] [--min-delta <1-255>] [--annotation <new.png>]\n',
  );
  process.stdout.write(
    `  validate-request --file <normalized-request.json> [--operation <extract|install|audit>]\n`,
  );
  process.stdout.write(
    `  matrix-brief --output <file.md>\n` +
      `  expand-dna --file <authoring-dna.json> --output <design-dna.json> [--require-fidelity]\n` +
      `  validate-dna --file <design-dna.json> [--require-accepted] [--require-fidelity]\n`,
  );
  process.stdout.write(
    `  install --dna <file> --project <dir> [--request <normalized-request.json>] [--css-entry <file>] [--scope <selector>] [--docs-dir <dir>] [--rule-precedence <mode>] [--existing-rules <path>] [--styling <strategy>] [--ui-kit <auto|none|shadcn>] --dry-run\n`,
  );
  process.stdout.write(
    `  install --dna <file> --project <dir> [options] --instructions-reviewed\n`,
  );
  process.stdout.write(`  verify-install --project <dir>\n`);
  process.stdout.write(
    `  discover --project <dir> [--frontend <workspace-relative-dir>] [--css-entry <file>]\n`,
  );
  process.stdout.write(
    `  doctor --project <dir> [--dna <accepted-design-dna.json>]\n`,
  );
  process.stdout.write(
    `  audit --project <dir> [--request <normalized-request.json>] [--config <file>] [--output <dir>] [--provider <name>] [--evidence <file>] [--mode <report|repair>] [--max-passes <1|2|3>] [--implementation-authorized] [--browser-install-authorized] [--dry-run] [--overwrite]\n`,
  );
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  if (!command || command === 'help' || command === '--help') {
    printHelp();
    return;
  }
  const parsed = parseArguments(rest);
  if (parsed.options.get('help')) {
    printHelp();
    return;
  }

  let result;
  if (command === 'context') {
    assertArguments(parsed, ['spec', 'output', 'help']);
    result = await writeContext({
      specPath: option(parsed, 'spec', { required: true }),
      outputDirectory: option(parsed, 'output', { required: true }),
    });
  } else if (command === 'context-session') {
    assertArguments(parsed, [
      'spec',
      'output',
      'host-context',
      'retained',
      'resume',
      'help',
    ]);
    result = await writeContextSession({
      specPath: option(parsed, 'spec', { required: true }),
      outputDirectory: option(parsed, 'output', { required: true }),
      hostContext: option(parsed, 'host-context'),
      retained: option(parsed, 'retained'),
      resume: option(parsed, 'resume'),
    });
  } else if (command === 'context-compare') {
    assertArguments(parsed, ['spec', 'run', 'usage', 'help']);
    result = await compareContext({
      specPaths: option(parsed, 'spec', {
        multiple: true,
        required: !parsed.options.has('run'),
      }),
      runPaths: option(parsed, 'run', { multiple: true }),
      usagePath: option(parsed, 'usage'),
    });
  } else if (command === 'validate-context') {
    assertArguments(parsed, ['spec', 'file', 'view', 'help']);
    const pack = await readJson(option(parsed, 'file', { required: true }));
    const input = await loadContextInput(
      option(parsed, 'spec', { required: true }),
    );
    result = parsed.options.has('view')
      ? await validateContextView(
          await readJson(option(parsed, 'view')),
          pack,
          input,
        )
      : await validateContext(pack, input);
  } else if (['context-stages', 'validate-stage'].includes(command)) {
    assertArguments(parsed, [
      'spec',
      'pack',
      command === 'context-stages' ? 'output' : 'file',
      'help',
    ]);
    const pack = await readJson(option(parsed, 'pack', { required: true }));
    await validateContext(
      pack,
      await loadContextInput(option(parsed, 'spec', { required: true })),
    );
    if (command === 'context-stages') {
      const output = path.resolve(option(parsed, 'output', { required: true }));
      result = {
        output,
        action: await writeJsonIfChanged(output, stageScaffold(pack)),
        status: 'scaffold-only',
      };
    } else
      result = validateStageEnvelope(
        await readJson(option(parsed, 'file', { required: true })),
        pack,
      );
  } else if (command === 'run') {
    assertArguments(parsed, [
      'context-mode',
      'source',
      'request',
      'project',
      'workspace',
      'motion',
      'provider',
      'css-entry',
      'resume',
      'accept-dna',
      'host-event',
      'evidence',
      'help',
    ]);
    const resume = Boolean(parsed.options.get('resume'));
    if (resume) {
      if (
        parsed.options.has('source') ||
        parsed.options.has('context-mode') ||
        parsed.options.has('project') ||
        parsed.options.has('request')
      ) {
        throw new DesignomeError(
          '--resume cannot be combined with --source, --project, --request, or --context-mode',
          { code: 'INVALID_ARGUMENTS' },
        );
      }
      result = await resumeWorkflow({
        workspacePath: option(parsed, 'workspace', { fallback: process.cwd() }),
        acceptDesignDna: Boolean(parsed.options.get('accept-dna')),
        hostEvent: option(parsed, 'host-event', { fallback: null }),
        evidencePath: option(parsed, 'evidence', { fallback: null }),
      });
    } else {
      if (
        parsed.options.has('accept-dna') ||
        parsed.options.has('host-event')
      ) {
        throw new DesignomeError(
          '--accept-dna and --host-event require --resume',
          { code: 'INVALID_ARGUMENTS' },
        );
      }
      result = await initializeWorkflow({
        sourcePaths: option(parsed, 'source', {
          required: true,
          multiple: true,
        }),
        projectPath: option(parsed, 'project', { required: true }),
        workspacePath: option(parsed, 'workspace', { fallback: process.cwd() }),
        motionMode: option(parsed, 'motion', { fallback: 'off' }),
        provider: option(parsed, 'provider', { fallback: 'auto' }),
        cssEntry: option(parsed, 'css-entry', { fallback: null }),
        requestContractPath: option(parsed, 'request', { fallback: null }),
        contextMode: option(parsed, 'context-mode', { fallback: 'full' }),
      });
    }
  } else if (command === 'extract') {
    assertArguments(parsed, [
      'context-mode',
      'output',
      'source',
      'request',
      'motion',
      'project',
      'help',
    ]);
    result = await initializeRun({
      outputDirectory: option(parsed, 'output', { required: true }),
      imagePaths: option(parsed, 'source', { required: true, multiple: true }),
      motionMode: option(parsed, 'motion', { fallback: 'off' }),
      targetProjectPath: option(parsed, 'project', { fallback: null }),
      requestContractPath: option(parsed, 'request', { fallback: null }),
      contextMode: option(parsed, 'context-mode', { fallback: 'full' }),
    });
    result = {
      ...result,
      executionOwner: 'host-agent',
      handoff:
        'The runtime initialized deterministic evidence metadata. Invoke the extract operation of the designome skill for host-model visual reasoning.',
    };
  } else if (command === 'init-run') {
    assertArguments(parsed, [
      'context-mode',
      'output',
      'image',
      'request',
      'motion',
      'project',
      'help',
    ]);
    result = await initializeRun({
      outputDirectory: option(parsed, 'output', { required: true }),
      imagePaths: option(parsed, 'image', { required: true, multiple: true }),
      motionMode: option(parsed, 'motion', { fallback: 'off' }),
      targetProjectPath: option(parsed, 'project', { fallback: null }),
      requestContractPath: option(parsed, 'request', { fallback: null }),
      contextMode: option(parsed, 'context-mode', { fallback: 'full' }),
    });
  } else if (command === 'crop-source') {
    assertArguments(parsed, ['image', 'region', 'out']);
    result = await cropSource({
      imagePath: option(parsed, 'image', { required: true }),
      region: option(parsed, 'region', { required: true }),
      outputPath: option(parsed, 'out', { required: true }),
    });
  } else if (command === 'inspect-vision') {
    assertArguments(parsed, ['image', 'region', 'mode']);
    const { inspectVision } = await import('../src/runtime/vision.mjs');
    result = await inspectVision({
      imagePath: option(parsed, 'image', { required: true }),
      mode: option(parsed, 'mode', { required: true }),
      region: option(parsed, 'region'),
    });
  } else if (command === 'measure-composition') {
    assertArguments(parsed, ['plan', 'image', 'render']);
    result = await measureComposition(
      await readJson(option(parsed, 'plan', { required: true })),
      option(parsed, 'image', { required: true }),
      option(parsed, 'render'),
    );
  } else if (command === 'measure-source') {
    assertArguments(parsed, ['image', 'region', 'min-delta', 'annotation']);
    result = await measureSource({
      imagePath: option(parsed, 'image', { required: true }),
      region: option(parsed, 'region'),
      minimumDelta: option(parsed, 'min-delta'),
      annotationPath: option(parsed, 'annotation'),
    });
  } else if (command === 'validate-request') {
    assertArguments(parsed, ['file', 'operation', 'help']);
    const request = await loadRequestContract(
      option(parsed, 'file', { required: true }),
      {
        expectedOperation: option(parsed, 'operation', { fallback: null }),
      },
    );
    result = {
      valid: true,
      validationLayer: 'runtime-semantic',
      file: request.absolutePath,
      requestId: request.contract.requestId,
      operation: request.contract.operation,
      interpretationStatus: request.contract.interpretation.status,
    };
  } else if (command === 'calibration-prepare') {
    assertArguments(parsed, ['dna', 'output', 'platform', 'help']);
    result = await prepareCalibration({
      dnaPath: option(parsed, 'dna', { required: true }),
      outputDirectory: option(parsed, 'output', { required: true }),
      platform: option(parsed, 'platform', { fallback: 'web' }),
    });
  } else if (command === 'benchmark-prepare') {
    assertArguments(parsed, ['dna', 'corpus', 'output', 'help']);
    result = await prepareBenchmark({
      dnaPath: option(parsed, 'dna', { required: true }),
      corpusPath: option(parsed, 'corpus', { required: true }),
      outputDirectory: option(parsed, 'output', { required: true }),
    });
  } else if (command === 'benchmark-evaluate') {
    assertArguments(parsed, ['plan', 'evidence', 'output', 'help']);
    result = await evaluateBenchmark({
      planPath: option(parsed, 'plan', { required: true }),
      evidencePath: option(parsed, 'evidence', { required: true }),
      outputPath: option(parsed, 'output', { required: true }),
    });
  } else if (command === 'matrix-brief') {
    assertArguments(parsed, ['output', 'help']);
    const output = path.resolve(option(parsed, 'output', { required: true }));
    const brief = renderMatrixBrief(await loadConceptMatrix());
    result = {
      output,
      action: await writeIfChanged(output, brief),
      characters: brief.length,
    };
  } else if (command === 'expand-dna') {
    assertArguments(parsed, ['file', 'output', 'require-fidelity', 'help']);
    const filePath = path.resolve(option(parsed, 'file', { required: true }));
    const output = path.resolve(option(parsed, 'output', { required: true }));
    const { dna, filled } = expandDesignDna(await readJson(filePath));
    const action = await writeJsonIfChanged(output, dna);
    const errors = await validateDesignDna(dna, {
      requireFidelity: Boolean(parsed.options.get('require-fidelity')),
    });
    result = {
      valid: errors.length === 0,
      validationLayer: 'runtime-semantic',
      output,
      action,
      filled,
      errorCount: errors.length,
      errors: errors.slice(0, 50),
    };
    if (errors.length > 0) process.exitCode = 1;
  } else if (command === 'validate-dna') {
    assertArguments(parsed, [
      'file',
      'require-accepted',
      'require-fidelity',
      'help',
    ]);
    const filePath = path.resolve(option(parsed, 'file', { required: true }));
    const dna = await readJson(filePath);
    await assertValidDesignDna(dna, {
      requireAccepted: Boolean(parsed.options.get('require-accepted')),
      requireFidelity: Boolean(parsed.options.get('require-fidelity')),
    });
    result = {
      valid: true,
      validationLayer: 'runtime-semantic',
      file: filePath,
      documentId: dna.documentId,
      status: dna.status,
      revision: dna.revision.number,
      ...(dna.coverage ? { facetCoverage: summarizeFacetCoverage(dna) } : {}),
      fidelity: fidelityReadiness(dna),
    };
  } else if (command === 'install') {
    assertArguments(parsed, [
      'dna',
      'project',
      'request',
      'css-entry',
      'scope',
      'docs-dir',
      'rule-precedence',
      'existing-rules',
      'styling',
      'ui-kit',
      'dry-run',
      'instructions-reviewed',
      'help',
    ]);
    const installInput = {
      dnaPath: option(parsed, 'dna', { required: true }),
      projectPath: option(parsed, 'project', { required: true }),
      cssEntry: option(parsed, 'css-entry', { fallback: null }),
      scope: option(parsed, 'scope', { fallback: ':root' }),
      documentationDirectory: option(parsed, 'docs-dir', {
        fallback: 'docs/designome',
      }),
      rulePrecedence: option(parsed, 'rule-precedence', {
        fallback: 'complement',
      }),
      existingRulePaths: option(parsed, 'existing-rules', {
        fallback: [],
        multiple: true,
      }),
      stylingStrategy: option(parsed, 'styling', { fallback: 'auto' }),
      uiKitPreference: option(parsed, 'ui-kit', { fallback: 'auto' }),
      dryRun: Boolean(parsed.options.get('dry-run')),
      instructionsReviewed: Boolean(
        parsed.options.get('instructions-reviewed'),
      ),
    };
    const installRequestPath = option(parsed, 'request', { fallback: null });
    if (installRequestPath) {
      const request = await loadRequestContract(installRequestPath, {
        expectedOperation: 'install',
        requireExecutable: true,
      });
      const parameters = request.contract.parameters;
      assertSamePath(
        installInput.projectPath,
        parameters.projectPath,
        'project',
      );
      assertSamePath(installInput.dnaPath, parameters.dnaPath, 'Design DNA');
      assertSameValue(
        installInput.cssEntry,
        parameters.options.cssEntry,
        'CSS entry',
      );
      assertSameValue(
        installInput.scope,
        parameters.options.scope,
        'CSS scope',
      );
      assertSameValue(
        installInput.documentationDirectory,
        parameters.options.documentationDirectory,
        'documentation directory',
      );
      assertSameValue(
        installInput.rulePrecedence,
        parameters.options.rulePrecedence,
        'rule precedence',
      );
      assertSameValue(
        installInput.stylingStrategy,
        parameters.options.stylingStrategy,
        'styling strategy',
      );
      assertSameValue(
        installInput.uiKitPreference,
        parameters.options.uiKitPreference,
        'UI kit preference',
      );
      assertSameStringList(
        installInput.existingRulePaths,
        parameters.options.existingRulePaths,
        'existing rule paths',
      );
      if (!installInput.dryRun && !parameters.writesAuthorized) {
        throw new DesignomeError(
          'The request contract does not authorize installation writes',
          { code: 'REQUEST_AUTHORIZATION_MISSING' },
        );
      }
    }
    result = await installDesignDna(installInput);
    if (result.status === 'conflict') process.exitCode = 2;
  } else if (command === 'verify-install') {
    assertArguments(parsed, ['project', 'help']);
    result = await verifyInstallation({
      projectPath: option(parsed, 'project', { required: true }),
    });
    if (!result.valid) process.exitCode = 1;
  } else if (command === 'discover') {
    assertArguments(parsed, ['project', 'frontend', 'css-entry', 'help']);
    result = await discoverProject({
      projectPath: option(parsed, 'project', { required: true }),
      frontend: option(parsed, 'frontend', { fallback: null }),
      cssEntry: option(parsed, 'css-entry', { fallback: null }),
    });
  } else if (command === 'doctor') {
    assertArguments(parsed, ['project', 'dna', 'help']);
    result = await doctorProject({
      projectPath: option(parsed, 'project', { required: true }),
      dnaPath: option(parsed, 'dna', { fallback: null }),
      requireDna: true,
    });
    if (result.status !== 'passed') process.exitCode = 1;
  } else if (command === 'audit') {
    assertArguments(parsed, [
      'project',
      'request',
      'config',
      'output',
      'evidence',
      'provider',
      'mode',
      'max-passes',
      'implementation-authorized',
      'browser-install-authorized',
      'dry-run',
      'overwrite',
      'help',
    ]);
    const auditInput = {
      projectPath: option(parsed, 'project', { required: true }),
      configPath: option(parsed, 'config', {
        fallback: '.designome/audit.config.json',
      }),
      outputDirectory: option(parsed, 'output', { fallback: null }),
      evidencePath: option(parsed, 'evidence', { fallback: null }),
      provider: option(parsed, 'provider', { fallback: 'auto' }),
      mode: option(parsed, 'mode', { fallback: 'report' }),
      maximumRepairPasses: option(parsed, 'max-passes', { fallback: '2' }),
      implementationAuthorized: Boolean(
        parsed.options.get('implementation-authorized'),
      ),
      browserInstallAuthorized: Boolean(
        parsed.options.get('browser-install-authorized'),
      ),
      dryRun: Boolean(parsed.options.get('dry-run')),
      overwrite: Boolean(parsed.options.get('overwrite')),
    };
    const auditRequestPath = option(parsed, 'request', { fallback: null });
    if (auditRequestPath) {
      const request = await loadRequestContract(auditRequestPath, {
        expectedOperation: 'audit',
        requireExecutable: true,
      });
      const parameters = request.contract.parameters;
      assertSamePath(auditInput.projectPath, parameters.projectPath, 'project');
      if (parameters.dnaPath)
        assertSamePath(
          parameters.dnaPath,
          path.join(auditInput.projectPath, '.designome/design-dna.json'),
          'installed DNA',
        );
      auditInput.focus = {
        axisRefs: parameters.focusAxisRefs,
        conceptRefs: parameters.focusConceptRefs,
        uiDomainRefs: parameters.focusUiDomainRefs,
      };
      assertSameValue(auditInput.mode, parameters.mode, 'audit mode');
      assertSameValue(
        auditInput.provider,
        parameters.provider,
        'audit provider',
      );
      assertSameValue(
        auditInput.implementationAuthorized,
        parameters.implementationAuthorized,
        'implementation authorization',
      );
      assertSameValue(
        auditInput.browserInstallAuthorized,
        parameters.browserInstallAuthorized,
        'browser installation authorization',
      );
    }
    result = await runAudit(auditInput);
  } else {
    throw new DesignomeError(`Unknown command: ${command}`, {
      code: 'UNKNOWN_COMMAND',
    });
  }

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

// A closed pipe (for example `designome --help | head`) is not a failure.
process.stdout.on('error', (error) => {
  if (error.code === 'EPIPE') process.exit(0);
  throw error;
});

main().catch((error) => {
  const normalized =
    error instanceof DesignomeError
      ? error
      : new DesignomeError(error.message, { code: 'UNEXPECTED_ERROR' });
  process.stderr.write(
    `${JSON.stringify(
      {
        error: normalized.code,
        message: normalized.message,
        details: normalized.details,
      },
      null,
      2,
    )}\n`,
  );
  process.exitCode = normalized.exitCode;
});
