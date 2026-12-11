/**
 * Governance: every write tool goes through a governed manager of the library.
 *
 * With `MEMORY_GOVERNANCE_ENABLED=true`, a policy that denies a write must stop it, and the store
 * must hold no trace of the call. A raw `ctx.storage` write (`saveGraph`, `appendEntity`, ...)
 * skips the policy, so each tool below is run once under an allow policy (the arguments are
 * valid) and once under a deny policy (the call is refused and stores nothing).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { promises as fs } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

type Entities = Parameters<ManagerContext['entityManager']['createEntities']>[0];

const SEED: Entities = [
  { name: 'Alice', entityType: 'person', observations: ['She likes tea'] },
  { name: 'sess-1', entityType: 'session', observations: ['session start'] },
  { name: 'Aging', entityType: 'note', observations: ['old fact'], ttl: 86_400_000, confidence: 0.2 },
];

const CASES: Array<{ tool: string; args: Record<string, unknown> }> = [
  { tool: 'create_entities', args: { entities: [{ name: 'Fresh', entityType: 'note', observations: ['x'] }] } },
  { tool: 'update_entity', args: { name: 'Alice', updates: { importance: 7 } } },
  { tool: 'delete_entities', args: { entityNames: ['Alice'] } },
  { tool: 'add_observations', args: { observations: [{ entityName: 'Alice', contents: ['likes coffee'] }] } },
  { tool: 'normalize_observations', args: { entityName: 'Alice', options: { resolveCoreferences: true }, persist: true } },
  { tool: 'end_session', args: { sessionId: 'sess-1', outcome: 'success' } },
  { tool: 'refresh_entity', args: { entityName: 'Aging' } },
  { tool: 'create_artifact', args: { content: 'output text', toolName: 'my-tool', artifactType: 'tool_output' } },
  { tool: 'set_memory_visibility', args: { memoryName: 'Alice', agentId: 'owner-1', visibility: 'team' } },
];

describe('write tools under a governance policy', () => {
  let dir: string;
  let ctx: ManagerContext;
  let savedFlag: string | undefined;

  const graphText = async (): Promise<string> => {
    const graph = JSON.parse((await handleToolCall('read_graph', {}, ctx)).content[0].text);
    const strip = (e: Record<string, unknown>) => ({ ...e, lastModified: undefined, accessCount: undefined });
    return JSON.stringify({ entities: graph.entities.map(strip), relations: graph.relations });
  };
  // The operator sets the policy here: the policy tool never lifts a restriction (governance-tools.test.ts).
  const setPolicy = async (allow: boolean) => {
    const deny = allow ? undefined : () => false;
    ctx.governanceManager.setPolicy({ canCreate: deny, canUpdate: deny, canDelete: deny });
  };

  beforeEach(async () => {
    savedFlag = process.env.MEMORY_GOVERNANCE_ENABLED;
    process.env.MEMORY_GOVERNANCE_ENABLED = 'true';
    dir = join(tmpdir(), `governance-writes-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await fs.mkdir(dir, { recursive: true });
    ctx = new ManagerContext(join(dir, 'graph.jsonl'));
    await ctx.entityManager.createEntities(SEED);
  });

  afterEach(async () => {
    await ctx.flushAudits();
    ctx.close();
    if (savedFlag === undefined) delete process.env.MEMORY_GOVERNANCE_ENABLED;
    else process.env.MEMORY_GOVERNANCE_ENABLED = savedFlag;
    await fs.rm(dir, { recursive: true, force: true });
  });

  it('normalize_observations has something to write in the seed graph', async () => {
    const preview = await handleToolCall('normalize_observations', { entityName: 'Alice', options: { resolveCoreferences: true } }, ctx);
    expect(JSON.parse(preview.content[0].text).results.length).toBeGreaterThan(0);
  });

  describe.each(CASES)('$tool', ({ tool, args }) => {
    it('succeeds under an allow policy', async () => {
      await setPolicy(true);
      const before = await graphText();
      const result = await handleToolCall(tool, args, ctx);
      expect(result.isError, result.content[0].text).toBeUndefined();
      expect(await graphText()).not.toBe(before);
    });

    it('is refused under a deny policy with a tool error, and stores nothing', async () => {
      await setPolicy(false);
      const before = await graphText();
      const result = await handleToolCall(tool, args, ctx);
      expect(result.isError, result.content[0].text).toBe(true);
      expect(result.content[0].text).toMatch(/Governance policy blocked|blocked by (the )?governance/i);
      expect(await graphText()).toBe(before);
    });
  });

  it('distill_failure stores its lesson through the policy', async () => {
    const agentFields = { memoryType: 'episodic', accessCount: 0, confidence: 0.9, confirmationCount: 0, visibility: 'private', agentId: 'a1' };
    await ctx.entityManager.createEntities([
      {
        name: 'sess-f', entityType: 'session', observations: ['failed run'], outcome: 'failure', ...agentFields,
        startedAt: '2026-01-01T00:00:00.000Z', status: 'completed', memoryCount: 1, consolidatedCount: 0,
      },
      { name: 'ep-1', entityType: 'episode', observations: ['the build broke'], sessionId: 'sess-f', ...agentFields },
    ] as unknown as Entities);
    await setPolicy(false);
    const before = await graphText();
    const denied = await handleToolCall('distill_failure', { sessionId: 'sess-f', minLessonConfidence: 0.1 }, ctx);
    expect(denied.isError, denied.content[0].text).toBe(true);
    expect(denied.content[0].text).toMatch(/Governance policy blocked/);
    expect(await graphText()).toBe(before);

    await setPolicy(true);
    const allowed = await handleToolCall('distill_failure', { sessionId: 'sess-f', minLessonConfidence: 0.1 }, ctx);
    expect(allowed.isError, allowed.content[0].text).toBeUndefined();
    expect(JSON.parse(allowed.content[0].text).createdEntities.length).toBeGreaterThan(0);
  });

  it('dream_run_now leaves the store as it was under a deny policy', async () => {
    await setPolicy(false);
    const before = await graphText();
    await handleToolCall('dream_run_now', {}, ctx);
    expect(await graphText()).toBe(before);
  });
});
