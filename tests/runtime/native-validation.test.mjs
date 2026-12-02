import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import png from '#png-codec';

import { validateNativeReview } from '../../skill-sources/designome-ui/scripts/validate-native-review.mjs';

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function fixture(t) {
  const projectRoot = await fs.mkdtemp(
    path.join(os.tmpdir(), 'designome-native-evidence-'),
  );
  t.after(() => fs.rm(projectRoot, { force: true, recursive: true }));
  await fs.mkdir(path.join(projectRoot, '.designome'), { recursive: true });
  await fs.mkdir(path.join(projectRoot, 'evidence/native'), {
    recursive: true,
  });
  const capabilities = Buffer.from(
    '{"android":{"emulator":{"available":true}}}\n',
  );
  const screenshot = png.write({
    width: 2,
    height: 1,
    data: Buffer.from([12, 24, 36, 255, 48, 60, 72, 255]),
  });
  const accessibility = Buffer.from('{"role":"screen","name":"Catalogue"}\n');
  await fs.writeFile(
    path.join(projectRoot, 'evidence/native-capabilities.json'),
    capabilities,
  );
  await fs.writeFile(
    path.join(projectRoot, 'evidence/native/catalogue.png'),
    screenshot,
  );
  await fs.writeFile(
    path.join(projectRoot, 'evidence/native/catalogue.a11y.json'),
    accessibility,
  );
  const scope = {
    framework: 'React Native + Expo',
    nativePlatforms: ['android'],
    screens: ['catalogue'],
    flows: ['find a course'],
    states: ['filtered'],
  };
  const ledger = {
    schemaVersion: '1.0.0',
    status: 'complete',
    framework: 'React Native + Expo',
    platforms: ['android'],
    capabilityDiscovery: {
      selectedFacility: 'host-device',
      reason: 'The host facility controls and inspects an Android emulator.',
      artifact: {
        path: 'evidence/native-capabilities.json',
        sha256: digest(capabilities),
      },
    },
    matrix: {
      themes: ['light'],
      orientations: ['portrait'],
      fontScales: [1],
      reducedMotion: [true],
      softwareKeyboard: [true],
      screenReader: true,
    },
    targets: [
      {
        id: 'android.pixel-api-36',
        platform: 'android',
        kind: 'emulator',
        name: 'Pixel API 36',
        osVersion: '36',
        resolution: { width: 1080, height: 2400 },
        density: 420,
        fontScale: 1,
        navigationMode: 'gesture',
        screenReader: 'TalkBack',
        facility: 'host-device',
        capabilities: [
          'launch',
          'tap',
          'type',
          'screenshot',
          'accessibility-tree',
          'relaunch',
        ],
      },
    ],
    scenarios: [
      {
        id: 'native.catalogue.search',
        targetRef: 'android.pixel-api-36',
        screen: 'catalogue',
        flowRefs: ['find a course'],
        state: 'filtered',
        theme: 'light',
        orientation: 'portrait',
        fontScale: 1,
        reducedMotion: true,
        softwareKeyboard: true,
        screenReader: true,
        actions: ['open catalogue', 'focus search', 'type algebra'],
        assertions: [
          'keyboard does not cover results',
          'filter result is announced',
        ],
        screenshot: {
          path: 'evidence/native/catalogue.png',
          sha256: digest(screenshot),
        },
        accessibilityTree: {
          path: 'evidence/native/catalogue.a11y.json',
          sha256: digest(accessibility),
        },
        result: 'passed',
        limitations: [],
      },
    ],
    limitations: ['Physical-device touch feel was not assessed.'],
  };
  const write = () =>
    fs.writeFile(
      path.join(projectRoot, '.designome/native-validation.json'),
      `${JSON.stringify(ledger, null, 2)}\n`,
    );
  await write();
  return { projectRoot, scope, ledger, write };
}

test('native validation accepts complete emulator evidence', async (t) => {
  const { projectRoot, scope } = await fixture(t);
  const result = await validateNativeReview({ projectRoot, scope });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, true);
  assert.equal(result.workflowStatus, 'complete');
});

test('native validation keeps an unavailable target structurally honest but incomplete', async (t) => {
  const { projectRoot, scope, ledger, write } = await fixture(t);
  ledger.status = 'target-validation-required';
  ledger.capabilityDiscovery.selectedFacility = null;
  ledger.capabilityDiscovery.reason =
    'No native target or automation facility is available on this host.';
  ledger.targets = [];
  ledger.scenarios = [];
  ledger.limitations = [
    'Native rendering, touch, keyboard, and accessibility remain unverified.',
  ];
  await write();
  const result = await validateNativeReview({ projectRoot, scope });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, false);
  assert.equal(result.workflowStatus, 'incomplete');
});

test('native validation rejects missing scoped flow evidence', async (t) => {
  const { projectRoot, scope } = await fixture(t);
  scope.flows.push('download a lesson');
  const result = await validateNativeReview({ projectRoot, scope });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('does not cover flow download a lesson on android'),
    ),
  );
});

test('native validation rejects browser-shaped evidence in place of native artifacts', async (t) => {
  const { projectRoot, scope, ledger, write } = await fixture(t);
  ledger.targets = [];
  ledger.scenarios = [];
  await write();
  const result = await validateNativeReview({ projectRoot, scope });
  assert.equal(result.valid, false);
  assert.ok(
    result.errors.some((error) =>
      error.includes('native-validation.targets must not be empty'),
    ),
  );
});

test('native validation keeps an observed defect in repair-required', async (t) => {
  const { projectRoot, scope, ledger, write } = await fixture(t);
  ledger.status = 'repair-required';
  ledger.scenarios[0].result = 'failed';
  ledger.scenarios[0].limitations = [
    'The software keyboard covers the final search result.',
  ];
  await write();
  const result = await validateNativeReview({ projectRoot, scope });
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.qualityGatePassed, false);
  assert.equal(result.workflowStatus, 'repair-required');
});
