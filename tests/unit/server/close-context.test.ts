/**
 * closeContext: governance audit appends settle before the context closes (memoryjs 6).
 */

import { describe, it, expect } from 'vitest';
import type { ManagerContext } from '@danielsimonjr/memoryjs';
import { ManagerContext as RealContext } from '@danielsimonjr/memoryjs';
import { closeContext } from '../../../src/server/MCPServer.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

function fakeContext(flush: () => Promise<void>, events: string[]): ManagerContext {
  return {
    flushAudits: async () => {
      events.push('flush:start');
      await flush();
      events.push('flush:end');
    },
    close: () => {
      events.push('close');
    },
  } as unknown as ManagerContext;
}

describe('closeContext', () => {
  it('waits for the audit appends, then closes', async () => {
    const events: string[] = [];
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const done = closeContext(fakeContext(() => pending, events), 5000);
    await Promise.resolve();
    expect(events).toEqual(['flush:start']);
    release();
    await done;
    expect(events).toEqual(['flush:start', 'flush:end', 'close']);
  });

  it('closes after the timeout when an append never settles', async () => {
    const events: string[] = [];
    await closeContext(fakeContext(() => new Promise<void>(() => {}), events), 20);
    expect(events).toEqual(['flush:start', 'close']);
  });

  it('closes a real context that has no governance audit', async () => {
    const dir = join(tmpdir(), `close-context-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
    try {
      const ctx = new RealContext(join(dir, 'graph.jsonl'));
      await ctx.entityManager.createEntities([{ name: 'A', entityType: 't', observations: ['o'] }]);
      await closeContext(ctx, 5000);
      await closeContext(ctx, 5000);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });
});
