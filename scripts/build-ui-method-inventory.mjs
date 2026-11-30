#!/usr/bin/env node

import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const skillRoot = path.join(repositoryRoot, 'skill-sources', 'designome-ui');
const inventoryPath = path.join(
  skillRoot,
  'references',
  'method-inventory.json',
);

const sources = {
  checklist: {
    repository: 'https://github.com/Checklist-Design/skills',
    commit: 'bfae71e507b1b7c03c12e0756402b60eb80f5d14',
    license: 'MIT',
    licensePath: 'references/vendor/checklist-design/LICENSE',
  },
  emil: {
    repository: 'https://github.com/emilkowalski/skills',
    commit: 'cdc447ac47ade70daa931b5134a56f9ba0b26e95',
    license: 'MIT',
    licensePath: 'references/vendor/emilkowalski-skills/LICENSE',
  },
  jakub: {
    repository: 'https://github.com/jakubkrehel/skills',
    commit: '672ae44ace6aaed65b86cbb1e2fd6fbea0e79578',
    license: 'MIT',
    licensePath: 'references/vendor/jakubkrehel-skills/LICENSE',
  },
  openai: {
    repository: 'https://github.com/openai/plugins',
    commit: '981b02c0c44058b595f3b4180002c3ae3c806d40',
    license: 'MIT',
    licensePath: 'references/vendor/openai-build-web-apps/LICENSE',
    licenseDeclarationPath:
      'references/vendor/openai-build-web-apps/plugin.json',
  },
};

const definitions = [
  ...[
    'better-accessibility',
    'better-colors',
    'better-interface',
    'better-layout',
    'better-motion',
    'better-typography',
    'better-ui',
    'better-writing',
  ].map((id) => ({
    id,
    source: 'jakub',
    directory: `references/vendor/jakubkrehel-skills/${id}`,
    upstreamDirectory: `skills/${id}`,
    portableFallback:
      id === 'better-motion'
        ? 'references/interaction-motion.md'
        : 'references/visual-quality.md',
  })),
  ...[
    ['emil-design-eng', 'references/interaction-motion.md'],
    ['review-animations', 'references/interaction-motion.md'],
    ['mobile-native', 'references/responsive-stress.md'],
    ['break-ui', 'references/responsive-stress.md'],
    ['learn-taste', 'references/taste-learning.md'],
  ].map(([id, portableFallback]) => ({
    id,
    source: 'emil',
    directory: `references/vendor/emilkowalski-skills/${id}`,
    upstreamDirectory: `skills/${id}`,
    portableFallback,
  })),
  {
    id: 'frontend-testing-debugging',
    source: 'openai',
    directory:
      'references/vendor/openai-build-web-apps/frontend-testing-debugging',
    upstreamDirectory:
      'plugins/build-web-apps/skills/frontend-testing-debugging',
    portableFallback: 'references/rendered-evidence.md',
  },
  {
    id: 'shadcn',
    source: 'openai',
    directory: 'references/vendor/openai-build-web-apps/shadcn',
    upstreamDirectory: 'plugins/build-web-apps/skills/shadcn-best-practices',
    portableFallback: 'references/implementation-quality.md',
  },
  {
    id: 'react-best-practices',
    source: 'openai',
    directory: 'references/vendor/openai-build-web-apps/react-best-practices',
    upstreamDirectory: 'plugins/build-web-apps/skills/react-best-practices',
    portableFallback: 'references/implementation-quality.md',
    requiredNames: new Set(['procedure.md', 'AGENTS.md']),
  },
  {
    id: 'checklist-design',
    source: 'checklist',
    directory: 'references/vendor/checklist-design',
    upstreamDirectory: '.',
    portableFallback: 'references/holistic-review.md',
    requiredNames: new Set([
      'procedure.md',
      'references/audit.md',
      'references/critique.md',
      'references/index.md',
    ]),
  },
];

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

function lineCount(text) {
  if (text.length === 0) return 0;
  const count = text.split(/\r?\n/u).length;
  return /\r?\n$/u.test(text) ? count - 1 : count;
}

async function collectMarkdown(directory) {
  const files = [];
  for (const entry of await fs.readdir(directory, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
    files.push(path.join(entry.parentPath, entry.name));
  }
  return files.sort((left, right) => left.localeCompare(right));
}

async function describeFile(absolutePath) {
  const bytes = await fs.readFile(absolutePath);
  const text = bytes.toString('utf8');
  return {
    path: path.relative(skillRoot, absolutePath).split(path.sep).join('/'),
    sha256: sha256(bytes),
    lineCount: lineCount(text),
  };
}

export async function buildMethodInventory() {
  const methods = [];
  for (const definition of definitions) {
    const source = sources[definition.source];
    const absoluteDirectory = path.join(skillRoot, definition.directory);
    const markdown = await collectMarkdown(absoluteDirectory);
    const described = await Promise.all(markdown.map(describeFile));
    const requiredFiles = [];
    const routedFiles = [];
    for (const file of described) {
      const localName = path
        .relative(absoluteDirectory, path.join(skillRoot, file.path))
        .split(path.sep)
        .join('/');
      const required = definition.requiredNames
        ? definition.requiredNames.has(localName)
        : true;
      (required ? requiredFiles : routedFiles).push(file);
    }
    if (!requiredFiles.some((file) => file.path.endsWith('/procedure.md'))) {
      throw new Error(`${definition.id} has no required procedure.md`);
    }
    methods.push({
      id: definition.id,
      distribution: 'bundled-full',
      entrypoint: `${definition.directory}/procedure.md`,
      portableFallback: definition.portableFallback,
      source: {
        repository: source.repository,
        commit: source.commit,
        sourceUrl: `${source.repository}/tree/${source.commit}/${definition.upstreamDirectory}`,
        license: source.license,
        licensePath: source.licensePath,
        ...(source.licenseDeclarationPath
          ? { licenseDeclarationPath: source.licenseDeclarationPath }
          : {}),
      },
      requiredFiles,
      routedFiles,
    });
  }
  return {
    schemaVersion: '1.0.0',
    policy: {
      default: 'bundled-full',
      fallback:
        'portable-fallback is allowed only when redistribution is not authorized',
    },
    methods,
  };
}

export async function serializeMethodInventory() {
  return `${JSON.stringify(await buildMethodInventory(), null, 2)}\n`;
}

async function main() {
  const expected = await serializeMethodInventory();
  if (process.argv.includes('--check')) {
    let current = '';
    try {
      current = await fs.readFile(inventoryPath, 'utf8');
    } catch {
      // The mismatch message below also covers a missing inventory.
    }
    if (current !== expected) {
      process.stderr.write(
        'UI method inventory is stale; run pnpm build:ui-methods.\n',
      );
      process.exitCode = 1;
      return;
    }
    process.stdout.write('UI method inventory is current.\n');
    return;
  }
  await fs.writeFile(inventoryPath, expected);
  process.stdout.write('Built UI method inventory.\n');
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  await main();
}
