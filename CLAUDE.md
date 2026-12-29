# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Development Commands

```bash
bun install           # Install all dependencies (bun.lock is authoritative)
bun run build         # Remove dist/, then build TypeScript → JavaScript (tsc)
bun run test          # Run tests with coverage (vitest)
bun run typecheck     # Strict type checking (includes --noUnusedLocals --noUnusedParameters)
bun run typecheck:tests  # The same checks for src and tests/ (tsconfig.test.json; typecheck skips tests/)
bun run watch         # Watch mode for development
bun run clean         # Remove dist/ directory
bun run check:pack    # Fail when the npm tarball holds a build file that has no source
bun run check:bundle  # Fail when the committed bundle (plugin/bundle/index.mjs) reports a version that differs from package.json
bun run check:bundle-content  # Fail when the committed bundle differs from a fresh build (run bun install first)
bun run check:release vX.Y.Z  # Before a publish: fail when the tag differs from package.json or the registry holds the version (see Publishing to npm)
bun run release:gate  # The gate that a local publish runs (see Publishing to npm)

# Run a single test file
bunx vitest run tests/e2e/tools/entity-tools.test.ts

# Run tests matching a pattern
bunx vitest run -t "should create entities"

# Run server locally (after building) — Node is the shipped runtime
node dist/index.js

# Skip benchmark tests
# PowerShell:
$env:SKIP_BENCHMARKS=1; bun run test
# Bash/Unix:
SKIP_BENCHMARKS=1 bun run test

# Standalone tools (in tools/ directory — still npm + package-lock.json)
bun run tools:install # Install dependencies for all standalone tools
bun run tools:build   # Build all standalone tools
```

## Architecture Overview

This is an **MCP protocol wrapper** around the `@danielsimonjr/memoryjs` library, exposing **243 knowledge graph tools** via the Model Context Protocol. After the Phase 13 extraction, this repo contains only 7 TypeScript source files — all core graph logic lives in memoryjs (currently `^6.2.0`). Phase 15 (v12.2.0) added 23 tools surfacing memoryjs v1.14+ features (bitemporal validity, OCC, RBAC, procedural memory, active retrieval, causal reasoning, world model). Phase 16 (v12.3.0) added 53 tools surfacing memoryjs v2.1.0 — `do_not_remember` exclusions (5), decision rationale + ADR markdown dual-write (10), structured project context (12), heuristic guidelines (10), tool affordance + `ToolCallObserver` pipeline (11), observation dedup (2), spell correction (3). Releases after Phase 16 added 12 more tools — a small "active project scope" pair (v12.3.2 backport) and a v12.5.0 engineering/diagnostics category. v12.7.0 upgraded to memoryjs 3.0.0 and added 16 tools — event memory (5), reconstructive memory (3 + 2 snapshot persistence), relation consolidation (2), agent reflection (4) — plus v3 graph-channel/explain options on `hybrid_search`, bringing the total to 242. A later release added `retrieve_context` (budgeted context retrieval), for 243. Latest: v14.1.2 (plugin), on memoryjs `^6.2.0`; `create_entities` and `create_relations` refuse client-sent system fields. `loadGraph()` now returns a read-only borrowed view (deep-frozen outside production), REST 4xx bodies use fixed messages, API keys are project-scoped, and `RateLimiter` gained TTL/LRU bounds. None of those surfaces are reachable from this wrapper except `loadGraph()`, whose contract is pinned by `tests/unit/storage-readonly-contract.test.ts`. On memoryjs 6, `export_graph` refuses a restricted entity unless `includeRestricted: true`, `create_entities` refuses a repeated name, and every visibility write goes through `updateEntity`, which checks the window.

**npm:** `@danielsimonjr/memory-mcp` | **Core lib:** `@danielsimonjr/memoryjs` (versions in package.json)

### Layered Architecture

```
memory-mcp (this repo)              @danielsimonjr/memoryjs (npm dependency)
┌──────────────────────────┐        ┌──────────────────────────────────┐
│  src/index.ts            │        │  ManagerContext (lazy init)      │
│  src/server/MCPServer.ts │───────▶│  EntityManager, RelationManager │
│  src/server/toolDefs.ts  │imports │  SearchManager, IOManager, etc. │
│  src/server/toolHandlers │        │  GraphStorage / SQLiteStorage   │
│  src/server/responseComp.│        │  StorageFactory                 │
└──────────────────────────┘        └──────────────────────────────────┘
```

### Source Files (src/) — 7 files total

| File | Role |
|------|------|
| `index.ts` | Entry point. Creates `ManagerContext`, starts `MCPServer`. Re-exports types from memoryjs for backward compatibility. |
| `server/MCPServer.ts` | Creates MCP `Server`, registers `ListToolsRequest` and `CallToolRequest` handlers. Uses stdio transport. |
| `server/toolDefinitions.ts` | Array of 243 tool schemas (name, description, inputSchema). Organized by category with comment headers. |
| `server/toolHandlers.ts` | Handler registry (`Record<string, ToolHandler>`). Each handler validates args with Zod schemas from memoryjs, calls the appropriate manager method, and returns formatted responses. Large-response tools are wrapped with `withCompression()`. |
| `server/responseCompressor.ts` | Auto-compresses responses >256KB with brotli + base64 encoding. Uses `compress`/`decompress` from memoryjs. |
| `server/validation.ts` | `validateWithSchema` for zod and memoryjs schemas. memoryjs 5 no longer accepts a zod schema in its own validator. |
| `server/systemFields.ts` | The server-managed field lists that `create_entities` and `create_relations` refuse (`rejectSystemFields`). |

### Key Patterns

- **ESM module**: `"type": "module"` in package.json. All local imports use `.js` extensions (e.g., `'./server/MCPServer.js'`).
- **Handler dispatch**: `handleToolCall(name, args, ctx)` looks up handler in `toolHandlers` registry, calls it with `(ctx, args)`.
- **Validation**: Handlers use `validateWithSchema(value, schema, errorMsg)` from `server/validation.ts` (raises memoryjs `ValidationError`). Ad-hoc validation uses `z` from zod directly.
- **Response formatting**: Three helpers from memoryjs — `formatToolResponse(data)` (JSON-stringified), `formatTextResponse(msg)` (plain text), `formatRawResponse(text)` (raw string).
- **Compression wrapper**: `withCompression(async () => handler())` wraps the seven tools that can return large payloads (read_graph, search_nodes, get_subtree, open_nodes, synthesize_collaborative_context, search_cross_agent, get_visible_memories). Responses >256KB get brotli-compressed.
- **Lazy managers**: `ManagerContext` instantiates managers on first access. Available accessors: `ctx.entityManager`, `ctx.relationManager`, `ctx.observationManager`, `ctx.searchManager`, `ctx.tagManager`, `ctx.hierarchyManager`, `ctx.analyticsManager`, `ctx.compressionManager`, `ctx.archiveManager`, `ctx.ioManager`, `ctx.graphTraversal`, `ctx.semanticSearch`, `ctx.rankedSearch`, `ctx.storage` (direct GraphStorage). memoryjs v3 additions: `ctx.hybridSearchManager`, `ctx.governanceManager` (with public `.auditLog`), `ctx.graphRankPrior`, `ctx.eventManager`, `ctx.reflectionManager`, `ctx.reconstructiveMemory()` (method — cached facade), `ctx.close()` (synchronous; releases storage handles) and `ctx.closeAsync()` (memoryjs 6.1; waits for the pending writes, then closes) for shutdown.
- **Backward compat**: `index.ts` re-exports `ManagerContext` as `KnowledgeGraphManager` alias, plus core types.

### Tool Categories (243 tools across 65 categories)

| Category | Count | Key Purpose |
|----------|-------|-------------|
| Entity | 4 | Core CRUD for graph nodes |
| Relation | 2 | Directed edges between entities |
| Observation | 3 | Facts attached to entities, with normalization |
| Search | 7 | Basic, ranked (TF-IDF), boolean, fuzzy, auto-select |
| Intelligent Search | 3 | Hybrid multi-layer, query analysis, reflection-based |
| Semantic Search | 3 | Embedding similarity via OpenAI or local models |
| Saved Searches | 5 | Store and re-execute frequent queries |
| Tag Management | 6 | Tags, bulk ops, importance scores |
| Tag Aliases | 5 | Tag synonym/alias management |
| Hierarchy | 9 | Parent-child trees, subtree traversal |
| Graph Algorithms | 4 | BFS/DFS path finding, centrality, connected components |
| Analytics | 2 | Graph stats and integrity validation |
| Compression | 4 | Duplicate detection, merge, auto-compress, archive |
| Import/Export | 2 | 7 export formats + 3 import formats with merge strategies |
| Ref Index | 4 | Cross-session symbolic reference registration/resolution |
| Artifacts | 3 | Named versioned content blobs attached to entities |
| Temporal Search | 1 | Time-window filtered search across the graph |
| Distillation | 1 | Configure automated observation distillation pipelines |
| Freshness | 5 | Staleness tracking, expiry detection, freshness reporting |
| LLM Query | 1 | Natural-language Q&A over the knowledge graph |
| Governance | 4 | Audited transactions, audit log query/history, rollback |
| Role Profiles | 2 | Per-agent role assignment and profile listing |
| Entropy | 2 | Entropy-based noise filtering and information density scoring |
| Consolidation | 3 | Background memory consolidation scheduling and control |
| Formatter | 1 | Salience-budget-aware context formatting |
| Collaborative | 1 | Multi-agent context synthesis |
| Failure Handling | 2 | Session failure distillation and graceful session end |
| Cognitive Load | 2 | Working-memory load analysis and adaptive reduction |
| Dream Engine | 3 | Background memory maintenance: 8-phase sleep-cycle consolidation |
| **Project Scoping** | **1** | List and filter entities by project (v1.8.0) |
| **Active Project Scope** | **2** | Set/get the server's active project-scope filter — mutable per-session state (`set_project_scope`, `get_project_scope`; v12.3.2 backport) |
| **Memory Versioning** | **2** | Entity version chains and per-entity version history (v1.8.0) |
| **Semantic Forget** | **1** | Two-tier deletion: exact match → semantic similarity fallback (v1.8.0) |
| **Profiles** | **2** | User/agent profile get and update (v1.8.0) |
| **Temporal KG** | **3** | Temporal relation invalidation, time-travel queries, relation timeline (v1.9.0) |
| **Ingestion** | **1** | Format-agnostic conversation/document ingestion pipeline (v1.9.0) |
| **Agent Diary** | **2** | Per-agent persistent journal write and read (v1.9.0) |
| **Session & Working Memory** | **9** | Session lifecycle, working memory CRUD, TTL, promotion, context wake-up (Phase 14) |
| **Auto-Enhancement** | **3** | Auto-link entity mentions, fact extraction, contradiction detection (Phase 14) |
| **Context Compression** | **1** | N-gram text abbreviation with legend for token savings (Phase 14) |
| **Consolidation Pipeline** | **3** | Session consolidation, pattern detection, entity summarization (Phase 14) |
| **Decay & Salience** | **5** | Time-based decay, importance scoring, weak memory cleanup, reinforcement (Phase 14) |
| **Multi-Agent** | **5** | Agent registration, cross-agent search, visibility, conflict resolution (Phase 14) |
| **Observability** | **5** | D3.js graph visualization, transcript splitting, query cost estimation (Phase 14), budgeted context retrieval |
| **Dedup** | **1** | Priority-based smart deduplication (Phase 14) |
| **Entity Bitemporal** | **5** | Time-travel queries: invalidate entities/observations, entity_as_of, observations_as_of, entity_timeline (Phase 15) |
| **Optimistic Concurrency** | **1** | `update_entity` with `expectedVersion` → `VersionConflictError` on stale (Phase 15) |
| **RBAC** | **4** | Role-based access control: assign/revoke/check/list reader/writer/admin/owner permissions (Phase 15) |
| **Procedural Memory** | **6** | Executable how-to sequences with EWMA-refined success rate (Phase 15) |
| **Active Retrieval** | **1** | Iterative query rewriting until coverage threshold met (Phase 15) |
| **Causal Reasoning** | **4** | Chain discovery, counterfactual queries, cycle detection (Phase 15) |
| **World Model** | **3** | Graph snapshots, fact validation, outcome prediction (Phase 15) |
| **Tool Affordance** | **11** | Per-tool outcome recording, affordance stats, suggestion, and the `ToolCallObserver` lifecycle (start/complete/error/partial/cancel/in-flight-count) (Phase 16 / memoryjs v2.1.0) |
| **Heuristic Guidelines** | **10** | Add/get/list/match/reinforce heuristics, contradiction detection and resolution (Phase 16 / memoryjs v2.1.0) |
| **Project Context** | **12** | Structured per-project facts, conventions, commands, and glossary — upsert/append/remove/clear/format-for-LLM (Phase 16 / memoryjs v2.1.0) |
| **Decision Rationale** | **10** | Propose/accept/reject/supersede decisions, decision chains, and ADR markdown export/parse (Phase 16 / memoryjs v2.1.0) |
| **Exclusion (`do_not_remember`)** | **5** | Rule-based memory exclusion: add/list/remove rules, check and find matches (Phase 16 / memoryjs v2.1.0) |
| **Observation Dedup** | **2** | Exact and Jaccard-similarity duplicate observation detection (Phase 16 / memoryjs v2.1.0) |
| **Spell Correction** | **3** | Query spell suggestion, vocabulary rebuild, and vocabulary size reporting (Phase 16 / memoryjs v2.1.0) |
| **Engineering / Diagnostics** | **10** | `diag`, `health`, `check_graph`, `reindex`, cache stats/clear, `graph_size`, `inspect_entity`, `hierarchy_tree`, `entity_neighbors` (v12.5.0) |
| **Event Memory** | **5** | N-ary event reification: `record_event`, `get_event`, `query_events`, `get_event_flow`, `who_did_what` — actions become event hub entities with role-typed relations (v12.7.0 / memoryjs v3.0.0) |
| **Reconstructive Memory** | **5** | MRAgent-style Cue–Tag–Content associative memory: `ingest_dialogue`, `reconstruct_memory`, `reconstructive_memory_stats`, plus `save_reconstructive_memory` / `load_reconstructive_memory` sidecar snapshot persistence (v12.7.0 / memoryjs v3.0.0) |
| **Relation Consolidation** | **2** | Three-tier relation janitor: `analyze_relation_duplicates` (dry-run), `consolidate_relations` — merges relationType spelling variants, inverse duplicates, and (with embeddings) semantic duplicates (v12.7.0 / memoryjs v3.0.0) |
| **Agent Reflection** | **4** | Generalized lessons distilled from experience, evidence-backed and scoped session/project/global: `create_reflection`, `list_reflections`, `get_relevant_reflections`, `archive_reflection` (v12.7.0 / memoryjs v3.0.0) |

New categories (v1.8.0/v1.9.0/Phase 14/Phase 15/Phase 16/v12.3.2/v12.5.0, bold above) are implemented in `toolDefinitions.ts` and `toolHandlers.ts` in the same pattern as existing categories. Phase 15 surfaces also include W3C Linked Data export formats (`turtle`, `rdf-xml`, `json-ld`) and PII redaction on export (`redactPii: true`) wired into the existing `export_graph` tool rather than as new tools.

### Adding a New Tool

1. Add schema to `toolDefinitions.ts` (in the appropriate category section)
2. Add handler to `toolHandlers` registry in `toolHandlers.ts`
3. Handler pattern: validate args → call manager method → return formatted response
4. If response can be large, wrap with `withCompression()`
5. Add e2e test in `tests/e2e/tools/`

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MEMORY_FILE_PATH` | Path to storage file | `memory.jsonl` (cwd) |
| `MEMORY_STORAGE_TYPE` | `jsonl` or `sqlite` | `jsonl` |
| `MEMORY_EMBEDDING_PROVIDER` | `openai`, `local`, `llamacpp`, or `none` | `none` |
| `MEMORY_OPENAI_API_KEY` | Required if provider is `openai` | — |
| `MEMORY_EMBEDDING_MODEL` | Embedding model name | `text-embedding-3-small` / `Xenova/all-MiniLM-L6-v2` / `llamacpp-local` |
| `MEMORY_EMBEDDING_BASE_URL` | `llama-server` base URL (when provider is `llamacpp`) | `http://127.0.0.1:8080` |
| `MEMORY_AUTO_INDEX_EMBEDDINGS` | Auto-index on entity creation | `false` |
| `MEMORY_SHUTDOWN_FLUSH_TIMEOUT_MS` | Longest wait in ms, at shutdown, for the tool calls in progress and again for the manager context to close (`ctx.closeAsync()`; the synchronous `ctx.close()` runs when the wait ends) | `5000` |

## Test Structure

67 test files, 1738 tests passing at the 14.1.1 release gate (4 skipped). A test run writes `coverage/coverage-summary.json` with the statement, line, function and branch percentages. Core graph tests — and the bulk of coverage — live in the memoryjs package.

Tests are organized in three tiers:
- **Unit** (`tests/unit/`): Isolated module tests (e.g., response compressor). The API.md Returns gate (`tests/unit/api-docs/`) compares each Returns block of `docs/architecture/API.md` with the return type of the handler.
- **Integration** (`tests/integration/`): MCP server lifecycle tests
- **E2E** (`tests/e2e/tools/`): Per-category tool tests — one file per tool group (entity, relation, observation, governance, freshness, dream, entropy, etc.) plus `handler-smoke.test.ts` for broad handler coverage
- **Root** (`tests/`): Core graph operations (`knowledge-graph.test.ts`) and storage path handling (`file-path.test.ts`)

Vitest config: `vitest.config.ts`. Coverage targets `src/**/*.ts` (excludes index barrel files). Custom reporter at `tests/test-results/per-file-reporter.js`.

## Storage

Data files live in the **project root** (not `dist/`):
- **JSONL**: `memory.jsonl`, `memory-saved-searches.jsonl`, `memory-tag-aliases.jsonl`
- **SQLite**: `memory.db` (set `MEMORY_STORAGE_TYPE=sqlite`)

## Plugin Layout

The marketplace installs the `plugin/` folder of this repository (`git-subdir` source, path `plugin`). `plugin/` holds `.claude-plugin/plugin.json`, `.mcp.json`, `bundle/index.mjs` and `skills/memory/`. Claude Code installs the Node.js packages of a plugin when the plugin root holds a `package.json` and a lockfile, and it stops that install after 60 seconds. Keep `package.json` and every lockfile out of `plugin/`. The server needs no installed package. `tests/unit/plugin-layout.test.ts` enforces this.

## Entry Points

- **Build output**: `dist/index.js`
- **CLI binary**: `mcp-server-memory` (defined in package.json `bin`)
- **Source entry**: `src/index.ts`

## Standalone Tools

The `tools/` directory has standalone utilities (each with own `package.json`, buildable to Windows exes via pkg):

| Tool | Purpose |
|------|---------|
| `chunking-for-files` | Split/merge large files for context-limited editing |
| `compress-for-context` | CTON compression for LLM context windows |
| `migrate-from-jsonl-to-sqlite` | Convert between JSONL and SQLite formats |

## Publishing to npm

The maintainer publishes the package from the maintainer's own machine. No workflow publishes it, the repository holds no npm token, and a pushed tag runs no workflow. This section is the only release procedure. Other documents point here.

A local publish has no provenance attestation. For a release published this way, `npm view <name>@X.Y.Z dist.attestations` returns nothing.

The package is `@danielsimonjr/memory-mcp`, the `name` in `package.json`. The legacy name `@danielsimonjr/enhanced-memory-mcp` is deprecated on npm, and its message points to `@danielsimonjr/memory-mcp`. Do not publish the legacy name.

### Protection of a local publish

- `bun run check:release vX.Y.Z [--name <package-name>]...` fails when the tag does not equal the `package.json` version. It also fails when a name already has that version on the registry, or when the registry does not answer. Without `--name`, it checks the name in `package.json`. The check runs in step 11.
- `bun run release:gate` runs `check:bundle`, `check:bundle-content`, `typecheck`, `typecheck:tests`, `build`, `test` and `check:pack`. The last check reads the folder that `npm pack` packs, so it runs after the tests. The script `prepublishOnly` runs the same gate, so `npm publish` in a folder runs it too. `npm publish` of a tarball runs no script, so step 12 runs the gate by hand.

### Release procedure

Replace `X.Y.Z` with the new version and `W.Y.Z` with the previous version in each command.

1. Create the release branch from `main`.

   ```bash
   git fetch origin && git switch -c release/vX.Y.Z origin/main
   bun install --frozen-lockfile
   ```

2. Choose the new version with semantic versioning. Change the version in `package.json` and in `plugin/.claude-plugin/plugin.json`. Change the sentence "Latest: vX.Y.Z" in the Architecture Overview of this file. Change `description` in `package.json` when the tool surface changes.
3. In `CHANGELOG.md`, change the heading `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD`. Add an empty `## [Unreleased]` heading above it.
4. Build the plugin bundle, the architecture reports and the SBOM. The reports and the SBOM hold the version.

   ```bash
   node scripts/build-bundle.mjs
   bun run docs:deps
   npx --yes @cyclonedx/cyclonedx-npm@4.2.1 --spec-version 1.6 --output-format JSON --output-file sbom.json --ignore-npm-errors
   ```

   The SBOM tool reads `node_modules`, so run `bun install --frozen-lockfile` first. Check that `sbom.json` holds no machine path.

5. Find each place that still holds the previous version. Read each match. Change a match that states the version of this package.

   ```bash
   git grep -n "W.Y.Z" -- . ':!bun.lock' ':!sbom.json' ':!CHANGELOG.md' ':!plugin/bundle'
   ```

6. Run the gate. Stop when it fails.

   ```bash
   bun run release:gate
   ```

7. Commit the changes. Push the branch. Open the release pull request.
8. Wait for the four required checks (`ci` on Ubuntu and Windows, Node 22.x and 24.x). Merge the pull request.
9. Tag the merge commit and push the tag. The command `git log -1 --oneline` must show the release commit before you tag.

   ```bash
   git switch main && git pull --ff-only
   git log -1 --oneline
   git tag -a vX.Y.Z -m "release: vX.Y.Z"
   git push origin vX.Y.Z
   ```

10. Clone the repository again at the tag. Never publish from a working copy: it can hold uncommitted source and old `dist/` output.

    ```bash
    cd .. && git clone https://github.com/danielsimonjr/memory-mcp.git release && cd release
    git checkout vX.Y.Z
    git status --porcelain
    bun install --frozen-lockfile
    ```

    The command `git status --porcelain` must print nothing.

11. Check the tag and the name.

    ```bash
    bun run check:release vX.Y.Z
    ```

12. Run the gate, pack the tarball and publish it. Sign in to npm with an account that can publish the scope.

    ```bash
    bun run release:gate
    npm pack --ignore-scripts
    npm publish ./danielsimonjr-memory-mcp-X.Y.Z.tgz --ignore-scripts --access public
    ```

13. Read the registry back. The command must print the version `X.Y.Z`. The registry processes a new version after `npm publish` returns, so the version can read as not found for some minutes. Repeat the command until it prints the version.

    ```bash
    npm view @danielsimonjr/memory-mcp@X.Y.Z version dist.integrity dist.fileCount --prefer-online
    ```

14. Compare `dist.integrity` with the sha512 of the tarball that you published.

    ```bash
    node -e "const c=require('node:crypto'),f=require('node:fs');for(const p of process.argv.slice(1))console.log(p,'sha512-'+c.createHash('sha512').update(f.readFileSync(p)).digest('base64'))" ./danielsimonjr-memory-mcp-X.Y.Z.tgz
    ```

15. Install the published package in an empty folder that has its own `package.json`. Start it once. The reply must hold `"version":"X.Y.Z"` in `serverInfo`.

    ```bash
    name=@danielsimonjr/memory-mcp
    mkdir ../verify && (cd ../verify && npm init -y && npm install --prefer-online "$name@X.Y.Z" &&
        printf '%s\n' '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"verify","version":"0"}}}' |
        MEMORY_FILE_PATH=./memory.jsonl node "node_modules/$name/dist/index.js")
    ```

16. Create the GitHub release. The notes are the `[X.Y.Z]` section of `CHANGELOG.md`.

    ```bash
    awk '/^## \[X.Y.Z\]/{f=1;next} /^## \[/{f=0} f' CHANGELOG.md > ../release-notes.md
    gh release create vX.Y.Z --verify-tag --title "vX.Y.Z" --notes-file ../release-notes.md
    ```

A dependency update also changes the bundle. Rebuild the bundle in the same pull request (`node scripts/build-bundle.mjs`).

## Gotchas

- **memoryjs is a published dep** (v12.2.3+): `@danielsimonjr/memoryjs` resolves from npm at `^6.2.0`. For active dual-repo dev (editing memoryjs alongside memory-mcp), temporarily switch to `file:<path-to-your-memoryjs-clone>` in package.json so changes are picked up on `npm install` without a publish — but **bump back to a registry version before `npm publish`**. The `release: bump @danielsimonjr/memoryjs file: → ^x.y.z (publishable)` commits in `git log` exist for exactly this swap. While in `file:` mode, `npm install` will fail on any machine without that path.
- **Data files are gitignored**: `*.jsonl` and `memory.db` are in `.gitignore` — test runs create/modify these in the project root but they won't appear in `git status`.
- **Error handling in dispatch**: `handleToolCall` catches exceptions from handlers and returns them as MCP-formatted error responses (not thrown). Check MCP response `isError` field when debugging.
- **TypeScript target**: ES2022 with Node16 module resolution. The `prepare` script runs `npm run build`. That script removes `dist/` and then runs `tsc`, so `dist/` never holds output of a deleted source file.
- **Data files in `dist/` are excluded from the tarball**: The `files` field is `["dist"]`. `.npmignore` excludes `dist/*.jsonl` and `dist/*.db`, so the tarball does not hold data files that local runs copy into `dist/`. Run `bun run check:pack` before you publish.
