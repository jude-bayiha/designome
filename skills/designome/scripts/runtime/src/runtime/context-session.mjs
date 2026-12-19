import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  contextHash,
  contextViewText,
  loadContextInput,
  matrixFile,
  validateContextView,
  writeContext,
} from './context.mjs';
import { DesignomeError } from './errors.mjs';
import {
  readJson,
  readTextIfExists,
  sha256,
  writeIfChanged,
} from './files.mjs';

const collections = ['axes', 'concepts', 'uiDomains'];

// Only the canonical documents can be inherited. All stage data, including
// every source directive, routing decision and fragment, travels verbatim.
function supplementFor(base, view) {
  const fromBase = {
    packHash: base.packHash,
    documents: [],
    matrixFields: [],
    replaceById: [],
  };
  const context = { ...view.context };
  for (const source of Object.keys(context).sort()) {
    if (source === matrixFile) continue;
    if (isDeepStrictEqual(base.context[source], context[source])) {
      fromBase.documents.push(source);
      delete context[source];
    }
  }
  const matrix = { ...context[matrixFile] };
  const original = base.context[matrixFile];
  for (const key of Object.keys(matrix).sort()) {
    const records = matrix[key];
    const previous = original[key];
    if (isDeepStrictEqual(records, previous)) {
      fromBase.matrixFields.push(key);
      delete matrix[key];
    } else if (
      collections.includes(key) &&
      records.length === previous.length &&
      records.every((record, i) => record.id === previous[i].id)
    ) {
      // Each replacement is a complete projected record. Dropped fields
      // cannot survive by accident when moving to a less detailed stage.
      fromBase.replaceById.push(key);
      matrix[key] = records.filter(
        (record, i) => !isDeepStrictEqual(record, previous[i]),
      );
    }
  }
  context[matrixFile] = matrix;
  return { ...view, fromBase, context };
}

// This is a materializer, not a trust decision. The caller must compare its
// result with the independently compiled view before delivering anything.
export function restoreContextView(base, supplement) {
  const { fromBase, ...view } = supplement;
  if (base.packHash !== fromBase.packHash)
    throw new DesignomeError('Wrong retained context', {
      code: 'INVALID_CONTEXT',
    });
  const inherit = (source, fields) =>
    Object.fromEntries(fields.map((key) => [key, source[key]]));
  const original = base.context[matrixFile];
  const matrix = {
    ...inherit(original, fromBase.matrixFields),
    ...view.context[matrixFile],
  };
  for (const key of fromBase.replaceById) {
    if (!collections.includes(key))
      throw new DesignomeError('Invalid context collection', {
        code: 'INVALID_CONTEXT',
      });
    const replacements = new Map(matrix[key].map((item) => [item.id, item]));
    matrix[key] = original[key].map(
      (item) => replacements.get(item.id) ?? item,
    );
  }
  return {
    ...view,
    context: {
      ...inherit(base.context, fromBase.documents),
      ...view.context,
      [matrixFile]: matrix,
    },
  };
}

export function sessionDelivery(base, view) {
  const complete = contextViewText(view);
  const standalone = (reason) => ({ text: complete, reason });
  if (view.mode !== 'lossless-pack') return standalone('full-execution');
  if (!base) return standalone('no-retained-base');
  // A request bootstrap has no original sources. Once bound, even identical
  // screenshot bytes at different paths must retain their separate identities.
  if (
    base.mode !== view.mode ||
    (base.payload.request &&
      (!isDeepStrictEqual(base.payload.request, view.payload.request) ||
        !isDeepStrictEqual(
          base.payload.sourceHashes,
          view.payload.sourceHashes,
        )))
  )
    return standalone('changed-inputs');
  const supplement = supplementFor(base, view);
  const text = contextViewText(supplement);
  if (Buffer.byteLength(text) >= Buffer.byteLength(complete))
    return standalone('no-byte-saving');
  const restored = restoreContextView(base, JSON.parse(text));
  if (contextViewText(restored) !== complete)
    return standalone('reconstruction-mismatch');
  return { text, reason: null };
}

function receipt(hostContext, view) {
  return `${view.packHash}.${contextHash({ hostContext, view })}`;
}

async function retainedView(output, retained, hostContext) {
  if (!/^[a-f0-9]{64}\.[a-f0-9]{64}$/u.test(retained)) return null;
  const [hash] = retained.split('.');
  // Never follow a path from the receipt or read screenshots named by a cache.
  // The new spec separately reloads originals before any reuse is possible.
  try {
    const text = await readTextIfExists(path.join(output, `${hash}.view.json`));
    if (!text) return null;
    const view = JSON.parse(text);
    if (
      view.mode !== 'lossless-pack' ||
      receipt(hostContext, view) !== retained ||
      contextViewText(view) !== text
    )
      return null;
    const pack = await readJson(path.join(output, `${hash}.json`));
    await validateContextView(view, pack, {
      ...view.payload,
      phase: view.phase,
      axisRef: view.axisRef,
      mode: view.mode,
    });
    return view;
  } catch (error) {
    if (
      error instanceof SyntaxError ||
      error instanceof TypeError ||
      error instanceof DesignomeError ||
      ['ENOENT', 'ENOTDIR', 'EISDIR', 'EACCES'].includes(error.code)
    )
      return null;
    throw error;
  }
}

export async function writeContextSession({
  specPath,
  outputDirectory,
  hostContext,
  retained,
  resume = false,
}) {
  const output = path.resolve(outputDirectory);
  // Look before writing, including when the requested stage is the base.
  const base =
    hostContext?.trim() && retained && !resume
      ? await retainedView(output, retained, hostContext)
      : null;
  const result = await writeContext({ specPath, outputDirectory: output });
  const pack = await readJson(result.packPath);
  const text = await readTextIfExists(result.viewPath);
  const view = JSON.parse(text);
  await validateContextView(view, pack, await loadContextInput(specPath));
  if (text !== contextViewText(view) || pack.packHash !== result.packHash)
    throw new DesignomeError('Context changed during delivery', {
      code: 'INVALID_CONTEXT',
    });

  const canRetain = view.mode === 'lossless-pack' && hostContext?.trim();
  const standalone = (reason) => ({
    ...result,
    delivery: 'standalone',
    reason,
    readPath: result.viewPath,
    readBytes: result.viewBytes,
    savedBytes: 0,
    retain: canRetain ? receipt(hostContext, view) : null,
  });
  if (!canRetain)
    return standalone(
      view.mode === 'lossless-pack' ? 'unknown-host-context' : 'full-execution',
    );
  if (resume) return standalone('resume');
  if (!base) return standalone(retained ? 'unverified-base' : 'new-session');
  if (result.action === 'update') return standalone('invalid-pack');
  const delivery = sessionDelivery(base, view);
  if (delivery.reason) return standalone(delivery.reason);
  const readPath = path.join(
    output,
    `${sha256(delivery.text)}.supplement.json`,
  );
  const action = await writeIfChanged(readPath, delivery.text);
  if (
    action === 'update' ||
    (await readTextIfExists(readPath)) !== delivery.text
  )
    return standalone('invalid-supplement');
  const readBytes = Buffer.byteLength(delivery.text);
  return {
    ...result,
    delivery: 'supplement',
    reason: null,
    readPath,
    readBytes,
    savedBytes: result.viewBytes - readBytes,
    // The full current view is independently available and verified. Its
    // receipt binds the next step to the newly reviewed request and sources.
    retain: receipt(hostContext, view),
  };
}
