<!-- repo-map:no-verification -->
<!-- GENERATED FILE -- do not edit by hand.
     Regenerate with `repo-tools map`. -->

# Complete File Inventory

This report lists each source file that the map census finds, with a disposition. The census reads the files that git tracks. Outside a git work tree, it walks the folder. The census skips tool state, dependency folders and build output (for example `.git/`, `node_modules/`, `dist/` and `target/`), and `obj/` and `bin/` for C#.

**Language**: typescript

**Total files**: 92

## Disposition counts

| Disposition | Count | Meaning |
| --- | --: | --- |
| `reachable` | 5 | A `src`-area file that an entry root reaches. |
| `build-entry` | 2 | A `src`-area file that is an entry root, or an ambient `.d.ts` file that the compiler reads. |
| `test-only` | 0 | A `src`-area file that only a test reaches. |
| `orphan` | 0 | A `src`-area file that nothing reaches. Delete it, or wire it to a root. |
| `test` | 73 | A file in a `test/` or `tests/` folder, or a `*.test.ts` or `*.spec.ts` file. |
| `tool` | 11 | A file in a `tools/` or `scripts/` folder outside `src/`. |
| `config` | 1 | A `*.config.*` file of TypeScript or JavaScript. |
| `example` | 0 | A file in `examples/` or `docs/`. |
| `bench` | 0 | A file in `bench/` or `benchmarks/`, or a `*.bench.*` file. |
| **Total** | **92** | |

## Per-area counts

| Area | Files |
| --- | --: |
| `config` | 1 |
| `src` | 7 |
| `tests` | 73 |
| `tools` | 11 |

## Per-package counts

| Package | Files |
| --- | --: |
| `(root)` | 85 |
| `@danielsimonjr/memory-mcp` | 7 |

## All files

| File | Package | Area | Disposition | Lines |
| --- | --- | --- | --- | --: |
| `scripts/build-bundle.mjs` | (root) | tools | tool | 55 |
| `scripts/check-bundle-content.mjs` | (root) | tools | tool | 174 |
| `scripts/check-bundle-version.mjs` | (root) | tools | tool | 237 |
| `scripts/check-pack-list.mjs` | (root) | tools | tool | 197 |
| `scripts/clean.mjs` | (root) | tools | tool | 7 |
| `scripts/publish-version-guard.mjs` | (root) | tools | tool | 207 |
| `src/index.ts` | @danielsimonjr/memory-mcp | src | build-entry | 150 |
| `src/server/MCPServer.ts` | @danielsimonjr/memory-mcp | src | build-entry | 194 |
| `src/server/responseCompressor.ts` | @danielsimonjr/memory-mcp | src | reachable | 183 |
| `src/server/systemFields.ts` | @danielsimonjr/memory-mcp | src | reachable | 48 |
| `src/server/toolDefinitions.ts` | @danielsimonjr/memory-mcp | src | reachable | 3754 |
| `src/server/toolHandlers.ts` | @danielsimonjr/memory-mcp | src | reachable | 3875 |
| `src/server/validation.ts` | @danielsimonjr/memory-mcp | src | reachable | 63 |
| `tests/e2e/tools/advanced-tools.test.ts` | (root) | tests | test | 538 |
| `tests/e2e/tools/artifact-tools.test.ts` | (root) | tests | test | 291 |
| `tests/e2e/tools/boolean-flag-validation.test.ts` | (root) | tests | test | 218 |
| `tests/e2e/tools/cognitive-load-tools.test.ts` | (root) | tests | test | 240 |
| `tests/e2e/tools/cold-storage-modes.test.ts` | (root) | tests | test | 70 |
| `tests/e2e/tools/concurrent-writes.test.ts` | (root) | tests | test | 125 |
| `tests/e2e/tools/consolidation-tools.test.ts` | (root) | tests | test | 191 |
| `tests/e2e/tools/decay-salience-tools.test.ts` | (root) | tests | test | 199 |
| `tests/e2e/tools/decision-tools.test.ts` | (root) | tests | test | 174 |
| `tests/e2e/tools/declared-parameters.test.ts` | (root) | tests | test | 234 |
| `tests/e2e/tools/dream-tools.test.ts` | (root) | tests | test | 218 |
| `tests/e2e/tools/engineering-tools.test.ts` | (root) | tests | test | 199 |
| `tests/e2e/tools/entity-tools.test.ts` | (root) | tests | test | 809 |
| `tests/e2e/tools/entropy-tools.test.ts` | (root) | tests | test | 215 |
| `tests/e2e/tools/exclusion-tools.test.ts` | (root) | tests | test | 128 |
| `tests/e2e/tools/export-restricted.test.ts` | (root) | tests | test | 163 |
| `tests/e2e/tools/fixtures/governance-tool-args.ts` | (root) | tools | tool | 130 |
| `tests/e2e/tools/freshness-tools.test.ts` | (root) | tests | test | 264 |
| `tests/e2e/tools/governance-all-tools.test.ts` | (root) | tests | test | 202 |
| `tests/e2e/tools/governance-tag-writes.test.ts` | (root) | tests | test | 103 |
| `tests/e2e/tools/governance-tools.test.ts` | (root) | tests | test | 294 |
| `tests/e2e/tools/governance-writes.test.ts` | (root) | tests | test | 122 |
| `tests/e2e/tools/handler-smoke.test.ts` | (root) | tests | test | 729 |
| `tests/e2e/tools/heuristic-tools.test.ts` | (root) | tests | test | 129 |
| `tests/e2e/tools/maintenance-tools.test.ts` | (root) | tests | test | 325 |
| `tests/e2e/tools/memoryjs-6-audit.test.ts` | (root) | tests | test | 203 |
| `tests/e2e/tools/memoryjs-6-writes.test.ts` | (root) | tests | test | 281 |
| `tests/e2e/tools/memoryjs-v3-tools.test.ts` | (root) | tests | test | 339 |
| `tests/e2e/tools/merge-self-relations.test.ts` | (root) | tests | test | 45 |
| `tests/e2e/tools/multi-agent-tools.test.ts` | (root) | tests | test | 264 |
| `tests/e2e/tools/observability-tools.test.ts` | (root) | tests | test | 166 |
| `tests/e2e/tools/observation-dedup-tools.test.ts` | (root) | tests | test | 77 |
| `tests/e2e/tools/observation-tools.test.ts` | (root) | tests | test | 542 |
| `tests/e2e/tools/procedural-memory-tools.test.ts` | (root) | tests | test | 159 |
| `tests/e2e/tools/project-context-tools.test.ts` | (root) | tests | test | 181 |
| `tests/e2e/tools/project-scope-tools.test.ts` | (root) | tests | test | 119 |
| `tests/e2e/tools/ref-index-tools.test.ts` | (root) | tests | test | 272 |
| `tests/e2e/tools/reject-system-fields.test.ts` | (root) | tests | test | 164 |
| `tests/e2e/tools/relation-tools.test.ts` | (root) | tests | test | 529 |
| `tests/e2e/tools/retrieve-context.test.ts` | (root) | tests | test | 72 |
| `tests/e2e/tools/role-profile-tools.test.ts` | (root) | tests | test | 171 |
| `tests/e2e/tools/session-tools.test.ts` | (root) | tests | test | 289 |
| `tests/e2e/tools/spell-correction-tools.test.ts` | (root) | tests | test | 85 |
| `tests/e2e/tools/temporal-search-tools.test.ts` | (root) | tests | test | 174 |
| `tests/e2e/tools/tool-affordance-tools.test.ts` | (root) | tests | test | 168 |
| `tests/file-path.test.ts` | (root) | tests | test | 188 |
| `tests/integration/mcp-2-protocol.test.ts` | (root) | tests | test | 157 |
| `tests/integration/server.test.ts` | (root) | tests | test | 420 |
| `tests/integration/shutdown-drain.test.ts` | (root) | tests | test | 53 |
| `tests/knowledge-graph.test.ts` | (root) | tests | test | 399 |
| `tests/unit/api-docs/api-examples.test.ts` | (root) | tests | test | 287 |
| `tests/unit/api-docs/api-returns.test.ts` | (root) | tests | test | 184 |
| `tests/unit/api-docs/api-types.test.ts` | (root) | tests | test | 216 |
| `tests/unit/api-docs/check.ts` | (root) | tests | test | 50 |
| `tests/unit/api-docs/conform.ts` | (root) | tests | test | 103 |
| `tests/unit/api-docs/derive.ts` | (root) | tests | test | 207 |
| `tests/unit/api-docs/doc.ts` | (root) | tests | test | 127 |
| `tests/unit/api-docs/shape.ts` | (root) | tests | test | 55 |
| `tests/unit/api-docs/types.ts` | (root) | tests | test | 178 |
| `tests/unit/mcp-json.test.ts` | (root) | tests | test | 136 |
| `tests/unit/plugin-layout.test.ts` | (root) | tests | test | 61 |
| `tests/unit/response-compressor.test.ts` | (root) | tests | test | 186 |
| `tests/unit/scripts/check-bundle-content.test.ts` | (root) | tests | test | 122 |
| `tests/unit/scripts/check-bundle-version.test.ts` | (root) | tests | test | 218 |
| `tests/unit/scripts/check-pack-list.test.ts` | (root) | tests | test | 188 |
| `tests/unit/scripts/publish-version-guard.test.ts` | (root) | tests | test | 187 |
| `tests/unit/server/close-context.test.ts` | (root) | tests | test | 123 |
| `tests/unit/server/handle-tool-call-unknown-names.test.ts` | (root) | tests | test | 82 |
| `tests/unit/server/shutdown-sequence.test.ts` | (root) | tests | test | 91 |
| `tests/unit/server/tool-definitions.test.ts` | (root) | tests | test | 166 |
| `tests/unit/server/validate-fact-handler.test.ts` | (root) | tests | test | 106 |
| `tests/unit/server/validation.test.ts` | (root) | tests | test | 27 |
| `tests/unit/storage-readonly-contract.test.ts` | (root) | tests | test | 74 |
| `tests/unit/tools-migrate-rebuild-native.test.ts` | (root) | tests | test | 49 |
| `tools/chunking-for-files/chunking-for-files.ts` | (root) | tools | tool | 1254 |
| `tools/compress-for-context/compress-for-context.ts` | (root) | tools | tool | 1460 |
| `tools/migrate-from-jsonl-to-sqlite/migrate-from-jsonl-to-sqlite.ts` | (root) | tools | tool | 724 |
| `tools/migrate-from-jsonl-to-sqlite/scripts/rebuild-native.mjs` | (root) | tools | tool | 120 |
| `vitest.config.ts` | (root) | config | config | 45 |

## Skipped links

Links (symbolic links and junctions) that the census did not follow. A link can point to another repository, so no file behind a link is in this inventory or in the graph.

_None._

## Warnings

_None._
