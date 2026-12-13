/**
 * The API.md Common Types gate.
 *
 * The section `## Common Types` of docs/architecture/API.md shows the types `Entity`, `Relation` and
 * `RelationProperties` of `@danielsimonjr/memoryjs`. The test checks three things:
 *
 *  1. Each block lists the same keys, the same optional marks and the same leaf types as the library type
 *     (see types.ts). The type checker of the project reads the library type.
 *  2. The real handlers accept and return the keys that the section documents. The test creates one entity
 *     and one relation with every key that the handlers accept, and reads them back through `open_nodes` and
 *     `read_graph`. The returned keys must equal the keys that the test sent. The sent keys plus the two
 *     computed keys must equal the documented keys.
 *  3. A changed block fails check 1 (the controls).
 *
 * The test does NOT check the comments in a block or the sentences around a block.
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { toolDefinitions } from '../../../src/server/toolDefinitions.js';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { ENTITY_SYSTEM_FIELDS, RELATION_SYSTEM_FIELDS } from '../../../src/server/systemFields.js';
import { COMMON_TYPES, deriveLibraryTypes, keyMapOfBlock, readCommonTypeBlock, readCommonTypesSection } from './types.js';
import type { CommonTypeName, KeyMap } from './types.js';

const root = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const markdown = readFileSync(path.join(root, 'docs/architecture/API.md'), 'utf8');

const documented = (name: CommonTypeName): KeyMap => {
  const block = readCommonTypeBlock(markdown, name);
  if (block === null) throw new Error(`API.md has no block for ${name} under "## Common Types"`);
  return keyMapOfBlock(block);
};

const bare = (map: KeyMap): string[] => Object.keys(map).map((k) => k.replace(/\?$/, '')).sort();

let library: Record<CommonTypeName, KeyMap>;

// The build of the TypeScript program reads the library types.
beforeAll(() => {
  library = deriveLibraryTypes(root);
}, 120_000);

describe('Common Types section of API.md', () => {
  it('exists', () => {
    expect(readCommonTypesSection(markdown)).not.toBeNull();
  });

  it.each(COMMON_TYPES.map((n) => [n] as const))('%s block equals the library type', (name) => {
    expect(documented(name)).toEqual(library[name]);
  });

  it('states the key counts of the library types', () => {
    const section = readCommonTypesSection(markdown) ?? '';
    for (const name of COMMON_TYPES) {
      expect(section).toContain(`\`${name}\` has ${Object.keys(library[name]).length} keys`);
    }
  });
});

describe('controls: the comparison can fail', () => {
  const entity = () => readCommonTypeBlock(markdown, 'Entity') ?? '';

  it('finds a key that the block lacks', () => {
    expect(entity()).toMatch(/^\s*contentHash\?:/m);
    expect(keyMapOfBlock(entity().replace(/^\s*contentHash\?:.*$/m, ''))).not.toEqual(library.Entity);
  });

  it('finds a key that the block adds', () => {
    expect(keyMapOfBlock(entity().replace(/\}\s*$/, '  invented?: string;\n}'))).not.toEqual(library.Entity);
  });

  it('finds a wrong optional mark', () => {
    expect(entity()).toContain('importance?:');
    expect(keyMapOfBlock(entity().replace('importance?:', 'importance:'))).not.toEqual(library.Entity);
  });

  it('finds a wrong leaf type', () => {
    expect(entity()).toMatch(/ttl\?: number/);
    expect(keyMapOfBlock(entity().replace(/ttl\?: number/, 'ttl?: string'))).not.toEqual(library.Entity);
  });

  it('finds a wrong literal in a union', () => {
    expect(entity()).toContain("'archived'");
    expect(keyMapOfBlock(entity().replace("'archived'", "'deleted'"))).not.toEqual(library.Entity);
  });
});

describe('real handlers', () => {
  const BASE = mkdtempSync(path.join(tmpdir(), 'api-types-'));
  let ctx: ManagerContext;
  afterAll(() => {
    ctx.close();
    rmSync(BASE, { recursive: true, force: true });
  });

  /** Every key that a client may send to create_entities: the declared keys, then the undeclared keys that the tool still accepts. */
  const entityInput = {
    name: 'Alice',
    entityType: 'person',
    observations: ['Software engineer'],
    tags: ['team'],
    importance: 5,
    parentId: 'Team',
    ttl: 60_000,
    confidence: 0.5,
    projectId: 'p1',
    validFrom: '2020-01-01T00:00:00.000Z',
    validUntil: '2099-01-01T00:00:00.000Z',
    observationMeta: [
      {
        content: 'Software engineer',
        validFrom: '2020-01-01T00:00:00.000Z',
        validUntil: '2099-01-01T00:00:00.000Z',
        recordedAt: '2020-01-01T00:00:00.000Z',
        sourceRef: 'ingest-1-chunk-0',
        meta: { source: ['notes.md'] },
      },
    ],
    causedByFailureId: 'failure-1',
  };
  /** The computed keys: no handler stores them, and check_freshness returns them. */
  const COMPUTED = ['expiresAt', 'freshnessScore'];

  const relationInput = {
    from: 'Alice',
    to: 'Team',
    relationType: 'member_of',
    weight: 0.5,
    confidence: 0.4,
    metadata: { source: 'test' },
    properties: { bidirectional: true, validFrom: '2020-01-01T00:00:00.000Z', validUntil: '2099-01-01T00:00:00.000Z' },
  };

  beforeAll(async () => {
    ctx = new ManagerContext({ storagePath: path.join(BASE, 'memory.jsonl'), storageType: 'jsonl' });
    const team = await handleToolCall('create_entities', { entities: [{ name: 'Team', entityType: 'team', observations: ['The team'] }] }, ctx);
    expect(team.content[0].text).not.toMatch(/^Error/);
    const created = await handleToolCall('create_entities', { entities: [entityInput] }, ctx);
    expect(created.content[0].text).not.toMatch(/^Error/);
    const related = await handleToolCall('create_relations', { relations: [relationInput] }, ctx);
    expect(related.content[0].text).not.toMatch(/^Error/);
  });

  it('open_nodes returns every key that create_entities accepted plus system keys, and these keys plus the computed keys are the Entity keys', async () => {
    const result = await handleToolCall('open_nodes', { names: ['Alice'] }, ctx);
    const entity = JSON.parse(result.content[0].text).entities[0] as Record<string, unknown>;
    const stored = Object.keys(entity);
    for (const key of Object.keys(entityInput)) expect(stored, key).toContain(key);
    for (const key of stored) expect([...Object.keys(entityInput), ...ENTITY_SYSTEM_FIELDS], key).toContain(key);
    expect([...Object.keys(entityInput), ...ENTITY_SYSTEM_FIELDS, ...COMPUTED].sort()).toEqual(bare(documented('Entity')));
  });

  it('create_entities rejects freshnessScore, which no backend stores', async () => {
    const r = await handleToolCall('create_entities', { entities: [{ name: 'X-freshnessScore', entityType: 't', observations: ['o'], freshnessScore: 0.5 }] }, ctx);
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toBe('Error: Invalid entities data');
  });

  it('create_entities stores expiresAt as sent, because memoryjs 6 persists it', async () => {
    const r = await handleToolCall('create_entities', { entities: [{ name: 'X-expiresAt', entityType: 't', observations: ['o'], expiresAt: '2099-01-01T00:00:00.000Z' }] }, ctx);
    expect(r.isError).toBeUndefined();
    const opened = await handleToolCall('open_nodes', { names: ['X-expiresAt'] }, ctx);
    expect(JSON.parse(opened.content[0].text).entities[0].expiresAt).toBe('2099-01-01T00:00:00.000Z');
  });

  it('check_freshness returns the computed keys, and ttl is in milliseconds', async () => {
    const result = await handleToolCall('check_freshness', { entityName: 'Alice' }, ctx);
    const annotated = JSON.parse(result.content[0].text).annotated as Record<string, unknown>;
    for (const key of COMPUTED) expect(annotated, key).toHaveProperty(key);
    expect(Object.keys(annotated).filter((k) => !bare(documented('Entity')).includes(k))).toEqual([]);
    expect(Date.parse(annotated.expiresAt as string) - Date.parse(annotated.createdAt as string)).toBe(entityInput.ttl);
  });

  it('the inputSchema and API.md give ttl in milliseconds, as the library computes it', () => {
    const create = toolDefinitions.find((t) => t.name === 'create_entities');
    const items = (create?.inputSchema.properties as Record<string, { items: { properties: Record<string, { description: string }> } }>).entities.items;
    const ttl = items.properties.ttl.description;
    expect(ttl).toMatch(/milliseconds/);
    expect(ttl).not.toMatch(/seconds until/);
    expect(markdown).not.toMatch(/`ttl\?: number` \| seconds/);
  });

  it('read_graph returns every key that create_relations accepted plus system keys, and these keys are the Relation keys', async () => {
    const result = await handleToolCall('read_graph', {}, ctx);
    const relation = JSON.parse(result.content[0].text).relations[0] as Record<string, unknown>;
    const stored = Object.keys(relation);
    for (const key of Object.keys(relationInput)) expect(stored, key).toContain(key);
    for (const key of stored) expect([...Object.keys(relationInput), ...RELATION_SYSTEM_FIELDS], key).toContain(key);
    expect([...Object.keys(relationInput), ...RELATION_SYSTEM_FIELDS].sort()).toEqual(bare(documented('Relation')));
  });

  it('create_relations keeps three keys of RelationProperties and drops the others', async () => {
    const all = {
      bidirectional: true,
      validFrom: '2020-01-01T00:00:00.000Z',
      validUntil: '2099-01-01T00:00:00.000Z',
      source: 's',
      method: 'declared',
      confirmationCount: 2,
      contradictionCount: 1,
      custom: { a: 1 },
    };
    expect(bare(documented('RelationProperties'))).toEqual(Object.keys(all).sort());
    const r = await handleToolCall('create_relations', { relations: [{ from: 'Alice', to: 'Team', relationType: 'all_props', properties: all }] }, ctx);
    expect(r.content[0].text).not.toMatch(/^Error/);
    const graph = JSON.parse((await handleToolCall('read_graph', {}, ctx)).content[0].text);
    const relation = graph.relations.find((x: { relationType: string }) => x.relationType === 'all_props');
    expect(Object.keys(relation.properties).sort()).toEqual(['bidirectional', 'validFrom', 'validUntil']);
    expect(readCommonTypesSection(markdown) ?? '').toContain('`bidirectional`, `validFrom` and `validUntil`');
  });
});
