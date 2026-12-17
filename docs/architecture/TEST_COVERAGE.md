<!-- repo-map:no-verification -->
<!-- GENERATED FILE -- do not edit by hand.
     Regenerate with `repo-tools map`. -->

# Test Coverage Analysis

## Summary

| Metric | Count |
|--------|-------|
| Total Source Files | 7 |
| Total Test Files | 67 |
| Source Files with Tests | 7 |
| Source Files without Tests | 0 |
| Coverage (raw, direct-import) | **100.0%** |
---

## Source Files Not Imported By A Test

**Every source file is imported by a test file.** 🎉
---

## Source Files Imported By A Test

| Source File | Test Files |
|-------------|------------|
| `src/index.ts` | `file-path.test.ts`, `knowledge-graph.test.ts` |
| `server/MCPServer.ts` | `server.test.ts`, `close-context.test.ts`, `shutdown-sequence.test.ts` |
| `server/responseCompressor.ts` | `response-compressor.test.ts` |
| `server/systemFields.ts` | `reject-system-fields.test.ts`, `api-types.test.ts` |
| `server/toolDefinitions.ts` | `declared-parameters.test.ts`, `export-restricted.test.ts`, `governance-all-tools.test.ts`, `memoryjs-6-audit.test.ts`, `mcp-2-protocol.test.ts`, `server.test.ts`, `api-examples.test.ts`, `api-returns.test.ts`, `api-types.test.ts`, `handle-tool-call-unknown-names.test.ts`, `tool-definitions.test.ts` |
| `server/toolHandlers.ts` | `advanced-tools.test.ts`, `artifact-tools.test.ts`, `boolean-flag-validation.test.ts`, `cognitive-load-tools.test.ts`, `cold-storage-modes.test.ts`, `concurrent-writes.test.ts`, `consolidation-tools.test.ts`, `decay-salience-tools.test.ts`, `decision-tools.test.ts`, `declared-parameters.test.ts`, `dream-tools.test.ts`, `engineering-tools.test.ts`, `entity-tools.test.ts`, `entropy-tools.test.ts`, `exclusion-tools.test.ts`, `export-restricted.test.ts`, `freshness-tools.test.ts`, `governance-all-tools.test.ts`, `governance-tag-writes.test.ts`, `governance-tools.test.ts`, `governance-writes.test.ts`, `handler-smoke.test.ts`, `heuristic-tools.test.ts`, `maintenance-tools.test.ts`, `memoryjs-6-audit.test.ts`, `memoryjs-6-writes.test.ts`, `memoryjs-v3-tools.test.ts`, `merge-self-relations.test.ts`, `multi-agent-tools.test.ts`, `observability-tools.test.ts`, `observation-dedup-tools.test.ts`, `observation-tools.test.ts`, `procedural-memory-tools.test.ts`, `project-context-tools.test.ts`, `project-scope-tools.test.ts`, `ref-index-tools.test.ts`, `reject-system-fields.test.ts`, `relation-tools.test.ts`, `retrieve-context.test.ts`, `role-profile-tools.test.ts`, `session-tools.test.ts`, `spell-correction-tools.test.ts`, `temporal-search-tools.test.ts`, `tool-affordance-tools.test.ts`, `mcp-2-protocol.test.ts`, `server.test.ts`, `api-examples.test.ts`, `api-types.test.ts`, `handle-tool-call-unknown-names.test.ts`, `validate-fact-handler.test.ts`, `storage-readonly-contract.test.ts` |
| `server/validation.ts` | `validation.test.ts` |

---

## Test File Details

| Test File | Imports from Source |
|-----------|---------------------|
| `tools/advanced-tools.test.ts` | 1 files |
| `tools/artifact-tools.test.ts` | 1 files |
| `tools/boolean-flag-validation.test.ts` | 1 files |
| `tools/cognitive-load-tools.test.ts` | 1 files |
| `tools/cold-storage-modes.test.ts` | 1 files |
| `tools/concurrent-writes.test.ts` | 1 files |
| `tools/consolidation-tools.test.ts` | 1 files |
| `tools/decay-salience-tools.test.ts` | 1 files |
| `tools/decision-tools.test.ts` | 1 files |
| `tools/declared-parameters.test.ts` | 2 files |
| `tools/dream-tools.test.ts` | 1 files |
| `tools/engineering-tools.test.ts` | 1 files |
| `tools/entity-tools.test.ts` | 1 files |
| `tools/entropy-tools.test.ts` | 1 files |
| `tools/exclusion-tools.test.ts` | 1 files |
| `tools/export-restricted.test.ts` | 2 files |
| `tools/freshness-tools.test.ts` | 1 files |
| `tools/governance-all-tools.test.ts` | 2 files |
| `tools/governance-tag-writes.test.ts` | 1 files |
| `tools/governance-tools.test.ts` | 1 files |
| `tools/governance-writes.test.ts` | 1 files |
| `tools/handler-smoke.test.ts` | 1 files |
| `tools/heuristic-tools.test.ts` | 1 files |
| `tools/maintenance-tools.test.ts` | 1 files |
| `tools/memoryjs-6-audit.test.ts` | 2 files |
| `tools/memoryjs-6-writes.test.ts` | 1 files |
| `tools/memoryjs-v3-tools.test.ts` | 1 files |
| `tools/merge-self-relations.test.ts` | 1 files |
| `tools/multi-agent-tools.test.ts` | 1 files |
| `tools/observability-tools.test.ts` | 1 files |
| `tools/observation-dedup-tools.test.ts` | 1 files |
| `tools/observation-tools.test.ts` | 1 files |
| `tools/procedural-memory-tools.test.ts` | 1 files |
| `tools/project-context-tools.test.ts` | 1 files |
| `tools/project-scope-tools.test.ts` | 1 files |
| `tools/ref-index-tools.test.ts` | 1 files |
| `tools/reject-system-fields.test.ts` | 2 files |
| `tools/relation-tools.test.ts` | 1 files |
| `tools/retrieve-context.test.ts` | 1 files |
| `tools/role-profile-tools.test.ts` | 1 files |
| `tools/session-tools.test.ts` | 1 files |
| `tools/spell-correction-tools.test.ts` | 1 files |
| `tools/temporal-search-tools.test.ts` | 1 files |
| `tools/tool-affordance-tools.test.ts` | 1 files |
| `tests/file-path.test.ts` | 1 files |
| `integration/mcp-2-protocol.test.ts` | 2 files |
| `integration/server.test.ts` | 3 files |
| `integration/shutdown-drain.test.ts` | 0 files |
| `tests/knowledge-graph.test.ts` | 1 files |
| `api-docs/api-examples.test.ts` | 2 files |
| `api-docs/api-returns.test.ts` | 1 files |
| `api-docs/api-types.test.ts` | 3 files |
| `unit/mcp-json.test.ts` | 0 files |
| `unit/plugin-layout.test.ts` | 0 files |
| `unit/response-compressor.test.ts` | 1 files |
| `scripts/check-bundle-content.test.ts` | 0 files |
| `scripts/check-bundle-version.test.ts` | 0 files |
| `scripts/check-pack-list.test.ts` | 0 files |
| `scripts/publish-version-guard.test.ts` | 0 files |
| `server/close-context.test.ts` | 1 files |
| `server/handle-tool-call-unknown-names.test.ts` | 2 files |
| `server/shutdown-sequence.test.ts` | 1 files |
| `server/tool-definitions.test.ts` | 1 files |
| `server/validate-fact-handler.test.ts` | 1 files |
| `server/validation.test.ts` | 1 files |
| `unit/storage-readonly-contract.test.ts` | 1 files |
| `unit/tools-migrate-rebuild-native.test.ts` | 0 files |
