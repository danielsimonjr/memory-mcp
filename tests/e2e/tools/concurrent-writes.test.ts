/**
 * Read-modify-write tools under concurrent tool calls.
 *
 * Each pair of calls runs together, 20 times, in both start orders. Any serial order of the two
 * calls keeps both changes, so a missing change is a lost update. The suite runs on JSONL and
 * SQLite, with governance off and on (allow policy). Each test has a timeout, so a deadlock fails.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { handleToolCall } from '../../../src/server/toolHandlers.js';

type Call = [string, Record<string, unknown>];
type Entity = { observations: string[]; tags?: string[]; importance?: number; validUntil?: string };

/** Two calls, and a check that both changes are in the store. */
const PAIRS: Array<{ name: string; a: (i: number) => Call; b: (i: number) => Call; check: (e: Entity, i: number) => void }> = [
  {
    name: 'normalize_observations (persist) + add_observations',
    a: () => ['normalize_observations', { entityName: 'Alice', options: { resolveCoreferences: true }, persist: true }],
    b: (i) => ['add_observations', { observations: [{ entityName: 'Alice', contents: [`X${i}`] }] }],
    check: (e, i) => { expect(e.observations).toContain(`X${i}`); expect(e.observations).toContain('Alice went home'); },
  },
  {
    name: 'replace_tag + merge_tags',
    a: () => ['replace_tag', { oldTag: 'red', newTag: 'blue' }],
    b: () => ['merge_tags', { tag1: 'x', tag2: 'y', targetTag: 'z' }],
    check: (e) => expect([...(e.tags ?? [])].sort()).toEqual(['blue', 'z']),
  },
  {
    name: 'add_tags + remove_tags',
    a: (i) => ['add_tags', { entityName: 'Alice', tags: [`t${i}`] }],
    b: () => ['remove_tags', { entityName: 'Alice', tags: ['x'] }],
    check: (e, i) => expect([...(e.tags ?? [])].sort()).toEqual(['red', `t${i}`].sort()),
  },
  {
    name: 'add_tags_to_multiple_entities + replace_tag',
    a: (i) => ['add_tags_to_multiple_entities', { entityNames: ['Alice'], tags: [`m${i}`] }],
    b: () => ['replace_tag', { oldTag: 'red', newTag: 'blue' }],
    check: (e, i) => expect([...(e.tags ?? [])].sort()).toEqual(['blue', `m${i}`, 'x'].sort()),
  },
  {
    name: 'set_importance + add_tags',
    a: (i) => ['set_importance', { entityName: 'Alice', importance: i % 10 }],
    b: (i) => ['add_tags', { entityName: 'Alice', tags: [`s${i}`] }],
    check: (e, i) => { expect(e.importance).toBe(i % 10); expect(e.tags).toContain(`s${i}`); },
  },
  {
    name: 'invalidate_entity + merge_tags',
    a: () => ['invalidate_entity', { name: 'Alice', ended: '2030-01-01T00:00:00.000Z' }],
    b: () => ['merge_tags', { tag1: 'x', tag2: 'y', targetTag: 'z' }],
    check: (e) => { expect(e.validUntil).toBe('2030-01-01T00:00:00.000Z'); expect(e.tags).toContain('z'); },
  },
  {
    name: 'set_memory_visibility (promote) + update_entity',
    a: () => ['set_memory_visibility', { memoryName: 'Alice', agentId: 'a1', visibility: 'team' }],
    b: () => ['update_entity', { name: 'Alice', updates: { confidence: 0.3 } }],
    check: (e) => { const r = e as unknown as Record<string, unknown>; expect(r.confidence).toBe(0.3); expect(r.visibility).toBe('team'); },
  },
];

const CONFIGS = [
  { storage: 'jsonl', file: 'memory.jsonl', governance: false },
  { storage: 'jsonl', file: 'memory.jsonl', governance: true },
  { storage: 'sqlite', file: 'memory.db', governance: false },
  { storage: 'sqlite', file: 'memory.db', governance: true },
] as const;

describe.each(CONFIGS)('concurrent writes ($storage, governance $governance)', ({ storage, file, governance }) => {
  let dir: string;
  let savedFlag: string | undefined;
  const contexts: ManagerContext[] = [];

  const freshContext = async (): Promise<ManagerContext> => {
    const ctx = new ManagerContext({ storagePath: join(dir, `${contexts.length}-${file}`), storageType: storage });
    contexts.push(ctx);
    await ctx.entityManager.createEntities([
      { name: 'Alice', entityType: 'person', observations: ['Alice likes tea', 'She went home'], tags: ['red', 'x'] },
    ]);
    return ctx;
  };
  const run = async (ctx: ManagerContext, [name, args]: Call) => {
    const result = await handleToolCall(name, args, ctx);
    expect(result.isError, `${name}: ${result.content[0].text}`).toBeUndefined();
  };

  beforeEach(async () => {
    savedFlag = process.env.MEMORY_GOVERNANCE_ENABLED;
    if (governance) process.env.MEMORY_GOVERNANCE_ENABLED = 'true';
    else delete process.env.MEMORY_GOVERNANCE_ENABLED;
    dir = await fs.mkdtemp(join(tmpdir(), 'concurrent-writes-'));
  });

  afterEach(async () => {
    for (const ctx of contexts.splice(0)) { await ctx.flushAudits(); ctx.close(); }
    if (savedFlag === undefined) delete process.env.MEMORY_GOVERNANCE_ENABLED;
    else process.env.MEMORY_GOVERNANCE_ENABLED = savedFlag;
    await fs.rm(dir, { recursive: true, force: true });
  });

  it.each(PAIRS)('$name keeps both changes in 20 runs, both start orders', async ({ a, b, check }) => {
    for (let i = 0; i < 20; i++) {
      const ctx = await freshContext();
      await Promise.all(i % 2 === 0 ? [run(ctx, a(i)), run(ctx, b(i))] : [run(ctx, b(i)), run(ctx, a(i))]);
      check((await ctx.entityManager.getEntity('Alice')) as unknown as Entity, i);
    }
  }, 60_000);

  it('add_tags keeps all 50 tags of 50 concurrent calls, and the other tools finish', async () => {
    const ctx = await freshContext();
    await Promise.all(Array.from({ length: 50 }, (_, i) => run(ctx, ['add_tags', { entityName: 'Alice', tags: [`c${i}`] }])));
    const tags = ((await ctx.entityManager.getEntity('Alice')) as unknown as Entity).tags ?? [];
    for (let i = 0; i < 50; i++) expect(tags).toContain(`c${i}`);
    const others: Call[] = [
      ['remove_tags', { entityName: 'Alice', tags: ['x'] }], ['set_importance', { entityName: 'Alice', importance: 3 }],
      ['add_tags_to_multiple_entities', { entityNames: ['Alice'], tags: ['m'] }], ['replace_tag', { oldTag: 'red', newTag: 'blue' }],
      ['merge_tags', { tag1: 'c1', tag2: 'c2', targetTag: 'c12' }], ['invalidate_entity', { name: 'Alice' }],
      ['normalize_observations', { entityName: 'Alice', options: { resolveCoreferences: true }, persist: true }],
    ];
    for (const call of others) await Promise.all(Array.from({ length: 50 }, () => run(ctx, call)));
  }, 60_000);
});
