// Read-only, dependency-free entry point for both project-local skill hosts.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { digest, graphify, renderTaskBrief } from './brief-projection.mjs';

const root = path.resolve(import.meta.dirname, '../../../..');
const skill = path
  .relative(root, path.dirname(import.meta.dirname))
  .split(path.sep)
  .join('/');
const read = (name) => fs.readFile(path.join(root, name));
const manifest = JSON.parse(await read('.designome/manifest.json'));
const files = new Map(
  manifest.managedArtifacts
    .filter((item) => item.kind === 'file')
    .map((item) => [item.path, item.sha256]),
);

async function managed(name) {
  if (
    !files.has(name) ||
    name.split(/[\\/]/u).includes('..') ||
    path.isAbsolute(name)
  )
    throw new Error('Unmanaged installation path');
  const bytes = await read(name);
  if (digest(bytes) !== files.get(name))
    throw new Error('Modified managed file: ' + name);
  return bytes;
}

// Never fall back to a modified README. The manifest is the same local trust
// anchor as verify-install, not a signature or an independent acceptance.
const directory = manifest.adapter.documentationDirectory;
const full = await managed(directory + '/README.md');
const { values, tokens } = parseArgs({
  options: {
    mode: { type: 'string', default: 'full' },
    scope: { type: 'string' },
    verify: { type: 'string' },
  },
  tokens: true,
});
const { mode, scope, verify } = values;
const inspect = mode === 'catalog' || mode === 'graphify';

async function run() {
  if (
    new Set(tokens.map((item) => item.name)).size !== tokens.length ||
    !['full', 'task', 'shadow', 'catalog', 'graphify'].includes(mode) ||
    ((inspect || mode === 'full') &&
      (scope !== undefined || verify !== undefined))
  )
    throw new Error('Invalid or ambiguous mode or arguments');
  if (mode === 'full') return { text: full, mode };
  await managed(skill + '/scripts/ui-brief.mjs');
  await managed(skill + '/scripts/brief-projection.mjs');
  const bytes = await managed('.designome/design-dna.json');
  const dna = JSON.parse(bytes);
  const binding = manifest.dna;
  if (
    dna.status !== 'accepted' ||
    dna.schemaVersion !== '0.3.0' ||
    binding.sha256 !== digest(bytes) ||
    binding.documentId !== dna.documentId ||
    binding.revision !== dna.revision.number
  )
    throw new Error('Stale or unsupported DNA binding');

  if (mode === 'catalog') {
    const components = dna.componentPatterns.map(
      ({ id, name, purpose, states }) => ({
        id,
        name,
        purpose,
        states: states.map((state) => state.name),
      }),
    );
    return { text: JSON.stringify({ ...binding, components }) + '\n', mode };
  }
  if (mode === 'graphify')
    return { text: JSON.stringify(graphify(dna, binding)) + '\n', mode };

  if (!scope) throw new Error('Explicit task scope required');
  const guidance = JSON.parse(
    await managed(skill + '/references/brief-context.json'),
  );
  if (guidance.version !== '1.0.0')
    throw new Error('Unsupported UI brief version');
  const task = JSON.parse(await fs.readFile(scope, 'utf8'));
  const inputs = {
    dna,
    scope: task,
    guidance,
    directory,
    binding: { version: guidance.version, ...binding },
  };
  const { text: candidate, fragments } = renderTaskBrief(inputs);
  // No cached selection, metadata or graph can authorize its own contents.
  if (
    verify !== undefined &&
    !(await fs.readFile(verify)).equals(Buffer.from(candidate))
  )
    throw new Error('Task brief differs from the rebuilt projection');
  for (const name of fragments) await managed(directory + '/' + name);
  return {
    text: mode === 'shadow' ? full : candidate,
    mode,
    candidateBytes: Buffer.byteLength(candidate),
    candidateHash: digest(candidate),
  };
}

try {
  const { text, ...report } = await run();
  if (!inspect)
    console.error(JSON.stringify({ ...report, fullBytes: full.length }));
  process.stdout.write(text);
} catch (error) {
  if (inspect) throw error;
  console.error(
    JSON.stringify({
      mode: 'full',
      fallback: true,
      reason: error.message,
      fullBytes: full.length,
    }),
  );
  process.stdout.write(full);
}
