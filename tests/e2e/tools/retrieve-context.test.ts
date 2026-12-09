/**
 * retrieve_context E2E tests: budgeted context retrieval over agent memories.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext as KnowledgeGraphManager } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

let manager: KnowledgeGraphManager;
let testDir: string;

const parse = (r: { content: Array<{ type: string; text: string }> }) => JSON.parse(r.content[0].text);

beforeEach(async () => {
  testDir = await fs.mkdtemp(join(tmpdir(), 'retrieve-context-'));
  const memoryPath = join(testDir, 'memory.jsonl');
  await fs.writeFile(memoryPath, '');
  manager = new KnowledgeGraphManager(memoryPath);
  for (const content of ['first note about the build', 'second note about the tests', 'third note about the release']) {
    const r = await handleToolCall('add_working_memory', { sessionId: 's1', content, importance: 5 }, manager);
    expect(r.isError).toBeUndefined();
  }
});

afterEach(async () => {
  await fs.rm(testDir, { recursive: true, force: true });
});

describe('retrieve_context tool', () => {
  it('returns a context package within the budget', async () => {
    const r = await handleToolCall('retrieve_context', { maxTokens: 2000 }, manager);
    expect(r.isError).toBeUndefined();
    const pkg = parse(r);
    expect(Array.isArray(pkg.memories)).toBe(true);
    expect(pkg.memories.length).toBe(3);
    expect(pkg.totalTokens).toBeLessThanOrEqual(2000);
    expect(pkg).toHaveProperty('breakdown');
    expect(pkg).toHaveProperty('excluded');
  });

  it('caps the selection with maxSlots', async () => {
    const pkg = parse(await handleToolCall('retrieve_context', { maxTokens: 2000, maxSlots: 1 }, manager));
    expect(pkg.memories.length).toBe(1);
    expect(pkg.excluded.length).toBe(2);
  });

  it('rejects maxTokens 0', async () => {
    const r = await handleToolCall('retrieve_context', { maxTokens: 0 }, manager);
    expect(r.isError).toBe(true);
  });

  it('rejects composeHops 2', async () => {
    const r = await handleToolCall('retrieve_context', { maxTokens: 2000, composeHops: 2 }, manager);
    expect(r.isError).toBe(true);
  });

  it('summarizes the excluded memories when summarizeExcluded is true', async () => {
    const r = await handleToolCall('retrieve_context', { maxTokens: 2000, maxSlots: 1, summarizeExcluded: true }, manager);
    expect(r.isError).toBeUndefined();
    const pkg = parse(r);
    expect(pkg.memories.length).toBe(1);
    expect(typeof pkg.excludedSummary).toBe('string');
    expect(pkg.excludedSummary.length).toBeGreaterThan(0);
  });

  it('rejects an unknown profile', async () => {
    const r = await handleToolCall('retrieve_context', { maxTokens: 2000, profile: 'nope' }, manager);
    expect(r.isError).toBe(true);
  });
});
