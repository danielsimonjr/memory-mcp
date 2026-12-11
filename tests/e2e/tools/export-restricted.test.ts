/**
 * export_graph and restricted entities (memoryjs 6)
 *
 * Every format except JSON refuses an entity that has an access restriction, because a reader
 * of the file can drop the restriction. The tool passes the refusal on as a tool error and
 * offers `includeRestricted: true` for an owner who wants the export all the same.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { toolDefinitions } from '../../../src/server/toolDefinitions.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const NON_JSON_FORMATS = ['csv', 'graphml', 'gexf', 'dot', 'markdown', 'mermaid', 'turtle', 'rdf-xml', 'json-ld'] as const;

describe('export_graph with restricted entities', () => {
  let ctx: ManagerContext;
  let dir: string;

  beforeEach(async () => {
    dir = join(tmpdir(), `export-restricted-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
    ctx = new ManagerContext(join(dir, 'graph.jsonl'));
    await handleToolCall('create_entities', {
      entities: [
        { name: 'OpenNote', entityType: 'note', observations: ['anyone may read this'] },
        { name: 'SecretNote', entityType: 'note', observations: ['owner only'] },
      ],
    }, ctx);
    const restricted = await handleToolCall('set_memory_visibility', {
      memoryName: 'SecretNote',
      agentId: 'owner-1',
      visibility: 'private',
    }, ctx);
    expect(restricted.isError).toBeUndefined();
  });

  afterEach(async () => {
    await ctx.flushAudits();
    ctx.close();
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('declares includeRestricted as an optional boolean that defaults to false', () => {
    const tool = toolDefinitions.find((t) => t.name === 'export_graph');
    const props = tool?.inputSchema.properties as Record<string, { type: string; default?: unknown; description: string }>;
    expect(props.includeRestricted.type).toBe('boolean');
    expect(props.includeRestricted.default).toBe(false);
    expect(props.includeRestricted.description).toMatch(/refuses/);
    expect(tool?.inputSchema.required).toEqual(['format']);
  });

  it('exports a restricted entity in JSON without the option', async () => {
    const result = await handleToolCall('export_graph', { format: 'json' }, ctx);
    expect(result.isError).toBeUndefined();
    const graph = JSON.parse(result.content[0].text);
    expect(graph.entities.map((e: { name: string }) => e.name).sort()).toEqual(['OpenNote', 'SecretNote']);
    expect(graph.entities.find((e: { name: string }) => e.name === 'SecretNote').visibility).toBe('private');
  });

  for (const format of NON_JSON_FORMATS) {
    it(`refuses ${format} with a tool error that names the entity and the option`, async () => {
      const result = await handleToolCall('export_graph', { format }, ctx);
      expect(result.isError).toBe(true);
      const text = result.content[0].text;
      expect(text).toMatch(/^Error: /);
      expect(text).toContain('SecretNote');
      expect(text).toContain('includeRestricted');
      expect(text).not.toContain('OpenNote');
      // The refusal says that the read tools return the entity: the server has no read filter.
      expect(text).toContain('read_graph');
    });

    it(`exports ${format} with includeRestricted: true`, async () => {
      const result = await handleToolCall('export_graph', { format, includeRestricted: true }, ctx);
      expect(result.isError).toBeUndefined();
      expect(result.content[0].text).toContain('SecretNote');
      expect(result.content[0].text).toContain('OpenNote');
    });
  }

  it('keeps includeRestricted: false as the refusal', async () => {
    const result = await handleToolCall('export_graph', { format: 'csv', includeRestricted: false }, ctx);
    expect(result.isError).toBe(true);
  });

  it('exports a graph without a restricted entity in every format with no option', async () => {
    await handleToolCall('delete_entities', { entityNames: ['SecretNote'] }, ctx);
    for (const format of NON_JSON_FORMATS) {
      const result = await handleToolCall('export_graph', { format }, ctx);
      expect(result.isError, format).toBeUndefined();
      expect(result.content[0].text, format).toContain('OpenNote');
    }
  });

  it('still refuses when redactPii is on', async () => {
    const result = await handleToolCall('export_graph', { format: 'csv', redactPii: true }, ctx);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('SecretNote');
  });

  it('refuses a restriction that is only a role list or a visibility window', async () => {
    await handleToolCall('create_entities', {
      entities: [
        { name: 'RoleNote', entityType: 'note', observations: ['roles'] },
        { name: 'WindowNote', entityType: 'note', observations: ['window'] },
      ],
    }, ctx);
    await handleToolCall('update_entity', { name: 'RoleNote', updates: { allowedRoles: ['admin'] } }, ctx);
    await handleToolCall('update_entity', { name: 'WindowNote', updates: { visibleUntil: '2999-01-01T00:00:00.000Z' } }, ctx);
    await handleToolCall('delete_entities', { entityNames: ['SecretNote'] }, ctx);
    const result = await handleToolCall('export_graph', { format: 'graphml' }, ctx);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('RoleNote');
    expect(result.content[0].text).toContain('WindowNote');
  });

  it('rejects a value that is not a boolean', async () => {
    const result = await handleToolCall('export_graph', { format: 'csv', includeRestricted: 'yes' }, ctx);
    expect(result.isError).toBe(true);
    expect(result.content[0].text).toBe('Error: Invalid includeRestricted value');
  });

  it('refuses a streamed export to a file, and writes it with includeRestricted: true', async () => {
    // The tool confines `outputPath` to the working directory. The test points the working
    // directory at its own temp folder, so nothing is written under the repository root.
    const root = process.cwd();
    const listRoot = async () => (await fs.readdir(root)).filter((n) => !/^(memory|coverage|test-results|\.vitest)/.test(n)).sort();
    const rootBefore = await listRoot();
    const outDir = join(dir, 'out');
    await fs.mkdir(outDir, { recursive: true });
    const cwd = vi.spyOn(process, 'cwd').mockReturnValue(dir);
    try {
      for (const format of ['csv', 'gexf']) {
        const outputPath = join(outDir, `export.${format}`);
        const refused = await handleToolCall('export_graph', { format, streaming: true, outputPath }, ctx);
        expect(refused.isError, format).toBe(true);
        expect(refused.content[0].text).toContain('includeRestricted');
        await expect(fs.access(outputPath), format).rejects.toThrow();

        const written = await handleToolCall('export_graph', { format, streaming: true, outputPath, includeRestricted: true }, ctx);
        expect(written.isError, format).toBeUndefined();
        expect(JSON.parse(written.content[0].text).streamed).toBe(true);
        expect(await fs.readFile(outputPath, 'utf-8')).toContain('SecretNote');
      }
    } finally {
      cwd.mockRestore();
    }
    expect(process.cwd()).toBe(root);
    expect(await listRoot()).toEqual(rootBefore);
  });

  it('refuses a compressed export, and compresses it with includeRestricted: true', async () => {
    const refused = await handleToolCall('export_graph', { format: 'dot', compress: true }, ctx);
    expect(refused.isError).toBe(true);
    const packed = await handleToolCall('export_graph', { format: 'dot', compress: true, includeRestricted: true }, ctx);
    expect(packed.isError).toBeUndefined();
    expect(JSON.parse(packed.content[0].text).compressed).toBe(true);
  });
});
