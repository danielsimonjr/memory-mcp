/**
 * Storage modes that cannot load synchronously (memoryjs 6).
 *
 * In JSONL segment mode and in mmap mode, a sync reader of the library throws
 * `StorageNotLoadedError` on a context that has not loaded its file. The server never sets those
 * modes, but an operator can set them in the environment. Every tool call loads the storage first,
 * so a fresh context (a restart) still answers the tools that read through a sync reader.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const MODES: Array<{ name: string; env: Record<string, string> }> = [
  { name: 'segment mode', env: { MEMORY_STORAGE_SEGMENT_COUNT: '2' } },
  { name: 'mmap mode', env: { MEMORY_USE_MMAP: 'true', MEMORY_MMAP_THRESHOLD_BYTES: '1' } },
];

describe.each(MODES)('a fresh context in $name', ({ env }) => {
  let dir: string;
  const saved: Record<string, string | undefined> = {};

  beforeEach(async () => {
    for (const key of Object.keys(env)) saved[key] = process.env[key];
    Object.assign(process.env, env);
    dir = join(tmpdir(), `cold-modes-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
  });

  afterEach(async () => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('reads a stored heuristic, decision and project context through the sync readers', async () => {
    const file = join(dir, 'graph.jsonl');
    const writer = new ManagerContext(file);
    const added = await handleToolCall('add_heuristic', { id: 'h-cold', condition: 'when cold', action: 'load first' }, writer);
    expect(added.isError).toBeUndefined();
    const decided = await handleToolCall('propose_decision', { id: 'd-cold', title: 'Load first', context: 'c', decision: 'd', rationale: 'r' }, writer);
    expect(decided.isError, decided.content[0].text).toBeUndefined();
    await handleToolCall('upsert_project_context_fact', { projectId: 'p-cold', fact: { key: 'k', value: 'v' } }, writer);
    await writer.flushAudits();
    writer.close();

    const reader = new ManagerContext(file);
    try {
      for (const [tool, args] of [
        ['get_heuristic', { id: 'h-cold' }],
        ['get_decision', { id: 'd-cold' }],
        ['get_project_context', { projectId: 'p-cold' }],
        ['get_tool_affordance_stats', { toolName: 'none' }],
      ] as const) {
        const result = await handleToolCall(tool, args, reader);
        expect(result.content[0].text, tool).not.toMatch(/StorageNotLoadedError|not loaded/i);
      }
      const heuristic = await handleToolCall('get_heuristic', { id: 'h-cold' }, reader);
      expect(heuristic.isError).toBeUndefined();
      expect(heuristic.content[0].text).toContain('when cold');
    } finally {
      reader.close();
    }
  });
});
