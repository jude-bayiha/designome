import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import { planAudit, runAudit } from '../../src/runtime/audit.mjs';
import {
  capturePlaywrightPage,
  createCaptureSession,
} from '../../src/runtime/capture-session.mjs';
import { pluginRoot, readJson, sha256 } from '../../src/runtime/files.mjs';
import { installDesignDna } from '../../src/runtime/install.mjs';

const execute = promisify(execFile);

// Controlled transfer probe. The renderer sees only one brief and a task.
// It tests specific decisions, not independent model or perceptual parity.
function render(brief, scenario) {
  const ratio = Number(
    brief.match(/metric-value.*?preferred"?:\s*([\d.]+)/u)?.[1],
  );
  assert.ok(Number.isFinite(ratio));
  const context = brief.includes('Show applicable unit, timeframe, comparison');
  const recovery = brief.includes(
    'Pair blocking failures with an actionable recovery path',
  );
  const stable = brief.includes(
    'Preserve card geometry when state content changes',
  );
  // Fault injection exercises the same nonempty findings in each arm.
  const overflow = scenario === 'overflow-probe' ? 'article {width:200vw}' : '';
  return `<!doctype html><style>
    ${overflow}
    body { font: 15px Arial; }
    article { padding: 16px; min-height: ${stable ? 140 : 0}px; }
    strong { display: block; font-size: ${ratio}em; }
    </style>
    <article><span>Completed inspections</span>
    ${
      scenario === 'error'
        ? 'Unavailable' + (recovery ? '<button>Retry</button>' : '')
        : '<strong>37</strong>' +
          (context ? 'This week, up 4 since last week' : '')
    }
    </article>`;
}

test('isolated full, verified and recovered task reads replay against the same complete audit', async (t) => {
  const project = await fs.mkdtemp(path.join(os.tmpdir(), 'brief-replay-'));
  t.after(() => fs.rm(project, { recursive: true, force: true }));
  const write = (file, content) =>
    fs.writeFile(
      path.join(project, file),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
  await write('package.json', {
    name: 'replay',
    private: true,
    devDependencies: { '@playwright/test': '*' },
  });
  await fs.symlink(
    path.join(pluginRoot, 'node_modules'),
    path.join(project, 'node_modules'),
    'dir',
  );
  await write('styles.css', 'body {}');
  const dna = await readJson(
    path.join(pluginRoot, 'examples/design-dna.fidelity.reference.json'),
  );
  dna.status = 'accepted';
  // Increase unrelated component detail without changing the KPI task.
  for (let i = 0; i < 9; i++)
    dna.componentPatterns.push({
      ...dna.componentPatterns[1],
      id: 'component.row-' + i,
      name: 'Collection ' + i,
    });
  await write('fixture.json', dna);
  await installDesignDna({
    projectPath: project,
    dnaPath: path.join(project, 'fixture.json'),
    cssEntry: 'styles.css',
    instructionsReviewed: true,
  });
  const config = await readJson(
    path.join(project, '.designome/audit.config.json'),
  );
  const route = config.routes[0];
  route.scenarios = ['default', 'error', 'overflow-probe'];
  route.readiness = { selectors: ['article'], fonts: ['15px Arial'] };
  await write('.designome/audit.config.json', config);
  const audit = { projectPath: project, provider: 'existing-playwright' };
  const { plan } = await planAudit(audit);
  assert.equal(plan.perceptual.rules.length, dna.rules.length);
  assert.equal(plan.perceptual.tokens.length, dna.tokens.length);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const scope = await fs.readFile(
    path.join(pluginRoot, 'examples/ui-brief-scope.reference.json'),
    'utf8',
  );
  await write('scope.json', scope);
  const run = (...args) =>
    execute(
      process.execPath,
      ['.agents/skills/designome-ui/scripts/ui-brief.mjs', ...args],
      { cwd: project },
    );
  const catalog = (await run('--mode', 'catalog')).stdout;
  const task = ['--mode', 'task', '--scope', 'scope.json'];
  const candidate = await run(...task);
  assert.equal(JSON.parse(candidate.stderr).mode, 'task');
  await write('task.md', candidate.stdout);
  await write('altered.md', candidate.stdout.slice(0, -20));
  const traces = {};
  async function replay(arm, input) {
    const session = createCaptureSession(plan, { provider: audit.provider });
    const renders = [];
    for (const viewport of route.viewports) {
      for (const scenario of route.scenarios) {
        const page = await browser.newPage({ viewport });
        const id = viewport.name + '-' + scenario;
        await page.route(config.baseUrl + '/', (request) =>
          request.fulfill({
            contentType: 'text/html',
            body: render(input.stdout, scenario),
          }),
        );
        await page.goto(config.baseUrl);
        const screenshotPath = path.join(project, arm, id + '.png');
        await capturePlaywrightPage(session, page, {
          id,
          routeId: route.id,
          viewport,
          scenario,
          screenshotPath,
          elements: [{ id: 'label', selector: 'span', role: 'label' }],
        });
        const content = await page.locator('article').innerText();
        assert.match(content, scenario === 'error' ? /Retry/ : /This week/);
        renders.push({
          id,
          content,
          hash: sha256(await fs.readFile(screenshotPath)),
        });
        await page.close();
      }
    }
    const evidencePath = arm + '/browser.json';
    await session.finalize({
      allowIncomplete: true,
      outputPath: path.join(project, evidencePath),
    });
    const outputDirectory = arm + '/audit';
    const report = await runAudit({ ...audit, outputDirectory, evidencePath });
    const { findings } = await readJson(
      path.join(project, outputDirectory, 'findings.json'),
    );
    assert.equal(report.layers.perceptual, 'incomplete');
    assert.equal(
      findings.filter(
        (f) => f.ruleRef === 'mechanical.global-horizontal-overflow',
      ).length,
      route.viewports.length,
    );
    const result = { renders, layers: report.layers, findings };
    traces[arm] = {
      ...(arm === 'full'
        ? {}
        : { catalog, scope, preparation: candidate.stderr }),
      validation: input.stderr,
      read: input.stdout,
      audit: JSON.stringify(result),
    };
    return result;
  }
  const full = await replay('full', await run());
  const verified = await run(...task, '--verify', 'task.md');
  assert.equal(verified.stdout, candidate.stdout);
  assert.deepEqual(await replay('task', verified), full);
  const fallback = await run(...task, '--verify', 'altered.md');
  assert.equal(JSON.parse(fallback.stderr).fallback, true);
  assert.deepEqual(await replay('fallback', fallback), full);
  assert.ok(traces.task.read.length < traces.full.read.length);
  if (process.env.DESIGNOME_BRIEF_TRACE)
    await fs.writeFile(
      process.env.DESIGNOME_BRIEF_TRACE,
      JSON.stringify(traces),
      { flag: 'wx' },
    );
});
