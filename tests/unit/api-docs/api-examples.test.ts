/**
 * The API.md Example gate.
 *
 * A tool section of docs/architecture/API.md can have one or more `**Example:**` blocks. Each block is the
 * `arguments` object of a call. The test checks three things about each block:
 *
 *  1. The block uses only keys that the inputSchema of the tool declares, and it has every required key.
 *     Nothing validates arguments against the inputSchema at run time, and a handler drops a key that it does
 *     not read. Only this static check finds a stale or misspelled parameter.
 *  2. The real handler call succeeds on a new seeded graph. A response with `isError` fails the test for every
 *     tool that is not in SKIPPED. Each example runs on its own graph, so one example cannot change the state
 *     of the next.
 *  3. When the handler returns a JSON object, the keys of the object agree with the Returns block of the same
 *     tool: every key is documented, and every key that the block does not mark optional is present.
 *
 * The test also parses each `**Example Response:**` block as JSON and compares its top-level keys with the
 * Returns block in the same way.
 *
 * The test does NOT check:
 *  - the values in a block, the nested keys, or a Returns block that is a union or a named type
 *  - the call of a tool in SKIPPED (the reason is next to each name)
 *  - which keys occur together, when one Returns block shows several forms of one response
 */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { afterAll, describe, expect, it } from 'vitest';
import { toolDefinitions } from '../../../src/server/toolDefinitions.js';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { parseBlock, readReturnsBlocks } from './doc.js';
import type { ReturnsBlock } from './doc.js';

const root = path.resolve(fileURLToPath(new URL('../../..', import.meta.url)));
const markdown = readFileSync(path.join(root, 'docs/architecture/API.md'), 'utf8');

/** Tools whose example cannot run in this test, with the reason. A name that has no example is reported. */
const SKIPPED: Record<string, string> = {
  semantic_search: 'needs an embedding provider (an optional package or a service) that the test does not install',
  find_similar_entities: 'needs an embedding provider (an optional package or a service) that the test does not install',
};

/** Tools whose Returns block shows one of several forms of one response, so a plain key comparison does not apply. */
const FORMS: Record<string, string> = {
  export_graph: 'the plain form is the export text in the chosen format; the block shows the compressed and streamed forms',
};

interface Example {
  tool: string;
  kind: 'Example' | 'Example Response';
  /** 1-based line of the opening fence. */
  line: number;
  text: string;
}

/** Reads the fenced blocks that follow an `**Example...**` marker, under a `### <tool>` heading. */
function readExamples(md: string): Example[] {
  const lines = md.split(/\r?\n/);
  const out: Example[] = [];
  let tool: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const heading = /^### (.+?)\s*$/.exec(lines[i]);
    if (heading) {
      tool = /^\S+$/.test(heading[1]) ? heading[1] : null;
      continue;
    }
    if (/^## /.test(lines[i])) {
      tool = null;
      continue;
    }
    const marker = /^\*\*(Examples?|Example Response):?\*\*/.exec(lines[i]);
    if (!tool || !marker) continue;
    const kind = marker[1] === 'Example Response' ? 'Example Response' : 'Example';
    for (let j = i + 1; j < lines.length && !/^(#|\*\*[A-Z]|---)/.test(lines[j]); j++) {
      if (!/^```/.test(lines[j])) continue;
      const body: string[] = [];
      let k = j + 1;
      while (k < lines.length && !/^```/.test(lines[k])) body.push(lines[k++]);
      out.push({ tool, kind, line: j + 1, text: body.join('\n') });
      j = k;
    }
  }
  return out;
}

/** True when a handler text says that it rejected the arguments, as opposed to a state error. */
function isArgumentRejection(text: string): boolean {
  return /^Error: (Invalid\b|Unknown tool)/.test(text);
}

const examples = readExamples(markdown);
const calls = examples.filter((e) => e.kind === 'Example');
const responses = examples.filter((e) => e.kind === 'Example Response');
const returns = new Map<string, ReturnsBlock>(readReturnsBlocks(markdown).map((b) => [b.tool, b]));

const BASE = mkdtempSync(path.join(tmpdir(), 'api-examples-'));
let counter = 0;

afterAll(() => {
  rmSync(BASE, { recursive: true, force: true });
});

/** A new context on a new file, seeded with the entities and the saved search that the examples name. */
async function freshContext(seedSavedSearch = true): Promise<ManagerContext> {
  const ctx = new ManagerContext({ storagePath: path.join(BASE, `memory-${counter++}.jsonl`), storageType: 'jsonl' });
  const person = (name: string, observation: string) => ({ name, entityType: 'person', observations: [observation] });
  await handleToolCall(
    'create_entities',
    {
      entities: [
        person('Alice', 'Software engineer'),
        person('Bob', 'Works on AI projects'),
        person('Alice Smith', 'Software engineer'),
        person('Alice_Smith', 'Software engineer'),
        { name: 'Machine Learning Initiative', entityType: 'project', observations: ['Started in 2025'] },
        { name: 'Project_X', entityType: 'project', observations: ['A project'] },
        { name: 'Company', entityType: 'organization', observations: ['The company'] },
        { name: 'Engineering_Team', entityType: 'team', observations: ['The engineers'] },
      ],
    },
    ctx,
  );
  await handleToolCall(
    'create_relations',
    { relations: [{ from: 'Alice', to: 'Machine Learning Initiative', relationType: 'leads' }] },
    ctx,
  );
  if (seedSavedSearch) await handleToolCall('save_search', { name: 'active-engineers', query: 'engineer' }, ctx);
  return ctx;
}

async function withContext<T>(run: (ctx: ManagerContext) => Promise<T>, seedSavedSearch = true): Promise<T> {
  const ctx = await freshContext(seedSavedSearch);
  try {
    return await run(ctx);
  } finally {
    ctx.close();
  }
}

/** The documented top-level keys of a Returns block, or null when the block is not one plain object. */
function documentedKeys(tool: string): { name: string; optional: boolean }[] | null {
  const block = returns.get(tool);
  if (!block) return null;
  const { shape } = parseBlock(block.text);
  return shape.k === 'obj' ? shape.props.map((p) => ({ name: p.name, optional: p.optional })) : null;
}

function keyProblems(tool: string, actual: string[]): string[] {
  if (tool in FORMS) return [];
  const doc = documentedKeys(tool);
  if (!doc) return [];
  const names = new Set(doc.map((d) => d.name));
  return [
    ...actual.filter((k) => !names.has(k)).map((k) => `key "${k}" is not in the Returns block`),
    ...doc.filter((d) => !d.optional && !actual.includes(d.name)).map((d) => `required key "${d.name}" is missing`),
  ];
}

/** The keys of an example that the inputSchema of the tool does not declare, and the required keys that it lacks. */
function schemaProblems(tool: string, args: Record<string, unknown>): string[] {
  const def = toolDefinitions.find((t) => t.name === tool);
  if (!def) return [`${tool} is not a tool`];
  const declared = Object.keys(def.inputSchema.properties);
  return [
    ...Object.keys(args).filter((k) => !declared.includes(k)).map((k) => `key "${k}" is not in the inputSchema`),
    ...(def.inputSchema.required ?? []).filter((k) => !(k in args)).map((k) => `required key "${k}" is missing`),
  ];
}

describe('controls', () => {
  it('flags a rejected argument', async () => {
    const r = await withContext((ctx) => handleToolCall('create_entities', { entities: 'not a list' }, ctx));
    expect(isArgumentRejection(r.content[0].text)).toBe(true);
  });

  it('reports a state error as an error, not as a rejected argument', async () => {
    const r = await withContext((ctx) =>
      handleToolCall('create_relations', { relations: [{ from: 'Alice', to: 'Nobody', relationType: 'x' }] }, ctx),
    );
    expect(r.isError).toBe(true);
    expect(r.content[0].text).toBe('Error: Relations reference non-existent entities');
    expect(isArgumentRejection(r.content[0].text)).toBe(false);
  });

  it('finds a key that the inputSchema does not declare, and a required key that is missing', () => {
    expect(schemaProblems('create_entities', { entitees: [] }).sort()).toEqual([
      'key "entitees" is not in the inputSchema',
      'required key "entities" is missing',
    ]);
  });

  it('finds a key that the Returns block does not document, and a required key that is missing', () => {
    expect(keyProblems('resolve_tag', ['tag', 'wasAlias'])).toEqual([
      'key "wasAlias" is not in the Returns block',
      'required key "resolved" is missing',
    ]);
  });
});

describe('statements of API.md that the examples rely on', () => {
  it('create_relations needs both entities to exist', async () => {
    const r = await withContext((ctx) =>
      handleToolCall('create_relations', { relations: [{ from: 'Alice', to: 'Nobody', relationType: 'x' }] }, ctx),
    );
    expect(r.isError).toBe(true);
  });

  it('create_relations creates no relation when one entity of a call does not exist', async () => {
    const text = await withContext(async (ctx) => {
      await handleToolCall(
        'create_relations',
        { relations: [{ from: 'Alice', to: 'Bob', relationType: 'knows' }, { from: 'Alice', to: 'Nobody', relationType: 'knows' }] },
        ctx,
      );
      return (await handleToolCall('open_nodes', { names: ['Alice', 'Bob'] }, ctx)).content[0].text;
    });
    const graph = JSON.parse(text) as { relations: { relationType: string }[] };
    expect(graph.relations.map((x) => x.relationType)).toEqual([]);
  });

  it('resolve_tag resolves an alias to its tag, and a plain tag to itself', async () => {
    await withContext(async (ctx) => {
      await handleToolCall('add_tag_alias', { alias: 'js', canonical: 'javascript' }, ctx);
      const alias = await handleToolCall('resolve_tag', { tag: 'js' }, ctx);
      expect(JSON.parse(alias.content[0].text)).toEqual({ tag: 'js', resolved: 'javascript' });
      const plain = await handleToolCall('resolve_tag', { tag: 'other' }, ctx);
      expect(JSON.parse(plain.content[0].text)).toEqual({ tag: 'other', resolved: 'other' });
    });
  });
});

describe('Example blocks of API.md', () => {
  it('are found', () => {
    expect(calls.length).toBeGreaterThan(30);
  });

  it('every skipped tool has an example', () => {
    const tools = new Set(calls.map((c) => c.tool));
    expect(Object.keys(SKIPPED).filter((t) => !tools.has(t))).toEqual([]);
  });

  it.each(calls.map((c) => [`${c.tool} (line ${c.line})`, c] as const))('%s is JSON', (_name, c) => {
    expect(() => JSON.parse(c.text)).not.toThrow();
  });

  it.each(calls.map((c) => [`${c.tool} (line ${c.line})`, c] as const))('%s uses the keys of the inputSchema', (_name, c) => {
    expect(schemaProblems(c.tool, JSON.parse(c.text) as Record<string, unknown>)).toEqual([]);
  });

  it.each(calls.filter((c) => !(c.tool in SKIPPED)).map((c) => [`${c.tool} (line ${c.line})`, c] as const))(
    '%s succeeds on the seeded graph',
    async (_name, c) => {
      const args = JSON.parse(c.text) as Record<string, unknown>;
      const r = await withContext((ctx) => handleToolCall(c.tool, args, ctx), c.tool !== 'save_search');
      const text = r.content[0].text;
      expect(r.isError ? text : '').toBe('');
      let value: unknown;
      try {
        value = JSON.parse(text);
      } catch {
        return;
      }
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        expect(keyProblems(c.tool, Object.keys(value))).toEqual([]);
        // import_graph reports a parse error in its result, not as isError
        const errors = (value as { errors?: unknown }).errors;
        if (Array.isArray(errors)) expect(errors).toEqual([]);
      }
    },
  );
});

describe('Example Response blocks of API.md', () => {
  it('are found', () => {
    expect(responses.length).toBeGreaterThan(0);
  });

  it.each(responses.map((r) => [`${r.tool} (line ${r.line})`, r] as const))('%s agrees with the Returns block', (_name, r) => {
    const value = JSON.parse(r.text) as unknown;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      expect(keyProblems(r.tool, Object.keys(value))).toEqual([]);
    }
  });
});
