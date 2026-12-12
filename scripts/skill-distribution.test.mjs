import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import {
  buildSkills,
  checkSkills,
  readTree,
  repositoryRoot,
  skillNames,
} from './build-skills.mjs';

const execute = promisify(execFile);
const skillsCli = path.join(repositoryRoot, 'node_modules/skills/bin/cli.mjs');
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));

async function temporary(t) {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-distribution-'),
  );
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

test('the installed reviewer resolves both modes and every indexed checklist offline', async () => {
  const root = path.join(
    repositoryRoot,
    'skills/designome/scripts/runtime/docs/vendor/checklist-design',
  );
  const files = await readTree(root);
  for (const name of [
    'LICENSE',
    'guide.md',
    'references/audit.md',
    'references/critique.md',
  ])
    assert.ok(files.has(name), name);
  const index = files.get('references/index.md').toString();
  const listed = [...index.matchAll(/`([\w-]+\.md)`/gu)].map(
    ([, name]) => 'references/checklists/' + name,
  );
  const shipped = [...files.keys()].filter((name) =>
    name.startsWith('references/checklists/'),
  );
  assert.equal(listed.length, 138);
  assert.deepEqual(listed.sort(), shipped.sort());
});

test('generated skills are current and contain no nested discoverable skills or symlinks', async () => {
  assert.deepEqual(await checkSkills(), []);
  for (const name of skillNames) {
    const files = await readTree(path.join(repositoryRoot, 'skills', name));
    assert.deepEqual(
      [...files.keys()].filter((file) => file.endsWith('SKILL.md')),
      ['SKILL.md'],
    );
    const manifest = JSON.parse(files.get('bundle-manifest.json'));
    for (const [file, hash] of Object.entries(manifest.files))
      assert.equal(digest(files.get(file)), hash, file);
    // Every shipped instruction file resolves its paths from the skill root.
    const instructionFiles = [...files.keys()].filter(
      (file) => file.endsWith('.md') && !file.startsWith('scripts/'),
    );
    assert.deepEqual(instructionFiles.sort(), [
      'SKILL.md',
      'workflows/audit.md',
      'workflows/extract.md',
      'workflows/install.md',
    ]);
    for (const file of instructionFiles) {
      const text = files.get(file).toString();
      assert.doesNotMatch(
        text,
        /`\.\.\/\.\.\/(?:docs|prompts|concepts|schemas)\//u,
      );
      for (const [, reference] of text.matchAll(
        /`((?:scripts\/runtime|workflows)\/[\w./-]+)`/gu,
      ))
        assert.ok(files.has(reference), `Missing ${name}/${reference}`);
    }
    const contract = JSON.parse(files.get('contract.json'));
    assert.deepEqual(Object.keys(contract.operations), [
      'extract',
      'install',
      'audit',
    ]);
    for (const operation of Object.values(contract.operations))
      assert.ok(files.has(operation.workflow), operation.workflow);
    assert.match(
      files.get('workflows/extract.md').toString(),
      /Never cap or preallocate the number of fragments/u,
    );
    const projectUiTemplate = files
      .get('scripts/runtime/skill-sources/designome-ui/skill.md')
      .toString();
    assert.match(projectUiTemplate, /Apply every domain/u);
    assert.match(projectUiTemplate, /Never require T3 Code/u);
    assert.match(
      projectUiTemplate,
      /Use Playwright or the equivalent available tool/u,
    );
    assert.match(projectUiTemplate, /Target a 9\/10 or better interface/u);
    assert.match(
      files
        .get(
          'scripts/runtime/skill-sources/designome-ui/references/quality-domains.md',
        )
        .toString(),
      /`better-layout`/u,
    );
    assert.match(
      files
        .get(
          'scripts/runtime/skill-sources/designome-ui/references/rendered-evidence.md',
        )
        .toString(),
      /never requires T3 Code/u,
    );
    assert.ok(
      files.has(
        'scripts/runtime/skill-sources/designome-ui/references/visual-quality.md',
      ),
    );
    assert.ok(
      files.has(
        'scripts/runtime/skill-sources/designome-ui/references/method-inventory.json',
      ),
    );
    assert.ok(
      files.has(
        'scripts/runtime/skill-sources/designome-ui/references/vendor/emilkowalski-skills/emil-design-eng/procedure.md',
      ),
    );
    assert.ok(
      files.has(
        'scripts/runtime/skill-sources/designome-ui/references/vendor/jakubkrehel-skills/LICENSE',
      ),
    );
    assert.ok(
      ![...files.keys()].some(
        (filename) =>
          filename.includes(
            'scripts/runtime/skill-sources/designome-ui/references/vendor/',
          ) && filename.endsWith('/SKILL.md'),
      ),
    );
    assert.match(
      files
        .get(
          'scripts/runtime/skill-sources/designome-ui/references/visual-quality.md',
        )
        .toString(),
      /Rethink Sans Variable/u,
    );
    assert.match(
      files
        .get(
          'scripts/runtime/skill-sources/designome-ui/references/visual-quality.md',
        )
        .toString(),
      /0\.9375rem.*15 CSS pixels/u,
    );
  }
});

test('generation is repeatable and detects stale, missing and unexpected shipped files', async (t) => {
  const root = await temporary(t);
  for (const entry of [
    'bin',
    'src',
    'concepts',
    'schemas',
    'prompts',
    'docs',
    'examples',
    'skill-sources',
    'package.json',
  ])
    await fs.cp(path.join(repositoryRoot, entry), path.join(root, entry), {
      recursive: true,
    });
  await buildSkills(root);
  const before = await readTree(path.join(root, 'skills'));
  await buildSkills(root);
  assert.deepEqual(await readTree(path.join(root, 'skills')), before);
  await fs.appendFile(
    path.join(root, 'prompts/_shared-contract.md'),
    '\nChanged canonical source.\n',
  );
  assert.ok(
    (await checkSkills(root)).some((error) =>
      error.includes('_shared-contract.md: missing or stale'),
    ),
  );
  await buildSkills(root);
  await fs.unlink(
    path.join(root, 'skills/designome/scripts/runtime/bin/designome.mjs'),
  );
  await fs.writeFile(
    path.join(root, 'skills/designome/unexpected.txt'),
    'unexpected',
  );
  // A distribution that is no longer built is stale, then removed by the build.
  await fs.mkdir(path.join(root, 'skills/designome-extract'));
  await fs.writeFile(
    path.join(root, 'skills/designome-extract/SKILL.md'),
    'legacy',
  );
  const errors = await checkSkills(root);
  assert.ok(
    errors.some((error) =>
      error.includes('bin/designome.mjs: missing or stale'),
    ),
  );
  assert.ok(
    errors.some((error) => error.includes('unexpected.txt: unexpected file')),
  );
  assert.ok(errors.includes('designome-extract: unexpected skill directory'));
  await buildSkills(root);
  assert.deepEqual(await checkSkills(root), []);
  assert.deepEqual(await fs.readdir(path.join(root, 'skills')), skillNames);
});

// Each host discovers project skills in its own directory.
const hosts = [
  { agent: 'codex', skillsDirectory: '.agents/skills' },
  { agent: 'claude-code', skillsDirectory: '.claude/skills' },
];

for (const { agent, skillsDirectory } of hosts) {
  for (const name of skillNames) {
    test(`${name} installs alone for ${agent} with skills add and executes without access to the source checkout`, async (t) => {
      const sandbox = await temporary(t);
      const source = path.join(sandbox, 'source', name);
      const project = path.join(sandbox, 'target project');
      await fs.mkdir(project, { recursive: true });
      await fs.cp(path.join(repositoryRoot, 'skills', name), source, {
        recursive: true,
      });
      const env = {
        ...process.env,
        DISABLE_TELEMETRY: '1',
        DO_NOT_TRACK: '1',
        CI: '1',
        TMPDIR: sandbox,
        NODE_OPTIONS: '',
        NODE_PATH: '',
      };
      const installArgs = [
        skillsCli,
        'add',
        source,
        '--skill',
        name,
        '--agent',
        agent,
        '--copy',
        '--yes',
      ];
      await execute(process.execPath, installArgs, { cwd: project, env });
      const installed = path.join(project, skillsDirectory, name);
      const before = await readTree(installed);
      await execute(process.execPath, installArgs, { cwd: project, env });
      assert.deepEqual(await readTree(installed), before);
      assert.deepEqual(await fs.readdir(path.join(project, skillsDirectory)), [
        name,
      ]);
      await fs.rm(path.join(sandbox, 'source'), { recursive: true });
      const runtime = path.join(installed, 'scripts/runtime');
      const permission = [
        '--permission',
        `--allow-fs-read=${sandbox}`,
        `--allow-fs-write=${sandbox}`,
      ];
      const run = async (...args) => {
        const { stdout } = await execute(
          process.execPath,
          [...permission, path.join(runtime, 'bin/designome.mjs'), ...args],
          { cwd: project, env, maxBuffer: 8 * 1024 * 1024 },
        );
        return stdout;
      };
      // Prove the permission boundary really excludes the development checkout.
      await assert.rejects(
        execute(
          process.execPath,
          [
            ...permission,
            '--input-type=module',
            '-e',
            `import fs from 'node:fs'; fs.readFileSync(${JSON.stringify(path.join(repositoryRoot, 'package.json'))});`,
          ],
          { cwd: project, env },
        ),
        /ERR_ACCESS_DENIED/,
      );
      assert.match(await run('--help'), /Designome deterministic helper/);
      const label = path.join(sandbox, 'label.png');
      await fs.copyFile(
        path.join(repositoryRoot, 'tests/fixtures/vision-total.png'),
        label,
      );
      const vision = JSON.parse(
        await run(
          'inspect-vision',
          '--image',
          label,
          '--mode',
          'both',
          '--region',
          '15,5,270,100',
        ),
      );
      assert.equal(vision.units, 'image-px');
      assert.deepEqual(
        vision.ocr.words.map((word) => word.text),
        ['TOTAL', '42'],
      );
      assert.ok(vision.ocr.words.every((word) => word.x >= 46 && word.y >= 43));
      assert.ok(
        vision.contours.boxes.some(
          (box) =>
            Math.abs(box.x - 27) <= 2 &&
            Math.abs(box.y - 12) <= 2 &&
            Math.abs(box.width - 244) <= 3,
        ),
      );
      const request = await readJson(
        path.join(runtime, 'examples/request-contract.extract.reference.json'),
      );
      const image = path.join(sandbox, 'reference.png');
      await fs.writeFile(
        image,
        Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAABgAAAAQCAAAAAApT+BJAAAAF0lEQVQY02OUYEAAHiQ2EwMOMCpBSwkAUhwARIk5GrQAAAAASUVORK5CYII=',
          'base64',
        ),
      );
      request.parameters.sources = [
        { ...request.parameters.sources[0], path: image },
      ];
      const requestFile = path.join(sandbox, 'request.json');
      await fs.writeFile(requestFile, JSON.stringify(request));
      await run(
        'validate-request',
        '--file',
        requestFile,
        '--operation',
        'extract',
      );
      const runDirectory = path.join(sandbox, 'run');
      await run(
        'init-run',
        '--output',
        runDirectory,
        '--request',
        requestFile,
        '--image',
        image,
        '--context-mode',
        'lossless-pack',
      );
      const context = await readJson(
        path.join(runDirectory, 'source-manifest.json'),
      );
      assert.deepEqual(context.sources[0].dimensions, {
        width: 24,
        height: 16,
      });
      const specs = ['request', 'source'].map((name) =>
        path.join(sandbox, name + '-input.json'),
      );
      await fs.writeFile(
        specs[0],
        JSON.stringify({ phase: 'request', mode: 'lossless-pack' }),
      );
      await fs.writeFile(
        specs[1],
        JSON.stringify({
          phase: 'source',
          mode: 'lossless-pack',
          requestPath: requestFile,
        }),
      );
      const session = [
        'context-session',
        '--output',
        path.join(sandbox, 'context'),
        '--host-context',
        agent,
      ];
      const base = JSON.parse(await run(...session, '--spec', specs[0]));
      const follow = JSON.parse(
        await run(...session, '--spec', specs[1], '--retained', base.retain),
      );
      assert.equal(base.delivery, 'standalone');
      assert.equal(follow.delivery, 'supplement');
      const comparison = JSON.parse(
        await run('context-compare', '--spec', specs[0], '--spec', specs[1]),
      );
      assert.equal(
        comparison.totalBytes.session,
        base.readBytes + follow.readBytes,
      );
      assert.ok(
        comparison.totalBytes.session < comparison.totalBytes['lossless-pack'],
      );
      const annotation = path.join(runDirectory, 'annotated.png');
      const measured = JSON.parse(
        await run(
          'measure-source',
          '--image',
          image,
          '--annotation',
          annotation,
        ),
      );
      assert.equal(measured.source.contentHash, context.sources[0].contentHash);
      assert.equal(measured.edges.x[0].position, 12);
      assert.equal(measured.annotation, annotation);
      assert.ok((await fs.stat(annotation)).size > 0);
      const dna = await readJson(
        path.join(runtime, 'examples/design-dna.reference-v0.3.json'),
      );
      dna.status = 'accepted';
      const dnaFile = path.join(sandbox, 'accepted.json');
      await fs.writeFile(dnaFile, JSON.stringify(dna));
      await run('validate-dna', '--file', dnaFile, '--require-accepted');
      await fs.writeFile(
        path.join(project, 'package.json'),
        '{"name":"isolated-target","private":true}\n',
      );
      await fs.writeFile(path.join(project, 'styles.css'), ':root {}\n');
      const install = [
        'install',
        '--dna',
        dnaFile,
        '--project',
        project,
        '--css-entry',
        'styles.css',
        '--instructions-reviewed',
      ];
      await run(...install, '--dry-run');
      await run(...install);
      // Resolve the actual override path from the manifest, avoiding layout assumptions.
      const manifest = await readJson(
        path.join(project, '.designome/manifest.json'),
      );
      assert.ok(manifest.managedArtifacts.length > 0);
      assert.equal(manifest.adapter.resourceLayout, 'shared-v1');
      const planner = path.join(
        project,
        skillsDirectory,
        'designome-ui/scripts/plan-ui.mjs',
      );
      const impact = path.join(sandbox, 'impact.json');
      await fs.writeFile(
        impact,
        JSON.stringify({
          kind: 'local',
          complete: true,
          basis: 'Fixture with one screen',
          changes: [{ file: 'screen.js', reach: 'local' }],
          screens: [
            {
              name: 'detail',
              files: ['screen.js'],
              flows: ['open'],
              composition: 'preserve',
            },
          ],
        }),
      );
      const scaffold = path.join(sandbox, 'new-review.json');
      const planArgs = [
        ...permission,
        planner,
        '--input',
        impact,
        '--scaffold',
        scaffold,
      ];
      const runPlan = () =>
        execute(process.execPath, planArgs, { cwd: project, env });
      assert.equal(JSON.parse((await runPlan()).stdout).mode, 'patch');
      const draft = await readJson(scaffold);
      assert.equal(draft.schemaVersion, '1.5.0');
      const firstSource = draft.methods[0].source.files[0];
      assert.match(firstSource.path, /^\.designome\/ui\/references\//u);
      await fs.access(path.join(project, firstSource.path));
      await assert.rejects(runPlan(), /EEXIST/);
      assert.deepEqual(await readJson(scaffold), draft);
      await fs.appendFile(
        path.join(project, manifest.adapter.overridesCss),
        '\n/* project-owned override */\n',
      );
      const first = await readTree(project);
      await run(...install);
      assert.deepEqual(await readTree(project), first);
      await run('verify-install', '--project', project);
      await run('doctor', '--project', project, '--dna', dnaFile);
      await run(
        'audit',
        '--project',
        project,
        '--provider',
        'static',
        '--dry-run',
      );
      // The standalone skill already serves audit for this host: DNA
      // installation preserves it and exports no project-local audit skill.
      // The dedicated implementation skill is still exported because the
      // standalone Designome skill does not provide that operation.
      assert.deepEqual(
        await readTree(installed),
        before,
        'DNA installation must preserve the standalone distribution',
      );
      assert.ok(
        !manifest.managedArtifacts.some((artifact) =>
          artifact.path.startsWith(`${skillsDirectory}/designome-audit/`),
        ),
      );
      assert.ok(
        manifest.managedArtifacts.some(
          (artifact) =>
            artifact.path === `${skillsDirectory}/designome-ui/SKILL.md`,
        ),
      );
      assert.deepEqual(
        (await fs.readdir(path.join(project, skillsDirectory))).sort(),
        [name, 'designome-ui'].sort(),
      );
      const managed = manifest.managedArtifacts.find((artifact) =>
        artifact.path.endsWith('designome.generated.css'),
      );
      assert.ok(managed);
      await fs.appendFile(
        path.join(project, managed.path),
        '\n/* manual edit */\n',
      );
      await assert.rejects(run('verify-install', '--project', project));
      await assert.rejects(run(...install));
    });
  }
}
