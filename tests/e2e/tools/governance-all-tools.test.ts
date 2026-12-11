/**
 * Governance sweep of every tool of `tools/list`.
 *
 * Each tool runs on a seeded store under a deny-all policy (`MEMORY_GOVERNANCE_ENABLED=true`).
 * The test hashes every file of the store folder before and after the call; the audit log is the
 * record of the call and is left out. A new tool must be put in one of the lists below, or the
 * test fails, so a write tool cannot skip the policy without a decision.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ManagerContext } from '@danielsimonjr/memoryjs';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { handleToolCall } from '../../../src/server/toolHandlers.js';
import { toolDefinitions } from '../../../src/server/toolDefinitions.js';
import { OVERRIDES, WRITER_SEED, collect, synth } from './fixtures/governance-tool-args.js';

/** Tools that change the store under an allow policy and change nothing under a deny policy. */
const GOVERNED = [
  'create_entities', 'delete_entities', 'create_relations', 'delete_relations', 'invalidate_relation', 'add_observations',
  'delete_observations', 'normalize_observations', 'forget_memory', 'add_tags', 'remove_tags', 'set_importance',
  'add_tags_to_multiple_entities', 'replace_tag', 'merge_tags', 'set_entity_parent', 'move_entity', 'merge_entities',
  'compress_graph', 'archive_entities', 'import_graph', 'ingest', 'create_artifact', 'refresh_entity', 'end_session',
  'update_profile', 'diary_write', 'session_start', 'session_end', 'session_checkpoint', 'add_working_memory',
  'promote_working_memory', 'confirm_memory', 'register_agent', 'set_memory_visibility', 'invalidate_entity',
  'invalidate_observation', 'update_entity', 'add_procedure', 'record_tool_outcome', 'remove_tool_affordance',
  'add_heuristic', 'reinforce_heuristic', 'record_heuristic_contradiction', 'remove_heuristic', 'clear_heuristics',
  'upsert_project_context', 'append_project_fact', 'append_project_convention', 'append_project_command',
  'append_project_glossary_term', 'remove_project_fact', 'remove_project_convention', 'remove_project_command',
  'remove_project_glossary_term', 'clear_project_context', 'propose_decision', 'accept_decision', 'reject_decision',
  'add_exclusion_rule', 'remove_exclusion_rule', 'record_event', 'ingest_dialogue', 'consolidate_relations',
  'create_reflection', 'archive_reflection', 'dream_run_now', 'forget_weak_memories', 'clear_expired_memories',
  'priority_dedup', 'delete_procedure', 'refine_procedure', 'distill_failure',
];

/** Governed tools that report success under a deny policy: the denied write is skipped, not refused. */
const SKIPS_UNDER_DENY = new Set(['consolidate_relations', 'dream_run_now', 'forget_weak_memories', 'clear_expired_memories']);

/** Tools that write a side file that holds no entity. The policy does not cover these files. */
const SIDE_FILE: Record<string, RegExp> = {
  save_search: /saved-searches/, delete_saved_search: /saved-searches/, update_saved_search: /saved-searches/,
  add_tag_alias: /tag-aliases/, remove_tag_alias: /tag-aliases/,
  register_ref: /ref-index/, deregister_ref: /ref-index/,
  reindex: /^\.indexes/, save_reconstructive_memory: /reconstructive/,
};

/**
 * Tools whose library method writes access statistics before it asks the policy. A refused call
 * still changes those fields. `reinforce_memory` calls `AccessTracker.recordAccess` first.
 */
const ACCESS_STATISTICS = new Set(['reinforce_memory']);

/**
 * Tools that write no store file: readers, and tools that change only state in memory (the
 * project scope, RBAC assignments, schedulers, observers). A new tool must be added to one list.
 * With the sweep arguments and seed, these tools wrote nothing: consolidate_session,
 * run_decay_cycle, summarize_entity, resolve_agent_conflict, session_restore, run_consolidation_now.
 */
const NO_STORE_WRITE = [
  'adaptive_reduce_memories', 'adaptive_retrieve', 'analyze_cognitive_load', 'analyze_query',
  'analyze_relation_duplicates', 'audit_history', 'audit_query', 'auto_link_observations', 'boolean_search',
  'cache_clear', 'cache_stats', 'check_exclusion', 'check_freshness', 'check_graph', 'compress_context',
  'compute_entropy', 'configure_distillation', 'consolidate_session', 'counterfactual_query',
  'detect_causal_cycles', 'detect_contradictions', 'detect_heuristic_conflicts', 'detect_patterns', 'diag',
  'diary_read', 'dream_start', 'dream_stop', 'enable_entropy_filter', 'entity_as_of', 'entity_neighbors',
  'entity_timeline', 'estimate_query_cost', 'execute_saved_search', 'export_decision_as_adr_markdown',
  'export_graph', 'extract_facts', 'find_all_paths', 'find_causes', 'find_decisions_by_context',
  'find_duplicate_observations', 'find_duplicates', 'find_effects', 'find_jaccard_duplicate_observations',
  'find_matching_memories_for_rule', 'find_shortest_path', 'find_similar_entities',
  'format_project_context_for_llm', 'format_with_salience_budget', 'freshness_report', 'fuzzy_search',
  'get_aliases_for_tag', 'get_ancestors', 'get_artifact', 'get_centrality', 'get_children',
  'get_connected_components', 'get_context_profile', 'get_decayed_memories', 'get_decision', 'get_decision_chain',
  'get_descendants', 'get_entity_depth', 'get_entity_versions', 'get_event', 'get_event_flow',
  'get_expired_entities', 'get_graph_stats', 'get_heuristic', 'get_parent', 'get_procedure', 'get_procedure_step',
  'get_profile', 'get_project_context', 'get_project_scope', 'get_relevant_reflections', 'get_root_entities',
  'get_search_suggestions', 'get_stale_entities', 'get_subtree', 'get_tool_affordance_stats', 'get_version_chain',
  'get_visible_memories', 'get_world_state', 'graph_size', 'health', 'heuristic_count', 'hierarchy_tree',
  'hybrid_search', 'index_embeddings', 'inspect_entity', 'list_artifacts', 'list_decisions', 'list_exclusion_rules',
  'list_heuristics', 'list_projects', 'list_reflections', 'list_refs', 'list_role_profiles', 'list_saved_searches',
  'list_tag_aliases', 'list_tool_affordances', 'load_reconstructive_memory', 'match_heuristics', 'match_procedure',
  'observations_as_of', 'observe_tool_cancel', 'observe_tool_complete', 'observe_tool_error',
  'observe_tool_partial', 'observe_tool_start', 'open_nodes', 'parse_adr_markdown', 'predict_outcome',
  'query_as_of', 'query_events', 'query_natural_language', 'rbac_assign_role', 'rbac_check_permission',
  'rbac_list_assignments', 'rbac_revoke_role', 'read_graph', 'reconstruct_memory', 'reconstructive_memory_stats',
  'resolve_agent_conflict', 'resolve_ref', 'resolve_tag', 'retrieve_context', 'rollback_operation',
  'run_consolidation_now', 'run_decay_cycle', 'score_salience', 'search_auto', 'search_by_date_range',
  'search_by_time', 'search_cross_agent', 'search_nodes', 'search_nodes_ranked', 'semantic_search',
  'session_restore', 'set_agent_role', 'set_governance_policy', 'set_project_scope', 'smart_search',
  'spell_rebuild_vocabulary', 'spell_suggest', 'spell_vocabulary_size', 'split_transcript', 'start_consolidation',
  'stop_consolidation', 'suggest_tool', 'summarize_entity', 'supersede_decision',
  'synthesize_collaborative_context', 'timeline', 'tool_observer_in_flight_count', 'validate_fact_against_world',
  'validate_graph', 'visualize_graph', 'wake_up', 'who_did_what',
];

const listed = new Set([...GOVERNED, ...Object.keys(SIDE_FILE), ...ACCESS_STATISTICS]);

async function hashStore(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const e of await fs.readdir(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile()) continue;
    const p = join(e.parentPath, e.name);
    const rel = relative(dir, p);
    if (rel.includes('-audit')) continue;
    out[rel] = createHash('sha256').update(await fs.readFile(p)).digest('hex');
  }
  return out;
}

const changedFiles = (a: Record<string, string>, b: Record<string, string>) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);

describe('governance sweep of every tool', () => {
  let dir: string;
  let ctx: ManagerContext;
  let savedFlag: string | undefined;

  beforeEach(async () => {
    savedFlag = process.env.MEMORY_GOVERNANCE_ENABLED;
    process.env.MEMORY_GOVERNANCE_ENABLED = 'true';
    dir = await fs.mkdtemp(join(tmpdir(), 'governance-all-'));
    ctx = new ManagerContext(join(dir, 'memory.jsonl'));
    await ctx.entityManager.createEntities([
      { name: 'Alice', entityType: 'person', observations: ['She likes tea', 'she likes tea'], tags: ['red'], importance: 5 },
      { name: 'Bob', entityType: 'person', observations: ['He likes coffee'], tags: ['blue'] },
      { name: 'sess-1', entityType: 'session', observations: ['session start'] },
    ]);
    await ctx.relationManager.createRelations([{ from: 'Alice', to: 'Bob', relationType: 'knows' }]);
  });

  afterEach(async () => {
    await handleToolCall('dream_stop', {}, ctx);
    await handleToolCall('stop_consolidation', {}, ctx);
    await ctx.flushAudits();
    ctx.close();
    if (savedFlag === undefined) delete process.env.MEMORY_GOVERNANCE_ENABLED;
    else process.env.MEMORY_GOVERNANCE_ENABLED = savedFlag;
    await fs.rm(dir, { recursive: true, force: true });
  });

  /** Run the setup calls, set the policy, and call the tool; return the result and the changed files. */
  async function run(tool: string, deny: boolean) {
    const def = toolDefinitions.find((d) => d.name === tool)!;
    const fixture = OVERRIDES[tool];
    const v: Record<string, unknown> = {};
    if (fixture?.seed) await ctx.entityManager.createEntities(WRITER_SEED as Parameters<typeof ctx.entityManager.createEntities>[0]);
    for (const [name, args] of fixture?.setup ?? []) collect(v, name, await handleToolCall(name, args, ctx));
    if (deny) {
      const no = () => false;
      ctx.governanceManager.setPolicy({ canCreate: no, canUpdate: no, canDelete: no });
    }
    await ctx.flushAudits();
    const before = await hashStore(dir);
    const schema = def.inputSchema as { required?: string[]; properties?: Record<string, Record<string, unknown>> };
    const args = fixture
      ? (typeof fixture.args === 'function' ? fixture.args(v) : fixture.args)
      : Object.fromEntries((schema.required ?? []).map((k) => [k, synth(k, schema.properties?.[k])]));
    const result = await handleToolCall(tool, args, ctx);
    await ctx.flushAudits();
    return { result, changed: changedFiles(before, await hashStore(dir)) };
  }

  it('classifies every tool of tools/list', () => {
    const names = toolDefinitions.map((d) => d.name).sort();
    const classified = [...listed, ...NO_STORE_WRITE].sort();
    expect(classified).toEqual(names);
    expect(new Set(classified).size).toBe(classified.length);
  });

  describe.each(GOVERNED)('%s (governed)', (tool) => {
    it('writes under an allow policy', async () => {
      const { result, changed } = await run(tool, false);
      expect(changed, result.content[0].text).not.toEqual([]);
    });

    it('changes no file under a deny policy', async () => {
      const { result, changed } = await run(tool, true);
      // create_artifact registers its ref, and removes it again when the entity is refused.
      expect(changed.filter((f) => !(tool === 'create_artifact' && /ref-index/.test(f))), result.content[0].text).toEqual([]);
      if (!SKIPS_UNDER_DENY.has(tool)) expect(result.isError, result.content[0].text).toBe(true);
    });
  });

  describe.each(Object.entries(SIDE_FILE))('%s (side file)', (tool, file) => {
    it('changes only its side file under a deny policy', async () => {
      const { changed } = await run(tool, true);
      expect(changed.length).toBeGreaterThan(0);
      for (const f of changed) expect(f).toMatch(file);
    });
  });

  it.each([...ACCESS_STATISTICS])('%s is refused under a deny policy', async (tool) => {
    const { result } = await run(tool, true);
    expect(result.isError).toBe(true);
  });

  it.each(NO_STORE_WRITE)('%s changes no file under a deny policy', async (tool) => {
    const { result, changed } = await run(tool, true);
    expect(changed, result.content[0].text).toEqual([]);
  });
});
