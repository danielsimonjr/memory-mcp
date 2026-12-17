import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { readBundleVersion } from '../../scripts/check-bundle-version.mjs';

// Claude Code installs the Node.js packages of a plugin when the plugin root holds both a package.json and
// a lockfile. It stops that install after 60 seconds and reports the update as failed. This server needs no
// installed package, because bundle/index.mjs holds all code. The marketplace installs the plugin/ folder of
// this repository (git-subdir), so the plugin root is plugin/. That folder must hold no package.json and no
// lockfile. Then no install runs.
const repo = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const pluginDir = path.join(repo, 'plugin');
const NO_INSTALL_FILES = ['package.json', 'bun.lock', 'bun.lockb', 'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml'];

const packageVersion = (JSON.parse(readFileSync(path.join(repo, 'package.json'), 'utf8')) as { version: string }).version;

describe('the plugin folder', () => {
  it('holds the files that the plugin needs', () => {
    for (const file of ['.claude-plugin/plugin.json', '.mcp.json', 'bundle/index.mjs', 'skills/memory/SKILL.md']) {
      expect(existsSync(path.join(pluginDir, file)), file).toBe(true);
    }
  });

  it('holds no package.json, no lockfile and no node_modules, so Claude Code runs no install', () => {
    expect(existsSync(pluginDir), 'plugin/').toBe(true);
    const names = readdirSync(pluginDir, { recursive: true }) as string[];
    const found = names.filter((entry) => NO_INSTALL_FILES.includes(path.basename(entry)) || path.basename(entry) === 'node_modules');
    expect(found).toEqual([]);
  });

  it('has a manifest at the package version', () => {
    const manifest = JSON.parse(readFileSync(path.join(pluginDir, '.claude-plugin', 'plugin.json'), 'utf8')) as { name: string; version: string };
    expect(manifest.name).toBe('memory-mcp');
    expect(manifest.version).toBe(packageVersion);
  });
});

describe('a copy of the plugin folder alone', () => {
  const base = mkdtempSync(path.join(tmpdir(), 'plugin-layout-'));
  afterAll(() => {
    try {
      rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* a temp folder that stays is harmless */
    }
  });

  // The temp folder has no node_modules above it. A bundle that needs an installed package fails here, even when the
  // repository checkout has node_modules.
  it('starts and reports the package version', async () => {
    const copy = path.join(base, 'plugin');
    cpSync(pluginDir, copy, { recursive: true });
    const version = await readBundleVersion(path.join(copy, 'bundle', 'index.mjs'), {
      env: { MEMORY_STORAGE_TYPE: 'jsonl', MEMORY_FILE_PATH: path.join(base, 'memory.jsonl') },
      timeoutMs: 30_000,
    });
    expect(version).toBe(packageVersion);
  }, 40_000);
});
