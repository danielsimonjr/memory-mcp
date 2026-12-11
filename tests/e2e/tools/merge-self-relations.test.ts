/**
 * merge_entities drops a relation between two merged entities instead of keeping it as a
 * relation from the result to itself, and keeps every other relation.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { handleToolCall } from '../../../src/server/toolHandlers.js';

describe('merge_entities and relations between the merged entities', () => {
  let dir: string;
  let ctx: ManagerContext;

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'merge-self-'));
    ctx = new ManagerContext(join(dir, 'memory.jsonl'));
    await ctx.entityManager.createEntities([
      { name: 'A', entityType: 'p', observations: ['a'] },
      { name: 'B', entityType: 'p', observations: ['b'] },
      { name: 'Z', entityType: 'p', observations: ['z'] },
    ]);
    await ctx.relationManager.createRelations([
      { from: 'A', to: 'B', relationType: 'r' }, { from: 'B', to: 'A', relationType: 'r2' },
      { from: 'A', to: 'A', relationType: 'self' }, { from: 'B', to: 'Z', relationType: 'knows' },
      { from: 'Z', to: 'B', relationType: 'likes' },
    ]);
  });

  afterEach(async () => {
    ctx.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it.each([['A', undefined], ['AB', 'AB']])('drops the new self-relations of %s and keeps the others', async (name, targetName) => {
    const result = await handleToolCall('merge_entities', { entityNames: ['A', 'B'], ...(targetName ? { targetName } : {}) }, ctx);
    expect(result.isError, result.content[0].text).toBeUndefined();
    expect(JSON.parse(result.content[0].text).selfRelationsDropped).toBe(2);
    const rels = (await ctx.storage.loadGraph()).relations.map((r) => `${r.from}-${r.relationType}->${r.to}`).sort();
    const kept = name === 'A' ? ['A-self->A'] : ['AB-self->AB'];
    expect(rels).toEqual([...kept, `${name}-knows->Z`, `Z-likes->${name}`].sort());
  });
});
