/**
 * The committed bundle finishes a tool call that it read before stdin closed, then exits 0.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const BUNDLE = join(__dirname, '../../plugin/bundle/index.mjs');
let dir: string | undefined;

afterEach(async () => {
  if (dir) await fs.rm(dir, { recursive: true, force: true });
  dir = undefined;
});

describe('shutdown on stdin close', () => {
  // create_entities takes at most 1,000 entities, so the 5,000 entities go in five calls.
  it('completes five 1,000-entity writes sent just before stdin closes, and exits 0', async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'shutdown-drain-'));
    const store = join(dir, 'memory.jsonl');
    const child = spawn(process.execPath, [BUNDLE], {
      env: { ...process.env, MEMORY_FILE_PATH: store, MEMORY_STORAGE_TYPE: 'jsonl', MEMORY_GOVERNANCE_ENABLED: 'true' },
      stdio: ['pipe', 'pipe', 'ignore'],
    });
    const killer = setTimeout(() => child.kill('SIGKILL'), 50_000);
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    const exited = new Promise<number | null>((resolve) => child.on('exit', (code) => resolve(code)));
    const send = (o: unknown) => JSON.stringify(o) + '\n';
    const batch = (b: number) => Array.from({ length: 1000 }, (_, i) => ({ name: `W${b}_${i}`, entityType: 't', observations: [`o${i}`] }));
    const calls = [0, 1, 2, 3, 4].map((b) => send({ jsonrpc: '2.0', id: 2 + b, method: 'tools/call', params: { name: 'create_entities', arguments: { entities: batch(b) } } })).join('');
    child.stdin.end(
      send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } } })
      + send({ jsonrpc: '2.0', method: 'notifications/initialized' })
      + calls,
    );
    const code = await exited;
    clearTimeout(killer);
    expect(code).toBe(0);
    for (let id = 2; id <= 6; id++) {
      const reply = out.split('\n').find((l) => l.includes(`"id":${id}}`) || l.includes(`"id":${id},`));
      expect(reply, `reply ${id}`).toBeDefined();
      expect(reply).not.toContain('isError');
    }
    const lines = (await fs.readFile(store, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l) as { type: string });
    expect(lines.filter((l) => l.type === 'entity')).toHaveLength(5000);
    const audit = (await fs.readdir(dir)).find((f) => f.includes('audit'));
    expect(audit, 'audit file').toBeDefined();
  }, 60_000);
});
