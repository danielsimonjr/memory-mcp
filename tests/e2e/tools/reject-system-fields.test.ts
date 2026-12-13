/**
 * System-field rejection E2E tests
 *
 * `create_entities` and `create_relations` refuse the fields that the server manages. A client
 * that sends one gets a tool error that names each refused field, and the call stores nothing.
 * `weight`, `confidence` and `metadata` on a relation stay legitimate client fields.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext as KnowledgeGraphManager } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import {
  ENTITY_SYSTEM_FIELDS,
  RELATION_SYSTEM_FIELDS,
} from '../../../src/server/systemFields.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

let manager: KnowledgeGraphManager;
let testDir: string;

beforeEach(async () => {
  testDir = await fs.mkdtemp(join(tmpdir(), 'reject-system-fields-'));
  const memoryPath = join(testDir, 'memory.jsonl');
  await fs.writeFile(memoryPath, '');
  manager = new KnowledgeGraphManager(memoryPath);
});

afterEach(async () => {
  await fs.rm(testDir, { recursive: true, force: true });
});

type ToolResult = { content: Array<{ type: string; text: string }>; isError?: boolean };

const call = async (name: string, args: Record<string, unknown>) =>
  (await handleToolCall(name, args, manager)) as ToolResult;

const text = (r: ToolResult) => r.content[0].text;

const entitySamples: Record<string, unknown> = {
  id: 'client-chosen-id',
  version: 7,
  isLatest: false,
  supersededBy: 'Other',
  lifecycleStatus: 'archived',
  createdAt: '2000-01-01T00:00:00.000Z',
  lastModified: '2000-01-01T00:00:00.000Z',
  contentHash: 'a'.repeat(64),
  parentEntityName: 'Parent',
  rootEntityName: 'Root',
};

const relationSamples: Record<string, unknown> = {
  createdAt: '2000-01-01T00:00:00.000Z',
  lastModified: '2000-01-01T00:00:00.000Z',
};

const graphCounts = async () => {
  const graph = await manager.storage.loadGraph();
  return { entities: graph.entities.length, relations: graph.relations.length };
};

describe('system field lists', () => {
  it('have a sample value for every refused field', () => {
    expect([...ENTITY_SYSTEM_FIELDS].sort()).toEqual(Object.keys(entitySamples).sort());
    expect([...RELATION_SYSTEM_FIELDS].sort()).toEqual(Object.keys(relationSamples).sort());
  });
});

describe('create_entities refuses system fields', () => {
  it.each(Object.entries(entitySamples))('refuses %s and names it', async (field, value) => {
    const result = await call('create_entities', {
      entities: [{ name: 'E1', entityType: 't', observations: ['o'], [field]: value }],
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain(field);
    expect(await graphCounts()).toEqual({ entities: 0, relations: 0 });
  });

  it('names every refused field in one error and stores nothing', async () => {
    const result = await call('create_entities', {
      entities: [
        { name: 'Fine', entityType: 't', observations: [] },
        { name: 'E2', entityType: 't', observations: [], ...entitySamples },
      ],
    });
    expect(result.isError).toBe(true);
    for (const field of Object.keys(entitySamples)) {
      expect(text(result)).toContain(field);
    }
    expect(await graphCounts()).toEqual({ entities: 0, relations: 0 });
  });

  it('creates a normal entity with the client fields', async () => {
    const result = await call('create_entities', {
      entities: [
        {
          name: 'Normal',
          entityType: 't',
          observations: ['o'],
          tags: ['a'],
          importance: 5,
          ttl: 1000,
          confidence: 0.5,
          projectId: 'p',
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    const data = JSON.parse(text(result));
    expect(data[0].name).toBe('Normal');
    expect(data[0].createdAt).toBeDefined();
    expect(data[0].isLatest).not.toBe(false);
  });
});

describe('create_relations refuses system fields', () => {
  beforeEach(async () => {
    await call('create_entities', {
      entities: [
        { name: 'A', entityType: 't', observations: [] },
        { name: 'B', entityType: 't', observations: [] },
      ],
    });
  });

  it.each(Object.entries(relationSamples))('refuses %s and names it', async (field, value) => {
    const result = await call('create_relations', {
      relations: [{ from: 'A', to: 'B', relationType: 'knows', [field]: value }],
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toContain(field);
    expect((await graphCounts()).relations).toBe(0);
  });

  it('still accepts weight, confidence and metadata', async () => {
    const result = await call('create_relations', {
      relations: [
        {
          from: 'A',
          to: 'B',
          relationType: 'knows',
          weight: 0.4,
          confidence: 0.6,
          metadata: { source: 'test' },
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    const data = JSON.parse(text(result));
    expect(data[0].weight).toBe(0.4);
    expect(data[0].confidence).toBe(0.6);
    expect(data[0].metadata).toEqual({ source: 'test' });
  });

  it('creates a normal relation', async () => {
    const result = await call('create_relations', {
      relations: [{ from: 'A', to: 'B', relationType: 'knows' }],
    });
    expect(result.isError).toBeUndefined();
    expect((await graphCounts()).relations).toBe(1);
  });
});
