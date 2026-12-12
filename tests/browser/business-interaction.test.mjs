import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

import configFixture from '../../examples/audit-config.v2.reference.json' with { type: 'json' };
import dnaFixture from '../../examples/design-dna.fidelity.reference.json' with { type: 'json' };
import { recordDisputeReply } from '../../examples/business-interaction.reference.mjs';
import {
  createCaptureSession,
  designDnaFingerprint,
} from '../../src/index.mjs';
import { planAudit, runAudit } from '../../src/runtime/audit.mjs';
import { installDesignDna } from '../../src/runtime/install.mjs';

function disputePage(wrongRecord) {
  return `<input type="search" aria-label="Payment">
    <ul aria-label="disputes">
      <li><span class="record">LIT-1042</span> <span class="payment">PAY-1045</span></li>
      <li><span class="record">LIT-1043</span> <span class="payment">PAY-1046</span></li>
    </ul>
    <button>Prepare reply</button>
    <dialog></dialog>
    <script>
      document.querySelector('input').oninput = event => {
        for (const row of document.querySelectorAll('li'))
          row.hidden = !row.innerText.includes(event.target.value);
        document.querySelector('ul').dataset.ready = 'true';
      };
      document.querySelector('button').onclick = () => {
        const dialog = document.querySelector('dialog');
        dialog.innerHTML = document.querySelector('${wrongRecord ? 'li' : 'li:not([hidden])'}').innerHTML;
        dialog.showModal();
      };
    </script>`;
}

test('the audit checks the filtered target even when the reply dialog opens', async (t) => {
  const projectPath = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-disputes-'),
  );
  t.after(() => fs.rm(projectPath, { recursive: true, force: true }));
  const dna = { ...dnaFixture, status: 'accepted' };
  const dnaPath = path.join(projectPath, 'dna.json');
  await fs.writeFile(dnaPath, JSON.stringify(dna));
  await fs.writeFile(
    path.join(projectPath, 'package.json'),
    '{"name":"disputes","private":true}',
  );
  await fs.mkdir(path.join(projectPath, 'src'));
  await fs.writeFile(
    path.join(projectPath, 'src/globals.css'),
    'body { margin: 0; }',
  );
  await installDesignDna({
    projectPath,
    dnaPath,
    cssEntry: 'src/globals.css',
    instructionsReviewed: true,
  });
  const config = structuredClone(configFixture);
  config.verification.dnaFingerprint = designDnaFingerprint(dna);
  config.layers.perceptual = false;
  const configPath = path.join(projectPath, '.designome/audit.config.json');
  await fs.writeFile(configPath, JSON.stringify(config));
  const options = { projectPath, provider: 'external-browser' };
  const { plan } = await planAudit(options);
  const check = plan.verification.checks.find((item) => item.business);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  const ajv = addFormats(new Ajv2020({ strict: false, allErrors: true }));
  async function assertSchema(name, artifact) {
    const schema = JSON.parse(
      await fs.readFile(`schemas/audit-${name}.schema.json`, 'utf8'),
    );
    const validate = ajv.getSchema(schema.$id) ?? ajv.compile(schema);
    assert.equal(validate(artifact), true, JSON.stringify(validate.errors));
  }
  await assertSchema('config', config);
  await assertSchema('plan', plan);
  const read = async (file) =>
    JSON.parse(await fs.readFile(path.join(projectPath, file), 'utf8'));

  for (const status of ['failed', 'passed', 'incomplete']) {
    const evidencePath = `${status}.json`;
    const session = createCaptureSession(plan, {
      outputPath: path.join(projectPath, evidencePath),
    });
    await page.setContent(disputePage(status === 'failed'));
    const interaction = await recordDisputeReply(
      session,
      page,
      check,
      `${status}.png`,
    );
    assert.equal(interaction.passed, true);
    assert.deepEqual(interaction.business.filter.recordIds, ['LIT-1043']);
    if (status === 'incomplete') delete interaction.business.action;
    // The source-related perceptual checks are outside this usage-only run.
    const evidence = await session.finalize({ allowIncomplete: true });
    await assertSchema('evidence', evidence);
    const result = await runAudit({
      ...options,
      evidencePath,
      outputDirectory: status,
    });
    assert.equal(result.layers.usage, status);
    assert.equal(result.layers.mechanical, 'passed');
    assert.equal(result.overallStatus, status);
    assert.equal(result.status, status);
    const report = await read(`${status}/report.json`);
    await assertSchema('report', report);
    const evaluated = report.results.verification.checks.find(
      (item) => item.checkRef === check.id,
    );
    assert.equal(evaluated.result, status);
    assert.deepEqual(evaluated.captureRefs, [interaction.captureRef]);
    assert.deepEqual(evaluated.evidenceRefs, [interaction.id]);
    const findings = await read(`${status}/findings.json`);
    assert.equal(findings.findings.length, status === 'failed' ? 1 : 0);
    if (status === 'failed') {
      assert.equal(findings.findings[0].layer, 'usage');
      assert.deepEqual(findings.findings[0].provenance.captureRefs, [
        interaction.captureRef,
      ]);
      assert.deepEqual(findings.findings[0].provenance.evidenceRefs, [
        interaction.id,
      ]);
      assert.match(
        findings.findings[0].evidence,
        /LIT-1043.*LIT-1042.*PAY-1046.*PAY-1045/u,
      );
      const markdown = await fs.readFile(
        path.join(projectPath, status, 'report.md'),
        'utf8',
      );
      assert.match(markdown, /filtered-dispute.*failed.*LIT-1043.*LIT-1042/u);
    }
  }

  config.verification.businessChecks[0].expect.action.relatedId = 'PAY-1050';
  await fs.writeFile(configPath, JSON.stringify(config));
  await assert.rejects(runAudit({ ...options, evidencePath: 'passed.json' }), {
    code: 'AUDIT_EVIDENCE_PLAN_MISMATCH',
  });
});
