/**
 * Audit of the call sites that memoryjs 6 touches: merge_entities with a repeated or taken name,
 * reserved name prefixes, GraphML files of format version 1 and 2, and what the read tools return
 * for a restricted entity.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { toolDefinitions } from '../../../src/server/toolDefinitions.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

describe('memoryjs 6 call-site audit', () => {
  let ctx: ManagerContext;
  let dir: string;

  const readGraph = async () => JSON.parse((await handleToolCall('read_graph', {}, ctx)).content[0].text);
  const names = async (): Promise<string[]> => (await readGraph()).entities.map((e: { name: string }) => e.name).sort();
  const seed = async (list: string[]) => {
    await handleToolCall('create_entities', {
      entities: list.map((name) => ({ name, entityType: 't', observations: [`${name.toLowerCase()}1`] })),
    }, ctx);
  };

  beforeEach(async () => {
    dir = join(tmpdir(), `memoryjs6-audit-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
    ctx = new ManagerContext(join(dir, 'graph.jsonl'));
  });

  afterEach(async () => {
    await ctx.flushAudits();
    ctx.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  describe('merge_entities', () => {
    beforeEach(() => seed(['A', 'B', 'C']));

    it('merges two entities into the first name', async () => {
      const result = await handleToolCall('merge_entities', { entityNames: ['A', 'B'] }, ctx);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.content[0].text).observations).toEqual(['a1', 'b1']);
      expect(await names()).toEqual(['A', 'C']);
    });

    it('merges into the first name of the list, or into a new name', async () => {
      const first = await handleToolCall('merge_entities', { entityNames: ['A', 'B'], targetName: 'A' }, ctx);
      expect(first.isError).toBeUndefined();
      expect(await names()).toEqual(['A', 'C']);
      const renamed = await handleToolCall('merge_entities', { entityNames: ['A', 'C'], targetName: 'AC' }, ctx);
      expect(renamed.isError).toBeUndefined();
      expect(await names()).toEqual(['AC']);
    });

    it('refuses a name that the list holds twice, and keeps every entity', async () => {
      const result = await handleToolCall('merge_entities', { entityNames: ['A', 'A'] }, ctx);
      expect(result.isError).toBe(true);
      expect(result.content[0].text).toBe('Error: Entity "A" appears more than once in entityNames');
      expect(await names()).toEqual(['A', 'B', 'C']);
    });

    it('refuses a target name that another entity holds, and keeps every entity', async () => {
      for (const targetName of ['C', 'B']) {
        const result = await handleToolCall('merge_entities', { entityNames: ['A', 'B'], targetName }, ctx);
        expect(result.isError, targetName).toBe(true);
        expect(result.content[0].text).toBe(`Error: Target entity "${targetName}" already exists. Use a new name or the first name of the list`);
        expect(await names()).toEqual(['A', 'B', 'C']);
      }
    });
  });

  describe('reserved name prefixes', () => {
    it('create_artifact refuses a toolName that starts with profile- or diary-', async () => {
      for (const toolName of ['profile-notes', 'diary-notes']) {
        const result = await handleToolCall('create_artifact', { content: 'x', toolName, artifactType: 'tool_output' }, ctx);
        expect(result.isError, toolName).toBe(true);
        expect(result.content[0].text, toolName).toMatch(/is reserved for the (profile|diary) system/);
      }
      const ok = await handleToolCall('create_artifact', { content: 'x', toolName: 'notes', artifactType: 'tool_output' }, ctx);
      expect(ok.isError).toBeUndefined();
      expect(await names()).toHaveLength(1);
    });

    it('add_heuristic refuses an id that starts with profile- or diary-', async () => {
      for (const id of ['profile-h', 'diary-h']) {
        const result = await handleToolCall('add_heuristic', { id, condition: 'c', action: 'a' }, ctx);
        expect(result.isError, id).toBe(true);
        expect(result.content[0].text, id).toMatch(/is reserved for the (profile|diary) system/);
      }
      const ok = await handleToolCall('add_heuristic', { id: 'h-ok', condition: 'c', action: 'a' }, ctx);
      expect(ok.isError).toBeUndefined();
    });

    it('the tool descriptions state the rule', () => {
      const artifact = toolDefinitions.find((t) => t.name === 'create_artifact');
      expect(artifact?.description).toMatch(/profile- or diary-/);
      const heuristic = toolDefinitions.find((t) => t.name === 'add_heuristic');
      expect(JSON.stringify(heuristic?.inputSchema)).toMatch(/profile- or diary-/);
    });

    it('session_start takes no session id from the client, so a reserved id cannot reach the library', async () => {
      const tool = toolDefinitions.find((t) => t.name === 'session_start');
      expect(Object.keys(tool?.inputSchema.properties as object)).not.toContain('sessionId');
      const result = await handleToolCall('session_start', { taskDescription: 'x', sessionId: 'profile-s' }, ctx);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.content[0].text).name).toMatch(/^session_/);
    });
  });

  describe('import_graph of GraphML files that an earlier release wrote', () => {
    const nodeKeys = (extra: string) => [
      '  <key id="d0" for="node" attr.name="entityType" attr.type="string"/>',
      '  <key id="d1" for="node" attr.name="observations" attr.type="string"/>',
      '  <key id="d2" for="node" attr.name="createdAt" attr.type="string"/>',
      '  <key id="d3" for="node" attr.name="lastModified" attr.type="string"/>',
      '  <key id="d4" for="node" attr.name="tags" attr.type="string"/>',
      '  <key id="d5" for="node" attr.name="importance" attr.type="double"/>',
      extra,
      '  <key id="e0" for="edge" attr.name="relationType" attr.type="string"/>',
    ].join('\n');
    const body = [
      '    <node id="Ann">',
      '      <data key="d0">person</data>',
      '      <data key="d1">likes tea; a\\;b</data>',
      '      <data key="d4">x</data>',
      '      <data key="d5">5</data>',
      '    </node>',
      '    <node id="Bob">',
      '      <data key="d0">person</data>',
      '      <data key="d1">knows Ann</data>',
      '    </node>',
      '    <edge id="e0" source="Ann" target="Bob">',
      '      <data key="e0">knows</data>',
      '    </edge>',
    ].join('\n');
    const wrap = (keys: string, graphData: string, inner: string) => [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">',
      keys,
      '  <graph id="G" edgedefault="directed">',
      graphData,
      inner,
      '  </graph>',
      '</graphml>',
    ].filter((l) => l !== '').join('\n');

    it('reads version 1 (no format marker): lists split at every semicolon', async () => {
      const v1 = wrap(nodeKeys(''), '', body);
      const result = await handleToolCall('import_graph', { format: 'graphml', data: v1 }, ctx);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.content[0].text)).toMatchObject({ entitiesAdded: 2, relationsAdded: 1, errors: [] });
      const ann = (await readGraph()).entities.find((e: { name: string }) => e.name === 'Ann');
      expect(ann.observations).toEqual(['likes tea', 'a\\', 'b']);
      expect(ann.visibility).toBeUndefined();
    });

    it('reads version 2 (marker 2, no access-control keys): escapes are read back', async () => {
      const keys = ['  <key id="g0" for="graph" attr.name="memoryjs_format" attr.type="int"/>', nodeKeys('')].join('\n');
      const v2 = wrap(keys, '    <data key="g0">2</data>', body);
      const result = await handleToolCall('import_graph', { format: 'graphml', data: v2 }, ctx);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.content[0].text)).toMatchObject({ entitiesAdded: 2, relationsAdded: 1, errors: [] });
      const ann = (await readGraph()).entities.find((e: { name: string }) => e.name === 'Ann');
      expect(ann.observations).toEqual(['likes tea', 'a;b']);
      expect(ann.tags).toEqual(['x']);
      expect(ann.importance).toBe(5);
      expect(ann.visibility).toBeUndefined();
    });
  });

  describe('reads of a restricted entity', () => {
    // The server applies no per-agent filter to read_graph, open_nodes, search_nodes, export_graph
    // or visualize_graph: they serve the owner of the store. Only get_visible_memories and
    // search_cross_agent take an agent id and apply the visibility rule.
    beforeEach(async () => {
      await seed(['Hidden']);
      await handleToolCall('register_agent', { agentId: 'owner-1' }, ctx);
      await handleToolCall('register_agent', { agentId: 'other-1' }, ctx);
      const set = await handleToolCall('set_memory_visibility', { memoryName: 'Hidden', agentId: 'owner-1', visibility: 'private' }, ctx);
      expect(set.isError).toBeUndefined();
    });

    it('read_graph, open_nodes, search_nodes and visualize_graph return it with no agent filter', async () => {
      expect(await names()).toContain('Hidden');
      const opened = JSON.parse((await handleToolCall('open_nodes', { names: ['Hidden'] }, ctx)).content[0].text);
      expect(opened.entities).toHaveLength(1);
      const found = JSON.parse((await handleToolCall('search_nodes', { query: 'hidden' }, ctx)).content[0].text);
      expect(found.entities.map((e: { name: string }) => e.name)).toContain('Hidden');
      const html = await handleToolCall('visualize_graph', {}, ctx);
      expect(html.content[0].text).toContain('Hidden');
    });

    it('get_visible_memories applies the visibility rule for the agent that asks', async () => {
      const owner = JSON.parse((await handleToolCall('get_visible_memories', { agentId: 'owner-1' }, ctx)).content[0].text);
      const other = JSON.parse((await handleToolCall('get_visible_memories', { agentId: 'other-1' }, ctx)).content[0].text);
      expect(owner.memories.map((m: { name: string }) => m.name)).toContain('Hidden');
      expect(other.memories.map((m: { name: string }) => m.name)).not.toContain('Hidden');
    });
  });
});
