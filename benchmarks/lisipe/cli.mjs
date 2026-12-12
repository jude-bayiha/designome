import path from 'node:path';
import { parseArgs, required } from '../shared/lib.mjs';
import { prepare, record } from './campaign.mjs';
import { captures, replayTemplate } from './evidence.mjs';
import { blind, evaluate, publicationSummary } from './review.mjs';

const help = `node benchmarks/lisipe/cli.mjs
  template
  prepare  --work NEW_DIR --config LOCAL_JSON
  record   --work DIR --run 1..5 --attempt DIR
  blind    --work DIR
  evaluate --work DIR [--evaluator BALLOT --human BALLOT]
  summary  --work DIR`;

async function main(command, argv) {
  if (command === 'template') return { captures, replay: replayTemplate() };
  const options = parseArgs(argv);
  const work = path.resolve(required(options, 'work'));
  switch (command) {
    case 'prepare':
      return prepare(work, required(options, 'config'));
    case 'record':
      return record(
        work,
        required(options, 'run'),
        path.resolve(required(options, 'attempt')),
      );
    case 'blind':
      return blind(work);
    case 'evaluate':
      return evaluate(work, options.evaluator, options.human);
    case 'summary':
      return publicationSummary(await evaluate(work));
    default:
      throw new Error(help);
  }
}

try {
  const [command, ...argv] = process.argv.slice(2);
  if (!command || command === '--help') console.log(help);
  else {
    const result = await main(command, argv);
    console.log(JSON.stringify(result, null, 2));
    if (result.decision === 'blocked') process.exitCode = 2;
  }
} catch (error) {
  console.error(error.message, error.details ?? '');
  process.exitCode = 1;
}
