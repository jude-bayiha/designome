#!/usr/bin/env node

import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

async function executable(name, extra = []) {
  const candidates = [];
  for (const directory of [
    ...extra,
    ...String(process.env.PATH ?? '').split(path.delimiter),
  ])
    if (directory) candidates.push(path.join(directory, name));
  for (const candidate of candidates)
    try {
      await fs.access(candidate, fs.constants.X_OK);
      return candidate;
    } catch {
      // Continue to the next candidate.
    }
  return null;
}

async function command(file, args = []) {
  if (!file) return { available: false, output: null };
  try {
    const { stdout, stderr } = await execFileAsync(file, args, {
      timeout: 10_000,
      maxBuffer: 4 * 1024 * 1024,
    });
    return {
      available: true,
      path: file,
      output: stdout.trim(),
      stderr: stderr.trim(),
    };
  } catch (error) {
    return {
      available: true,
      path: file,
      output: String(error.stdout ?? '').trim(),
      stderr: String(error.stderr ?? error.message).trim(),
      exitCode: error.code ?? null,
    };
  }
}

function androidRoots() {
  return [
    ...new Set(
      [
        process.env.ANDROID_SDK_ROOT,
        process.env.ANDROID_HOME,
        path.join(os.homedir(), 'Android', 'Sdk'),
        path.join(os.homedir(), 'Library', 'Android', 'sdk'),
      ].filter(Boolean),
    ),
  ];
}

export async function main() {
  const roots = androidRoots();
  const androidBins = roots.flatMap((root) => [
    path.join(root, 'platform-tools'),
    path.join(root, 'emulator'),
    path.join(root, 'cmdline-tools', 'latest', 'bin'),
  ]);
  const adb = await executable('adb', androidBins);
  const emulator = await executable('emulator', androidBins);
  const sdkmanager = await executable('sdkmanager', androidBins);
  const xcrun = await executable('xcrun');
  const result = {
    schemaVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    host: {
      platform: process.platform,
      architecture: process.arch,
      release: os.release(),
    },
    android: {
      sdkRoots: roots,
      adb: await command(adb, ['devices', '-l']),
      emulator: await command(emulator, ['-list-avds']),
      sdkmanager: await command(sdkmanager, ['--version']),
    },
    ios: {
      supportedHost: process.platform === 'darwin',
      simctl:
        process.platform === 'darwin'
          ? await command(xcrun, [
              'simctl',
              'list',
              'devices',
              'available',
              '-j',
            ])
          : { available: false, output: null },
    },
    automation: {
      maestro: await command(await executable('maestro'), ['--version']),
      detox: await command(await executable('detox'), ['--version']),
      appium: await command(await executable('appium'), ['--version']),
    },
    note: 'Host-integrated device facilities may not be visible from a shell and must be recorded by the invoking agent.',
  };
  console.log(JSON.stringify(result, null, 2));
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main();
}
