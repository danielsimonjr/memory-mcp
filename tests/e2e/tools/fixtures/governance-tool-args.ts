/**
 * Arguments for the governance sweep of every tool (governance-all-tools.test.ts).
 *
 * A tool without an entry gets arguments built from the required fields of its input schema.
 * `setup` calls run before the deny policy is set; `collect` keeps the ids they return.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Vals = Record<string, any>;
type Res = { content: Array<{ text: string }> };
type Schema = Record<string, any> | undefined;
export interface ToolCase {
  setup?: Array<[string, Record<string, unknown>]>;
  args: Record<string, unknown> | ((v: Vals) => Record<string, unknown>);
  /** Add WRITER_SEED to the store first, so that a maintenance tool finds work to do. */
  seed?: boolean;
}

const OLD = '2020-01-01T00:00:00.000Z';
const agent = (o: Vals = {}): Vals => ({ memoryType: 'episodic', accessCount: 0, confidence: 0.9, confirmationCount: 0, visibility: 'private', agentId: 'a1', ...o });

/** Entities that the maintenance tools act on: weak, duplicate, expired, and a failed session. */
export const WRITER_SEED: Vals[] = [
  { name: 'Weak', entityType: 'note', observations: ['weak fact'], importance: 0, ...agent({ confidence: 0.1, lastAccessedAt: OLD }), createdAt: OLD, lastModified: OLD },
  { name: 'Dup1', entityType: 'person', observations: ['likes tea', 'lives in Paris'], importance: 1 },
  { name: 'Dup2', entityType: 'person', observations: ['likes tea', 'lives in Paris'], importance: 9 },
  { name: 'sess-f', entityType: 'session', observations: ['failed run'], outcome: 'failure', ...agent(), startedAt: OLD, status: 'completed', memoryCount: 1, consolidatedCount: 0 },
  { name: 'ep-1', entityType: 'episode', observations: ['the build broke'], sessionId: 'sess-f', ...agent() },
  { name: 'wm-old', entityType: 'working_memory', observations: ['temp'], sessionId: 'sess-f', isWorkingMemory: true, expiresAt: OLD, ...agent({ memoryType: 'working' }) },
];
const J = (r: Res): Vals => { try { return JSON.parse(r.content[0].text) as Vals; } catch { return {}; } };

export const OVERRIDES: Record<string, ToolCase> = {
  create_entities: { args: { entities: [{ name: 'Fresh', entityType: 'note', observations: ['x'] }] } },
  create_relations: { args: { relations: [{ from: 'Bob', to: 'Alice', relationType: 'likes' }] } },
  normalize_observations: { args: { entityName: 'Alice', options: { resolveCoreferences: true }, persist: true } },
  add_tags: { args: { entityName: 'Alice', tags: ['green'] } },
  add_tags_to_multiple_entities: { args: { entityNames: ['Alice', 'Bob'], tags: ['green'] } },
  replace_tag: { args: { oldTag: 'red', newTag: 'green' } },
  merge_tags: { args: { tag1: 'red', tag2: 'blue', targetTag: 'purple' } },
  remove_tag_alias: { setup: [['add_tag_alias', { alias: 'crimson', canonical: 'red' }]], args: { alias: 'crimson' } },
  delete_saved_search: { setup: [['save_search', { name: 's1', query: 'Alice' }]], args: { name: 's1' } },
  update_saved_search: { setup: [['save_search', { name: 's1', query: 'Alice' }]], args: { name: 's1', updates: { query: 'Bob' } } },
  move_entity: { args: { entityName: 'Alice', newParentName: 'Bob' } },
  compress_graph: { setup: [['create_entities', { entities: [{ name: 'Alicia', entityType: 'person', observations: ['She likes tea'] }] }]], args: { threshold: 0.3 } },
  archive_entities: { args: { importanceLessThan: 10 } },
  import_graph: { args: { format: 'json', data: JSON.stringify({ entities: [{ name: 'Imp', entityType: 'note', observations: ['i'] }, { name: 'Alice', entityType: 'person', observations: ['new obs'] }], relations: [] }), mergeStrategy: 'merge' } },
  export_graph: { args: { format: 'csv' } },
  deregister_ref: { setup: [['register_ref', { ref: 'r1', entityName: 'Alice' }]], args: { ref: 'r1' } },
  distill_failure: { seed: true, args: { sessionId: 'sess-f', minLessonConfidence: 0.1 } },
  end_session: { args: { sessionId: 'sess-1', outcome: 'failure' } },
  dream_run_now: { seed: true, args: {} },
  clear_expired_memories: { seed: true, args: {} },
  session_end: { setup: [['session_start', {}]], args: (v) => ({ sessionId: v.sess }) },
  session_checkpoint: { setup: [['session_start', {}]], args: (v) => ({ sessionId: v.sess }) },
  promote_working_memory: { setup: [['add_working_memory', { sessionId: 'sess-1', content: 'wm fact' }]], args: (v) => ({ memoryName: v.wm }) },
  confirm_memory: { setup: [['add_working_memory', { sessionId: 'sess-1', content: 'wm fact' }]], args: (v) => ({ memoryName: v.wm }) },
  reinforce_memory: { setup: [['add_working_memory', { sessionId: 'sess-1', content: 'wm fact' }]], args: (v) => ({ memoryName: v.wm }) },
  auto_link_observations: { args: { text: 'Alice met Bob', entityName: 'Alice' } },
  consolidate_session: { setup: [['add_working_memory', { sessionId: 'sess-1', content: 'wm fact' }]], args: { sessionId: 'sess-1' } },
  summarize_entity: { args: { entityName: 'Alice', threshold: 0 } },
  priority_dedup: { seed: true, args: { dryRun: false } },
  forget_weak_memories: { seed: true, args: { threshold: 5, dryRun: false } },
  invalidate_observation: { args: { entityName: 'Alice', content: 'She likes tea' } },
  rbac_assign_role: { args: { agentId: 'agent-1', role: 'reader' } },
  rbac_revoke_role: { setup: [['rbac_assign_role', { agentId: 'agent-1', role: 'reader' }]], args: { agentId: 'agent-1', role: 'reader' } },
  delete_procedure: { setup: [['add_procedure', { id: 'p1', name: 'p', steps: [{ order: 1, action: 'a', parameters: {} }] }]], args: { id: 'p1' } },
  refine_procedure: { setup: [['add_procedure', { id: 'p1', name: 'p', steps: [{ order: 1, action: 'a', parameters: {} }] }]], args: { id: 'p1', succeeded: true } },
  reinforce_heuristic: { setup: [['add_heuristic', { condition: 'c', action: 'a', id: 'h1' }]], args: { id: 'h1' } },
  record_heuristic_contradiction: { setup: [['add_heuristic', { condition: 'c', action: 'a', id: 'h1' }]], args: { id: 'h1' } },
  remove_heuristic: { setup: [['add_heuristic', { condition: 'c', action: 'a', id: 'h1' }]], args: { id: 'h1' } },
  clear_heuristics: { setup: [['add_heuristic', { condition: 'c', action: 'a', id: 'h1' }]], args: {} },
  remove_project_fact: { setup: [['append_project_fact', { projectId: 'p1', fact: 'f' }]], args: { projectId: 'p1', fact: 'f' } },
  remove_project_convention: { setup: [['append_project_convention', { projectId: 'p1', convention: 'c' }]], args: { projectId: 'p1', convention: 'c' } },
  remove_project_command: { setup: [['append_project_command', { projectId: 'p1', name: 'b', command: 'make', purpose: 'build' }]], args: { projectId: 'p1', commandName: 'b' } },
  remove_project_glossary_term: { setup: [['append_project_glossary_term', { projectId: 'p1', term: 't', definition: 'd' }]], args: { projectId: 'p1', term: 't' } },
  clear_project_context: { setup: [['append_project_fact', { projectId: 'p1', fact: 'f' }]], args: { projectId: 'p1' } },
  accept_decision: { setup: [['propose_decision', { title: 'd', context: 'c', decision: 'x', id: 'd1' }]], args: (v) => ({ id: v.dec }) },
  reject_decision: { setup: [['propose_decision', { title: 'd', context: 'c', decision: 'x', id: 'd1' }]], args: (v) => ({ id: v.dec, reason: 'no' }) },
  supersede_decision: { setup: [['propose_decision', { title: 'd', context: 'c', decision: 'x', id: 'd1' }], ['propose_decision', { title: 'e', context: 'c', decision: 'y', id: 'd2' }]], args: (v) => ({ id: v.dec, by: v.dec2 }) },
  remove_exclusion_rule: { setup: [['add_exclusion_rule', { pattern: 'secret', id: 'x1' }]], args: (v) => ({ id: v.excl }) },
  consolidate_relations: { setup: [['create_relations', { relations: [{ from: 'Alice', to: 'Bob', relationType: 'Knows' }] }]], args: { apply: true } },
  archive_reflection: { setup: [['create_reflection', { summary: 'lesson', scope: 'global', evidence: ['Alice'], generalizationConfidence: 0.5 }]], args: (v) => ({ id: v.refl }) },
  remove_tool_affordance: { setup: [['record_tool_outcome', { toolName: 'tt', outcome: 'success' }]], args: { toolName: 'tt' } },
  resolve_agent_conflict: { setup: [['add_working_memory', { sessionId: 'sess-1', content: 'a' }], ['add_working_memory', { sessionId: 'sess-1', content: 'b' }]], args: (v) => ({ primaryMemory: v.wms[0], conflictingMemory: v.wms[1] }) },
  run_decay_cycle: { args: {} },
  forget_memory: { args: { content: 'She likes tea' } },
  rollback_operation: { setup: [['update_entity', { name: 'Alice', updates: { importance: 9 } }]], args: (v) => ({ auditEntryId: v.audit }) },
  load_reconstructive_memory: { setup: [['ingest_dialogue', { turns: [{ id: 't1', speaker: 'Alice', text: 'Alice met Bob in Paris' }] }], ['save_reconstructive_memory', {}]], args: {} },
  entity_as_of: { args: { name: 'Alice', asOf: '2026-01-02T03:04:05.000Z' } },
  query_as_of:{ args: { asOf: '2026-01-02T03:04:05.000Z' } },
};

/** Keep the ids that the setup calls return. */
export function collect(v: Vals, tool: string, res: Res): void {
  const d = J(res);
  if (tool === 'add_working_memory') { const n = d.name ?? d.entity?.name ?? d.memory?.name; if (n) { v.wm ??= n; (v.wms ??= []).push(n); } }
  if (tool === 'session_start') v.sess = d.name;
  if (tool === 'session_checkpoint') v.ckpt = d.id ?? d.checkpointId ?? d.checkpoint?.id;
  if (tool === 'propose_decision') { if (v.dec) v.dec2 = d.record?.id; else v.dec = d.record?.id; }
  if (tool === 'add_exclusion_rule') v.excl = d.rule?.id;
  if (tool === 'create_reflection') v.refl = d.id ?? d.reflection?.id ?? d.name;
}

const NAMES: Record<string, string> = { entityName: 'Alice', name: 'Alice', memoryName: 'Alice', sessionId: 'sess-1', from: 'Alice', to: 'Bob',
  sourceEntity: 'Alice', targetEntity: 'Bob', parentName: 'Bob', childName: 'Alice', agentId: 'agent-1', tag: 'red',
  alias: 'crimson', canonical: 'red', canonicalTag: 'red', query: 'Alice', searchName: 'mysearch', ref: 'ref-1',
  content: 'some content', text: 'Alice met Bob', condition: 'when x', action: 'do y', projectId: 'proj-1',
  observation: 'She likes tea', title: 't', id: 'id-1', relationType: 'knows', entityType: 'person' };

/** A value for one required field, built from its schema. */
export function synth(key: string, schema: Schema, depth = 0): unknown {
  if (!schema || depth > 4) return 'Alice';
  if (schema.enum) return schema.enum[0];
  const t = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  if (t === 'string') return NAMES[key] ?? (key.toLowerCase().includes('date') || key.toLowerCase().includes('time') || key.endsWith('At') || key.startsWith('visible') ? '2026-01-02T03:04:05.000Z' : 'Alice');
  if (t === 'number' || t === 'integer') return schema.minimum ?? 1;
  if (t === 'boolean') return true;
  if (t === 'array') {
    if (key === 'entityNames' || key === 'names') return ['Alice', 'Bob'];
    return [synth(key.replace(/s$/, ''), schema.items, depth + 1)];
  }
  if (t === 'object') {
    const o: Record<string, unknown> = {};
    for (const k of schema.required ?? []) o[k] = synth(k, schema.properties?.[k], depth + 1);
    if (key === 'entities' || key === 'entity') { o.name ??= 'Fresh'; o.entityType ??= 'note'; o.observations ??= ['x']; }
    return o;
  }
  return 'Alice';
}

