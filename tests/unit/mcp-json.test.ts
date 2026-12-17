import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

// `.mcp.json` is the file that the plugin marketplace serves to every user: the plugin source is the
// repository, and Claude Code reads this file from the installed copy. A value that names one machine
// (a drive letter, a home folder) breaks every other install. The file may hold only these variables,
// which Claude Code replaces before it starts the server. The documented fields are `command`, `args` and `env`.
const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
// The marketplace installs the plugin/ folder, so CLAUDE_PLUGIN_ROOT is that folder.
const pluginRoot = path.join(root, 'plugin');
const ALLOWED_VARIABLES = ['CLAUDE_PLUGIN_ROOT', 'CLAUDE_PLUGIN_DATA'];

interface Server {
  command: string;
  args: string[];
  env: Record<string, string>;
}
const mcpJson = JSON.parse(readFileSync(path.join(pluginRoot, '.mcp.json'), 'utf8')) as { mcpServers: Record<string, Server> };
const server = mcpJson.mcpServers['memory-mcp'];

/** Every string value that Claude Code reads in the server entry. */
const values = (s: Server): string[] => [s.command, ...s.args, ...Object.values(s.env ?? {})];

/** Replaces each ${VAR} as Claude Code does. A variable outside the map stays as text. */
const expand = (value: string, variables: Record<string, string>): string =>
  value.replace(/\$\{([A-Z_]+)\}/g, (whole, name: string) => variables[name] ?? whole);

describe('.mcp.json holds no value of one machine', () => {
  it('has the memory-mcp server', () => {
    expect(server).toBeDefined();
  });

  it('uses only documented plugin variables', () => {
    const used = values(server).flatMap((v) => [...v.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]));
    expect(used.filter((name) => !ALLOWED_VARIABLES.includes(name))).toEqual([]);
  });

  it('names no drive letter, home folder or absolute path outside a plugin variable', () => {
    for (const v of values(server)) {
      expect(v, v).not.toMatch(/[A-Za-z]:[\\/]/);
      expect(v, v).not.toMatch(/^\//);
      expect(v, v).not.toMatch(/\\Users\\|\/Users\/|\/home\//i);
    }
    // an env value that holds a path starts with a plugin variable, so it never starts with a bare path
    for (const [key, value] of Object.entries(server.env)) {
      if (/PATH|DIR|FILE/.test(key)) expect(value, key).toMatch(/^\$\{CLAUDE_PLUGIN_(ROOT|DATA)\}\//);
    }
  });

  it('keeps the store in the plugin data folder, which survives a plugin update', () => {
    expect(server.env.MEMORY_FILE_PATH).toBe('${CLAUDE_PLUGIN_DATA}/memory.db');
    expect(server.env.MEMORY_STORAGE_TYPE).toBe('sqlite');
  });
});

describe('the plugin server finds its store when Claude Code expands .mcp.json', () => {
  const BASE = mkdtempSync(path.join(tmpdir(), 'mcp-json-'));
  afterAll(() => {
    // The killed server can hold memory.db for a moment on Windows, so the cleanup retries and never fails the test.
    try {
      rmSync(BASE, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* a temp folder that stays is harmless */
    }
  });

  /** Starts the server exactly as the expanded entry says, calls create_entities and returns the answer text. */
  function run(variables: Record<string, string>, cwd: string): Promise<string> {
    const args = server.args.map((a) => expand(a, variables));
    const env: Record<string, string> = { ...(process.env as Record<string, string>) };
    for (const [key, value] of Object.entries(server.env)) env[key] = expand(value, variables);
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill();
        reject(new Error(`no answer within 30 s: ${stderr.slice(0, 300)}`));
      }, 30_000);
      child.stderr.on('data', (c) => (stderr += c.toString('utf8')));
      child.on('error', reject);
      child.stdin.on('error', () => {});
      const send = (msg: unknown) => child.stdin.write(`${JSON.stringify(msg)}\n`);
      createInterface({ input: child.stdout }).on('line', (line) => {
        let m: { id?: number; result?: { content?: { text: string }[] } };
        try {
          m = JSON.parse(line);
        } catch {
          return;
        }
        if (m.id === 1) {
          send({ jsonrpc: '2.0', method: 'notifications/initialized' });
          send({
            jsonrpc: '2.0',
            id: 2,
            method: 'tools/call',
            params: { name: 'create_entities', arguments: { entities: [{ name: 'Probe', entityType: 'test', observations: ['stored'] }] } },
          });
        } else if (m.id === 2) {
          clearTimeout(timer);
          child.kill();
          resolve(m.result?.content?.[0]?.text ?? '');
        }
      });
      send({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'mcp-json-test', version: '0' } },
      });
    });
  }

  it('writes memory.db in the data folder, whatever the working directory is', async () => {
    const data = path.join(BASE, 'data');
    mkdirSync(data, { recursive: true }); // Claude Code creates the folder at the first reference
    const elsewhere = mkdtempSync(path.join(BASE, 'cwd-'));
    const text = await run({ CLAUDE_PLUGIN_ROOT: pluginRoot, CLAUDE_PLUGIN_DATA: data }, elsewhere);
    expect(text).toContain('Probe');
    expect(existsSync(path.join(data, 'memory.db'))).toBe(true);
    expect(existsSync(path.join(elsewhere, 'memory.db'))).toBe(false);
  }, 40_000);

  it('does not write into the plugin root', async () => {
    const data = path.join(BASE, 'data2');
    mkdirSync(data, { recursive: true });
    const before = existsSync(path.join(pluginRoot, 'memory.db')) ? readFileSync(path.join(pluginRoot, 'memory.db')).length : -1;
    await run({ CLAUDE_PLUGIN_ROOT: pluginRoot, CLAUDE_PLUGIN_DATA: data }, BASE);
    const after = existsSync(path.join(pluginRoot, 'memory.db')) ? readFileSync(path.join(pluginRoot, 'memory.db')).length : -1;
    expect(after).toBe(before);
  }, 40_000);
});
