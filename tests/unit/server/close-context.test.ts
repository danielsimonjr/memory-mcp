/**
 * closeContext: the context closes with `closeAsync()` (memoryjs 6.1), bounded by one time limit.
 * When the bound ends, or `closeAsync()` fails, the synchronous `close()` runs so no handle stays open.
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import type { ManagerContext } from '@danielsimonjr/memoryjs';
import { ManagerContext as RealContext, logger } from '@danielsimonjr/memoryjs';
import { closeContext } from '../../../src/server/MCPServer.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

interface Recorder {
  events: string[];
  /** The options that each `closeAsync` call received. */
  options: unknown[];
}

function fakeContext(closeAsync: () => Promise<void>, rec: Recorder): ManagerContext {
  return {
    closeAsync: async (options?: { timeoutMs?: number }) => {
      rec.events.push('closeAsync:start');
      rec.options.push(options);
      await closeAsync();
      rec.events.push('closeAsync:end');
    },
    close: () => {
      rec.events.push('close');
    },
  } as unknown as ManagerContext;
}

const newRecorder = (): Recorder => ({ events: [], options: [] });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('closeContext', () => {
  it('waits for a closeAsync that settles late, inside the bound, and does not call close()', async () => {
    const rec = newRecorder();
    const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    const done = closeContext(fakeContext(() => pending, rec), 5000);
    await Promise.resolve();
    expect(rec.events).toEqual(['closeAsync:start']);
    release();
    await done;
    expect(rec.events).toEqual(['closeAsync:start', 'closeAsync:end']);
    expect(errors).not.toHaveBeenCalled();
  });

  it('gives closeAsync the same bound as its own time limit', async () => {
    const rec = newRecorder();
    await closeContext(fakeContext(async () => undefined, rec), 1234);
    expect(rec.options).toEqual([{ timeoutMs: 1234 }]);
  });

  it('falls back to close() and logs the error when closeAsync never settles', async () => {
    const rec = newRecorder();
    const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    await closeContext(fakeContext(() => new Promise<void>(() => {}), rec), 20);
    expect(rec.events).toEqual(['closeAsync:start', 'close']);
    expect(errors).toHaveBeenCalledTimes(1);
    expect(String(errors.mock.calls[0][0])).toContain('20 ms');
  });

  it('falls back to close() and logs the error when closeAsync rejects', async () => {
    const rec = newRecorder();
    const errors = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const failure = new Error('storage close failed');
    await closeContext(fakeContext(() => Promise.reject(failure), rec), 5000);
    expect(rec.events).toEqual(['closeAsync:start', 'close']);
    expect(errors).toHaveBeenCalledTimes(1);
    expect(errors.mock.calls[0]).toContain(failure);
  });

  it('closes a real context, also when it is closed twice', async () => {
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
