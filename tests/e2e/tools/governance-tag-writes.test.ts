/**
 * Governance: the tag, importance and invalidation tools.
 *
 * The memoryjs `EntityManager` methods behind these tools (`addTags`, `removeTags`,
 * `setImportance`, `addTagsToMultipleEntities`, `replaceTag`, `mergeTags`, `invalidateEntity`)
 * write on the raw storage and skip the policy. The server writes through governed updates
 * instead. A bulk tool writes every entity or none.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const CASES: Array<{ tool: string; args: Record<string, unknown>; bulk?: boolean }> = [
  { tool: 'add_tags', args: { entityName: 'Alice', tags: ['Green'] } },
  { tool: 'remove_tags', args: { entityName: 'Alice', tags: ['RED'] } },
  { tool: 'set_importance', args: { entityName: 'Alice', importance: 2 } },
  { tool: 'invalidate_entity', args: { name: 'Alice' } },
  { tool: 'add_tags_to_multiple_entities', args: { entityNames: ['Alice', 'Bob'], tags: ['green'] }, bulk: true },
  { tool: 'replace_tag', args: { oldTag: 'shared', newTag: 'common' }, bulk: true },
  { tool: 'merge_tags', args: { tag1: 'red', tag2: 'blue', targetTag: 'purple' }, bulk: true },
];

describe('tag, importance and invalidation tools under a governance policy', () => {
  let dir: string;
  let ctx: ManagerContext;
  let savedFlag: string | undefined;

  const graphText = async (): Promise<string> => {
    const graph = await ctx.storage.loadGraph();
    return JSON.stringify({ entities: graph.entities, relations: graph.relations });
  };

  beforeEach(async () => {
    savedFlag = process.env.MEMORY_GOVERNANCE_ENABLED;
    process.env.MEMORY_GOVERNANCE_ENABLED = 'true';
    dir = await fs.mkdtemp(join(tmpdir(), 'governance-tags-'));
    ctx = new ManagerContext(join(dir, 'graph.jsonl'));
    await ctx.entityManager.createEntities([
      { name: 'Alice', entityType: 'person', observations: ['a'], tags: ['red', 'shared'], importance: 5 },
      { name: 'Bob', entityType: 'person', observations: ['b'], tags: ['blue', 'shared'] },
    ]);
  });

  afterEach(async () => {
    await ctx.flushAudits();
    ctx.close();
    if (savedFlag === undefined) delete process.env.MEMORY_GOVERNANCE_ENABLED;
    else process.env.MEMORY_GOVERNANCE_ENABLED = savedFlag;
    await fs.rm(dir, { recursive: true, force: true });
  });

  describe.each(CASES)('$tool', ({ tool, args, bulk }) => {
    it('writes under an allow policy', async () => {
      const before = await graphText();
      const result = await handleToolCall(tool, args, ctx);
      expect(result.isError, result.content[0].text).toBeUndefined();
      expect(await graphText()).not.toBe(before);
    });

    it('is refused under a deny policy and stores nothing', async () => {
      const deny = () => false;
      ctx.governanceManager.setPolicy({ canCreate: deny, canUpdate: deny, canDelete: deny });
      const before = await graphText();
      const result = await handleToolCall(tool, args, ctx);
      expect(result.isError, result.content[0].text).toBe(true);
      expect(result.content[0].text).toMatch(/Governance policy blocked/);
      expect(await graphText()).toBe(before);
    });

    it.runIf(bulk)('writes no entity when the policy denies one of them', async () => {
      ctx.governanceManager.setPolicy({ canUpdate: (entity) => entity.name !== 'Bob' });
      const before = await graphText();
      const result = await handleToolCall(tool, args, ctx);
      expect(result.isError, result.content[0].text).toBe(true);
      expect(await graphText()).toBe(before);
    });
  });

  it('add_tags and remove_tags write nothing when the tags do not change', async () => {
    const before = await graphText();
    const added = JSON.parse((await handleToolCall('add_tags', { entityName: 'Alice', tags: ['RED'] }, ctx)).content[0].text);
    const removed = JSON.parse((await handleToolCall('remove_tags', { entityName: 'Alice', tags: ['nope'] }, ctx)).content[0].text);
    expect(added).toEqual({ entityName: 'Alice', addedTags: [] });
    expect(removed).toEqual({ entityName: 'Alice', removedTags: [] });
    expect(await graphText()).toBe(before);
  });

  it('keeps the results of the library methods', async () => {
    const call = async (tool: string, args: Record<string, unknown>) => JSON.parse((await handleToolCall(tool, args, ctx)).content[0].text);
    expect(await call('add_tags', { entityName: 'Alice', tags: ['Green'] })).toEqual({ entityName: 'Alice', addedTags: ['green'] });
    expect(await call('add_tags_to_multiple_entities', { entityNames: ['Alice', 'Nobody'], tags: ['x'] })).toEqual([{ entityName: 'Alice', addedTags: ['x'] }]);
    expect(await call('replace_tag', { oldTag: 'shared', newTag: 'red' })).toEqual({ affectedEntities: ['Alice', 'Bob'], count: 2 });
    expect((await ctx.entityManager.getEntity('Alice'))?.tags).toEqual(['red', 'green', 'x']);
    expect((await ctx.entityManager.getEntity('Bob'))?.tags).toEqual(['blue', 'red']);
    const bad = await handleToolCall('set_importance', { entityName: 'Nobody', importance: 3 }, ctx);
    expect(bad.isError).toBe(true);
    expect(bad.content[0].text).toContain('Nobody');
  });
});
