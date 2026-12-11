/**
 * Write paths under memoryjs 6: a repeated name in one create call, the visibility window,
 * the stored `expiresAt`, and the CSV and GraphML import of old and new files.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

describe('memoryjs 6 write paths', () => {
  let ctx: ManagerContext;
  let dir: string;

  const entityNames = async (): Promise<string[]> => {
    const graph = JSON.parse((await handleToolCall('read_graph', {}, ctx)).content[0].text);
    return graph.entities.map((e: { name: string }) => e.name).sort();
  };
  const openNode = async (name: string) =>
    JSON.parse((await handleToolCall('open_nodes', { names: [name] }, ctx)).content[0].text).entities[0];

  beforeEach(async () => {
    dir = join(tmpdir(), `memoryjs6-writes-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
    ctx = new ManagerContext(join(dir, 'graph.jsonl'));
  });

  afterEach(async () => {
    await ctx.flushAudits();
    ctx.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  describe('create_entities with a repeated name', () => {
    it('fails with a tool error that names the repeated name, and creates nothing', async () => {
      const result = await handleToolCall('create_entities', {
        entities: [
          { name: 'Alpha', entityType: 'test', observations: ['first'] },
          { name: 'Beta', entityType: 'test', observations: ['ok'] },
          { name: 'Alpha', entityType: 'test', observations: ['second'] },
        ],
      }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe('Error: Entity "Alpha" appears more than once in one call');
      expect(await entityNames()).toEqual([]);
    });

    it('still creates a list of distinct names, and a name that exists is not a repeat', async () => {
      const first = await handleToolCall('create_entities', {
        entities: [{ name: 'Alpha', entityType: 'test', observations: ['a'] }, { name: 'Beta', entityType: 'test', observations: ['b'] }],
      }, ctx);
      expect(first.isError).toBeUndefined();
      expect(await entityNames()).toEqual(['Alpha', 'Beta']);
      const again = await handleToolCall('create_entities', {
        entities: [{ name: 'Alpha', entityType: 'other', observations: ['c'] }],
      }, ctx);
      expect(again.isError).toBeUndefined();
      expect(await entityNames()).toEqual(['Alpha', 'Beta']);
    });

    it('refuses a name of white space only', async () => {
      const result = await handleToolCall('create_entities', {
        entities: [{ name: '   ', entityType: 'test', observations: ['x'] }],
      }, ctx);
      expect(result.isError).toBe(true);
    });

    it('refuses a tag, a relation endpoint and a CSV import name of white space only', async () => {
      const tag = await handleToolCall('create_entities', {
        entities: [{ name: 'Tagged', entityType: 'test', observations: ['x'], tags: ['  '] }],
      }, ctx);
      expect(tag.isError).toBe(true);
      await handleToolCall('create_entities', {
        entities: [{ name: 'Real', entityType: 'test', observations: ['x'] }],
      }, ctx);
      const relation = await handleToolCall('create_relations', {
        relations: [{ from: '  ', to: 'Real', relationType: 'knows' }],
      }, ctx);
      expect(relation.isError).toBe(true);
      const csv = ['# ENTITIES', 'name,entityType,observations', '"   ",t,o'].join('\n');
      const imported = await handleToolCall('import_graph', { format: 'csv', data: csv }, ctx);
      const report = imported.isError ? { entitiesAdded: 0 } : JSON.parse(imported.content[0].text);
      expect(report.entitiesAdded).toBe(0);
      expect(await entityNames()).toEqual(['Real']);
    });

    it('stores expiresAt as sent, and still refuses the computed freshnessScore', async () => {
      const stored = await handleToolCall('create_entities', {
        entities: [{ name: 'Timed', entityType: 'test', observations: ['x'], expiresAt: '2099-01-01T00:00:00.000Z' }],
      }, ctx);
      expect(stored.isError).toBeUndefined();
      expect((await openNode('Timed')).expiresAt).toBe('2099-01-01T00:00:00.000Z');
      const refused = await handleToolCall('create_entities', {
        entities: [{ name: 'Scored', entityType: 'test', observations: ['x'], freshnessScore: 0.5 }],
      }, ctx);
      expect(refused.isError).toBe(true);
    });
  });

  describe('visibility window', () => {
    beforeEach(async () => {
      await handleToolCall('create_entities', {
        entities: [{ name: 'Memo', entityType: 'note', observations: ['shared draft'] }],
      }, ctx);
    });

    it('stores a UTC window through set_memory_visibility', async () => {
      const result = await handleToolCall('set_memory_visibility', {
        memoryName: 'Memo',
        agentId: 'owner-1',
        visibility: 'team',
        allowedRoles: ['reviewer'],
        visibleFrom: '2026-01-01T00:00:00.000Z',
        visibleUntil: '2026-12-31T00:00:00.000Z',
      }, ctx);
      expect(result.isError).toBeUndefined();
      const memo = await openNode('Memo');
      expect(memo).toMatchObject({
        agentId: 'owner-1',
        visibility: 'team',
        allowedRoles: ['reviewer'],
        visibleFrom: '2026-01-01T00:00:00.000Z',
        visibleUntil: '2026-12-31T00:00:00.000Z',
      });
    });

    it('refuses a date that is not a UTC date-time, names the cause, and changes nothing', async () => {
      const result = await handleToolCall('set_memory_visibility', {
        memoryName: 'Memo',
        agentId: 'owner-1',
        visibility: 'team',
        visibleUntil: '2020-01-01',
      }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('visibleUntil: must be a UTC date-time');
      const memo = await openNode('Memo');
      expect(memo.visibleUntil).toBeUndefined();
      expect(memo.visibility).toBeUndefined();
    });

    it('refuses a window whose start is later than its end, and changes nothing', async () => {
      const result = await handleToolCall('set_memory_visibility', {
        memoryName: 'Memo',
        agentId: 'owner-1',
        visibility: 'team',
        visibleFrom: '2027-01-01T00:00:00.000Z',
        visibleUntil: '2026-01-01T00:00:00.000Z',
      }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('is later than visibleUntil');
      expect((await openNode('Memo')).visibleFrom).toBeUndefined();
    });

    it('refuses a bad window on an entity that is already an agent memory', async () => {
      await handleToolCall('set_memory_visibility', { memoryName: 'Memo', agentId: 'owner-1', visibility: 'private' }, ctx);
      const result = await handleToolCall('set_memory_visibility', {
        memoryName: 'Memo',
        agentId: 'owner-1',
        visibility: 'public',
        visibleFrom: 'not a date',
      }, ctx);
      expect(result.isError).toBe(true);
      const memo = await openNode('Memo');
      expect(memo.visibility).toBe('private');
      expect(memo.visibleFrom).toBeUndefined();
    });

    it('reports a missing entity as a tool error', async () => {
      const result = await handleToolCall('set_memory_visibility', { memoryName: 'Nope', agentId: 'a', visibility: 'team' }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain("Entity 'Nope' not found");
    });

    it('update_entity names the cause of a refused window', async () => {
      const result = await handleToolCall('update_entity', { name: 'Memo', updates: { visibleFrom: 'tomorrow' } }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toContain('Invalid update data');
      expect(result.content[0].text).toContain('visibleFrom: must be a UTC date-time');
    });
  });

  describe('import_graph', () => {
    it('imports a version 1 CSV file (no format marker, no access-control columns)', async () => {
      const csv = [
        '# ENTITIES',
        'name,entityType,observations,createdAt,lastModified,tags,importance',
        'Legacy,person,fact one; fact two,2020-01-01T00:00:00.000Z,2020-01-02T00:00:00.000Z,old; kept,5',
        '',
        '# RELATIONS',
        'from,to,relationType,createdAt,lastModified',
        'Legacy,Legacy,knows,2020-01-01T00:00:00.000Z,2020-01-02T00:00:00.000Z',
      ].join('\n');
      const result = await handleToolCall('import_graph', { format: 'csv', data: csv }, ctx);
      expect(result.isError).toBeUndefined();
      const report = JSON.parse(result.content[0].text);
      expect(report.entitiesAdded).toBe(1);
      expect(report.errors).toEqual([]);
      expect(report.warnings).toEqual([]);
      const legacy = await openNode('Legacy');
      expect(legacy.observations).toEqual(['fact one', 'fact two']);
      expect(legacy.visibility).toBeUndefined();
    });

    it('imports a version 2 CSV file (format marker, no access-control columns)', async () => {
      const csv = [
        '# memoryjs-csv v2',
        '# ENTITIES',
        'name,entityType,observations,createdAt,lastModified,tags,importance',
        'Two,person,a\\;b,2020-01-01T00:00:00.000Z,2020-01-02T00:00:00.000Z,,',
        '',
        '# RELATIONS',
        'from,to,relationType,createdAt,lastModified',
      ].join('\n');
      const result = await handleToolCall('import_graph', { format: 'csv', data: csv }, ctx);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.content[0].text).entitiesAdded).toBe(1);
      expect((await openNode('Two')).observations).toEqual(['a;b']);
    });

    for (const format of ['csv', 'graphml'] as const) {
      it(`keeps a restriction through a ${format} export and import of the current version`, async () => {
        await handleToolCall('create_entities', {
          entities: [{ name: 'Guarded', entityType: 'note', observations: ['x'] }],
        }, ctx);
        await handleToolCall('set_memory_visibility', {
          memoryName: 'Guarded',
          agentId: 'owner-1',
          visibility: 'private',
          allowedRoles: ['admin'],
          visibleUntil: '2999-01-01T00:00:00.000Z',
        }, ctx);
        const exported = await handleToolCall('export_graph', { format, includeRestricted: true }, ctx);
        expect(exported.isError).toBeUndefined();
        await handleToolCall('delete_entities', { entityNames: ['Guarded'] }, ctx);

        const imported = await handleToolCall('import_graph', { format, data: exported.content[0].text }, ctx);
        expect(imported.isError).toBeUndefined();
        expect(JSON.parse(imported.content[0].text).errors).toEqual([]);
        expect(await openNode('Guarded')).toMatchObject({
          agentId: 'owner-1',
          visibility: 'private',
          allowedRoles: ['admin'],
          visibleUntil: '2999-01-01T00:00:00.000Z',
        });
      });
    }

    it('reports a restriction value that is not valid as an import error', async () => {
      const csv = [
        '# memoryjs-csv v3',
        '# ENTITIES',
        'name,entityType,observations,createdAt,lastModified,tags,importance,agentId,visibility,allowedRoles,visibleFrom,visibleUntil',
        'Bad,note,x,2020-01-01T00:00:00.000Z,2020-01-02T00:00:00.000Z,,,owner-1,secret,,,',
      ].join('\n');
      const result = await handleToolCall('import_graph', { format: 'csv', data: csv }, ctx);
      const report = JSON.parse(result.content[0].text);
      expect(report.entitiesAdded).toBe(0);
      expect(report.errors).toEqual([
        "Failed to parse csv data: Invalid CSV entity 1: visibility: 'secret' is not one of private, team, org, shared, public",
      ]);
      expect(await entityNames()).toEqual([]);
    });

    it('keeps the first entity of a name that a file holds twice, and counts the second as skipped', async () => {
      const data = JSON.stringify({
        entities: [
          { name: 'Twice', entityType: 't', observations: ['first'] },
          { name: 'Twice', entityType: 't', observations: ['second'] },
        ],
        relations: [],
      });
      const result = await handleToolCall('import_graph', { format: 'json', data }, ctx);
      expect(result.isError).toBeUndefined();
      const report = JSON.parse(result.content[0].text);
      expect(report).toMatchObject({ entitiesAdded: 1, entitiesSkipped: 1, errors: [] });
      expect((await openNode('Twice')).observations).toEqual(['first']);
    });
  });
});
