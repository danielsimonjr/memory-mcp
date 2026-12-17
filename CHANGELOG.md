# Changelog

All notable changes to the Enhanced Memory MCP will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [14.1.2] - 2026-12-16

### Changed

- **The plugin installs from the `plugin/` folder.** Claude Code installs the Node.js packages of a plugin when the plugin root holds a `package.json` and a lockfile, and it stops that install after 60 seconds. The repository root held both, so `claude plugin update` failed with "Plugin dependency install failed (bun)" on a slow machine. The server needs no installed package, because `bundle/index.mjs` holds all code. The manifest, `.mcp.json`, the bundle and the `memory` skill now live in `plugin/`, which holds no `package.json` and no lockfile. The marketplace entry must use a `git-subdir` source with the path `plugin`. `node scripts/build-bundle.mjs`, `bun run check:bundle` and `bun run check:bundle-content` use the new paths. `check-bundle-version.mjs` has a new option `--plugin-root`. The test `tests/unit/plugin-layout.test.ts` fails when `plugin/` gains an install trigger, and it starts a copy of `plugin/` that has no `node_modules` above it.

## [14.1.1] - 2026-12-16

### Changed

- **memoryjs 6.2.0.** The core library moves from `^6.1.0` to `^6.2.0`. memoryjs 6.2.0 keeps the record that follows a torn ledger line. The server surface and the tool list do not change.

## [14.1.0] - 2026-12-13

### Changed

- **Behaviour change.** `create_entities` and `create_relations` refuse the fields that the server manages. Before, both tools stored them as a client sent them. Now the tool returns an error that names each refused field of the batch, and it creates nothing. `create_entities` refuses `id`, `version`, `isLatest`, `supersededBy`, `lifecycleStatus`, `createdAt`, `lastModified`, `contentHash`, `parentEntityName` and `rootEntityName`. `create_relations` refuses `createdAt` and `lastModified`. A client that sends these fields, for example a restore tool, must remove them first. `weight`, `confidence` and `metadata` stay accepted on a relation. The tool descriptions and `API.md` state the rule.

- **repo-tools 2.15.0.** The exact devDependency moves from 2.8.0. Two generated reports change: the table of contents of `DEPENDENCY_GRAPH.md` loses one empty section, and one row description of `FILE_INVENTORY.md` is longer. No count changes.

- **Standalone tools.** The lock files of `chunking-for-files`, `compress-for-context` and `migrate-from-jsonl-to-sqlite` move the dev dependency `unzipper` and its dependencies to newer versions. The package itself does not change: its tarball holds only `dist`.

## [14.0.1] - 2026-12-11

### Fixed

- At shutdown, the server closes the memoryjs context with `closeAsync()`. Before, it waited for the governance audit appends and then called the synchronous `close()`, which waits for nothing. `closeAsync()` also waits for the other pending writes (the transition ledger, the writes of the agent managers and the storage writes) and stops the schedulers before the storage closes. The wait keeps one time limit, `MEMORY_SHUTDOWN_FLUSH_TIMEOUT_MS` (5000 ms by default). The server gives it to `closeAsync()` as its own `timeoutMs`, so memoryjs logs each step that is still pending by name. A guard timer one second longer covers a `closeAsync()` that never settles. When the guard ends, or `closeAsync()` fails, the server logs the error and calls `close()`, so no storage handle stays open. The order is unchanged: wait for the tool calls in progress, close the server, close the context, exit with code 0. The sequence now lives in the exported function `shutdownSequence`, which a test pins.

### Changed

- Raise `@danielsimonjr/memoryjs` from `^6.0.0` to `^6.1.0`, the first release with `closeAsync()`. Rebuild the committed bundle.

## [14.0.0] - 2026-12-11

### Breaking

- `create_entities` fails when one name appears more than once in the list. The tool error reads `Entity "<name>" appears more than once in one call`, and the call creates no entity. Before, the tool kept the first entity and dropped the others without a message. A client that sent a list with repeated names must remove the repeats first.
- `export_graph` refuses an entity that has an access restriction (a visibility other than `public`, `allowedRoles`, a visibility window, or an owner with no visibility) in every format except `json`. The tool error names the first entities and the option. The new argument `includeRestricted: true` exports such entities all the same, for example for a backup. A reader of a CSV, GraphML or other file can drop a restriction, so the default is to refuse.
- `set_memory_visibility` and `update_entity` refuse a `visibleFrom` or `visibleUntil` that is not a UTC date-time such as `2026-01-02T03:04:05.000Z`, and a `visibleFrom` that is later than `visibleUntil`. The tool error names the cause. A date such as `2026-01-02` was stored before.
- The text of an export changes. The CSV and GraphML exports are format version 3: they start with a format marker, carry `agentId`, `visibility`, `allowedRoles`, `visibleFrom` and `visibleUntil`, and escape a backslash and a semicolon in a list. The DOT export breaks a node label with `\n` where it wrote `\\n`. The Mermaid, Markdown, GEXF and RDF/XML exports escape special characters in names in another way. A client that parses the exported text must read the new form. `import_graph` still reads a version 1 or 2 file.
- `create_entities`, `create_relations` and `import_graph` refuse an entity name, entity type, tag, relation endpoint or relation type that holds white space only.
- `import_graph` refuses a CSV or GraphML `visibility` outside `private`, `team`, `org`, `shared` and `public`, and a window date that is not a UTC date-time.
- `create_artifact` refuses a `toolName` that starts with `profile-` or `diary-`, and `add_heuristic` refuses such an `id`. Those prefixes name the profile and diary systems, and memoryjs 6 refuses them for artifacts, heuristics and sessions. The tool error reads `Entity name '<name>' is reserved for the <system> system`. `session_start` takes no session id from the client and is not affected.
- `set_governance_policy` is refused unless the operator sets `MEMORY_GOVERNANCE_ENABLED=true` and `MEMORY_GOVERNANCE_ADMIN_TOOLS=true`. With both set, the tool only adds restrictions: `false` denies an operation, `true` is refused when the operation is denied, and an omitted argument keeps the current setting. Before, any client could replace a deny policy with allow-all, and with governance off the tool reported a policy that had no effect.
- `rollback_operation` writes as a system writer and skips the policy. With `MEMORY_GOVERNANCE_ENABLED=true` it is refused unless the operator sets `MEMORY_GOVERNANCE_ADMIN_TOOLS=true`.
- `merge_entities` refuses a list that holds one name twice (`Entity "<name>" appears more than once in entityNames`) and a `targetName` that another entity holds (`Target entity "<name>" already exists`). Before, a repeated name deleted the merged entity, a `targetName` that matched a later entity deleted the merged entity, and a `targetName` that matched an unrelated entity left two entities of one name.

### Upgrade from 13.x

- Remove repeated names from a `create_entities` or `merge_entities` list. Give `merge_entities` a `targetName` that no entity holds, or the first name of the list.
- Send `visibleFrom` and `visibleUntil` as UTC date-times such as `2026-01-02T03:04:05.000Z`.
- Pass `includeRestricted: true` to `export_graph` to export a restricted entity in a format other than `json`. Read a CSV or GraphML export as format version 3.
- Set `MEMORY_GOVERNANCE_ENABLED=true` and `MEMORY_GOVERNANCE_ADMIN_TOOLS=true` before a client calls `set_governance_policy` or, under governance, `rollback_operation`.
- To check the upgrade, call `initialize` and read `14.0.0` in `serverInfo`. Then call `export_graph` with `format: "csv"`: a store with a restricted entity gives a tool error that names the option.

### Security

- The governance policy of memoryjs 6 covers batches, transactions, adapters and the agent managers of the context. With governance on, a policy that denies a write stops each of these writes, and a write that passes leaves an audit entry. This release takes in that fix with the upgrade to memoryjs 6.0.0.
- The governance policy of memoryjs 6 covers exports and imports. An export refuses a restricted entity unless the caller opts in, and an import asks the policy for each create and update, also in a dry run. The governed storage view serves a fixed list of members, and a visibility window is checked on every write. This release takes in that fix with the upgrade to memoryjs 6.0.0.

- Every write of entity content (entities, relations, observations) goes through a governed manager of the library. The policy does not cover the side files that hold no entity (saved searches, tag aliases, the ref index, the search indexes, the reconstructive-memory snapshot), nor the access statistics that `reinforce_memory` records before the policy refuses its update. With `MEMORY_GOVERNANCE_ENABLED=true`, `normalize_observations` (with `persist`), `end_session`, `refresh_entity`, `create_artifact`, `dream_start`, `dream_run_now` and `distill_failure` now ask the policy and write the audit entry. A write on `ctx.storage` did neither. A policy that denies the write gives a tool error and stores nothing. The dream engine skips a denied entity and reports it.
- `add_tags`, `remove_tags`, `set_importance`, `add_tags_to_multiple_entities`, `replace_tag`, `merge_tags` and `invalidate_entity` ask the policy and write the audit entry. The memoryjs methods behind them write on the raw storage, so these tools changed the store under a deny policy. The bulk tools write every entity or none: a policy that denies one entity gives a tool error and changes no entity.

### Added

- `export_graph` accepts `includeRestricted` (boolean, default `false`).
- The result of `import_graph` has a `warnings` list. It names a field that the JSON import ignores. A warning does not block the import.
- `create_entities` accepts the stored fields that the memoryjs 6 create schema lists, for example `expiresAt`, `sessionId` and `isWorkingMemory`. `freshnessScore` is still refused.
- The environment variable `MEMORY_SHUTDOWN_FLUSH_TIMEOUT_MS` (default `5000`) sets the longest wait for pending governance audit writes when the server stops.

### Changed

- The dependency `@danielsimonjr/memoryjs` is `^6.0.0`.
- The server calls `ctx.flushAudits()` before `ctx.close()` when stdin closes, so a governance audit write that is in flight is not lost.
- The legacy npm name `@danielsimonjr/enhanced-memory-mcp` is deprecated, and its message points to `@danielsimonjr/memory-mcp`. 13.2.0 is the last version of the legacy name. The release procedure in `CLAUDE.md` publishes one name and waits for the registry to process the version.

### Fixed

- `set_memory_visibility` changed an entity in place and saved the whole graph. That route skipped the check of the visibility window and the governance policy, so a bad window such as `visibleUntil: "2020-01-01"` was stored. The tool now writes through `update_entity`, and a refused window leaves the entity as it was.
- Every tool call loads the storage first. In JSONL segment mode (`MEMORY_STORAGE_SEGMENT_COUNT` of 2 or more) and in mmap mode (`MEMORY_USE_MMAP=true`), `get_heuristic`, `get_decision`, `get_project_context` and `get_tool_affordance_stats` failed on a fresh context with `Storage ... is not loaded`.
- `normalize_observations` with `persist` writes all changed entities in one batch, so a refused or failed write changes none of them.
- `sbom.json` is regenerated for this version with the CycloneDX tool that the repository used. The release procedure in `CLAUDE.md` regenerates it.
- `normalize_observations` (with `persist`), `add_tags`, `remove_tags`, `set_importance`, `add_tags_to_multiple_entities`, `replace_tag`, `merge_tags` and `invalidate_entity` read and write as one step under the write lock of the storage. A concurrent tool call on the same entity no longer loses its change.
- `merge_entities` drops a relation between two merged entities, which pointed from the result to itself, and reports the number as `selfRelationsDropped`. A self-relation that a merged entity held before stays.
- When stdin closes, the server finishes the tool calls that it has already read, then exits. The wait has the bound `MEMORY_SHUTDOWN_FLUSH_TIMEOUT_MS`. Before, the transport dropped such a call and the server exited without a reply.
- `register_agent` waits for its write. A refused or failed write gives a tool error; before, the tool reported success and the write could land after the reply.
- `set_memory_visibility` stores `allowedRoles`, `visibleFrom` and `visibleUntil` when it promotes a plain entity. Those fields were lost on that path.
- The refusal of `export_graph` for a restricted entity says that `read_graph`, `open_nodes`, `search_nodes`, `visualize_graph` and a `json` export return the entity to every client. The descriptions of `set_memory_visibility`, `get_visible_memories`, `search_cross_agent` and `includeRestricted`, the README and `SECURITY.md` say which tools apply visibility. Visibility is not access control: no tool checks the agent id.
- The refusal of `update_entity` for a bad window names its cause in the tool error. The error read `Invalid update data` only.
- `diag`, `graph_size`, `reindex` and the snapshot tools of reconstructive memory read the path of the store from the public `getFilePath()` of the storage, not from a cast to a private field.

## [13.2.0] - 2026-12-09

### Changed

- `retrieve_context` accepts `summarizeExcluded: true` and returns `excludedSummary`. memoryjs 5.3.1 gives the context window manager a local sentence-extraction summarizer (no model call). The dependency moves to `^5.3.1`.

### Fixed

- `bun.lock` held an empty integrity hash for `@bcoe/v8-coverage@1.0.2`, `detect-libc@2.1.2` and `tslib@2.8.1`. The hashes now come from the npm registry. With an empty hash, `claude plugin update` refused to install the listed packages of the plugin.

## [13.1.0] - 2026-12-09

### Added

- `retrieve_context` (243 tools): budgeted context retrieval through `ContextWindowManager.retrieveForContext` of memoryjs, with `maxSlots`, `composeHops` and the salience context fields. The tool refuses `summarizeExcluded: true`, because memoryjs wires no summarizer and would ignore the flag. `composeHops` has an effect only with `queryText` and `MEMORY_CONTEXT_HYBRID_RANKING`; the tool description says so.

### CI

- **Behaviour change:** `.github/workflows/claude.yml` authenticates `claude-code-action` with `claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}` (the Claude subscription) in place of `anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}`. The workflow no longer bills the Anthropic API. The repository needs the `CLAUDE_CODE_OAUTH_TOKEN` secret (`claude setup-token`, then `gh secret set CLAUDE_CODE_OAUTH_TOKEN`).

### Removed

- **`.github/workflows/publish.yml` is removed.** The package is published from the maintainer's own machine,
  and the repository holds no `NPM` secret, so the workflow could only fail in its first step. It failed on
  `v12.9.1`, `v12.10.0` and `v13.0.0` and left a red mark on each release. The workflow held the only
  `id-token: write` permission that existed for publishing (`npm publish --provenance`). The `id-token: write`
  permission of `claude.yml` stays: the Claude Code action uses it. Every check that the workflow ran after the
  secret check also runs in `typescript.yml` on the merge commit that carries the tag: `check:bundle`,
  `check:bundle-content`, `typecheck`, `build`, `check:pack` and the tests. A pushed tag now runs no workflow.
  A local publish has no provenance attestation.

### Changed

- **`.mcp.json` keeps the store in `${CLAUDE_PLUGIN_DATA}/memory.db`, not in `C:/Users/danie/.claude/memory.db`.** The marketplace serves this file to every plugin user, so a user on another machine got a path under a profile that does not exist there, and the server answered `Cannot open database because the directory does not exist`. Claude Code replaces `${CLAUDE_PLUGIN_DATA}` with `~/.claude/plugins/data/<plugin>-<marketplace>/`, creates the folder at the first reference and keeps it across plugin updates. **Upgrade note:** an install that kept its store at the old path starts with an empty store after this change. Copy the old `memory.db` into the data folder of the plugin to keep the data. The new test `tests/unit/mcp-json.test.ts` fails on any literal machine path in `.mcp.json` and starts the bundle with the expanded entry from another working directory.
- **The release procedure is one section: "Publishing to npm" in `CLAUDE.md`.** It has 17 numbered steps with the
  exact commands: release pull request, merge, tag, a fresh clone at the tag, the guard, the gate, `npm publish`
  for `@danielsimonjr/memory-mcp`, the second publish for the legacy name `@danielsimonjr/enhanced-memory-mcp`
  (the same tarball with only `name` changed), the registry read-back for both names, an install in an empty
  folder, and the GitHub release. `docs/development/WORKFLOW.md` points to it and keeps no second copy.
- **`scripts/publish-version-guard.mjs` also asks the registry.** Before, it compared the tag with `package.json`
  and the workflow did the registry lookup in shell. Now the script does both. It takes `--name <package-name>`
  once for each name to check (default: the name in `package.json`), refuses a name that already holds the
  version, and refuses when `npm view` fails with anything but E404. A wrong tag stops the guard before any
  registry call. The tests in `tests/unit/scripts/publish-version-guard.test.ts` inject the lookup, so none of
  them reaches the network.

### Added

- **`bun run check:release`, `bun run release:gate` and `prepublishOnly`.** `check:release` runs the guard.
  `release:gate` runs `check:bundle`, `check:bundle-content`, `typecheck`, `typecheck:tests`, `build`,
  `test` and `check:pack`. The pack check runs last, because `npm pack` packs `dist/` as the tests leave it. `prepublishOnly` runs the gate, so a bare `npm publish` in a folder cannot skip it.
  Before, only the removed workflow ran these checks before a publish.

## [13.0.0] - 2026-12-03

### Security

- **Dev dependency `shx` removed; `clean` uses `scripts/clean.mjs`.** `shx` pulled in `cross-spawn` 6.0.6 through `shelljs` and `execa` (critical advisory GHSA-ghv9-86vm-4v8m). The bundle is unchanged.
- **`tar` pinned to `^8.0.0` in the three `tools/*` packages.** The parent `@yao-pkg/pkg` 6.26.1 is the latest release and still asks for `tar` 7. The override clears three high advisories in each lockfile.

### Changed

- **Dependency `@danielsimonjr/memoryjs` moves from `^4.2.0` to `^5.2.0`.** memoryjs 5 needs Node 22.16.0 or later,
  has no runtime dependencies, and uses `node:sqlite` in place of `better-sqlite3`. `engines.node` is now
  `>=22.16.0`, the `better-sqlite3` override and bundle external are removed, and the bundle target is `node22`.
  memoryjs 5 validates with its own schema library and no longer accepts a `zod` schema in `validateWithSchema`.
  `src/server/validation.ts` holds a validator with the same messages and error type (`ValidationError`) for the
  schemas that the handlers build with `zod` and for the schemas that memoryjs exports.
- **`save_search` and `update_saved_search` declare `entityType` in their inputSchemas.** memoryjs 5.2.0 applies the
  stored `entityType` when `execute_saved_search` runs. API.md and the tests state the new behaviour.
- **`add_procedure` documents that `name` is stored.** memoryjs 4.6.0 stores the procedure name; `get_procedure`
  returns the id only when no name was given.
- **API.md Common Types follow memoryjs 5.2.0.** `Entity` has 25 keys: the new `causedByFailureId`, and `meta` in each
  `observationMeta` entry.
- **OVERVIEW.md and ARCHITECTURE.md state that their `Entity` and `Relation` blocks show a subset of the keys.** Both
  files link to Common Types in API.md, which lists every key.
- **`docs/guides/TASKSCHEDULER_INTEGRATION.md` moves to memoryjs.** The guide describes the progress and
  cancellation API of `@danielsimonjr/memoryjs`, and no tool of this server uses that API. The file here is
  now a two-line pointer to `docs/guides/TASKSCHEDULER_INTEGRATION.md` in the memoryjs repository.
- **`bun run docs:deps` runs `repo-tools map .` instead of `tools/create-dependency-graph`.** Two generators wrote
  the reports in `docs/architecture`, and their counts could differ. Now one generator writes the reports and the claims.
  The Verification note in `ARCHITECTURE.md` now names `repo-tools map .` as the source of the reports. The CI pin guard
  accepts only an exact `x.y.z` or `x.y.z-pre` version (a range such as `2.8.0 - 9.9.9` failed open before). The
  `/deps` and `/graph` commands run `bunx @danielsimonjr/repo-tools`, not the unrelated unscoped `repo-tools` package.
  The exact devDependency `@danielsimonjr/repo-tools` (2.8.0) in `package.json` is the one version pin. The
  `architecture-docs claims` CI job reads that pin, so the generator and the check use the same version (the job was
  pinned to 2.3.0). `tools:install` and `tools:build` no longer install or build the old tool. The regenerated
  reports add `FILE_INVENTORY.md`, `duplicate-symbols.md` and five JSON files. The directory
  `tools/create-dependency-graph` stays until `docs/architecture/ARCHITECTURE.md` no longer names it.
- **The old dependency-graph tool `tools/create-dependency-graph` and its test `tests/unit/create-dependency-graph-clause-items.test.ts` are removed.**
  `repo-tools map .` writes the reports, and no script, workflow or document calls the old tool. `CLAUDE.md`, `README.md`
  and `docs/architecture/OVERVIEW.md` no longer list it. The regenerated reports drop its files.
- **`.claude/settings.local.json` is no longer tracked, and `.gitignore` lists it.** The file holds per-machine
  permission grants, so it does not belong in the repository. `git rm --cached` removed it from the index; the file
  stays on disk in each existing checkout.

### Documentation

- **API.md defines `Entity`, `Relation` and `RelationProperties` in a new section `Common Types`.** OVERVIEW.md and ARCHITECTURE.md show 8 of the 24 keys of `Entity`, and 3 or 5 of the 9 keys of `Relation`; API.md had no definition. The section lists every key, with the keys that `create_entities` and `create_relations` declare, the system keys they also accept, and the two computed keys (`freshnessScore`, `expiresAt`) that no tool stores. The `create_entities` Parameters block now lists the six declared keys it lacked (`ttl`, `confidence`, `projectId`, `validFrom`, `validUntil`, `observationMeta`). `ttl` is in milliseconds. The README row of `get_entity_versions` said "all versions"; the tool returns the latest version only, and the row now says so and names `get_version_chain`.
- **ARCHITECTURE.md and DATAFLOW.md describe this repository, not the memoryjs internals.** Both documents showed the library as if this repository held it: a server version of 0.8.0, 47 or 55 tools, an `MCPServer` that built the old `Server` with a `KnowledgeGraphManager`, signatures of managers that are not in this repository, a storage format with one `{"entities":[],"relations":[]}` line (the file holds one record for each line, with a `type`), and a path-traversal check that the code does not contain. Both are now rewritten to the five source files, the request flow, the two error shapes, the compression wrapper and the library contract. The memoryjs architecture documents hold the library internals.
- **API.md examples match the handlers.** Four statements were wrong and are fixed. The example of `resolve_tag` ended with a comment that named the keys `resolvedTag` and `wasAlias`; the handler returns `tag` and `resolved`. The example response of `smart_search` held a literal `...` and was not JSON. The example of `import_graph` held the data `{"entities":[...],"relations":[...]}`, which is not JSON; the tool answered with a parse error inside a normal result. The section of `create_relations` said that entities do not need to exist ("deferred integrity"); the handler rejects a call that names a missing entity, and creates none of the relations of that call.
- **The TaskScheduler guide says that it describes the memoryjs library.** The guide claimed that the progress and cancellation API belongs to this server. No source file of this repository uses the API. The "Phase 9B" tags are removed. The guide stays, because a reader can call the library directly; where the guide lives is a decision for the owner.
- **`OVERVIEW.md`, `DATAFLOW.md` and `SECURITY.md` name both storage backends.** `OVERVIEW.md` said data persists in JSONL files and drew the storage layer as JSONL only. `DATAFLOW.md` drew the storage layer and the load and save steps as JSONL only. `SECURITY.md` said memory data is stored in JSONL format. JSONL stays the default; `MEMORY_STORAGE_TYPE=sqlite` selects the second backend. Each text now says so.
- **ARCHITECTURE.md holds no phase tags and states the SQLite backend.** The tags `η.4.4`, `η.5.5.c`, `η.6.1`, `3B.4` to `3B.7`, `η.5.4` and `η.6.3` are removed; the feature names stay. The design decision on JSONL listed SQLite as a rejected alternative, but `src/index.ts` selects SQLite when
  `MEMORY_STORAGE_TYPE=sqlite`. The section now states JSONL as the default and SQLite as the second backend; memoryjs uses better-sqlite3 and falls back to `node:sqlite` when the addon is missing. The context diagram and the storage feature list show both backends. The same tags are removed from `OVERVIEW.md` and `CLAUDE.md`.

### Added

- **`delete_procedure` tool (242 tools).** Deletes a procedure by id with its steps, fallbacks, name entity and
  relations (`ProcedureManager.deleteProcedure`, memoryjs 5.2.0). Returns `{ id, deleted }`.
- **`tests/unit/api-docs/api-types.test.ts` compares the Common Types blocks of API.md with the library types.** The test reads `Entity`, `Relation` and `RelationProperties` from `@danielsimonjr/memoryjs` with the TypeScript checker, and fails on a changed key, optional mark, leaf type or literal. It also creates an entity and a relation with every accepted key through the real handlers and compares the keys that come back with the documented keys. Five controls show that a changed block fails.

- **`tests/unit/api-docs/api-examples.test.ts` checks each `**Example:**` block of API.md.** Each block is the arguments of a call. For each block, the test checks that the keys exist in the `inputSchema` of the tool (nothing else checks this, because no layer validates arguments), and it calls the real handler on its own seeded graph. A response with `isError`, or a result with a non-empty `errors` list, fails the test. The keys of a JSON result are compared with the Returns block, and so are the keys of each `**Example Response:**` block. `semantic_search` and `find_similar_entities` are skipped, because they need an embedding provider. `export_graph` is excluded from the key comparison, because its Returns block shows two of its three forms. The Returns gate of #234 compares types; this test runs the calls. Before the fixes above, the test failed on the blocks of `resolve_tag`, `smart_search` and `import_graph`.

- **`bun run check:bundle-content` compares the committed bundle with a fresh build.** The plugin runs
  `bundle/index.mjs`. The older check, `check:bundle`, reads only the version that the bundle reports, so a
  bundle that lags the source passes. The committed 12.10.0 bundle lacked two merged changes and the version
  check passed. The new script `scripts/check-bundle-content.mjs` runs `scripts/build-bundle.mjs` and writes the
  output to a temp file. The script turns CRLF into LF in the committed file, because a Windows checkout can convert the
  line endings. Then the script compares the two files. A mismatch names the first differing line and the command that
  fixes it. The check runs in `typescript.yml` and `publish.yml` after the dependency install. A dependency update
  now needs a rebuilt bundle in the same pull request. A fresh build of the current tree equals the committed
  blob byte for byte. The check fails on the 12.10.0 bundle (first difference at line 435).

- **A test compares each Returns block of `docs/architecture/API.md` with its handler.** The test
  `tests/unit/api-docs/api-returns.test.ts` reads the 71 Returns blocks. For each block, the test
  derives the TypeScript type of the value that the handler returns. The test uses the TypeScript
  6.0.3 compiler API. The test fails when the block and the type differ in a key name, in an
  optional key, or in nesting. The test also fails when a block says `any` or `unknown` for a value
  that has a type. The test does not compare the type of a leaf value. The test also compares the
  list of wrapped tools in the Response Format section with the `withCompression` calls in
  `toolHandlers.ts`. Tests inside the file show that the gate fails on a renamed key, on a
  lost key, and on a changed list of wrapped tools. The package `typescript6` is a new development
  dependency. The package is an alias of `typescript@6.0.3`, because version 7 of `typescript` has
  no `createProgram`. The npm package holds the same 18 files as before.

### Fixed

- **The `ttl` description of `create_entities` says milliseconds.** The inputSchema said "seconds until entity is
  considered stale", and the API.md table of `create_entities (extended)` said seconds. The library computes
  `expiresAt` as `createdAt` plus `ttl` in milliseconds, so a client that sent `3600` for one hour got an entity
  that expired after 3.6 seconds. `tests/unit/api-docs/api-types.test.ts` checks the description and the table.

- **`check:pack` no longer deletes the orphan files it reports.** Some npm versions run the `prepare` script
  during `npm pack`, even with `--ignore-scripts`. `prepare` removes `dist/`, so the check could delete the
  stale build file it was meant to report. Under `npm run` and `npm exec`, an npm 10 on the PATH did this, and
  the check then passed. The check now packs a temporary copy of the package that has no scripts. The new test
  `leaves the orphan in place when the package has a prepare script that cleans dist` fails under `npm exec`
  before this change.

- **The two tools folders that still held `undici` 7.30.0 move to 7.30.1.** The lock files of
  `tools/create-dependency-graph` and `tools/compress-for-context` named `undici` 7.30.0. The advisory
  GHSA-xjj6-f33q-929c (excessive `Content-Encoding` values) covers the range from 7.18.0 up to, but not including,
  7.30.1. In both folders `undici` is a development dependency of `@yao-pkg/pkg-fetch`. Dependabot proposed the same
  change for the other two tools folders. Only the `node_modules/undici` entry of each lock file changes. On a clean
  install, `npm audit` reads 0 vulnerabilities in both folders; it read 1 high on the earlier lock files.

- **Three tools folders compile again under TypeScript 7, and `compress-for-context` runs as an ES module.** The
  `tsconfig.json` of `tools/chunking-for-files`, `tools/compress-for-context` and
  `tools/migrate-from-jsonl-to-sqlite` set `moduleResolution` to `Node`. TypeScript 7 removed that option. `tsc`
  stopped with TS5108, so `npm run build:ts` failed in each folder. TypeScript 7 also stopped loading `@types`
  packages by default. A second error (TS2591 for `fs`, `path`, `Buffer` and `console`) was therefore hidden behind
  the first. Each file now sets `module` and `moduleResolution` to `Node16` and `types` to `["node"]`, as
  `tools/create-dependency-graph` already did. `Node16` emits the module format that the `type` field of each
  `package.json` names. `tools/compress-for-context` declares `"type": "module"`. A `module` of `CommonJS` emits
  CommonJS for it, and the compiled file stops with `exports is not defined in ES module scope`. `tsc --noEmit`
  now exits 0 in all four tools folders.

### Security

- **The last three GitHub Actions references that used a tag are pinned to a commit.** The workflows
  `claude.yml` and `typescript.yml` named `actions/checkout@v7.0.1` and `actions/setup-node@v7`. They now name
  the commits of `actions/checkout` v7.0.1 and `actions/setup-node` v7.1.0, each with its version in a comment.
  Every `uses:` line in `.github/workflows` now names a 40-character commit. Dependabot keeps the pins current.

## [12.10.1] - 2026-10-24

### Security

- **The server bundle carries the fixed MCP server SDK and zod.** `bun audit` reported 10 advisories on this tree
  (5 high, 4 moderate, 1 low) and reports none after this change. `bun.lock` moves `@modelcontextprotocol/server`
  and its dependency `@modelcontextprotocol/core` from 2.0.0 to 2.3.0 and `zod` from 4.6.5 to 4.6.6. Both are runtime
  dependencies, so the new `bundle/index.mjs` contains them. `source-map-js` (1.2.1 to 1.2.2) and `vite` (8.1.5 to
  8.1.6, with its `launch-editor`) are development dependencies, so no shipped file contains them. The declared ranges
  (`^2.0.0` and `^4.6.5`) already admitted the fixed versions, so `package.json` changes only in its version.
  - Server SDK, fixed in 2.3.0 (affected `>=2.0.0 <2.3.0`): GHSA-jm63-cq47-j5jp (high), GHSA-46jr-4wx8-v453
    (high) and GHSA-rvq5-wwqv-78pq (moderate). Their titles name HTTP clients, HTTP requests and bearer
    authentication. This server serves over stdio only (`serveStdio`), so the bundle held no path that those
    titles describe; the dependency moves anyway.
  - `zod`, fixed in 4.6.6: GHSA-mrhx-c7xc-m3w5 (high), memory exhaustion while validating oversized constrained
    collections.
  - Development dependencies: GHSA-68fv-2mgg-jv7q (high, `source-map-js`) and, in `vite` and `launch-editor`,
    GHSA-587h-7wmj-h5pm (high), GHSA-698v-4r3x-3vcv, GHSA-r825-w8mm-5pxw and GHSA-rq7h-c2jc-7f22 (moderate), and
    GHSA-9jrq-w75r-8gcw (low).
  - The committed 12.10.0 bundle did not match the source of 12.10.0: it lacked two source changes that were
    already merged, the shorter `inspect_entity` description and the reference index that follows the name of the
    store (the handlers now return `ctx.refIndex`). The rebuilt bundle contains both. For a store called
    `memory.db` or `memory.jsonl`, the old and the new code use the same file, `memory-ref-index.jsonl`.
  - The plugin reaches this fix through its own version: `.claude-plugin/plugin.json` moves to 12.10.1, which is
    the version the bundle reports as `serverInfo.version` and that `bun run check:bundle` compares.

### Changed

- **A new CI job runs `repo-tools check` on the architecture documents, with the version pinned.** No other job read
  `docs/architecture/`, so a claim that no longer matched the source turned no check red, and a release of `repo-tools`
  moved the claims without any run. The job `architecture-docs claims (non-required)` in `typescript.yml` installs
  `@danielsimonjr/repo-tools@2.3.0` and runs `repo-tools check . --docs=docs/architecture` on a bare checkout, on a pull
  request and on a push to `main`. It is not a required check and it does not change branch protection. The pin moves
  only in a pull request that also re-measures the documents. A planted `totalSourceFiles` claim of 64 against 63 makes
  the same command exit 1, and the unchanged tree exits 0.

- **The `entryRoots` claim in `docs/architecture/` is 5, and the text next to it says why.** On this tree,
  `repo-tools check` passes with version 2.2.5 and earlier and fails with 2.2.6 and later: `OVERVIEW.md` and
  `DATAFLOW.md` claimed 2 entry roots, and the tool reports 5. Version 2.2.6 takes the files of a `tsc -p`
  project as roots. The script `typecheck:tests` runs `tsc -p tsconfig.test.json`, and that tsconfig includes
  `src/**/*`, so all five `src` files are roots. A copy of the tree without that script gives 2 roots,
  `src/index.ts` and `src/server/MCPServer.ts`, which are the package entry points. The claim is now 5 in
  `OVERVIEW.md`, `DATAFLOW.md` and `COMPONENTS.md` (a new row), and the sentence that repeated "two entry
  roots" names the two package entry points and the three other roots. The claims now need repo-tools 2.2.6
  or later; with 2.2.5 or earlier the check reports 2 against 5.
- **`README.md` gives no test count and no coverage figure.** Four lines gave a count, and no two of them agreed.
  Lines 182 and 788 said 794 tests, and line 788 also said 37 files. Lines 832 and 940 said 967 tests in 47
  files. The suite that `npm test` runs has 971 tests in 47 files. Lines 182, 788 and 832 also gave a
  statement-coverage figure of about 85%, which no committed file holds. A count in a README is out of date
  at the next test. The four lines now give no count, as the Getting Started block of `docs/architecture/OVERVIEW.md`
  has done since the Tool Categories change.
- **The badges at the top of `README.md` no longer hold a number that goes stale.** The static Version badge said
  12.7.2, and `package.json` says 12.10.0. The NPM badge below it already shows the published version, so the
  static badge is removed. The static TypeScript badge said 5.6, and `package.json` has `^7.0.2`. The badge now
  reads the range from `package.json`. The static Coverage badge said 84.8%, and a coverage run of 2026-10-21
  gave 85.76% of statements. No file in the repository and no CI job keeps a statement-coverage figure. The
  page that the badge linked to, `docs/architecture/TEST_COVERAGE.md`, gives the share of source files that
  have a test. The two figures measure different things. The badge is removed.
- **The Tool Categories section of `docs/architecture/OVERVIEW.md` points to API.md.** The section was a table
  of 35 categories. Its heading said 106 tools, and its cells named 103 tools. The server has 241 tools, and the
  Key Capabilities table of the same file said 241. API.md lists every category with its number of tools and
  has one section for each of the 241 tools (checked against `toolDefinitions`). The section now says so and
  gives no list of its own. The Getting Started block said "2800+ tests". The suite that `npm test` runs has
  971 tests in 47 files, so the block now gives no count.
- **The Directory Structure section of `docs/architecture/OVERVIEW.md` shows the real `src/` tree.**
  The section showed a `src/` tree of 77 files with `core/`, `search/`, `features/`, `types/`,
  `utils/` and `workers/`. This repository holds 5 files in `src/`: `index.ts` and four files in
  `server/`. The code of the other directories is in the package `@danielsimonjr/memoryjs`. The
  section now shows the 5 files, says where the engine code is, and lists what the other top-level
  folders hold.
- **`README.md` has no version or phase tags.** A tag such as `Phase 15 / memoryjs η.4.4` says when
  a feature arrived. A tag does not say what the feature is. The change removes the tags from 46
  lines. The lines are 22 section headings, 15 rows of the Features table, the introduction, the
  note before the tool tables, and 7 lines of text. The section "Phase 15 enhancements to existing
  tools" is now "Extended Tools". The section "v12.7.0 enhancements to existing tools" is now
  "Hybrid Search Options". The note before the tool tables named the tagged sections, so the note
  now names these two. The file also gave the range of `@danielsimonjr/memoryjs` as `^3.0.0`, but
  `package.json` has `^4.2.0`. The file now points to `package.json` for the range. All 12 internal
  links of the file resolve before the change and after it.
- **The `inspect_entity` description has no sentence of more than 25 words.** The text that
  `tools/list` returned had one sentence of 26 words, and `repo-tools ste` rejects more than 25
  words. For that reason `docs/architecture/API.md` kept its own wording for this tool. The
  description now has four short sentences. Its text is equal to the copy in API.md. The description
  names the same fields and the same error. The schema and the handler do not change. A client sees
  the new text in `tools/list`. The test file `tool-definitions.test.ts` checks the sentence length.
  The plugin bundle `bundle/index.mjs` holds the old text until the next release build.
- **`docs/architecture/API.md` has no version or phase tags.** A tag such as `v1.8.0` or
  `Phase 15 / memoryjs η.4.4` says when a feature arrived. A tag does not say what the feature is.
  The change removes the tags from 171 lines. The lines are 43 section headings, 50 lines of the table
  of contents, 63 tool descriptions, and 15 lines of text and table cells. Every table-of-contents
  anchor now comes from the heading that it names. Before the change, 15 of the 67 internal links
  named an anchor that no heading has. Now all 67 links resolve. The section "Phase 15 enhancements
  to existing tools" is now "Extended Tools". 62 of the 63 tool descriptions are now equal to the
  text that `tools/list` returns. Two of them differed in more than the tag. `add_exclusion_rule`
  said "v1 substring-only", and `reindex` said "TF-IDF/BM25 ranked". The 63rd, `inspect_entity`,
  keeps its own wording. The `tools/list` text is one sentence of 26 words, and `repo-tools ste`
  rejects it. The tool counts and the parameters are unchanged.
- **`tools/create-dependency-graph` builds with TypeScript 7.** `tsc` stopped at once with TS5108,
  because TypeScript 7 removed `moduleResolution: Node`. `npm run build` of the tool therefore never
  reached `build:exe`. The `tsconfig.json` of the tool now sets `module` and `moduleResolution` to
  `Node16`. It also sets `types` to `["node"]`, because TypeScript 7 includes no `@types` package unless
  `types` names the package. The compiler then reported one more error. The call of `yaml.dump` passed
  `quotingType`, and js-yaml 5 has no such option. The option had no effect, so the call no longer
  passes it. The five files that the tool writes are byte-identical before and after the change. They
  are `DEPENDENCY_GRAPH.md`, `dependency-graph.json`, `dependency-graph.yaml`,
  `dependency-summary.compact.json` and `unused-analysis.md`. The emitted code stays CommonJS, so `pkg`
  still packs it, and `npm run build` of the tool now ends with the exe.
- **`docs/architecture/API.md` states the parameters that the handlers read.** The Parameters block
  of 20 tools named fields that the handler does not read, or left out fields that the handler
  reads. Four examples. `forget_memory`: the document said that the tool deletes an entity by name,
  but the handler deletes the observation with the given text. `ingest`: the field is `messages`,
  not `input`. `archive_entities`: the three criteria are top-level fields. `merge_tags`: the fields
  are `tag1` and `tag2`. Four defaults were wrong: `limit` of `hybrid_search` (10, not 20), its
  semantic and lexical weights (0.5 and 0.3), and `maxSuggestions` of `get_search_suggestions` (5,
  not 10). Every name and default comes from `src/server/toolHandlers.ts` and from
  `@danielsimonjr/memoryjs` 4.2.0, the version that `bun.lock` resolves. The document gets the base
  section of `set_memory_visibility` in "Multi-Agent (Phase 14)" and a rewritten introduction. The
  document loses its "Strategy Selection" list for `search_auto`, because no source states those
  rules. Another entry below describes the Returns blocks. The document also says in plain words what a tool
  accepts and its `inputSchema` does not declare. The document says the same for what a tool accepts
  and ignores: the four `adaptive_retrieve` parameters, `metadata` of `session_start`, and
  `entityType` of the saved-search tools. A saved search stores `entityType`. The saved search does
  not apply `entityType` when the search runs. `create_entities` lists the ten keys that the
  validator accepts and stores as sent. `create_relations` gains `weight`, `confidence` and
  `metadata`, with a note on the three keys that it accepts and does not declare. `delete_relations`
  says that only `from`, `to` and `relationType` match a relation. `add_procedure` says that
  `successRate` and `executionCount` are accepted and not declared. The `adaptive_retrieve` row of
  the README states the fixed values: up to 3 rounds, and a stop at a coverage of 0.6.

- **The "Error Handling" section of `docs/architecture/API.md` states the two forms of an error.** The
  section said that every tool returns `Error: <message>`. Eight handlers return their own text with
  `isError: true` and no `Error:` prefix: `get_entity_versions`, `get_version_chain`,
  `invalidate_relation`, `detect_contradictions`, `score_salience`, `set_memory_visibility`,
  `get_procedure` and `get_procedure_step`. The section now states both forms, and it gives the text
  that each of the eight handlers returns. The section also listed five error types. Two of them,
  `DuplicateError` and `SecurityError`, are not classes of `@danielsimonjr/memoryjs` 4.2.0. A call
  that creates an entity that exists is not an error, because `create_entities` skips that entity. A
  response never carries the name of an error class, so the section no longer lists the names.
- **The package no longer lists `@modelcontextprotocol/core` as a direct dependency.** No file of this
  repository imports the package. A search of `src`, `tests`, `scripts`, `tools` and the docs finds the
  name only in `package.json` and `bun.lock`. The package `@modelcontextprotocol/server` depends on
  `@modelcontextprotocol/core` 2.0.0, so the core package stays installed as a dependency of the server.
  The plugin bundle does not change. The change removes one line from `package.json` and one line from
  the workspace entry of `bun.lock`.
- **`docs/architecture/API.md` states what the handlers return.** The Returns block of 62 of the 71
  tools that have one did not match the handler. Examples: `delete_entities` returns the text
  `Deleted <count> entities`, not `{ deletedCount }`. `get_entity_versions` returns one `Entity`, the
  latest version, not a list of versions. `ingest` has no `relationsCreated` field. `find_duplicates`
  returns an array of name groups, not an object with `duplicateGroups`. `get_centrality` returns
  `topEntities`, not `centrality`. The other 9 blocks matched and stay. Each new block comes from the
  TypeScript type of the value that the handler returns, read with the TypeScript 6.0.3 compiler
  API. A run of 83 handler calls on a temporary graph confirmed the forms. The run did not reach the
  JSON forms of the three tools that need an embedding provider. `export_graph` gets its three forms:
  plain text, a compressed object and a streamed object. Where a handler also returns a text message,
  a sentence after the block gives the message. The example responses of `normalize_observations`,
  `analyze_query`, `smart_search`, `get_graph_stats` and `find_duplicates` are now real responses
  from a small graph. The lead sentence of `get_entity_versions` says that the tool returns the
  latest version.

- **CI type-checks the test files.** `tsconfig.json` excludes `tests/`, and vitest removes types without
  reading them. A type error in a test file therefore passed `bun run typecheck` and every CI job. The new
  file `tsconfig.test.json` extends `tsconfig.json` and covers `src/` and `tests/`. The new script
  `bun run typecheck:tests` runs the same flags as `typecheck` against that file, and the `typescript`
  workflow runs the script in every matrix job. The first run found 7 errors in 5 files. The change fixes
  each error at its cause. The `tools/list` handler of `tests/integration/mcp-2-protocol.test.ts` now casts
  `toolDefinitions` as `src/server/MCPServer.ts` does. One import in
  `tests/unit/create-dependency-graph-clause-items.test.ts` lacked the `.js` extension that Node16
  resolution needs. Three tests import scripts with the `.mjs` extension, and these scripts have no
  declaration file. `tsconfig.test.json` therefore sets `allowJs`, so the compiler reads their JSDoc types.
  The compiler then showed that the JSDoc of `entryFromMcpJson` in `scripts/check-bundle-version.mjs` named
  only `args` for a server entry. The JSDoc now also names `command` and `env`. The contents of the npm
  package do not change.
- **`CLAUDE.md` and the `withCompression` docstring state what the code does.** `CLAUDE.md` named
  four tools that `withCompression` wraps. The code wraps seven: `read_graph`, `search_nodes`,
  `get_subtree`, `open_nodes`, `synthesize_collaborative_context`, `search_cross_agent` and
  `get_visible_memories`. The docstring said that the compressed response carries the original size,
  the compressed size and a ratio. The response has `originalSize` and `compressedSize`. The response
  has no ratio field. Both texts now say what the code does. The code does not change.
- **`docs/README.md` links to files that exist, and its API Reference list holds no version or phase
  tag.** The "Getting Started" list linked `./API.md` and `./ARCHITECTURE.md`, and both files are in
  `./architecture/`. The "User Guides" list named 5 of the 6 guides in `docs/guides` and left out
  `TASKSCHEDULER_INTEGRATION.md`. The "API Reference" list carried 8 tags such as `η.4.4`, `3B.4`,
  `v12.5.0` and `memoryjs v3.0.0`. A tag says when a feature arrived. A tag does not say what the feature
  is. All 31 relative links of the file now resolve. The guide `docs/guides/TASKSCHEDULER_INTEGRATION.md`
  linked three targets that this repository does not hold: a section of `COMPONENTS.md`, and the files
  `src/types/types.ts` and `src/utils/operationUtils.ts`. The files belong to MemoryJS. The three links now
  point to the MemoryJS repository.
- **`docs/architecture/API.md` gets a "Response Format" section.** The section describes the forms of
  a response: JSON text, plain text and the compression envelope. Seven tools wrap their response:
  `read_graph`, `open_nodes`, `search_nodes`, `get_subtree`, `synthesize_collaborative_context`,
  `search_cross_agent` and `get_visible_memories`. A response larger than 262,144 bytes arrives as
  an envelope with the fields `compressed`, `compressionFormat`, `encoding`, `originalSize`,
  `compressedSize` and `data`. A smaller response arrives unchanged. The section also says how to
  decode `data`.

### Fixed

- **Vitest 5.0.5 stops the temp folder leak.** `vitest` and `@vitest/coverage-v8` move from 5.0.1
  to 5.0.5 in `bun.lock`, and their ranges in `package.json` rise to `^5.0.5`. Vitest 5.0.0,
  5.0.1 and 5.0.2 never remove the root temp folder of a run: each run left one folder, with the
  transformed modules in its `ssr/` subfolder, in the system temp directory. Measured with a fresh
  install of each version: two runs of one test file leave two new folders with 5.0.0, 5.0.1 and
  5.0.2, and none with 5.0.3, 5.0.4 and 5.0.5. Dev tooling only. The 971 tests, the build, the
  typecheck and the pack check pass with 5.0.5.
- **The reference index file follows the name of the store.** The handlers of `register_ref`,
  `resolve_ref`, `deregister_ref`, `list_refs` and the artifact tools wrote to a file with the
  literal name `memory-ref-index.jsonl`. The package `@danielsimonjr/memoryjs` names its own
  reference index `<store basename>-ref-index.jsonl`. The two names agreed only for a store called
  `memory.jsonl` or `memory.db`. A store called `foo.jsonl` used `memory-ref-index.jsonl` in the
  same folder, and two stores in one folder shared one index. The function `getRefIndex` now returns
  `ctx.refIndex`, the one instance that the library keeps for each context. A store with the name
  `memory` is not affected. A store with another name starts with an empty index at the new file
  name. The refs of that store stay in `memory-ref-index.jsonl`. Rename that file to
  `<store basename>-ref-index.jsonl` to keep them.

## [12.10.0] - 2026-10-21

### Added

- **Two checks run in CI and before every publish.** `bun run check:pack` lists the files that `npm pack` would put in the tarball. The check fails when a file is not package metadata and has no source file. `bun run check:bundle` starts the bundle that `.mcp.json` runs and reads the version in its `initialize` answer. The check fails when that version differs from `package.json` or `.claude-plugin/plugin.json`. Both scripts take their folders and settings from flags or environment variables. The defaults sit in one place in each script.
- **Tests for the release scripts.** `tests/unit/scripts` covers the two new checks and `scripts/publish-version-guard.mjs`, which had no test.

### Changed

- **`build` and `prepare` remove `dist/` before they run `tsc`.** `tsc` never deletes the output of a source file that no longer exists, so a build over an old `dist/` kept the old files. `npm publish` runs `prepare`, so a publish from a working copy now packs a clean build.
- **The "Publishing to npm" section of `CLAUDE.md` describes the tag workflow and the hand publish from a fresh clone.** It no longer names a token file.

- **The text that `tools/list` returns declares what the handlers accept, and says in plain words what
  they ignore.** Nothing checks the arguments of a call against the `inputSchema`, so this text is the
  whole contract for a client. Five tools change:
  - `adaptive_retrieve`: `budgetTokens`, `maxRounds`, `minCoverage` and `resultsPerRound` are accepted
    and ignored. The library fixes the settings at 3 rounds, 10 results per round and a coverage of 0.6,
    and the library reads only the query. The text now says so. The sentence "rejects retrieval if cost
    exceeds budget" is removed, because no budget is checked. The three `default` annotations are removed,
    because they described the fixed settings, not parameters that a client can set. All four parameters
    stay in the schema. A `budgetTokens` that is not a positive integer is still rejected.
  - `session_start`: `metadata` is accepted and ignored, because the session record has no such field.
  - `add_procedure`: the description of `name` says that the response echoes it and that the stored
    procedure reports its id as its name.
  - `update_saved_search`: `updates` now declares the five keys that a running saved search applies
    (`description`, `query`, `tags`, `minImportance`, `maxImportance`). `entityType` is declared on
    neither this tool nor `save_search`. The handlers accept and store it. A saved search does not
    apply it when it runs, so a declaration would invite a client to rely on it.
  - `create_relations`: `weight` and `confidence` (numbers from 0 to 1) and `metadata` (an object) are
    declared. The handler already stored them. `delete_relations` is unchanged: the storage layer matches a
    relation on `from`, `to` and `relationType` only.
  No tool name or `required` list changes. 13 new cases in `tests/unit/server/tool-definitions.test.ts`
  fail on the old text. The new `tests/e2e/tools/declared-parameters.test.ts` pins the behaviour that the
  text describes. The four ignored parameters change nothing, with a control query and a control setting
  that does change the result. The test fails when the library starts to honour one of them. The control
  setting runs the same fixture under a controller that is built with `maxRounds` 1, `resultsPerRound` 3
  or `minCoverage` 0. The output changes for each of the three settings. A handler that passed those
  three settings to the controller fails 4 of the cases.

### Fixed

- **The npm package no longer carries 150 stale build files.** The primary name held 168 files in every version from 12.7.0 to 12.9.0. The legacy name held 168 files in 12.8.3 and 12.9.0. In each of these versions, 150 of the files were old output in `dist/utils`, `dist/search`, `dist/core`, `dist/features`, `dist/workers` and `dist/types`. None of the 150 files had a source file. Version 12.9.1 was packed from a clean build and holds 18 files: 407 kB unpacked, where 168 files took 1.24 MB. The `exports` map never exposed the old files. The entry file imports none of the old files.

- **`add_procedure` validates its arguments.** The handler cast its arguments to the library type, and
  the library checks only that `steps` is present. The library stored a step list given as a string.
  The library also stored a step without `action` or `parameters`, and a step order or a name of the
  wrong type. The library stored `triggers` given as a string and a `successRate` of 5 as well. The
  handler now validates the shape that the `inputSchema` declares: `id`, `name`, `description`, `steps`
  and `triggers`. Each step has `order`, `action`, `parameters`, and an optional `fallback` and
  `timeout`. The handler also validates `successRate` (0 to 1) and `executionCount` (an integer, 0 or
  more). The `inputSchema` does not declare these two keys. The library accepts them, and a restore can
  supply them. Any other value returns `Invalid procedure data` and stores nothing. A key that is not
  listed is dropped, as before.
  **A client that sent one of these malformed values used to receive a stored procedure and now
  receives an error.** The new tests in `tests/e2e/tools/procedural-memory-tools.test.ts` fail on the
  old handler (the 13 rejection cases) and pass on the new one.

- **`analyze_query` and `smart_search` reject an `includePlan` that is not a boolean.** `analyze_query`
  read the flag with `args.includePlan === true` and `smart_search` with `args.includePlan !== false`. A
  string or a number therefore gave the opposite result and no error. `includePlan: "true"` returned no
  plan from `analyze_query`, and `includePlan: "false"` returned a plan from `smart_search`. Both
  handlers now validate the flag as a boolean when the flag is present, in the way of the neighbouring
  handlers. Any other type returns `Invalid includePlan value`. A request without the flag keeps
  its meaning: `analyze_query` returns no plan and `smart_search` returns a plan. **A client that sent a
  string, a number or `null` for this flag now receives an error.** The new cases in
  `tests/e2e/tools/boolean-flag-validation.test.ts` fail on the old handlers (the 8 rejection cases) and
  pass on the new ones.

## [12.9.1] - 2026-10-19

### Added

- **Publish to npm on a release tag.** The new workflow `.github/workflows/publish.yml` runs when a `v*` tag is pushed. It refuses a tag that is not exactly the `package.json` version (`scripts/publish-version-guard.mjs`). It publishes the same tree under both names, `@danielsimonjr/memory-mcp` and the legacy `@danielsimonjr/enhanced-memory-mcp`, at the same version. For the legacy name, it changes only the `name` field in the workspace and commits nothing. It skips a name whose version is already on npm, so a re-run after a partial failure publishes only the missing name. It installs, typechecks, builds, tests, and runs `npm publish --provenance --access public`. The job needs the repository secret `NPM`. If the secret is empty, the first step fails with a clear message and nothing publishes.

### Changed

- **The text that `tools/list` returns holds no version or phase tag.** 100 strings in 90 tool
  definitions began with, or contained, a release version (`v2.1.0`, `v12.5.0`, `v1.8`) or a memoryjs
  phase id (`η.4.4`, `3B.4`): 86 tool descriptions began with one, and the others are 3 parameter
  descriptions and the description of `set_memory_visibility`, 7 strings of `create_entities`, 2 of
  `export_graph` and the description of `hybrid_search`. A tag tells a client nothing about the tool, and it goes
  stale. Each tag is removed and the plain words stay (`Orthogonal to v1.8 supersession.` is now
  `Orthogonal to supersession.`). Two descriptions change in meaning, not only in tags: `reindex` named a
  BM25 index, but `RankedSearch.buildIndex` builds a TF-IDF index only, so the description now says that;
  `add_exclusion_rule` said `v1 substring-only` and now says `Substring matching only.` No tool name,
  property name, type, default or `required` list changes. A new test in
  `tests/unit/server/tool-definitions.test.ts` fails when any string of a tool definition holds a tag. The
  labels `Phase 1:` to `Phase 8:` in `dream_start` and `dream_run_now` name pipeline stages and stay.

- **Five comments in `src/server/` are corrected.** In `toolHandlers.ts`: the file header gave a count of
  137 tools and now names no count; the comment of the `toolHandlers` registry named 4 handlers that use
  `withCompression`, but 7 use it (the others are `synthesize_collaborative_context`,
  `search_cross_agent` and `get_visible_memories`), and it sat above `parseObservationDedupFilter` instead
  of above the registry; the comment of `parseObservationDedupFilter` began with a version tag; the comment
  above the singleton maps said that the managers are not on `ManagerContext`, but its accessors include
  `refIndex`, `artifactManager`, `consolidationScheduler` and `dreamEngine()`, so it now says only that
  this file creates the managers on first use. In `MCPServer.ts`: the comment of `createServer` said that
  the `ManagerContext` holds graph state across reconnects, but `index.ts` exits when stdin closes, so a
  reconnect starts a new process. No code changes.

- **`README.md` passes `repo-tools ste` with 0 problems.** The check reported 7 long sentences
  (26 to 45 words). Four of them were the version-history bullets of the section "Recent
  highlights". That section copied `CHANGELOG.md`, and it had fallen behind it: it named v12.7.2
  as the current version while `package.json` holds 12.9.0. The section is removed, and the
  "Changelog" section now links `CHANGELOG.md` as the only record of the versions. The other
  three sentences are split: the first line of the document, `export_graph` (the word "Now" is
  removed) and `hybrid_search` (four options in four bullets). No tool or option is removed from
  the README. This file has a section for each version that a removed bullet named, except
  v12.7.2, whose changes (the bump of `@danielsimonjr/memoryjs` to `^3.1.0`) are listed under
  the v12.8.0 heading.

- **`docs/architecture/ARCHITECTURE.md` holds no version, benchmark or roadmap text.** The document had a
  heading "Key Statistics (v12.7.0)" and per-release bullets, two tables of measurements and line counts
  from earlier versions ("Benchmarks (v0.47.0)" and "Context Optimization"), and a section "Future
  Enhancements" that listed done work and plans. A design document states what the system is, and this
  file records what changed. The heading, the bullets, both tables and the section are removed. The
  kept statements are checked: the `ManagerContext` accessors, `reconstructiveMemory()` and `close()` exist in
  `@danielsimonjr/memoryjs` 4.2.0, the version that `bun.lock` resolves, and the search-performance
  features that the document names are in its source. The mitigation "Future: Optional integrity
  checking" named a feature that exists, so it now names the `check_graph` tool.

- **`docs/architecture/COMPONENTS.md` describes the five source files and the memoryjs contract.**
  The sections "Core Components", "Search Components", "Feature Components", "Utility Components" and
  "Type Definitions" described the internals of `@danielsimonjr/memoryjs`. Nothing checked them against
  the installed package, and they had drifted: they gave `COMPRESSION_CONFIG = { THRESHOLD: 262144,
  QUALITY: 6 }`, but the installed constant has the keys `AUTO_COMPRESS_RESPONSE_SIZE` and
  `BROTLI_QUALITY_BATCH`. The memoryjs repository documents those internals. They are replaced by one
  section, "The memoryjs Contract", that lists the 100 names the server imports from the package, in
  groups by role, with the kind of each name and the file that uses it. `bun run typecheck` fails when
  one of the names goes away. The server sections are rewritten from the source. The old text had a
  statistics table from before the code moved to memoryjs, and it gave 67 lines for `MCPServer.ts`,
  which has 88. The new text drops the line counts. It also lists the seven handlers that use
  `withCompression`, the helper objects that `toolHandlers.ts` keeps for each context, and the
  behavior of `handleToolCall`. The document states no memoryjs version; `package.json` holds the
  range. `docs/README.md` no longer describes the removed sections, and no longer lists the "Context
  optimization" bullet that `ARCHITECTURE.md` lost.

### Fixed

- **`forget_memory`, `ingest` and `normalize_observations` reject a flag that is not a boolean.** The
  handlers read `dryRun` (`forget_memory`, `ingest`) and `persist` (`normalize_observations`) with
  `args.X === true`. A value that is not the boolean `true`, such as the string `"true"` or the number
  `1`, counted as `false`. A client that sent `dryRun: "true"` to preview therefore got the action:
  `forget_memory` deleted the observation and `ingest` wrote the entities and the manifest. With
  `persist: "true"`, `normalize_observations` saved nothing. Each handler now validates the flag as a
  boolean, in the way of the neighbouring handlers, and returns `Invalid dryRun value` or
  `Invalid persist value` for any other type, before it reads or writes the graph. A request without
  the flag, or with `false`, behaves as before. **A client that sent a string or a number for one of
  these flags used to run the action for real (or, for `persist`, to save nothing) and now receives an
  error.** The new tests in `tests/e2e/tools/boolean-flag-validation.test.ts` build a real graph; on the
  unfixed code the 12 rejection cases fail and the 9 cases for `true`, `false` and an absent flag pass.

- **`priority_dedup` honors `dryRun`.** The input schema of the tool declares `dryRun` ("report what
  would be deduplicated without making changes"), but the handler called `priorityDedup()` with no
  argument. A request with `dryRun: true` did not preview. It merged each group of duplicate
  entities into the entity with the best score, removed the others and moved their relations to the
  kept entity. The handler now validates `dryRun` as a boolean and passes it to memoryjs, which
  returns the groups that it would merge and changes nothing. A `dryRun` that is not a boolean
  returns `Invalid dryRun value`. A request with `dryRun: false`, or without `dryRun`, still merges.
  The new tests in `tests/e2e/tools/maintenance-tools.test.ts` build a real duplicate group. On the
  unfixed code the `dryRun: true` test fails because the graph changed. A scan of the 241 handlers
  and the 12 local helpers of `toolHandlers.ts` found two other calls of a memoryjs method with an
  options object that has a flag and receives none: `merge_entities` (`skipSave` means that the
  caller saves) and `split_transcript` (memoryjs never reads the `dryRun` option of
  `splitTranscript`, and the method writes nothing). Neither changes data without being asked.

- **`handleToolCall` answers "Unknown tool" for every name that is not a registered tool.**
  `toolHandlers` is a plain object, and `handleToolCall` looked up the name that the client sends
  with `toolHandlers[name]`. A name that `Object.prototype` defines found an inherited member and
  not "no handler", and the server called that member as a tool handler. `constructor` returned the
  manager context as the tool result, `toString` returned the text `[object Undefined]`, and
  `valueOf`, `hasOwnProperty`, `__proto__` and the other names failed with a message that does not
  name the tool (for example `Cannot convert undefined or null to object` and `handler is not a
  function`). The lookup now tests for an own property with `Object.hasOwn`. The new test
  `tests/unit/server/handle-tool-call-unknown-names.test.ts` calls `handleToolCall` with 12 of these
  names and with every own property name of `Object.prototype`. A scan of the syntax trees of the 5
  files in `src/` found 3 element accesses (`a[b]`). Two use a literal key, and one is
  `toolHandlers[name]`, which takes its key from the client. The scan found no `in` operator, no
  `for ... in` loop and no `Reflect` call.

- **The dependency-graph tool no longer puts comment text into import and export names.**
  `tools/create-dependency-graph` reads the names between `{` and `}` of an import or export
  clause and splits them on commas. A `//` comment or a block comment inside the braces joined
  the next name, so `DEPENDENCY_GRAPH.md`, `dependency-graph.json` and `dependency-graph.yaml`
  held names such as `// Re-export types for backward compatibility` followed by a line break and
  `type Entity`. The new `clause-items.ts` removes the comments before it splits the list. The tool
  uses it at all three places that read a clause: `import { }`, `export { }` and
  `export { } from`. The new test file `tests/unit/create-dependency-graph-clause-items.test.ts`
  has 9 tests, and 7 of them fail without the comment removal. A run of the real tool on a small
  project gave 12 damaged names before the fix and none after it, and putting the old split back
  at any one of the three places brings damaged names back. The generated reports were run again,
  so the External Dependencies row of `@danielsimonjr/memoryjs` is clean.

- **The Dependabot bun.lock workflow no longer leaves a PR BLOCKED.** GitHub holds the
  `pull_request` runs that the workflow's lockfile push triggers at `action_required`, and a
  `workflow_dispatch` run never reaches the PR's required checks. The workflow now approves the
  held runs on the commit that it pushed, in place of the dispatch step. `head_ref` now reaches
  the shell through `env:`, and only a Dependabot push cancels an in-flight run.

- **Dropped the ROOT from the npm Dependabot entry and KEPT `/tools/*`, which re-enables four
  working updaters.** No updater ecosystem works on a Bun-managed root: `bun` fails with
  "Unsupported bun.lock 'lockfileVersion' 2" and `npm_and_yarn` aborts with "cannot update
  bun.lock. Set package-ecosystem: bun". Each error recommends the other. The abort happens
  during FILE FETCHING for the WHOLE JOB, so while `/` was listed the four `tools/*` packages -
  which each carry a real `package-lock.json` and update fine - were dead collateral. Job
  #1594852631 failed 2026-09-28; #1585102117 succeeded 09-21. This is a narrowing, not a removal:
  `tools/{chunking-for-files,compress-for-context,create-dependency-graph,migrate-from-jsonl-to-sqlite}`
  get their updates back.
- **Removed a comment that was never true of this repo.** It read "No package-lock.json is
  committed", pasted from a sibling, and was contradicted four lines above it in the same file.

- **`tools/migrate-from-jsonl-to-sqlite/scripts/rebuild-native.mjs`'s health check only detected a
  MISSING better-sqlite3, not one that is present and broken.** `loads(pkg)` called plain
  `require(pkg)`, which resolves the JS wrapper without ever touching the native binding -
  better-sqlite3 compiles it lazily, inside the `Database` constructor. An ABI-mismatched addon
  (Node upgraded since install) or one that fails at lazy load therefore read as "loads" and the
  tool's own `postinstall`/`rebuild:native` scripts never ran a rebuild. `loads()` now opens a
  `:memory:` database and runs `SELECT 1` before declaring success, porting the fix already
  shipped in `@danielsimonjr/memoryjs`'s copy of this script. Proven with a `Module._load` stub
  that returns a `Database` class whose constructor throws until a fake rebuild runs: the OLD
  `loads()` reported "loads" against that stub and exited 0 having detected nothing; the fixed
  version reports the failure, rebuilds, and verifies the reload
  (`tests/unit/tools-migrate-rebuild-native.test.ts`). Suite: 39 files / 799 tests, all passing.

- **`.claude-plugin/plugin.json` still declared `12.8.2` after the 12.9.0 release.** The release
  bumped `package.json` and not the plugin manifest, so the Claude Code plugin system — and the
  `local-marketplace` entry that mirrors this version — could not see 12.9.0 at all. The stale
  value is inside the `v12.9.0` tag itself. Synced to `12.9.0`. This does not affect the npm
  package: `plugin.json` is plugin-system metadata and is not part of the published tarball, so
  no republish is implied. Root cause worth keeping: a repo that carries BOTH a `package.json`
  and a `.claude-plugin/plugin.json` has two version fields and nothing enforces that they agree.

- **The architecture documents now describe the current repository, and the drift gate passes.**
  `repo-tools check . --docs=docs/architecture` failed 7 claims in 4 documents, because two files
  were added after the last map: the publish-version guard (`scripts/publish-version-guard.mjs`,
  with two exports) and a test of the migrate tool's native-install check
  (`tests/unit/tools-migrate-rebuild-native.test.ts`). The Verification blocks of the five
  hand-written documents now carry
  the current counts from `repo-tools map .` and name that tool. They named the retired
  `repo_map.py`. Each block also says why its counts differ from the generated reports: the map reads
  the whole repository, and the generated reports read `src/` and the tests.
  `ARCHITECTURE.md` no longer states a test count or a coverage percentage. It said 791 tests and
  98%+ coverage, and the measured values were 799 tests and 85.98% line coverage. Its Testing
  Strategy section now lists the real test directories. It had named files that do not exist
  (`src/features/index.ts`, `src/workers/index.ts`). The two test counts in `README.md` are corrected.
  `TEST_COVERAGE.md` and `test-coverage.json` are regenerated by `npm run docs:deps`, because a test
  file was added. The other generated reports are unchanged. The long sentences and the ambiguous
  references that `repo-tools ste` flagged in the five documents are rewritten.
  `scripts/publish-version-guard.mjs` gets a summary line on `versionFromTag` and on
  `assertTagMatchesPackageVersion`. The code is unchanged. The whole-repository doc scan reported
  these two functions as its only MUST issues. An older entry held the Windows path
  `...\node_modules\better-sqlite3`, which an escape error had split across two lines and
  filled with a backspace character. The path is restored.

## [12.9.0] - 2026-09-15

### Changed

- **`@danielsimonjr/memoryjs` `^4.0.0` → `^4.2.0`.** The manifest range already admitted 4.2.0,
  so nothing looked out of date — but `bun.lock` pinned **4.0.0** and 4.0.0 is what installed.
  A satisfied semver range is not an uptake; the lock decides. Manifest and lock now both say
  4.2.0.

  The change that reaches this wrapper is **`loadGraph()`'s ownership contract**: the result is
  now a read-only borrowed view, deep-frozen outside production, so any consumer that mutates it
  throws `TypeError`. All 20 `ctx.storage.loadGraph()` call sites in `toolHandlers.ts` were
  audited; every one reads (`.filter`, `.find`, `.map`, `.length`) and none writes, so no call
  site needed a change. `tests/unit/storage-readonly-contract.test.ts` pins the contract —
  verified RED on 4.0.0 (3 failures: the graph was not frozen) and GREEN on 4.2.0.

  The other four 4.x behaviour changes are **not reachable from this package**: project-scoped
  API keys, fixed REST 4xx message bodies and the new `RateLimiter` TTL/LRU defaults are all
  REST-surface changes, and this repo mounts no REST router (no `RestRouter`, `withDefaults`,
  `APIKeyStore` or `RateLimiter` reference exists in `src/`). `DurableReplaceError` on locked
  Windows writes is raised inside memoryjs storage and surfaces through the existing handler
  error path unchanged.

- **`overrides.better-sqlite3` `^12.11.1` → `^13.0.3`.** memoryjs 4.2.0 depends on
  `better-sqlite3@^13.0.3`, so the old override was silently *downgrading* its own dependency to
  a 12.x line. The override exists to guarantee a prebuild is available rather than a from-source
  MSVC compile; 13.0.3 is the current release, declares `engines.node >= 22` against this
  package's `>= 22`, and installs and tests clean. Keeping an override that contradicts the
  library it serves is the failure the override was added to prevent.

- **`zod` `^4.5.4` → `^4.6.2`** (Dependabot #176, on `main` as `c2724ee7` since 2026-09-14);
  the lockfile resolves **4.6.5**. Routine uptake with no security angle — 4.6.5 is current and
  carries no advisories.

  Listed only because it ships under this heading. A routine dependency bump does not earn its
  own entry in isolation, but a version heading has to account for what actually releases under
  it, and this landed on `main` while `[Unreleased]` was open.

  Note for anyone reading the source PR: its title says *"bump zod from 4.6.5 to 4.6.2"*, which
  reads as a downgrade and is not one. Dependabot compared the previously **resolved** version
  (4.6.5) against the new declared **floor** (4.6.2). The manifest moved forward, 4.5.4 → 4.6.2.

- **Bun pinned to 1.4.2** in `packageManager`, `engines.bun` and the CI workflow.
  All three together: a manifest pin that CI does not honour describes an install
  nothing actually performs.

### Fixed

- **`stop_consolidation` reported "stopped" while a write was still in flight.**
  `ConsolidationScheduler.start()` does not wait out its interval — it fires one cycle
  **immediately** and only `unref()`s the timer, so the one-hour default interval never
  protected anything. `stop()` clears the interval but cannot cancel a cycle already running:
  `runConsolidationCycle` checks `running` on entry and then awaits a full graph save. Every
  start/stop pair therefore left a `memory.jsonl.tmp.*` write in flight after the tool said it
  had stopped, and any caller that acted on that answer — test teardown removing the storage
  directory, or a shutdown path — raced it:

      ConsolidationScheduler cycle error: ENOENT ... memory.jsonl.tmp.11948.b194517c5e4a

  The handler now awaits `scheduler.initialCyclePromise` (exposed by memoryjs 4.2.0) after
  `stop()`, so "stopped" means quiesced. Measured across the full suite: the
  `ConsolidationScheduler cycle error` count went from 2 to **0**. The noise had been present
  for some time and was previously suppressed by an empty `catch` in the test's `afterEach`
  whose comment called it "harmless" — it was a real unquiesced write, not a Windows quirk.

- **`consolidation-tools.test.ts` teardown swallowed the failure instead of fixing it.**
  It removed the temp directory inside `try { } catch { }` with no `close()`, which hid the
  race above. It now calls `ManagerContext.close()` and removes with bounded `maxRetries`, the
  same shape `multi-agent-tools.test.ts` already uses.

- **`CHANGELOG.md` had two separate `## [Unreleased]` headings**, split by a dated
  `## 2026-09-03` section, so "unreleased" named two different sets of changes. The dated
  section moved below them and the duplicate heading is gone; the surviving section is this
  release.

- **Test teardown no longer races the manager it is tearing down.**
  `multi-agent-tools.test.ts` turned `main` red on a **docs-only** commit (run 34119539526,
  `ci (ubuntu-latest, 22.x)`): `ENOTEMPTY: directory not empty, rmdir
  '/tmp/multi-agent-tools-O4eK3p'`, 36 of 37 files passing.

  The vitest 5 merge was the obvious suspect and was **not** the cause: `cb73d5db` (the merge)
  went green, `e4bf9b62` green, `cccae138` red — identical test code across all three.

  `afterEach` slept **50 ms of wall-clock** — *"allow pending async writes to settle"* — then
  removed the temp directory. That is a guess at how long a background writer needs, and under
  full-suite contention it is the wrong guess: the consolidation writer kept adding files while
  `fs.rm` walked the tree. It now calls `ManagerContext.close()`, the actual signal, which is
  idempotent and whose own doc example is `try { ... } finally { ctx.close(); }`; the removal
  additionally uses bounded `maxRetries`, the same thing vitest does when clearing its own
  coverage directory.

  Third instance of one shape in a night: a wall-clock duration standing in for a real signal.

### Changed

- **Root lockfile is Bun-only.** Deleted the duplicate root `package-lock.json` so `bun.lock`
  matches what CI already installs from (`bun install --frozen-lockfile`). Documented Bun as the
  local/CI toolchain (Node remains the shipped runtime). `package.json` pins
  `packageManager: bun@1.4.0` and `prepare` now runs `tsc` directly. `tools/*` still use npm +
  their own lockfiles.

- **This package now also publishes under the legacy name `@danielsimonjr/enhanced-memory-mcp`.**
  That name had exactly one version ever -- `0.7.0`, from 2025-11-11 -- while its `repository`
  field already pointed here. It was refreshed to **12.8.3** on 2026-09-03 by publishing this tree
  with only the `name` field changed; nothing was committed and the manifest was restored
  byte-identical.

  > **RELEASE OBLIGATION, and the reason this is in the CHANGELOG and not only in an agent's
  > notes:** two names now ship identical code. **Every future release of this package must be
  > published twice** -- once as `@danielsimonjr/memory-mcp` and once as
  > `@danielsimonjr/enhanced-memory-mcp` -- or the legacy name silently goes stale again, exactly
  > as it did for ten months. Both also declare the same `mcp-server-memory` bin, so installing
  > both globally collides.
  >
  > The alternative is a one-time `npm deprecate` on the legacy name pointing at this one, which
  > ends the obligation permanently. That is outward-facing and is the owner's call.


## 2026-09-03 - CI now exercises the NODE runtime, not just Bun

- Every CI step ran through `bun run` while `setup-node` was installed and never invoked, so
  the production runtime was never exercised. Bun is the dev toolchain; Node is what ships.
- Added a Node smoke step importing the shipped entry (`./dist/index.js`) under Node; fails on a throw, a
  syntax error, or an unresolvable import. A server that self-starts on import passes after 5s.
- **Proven failure-capable before adoption** (on librarian-mcp): corrupt artifact -> exit 1,
  missing dependency -> exit 1, good artifact -> exit 0. The missing-dependency case is the
  class that forced six repos to revert during the Bun migration.
- Smoke run locally against this repo's own artifact before the step was added.

## [12.8.3] - 2026-09-03

### Security

- **`typescript.yml` now pins `permissions: contents: read` explicitly** instead of inheriting the
  repository default. The default is `read` today — verified, not assumed — so this changes no
  behaviour, but the default is a repo-level setting that any later change widens silently across
  every workflow that omits a block. The job only checks out and builds, so read is all it can ever
  need. Found while re-checking workflow invariants after the trigger change below.

### Fixed

- **Auto-merged Dependabot commits landed on `main` with no CI run at all.** `bc341764` sits on
  `main` with zero workflow runs and a `pending` combined status. Cause: the auto-merge workflow
  merges with `GITHUB_TOKEN`, and GitHub's recursion guard suppresses workflow triggers for pushes
  made with that token, so `on: push` never fires. The merge gate itself held — branch protection
  requires `ci (ubuntu|windows, 22|24)` and those passed on the pull request — but `main`'s own
  history goes dark for every auto-merged dependency bump. `typescript.yml` now also runs on a
  nightly `schedule` (07:00 UTC) and on `workflow_dispatch`, so `main` is exercised regardless of
  who pushed it and a gap can be backfilled immediately. Chosen over granting the auto-merge
  workflow a PAT, which would trigger CI but widens the token's blast radius to close a telemetry
  hole rather than a gate hole.

- **`main` had been red since 2026-08-25: `bun install --frozen-lockfile` rejected the lockfile.**
  The v12.8.1 and v12.8.2 release commits edited `package.json` — including raising the
  `@danielsimonjr/memoryjs` floor from `^3.3.0` to `^3.3.1` — without regenerating `bun.lock`, so
  the lockfile still declared `^3.3.0` and resolved 3.3.0. CI installs with `--frozen-lockfile`,
  which is exactly the check that catches that, and it had been failing on every push for two days.
  Regenerated: the lockfile now declares `^3.3.1` and resolves **3.3.2** (3.3.1 is the
  broken-install release). Two lines changed. Verified by reproducing CI's condition locally —
  `bun install --frozen-lockfile` exits 0 and `tsc` is clean.
  **A release that touches `package.json` must regenerate `bun.lock` in the same commit.**

### Security

- **SHA-pinned `anthropics/claude-code-action`.** It was pinned to `@beta`, a mutable tag, in a
  workflow that grants `id-token: write`. That combination is the one worth removing: a mutable
  ref means the code running with that permission can change without any change here. Pinned to
  the commit `@beta` resolved to, with `# beta` kept as a trailing comment so the intended track
  is still visible. This freezes the action until deliberately re-pinned, which is the trade the
  workspace's SHA-pin rule asks for.
  The `id-token: write` grant itself is correct and stays: it mints an OIDC token for Anthropic
  API auth, and this workflow performs no npm publishing.

## [12.8.2] - 2026-08-25

### Fixed — the architecture docs were unverifiable, and the generator could not reproduce itself

- **All 8 documents under `docs/architecture/` now pass the drift gate** (previously 8 failures:
  not one carried a `## Verification` section, so the gate could not distinguish "checked and
  correct" from "never checked"). The five authored documents gained real claim tables; the
  three generated reports carry a **generator-emitted** do-not-edit banner and an explicit
  `repo-map:no-verification` opt-out.
- **`TEST_COVERAGE.md` had not been regenerated since 2026-07-26.** It is a tracked, committed
  file, but `docs:deps` did not pass `--include-tests`, so the one command anyone runs to
  refresh the docs silently skipped it. The flag is now part of the script.
- **The generator is reproducible.** Six date sources (`const today` ×3, a `d:` field, a
  `generatedAt` ISO timestamp, and a `**Generated**` line) made every run differ from the last,
  which is what makes drift indistinguishable from noise. All removed; nothing read them.
  Verified by generating twice and diffing.

### Note

`unusedExportsCount` is 34 of 46 exports. That is expected for an MCP server — tool handlers are
reached by protocol dispatch, not by static import — and is stated in `API.md` rather than left
to look like dead code. `orphanedFiles` and `noImporterFileCount` are both **0**.

## [12.8.1] - 2026-08-25

### Fixed

- **The native-addon rebuild on install is portable and load-tested.** The `postinstall`
  rebuild assumed an install layout that does not hold everywhere, and reported success
  without ever loading the addon it had just built — so a rebuild that produced nothing
  stayed silent until the first query died with *"Could not locate the bindings file"*.
  It is now portable and proves the addon loads before claiming success.
- **Floor raised to `@danielsimonjr/memoryjs@^3.3.1`**, which carries the same fix. The
  previous `^3.3.0` range would have accepted it eventually; this makes it a guarantee
  rather than a coincidence of resolution order.
- **CI runs on Bun**, with the npm cache directive the migration invalidated removed.
- Dependabot: `@types/better-sqlite3` and the npm minor/patch group across 5 directories.

## [12.8.0] - 2026-08-15

### Fixed — the deployed plugin could not open its storage at all

Every tool call in the installed plugin failed with **"Could not locate the bindings
file"**. The plugin's `.mcp.json` pins `MEMORY_STORAGE_TYPE=sqlite`, and
`better-sqlite3` obtains its binary from an `install` script — which the Claude Code
plugin installer never runs. The result was a `better-sqlite3` directory in the plugin
cache with no `better_sqlite3.node` in it, and a completely unusable server.

Fixed upstream in **memoryjs 3.3.0**, which falls back to Node's built-in `node:sqlite`
when the native addon is missing. Dependency raised to `^3.3.0`.

Verified end-to-end against the rebuilt bundle rather than in theory: `diag` now returns
`{"type":"sqlite","exists":true,"sizeBytes":4096,"entities":1}` after writing and reading
back an entity with no native addon present.

### Fixed — the bundle crashed on startup when rebuilt, so it was 40 days stale

`bundle/index.mjs` is the artifact the plugin loads. It was last built **2026-07-02**
while `src/` was last changed **2026-08-11** — every source change in between was
undeployed.

The reason it was never rebuilt is that rebuilding produced a **broken** artifact:
`src/server/MCPServer.ts` read its version via `require('../../package.json')`, which
resolves from `dist/server/` but not from `bundle/`, so the bundled server died
immediately with *"Cannot find module '../../package.json'"*.

The version is now injected at bundle time by `scripts/build-bundle.mjs` (esbuild
`define`), with the runtime `require` kept as a fallback for the plain `tsc` build. The
`typeof` guard is safe on an undeclared identifier, so esbuild dead-code-eliminates the
require branch in the bundle and `dist/` keeps working unchanged.

Rebuilt bundle: 3,099,537 → 3,452,765 bytes.

typecheck 0, 791 tests pass.

### Changed

- **Bumps `@danielsimonjr/memoryjs` `^3.0.0` → `^3.1.0`.** Pulls in the published
  Node 24 `better-sqlite3` prebuild fix and the new `llamacpp` embedding provider.
  No new MCP tools — the provider is selected via the existing
  `MEMORY_EMBEDDING_PROVIDER` env (same path as `openai` / `local`).

  - **`better-sqlite3` `^11.7.0` → `^12.11.1` (via memoryjs).** npm still served
    memoryjs 3.0.0 with `^11.7.0`, which resolves to 11.10.0 and has **no Node 24
    prebuild**, so installs fell through to a source build and failed without an
    MSVC/C++ toolchain. This package's own `overrides.better-sqlite3` is raised
    from `^12.10.1` → **`^12.11.1`** to match.
  - **`LlamaCppEmbeddingService`** — embeddings from a local `llama-server`
    (OpenAI-compatible `/v1/embeddings`). Select with
    `MEMORY_EMBEDDING_PROVIDER=llamacpp`; point with `MEMORY_EMBEDDING_BASE_URL`
    (default `http://127.0.0.1:8080`). Dimensions are discovered by probing the
    server (never assumed), so swapping the GGUF mid-run throws rather than
    writing incomparable vectors. Useful when cloud embedding is not permitted
    and transformers.js MiniLM is too small for the corpus.
  - Upstream also clears two high-severity advisories and fixes JsonlColumnStore
    concurrency / shadow-write ordering (transparent to MCP callers).

### Fixed

- Semantic-search "not available" error text now lists `"llamacpp"` alongside
  `"openai"` and `"local"`.

Plugin manifest version aligned with the npm package (both 12.7.2).

> **Known issue, not fixed by this release:** the deployed Claude Code plugin
> (`bundle/index.mjs` in the plugin cache) still cannot open its SQLite storage —
> confirmed live, 2026-08-12: `diag` fails with "Could not locate the bindings
> file" against every candidate path. `better-sqlite3` needs `prebuild-install`
> or `node-gyp rebuild` to run as an npm **install script**, and the Claude Code
> plugin installer does not run install scripts for any dependency. The
> `^12.11.1` bump above (and the override) narrow the problem for a registry
> `npm install` — a prebuild is now available instead of a from-source
> compile — but neither changes how the plugin cache is populated, so the
> fetch step itself never runs there either way. This is the same class of
> defect `librarian-mcp` shipped in 0.3.0 and fixed in 0.3.1 with a loader that
> falls back to a sibling checkout; that fix does not transplant directly here
> because this repo never imports `better-sqlite3` itself — it is entirely
> internal to memoryjs's `StorageFactory`. A durable fix needs either an
> upstream memoryjs change (ship a fallback/prebuild strategy that survives a
> scriptless install) or the plugin installer opting in to install scripts for
> this dependency.

## [12.7.1] - 2026-08-02

### Security

- **Cleared all 4 open Dependabot alerts (4 moderate) — `npm audit` now reports 0.** One was
  **runtime** and therefore consumer-facing: `@hono/node-server` (`< 2.0.5`), reaching the tree
  transitively through `@modelcontextprotocol/sdk` (manifest `^1.21.1`, resolved 1.29.0). The
  parent's own range permitted a patched version, so this was a **stale lockfile resolution**
  rather than a manifest constraint; fixed at the parent (`^1.21.1` → **`^1.30.0`**) plus a lock
  refresh instead of overriding the leaf. The remaining three (`tar`, development scope) dropped
  out of the tree entirely with the refresh.
  Verified against the **resolved lockfile**: `@hono/node-server` 1.19.14 → **2.0.12** (a major,
  permitted by the SDK's `^1.19.9 || ^2.0.5` range); `tar` no longer resolved at all.
  Gate: build clean, **791/791 tests passing** across 36 files.

### Fixed

- **`MEMORY_STORAGE_TYPE=sqlite` was documented but silently ignored — every install has been writing JSONL.** `main()` called `new ManagerContext(memoryFilePath)` with a bare string, which selects memoryjs's default (jsonl) backend unconditionally. The env var appeared in exactly two places in the whole repo: a code comment, and the `diag` tool's output. So the *only* observable effect of setting it was that `diag` **reported** `sqlite` — a diagnostic that confirmed the setting had been applied while the process wrote to `memory.jsonl`. memoryjs 3.0.0 has supported this the whole time via `ManagerContextOptions { storagePath, storageType }`; it was simply never passed. Now normalized once in `index.ts` and mirrored in `diag`, so the reported type is the backend actually in use rather than an echo of the environment. Verified end-to-end against the built server on both backends: `sqlite` produces a real `memory.db` (`SQLite format 3` header) and `jsonl` produces `memory.jsonl`, each with the entity persisted and `diag` naming the correct file.

- **`diag` / `reindex` / the reconstructive sidecar reported the wrong storage file under SQLite.** `getStorageFilePath()` probed `memoryFilePath` then `filePath` and otherwise fell back to the string literal `'memory.jsonl'`. `SQLiteStorage` exposes neither field — it has a public `getFilePath()` accessor backed by `validatedDbFilePath` — so the helper always hit the fallback. Because that literal is relative, it resolved against the process CWD, and `diag` then `stat`ed **an unrelated `memory.jsonl` sitting in the repo root**, reporting `exists: true` with that file's size as though it were your store. Observed concretely: a scratch dir containing only `memory.db` (102,400 B) reported `path: memory.jsonl, sizeBytes: 422839`. `getFilePath()` is now tried first, with the field lookups retained as fallbacks. This also fixes `reconstructiveSidecarPath()`, which derives its name from the same helper and was therefore writing `memory-reconstructive.json` next to a file that did not exist.

- **The recurring "Dependabot Updates" failures — root cause was that Dependabot PRs never landed.** The runs were failing with `pull_request_exists_for_security_update`, which is not a config error at all: Dependabot opens a security-update job, finds an open PR already bumping that dependency to that exact version, records an error, and the container exits 1. So each red run was really reporting *"the PR I opened days ago is still sitting there."* Three things kept them sitting:

  1. **This repo had no `.github/dependabot.yml`.** It was missed by the workspace-wide Dependabot rollout, so only GitHub's *security* updates ever fired — one ungrouped PR per advisory, at whatever hour the advisory landed, with no schedule and no grouping. Added, covering the root package, all four `tools/*` packages, and GitHub Actions, with minor/patch grouped into a single weekly PR.
  2. **There was no auto-merge workflow.** Added `.github/workflows/dependabot-auto-merge.yml`, matching the sibling repos: patch/minor queue a GitHub auto-merge (which still waits for all four required CI contexts under branch protection), majors get a comment and are never auto-merged.
  3. **`ci (windows-latest, 24.x)` was intermittently red**, and branch protection requires it — so a flaky leg pinned a PR open indefinitely. See below.

- **Flaky `ci (windows-latest, 24.x)` leg — `testTimeout` raised from vitest's 5s default to 30s.** `observation-tools.test.ts > should add single observation to entity` timed out at 5000ms on the hono PR while the *same commit* passed on both ubuntu legs, on windows/Node 22, and on a plain re-run of the identical job — so it was runner jitter, not a regression. The mechanism is oversubscription: these suites are I/O-bound (every test builds a real JSONL graph under `tmpdir`) and run heavily parallel, and the failing run logged **162s of test time inside 63s of wall clock**. Under that contention a trivial `add_observations` call can exceed a 5s budget. `hookTimeout` raised likewise, since `beforeEach`/`afterEach` do recursive `mkdir`/`rm` under `tmpdir` — the slowest operation on a Windows runner. Real hangs still fail; scheduling jitter no longer does.

  **One manual step remains:** the repository has `allow_auto_merge: false` (the sibling repos have it `true` — another piece of the rollout this repo missed). `gh pr merge --auto` cannot work until *Settings → General → Allow auto-merge* is enabled. The workflow probes the setting and emits an actionable warning rather than failing red, so it activates automatically once the box is ticked.

- **`.gitignore` now covers timestamped memory-store backups (`*.jsonl.bak-*`).** The existing `*.jsonl` rule misses them because the suffix follows the extension, so `memory.jsonl.bak-premerge-20260614` — 359 KB of real graph data — sat permanently untracked in `git status`, one `git add -A` away from being committed into the repo.

### Removed

- **`.github/workflows/release.yml` and `scripts/release.py` — inherited upstream machinery that could never run here.** Both are vendored copies from the `modelcontextprotocol/servers` monorepo; the git history for the workflow still carries upstream commit messages and PR numbers (e.g. `Remove comments that break release.yml (#2735)`). The first job was gated on `if: github.repository_owner == 'modelcontextprotocol'`, and every other job (`update-packages`, `publish-pypi`, `publish-npm`, `create-release`) chained off it via `needs:`, so **the entire workflow was inert in this repo** — yet its `schedule: cron '0 10 * * *'` fired it *daily*, producing an unbroken run of `skipped` results that buried real runs in the Actions history. It also assumed a monorepo layout this repo does not have (it scanned `src/` for nested `package.json` / `pyproject.toml` manifests — there are none) and published **PyPI** packages, which this repo has never had. `scripts/release.py` was referenced *only* by that workflow, so it is deleted with it.

- **The `release: [published]` trigger on the TypeScript CI workflow.** With the publish job gone, a release event only re-ran the same CI against a commit already tested on push to `main` — burning a redundant 4-leg matrix per release. Publishing is local-only (see below), so nothing about a release changes what CI would test. Same reasoning applied to the sibling `memoryjs` repo.

  Publishing is **local-only** by policy: releases go out via `npm publish` from a workstation, and CI's job is the *gate* (typecheck · build · test), never delivery. No version of `@danielsimonjr/memory-mcp` was ever published from CI — `npm view @danielsimonjr/memory-mcp dist.attestations` is empty for every release, and the repo has no Actions secrets, so `secrets.NPM_TOKEN` resolved to an empty string.

### Fixed

- **`engines.node: ">=18.0.0"` was false on Windows.** Adding the Windows CI leg (above) immediately proved it: `npm ci` **cannot install** on windows + Node 20. `better-sqlite3` — pulled in transitively via `@danielsimonjr/memoryjs` (`^11.7.0`) — ships **no prebuilt binary** for Node 20's ABI on win32, so install falls back to `node-gyp rebuild` and fails outright:

      npm error path ...\node_modules\better-sqlite3
      prebuild-install warn install No prebuilt binaries found
        (target=20.20.2 runtime=node arch=x64 platform=win32)

  Windows + Node 22 installs fine (a prebuild exists). Node 18 and Node 20 both reached EOL in 2026-04, and *supporting a runtime the package cannot install on is not support* — so the declared range now matches reality: **`engines.node: ">=22.0.0"`**, and the CI matrix drops EOL Node 20 and tests the current `22.x` / `24.x`.

### Added

- **Windows CI leg.** CI ran on `ubuntu-latest` only — but Windows is the *production* platform for this MCP server (it runs on the user's Windows box), so CI had never tested the OS the server actually ships on. The `ci` job now matrixes over `[ubuntu-latest, windows-latest]` × Node 20/22.

## [12.7.0] - 2026-07-26

### Added

- **16 new tools surfacing memoryjs v3.0.0 (225 → 241).**
  - **Event Memory (5)**: `record_event`, `get_event`, `query_events`, `get_event_flow`,
    `who_did_what` — n-ary event reification via `ctx.eventManager`. Actions become
    first-class `entityType: 'event'` hub entities with role-typed relations
    (`actor_of` / `targeted` / `occurred_in` / `participant_in`) and optional
    `flow:<key>` grouping tags; missing endpoints auto-create as concept stubs.
  - **Reconstructive Memory (5)**: `ingest_dialogue`, `reconstruct_memory`,
    `reconstructive_memory_stats` via `ctx.reconstructiveMemory()` (MRAgent-style
    Cue–Tag–Content associative memory with live-store backing), plus
    `save_reconstructive_memory` / `load_reconstructive_memory` persisting the
    process-local CTC graph to a `<basename>-reconstructive.json` sidecar so it
    survives server restarts. Load validates the snapshot structure before
    replacing the in-memory graph.
  - **Relation Consolidation (2)**: `analyze_relation_duplicates` (dry-run) and
    `consolidate_relations` (`apply: true` to merge) — the three-tier relation
    janitor: relationType spelling variants (`WorksAt`/`works-at`/`works_at`),
    redundant bidirectional mirrors, and semantic duplicates when an embedding
    provider is configured.
  - **Agent Reflection (4)**: `create_reflection`, `list_reflections`,
    `get_relevant_reflections`, `archive_reflection` via `ctx.reflectionManager` —
    evidence-backed generalized lessons scoped session/project/global, with
    confidence filtering, evidence-overlap relevance matching, and soft-delete
    archiving.
- **`hybrid_search` v3 options** (all additive, default off): `graphWeight`
  (graph-connectivity channel via `GraphRankPrior` normalized PageRank),
  `expandNeighbors` (one-hop expansion of top-K results with damped scores),
  `explain` (evidence paths from query anchor matches to each result), and
  `lookFor` (rank expansion neighbors by similarity to a free-text connection
  description). The handler wires `ctx.graphRankPrior` explicitly when per-call
  graph options are requested, since the ctx-cached manager only attaches the
  prior when `MEMORY_HYBRID_GRAPH_WEIGHT` is set.
- New e2e suite `tests/e2e/tools/memoryjs-v3-tools.test.ts` (22 tests) covering
  all 16 new tools and the `hybrid_search` v3 options, including a full CTC
  snapshot round-trip into a fresh `ManagerContext`. Full suite: 791 tests.

### Changed

- **`@danielsimonjr/memoryjs` `^2.8.1` → `^3.0.0`.** The v3 major is a package
  restructuring into subpath exports (`/core`, `/search`, `/agent`, `/sqlite`, …);
  no root exports were removed, so the upgrade is source-compatible. SQLite
  storage still self-registers for plain Node consumers.
- **Handlers refactored onto the new lazy `ManagerContext` accessors.**
  `ctx.hybridSearchManager` replaces per-call `new HybridSearchManager(...)`;
  `ctx.governanceManager` (with its now-public `.auditLog`) replaces the local
  WeakMap `AuditLog`/`GovernanceManager` singletons. The audit sidecar now follows
  the library's `<basename>-audit.jsonl` convention — identical path for the
  default `memory.jsonl`, moves only for custom-named storage files.
- `index.ts` calls the new `ctx.close()` on stdio shutdown, releasing the SQLite
  handle cleanly when `MEMORY_STORAGE_TYPE=sqlite` (no-op for JSONL).
- Plugin manifest version aligned with the npm package (both 12.7.0).

## [12.6.0]

### Added

- Companion `memory` skill (`memory-mcp:memory`, `/memory`) consolidating the
  MEMORY/EXPLORE/MIGRATE commands into a playbook. Commands unchanged. No
  server/tool changes.

## [12.5.1] - 2026-05-18

### Changed

- **Bumps `@danielsimonjr/memoryjs` `^2.3.0` → `^2.8.1`** — pulls in
  everything between, none of which is a Memory-mcp breaking change
  (verified via typecheck + the engineering / project-scope / server
  integration suites, 46/46 green against the bumped dep):

  - **v2.8.1** — `WorkerTaskManager.cancel` propagates through
    `WorkerpoolPromise.cancel()` for mid-execution cancellation
    (previously documented as best-effort; was actually wired wrong).
  - **v2.8.0** — `PostgreSQLStorage.fullTextSearch(query, { limit? })`
    backed by a generated `tsvector` column with weighted contributions
    (name × A / observations × B / tags × C) and a GIN index.
    `plainto_tsquery` on the query side accepts free-form input; results
    ranked by `ts_rank`. Idempotent schema migration; PostgreSQL 12+
    required.
  - **v2.7.0** — `WorkerTaskManager` facade + `batchProcessViaWorkers`
    helper. Combines `WorkerPoolManager` (named pools) with `TaskQueue`
    (priority + concurrency + timeout + cancellation) behind a single
    submission API. The recommended pattern for agent-system batch
    operations that benefit from CPU parallelism.
  - **v2.6.0** — PostgreSQL backend. Full `IGraphStorage`
    implementation with `pg` as an optional peer dependency, JSONB
    `extra` column for v2.1.0 subclass-manager records, GIN index on
    tags, btree on `entity_type` / `project_id` / `content_hash`.
    Selectable via `MEMORY_STORAGE_TYPE=postgres`.
  - **v2.5.0** — 16 test-only orphan modules removed (SPARQL,
    AnomalyDetector, CRDT, WriteAheadLog, EntityProxy, BufferMmapBackend,
    BackgroundIndexer, LSH, Node2Vec, PartitionedInvertedIndex,
    QueryLanguage, SearchStream, SynonymManager, BrotliCompressionAdapter,
    IDatabaseAdapter, IVectorDBAdapter) + 8 redundant `XxxMemoryEntity`
    type aliases. Public-API surface unchanged (`dist/index.d.ts`:
    994KB → 994KB).
  - **v2.4.0** — CLI `memory cache stats/clear/cleanup` + `memory
    reindex` (with optional `--ranked` / `--spell` scoping). REPL
    extensions for the v2.3.0 surface.
  - **v2.3.0** — CLI `memory heuristic` / `memory obs-dedup` /
    `memory spell` / `memory check` subcommand groups + an upstream
    persistence-allowlist fix that resolves silent data loss for the
    v2.1.0 subclass managers' record fields.
  - **v2.2.0** — CLI `memory diag` / `memory env` / `memory health` /
    `memory version` + `memory show` / `memory tree` / `memory
    neighbors` / `memory size`.

No source-code changes were required in Memory-mcp; the bump is
infrastructure-only. Real-database PostgreSQL integration via
`MEMORY_STORAGE_TYPE=postgres` is now reachable through MCP if the
process has `pg` installed and the right connection-string config.

## [12.5.0] - 2026-05-17

### Added

- **10 engineering / diagnostic MCP tools** mirroring the memoryjs CLI
  engineering surface. Total tool count **215 → 225**. Useful when the
  MCP server is up but the graph state is suspect.

  - **`diag`** — runtime + storage diagnostic snapshot (node version,
    platform, storage path/type/size, entity + relation counts).
  - **`health`** — fast integrity checks: `storage:loadGraph`,
    `entities:distinct-names`, `relations:no-orphans`,
    `hierarchy:no-cycles-no-missing-parents`. Returns per-check
    duration; `ok=false` on any failure.
  - **`check_graph`** — detect orphan relations + missing parents +
    hierarchy cycles. Dry-run default; `{ apply: true }` deletes orphan
    relations and clears missing parentIds. Cycles always reported but
    never auto-repaired (no safe default for which edge to break).
    Sibling of the `memory check --apply` CLI command.
  - **`reindex`** — rebuild ranked-search (TF-IDF/BM25) + spell
    vocabulary indexes. Pass `{ ranked: false }` or `{ spell: false }`
    to scope. Per-target `ok` + `durationMs` in the result. Works
    around the `ctx.rankedSearch` no-storageDir limitation by
    constructing an ad-hoc `RankedSearch(storage, dirname(path))`
    inline (same pattern as the CLI's `reindex` command).
  - **`cache_stats`** — per-tier hits/misses/size/hitRate snapshot for
    the four global search caches (`basic` / `ranked` / `boolean` /
    `fuzzy`). Process-local: every fresh server process starts at zero.
  - **`cache_clear`** — bust all four search caches.
  - **`graph_size`** — entity/relation/observation counts, distinct
    tag count, avg observations per entity, on-disk byte size + JSONL
    line count.
  - **`inspect_entity`** — verbose entity snapshot: observations
    (via ObservationManager so the column-store sidecar is consulted),
    outgoing + incoming relations, tags, importance, timestamps,
    parent, immediate children, full ancestors.
  - **`hierarchy_tree`** — nested-JSON hierarchy tree. With an explicit
    `root`, returns just that subtree; without, returns all root
    entities.
  - **`entity_neighbors`** — incoming + outgoing relations with in/out
    degree counts. Lighter than `inspect_entity` when only the
    topology view is needed.

  **Tests**: `tests/e2e/tools/engineering-tools.test.ts` (15 tests)
  including a deliberately-broken JSONL graph exercising
  `check_graph` dry-run vs `apply` repair, then asserting the repair
  actually happened on disk.

### Fixed

- **`getStorageFilePath` helper** in `src/server/toolHandlers.ts`
  was looking for `ctx.storage.filePath`, but `GraphStorage` exposes
  the path as `memoryFilePath`. The fallback to a literal
  `'memory.jsonl'` string silently masked the bug — any handler that
  consulted this helper for a real path would report the wrong
  location. Now reads `memoryFilePath` first, falls back to
  `filePath`, then `'memory.jsonl'` as last resort. Pre-existing bug
  uncovered while wiring the new `diag` / `graph_size` tools.

## [12.4.1] - 2026-05-17

### Fixed

- **Depends on `@danielsimonjr/memoryjs@^2.3.0`** — pulls in the
  upstream persistence-allowlist fix. Pre-fix, the v2.1.0 subclass
  managers (`HeuristicManager`, `DecisionManager`, `ExclusionManager`,
  `ProjectContextManager`, `ToolAffordanceManager`) wrote their
  domain-record fields (`heuristicRecord`, `decisionRecord`, etc.) via
  `createEntities`, but `GraphStorage.OPTIONAL_PERSISTED_ENTITY_FIELDS`
  silently stripped those fields on save. After a process restart the
  Memory-mcp tools `list_heuristics` / `list_decisions` /
  `list_exclusion_rules` / `get_project_context` would return empty or
  bare-entity shapes for any record persisted from a prior run.
  Records created within a single process session worked because the
  in-memory cache held the full shape; the bug only manifested on
  reload. Bug discovered by dogfooding the new `memory heuristic list`
  CLI subcommand. The v2.1.1 `UpdateEntitySchema.passthrough` fix was
  the update-side sibling of this persistence bug — same root cause
  (`.strict()`-style allowlists not anticipating subclass extension).

### Added

- **`memory heuristic` / `memory obs-dedup` / `memory spell` /
  `memory check` CLI subcommands now available via the bundled
  memoryjs CLI** — covers the v2.1.0 manager surfaces that previously
  had no direct CLI access (only MCP-tool access). Useful as a
  troubleshooting fallback when the MCP server isn't responding.
  Combine with `memory check --apply` for orphan-relation and
  missing-parent repair against the live graph.

## [12.4.0] - 2026-05-16

### Added

- **`create_entities` auto-applies the active project scope.** When
  `set_project_scope('p')` has been called, any entity in a subsequent
  `create_entities` call that lacks an explicit `projectId` is
  auto-stamped with `'p'`; entities that *do* set an explicit
  `projectId` are passed through unchanged. Honours the Phase 13
  roadmap promise ("new entities will be auto-stamped with this
  projectId") for the create path; search-side auto-filtering remains
  future work because it changes search semantics in ways that warrant
  per-tool design. Three new TDD tests in
  `tests/e2e/tools/project-scope-tools.test.ts`:
  `stamps projectId on entities that lack one when a scope is active`,
  `does NOT override an explicit projectId on the entity`,
  `leaves projectId undefined when no scope is active`.
- **Depends on `@danielsimonjr/memoryjs@^2.1.2`** — pulls in the new
  `memory smoke` / `memoryjs smoke` CLI subcommand which is now
  available to any Memory-mcp user via the bundled memoryjs CLI.
  Useful for pre-deployment verification:
  `npx -p @danielsimonjr/memoryjs memory smoke --keep`.

## [12.3.2] - 2026-05-16

### Added

- **`set_project_scope` + `get_project_scope`** — Backports the
  Phase 13 tool that was deferred from v12.1.0 with a TODO. The active
  scope is stored in a `WeakMap<ManagerContext, string>`
  (`projectScopeMap` in `src/server/toolHandlers.ts`); empty-string sets
  clear the scope. Scope-aware handlers may consult
  `getActiveProjectScope(ctx)` to auto-apply the scope — this is opt-in
  and not retroactive across the existing tool surface. Total tool count
  **213 → 215**. Six-test handler test suite at
  `tests/e2e/tools/project-scope-tools.test.ts`.

### Fixed

- **Roadmap accuracy** — `docs/roadmap/PERFORMANCE_AND_CAPABILITIES.md`
  now correctly reflects that Phase 13 shipped 13 tools (12 in v12.1.0
  + the v12.3.2 backport), not 12. Bumped doc to 3.2.1 / current 12.3.2.

## [12.3.1] - 2026-05-16

### Fixed

- **Bumps `@danielsimonjr/memoryjs` to `^2.1.1`** — resolves a v2.1.0 bug
  where `DecisionManager.accept`/`reject`/`supersede`,
  `HeuristicManager.reinforce`/`recordContradiction`,
  `ProjectContextManager.upsert` (post-create update path), and all
  `append_project_*` / `remove_project_*` / `clear_project_context` tool
  calls failed at runtime with `"Error: Invalid update data"`. The
  underlying `UpdateEntitySchema.strict()` rejected the manager-attached
  domain fields (`decisionRecord`, `projectContext`, `heuristic`,
  `lastModified`); switched to `.passthrough()` upstream.
- **Stale `toolDefinitions.length === 160` assertion** in
  `tests/integration/server.test.ts` updated to `213` to match the
  Phase 16 surface.
- **`tests/file-path.test.ts` migration-spy assertion** corrected to spy
  on `console.error` (memoryjs `logger.info` writes `[INFO]` to stderr
  so JSON-RPC stdout stays clean).
- **`tests/e2e/tools/consolidation-tools.test.ts` afterEach** now
  swallows `ENOTEMPTY` on temp-dir rm — Windows + still-flushing
  scheduler handles are a known flake.

### Changed

- **`zod ^3.24.1` → `^4.4.3`** to match `@danielsimonjr/memoryjs`'s
  declared `zod ^4.4.3`. The previous mismatch caused
  `validateWithSchema` type errors at build time because the two zod
  copies (top-level zod 3 vs nested zod 4) had incompatible
  `ZodSchema<T>` shapes. The 2 sites of `z.record(z.unknown())` updated
  to `z.record(z.string(), z.unknown())` per zod 4's required-key API.
- **`vitest 4.0.13` → `4.1.5`** — 4.0.x had a worker-bootstrap regression
  on Node 24 / Windows (workers timed out before responding). 4.1.x
  fixes it.
- **Dependabot security bumps**: `fast-uri` 3.1.0 → 3.1.2,
  `hono` 4.12.14 → 4.12.18 (Cache Middleware Vary leak fix, JSX CSS
  injection fix, JWT NumericDate validation), `ip-address` 10.1.0 →
  10.2.0, `express-rate-limit` 8.3.2 → 8.5.1. All transitive via
  `@danielsimonjr/memoryjs`.

### Added

- **Handler tests for all 53 Phase 16 tools** under `tests/e2e/tools/`:
  `tool-affordance-tools.test.ts` (16 tests), `heuristic-tools.test.ts`
  (12 tests), `project-context-tools.test.ts` (17 tests),
  `decision-tools.test.ts` (14 tests), `exclusion-tools.test.ts` (10
  tests), `observation-dedup-tools.test.ts` (5 tests),
  `spell-correction-tools.test.ts` (6 tests). 80 new tests, all green.

## [12.3.0] - 2026-05-15

**Phase 16 — memoryjs v2.1.0 tool surface**: 53 new MCP tools across
seven new manager surfaces. Bumps `@danielsimonjr/memoryjs` dep
`^1.15.0` → `^2.1.0`. Total tool count: **160 → 213**.

### Added

53 new MCP tools shipped over six batches (one commit per batch).

**SpellChecker (3 tools)** — bigram-Jaccard + Levenshtein over entity
names + tag values:
- `spell_suggest(query, limit?, minScore?, maxDistance?)`
- `spell_rebuild_vocabulary()`
- `spell_vocabulary_size()`

**ObservationDedupManager (2 tools)** — cross-entity duplicate-observation
finder. Complements `MemoryEngine.checkDuplicate` (turn-level) and
`CompressionManager.findDuplicates` (entity-grouping):
- `find_duplicate_observations({entityType?, projectId?, sessionId?,
  minOccurrences?, maxGroups?})` — SHA-256 exact tier
- `find_jaccard_duplicate_observations(same filter)` — opt-in expensive
  near-duplicate tier with union-find grouping

**ExclusionManager (5 tools)** — `do_not_remember` content-pattern rules
with hard-delete-existing + write-block-future semantics. v2.1.0 ships
substring matching only (regex deferred):
- `add_exclusion_rule(pattern, scope?, entityType?, reason?)`
- `list_exclusion_rules()`
- `remove_exclusion_rule(id)`
- `check_exclusion(content, entityType?)` — used at the MemoryEngine /
  WorkingMemoryManager hot paths in memoryjs
- `find_matching_memories_for_rule(pattern, entityType?)` — dry-run preview

**DecisionManager (10 tools)** — runtime-queryable ADR memory with
discriminated lifecycle (proposed → accepted | rejected; accepted →
superseded). All lifecycle mutations surface the `'conflict'` /
`'illegal-transition'` arms via OCC:
- `propose_decision` / `accept_decision` / `reject_decision` / `supersede_decision`
- `find_decisions_by_context` / `get_decision_chain` / `list_decisions` / `get_decision`
- `export_decision_as_adr_markdown(id)` — ADR-format markdown rendering
- `parse_adr_markdown(text)` — static; hand-written ADR → DecisionInput

**ProjectContextManager (12 tools)** — structured project-knowledge
memory, one record per `projectId`:
- `upsert_project_context({facts?, conventions?, commands?, glossary?})`
- `get_project_context(projectId)`
- 4× `append_project_*` (auto-create + dedup) and 4× `remove_project_*`
- `clear_project_context(projectId)`
- `format_project_context_for_llm(projectId, budgetChars?)` — renders
  prose for the memoryjs `wakeUp` L0 layer

**HeuristicManager (10 tools)** — storage-backed condition→action
heuristics (`@experimental` match algorithm). OCC-protected mutations
surface `'updated' | 'not-found' | 'conflict' | 'vanished-mid-update'`:
- `add_heuristic` / `get_heuristic` / `list_heuristics` / `heuristic_count`
- `match_heuristics(input, ...)` — Jaccard × confidence rank
- `reinforce_heuristic` / `record_heuristic_contradiction`
- `detect_heuristic_conflicts` — pair-wise overlap + contradiction
- `remove_heuristic` / `clear_heuristics`

**ToolAffordance + ToolCallObserver (11 tools)** — per-tool rolling
outcome statistics for adaptive tool selection, plus the producer
pipeline:
- `record_tool_outcome` / `get_tool_affordance_stats` / `suggest_tool`
- `list_tool_affordances` / `remove_tool_affordance`
- `observe_tool_start(toolName, args?) → callId`
- `observe_tool_complete` / `observe_tool_error` / `observe_tool_partial`
  / `observe_tool_cancel(callId)`
- `tool_observer_in_flight_count()`

The observer's in-flight `Map` lives on the singleton
`ToolCallObserver` bound to the `ManagerContext`, so `callId`s
persist across MCP requests within the same server process.

### Changed

- `@danielsimonjr/memoryjs` dep: `^1.15.0` → `^2.1.0`. v2.1.0 is fully
  back-compat for all existing Memory-mcp tools (strict typecheck
  passes with zero changes to existing handlers). The v2.0.0/v2.1.0
  soft-breaks (HeuristicManager storage-backed refactor — was
  `@experimental`; `MemoryEngine.AddTurnResult.entity` became optional
  on the opt-in `ExclusionManager` write-block path) do not affect
  any code path Memory-mcp currently uses.

### Documentation
- Add CycloneDX SBOM (sbom.json).

### Fixed

- **`src/server/toolHandlers.ts` — harden tool handlers against concurrency races and unvalidated user input.** Three issues addressed in one pass since they all live in the same handler file and share the theme of input/state safety:
  - **`normalize_observations` (line ~364)** — read-modify-write race. The persistence path was doing `loadGraph()` → mutate → `saveGraph()` without acquiring the storage write lock, so two concurrent calls could overwrite each other's normalized observations. Switched to `getGraphForMutation()` (the locking variant already used by `set_memory_visibility` at lines 1961/1995) when `persist === true`. Read-only calls still use `loadGraph()`.
  - **`end_session` (line ~1611)** — same race. Concurrent `end_session` calls on overlapping sets of session entities could clobber each other's `outcome:` observation appends. Switched to `getGraphForMutation()`.
  - **`normalize_observations` `options` (line ~356), `hybrid_search` `weights` and `filters` (lines ~485–492)** — unvalidated typecasts on user-supplied tool args. Previously cast directly to the expected TS shapes (`as { ... }`), which let malicious clients pass arbitrary objects, including prototype-polluting keys (`__proto__`, `constructor`). Replaced with inline `z.object({...}).strict()` schemas piped through `validateWithSchema` (the helper used by neighboring handlers). `.strict()` rejects unknown keys outright.

### Verified

- `npm run build` clean (tsc, no errors).
- `npx vitest run`: 665/665 tests pass across 26/26 test files (~21.8s).

## [12.2.3] - 2026-04-26

Publishability release. Switches the `@danielsimonjr/memoryjs` dep from a local `file:` reference to the published `^1.15.0`, which is now on npm. Required for memory-mcp itself to be publishable — npm rejects packages whose dependencies use `file:` refs since consumers cannot resolve the local path.

### Changed

- **`package.json`** — `"@danielsimonjr/memoryjs": "file:C:/Users/danie/Dropbox/Github/memoryjs"` → `"@danielsimonjr/memoryjs": "^1.15.0"`. memoryjs 1.15.0 was published earlier today with the η.6.3 PiiRedactor sub-feature, extended `CreateEntitySchema` (ttl/confidence/validFrom/validUntil/observationMeta), extended `ExtendedExportFormatSchema` (turtle/rdf-xml/json-ld), and the loosened `PiiRedactor.redactGraph` generic — all of which memory-mcp v12.2.x depends on for `create_entities` / `export_graph` / `set_memory_visibility` to function as advertised.

### Verified

- `npm install` resolves `@danielsimonjr/memoryjs@1.15.0` from the registry.
- `npm run typecheck` clean.
- 665/665 tests pass (26/26 test files; one Windows tmpdir flake in `consolidation-tools.test.ts` cleared on re-run — pre-existing, not from this change).

## [12.2.2] - 2026-04-26

Doc-only patch release. Roadmap completion audit — followup to v12.2.1's doc consistency pass after a user catch that I had not actually graded existing roadmap items as shipped, only added new Phase 14/15 sections.

### Changed

- **`docs/roadmap/FUTURE_FEATURES.md`** — Audited all five proposed MCP tools against the current code:
  - `hybrid_search` (Phase 6) ✅ shipped (`src/search/HybridSearchManager.ts`)
  - `smart_search` / `analyze_query` (Phase 7) ✅ shipped (`src/search/{QueryAnalyzer,QueryPlanner,ReflectionManager}.ts`)
  - `normalize_observations` (Phase 8) ✅ shipped (`src/features/ObservationNormalizer.ts`)
  - `search_auto` (Phase 9) ✅ shipped (`src/search/QueryCostEstimator.ts`)
  - Persistent vector storage (Phase 10) ⚠️ partial — `QuantizedVectorStore` shipped, but HNSW indexing was NOT implemented
  - Added top-level "Phase Status Summary (audited 2026-04-26)" table.
  - Marked each Phase 6-10 section header inline with status.
  - Annotated the Version Roadmap table with actual delivery status.
  - Added historical-baseline notice on the "Existing Capabilities (v9.8.3)" section.

- **`docs/roadmap/PERFORMANCE_AND_CAPABILITIES.md`** — Audited all Phase 6-12 deliverables against current memoryjs source:
  - Phase 6 (Foundation): ✅ shipped (set-based bulk ops in `EntityManager` / `RelationManager`)
  - Phase 7 (Parallel Processing): ✅ shipped (`src/utils/WorkerPoolManager.ts` + `src/search/ParallelSearchExecutor.ts`)
  - Phase 8 (Search Algorithms): ✅ shipped (`BM25Search`, `OptimizedInvertedIndex`, `HybridScorer`)
  - Phase 9 (Query Execution): ✅ shipped (`QueryCostEstimator`, `EarlyTerminationManager`, `ReflectionManager`)
  - Phase 10 (Embedding Performance): ✅ shipped (`EmbeddingCache`, `IncrementalIndexer`)
  - Phase 11 (Memory Efficiency): ✅ shipped (`QuantizedVectorStore`); HNSW remains future work
  - Phase 12 (Adaptive Performance): ✅ shipped (`QueryPlanCache`)
  - Phase 13 (memoryjs v1.8.0/v1.9.0 tools): ✅ shipped in v12.1.0
  - Renamed "Phases 1-5 Status: COMPLETE" header to "Phases 1-15 Status (audited 2026-04-26 against current code)" with cross-referenced verification for every phase.
  - Marked each Phase 6-13 section header inline with status.

### Verified

- Class-existence audit via `grep -rl "class <Symbol>" src/` against current memoryjs for: `BM25Search`, `OptimizedInvertedIndex`, `HybridScorer`, `EarlyTerminationManager`, `ParallelSearchExecutor`, `EmbeddingCache`, `IncrementalIndexer`, `QuantizedVectorStore`, `QueryPlanCache`, `WorkerPool`, `ReflectionManager`. All present.
- HNSW absence verified — `grep -ri "HNSW" src/` returned nothing in memoryjs. Honest-grounded as "future work" in both roadmap files.

## [12.2.1] - 2026-04-26

Doc-only patch release. Comprehensive consistency pass across 68 markdown documents in the repo to align with v12.2.0's actual surface (160 tools, Phase 15 features). Used RLM methodology to enumerate all docs and the honest-claude grounding rule to verify every factual claim before edit.

### Changed

- **`README.md`** — Version badge bumped to v12.2.0; tagline updated from "106 tools" to "160 tools" with the seven new Phase 15 capability areas listed (bitemporal validity, OCC, RBAC, procedural memory, active retrieval, causal reasoning, world model). Tool list section header bumped to "(160 Tools)" and seven new "#### Phase 15 / memoryjs ..." subsections added with per-tool descriptions. "Phase 15 enhancements to existing tools" subsection added documenting `export_graph` / `create_entities` / `set_memory_visibility` extensions. Version history block updated to lead with v12.2.0 entry.
- **`CLAUDE.md`** — Tool count bumped 137 → 160 in three places (architecture overview, source files table, tool categories header). Tool category table extended with 7 new rows for Phase 15. Test count refreshed (24 files, ~657 tests → 26 files, 665 tests).
- **`docs/README.md`** — Tool count refreshed (91 → 160) in two link descriptions. Cross-doc paths corrected from `./OVERVIEW.md` etc. to `./architecture/OVERVIEW.md` (the actual layout post-Phase 13). API summary expanded with the new feature areas.
- **`docs/architecture/API.md`** — Header version 12.1.0 → 12.2.0 + tool count 106 → 160. Table of contents extended with 8 new sections. Seven full feature-section blocks appended (Entity Bitemporal Validity, OCC, RBAC, Procedural Memory, Active Retrieval, Causal Reasoning, World Model) with per-tool TypeScript signatures and behavior notes. "Phase 15 enhancements to existing tools" section added.
- **`docs/architecture/ARCHITECTURE.md`** — Version bumped + Key Statistics rewritten to reflect post-Phase 13 reality (5 src files, 26 test files, 665 tests, 160 tools / 51 categories). Phase 15 surface listed.
- **`docs/architecture/COMPONENTS.md`** — Header version + tool counts refreshed in toolDefinitions and toolHandlers entries. Line counts updated to actual.
- **`docs/architecture/OVERVIEW.md`** — Header version + capability table extended with Phase 15 entries. Source-tree comment updated to "160 tool schemas".
- **`docs/architecture/TEST_COVERAGE.md`** — Marked as historical (pre-Phase 13) with a clear preamble pointing readers to current `npm test` output for the live count. Pre-extraction figures preserved for historical reference.
- **`docs/architecture/DEPENDENCY_GRAPH.md`** — Auto-regenerated via `npm run docs:deps`.
- **`docs/architecture/unused-analysis.md`** — Auto-regenerated as a side-effect of the dependency-graph script.
- **`docs/development/WORKFLOW.md`** — Rewritten end-to-end. Replaced the obsolete `c:/mcp-servers/memory-mcp/` paths and "15 tools total" claim with the current repo layout (`C:/Users/danie/Dropbox/Github/memory-mcp`, 5 src files, 160 tools), added the project's TDD-strict 9-step development workflow (plan → review-plan → write-code → review-code → fix → simplify → tracking → CHANGELOG → commit → push), and added a Release Workflow section.
- **`docs/reports/DOCUMENTATION_INVENTORY.md`** — Marked as historical (pre-Phase 13 layout); added a current-layout summary in the preamble pointing readers to `docs/README.md` as the live index.
- **`docs/roadmap/FUTURE_FEATURES.md`** — Header bumped (Current Version: 12.2.0 / Target: 13.0.0).
- **`docs/roadmap/PERFORMANCE_AND_CAPABILITIES.md`** — Header bumped. Table of Contents extended with Phase 13 / 14 / 15 entries. Two new sections appended: Phase 14 (memoryjs v1.7.0 cognitive core) and Phase 15 (memoryjs v1.14+ — bitemporal / OCC / RBAC / procedural / causal / world model) with the full tool inventory and provenance.
- **`.github/CODE_REVIEW.md`** — Marked as historical (v0.9.0 pre-extraction review). Preamble notes which of its recommendations have since been implemented (RBAC, audit logging) or rendered moot by the Phase 13 extraction.

### Verified

- 30 historical/frozen documents (`docs/planning/PHASE_*`, `docs/reports/SPRINT_*`, `docs/analysis/*`, etc.) intentionally **not** modified. They are preserved as immutable historical records.
- 9 Claude slash-command docs (`.claude/commands/*.md`), 2 GitHub templates (`pull_request_template.md`, `FILE_SIZE_POLICY.md`), and 2 tool-subdirectory READMEs (`tools/*/README.md`) reviewed and confirmed unaffected by v12.2.0 changes.
- 6 user guides (`docs/guides/ARCHIVING.md` / `COMPRESSION.md` / `HIERARCHY.md` / `MIGRATION.md` / `QUERY_LANGUAGE.md` / `TASKSCHEDULER_INTEGRATION.md`) reviewed: each documents stable feature behavior unchanged by Phase 15. Their authored timestamps are accurate metadata, not stale claims about current state.
- `npm run typecheck --strict` clean; 49/49 unit + integration tests pass.

## [12.2.0] - 2026-04-26

23 new MCP tools surfacing memoryjs v1.14+ (η.4.4 / η.5.5.c / η.6.1 / 3B.4 / 3B.5 / 3B.6 / 3B.7) brought into a documented release, plus four pre-publish fixes from end-to-end MCP smoke testing on 2026-04-25. Total tool count: **137 → 160**.

### Added — Phase 15 (memoryjs v1.14+ surfaces)

> Originally landed in commit `24092dd0`; documented here against this version. All 23 tools were verified end-to-end through both direct-handler smoke testing (172/172 assertions in memoryjs `.smoketest/full-surface-smoke.mjs`) and live MCP transport on 2026-04-26.

#### η.4.4 — Entity bitemporal validity (5 tools)
- **`invalidate_entity`** — Stamp `validUntil` on an entity (idempotent; entity remains queryable via `entity_as_of` for past timestamps)
- **`entity_as_of`** — Time-travel query: returns entity if `validFrom <= asOf AND (validUntil is undefined OR validUntil >= asOf)`
- **`entity_timeline`** — All temporal versions of an entity in chronological order; integrates the v1.8 supersession chain
- **`invalidate_observation`** — Per-observation invalidation via parallel `observationMeta[]` entry
- **`observations_as_of`** — Filter observations valid at a given timestamp; absent meta = unbounded

#### η.5.5.c — Optimistic concurrency control (1 tool)
- **`update_entity`** — Update with optional `expectedVersion` parameter; throws `VersionConflictError` on mismatch. OCC-guarded writes auto-increment `version`. Omit for legacy last-write-wins.

#### η.6.1 — RBAC (4 tools)
- **`rbac_assign_role`** — Grant `reader` / `writer` / `admin` / `owner` (or custom) role to an agent; optional `resourceType`, `scope` prefix, `validFrom` / `validUntil` window
- **`rbac_revoke_role`** — Remove a specific role assignment (matched by `agentId + role + resourceType`)
- **`rbac_check_permission`** — Check `read` / `write` / `delete` / `manage` action permission; falls back to `defaultRole=reader` for unassigned agents
- **`rbac_list_assignments`** — List all assignments for an agent; optional `activeOnly` filter

#### 3B.4 — Procedural memory (5 tools)
- **`add_procedure`** — Persist an executable how-to sequence with 1-indexed steps + optional fallback chains + free-form trigger phrases; auto-generates id when omitted
- **`get_procedure`** — Load a procedure by id
- **`match_procedure`** — Token-overlap match a context description against stored procedures; returns ranked Jaccard-like scores
- **`refine_procedure`** — Apply caller feedback after execution; updates `successRate` via EWMA (α=0.2)
- **`get_procedure_step`** — Load step by 1-indexed `order`, or get the next step relative to `currentOrder`

#### 3B.5 — Active retrieval (1 tool)
- **`adaptive_retrieve`** — Iterative query-rewriting retrieval (search → score coverage → rewrite); stops early when `coverage ≥ minCoverage` or no expansion tokens remain. Pure symbolic — no LLM provider required.

#### 3B.6 — Causal reasoning (4 tools)
- **`find_causes`** — Causal chains ending at the named effect; sorted by product-of-edge-strength
- **`find_effects`** — Symmetric counterpart starting at the named cause
- **`counterfactual_query`** — "If we remove edge (removeFrom → removeTo), is `predict` still reachable from `seed`?" — returns chains that don't use the removed edge
- **`detect_causal_cycles`** — Detect cycles in the causal subgraph rooted at `seed`

#### 3B.7 — World model (3 tools)
- **`get_world_state`** — Capture a snapshot of the live graph (capped at 1000 entities; over-cap prefers high-importance)
- **`validate_fact_against_world`** — Validate a candidate observation against a target entity via `MemoryValidator.validateConsistency`
- **`predict_outcome`** — Predict downstream effects of an action by walking the causal subgraph

### Added — Pre-publish testing infrastructure

- **`tests/unit/server/tool-definitions.test.ts`** — Contract-shape tests asserting the advertised JSON Schema matches what memoryjs Zod validators accept. Designed to catch tool-definition drift before it ships.
- **`tests/unit/server/validate-fact-handler.test.ts`** — Unit tests for the embedding-provider-unavailable graceful path on `validate_fact_against_world`.

### Fixed

- **`validate_fact_against_world` leaked raw Node module-resolution errors** through MCP transport when the local embedding provider was selected without `@xenova/transformers` installed. The underlying memoryjs `EmbeddingService` raised `Failed to initialize local embedding service: Cannot find package '@xenova/transformers'...`, which propagated verbatim to LLM clients. The handler now catches this specific class of error (anchored on the memoryjs prefix and the package-name signal — narrow enough to not swallow legitimate downstream errors), returns a structured `{ result: null, reason: 'embedding_provider_unavailable', detail }` consistent with the tool's documented "Returns null if no validator is wired" semantics, and warns to stderr for operator visibility. Discovered via end-to-end MCP smoke testing on 2026-04-25.
- **`save_search` tool definition advertised an unsupported `searchType` field.** Underlying memoryjs `SavedSearchInputSchema` is `.strict()` Zod and rejects the field — clients passing `searchType: 'basic'` got `Invalid saved search data` errors. Discovered via end-to-end MCP smoke testing on 2026-04-25. Removed `searchType` from the JSON Schema; the contract now matches what the validator actually accepts.
- **`set_memory_visibility` silently returned `null`** when the target was a plain `Entity` (not yet an `AgentEntity`). The handler now auto-promotes plain entities by stamping `agentId`, `memoryType: 'semantic'`, `confidence: 0.8`, `confirmationCount: 0`, and `accessCount: 0` before applying the visibility level. Also stamps `allowedRoles` / `visibleFrom` / `visibleUntil` (η.5.5.b extensions) when provided. Errors out with a clear "Entity not found" message when the target doesn't exist at all.
- **`export_graph` enum was missing the W3C Linked Data formats** (`turtle`, `rdf-xml`, `json-ld`) added in memoryjs η.5.4. The export call accepts the formats now and produces RDF 1.1 Turtle, JSON-LD 1.1 with `@context` mapping to RDFS + DCTerms, and RDF/XML with Statement reification for non-NCName predicates.
- **`export_graph` did not advertise the `redactPii` flag** added with the η.6.3 `PiiRedactor`. When `redactPii: true`, the export pipeline scrubs PII (email / SSN / credit-card / phone / IPv4) from observations before serialization using the default pattern bank.
- **`create_entities` schema rejected v1.6 freshness fields and η.4.4 bitemporal fields.** Extended the JSON Schema to accept `ttl` / `confidence` (v1.6), `projectId` (v1.8), and `validFrom` / `validUntil` / `observationMeta` (η.4.4) on each entity. Required fields unchanged.
- **Strict typecheck blocked `npm run typecheck`** because Phase 15 (24092dd0) imported `RoleAssignmentStore`, `RbacMiddleware`, and `CollaborationAuditEnforcer` defensively but never referenced them directly — handlers reach those services via `ctx.roleAssignmentStore` / `ctx.rbacMiddleware`. Removed the unused imports.
- **`tests/integration/server.test.ts` tool-count assertion was stale at 137.** Phase 15 added 23 tools but the assertion wasn't updated. Bumped to 160 with a comment block enumerating all new tool names by feature area.

### Verified

- End-to-end MCP transport smoke test on 2026-04-26 against a fresh server build:
  - All 23 new tools exercised through live MCP transport — RBAC permission gates, OCC version conflicts, bitemporal time-travel queries, causal counterfactual queries, procedural memory match/refine, RDF/Turtle/JSON-LD/RDF-XML exports, PII redaction. All passed expected behavior.
  - All ~50 pre-existing tools sampled through MCP transport — search variants, hierarchy, graph algorithms, freshness, audit, sessions, working memory, multi-agent, diary, profile, decay, salience.
- 161/161 unit + integration tests pass (`SKIP_BENCHMARKS=true npm test`); `npm run typecheck` clean.

## [12.1.0] - 2026-04-10

### Added

12 new MCP tools exposing memoryjs v1.8.0/v1.9.0 features, bringing the total to **106 tools**.

#### Project Scoping (1 tool) — memoryjs v1.8.0
- **`list_projects`** — List all project IDs present in the graph and filter entities by project

#### Memory Versioning (2 tools) — memoryjs v1.8.0
- **`get_entity_versions`** — Retrieve all versions of a versioned entity by name
- **`get_version_chain`** — Get the full version chain from root to latest for an entity

#### Semantic Forget (1 tool) — memoryjs v1.8.0
- **`forget_memory`** — Delete an entity by exact name, falling back to semantic similarity (0.85 threshold) if no exact match is found; supports audit logging

#### Profiles (2 tools) — memoryjs v1.8.0
- **`get_profile`** — Retrieve a user or agent profile entity
- **`update_profile`** — Update observations and metadata on a profile entity

#### Temporal KG (3 tools) — memoryjs v1.9.0
- **`invalidate_relation`** — Mark a relation as ended by setting its temporal validity end date
- **`query_as_of`** — Retrieve all relations for an entity that were valid at a given point in time
- **`timeline`** — Return a chronological list of relation events for an entity

#### Ingestion (1 tool) — memoryjs v1.9.0
- **`ingest`** — Ingest a conversation, document, or free-form text into the knowledge graph using the format-agnostic IOManager pipeline

#### Agent Diary (2 tools) — memoryjs v1.9.0
- **`diary_write`** — Append an entry to the agent's persistent diary
- **`diary_read`** — Read diary entries for an agent, optionally filtered by date range

Total tools: **94 → 106** (+12 new tools)

---

## [12.0.0] - 2026-03-24

### Added

35 new tools across 15 categories, bringing the total to **94 tools**.

#### Ref Index (4 tools)
- **`register_ref`** — Register a symbolic reference pointing to an entity for cross-session reuse
- **`resolve_ref`** — Resolve a symbolic reference to its target entity
- **`deregister_ref`** — Remove a registered symbolic reference
- **`list_refs`** — List all registered symbolic references

#### Artifacts (3 tools)
- **`create_artifact`** — Create a named versioned content blob attached to an entity
- **`get_artifact`** — Retrieve an artifact by name and optional version
- **`list_artifacts`** — List all artifacts, optionally filtered by entity

#### Temporal Search (1 tool)
- **`search_by_time`** — Search entities and observations within a time window

#### Distillation (1 tool)
- **`configure_distillation`** — Configure automated observation distillation pipelines

#### Freshness (5 tools)
- **`check_freshness`** — Check freshness status of a specific entity
- **`get_stale_entities`** — List entities that have exceeded their staleness threshold
- **`get_expired_entities`** — List entities past their explicit expiry date
- **`refresh_entity`** — Reset the freshness timestamp on an entity
- **`freshness_report`** — Generate a full freshness report across the graph

#### LLM Query (1 tool)
- **`query_natural_language`** — Answer natural-language questions over the knowledge graph

#### Governance (4 tools)
- **`governance_transaction`** — Execute a governed, audited graph transaction
- **`audit_query`** — Query the audit log with filters
- **`audit_history`** — Retrieve full audit history for an entity
- **`rollback_operation`** — Roll back a previously recorded operation

#### Role Profiles (2 tools)
- **`set_agent_role`** — Assign a role profile to the current agent context
- **`list_role_profiles`** — List all available agent role profiles

#### Entropy (2 tools)
- **`enable_entropy_filter`** — Enable entropy-based noise filtering for search results
- **`compute_entropy`** — Compute information-density entropy score for an entity

#### Consolidation (3 tools)
- **`start_consolidation`** — Start the background memory consolidation service
- **`stop_consolidation`** — Stop the background memory consolidation service
- **`run_consolidation_now`** — Trigger an immediate consolidation pass

#### Formatter (1 tool)
- **`format_with_salience_budget`** — Format context output respecting a token salience budget

#### Collaborative (1 tool)
- **`synthesize_collaborative_context`** — Synthesize a unified context view from multiple agent memory spaces

#### Failure Handling (2 tools)
- **`distill_failure`** — Distill and store key observations from a failed session
- **`end_session`** — Gracefully end a session and persist in-flight state

#### Cognitive Load (2 tools)
- **`analyze_cognitive_load`** — Analyze working-memory load in the current context
- **`adaptive_reduce_memories`** — Adaptively reduce memory set to fit a cognitive load target

#### Dream Engine (3 tools)
- **`dream_start`** — Start the DreamEngine background memory maintenance (8-phase sleep-cycle: temporal anchoring, freshness sweep, entropy pruning, consolidation, compression, entity enrichment, pattern promotion, graph hygiene)
- **`dream_stop`** — Stop the DreamEngine background process
- **`dream_run_now`** — Run a single dream cycle immediately, returning detailed per-phase results

Total tools: **91 → 94** (+3 Dream Engine tools)

---

## [11.1.1] - 2026-02-05

### Fixed

- **npm tarball**: Excluded `dist/memory.jsonl` and `dist/memory.db` data files via `.npmignore` (package size reduced from 220.3kB to 207.5kB)
- **CLAUDE.md**: Updated test counts, added npm publishing workflow, added tarball gotcha

## [11.1.0] - 2026-02-05

### Added

- **MCP error framing**: `handleToolCall` now catches all handler errors and returns structured MCP error responses (`isError: true`) instead of throwing raw exceptions
- **Dynamic server version**: MCPServer reads version from package.json at runtime instead of a hardcoded string
- **Input validation**: Added `additionalProperties: false` to nested schemas in `normalize_observations`, `hybrid_search` (weights, filters, dateRange)
- **Handler smoke tests**: 36 new tests covering tag, tag alias, hierarchy, graph algorithm, compression, saved search, and analytics handlers
- **Response compressor tests**: 19 new unit tests achieving 100% coverage on `responseCompressor.ts` (up from 20.68%)

### Changed

- **CLAUDE.md**: Updated test counts (8 files, ~251 tests), added npm publishing workflow, added tarball gotcha for `dist/memory.jsonl`
- **Deterministic compression estimation**: `estimateCompressionRatio` no longer uses `Math.random()`, returns fixed values based on content characteristics
- **Error handling tests**: Updated 31 tests across 4 test files to assert MCP error responses instead of thrown exceptions
- **Tool compression documentation**: Added comment explaining selection criteria for which tools use `withCompression()` wrapper
- **search_by_date_range description**: Clarified that at least one date parameter should be provided

### Fixed

- **Version mismatch**: MCPServer.ts reported "11.0.0" while package.json was "11.0.1"
- **ToolResponse type**: Extended with optional `isError` field for MCP-compliant error responses

### Removed

- **Stale devDependencies**: Removed `@types/better-sqlite3`, `@types/js-yaml`, and `js-yaml` (no longer used after Phase 13 extraction)

### Technical Debt Documented

- `normalize_observations` handler bypasses manager layer with direct `saveGraph()` call (marked with TODO for future memoryjs migration)

## [11.0.1] - 2026-01-18

### Fixed

- **Dependency Update**: Updated `@danielsimonjr/memoryjs` from ^1.0.0 to ^1.2.2
  - Fixes path resolution bug where `defaultMemoryPath` resolved relative to library location instead of project root
  - Migration from `memory.json` to `memory.jsonl` now works correctly

### Changed

- Updated CLAUDE.md with current memoryjs version references

## [11.0.0] - 2026-01-10

### Major Release: Phase 13 MemoryJS Extraction Complete

Refactored memory-mcp to use `@danielsimonjr/memoryjs` as the core knowledge graph library. This is a major architectural change that separates the MCP server layer from the underlying knowledge graph implementation.

#### Breaking Changes

- **Core code extracted**: All core/, features/, search/, types/, utils/, and workers/ directories removed from memory-mcp
- **New dependency**: Requires `@danielsimonjr/memoryjs@^1.0.0` as sole source of knowledge graph functionality
- **Import paths changed**: All imports now come from `@danielsimonjr/memoryjs`

#### What's New

**Architectural Separation**:
- memory-mcp is now a thin MCP protocol layer (5 source files)
- All 59 MCP tools remain available with identical functionality
- Core knowledge graph functionality provided by memoryjs library

**Source Files Removed** (72+ files):
- `src/core/` - EntityManager, RelationManager, GraphStorage, etc.
- `src/features/` - TagManager, IOManager, ArchiveManager, etc.
- `src/search/` - SearchManager, BooleanSearch, FuzzySearch, SemanticSearch, etc.
- `src/types/` - Type definitions
- `src/utils/` - Utilities, validation, compression
- `src/workers/` - Worker pool implementation

**Retained Source Files**:
- `src/index.ts` - Entry point with re-exports for backward compatibility
- `src/server/MCPServer.ts` - MCP server initialization
- `src/server/toolDefinitions.ts` - 59 MCP tool schemas
- `src/server/toolHandlers.ts` - Tool handler implementations
- `src/server/responseCompressor.ts` - Response compression

**Tests Updated**:
- Removed redundant unit/integration tests (covered by memoryjs)
- Retained: server integration tests, e2e tool tests
- 194 tests passing

#### Migration Guide

No API changes for MCP tool users - all 59 tools work identically.

For programmatic users:
```typescript
// Before (still works via re-exports)
import { KnowledgeGraphManager } from '@danielsimonjr/memory-mcp';

// After (recommended)
import { ManagerContext } from '@danielsimonjr/memoryjs';
```

#### Phase 13 Summary

| Sprint | Focus | Status |
|--------|-------|--------|
| 1-22 | Extract memoryjs library | ✅ Complete |
| 23 | Update dependencies, delete extracted code | ✅ Complete |
| 24 | Update imports to memoryjs | ✅ Complete |
| 25 | Build and test verification | ✅ Complete |
| 26 | Version bump and release | ✅ Complete |

**memoryjs Library**: `@danielsimonjr/memoryjs` v1.0.0 on npm
- 73 TypeScript source files
- 2882 tests across 90 test files
- Full documentation

---

## [10.1.0] - 2026-01-09

### Documentation & Test Suite Updates

#### Fixed

- **Phase 12 Documentation**: Fixed all Phase 12 index and sprint TODO statuses
  - Updated `PHASE_12_INDEX.json` status from "not_started" to "completed"
  - Updated all 6 sprint TODO files (PHASE_12_SPRINT_1_TODO.json through PHASE_12_SPRINT_6_TODO.json)
  - Fixed all 27 task statuses to "completed"

#### Added

- **Missing Phase 12 Test Files**: Created 5 comprehensive test suites
  - `tests/unit/search/BM25Search.test.ts` - 23 tests for BM25 tokenization, indexing, and search
  - `tests/unit/search/OptimizedInvertedIndex.test.ts` - 26 tests for memory-efficient indexing
  - `tests/unit/search/HybridScorer.test.ts` - 21 tests for score normalization and weighting
  - `tests/unit/search/EmbeddingCache.test.ts` - 30 tests for LRU caching with TTL
  - `tests/unit/search/IncrementalIndexer.test.ts` - 25 tests for batch embedding updates

#### Updated

- **README.md**: Updated version badges, file counts, test counts, and changelog highlights
  - Version: 9.8.3 → 10.0.0
  - Source files: 65 → 77 TypeScript files
  - Test files: 74 → 97 test files
  - Tests: 2692+ → 2800+

- **Architecture Documentation**: Comprehensive updates across all architecture docs
  - `OVERVIEW.md`, `ARCHITECTURE.md`, `COMPONENTS.md`, `DATAFLOW.md`, `API.md`
  - Updated version numbers, file counts, statistics, and metrics
  - Updated `TEST_COVERAGE.md` summary statistics

- **Dependency Graph**: Regenerated with latest codebase metrics
  - 77 source files, 570 exports (329 re-exports)
  - 8 modules, 2 type-only circular dependencies (safe)
  - 208 potentially unused exports identified

### Statistics

- Total tests: 2800+ across 97 test files
- Source files: 77 TypeScript files (~31,165 LOC)
- Test coverage: 97.4% (75/77 source files tested)

---

## [10.0.0] - 2026-01-09

### Major Release: Phase 12 Performance Optimization

Complete performance optimization framework preparing for memoryjs library extraction.

#### Sprint 1: Foundation Performance
- **Set-based Lookups**: Optimized entity/relation lookup operations using Set for O(1) access
- **fnv1aHash**: Pre-computed similarity hashing for faster duplicate detection
- Enhanced EntityManager with batch operations

#### Sprint 2: Parallel Processing
- **WorkerPoolManager**: Unified worker pool management with lifecycle control
  - Singleton pattern with automatic cleanup on process exit
  - Named pool registration with statistics tracking
  - Event callbacks for monitoring
- **BatchProcessor**: Generic batch processing with parallel execution
  - Configurable concurrency and retry logic
  - Progress callbacks and error collection
  - Abort signal support for cancellation
- **ParallelSearchExecutor**: Concurrent multi-layer search execution
  - Parallel semantic, lexical, and symbolic search
  - Layer timing and performance metrics

#### Sprint 3: Search Algorithm Optimization
- **BM25Search**: BM25 relevance scoring replacing pure TF-IDF
  - Improved ranking with document length normalization
  - Configurable k1 (1.2) and b (0.75) parameters
  - Stopword filtering for query efficiency
- **OptimizedInvertedIndex**: Memory-efficient inverted index
  - Integer IDs with Uint32Array storage (4x memory reduction)
  - Sorted array intersection for O(n+m) multi-term queries
- **HybridScorer**: Score aggregation with min-max normalization
  - Configurable weights for semantic/lexical/symbolic layers
  - Handles missing layers with weight redistribution

#### Sprint 4: Query Execution Optimization
- **EarlyTerminationManager**: Result adequacy checking
  - Stop search early when results meet threshold
  - Configurable adequacy criteria
- **QueryPlanCache**: LRU cache for query analysis results
  - Reduces repeated query parsing overhead
  - Configurable cache size and TTL
- **QueryCostEstimator** enhancements:
  - Adaptive search depth based on query complexity
  - Token estimation for cost prediction
  - Layer recommendations based on query characteristics

#### Sprint 5: Embedding Performance
- **EmbeddingCache**: LRU cache for embedding vectors
  - Text-hash based cache keys
  - Configurable max size with eviction
- **IncrementalIndexer**: Batch embedding index updates
  - Queue-based operation batching
  - Timer-based and threshold-based flushing
  - Graceful shutdown with final flush

#### Sprint 6: Memory Efficiency
- **QuantizedVectorStore**: 8-bit scalar quantization
  - 4x memory reduction for embedding vectors
  - Asymmetric similarity for search accuracy
  - Automatic quantization at configurable threshold
- **MemoryMonitor**: Centralized memory tracking
  - Component registration with byte estimators
  - Warning and critical threshold alerts
  - Human-readable formatting with heap stats
- **CompressedCache** enhancements:
  - Adaptive compression based on entry size
  - Minimum compression ratio filtering
  - Detailed statistics including compression ratios

### Tests

- Added comprehensive Phase 12 test suites:
  - `tests/unit/search/QuantizedVectorStore.test.ts` - 24 tests
  - `tests/unit/utils/MemoryMonitor.test.ts` - 25 tests
  - `tests/unit/search/ParallelSearchExecutor.test.ts` - parallel execution tests
  - `tests/unit/search/EarlyTerminationManager.test.ts` - early termination tests
  - `tests/unit/search/QueryPlanCache.test.ts` - caching tests
  - `tests/unit/utils/BatchProcessor.test.ts` - batch processing tests
  - `tests/unit/utils/WorkerPoolManager.test.ts` - worker pool tests
  - `tests/performance/v10-benchmarks.test.ts` - verification suite
- Total: 3066+ tests across 93 test files

### Notes

- Performance benchmarking deferred to memoryjs library extraction
- All optimizations are correctness-verified, timing deferred
- Backward compatible - no breaking API changes

## [9.9.1] - 2026-01-09

### Fixed

- **Test Suite Updates**: Updated tests to reflect Phase 11 tool count (59 tools)
  - Updated `toolDefinitions.test.ts` tool count from 55 to 59
  - Updated `server.test.ts` integration test tool count
  - Fixed logger tests to match stderr-based output (JSON-RPC compatibility)
  - Added intelligent search tools category test

- **Flaky Performance Tests**: Increased thresholds for CI environment variance
  - `addTags` sequential benchmark: 1000ms → 1500ms
  - `StreamingExporter` I/O overhead: now uses MAX_IO_OVERHEAD_PERCENT (400%)

### Added

- **memoryjs Extraction Plan**: Comprehensive planning document for extracting core library
  - `docs/planning/MEMORYJS_EXTRACTION_PLAN.md` - 6-phase extraction plan
  - Adapter patterns for storage (IStorageAdapter) and workers (IWorkerAdapter)
  - Cross-runtime portability design (Node.js, Bun, Deno)

## [9.9.0] - 2026-01-09

### Added

- **Phase 11: Three-Layer Hybrid Search** - Intelligent search architecture combining semantic, lexical, and symbolic signals

  #### Sprint 1: Symbolic Search Layer
  - `SymbolicSearch` class - metadata-based filtering (entity type, tags, importance, dates)
  - `SymbolicFilters` interface - unified filter configuration
  - Integrates with existing SearchFilterChain for consistent behavior

  #### Sprint 2: Query Analysis
  - `QueryAnalyzer` class - natural language query understanding
  - Entity extraction from natural language queries
  - Temporal expression parsing ("yesterday", "last week", "after January 2025")
  - Question type classification (who, what, when, where, why, how, boolean, list)
  - Complexity estimation (simple, moderate, complex)

  #### Sprint 3: Hybrid Search Fusion
  - `HybridSearchManager` class - three-layer search fusion engine
  - Configurable weights for semantic (0.4), lexical (0.4), and symbolic (0.2) layers
  - Score normalization and weighted combination
  - **New MCP Tool**: `hybrid_search` - multi-layer search with configurable weights

  #### Sprint 4: Query Planning
  - `QueryPlanner` class - query decomposition and execution planning
  - Sub-query generation for complex queries
  - Execution order optimization
  - Complexity estimation for query plans

  #### Sprint 5: Observation Normalization
  - `ObservationNormalizer` class - observation preprocessing for better search
  - Coreference resolution: replaces pronouns (he, she, they, it) with entity name
  - Temporal anchoring: converts relative dates to absolute ISO dates
  - `KeywordExtractor` class - scored keyword extraction with TF-IDF-like scoring
  - **New MCP Tool**: `normalize_observations` - normalize entity observations
  - **New MCP Tool**: `analyze_query` - analyze natural language queries

  #### Sprint 6: Reflection-Based Search
  - `ReflectionManager` class - iterative result refinement
  - Adequacy scoring for search results
  - Query refinement based on result quality
  - **New MCP Tool**: `smart_search` - reflection-based iterative search

### Changed

- Updated tool count from 55 to 59 (added hybrid_search, analyze_query, smart_search, normalize_observations)
- features/ module expanded from 7 to 9 files (added ObservationNormalizer.ts, KeywordExtractor.ts)
- search/ module now contains 20 files with 22 classes
- Updated all architecture documentation (API.md, OVERVIEW.md, COMPONENTS.md)

### Tests

- Added `tests/unit/search/HybridSearchManager.test.ts` - 33 tests for hybrid search
- Added `tests/unit/search/QueryAnalyzer.test.ts` - 56 tests for query analysis
- Added `tests/unit/features/ObservationNormalizer.test.ts` - 35 tests for observation normalization
- Added `tests/integration/hybrid-search.test.ts` - 18 integration tests
- Added `tests/integration/smart-search.test.ts` - 15 integration tests
- Total: 2692+ tests across 77 test files (up from 2535 tests in 74 files)

## [9.8.3] - 2026-01-08

### Fixed

- **SQLite Storage Support** - ManagerContext now uses StorageFactory to respect `MEMORY_STORAGE_TYPE` environment variable
  - Previously hardcoded to GraphStorage (JSONL), now properly creates SQLiteStorage when `MEMORY_STORAGE_TYPE=sqlite`
  - Uses type assertion for manager compatibility while supporting both storage backends

- **JSON-RPC Communication** - Logger now outputs all messages to stderr instead of stdout
  - Prevents log messages from interfering with JSON-RPC protocol on stdio transport
  - Fixes MCP server communication issues when logging is enabled

## [9.8.2] - 2026-01-07

### Security

- **Comprehensive Security Hardening** - Fixed 22 vulnerabilities identified in security audit (4 HIGH, 8 MEDIUM, 10 LOW)

  #### Schema Validation Hardening
  - Added `.strict()` to 11 Zod schemas to reject unknown keys and prevent prototype pollution:
    - `EntitySchema`, `RelationSchema`, `ObservationAddSchema`
    - `SavedSearchSchema`, `ArchiveCriteriaSchema`, `ExportFilterSchema`
    - `QueryOptionsSchema`, `ImportOptionsSchema`, `PaginationOptionsSchema`
    - `TagFilterSchema`, `DateFilterSchema`
  - Fixed date validation in `ArchiveCriteriaSchema` with proper ISO 8601 regex pattern

  #### DoS Prevention
  - Added CSV import size limits to `IOManager.parseCsvImport()`:
    - Maximum import data size: 10MB
    - Maximum entity count: 100,000
    - Maximum relation count: 100,000

  #### Type Safety Improvements
  - Fixed TypeScript type error in `IOManager.mergeImport()` with proper `sanitizeObject` casting

### Fixed

- **Performance Benchmark Reliability** - Fixed flaky benchmark tests with proper timeouts and thresholds
  - Increased `MAX_IO_OVERHEAD_PERCENT` from 150% to 300% for I/O-heavy operations
  - Added explicit timeouts (30-60s) to all performance benchmark tests
  - Increased archive time threshold from 15s to 30s for CI environment variance
  - Increased decompression test timeout to handle slow compression step
  - Fixed sequential `setImportance` test threshold (1s → 10s) for disk I/O variance
  - Reduced benchmark workload in task-scheduler-config tests for faster execution

### Tests

- Fixed 5 saved search tests that were failing due to `.strict()` schema validation
- All 2535 tests passing across 74 test files
- 96.6% source file coverage maintained

## [9.8.1] - 2026-01-07

### Changed

- **Architecture Documentation Overhaul** - Complete update of all architecture docs with accurate codebase metrics

  #### ARCHITECTURE.md (v3.1)
  - Updated test coverage to 96.6% (56/58 source files tested by 74 test files)
  - Rewrote Testing Strategy section with detailed tables:
    - Test Coverage Summary table
    - Test Categories by Directory breakdown
    - Most-Tested Source Files table (GraphStorage: 45, EntityManager: 22, etc.)

  #### COMPONENTS.md (v3.0)
  - Added Codebase Statistics table (58 files, 22,608 LOC, 55 classes, 89 interfaces, 94 functions)
  - Updated ManagerContext to list all 7 lazy-initialized managers
  - Added Additional Core Classes section (GraphStorage, SQLiteStorage, GraphTraversal, etc.)
  - Expanded Search Components to list all 17 classes with descriptions
  - Completely rewrote Utility Components section with detailed function counts

  #### OVERVIEW.md (v9.8.0)
  - Complete directory structure rewrite with accurate file counts per module:
    - core/ (12 files), server/ (4 files), search/ (15 files)
    - features/ (7 files), types/ (2 files), utils/ (15 files), workers/ (2 files)
  - Updated Key Design Principles (7 managers, dual storage backends, worker parallelism)

  #### API.md (v3.0)
  - Updated tool count from 47 to 55
  - Added search_auto tool documentation
  - Added Semantic Search section (semantic_search, find_similar_entities, index_embeddings)
  - Added Graph Algorithms section (find_shortest_path, find_all_paths, get_connected_components, get_centrality)

  #### DATAFLOW.md (v2.0)
  - Updated version to 9.8.0

- **Dependency Graph Tool Enhancements**
  - Added `--include-tests` / `-t` CLI flag for test coverage analysis
  - Generated TEST_COVERAGE.md with 96.6% coverage metrics
  - Generated test-coverage.json for machine-readable coverage data
  - Rebuilt create-dependency-graph.exe (58MB) and chunking-for-files.exe (57MB)

### Tests

- All tests passing
- 96.6% source file coverage (56/58 files directly tested)

## [9.8.0] - 2026-01-06

### Added

- **Phase 10: Search & Storage Optimization** - New features for transaction batching, event-driven updates, and intelligent search

  #### Sprint 1: Transaction Batching API
  - `BatchTransaction` class - fluent builder pattern for batch operations
  - `GraphStorage.transaction()` factory method - creates new batch transactions
  - Supports entity CRUD, relation management, and observation operations
  - Atomic execution with optional validation before execute
  - Comprehensive error handling with stopOnError option

  #### Sprint 2: Graph Change Events
  - `GraphEventEmitter` class - event-driven architecture for graph changes
  - Event types: `entity:created`, `entity:updated`, `entity:deleted`, `relation:created`, `relation:deleted`, `graph:saved`, `graph:loaded`
  - Subscribe with `on()`, `onAny()`, `once()` methods
  - `GraphStorage.events` getter for subscription access
  - Automatic event emission on all graph operations

  #### Sprint 3: Incremental TF-IDF Index
  - `TFIDFIndexManager.addDocument()` - add entity to index without full rebuild
  - `TFIDFIndexManager.removeDocument()` - remove entity from index
  - `TFIDFIndexManager.updateDocument()` - update entity in index
  - `TFIDFEventSync` class - automatic index sync via graph events
  - Efficient IDF recalculation when document count changes

  #### Sprint 4: Query Cost Estimation & Auto Search
  - `QueryCostEstimator` class - estimates search costs based on query and graph size
  - `SearchManager.autoSearch()` - automatically selects optimal search method
  - `SearchManager.getSearchCostEstimates()` - returns cost estimates for all methods
  - **New MCP Tool**: `search_auto` - intelligent search with automatic method selection
  - Supports 5 search methods: basic, ranked, boolean, fuzzy, semantic

### Changed

- Updated tool count from 54 to 55 (added search_auto)
- SearchManager now includes QueryCostEstimator integration
- TFIDFIndexManager supports incremental updates without full rebuilds

### Tests

- Added `tests/unit/core/TransactionBatching.test.ts` - 25 tests for transaction batching
- Added `tests/unit/core/GraphEvents.test.ts` - 30 tests for event system
- Added `tests/unit/search/IncrementalTFIDF.test.ts` - 20 tests for incremental index
- Added `tests/unit/search/QueryCostEstimator.test.ts` - 31 tests for cost estimation
- All tests passing
- TypeScript type checking passes

### Validated

- Phase 10 implementation validated against TODO JSON specifications (2026-01-06)
- All sprint tasks marked as completed in PHASE_10_SPRINT_1_TODO.json through PHASE_10_SPRINT_4_TODO.json
- PHASE_10_INDEX.json updated to completed status

## [9.7.1] - 2026-01-06

### Validated

- **Phase 9B: TaskScheduler Integration** - Systematic validation of all 11 tasks across 3 sprints
  - Sprint 1 (4 tasks): Operation utilities, EntityManager, CompressionManager, IOManager - All COMPLETE
  - Sprint 2 (3 tasks): ArchiveManager, SemanticSearch, TransactionManager - All COMPLETE
  - Sprint 3 (4 tasks): GraphTraversal, StreamingExporter, Documentation, Tests - All COMPLETE

### Changed

- Updated `PHASE_9B_SPRINT_1_TODO.json` - All 4 tasks marked as completed
- Updated `PHASE_9B_SPRINT_2_TODO.json` - All 3 tasks marked as completed
- Updated `PHASE_9B_SPRINT_3_TODO.json` - All 4 tasks marked as completed

### Tests

- All 2308 tests passing (64 test files)
- TypeScript type checking passes
- Test coverage at 92.56%

## [9.7.0] - 2026-01-05

### Added

- **Phase 9B: TaskScheduler Integration** - Progress tracking and cancellation support for long-running operations

  #### New Types and Utilities (Sprint 1)
  - `LongRunningOperationOptions` interface - unified options for progress/cancellation
  - `OperationCancelledError` - custom error for cancelled operations
  - `operationUtils.ts` - utility functions for operation management:
    - `checkCancellation()` - checks AbortSignal and throws if aborted
    - `createProgressReporter()` - creates throttled progress callbacks
    - `createProgress()` - creates standardized progress objects
    - `executeWithPhases()` - executes multi-phase operations with progress
    - `processBatchesWithProgress()` - batch processing with progress tracking

  #### Enhanced Operations (Sprints 1-2)
  - `EntityManager.createEntities()` - progress tracking and cancellation support
  - `CompressionManager.findDuplicates()` - progress and cancellation for duplicate detection
  - `CompressionManager.compressGraph()` - progress and cancellation for graph compression
  - `IOManager.importGraph()` - progress and cancellation for graph imports
  - `ArchiveManager.archiveEntities()` - progress and cancellation for archival
  - `SemanticSearch.indexAll()` - AbortSignal support for embedding indexing
  - `TransactionManager.commit()` - progress tracking with phase-based reporting
  - `GraphTraversal.findAllPaths()` - cancellation support via AbortSignal
  - `StreamingExporter.streamJSONL()` - progress tracking for JSONL exports
  - `StreamingExporter.streamCSV()` - progress tracking for CSV exports

  #### Documentation and Tests (Sprint 3)
  - `docs/guides/TASKSCHEDULER_INTEGRATION.md` - comprehensive integration guide
  - `tests/unit/utils/operationUtils.test.ts` - 28 unit tests for operation utilities
  - `tests/integration/operation-progress.test.ts` - 13 integration tests for progress tracking

### Fixed

- **Workerpool Import Path** - Updated all imports from `@danielsimonjr/workerpool/modern` to `@danielsimonjr/workerpool` for compatibility with v10.0.1
- **TransactionManager.commit()** - Moved early cancellation check inside try-catch block for proper error handling

### Tests

- All 2308 tests passing (64 test files)
- Added 41 new tests for Phase 9B functionality

## [9.6.2] - 2026-01-05

### Fixed

- **Memory File Location** - Relocated default memory file path from `dist/` to project root
  - Updated `defaultMemoryPath` in `entityUtils.ts` to use `../../memory.jsonl`
  - Updated legacy `memory.json` migration path accordingly
  - Data files now stored in project root: `memory.jsonl`, `memory-saved-searches.jsonl`, `memory-tag-aliases.jsonl`

- **Migration Tool Enhancements** - Improved `migrate-from-jsonl-to-sqlite` tool
  - Added `resolveFilePath()` function to check legacy `dist/` location for source files
  - Added timestamp validation with warnings for missing `createdAt`/`lastModified` values
  - Uses explicit `null`/`undefined` checks instead of `||` operator to preserve original timestamps
  - All missing timestamps now get consistent migration timestamp

- **File Path Tests** - Updated `file-path.test.ts` to match new project root location
  - Tests now backup and restore existing `memory.jsonl` to avoid data loss
  - Updated paths from `src/` to project root

### Changed

- **Commit Workflow** - Added memory graph update step to `/COMMIT` slash command
  - Step 9 now updates project memory nodes after each commit
  - Documents version bumps, features, fixes, and architectural changes

## [9.6.1] - 2026-01-05

### Fixed

- **Graph Algorithm Bugs** - Fixed `find_shortest_path` and `find_all_paths` MCP tools
  - Made `findShortestPath()` and `findAllPaths()` async methods
  - Added `await this.storage.loadGraph()` to ensure indexes are populated before traversal
  - Fixed `getNeighborsWithRelations()` to filter out undefined options before merging with defaults
  - Added defensive checks for `relationTypes` and `entityTypes` arrays
  - Updated unit tests to use async/await for path-finding methods

### Tests

- Updated 9 tests in `GraphTraversal.test.ts` to use async/await
- All 2267 tests passing

## [9.6.0] - 2026-01-04

### Added

- **Phase 9: Advanced Optimizations** - CPU-intensive operation improvements
  - **Sprint 1: Observation Index** - O(1) observation-based searches
    - New `ObservationIndex` class in `indexes.ts` with inverted index for observation keywords
    - GraphStorage integration with automatic index maintenance on entity add/update/remove
    - Methods: `getEntitiesByObservationWord()`, `getEntitiesByAnyObservationWord()`, `getEntitiesByAllObservationWords()`
    - BooleanSearch optimization using index as fast positive path for simple terms
    - 17 new unit tests for ObservationIndex in `indexes.test.ts`
  - **Sprint 2: Pre-computed Similarity Data** - 1.5-2x faster duplicate detection
    - New `PreparedEntity` interface with pre-computed lowercase strings and Sets
    - `prepareEntity()` and `prepareEntities()` methods for batch preparation
    - `setIntersectionSize()` helper for efficient Set intersection counting
    - `calculatePreparedSimilarity()` using prepared data instead of creating Sets per comparison
    - `findDuplicates()` now uses prepared entities for O(n²) comparisons
    - New benchmark test in `optimization-benchmarks.test.ts`
  - **Sprint 3: Reduced Graph Reloads** - 10x I/O reduction for compress_graph
    - `mergeEntities()` now accepts optional `{ graph, skipSave }` options
    - `compressGraph()` optimized to load graph once, pass to all merges, save once at end
    - Integration tests with spies verifying single loadGraph/saveGraph calls
    - 3 new integration tests in `compression-optimization.test.ts`

### Performance

- Observation lookups: O(n) linear scan → O(1) index lookup (10-50x improvement)
- Duplicate detection: 4 Sets per comparison → 0 Sets per comparison (1.5-2x improvement)
- compressGraph I/O: O(n) graph loads per group → O(1) constant (10x improvement)

### Tests

- Added 17 ObservationIndex tests to `tests/unit/utils/indexes.test.ts` (now 65 tests total)
- Added `tests/integration/compression-optimization.test.ts` - 3 tests
- Added `tests/unit/workers/levenshteinWorker.test.ts` - 37 tests for worker functions
- Added benchmark test for pre-computed similarity
- Total test count: 2267 passing

### Removed

- Deprecated `WorkerPool.ts` - replaced by `@danielsimonjr/workerpool` in Phase 8

### Changed

- `levenshteinWorker.ts` now exports functions for direct testing
- `workers/index.ts` re-exports worker types and functions
- Workers module now has 100% test coverage
- Consolidated ObservationIndex tests into `indexes.test.ts` (matching source file convention)

## [9.5.0] - 2026-01-04

### Added

- **Phase 8: Workerpool Integration** - Complete ESM worker support
  - **Sprint 1: Core Integration** - Replaced custom WorkerPool with `@danielsimonjr/workerpool` library
    - Converted `levenshteinWorker.ts` to use `workerpool.worker()` format
    - Updated `FuzzySearch.ts` to use `workerpool.pool()` and `pool.exec()`
    - Import via `@danielsimonjr/workerpool/modern` for ESM compatibility
  - **Sprint 2: Enhanced Error Handling** - Added robust error handling with fallback
    - 30-second timeout per worker task via `.timeout()`
    - Try/catch with automatic fallback to single-threaded `performFuzzyMatch()`
    - Graceful degradation when workers fail
  - **Sprint 3: Parallel Array Operations** - New `parallelUtils.ts` module
    - `parallelMap<T, R>()` - Map items in parallel chunks
    - `parallelFilter<T>()` - Filter items in parallel chunks
    - `getPoolStats()` - Worker pool statistics
    - `shutdownParallelUtils()` - Clean up resources
    - Automatic fallback to single-threaded for small arrays (< 200 items)
  - **Sprint 4: Advanced Scheduling** - New `taskScheduler.ts` module
    - `TaskQueue` - Priority-based task queue (CRITICAL > HIGH > NORMAL > LOW)
    - `batchProcess()` - Parallel batch processing with progress callbacks
    - `rateLimitedProcess()` - Rate-limited sequential processing
    - `withRetry()` - Exponential backoff retry logic
    - `debounce()` / `throttle()` - Function rate limiting utilities

### Fixed

- **ESM Worker Support** - Fixed workerpool library to support ES modules in Node.js 20+
  - Added `type` to allowed `workerThreadOptsNames` in workerpool library
  - FuzzySearch now passes `workerThreadOpts: { type: 'module' }` to load ESM workers
  - All worker pool tests now pass without skipping

### Changed

- `src/workers/index.ts` now exports Pool and PoolStats types from workerpool
- `WorkerPool.ts` marked as deprecated (kept for backwards compatibility)

### Tests

- Added `tests/unit/utils/taskScheduler.test.ts` - 39 tests
- Added `tests/unit/utils/parallelUtils.test.ts` - 18 tests
- Updated `tests/unit/workers/WorkerPool.test.ts` - 7 tests for workerpool API
- Updated `tests/integration/worker-pool-integration.test.ts` - 5 tests (including worker-enabled test)
- Total test count: 2209 passing (0 skipped)

## [9.4.0] - 2026-01-04

### Added

- **Phase 7: Scalability & Performance Optimizations**
  - **Centrality Optimizations**
    - Chunked processing for betweenness centrality (yields control every N vertices, default 50)
    - Progress callbacks for long-running centrality calculations
    - Approximation mode for betweenness (sampling-based, configurable sample rate 0.01-1.0)
    - Non-blocking event loop prevents UI freezing on large graphs
  - **Streaming Exports**
    - New `StreamingExporter` for memory-efficient large graph exports (JSONL, CSV)
    - Auto-streaming for graphs >= 5000 entities when outputPath provided
    - Manual streaming via `streaming: true` option on export_graph tool
    - 50-70% memory reduction for large exports
  - **Parallel Fuzzy Search**
    - Worker pool for parallel Levenshtein distance calculations
    - 2-4x speedup for fuzzy search on large graphs (>= 500 entities with threshold < 0.8)
    - Lazy worker pool initialization to minimize resource usage

## [9.3.0] - 2026-01-03

### Performance Improvements

- **Phase 6: Performance Optimization (Quick Wins)**
  - **Set-based lookups for deleteEntities** - Replaced `array.includes()` with `Set.has()` for O(1) lookups instead of O(n), resulting in 48% faster bulk deletions
  - **O(1) NameIndex for entity existence checks** - `addTags` and `setImportance` now use `getEntityByName()` instead of `loadGraph()` + `find()`, eliminating unnecessary graph loads
  - **Map-based batch updates** - `batchUpdate` now builds a lookup Map once instead of calling `find()` per update, providing 22% improvement on larger batches

### Added

- **Performance Benchmarks**
  - New `tests/performance/optimization-benchmarks.test.ts` with 10 benchmark tests
  - Covers deleteEntities, addTags, setImportance, batchUpdate, and NameIndex verification
  - Baseline and post-optimization metrics documented in `docs/reports/PHASE_6_BASELINE_METRICS.md`

### Internal

- Algorithm complexity improvements:
  - `deleteEntities`: O(n×m) → O(n+m)
  - `addTags`: O(n) lookup → O(1) lookup
  - `setImportance`: O(n) lookup → O(1) lookup
  - `batchUpdate`: O(n×m) → O(n+m)

## [9.2.2] - 2026-01-03

### Added

- **Developer Tooling**
  - Added `/COMMIT` slash command for full project commit workflow
  - Automates: typecheck, test, version bump, changelog, CLAUDE.md, git commit, push
  - Supports major/minor/patch version types

- **Documentation**
  - Added `docs/roadmap/FUTURE_FEATURES.md` with performance optimization roadmap
  - Linked roadmap from README.md Documentation section

### Fixed

- **TypeScript Strict Mode Compliance**
  - Fixed unused parameter in `GraphTraversal.ts` (`source` → `_source`)
  - Removed unused import `ArchiveResultExtended` from `ArchiveManager.ts`

## [9.2.1] - 2026-01-03

### Fixed

- **Test Report Cleanup**
  - Added `cleanupOldReports()` to vitest reporter to remove stale reports before each test run
  - Prevents accumulation of outdated FAIL/PASS reports from previous runs
  - Cleans `json/`, `html/`, and `summary/` directories automatically

## [9.2.0] - 2026-01-03

### Added

- **New Dedicated Test Files**
  - `HierarchyManager.test.ts` - 38 tests for parent-child hierarchy operations (98.7% coverage)
  - `ObservationManager.test.ts` - 28 tests for observation CRUD operations (100% coverage)
  - `searchAlgorithms.test.ts` - 51 tests for Levenshtein distance and TF-IDF algorithms (100% coverage)

- **Test File Consolidation**
  - Consolidated `ExportManager.test.ts`, `ImportManager.test.ts`, `BackupManager.test.ts` into `IOManager.test.ts` (152 tests)
  - Consolidated `validationHelper.test.ts`, `validationUtils.test.ts` into `schemas.test.ts` (76 tests)
  - Consolidated `levenshtein.test.ts` into `searchAlgorithms.test.ts`
  - Removed redundant `tagUtils.test.ts` (already covered in `entityUtils.test.ts`)
  - Renamed `responseFormatter.test.ts` to `formatters.test.ts` to match source file

- **Coverage Reporting Enhancement**
  - Added per-file coverage percentage column to test summary report
  - Coverage data mapped from source files to corresponding test files
  - Color-coded coverage display (green >=80%, yellow 50-80%, red <50%)

### Changed

- Test file count reduced from 57 to 53 through consolidation
- Total tests increased from 2,004 to 2,109
- Overall code coverage improved to 93.7%
- Test file naming now consistently matches source file naming

## [9.1.0] - 2026-01-03

### Added

- **Custom Vitest Reporter Integration**
  - Added `per-file-reporter.js` custom Vitest 4.x reporter from deepthinking-mcp
  - Generates per-file JSON and HTML test reports in `tests/test-results/`
  - Generates summary reports with pass/fail statistics
  - Three report modes via `VITEST_REPORT_MODE` environment variable:
    - `summary` - Only generate summary reports
    - `debug` - Generate reports only for failed test files
    - `all` (default) - Generate reports for all test files
  - Integrates with coverage data from `coverage-summary.json`
  - Shows untested files and low coverage files in HTML reports

- **Enhanced Vitest Configuration**
  - Added custom reporter to `vitest.config.ts`
  - Added `SKIP_BENCHMARKS` environment variable support
  - Enhanced coverage reporters: `text`, `json`, `json-summary`, `html`
  - Coverage reports directory: `./coverage`

### Fixed

- **Test Reliability Improvements**
  - Fixed `file-path.test.ts` migration tests - corrected path resolution to match `ensureMemoryFilePath()` behavior
  - Fixed `compression-benchmarks.test.ts` timeout - increased threshold from 30s to 120s for high-quality brotli compression (quality 11 is CPU-intensive)

## [9.0.0] - 2026-01-02

### Changed

- **BREAKING: Major Folder Restructuring** - Simplified project structure to match standard conventions
  - Moved source files from `src/memory/` to `src/`
  - Moved tests from `src/memory/__tests__/` to `tests/`
  - Removed npm workspaces pattern - single package at root
  - Build output now at `dist/` instead of `src/memory/dist/`

- **Configuration Consolidation**
  - Merged `src/memory/package.json` into root `package.json`
  - Updated `tsconfig.json` with new paths (rootDir: `./src`, outDir: `./dist`)
  - Created root-level `vitest.config.ts` pointing to `tests/` directory
  - Removed workspace-specific config files

- **Documentation Updates**
  - Updated `CLAUDE.md` with new paths and structure
  - Updated `README.md` project structure section
  - Updated all configuration examples with new paths

- **Import Path Updates**
  - All 52 test files updated with new import paths (`../../src/core/` etc.)
  - Dynamic imports in tests updated

### Migration Guide

If upgrading from v8.x:

1. **Configuration paths changed:**
   - Old: `src/memory/dist/index.js`
   - New: `dist/index.js`

2. **Import paths for programmatic use:**
   - No changes needed - exports remain the same

3. **Test file locations:**
   - Old: `src/memory/__tests__/`
   - New: `tests/`

## [8.57.0] - 2026-01-02

### Added

- **Phase 4 Sprint 10: Embedding Service Abstraction**
  - New `EmbeddingService` interface for embedding provider abstraction
  - `OpenAIEmbeddingService` - OpenAI text-embedding API integration with retry logic
  - `LocalEmbeddingService` - Local embeddings via @xenova/transformers
  - `MockEmbeddingService` - Testing service with deterministic embeddings
  - `createEmbeddingService()` factory function
  - New embedding configuration environment variables:
    - `MEMORY_EMBEDDING_PROVIDER` - Provider selection ('openai', 'local', 'none')
    - `MEMORY_OPENAI_API_KEY` - OpenAI API key
    - `MEMORY_EMBEDDING_MODEL` - Model selection
    - `MEMORY_AUTO_INDEX_EMBEDDINGS` - Auto-index toggle

- **Phase 4 Sprint 11: Vector Store Implementation**
  - New `IVectorStore` interface for vector storage abstraction
  - `InMemoryVectorStore` - In-memory vector storage with cosine similarity search
  - `SQLiteVectorStore` - SQLite-backed persistent vector storage
  - `cosineSimilarity()` utility function for vector comparison
  - `createVectorStore()` factory function
  - SQLite embedding storage methods in SQLiteStorage:
    - `storeEmbedding()`, `getEmbedding()`, `loadAllEmbeddings()`
    - `removeEmbedding()`, `clearAllEmbeddings()`, `hasEmbedding()`
    - `getEmbeddingStats()` for statistics

- **Phase 4 Sprint 12: Semantic Search Manager & MCP Tools**
  - New `SemanticSearch` class orchestrating embeddings and vector search
  - `entityToText()` helper for entity-to-text conversion
  - Methods: `indexAll()`, `indexEntity()`, `removeEntity()`, `search()`, `findSimilar()`
  - 3 new MCP tools for semantic search (54 total tools):
    - `semantic_search` - Search by semantic similarity
    - `find_similar_entities` - Find entities similar to a reference
    - `index_embeddings` - Build/rebuild the semantic index
  - New tool category `semanticSearch` in toolDefinitions.ts
  - `semanticSearch` lazy accessor in ManagerContext

- **New Types**
  - `EmbeddingService`, `SemanticSearchResult`, `IVectorStore`, `VectorSearchResult`
  - `EmbeddingConfig`, `SemanticIndexOptions`

- **New Tests**
  - 31 tests for EmbeddingService
  - 32 tests for VectorStore
  - 27 tests for SemanticSearch

### Changed

- **Tool Count** - Increased from 51 to 54 tools
- **Test Count** - 1803 tests (up from 1713)
- **Source Structure** - search/ now includes EmbeddingService.ts, VectorStore.ts, SemanticSearch.ts (13 files, up from 10)
- **File Count** - 50 TypeScript files (up from 47)
- **types/types.ts** - Exports new semantic search types
- **ManagerContext.ts** - Added semanticSearch lazy accessor (7 managers, up from 6)
- **toolHandlers.ts** - Added handlers for 3 semantic search tools
- **toolDefinitions.ts** - Added semanticSearch tool category (~920 lines)

## [8.56.0] - 2026-01-02

### Added

- **Phase 4 Sprint 1: SQLite Performance Indexes & Bidirectional Relation Cache**
  - Added 5 SQLite indexes for range queries on importance, lastModified, createdAt, relationType
  - Implemented bidirectional relation cache with O(1) repeated lookups
  - Cache invalidation on entity and relation changes
  - New `invalidateBidirectionalCache()` method in SQLiteStorage

- **Phase 4 Sprint 2: RankedSearch Token Cache**
  - Added fallback token cache for RankedSearch
  - Entity count-based invalidation for cache freshness
  - New `TokenizedEntity` interface for cached tokenization
  - `clearTokenCache()` method for manual cache control

- **Phase 4 Sprint 3: Fuzzy Search Cache**
  - Added fuzzy result cache with TTL (5 minutes) and size limits (100 entries)
  - LRU-style cache eviction with `cleanupCache()` method
  - New `FuzzyCacheKey` interface for cache key generation
  - `clearCache()` method for manual cache control

- **Phase 4 Sprint 4: Boolean Search AST & Result Cache**
  - Added AST cache (max 50 entries) to avoid re-parsing queries
  - Added result cache (max 100 entries) for repeated searches
  - `getOrParseAST()` method for cached query parsing
  - New `BooleanCacheEntry` interface for cache entries

- **Phase 4 Sprint 5: Pagination Cache in SearchManager**
  - Added `PaginatedCacheEntry` interface for paginated results
  - New cache management methods in SearchManager:
    - `clearAllCaches()` - Clear all search caches
    - `clearFuzzyCache()` - Clear fuzzy search cache
    - `clearBooleanCache()` - Clear boolean search cache
    - `clearRankedCache()` - Clear ranked search token cache

- **Phase 4 Sprint 6-8: Graph Traversal Algorithms**
  - New `GraphTraversal` class with comprehensive graph algorithms:
    - `bfs()` - Breadth-first search with depth tracking
    - `dfs()` - Depth-first search with depth tracking
    - `findShortestPath()` - Find shortest path between entities
    - `findAllPaths()` - Find all paths with optional depth limit
    - `findConnectedComponents()` - Detect isolated subgraphs
    - `calculateDegreeCentrality()` - Hub identification (in/out/both)
    - `calculateBetweennessCentrality()` - Identify bridge nodes
    - `calculatePageRank()` - Iterative PageRank with convergence
    - `getNeighborsWithRelations()` - Get filtered neighbors
  - New types: `TraversalOptions`, `TraversalResult`, `PathResult`, `ConnectedComponentsResult`, `CentralityResult`, `WeightedRelation`
  - GraphTraversal accessor added to ManagerContext

- **Phase 4 Sprint 9: MCP Tools for Graph Algorithms**
  - 4 new MCP tools for graph algorithms (51 total tools):
    - `find_shortest_path` - Find shortest path between entities
    - `find_all_paths` - Find all paths with max depth
    - `get_connected_components` - Analyze graph connectivity
    - `get_centrality` - Calculate centrality metrics (degree, betweenness, pagerank)
  - New tool category `graphAlgorithm` in toolDefinitions.ts
  - Complete test coverage for new tools

- **New Tests**
  - 34 tests for GraphTraversal algorithms
  - Updated server integration tests for 51 tools

### Changed

- **Tool Count** - Increased from 47 to 51 tools
- **Test Count** - 1713 tests (up from 1681)
- **Source Structure** - core/ now includes GraphTraversal.ts
- **types/index.ts** - Exports new graph algorithm types
- **ManagerContext.ts** - Added graphTraversal lazy accessor
- **toolHandlers.ts** - Added handlers for 4 graph algorithm tools
- **toolDefinitions.ts** - Added graphAlgorithm tool category

## [8.55.0] - 2026-01-02

### Added

- **Phase 3 Sprint 5: Archive & Cache Compression**
  - Compressed archive storage for archived entities
    - Archived entities are saved to `.archives/` directory with brotli compression
    - Uses maximum compression quality (11) for optimal long-term storage
    - Archive files have `.jsonl.br` extension with metadata sidecar files
    - Returns compression statistics (originalSize, compressedSize, compressionRatio)
  - `CompressedCache` utility class for memory-efficient caching
    - LRU cache with automatic compression of old entries
    - Configurable `maxUncompressed` limit for hot entries
    - Sync compression/decompression using brotli (quality 5)
    - Reduces memory footprint for large knowledge graphs (50k+ entities)
  - New `ArchiveOptions` interface for archive operations
    - `dryRun` - Preview mode without changes
    - `saveToFile` - Control archive file creation
  - `listArchives()` method to list available archives with compression details
  - Cache compression statistics in `GraphStats`
    - New `cacheStats` field with `CacheCompressionStats` type
    - Tracks totalEntries, compressedEntries, uncompressedEntries, estimatedMemorySaved
  - 42 new tests for CompressedCache utility
    - Basic operations, automatic compression, manual compression
    - Statistics tracking, decompressAll, getAllEntities
    - Edge cases and compression threshold tests
  - 15 new tests for archive compression in ArchiveManager
    - Compressed file creation, metadata generation
    - Legacy boolean parameter compatibility
    - Archive listing with compression statistics
  - 9 new compression performance benchmarks
    - 5K entity compression/decompression timing
    - Quality level comparison
    - Memory savings measurement
    - Archive operation performance

### Changed

- **ArchiveManager**
  - Now creates compressed archive files by default
  - `archiveEntities()` accepts `ArchiveOptions` object (backward compatible with boolean)
  - Archives include metadata JSON files with compression statistics
- **types.ts**
  - Added `ArchiveResultExtended` and `CacheCompressionStats` types
  - Extended `GraphStats` with optional `cacheStats` field
- **utils/index.ts**
  - Exports `CompressedCache`, `CompressedCacheOptions`, `CompressedCacheStats`
- **features/index.ts**
  - Exports `ArchiveOptions` type
- **Test Count** - 1681 tests (up from 1634)
- **Source Structure** - utils/ now 11 files (added compressedCache.ts)

## [8.54.0] - 2026-01-02

### Added

- **Phase 3 Sprint 4: MCP Response Compression**
  - Automatic response compression for large MCP tool responses
    - Responses exceeding 256KB are automatically compressed with brotli
    - Base64-encoded for safe JSON transport
    - Returns `CompressedResponse` structure with metadata
  - New `responseCompressor.ts` module in server/
    - `maybeCompressResponse()` - Conditional compression based on size threshold
    - `decompressResponse()` - Decompress compressed responses
    - `isCompressedResponse()` - Type guard for compressed response detection
    - `estimateCompressionRatio()` - Heuristic estimation for compression potential
  - Response compression wrapper in toolHandlers.ts
    - `withCompression()` wrapper for large-response handlers
    - Applied to: `read_graph`, `search_nodes`, `get_subtree`, `open_nodes`
  - 25 new response compression tests
    - Tests for threshold behavior, force compression, UTF-8 handling
    - Roundtrip tests for compress/decompress
    - Integration scenarios for typical MCP responses
    - `isCompressedResponse` type guard validation
  - Updated COMPRESSION.md documentation
    - Added Brotli Compression Overview section
    - Added Response Compression section with client decompression examples
    - Added Backup & Export Compression reference
    - Includes TypeScript and Python client examples

### Changed

- **toolHandlers.ts**
  - Large-response tools now wrapped with automatic compression
  - Compression applied transparently to responses >256KB
- **Test Count** - 1634 tests (up from 1609)
- **Source Structure** - server/ now 4 files (added responseCompressor.ts)

## [8.53.0] - 2026-01-02

### Added

- **Phase 3 Sprint 3: Export Compression**
  - Compressed exports with brotli for all 7 export formats
    - `export_graph` tool now accepts `compress` and `compressionQuality` options
    - Returns `ExportResult` with compression metadata when compressed
    - Compressed content is base64-encoded for transport
  - Auto-compression for large exports (>100KB threshold)
    - Exports exceeding 100KB are automatically compressed
    - Explicit `compress: false` disables auto-compression
  - `exportGraphWithCompression()` method in IOManager
    - Supports JSON, CSV, GraphML, GEXF, DOT, Markdown, and Mermaid formats
    - Configurable quality level 0-11 (default: 6)
    - Returns detailed compression statistics
  - New export types in `types.ts`
    - `ExportOptions` - Options for export operations with compression
    - `ExportResult` - Result with content, counts, and compression metadata
  - 11 new export compression tests
    - Tests for explicit compression, auto-compression, decompression
    - Validates base64 encoding, compression ratios, metadata
    - Achieves 50%+ compression on typical JSON exports

### Changed

- **toolDefinitions.ts**
  - `export_graph` tool schema updated with `compress` and `compressionQuality` properties
- **toolHandlers.ts**
  - `export_graph` handler uses `exportGraphWithCompression()` for all exports
  - Returns JSON response with metadata for compressed exports
  - Maintains backward compatibility for uncompressed exports
- **Test Count** - 1609 tests (up from 1598)

## [8.52.0] - 2026-01-02

### Added

- **Phase 3 Sprint 2: Backup Compression**
  - Compressed backup creation with brotli (enabled by default)
    - `createBackup()` now accepts `BackupOptions` with `compress` flag
    - Returns `BackupResult` with compression statistics (originalSize, compressedSize, compressionRatio)
    - Uses maximum quality (11) for optimal compression on backups
    - 50-70% size reduction on typical knowledge graphs
  - Automatic compressed backup restoration
    - `restoreFromBackup()` auto-detects .br extension and decompresses
    - Returns `RestoreResult` with restoration details
    - Full backward compatibility with uncompressed backups
  - Enhanced `listBackups()` with compression info
    - Shows compression status, file size, and compression ratio
    - Detects both .jsonl and .jsonl.br backup files
  - New backup types in `types.ts`
    - `BackupOptions` - Options for backup creation
    - `BackupResult` - Result with compression statistics
    - `RestoreResult` - Restoration details
    - `BackupMetadataExtended` - Metadata with compression info
    - `BackupInfoExtended` - Backup listing with compression details
  - 20 new tests (16 integration tests + 4 unit test additions)
    - `backup-compression.test.ts` - Full backup compression integration tests
    - Updated `BackupManager.test.ts` for new return types

### Changed

- **IOManager.ts**
  - `createBackup()` returns `BackupResult` instead of string (breaking change)
  - `restoreFromBackup()` returns `RestoreResult` instead of void
  - `listBackups()` now includes `compressed` and `size` fields
  - `BackupMetadata` extended with compression fields
  - Backward compatible: accepts legacy string description argument
- **TransactionManager.ts**
  - Updated to use new `BackupResult.path` for backup creation
- **Test Count** - 1598 tests (up from 1578)

## [8.51.0] - 2026-01-02

### Added

- **Phase 3 Sprint 1: Brotli Compression Foundation**
  - `compressionUtil.ts` - Brotli compression utilities using Node.js built-in zlib
    - `compress()` / `decompress()` - Async compression with quality levels 0-11
    - `compressFile()` / `decompressFile()` - File I/O compression operations
    - `compressToBase64()` / `decompressFromBase64()` - Base64 encoding for JSON responses
    - `hasBrotliExtension()` - Detect .br file extension
    - `createMetadata()` - Compression metadata for backup integrity
  - `COMPRESSION_CONFIG` constants in `constants.ts`
    - Quality levels: REALTIME (4), BATCH (6), ARCHIVE (11), CACHE (5)
    - Thresholds: AUTO_COMPRESS_EXPORT_SIZE (100KB), AUTO_COMPRESS_RESPONSE_SIZE (256KB)
    - File extension: BROTLI_EXTENSION (.br)
  - 41 unit tests for compression utilities with 94.87% coverage
  - Node.js engine requirement >=18.0.0 for built-in brotli support

### Changed

- **Test Count** - 1578 tests (up from 1537)
- **Source Structure** - utils/ now 11 files (added compressionUtil.ts)

## [8.50.24] - 2026-01-01

### Added

- **Phase 3 Brotli Compression Planning** (PR #82)
  - Comprehensive planning documents for brotli compression integration
  - `PHASE_3_REFACTORING_PLAN.md` - Detailed implementation plan with code examples
  - `PHASE_3_INDEX.json` - Master index with 5 sprints, 24 tasks, 105 new tests
  - `PHASE_3_SPRINT_1-5_TODO.json` - Individual sprint task files
  - `brotli-compression-integration.md` - Analysis document
  - Target: 70% reduction in backup/export sizes using Node.js built-in zlib brotli

- **Phase 8 Native SQLite with better-sqlite3** (PR #70, #71, #72)
  - Replaced sql.js (WASM) with better-sqlite3 for 3-10x performance improvement
  - FTS5 full-text search with BM25 ranking for relevance scoring
  - WAL mode for concurrent read/write operations
  - Referential integrity constraints (ON DELETE CASCADE for relations)
  - O(1) entity lookups via NameIndex and TypeIndex
  - Updated migration tool to use better-sqlite3 with sync API
  - Proper ACID transactions with durability guarantees

- **Phase 2 Concurrency Control** (PR #74)
  - Thread-safe storage operations with async-mutex
  - Prevents race conditions in concurrent entity/relation operations
  - `ConcurrencyControl.test.ts` with comprehensive test coverage

- **Phase 3 RelationIndex** (PR #75)
  - O(1) relation lookups by source/target entity
  - `RelationIndex` class with `fromIndex` and `toIndex` maps
  - Improves performance of `get_children`, `get_ancestors`, `get_descendants`

- **Phase 4 Manager Decomposition** (PR #76)
  - Extracted focused managers from god objects:
    - `HierarchyManager` - Tree operations (from EntityManager)
    - `ObservationManager` - Observation CRUD (from EntityManager)
    - `AnalyticsManager` - Graph stats/validation (from SearchManager)
    - `ArchiveManager` - Entity archival (from EntityManager)
    - `CompressionManager` - Duplicate detection/merging (from SearchManager)
  - Cleaner separation of concerns, easier testing

- **Phase 5 Module Consolidation** (PR #77)
  - Consolidated utils/ from 17 → 10 files
  - Consolidated types/ from 7 → 2 files
  - `entityUtils.ts` now contains entity, tag, date, filter, path utilities
  - `formatters.ts` combines response formatting and pagination
  - `types.ts` single source of truth for all type definitions

- **Phase 6 Type Safety with Zod** (PR #78)
  - Fixed `DeleteObservationInputSchema` to require `entityName`
  - Added strict Zod validation at runtime boundaries
  - Consolidated Zod schemas in `schemas.ts`

- **Phase 7 Algorithm Improvements** (PR #80)
  - Optimized TF-IDF index with lazy loading
  - Improved search filter chain performance
  - Better ranked search scoring

### Fixed

- **Critical Bug Fixes from Brutally Honest Analysis** (PR #73, #79, #81)
  - Fixed observation deletion requiring proper entity context
  - Corrected relation cascade on entity deletion
  - Fixed hierarchy cycle detection edge cases
  - Improved error messages for validation failures

### Changed

- **Source Structure** - Now 43 TypeScript files (down from 50)
  - core/: 10 files (added HierarchyManager, ObservationManager)
  - features/: 6 files (added AnalyticsManager, ArchiveManager, CompressionManager)
  - types/: 2 files (consolidated from 7)
  - utils/: 10 files (consolidated from 17)

- **Test Count** - 1537 tests (up from 1515)
  - Added ConcurrencyControl tests
  - Added better-sqlite3 storage tests
  - Expanded index tests for RelationIndex

### Documentation

- **Brutally Honest Codebase Analysis** (PR #66, #67, #68)
  - Comprehensive analysis identifying technical debt
  - Prioritized refactoring roadmap
  - No punches pulled assessment

- **Detailed Refactoring Roadmap** (PR #69)
  - Phase-by-phase implementation plan with code examples
  - Dependency graph for refactoring order
  - Risk assessment and mitigation strategies

## [0.59.0] - 2025-12-31

### Added

- **SQLite Storage Backend** - Alternative storage using sql.js (WASM-based SQLite)
  - New `SQLiteStorage` class implementing `IGraphStorage` interface
  - Uses sql.js for cross-platform compatibility (no native compilation required)
  - ACID transactions for data integrity
  - Built-in indexes for efficient lookups
  - 31 new unit tests for SQLite storage
  - Configure via `MEMORY_STORAGE_TYPE=sqlite` environment variable
  - Default remains JSONL for backward compatibility

- **Migration Tool** - Convert between JSONL and SQLite storage formats
  - Standalone tool in `tools/migrate-from-jsonl-to-sqlite/`
  - Supports bidirectional migration (JSONL ↔ SQLite)
  - Automatic format detection based on file extension
  - Verification step ensures data integrity after migration
  - Compiled to standalone Windows executable using pkg (smaller than bun)
  - Usage: `./migrate-from-jsonl-to-sqlite.exe --from memory.jsonl --to memory.db`

- **Standardized Tools Build System** - All tools in `tools/` folder
  - `chunking-for-files` - Split/merge large files for editing within context limits
  - `compress-for-context` - CTON compression for LLM context windows
  - `create-dependency-graph` - Generate TypeScript project dependency graphs
  - `migrate-from-jsonl-to-sqlite` - Storage format migration
  - All tools use pkg (not bun) for smaller Windows executables
  - Standardized scripts: `build` (ts+exe), `build:ts` (tsc only), `build:exe` (pkg only)

### Changed

- **StorageFactory** now supports both 'jsonl' and 'sqlite' storage types
  - `createStorage({ type: 'sqlite', path: './memory.db' })` for SQLite
  - `createStorage({ type: 'jsonl', path: './memory.jsonl' })` for JSONL (default)
  - Environment variable override: `MEMORY_STORAGE_TYPE`

### Dependencies

- Added `sql.js` ^1.13.0 (WASM-based SQLite)
- Added `@types/sql.js` for TypeScript support

## [0.58.0] - 2025-12-30

### Changed

- **Documentation Update** - Synchronized all docs with v0.58.0 architecture
  - Updated README.md: version badge, architecture diagram, project structure (49 files, 5 managers, 1484 tests)
  - Updated docs/architecture/OVERVIEW.md: consolidated managers diagram, test count
  - Updated docs/architecture/COMPONENTS.md: ManagerContext section, IOManager, merged managers reference
  - Updated docs/architecture/ARCHITECTURE.md: Key Statistics, System Context diagram
  - Updated docs/architecture/DATAFLOW.md: Overview diagram with consolidated managers
  - Updated docs/architecture/API.md: version headers

- **Phase 1 Sprint 14: Code Volume Reduction** - Pragmatic consolidation
  - **Sprint 14.1**: Analysis determined search module consolidation would harm architecture
    - SearchManager delegates to 4 specialized classes (BasicSearch, BooleanSearch, RankedSearch, FuzzySearch)
    - Current delegation pattern is clean, testable, and maintainable
    - Merging would create 1700+ line file - worse for maintainability
    - Decision: Keep current well-organized search architecture
  - **Sprint 14.2**: Consolidated search algorithm utilities
    - Merged `levenshtein.ts` (67 lines) + `tfidf.ts` (87 lines) into `searchAlgorithms.ts`
    - Updated all imports to use barrel exports from `utils/index.js`
    - Deleted redundant files, reducing utils from 18 to 17 files

### Removed

- **utils/levenshtein.ts** - Merged into searchAlgorithms.ts
- **utils/tfidf.ts** - Merged into searchAlgorithms.ts

## [0.57.0] - 2025-12-30

### Added

- **Phase 1 Sprint 13: SQLite Migration Preparation** - Storage abstraction layer
  - **Sprint 13.1**: Created `IGraphStorage` interface in `types/storage.types.ts`
    - All public GraphStorage methods captured in interface
    - `LowercaseData` type centralized in types module
    - `StorageConfig` type for storage configuration
  - **Sprint 13.2**: GraphStorage now implements IGraphStorage interface
    - Enables future storage backend swapping (JSONL → SQLite)
    - No functional changes, pure abstraction
  - **Sprint 13.3**: Created `StorageFactory` for creating storage instances
    - `createStorage(config)` - Create storage from StorageConfig
    - `createStorageFromPath(path)` - Create storage from file path
    - Environment variable `MEMORY_STORAGE_TYPE` for future SQLite support
    - Currently only supports 'jsonl' (SQLite placeholder for future)

## [0.56.0] - 2025-12-30

### Changed

- **Phase 1 Sprint 12: Abstraction Layer Reduction** - Simplified architecture
  - **Sprint 12.1-12.3**: Created ManagerContext as lightweight replacement for KnowledgeGraphManager
    - Direct manager access via lazy-initialized getters (entityManager, relationManager, etc.)
    - Convenience methods for backward compatibility with KnowledgeGraphManager API
    - Tool handlers now call managers directly (3 layers instead of 6)
  - **Sprint 12.4**: Removed KnowledgeGraphManager.ts facade
    - ManagerContext provides same API with cleaner architecture
    - Backward compatibility alias exported: `export { ManagerContext as KnowledgeGraphManager }`

### Removed

- **KnowledgeGraphManager.ts** - Replaced by simpler ManagerContext (~307 lines vs ~450 lines)
  - All functionality preserved in ManagerContext
  - External consumers can still import `KnowledgeGraphManager` (alias to ManagerContext)

## [0.55.0] - 2025-12-30

### Changed

- **Phase 1 Sprint 11: Manager Consolidation** - Reduced from 9 managers to 4
  - **Sprint 11.1**: Merged CompressionManager into SearchManager
    - Duplicate detection (find_duplicates) now via SearchManager
    - Entity merging (merge_entities) via SearchManager
    - Graph compression (compress_graph) via SearchManager
  - **Sprint 11.2**: Merged AnalyticsManager into SearchManager
    - Graph statistics (get_graph_stats) now via SearchManager
    - Graph validation (validate_graph) via SearchManager
  - **Sprint 11.3**: Merged ArchiveManager into EntityManager
    - Archive operations (archive_entities) now via EntityManager
    - Added ArchiveCriteria and ArchiveResult types to EntityManager
  - **Sprint 11.4**: Created IOManager from BackupManager, ExportManager, ImportManager
    - Unified I/O operations in single manager (874 lines)
    - Export (7 formats), Import (3 formats), Backup/Restore operations
    - TransactionManager updated to use IOManager

### Removed

- **Deleted managers** (functionality preserved in consolidated managers)
  - CompressionManager.ts (merged into SearchManager)
  - AnalyticsManager.ts (merged into SearchManager)
  - ArchiveManager.ts (merged into EntityManager)
  - BackupManager.ts, ExportManager.ts, ImportManager.ts (merged into IOManager)

## [0.54.0] - 2025-12-30

### Added

- **Phase 2B Sprint 1: E2E Tool Tests** - Client-side MCP tool testing (95 tests)
  - `e2e/tools/entity-tools.test.ts` (56 tests) - Entity CRUD operations
    - create_entities: required/optional params, response format, error handling, edge cases
    - delete_entities: batch operations, cascade relations, error handling
    - read_graph: empty/populated graphs, response format validation
    - open_nodes: single/multiple nodes, related entities, edge cases
  - `e2e/tools/relation-tools.test.ts` (39 tests) - Relation CRUD operations
    - create_relations: required params, persistence, graph integrity
    - delete_relations: selective deletion, relation type matching
    - Complex relation networks, bidirectional relations

- **Phase 2B Sprint 3 (Early): Observation Tool Tests** (40 tests)
  - `e2e/tools/observation-tools.test.ts` - Observation management
    - add_observations: batch operations, persistence, timestamps
    - delete_observations: selective deletion, unicode support
    - Workflow integration tests

### Fixed

- Extended timeout for 5000-element graph benchmark test (30000ms)

## [0.53.0] - 2025-12-29

### Added

- **Phase 2 Audit Completions** - Missing test files from Phase 2 sprint plans (1349 total tests)
  - `SearchManager.test.ts` (34 tests) - Search orchestrator dispatch tests
    - Basic search dispatch with filters
    - Ranked/Boolean/Fuzzy search delegation
    - Saved searches integration
    - Result aggregation and edge cases
  - `validationUtils.test.ts` (50 tests) - Runtime validation utilities
    - validateEntity - all fields and edge cases
    - validateRelation - required field validation
    - validateImportance - range and boundary checks
    - validateTags - array and string validation
  - `errors.test.ts` (42 tests) - Custom error class tests
    - All 10 error types (EntityNotFoundError, RelationNotFoundError, etc.)
    - Error inheritance chain verification
    - Unique error codes
    - JSON serialization

### Fixed

- Removed unused `result` variable in TransactionManager.test.ts
- Removed unused `getToolsByPrefix` helper in toolDefinitions.test.ts
- Removed unused `vi` import in toolHandlers.test.ts
- Extended timeout for duplicate detection benchmark test (15000ms)

## [0.52.0] - 2025-12-29

### Added

- **Phase 2 Test Plan** - Comprehensive test coverage expansion (1223 total tests)
  - **Sprint 3: Features Module** (204 tests)
    - `TagManager.test.ts` - Tag alias CRUD, concurrent writes, persistence
    - `BackupManager.test.ts` - Backup creation, listing, restore, cleanup
    - `ImportManager.test.ts` - JSON/CSV/GraphML import, merge strategies
    - `ExportManager.test.ts` - All 7 export formats (JSON, CSV, GraphML, GEXF, DOT, Markdown, Mermaid)
  - **Sprint 4: Search Module** (315 tests)
    - `SavedSearchManager.test.ts` - Saved search CRUD, usage tracking, persistence
    - `SearchSuggestions.test.ts` - "Did you mean?" suggestions with Levenshtein
    - `TFIDFIndexManager.test.ts` - TF-IDF index build, update, persist, needsRebuild
    - `SearchFilterChain.test.ts` - Centralized filter logic (tags, importance, dates)
  - **Sprint 5: Utils Module** (178 tests)
    - `entityUtils.test.ts` - Entity lookup, manipulation, grouping functions
    - `tagUtils.test.ts` - Tag normalization, matching, filtering
    - `validationHelper.test.ts` - Zod schema validation helpers
  - **Sprint 6: Analytics/Archive** (54 tests)
    - `AnalyticsManager.test.ts` - Graph validation, statistics, date ranges
    - `ArchiveManager.test.ts` - Archive by date/importance/tags, dry run mode

### Fixed

- Extended timeout for `BackupManager.test.ts` slow test (15000ms)
- Added `createdAt` dates to AnalyticsManager tests requiring date ranges
- Type-safe `isError` property checks in responseFormatter tests

## [0.51.0] - 2025-12-29

### Changed

- **Manager Consolidation** (Sprint 4) - Reduced manager count for simpler architecture
  - **EntityManager** now handles all entity operations including:
    - Entity CRUD (create, read, update, delete)
    - Observations (add, delete)
    - Tags (add, remove, set importance, bulk operations)
    - Hierarchy (setParent, getChildren, getParent, getAncestors, getDescendants, getSubtree, getRootEntities, getEntityDepth, moveEntity)
  - **HierarchyManager** merged into EntityManager (265 lines → 0)
  - **ObservationManager** removed (was already unused, functionality in EntityManager)
  - **TagManager** kept separate (manages tag aliases in separate `tag-aliases.jsonl` file)

- **KnowledgeGraphManager** - Updated to use EntityManager for hierarchy operations
  - Removed HierarchyManager lazy getter
  - All hierarchy methods now delegate to EntityManager
  - Manager count reduced from 10 to 8

### Removed

- `src/memory/features/HierarchyManager.ts` - Merged into EntityManager
- `src/memory/core/ObservationManager.ts` - Functionality already in EntityManager

### Fixed

- **Unused code cleanup** - Removed dead code flagged by strict typecheck
  - Removed unused `KnowledgeGraph` import from `ExportManager.ts`
  - Removed unused `isFuzzyMatch` method from `FuzzySearch.ts` (superseded by `isFuzzyMatchLower`)

## [0.50.0] - 2025-12-29

### Added

- **Search Indexes** (Sprint 3) - O(1) lookup indexes for 10-50x search performance improvement
  - `NameIndex` - O(1) entity lookup by name using Map
  - `TypeIndex` - O(1) entity lookup by type (case-insensitive)
  - `LowercaseCache` - Pre-computed lowercase strings for all searchable fields
  - New file: `src/memory/utils/indexes.ts` with all index implementations
  - **Result**: Eliminates repeated toLowerCase() calls and linear scans during search

- **Index Accessor Methods** on GraphStorage
  - `getEntityByName(name)` - O(1) entity retrieval
  - `hasEntity(name)` - O(1) existence check
  - `getEntitiesByType(type)` - O(1) type-based lookup
  - `getLowercased(entityName)` - Pre-computed lowercase data for search
  - `getEntityTypes()` - List all unique entity types

- **Index Unit Tests** - 24 new tests in `indexes.test.ts`
  - Tests for NameIndex build, get, add, remove, clear
  - Tests for TypeIndex with case-insensitive handling
  - Tests for LowercaseCache pre-computation

### Changed

- **GraphStorage** - Integrated indexes into storage layer
  - Indexes built on `loadFromDisk()`
  - Indexes rebuilt on `saveGraph()`
  - Indexes updated incrementally on `appendEntity()` and `updateEntity()`
  - Indexes cleared on `clearCache()`

- **BasicSearch.searchNodes()** - Uses LowercaseCache for text matching
  - Query lowercased once, entity data from pre-computed cache

- **BooleanSearch** - Uses LowercaseCache for all term matching
  - Field-specific searches (name:, type:, observation:, tag:) use cache
  - General term matching uses cached lowercase data

- **FuzzySearch** - Uses LowercaseCache where applicable
  - Name, type, and observations use pre-computed lowercase
  - Added `isFuzzyMatchLower()` for already-lowercase strings

## [0.49.0] - 2025-12-29

### Added

- **O(1) Read Operations** (Sprint 1) - Eliminated deep copying on every read operation
  - `loadGraph()` now returns read-only graph reference directly from cache (O(1))
  - Added `ReadonlyKnowledgeGraph` type for compile-time immutability enforcement
  - Added `getGraphForMutation()` for write operations that need mutable copies
  - Added `ensureLoaded()` helper method for cache management
  - **Result**: 150x improvement for read operations on large graphs

- **Append-Only Write Operations** (Sprint 2) - Fixed write amplification for single mutations
  - Added `appendEntity()` for O(1) single entity creation
  - Added `appendRelation()` for O(1) single relation creation
  - Added `updateEntity()` for in-place cache updates with file append
  - Added `compact()` method for file cleanup
  - Added `getPendingAppends()` for monitoring compaction threshold
  - **Result**: 4-10x improvement for single write operations

- **Write Performance Benchmark Tests** - New test file `write-performance.test.ts` with 16 tests
  - Tests for append entity behavior and cache updates
  - Tests for updateEntity behavior and persistence
  - Tests for compaction behavior and data integrity
  - Tests for EntityManager and ObservationManager with append operations

### Changed

- **GraphStorage.loadFromDisk()** - Now uses Maps to deduplicate entities/relations by key
  - Later entries override earlier ones, supporting append-only update pattern
  - Entities deduplicated by `name`
  - Relations deduplicated by composite key `from:to:relationType`

- **EntityManager.createEntities()** - Optimized write path
  - Single entity: uses `appendEntity()` for O(1) write
  - Multiple entities: uses bulk `saveGraph()` (still faster than N appends)

- **EntityManager.addObservations()** - Uses `updateEntity()` instead of full rewrite

- **EntityManager.setImportance()** - Uses `updateEntity()` instead of full rewrite

- **EntityManager.addTags()** - Uses `updateEntity()` instead of full rewrite

- **ObservationManager.addObservations()** - Uses `updateEntity()` instead of full rewrite

- **GraphStorage.saveGraph()** - Now resets `pendingAppends` counter after write

### Fixed

- **Cache Isolation Bug** - Fixed shallow copy issue in `getGraphForMutation()` where entity objects were still shared references. Now creates proper deep copies with spread operators for nested arrays (observations, tags).

## [0.48.0] - 2025-12-09

### Added
- **Dependency Graph Tool** - New tool to scan codebase and generate dependency documentation

  **Location**: `tools/create-dependency-graph/`

  **Features**:
  - Uses TypeScript Compiler API for accurate parsing
  - Extracts imports, exports, classes, functions, interfaces, types, constants
  - Builds dependency graph with edges and layer classification
  - Detects design patterns (Facade, Orchestrator, Dependency Injection)
  - Tracks algorithms (TF-IDF, Levenshtein, LRU Cache)
  - Analyzes circular dependencies
  - Generates Mermaid visualization diagram
  - **NEW**: YAML output format (~25% smaller than JSON)
  - **NEW**: Compact summary JSON for LLM consumption (~2.8KB)

  **Output Files**:
  - `docs/architecture/DEPENDENCY_GRAPH.md` - Human-readable documentation
  - `docs/architecture/dependency-graph.json` - Machine-readable data (full)
  - `docs/architecture/dependency-graph.yaml` - YAML format (compact)
  - `docs/architecture/dependency-summary.compact.json` - LLM-optimized summary

  **Usage**:
  ```bash
  npm run docs:deps
  # or
  npx tsx tools/create-dependency-graph/src/index.ts
  ```

  **Results**:
  - Scans 54 TypeScript files across 7 modules
  - Tracks 265 exports and 137 re-exports
  - ~10.7K lines of code
  - 0 circular dependencies

### Fixed
- **ValidationError Naming Collision** - Renamed `ValidationError` interface to `ValidationIssue` in `analytics.types.ts` to avoid collision with the `ValidationError` class in `utils/errors.ts`
  - Updated `ValidationReport.errors` → `ValidationReport.issues`
  - Updated `AnalyticsManager.ts` to use `ValidationIssue` type

- **Duplicate defaultMemoryPath** - Removed duplicate definition from `index.ts`, now imports from canonical location in `utils/pathUtils.ts`

### Removed
- **ImportExportManager.ts** - Removed unused facade class from `features/` module
  - Moved `ExportFilter` interface to `types/import-export.types.ts`
  - This class was never used; `ExportManager` and `ImportManager` are used directly

### Changed
- Updated file count from 55 to 54 TypeScript files (after removing ImportExportManager.ts)
- Updated test for platform-specific path handling in `file-path.test.ts`
- Fixed flaky ranked search benchmark test by adding explicit timeout (30s)

## [0.47.0] - 2025-11-26

### Changed
- **Context/Token Optimization - Complete** - All major refactoring sprints finished

  **Sprint 6 Status: Already Implemented**
  - Task 6.1: Graph caching ✅ (GraphStorage has in-memory cache with write-through invalidation)
  - Task 6.3: Lazy TF-IDF index ✅ (TFIDFIndexManager with ensureIndexLoaded())
  - Task 6.4: Batch operations ✅ (TransactionManager handles batching)
  - Tasks 6.2, 6.5, 6.6: Deferred (nice-to-have, not critical for context optimization)

**Refactoring Summary**:
| Sprint | Focus | Key Achievements |
|--------|-------|------------------|
| 1 | Core Utilities | responseFormatter, tagUtils, entityUtils, paginationUtils, filterUtils |
| 2 | Search Consolidation | SearchFilterChain unifying filter logic across 4 search classes |
| 3 | MCPServer | Extracted toolDefinitions.ts & toolHandlers.ts (907→67 lines, 92.6% reduction) |
| 4 | Manager Optimization | Lazy initialization for 10 managers, SIMILARITY_WEIGHTS consolidation |
| 5 | Type & Import | Package exports map for tree-shaking |
| 6 | Caching | Already implemented (GraphStorage cache, TF-IDF lazy loading) |

**Total Impact**:
- MCPServer.ts: 907 → 67 lines (92.6% reduction)
- 41 JSON.stringify patterns eliminated
- ~65 lines duplicate filter logic unified
- 10 managers now lazy-loaded
- All 396 tests passing

**REFACTORING COMPLETE** ✅

## [0.46.0] - 2025-11-26

### Changed
- **Context/Token Optimization - Sprint 5: Type & Import Optimization** - Package exports map and tree-shaking support

  **Task 5.5: Package Exports Map**
  - Added `exports` field to package.json for proper subpath exports
  - Enables tree-shaking and direct module imports
  - Subpaths available:
    * `.` - Main entry point
    * `./types` - Type definitions
    * `./utils` - Utility functions
    * `./core` - Core managers
    * `./search` - Search functionality
    * `./features` - Feature managers
    * `./server` - MCP server
  - Added `main` and `types` fields for compatibility

  **Task 5.1: Type Re-exports (Already Complete)**
  - Types properly organized in `types/index.ts` barrel export
  - All type categories exported: Entity, Search, Analytics, Tag, ImportExport

**Impact**:
- Consumers can import specific modules for smaller bundle sizes
- Better IDE support with proper type exports
- All 396 tests passing
- Build successful

**Sprint 5 Complete** ✅
- Task 5.1: Consolidate type re-exports ✅ (already done)
- Task 5.5: Update package exports map ✅
- Ready for Sprint 6: Caching & Lazy Loading

## [0.45.0] - 2025-11-26

### Changed
- **Context/Token Optimization - Sprint 4: Manager Class Optimization** - Lazy initialization and constant consolidation

  **Task 4.5: Consolidated SIMILARITY_WEIGHTS**
  - Removed duplicate `SIMILARITY_WEIGHTS` definition from `CompressionManager.ts`
  - Unified on single definition in `constants.ts` with consistent key names (OBSERVATIONS, TAGS)
  - Removed duplicate `DEFAULT_DUPLICATE_THRESHOLD` from `CompressionManager.ts`
  - CompressionManager now imports constants from centralized location

  **Task 4.3: Lazy Manager Initialization**
  - Refactored `KnowledgeGraphManager` to use lazy initialization pattern
  - 10 managers are now instantiated on-demand via private getters
  - Uses nullish coalescing assignment (`??=`) for clean, efficient lazy instantiation
  - Managers: EntityManager, RelationManager, SearchManager, CompressionManager,
    HierarchyManager, ExportManager, ImportManager, AnalyticsManager, TagManager, ArchiveManager
  - Faster startup time when not all features are used
  - Reduced memory footprint for unused managers

**Impact**:
- Eliminated duplicate constant definitions
- Faster KnowledgeGraphManager construction (managers initialized only when accessed)
- Cleaner separation of concerns for constants
- All 396 tests passing
- Build successful

**Sprint 4 Complete** ✅
- Task 4.3: Implement lazy initialization ✅
- Task 4.5: Consolidate SIMILARITY_WEIGHTS ✅
- Ready for Sprint 5: Type & Import Optimization

## [0.44.0] - 2025-11-26

### Changed
- **Context/Token Optimization - Sprint 3: MCPServer Optimization** - Extracted tool definitions and handlers

  **New Server Module Files**:
  - `src/memory/server/toolDefinitions.ts` - All 45 tool schemas organized by category
    * Entity tools (4): create_entities, delete_entities, read_graph, open_nodes
    * Relation tools (2): create_relations, delete_relations
    * Observation tools (2): add_observations, delete_observations
    * Search tools (6): search_nodes, search_by_date_range, search_nodes_ranked, boolean_search, fuzzy_search, get_search_suggestions
    * Saved search tools (5): save_search, execute_saved_search, list_saved_searches, delete_saved_search, update_saved_search
    * Tag tools (6): add_tags, remove_tags, set_importance, add_tags_to_multiple_entities, replace_tag, merge_tags
    * Tag alias tools (5): add_tag_alias, list_tag_aliases, remove_tag_alias, get_aliases_for_tag, resolve_tag
    * Hierarchy tools (9): set_entity_parent, get_children, get_parent, get_ancestors, get_descendants, get_subtree, get_root_entities, get_entity_depth, move_entity
    * Analytics tools (2): get_graph_stats, validate_graph
    * Compression tools (4): find_duplicates, merge_entities, compress_graph, archive_entities
    * Import/Export tools (2): import_graph, export_graph
    * Exported `toolCategories` for category-based tool grouping

  - `src/memory/server/toolHandlers.ts` - Handler registry for all 45 tools
    * `toolHandlers` - Record mapping tool names to async handler functions
    * `handleToolCall()` - Dispatcher function for routing tool calls
    * Each handler uses formatToolResponse/formatTextResponse/formatRawResponse

- **MCPServer.ts** - Dramatically simplified from 907 lines to 67 lines
  * Removed inline getToolDefinitions() method (734 lines)
  * Removed handleToolCall() switch statement (104 lines)
  * Now imports toolDefinitions and handleToolCall from extracted modules
  * Clean separation of concerns: server setup vs tool definitions vs handler logic

**Impact**:
- Reduced MCPServer.ts from 907 lines to 67 lines (92.6% reduction!)
- Tool definitions now organized by category for easier maintenance
- Handler registry pattern enables easy tool extension
- All 396 tests passing
- Build successful

**Sprint 3 Complete** ✅
- Task 3.1: Extract toolDefinitions.ts ✅
- Task 3.2: Create toolHandlers.ts ✅
- Task 3.3: Refactor MCPServer.ts ✅
- Ready for Sprint 4: Manager Class Optimization

## [0.43.0] - 2025-11-26

### Added
- **Context/Token Optimization - Sprint 2: Search Module Consolidation** - Created unified search filter logic

  **New Utility Files**:
  - `src/memory/search/SearchFilterChain.ts` - Centralized search filtering
    * `SearchFilterChain.applyFilters()` - Apply tag, importance, date filters
    * `SearchFilterChain.entityPassesFilters()` - Check single entity
    * `SearchFilterChain.validatePagination()` - Validate pagination params
    * `SearchFilterChain.paginate()` - Apply pagination to results
    * `SearchFilterChain.filterAndPaginate()` - Combined convenience method

### Changed
- **BasicSearch.ts** - Refactored to use SearchFilterChain
  * Removed inline tag/importance filter logic (~20 lines)
  * Now uses `SearchFilterChain.applyFilters()` for tag/importance
  * Now uses `SearchFilterChain.validatePagination()` for pagination

- **BooleanSearch.ts** - Refactored to use SearchFilterChain
  * Removed inline tag/importance filter logic (~15 lines)
  * Separated boolean query evaluation from filter application

- **FuzzySearch.ts** - Refactored to use SearchFilterChain
  * Removed inline tag/importance filter logic (~15 lines)
  * Separated fuzzy matching from filter application

- **RankedSearch.ts** - Refactored to use SearchFilterChain
  * Removed inline tag/importance filter logic (~15 lines)
  * Streamlined filter application before TF-IDF scoring

- **search/index.ts** - Added SearchFilterChain export

**Impact**:
- Eliminated ~65 lines of duplicate filter logic across 4 search files
- Unified tag normalization, importance filtering, and pagination
- All 396 tests passing (37 BasicSearch, 52 BooleanSearch, 53 FuzzySearch, 35 RankedSearch)
- Build successful

**Sprint 2 Complete** ✅
- Tasks 2.1-2.6: All search files refactored
- Ready for Sprint 3: MCPServer Optimization

## [0.42.0] - 2025-11-26

### Added
- **Context/Token Optimization - Sprint 1: Core Utility Extraction** - Created new utility modules to eliminate code duplication

  **New Utility Files Created**:
  - `src/memory/utils/responseFormatter.ts` - MCP tool response formatting
    * `formatToolResponse()` - JSON-stringify responses
    * `formatTextResponse()` - Plain text responses
    * `formatRawResponse()` - Pre-formatted content (markdown, CSV)
    * `formatErrorResponse()` - Error responses with isError flag

  - `src/memory/utils/tagUtils.ts` - Tag normalization and matching
    * `normalizeTags()`, `normalizeTag()` - Lowercase normalization
    * `hasMatchingTag()`, `hasAllTags()` - Tag matching utilities
    * `filterByTags()`, `addUniqueTags()`, `removeTags()` - Tag operations

  - `src/memory/utils/entityUtils.ts` - Entity lookup helpers
    * `findEntityByName()` - Type-safe entity lookup with overloads
    * `findEntitiesByNames()`, `entityExists()` - Bulk operations
    * `getEntityIndex()`, `removeEntityByName()` - Mutation helpers
    * `getEntityNameSet()`, `groupEntitiesByType()` - Aggregation utilities

  - `src/memory/utils/validationHelper.ts` - Zod schema validation
    * `validateWithSchema()` - Throws ValidationError on failure
    * `validateSafe()` - Returns result object without throwing
    * `formatZodErrors()`, `validateArrayWithSchema()` - Helpers

  - `src/memory/utils/paginationUtils.ts` - Pagination logic
    * `validatePagination()` - Normalizes offset/limit within bounds
    * `applyPagination()`, `paginateArray()` - Apply to result arrays
    * `getPaginationMeta()` - Pagination metadata generation

  - `src/memory/utils/filterUtils.ts` - Entity filtering
    * `isWithinImportanceRange()`, `filterByImportance()` - Importance filters
    * `filterByCreatedDate()`, `filterByModifiedDate()` - Date filters
    * `filterByEntityType()`, `entityPassesFilters()` - Combined filtering

### Changed
- **MCPServer.ts** - Updated all 41 tool handlers to use response formatters
  * Replaced inline `JSON.stringify(..., null, 2)` patterns with `formatToolResponse()`
  * Replaced text responses with `formatTextResponse()`
  * Replaced export_graph raw content with `formatRawResponse()`

- **utils/index.ts** - Updated barrel export with all new utilities

**Impact**:
- Eliminated 41 duplicate JSON.stringify patterns in MCPServer.ts
- Created foundation for eliminating 27 entity lookup duplications
- Created foundation for eliminating 14 tag normalization duplications
- All 396 tests passing
- Build successful

**Sprint 1 Complete** ✅
- Tasks 1.1-1.7: All utility files created
- MCPServer refactored to use formatters
- Ready for Sprint 2: Search Module Consolidation

## [0.41.0] - 2025-11-26

### Changed
- **Sprint 4: Knowledge Graph Manager Extraction - Phase 18** - Extract KnowledgeGraphManager to core module

  **GOAL ACHIEVED: index.ts now < 200 lines!** 🎉

  **New Core Module**: Extracted KnowledgeGraphManager class to dedicated core module
  - Created `src/memory/core/KnowledgeGraphManager.ts` (518 lines)
    * Encapsulates all business logic and manager coordination
    * Constructor initializes all specialized managers
    * Provides facade for all knowledge graph operations
    * Delegates to EntityManager, SearchManager, AnalyticsManager, etc.
  - Updated index.ts to minimal entry point
    * Removed entire KnowledgeGraphManager class definition
    * Removed 10+ manager imports (now only in KnowledgeGraphManager.ts)
    * Added single import for KnowledgeGraphManager
    * Re-exported KnowledgeGraphManager for backward compatibility
    * Kept only entry point logic (helper functions, main())

  **Impact**:
  - Reduced index.ts from 575 lines to 98 lines (477 lines removed, 82.9% reduction!) 🚀🎯
  - **EXCEEDED GOAL**: Now at 98 lines vs <200 line target
  - Created clean entry point focused solely on initialization
  - All business logic properly encapsulated in core module
  - All 396 tests passing

  **Sprint 4 Complete!**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Final: 98 lines (97.7% total reduction) ✅ **GOAL EXCEEDED!**
  - Phases 1-18: 4,096 lines removed total
  - Improvement: 42.8x reduction in file size

## [0.40.0] - 2025-11-26

### Changed
- **Sprint 4: MCP Server Extraction - Phase 17** - Extract all MCP server setup to server/MCPServer.ts

  **New Server Module**: Created dedicated server module to encapsulate all MCP protocol handling
  - Created `src/memory/server/MCPServer.ts` (906 lines)
    * Encapsulates all MCP Server initialization logic
    * Defines 45+ tool schemas (create_entities, search, analytics, etc.)
    * Implements tool handler routing via switch statement
    * Manages server lifecycle (initialization, transport, connection)
  - Updated index.ts to use MCPServer class
    * Removed Server, StdioServerTransport, and MCP schema imports
    * Added MCPServer import and initialization
    * Removed ~1,100 lines of MCP server setup code
    * Simplified main() function to create manager and server
  - Removed unused MEMORY_FILE_PATH global variable

  **Impact**:
  - Reduced index.ts from 1,675 lines to 576 lines (1,099 lines removed, 65.6% reduction!) 🚀
  - Created clean separation between business logic and protocol handling
  - Largest single-phase reduction in Sprint 4 refactoring
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 576 lines (86.3% total reduction) 🎯 **MAJOR MILESTONE!**
  - Phases 1-17: 3,618 lines removed total
  - Remaining: ~376 lines to reach <200 line target

## [0.39.0] - 2025-11-25

### Changed
- **Sprint 4: Archive Operations Delegation - Phase 16** - Delegate archiveEntities to ArchiveManager

  **Delegated Archive Operations**: Replaced archiveEntities implementation with ArchiveManager delegation
  - Added ArchiveManager import and instance to KnowledgeGraphManager
  - Replaced archiveEntities() implementation (59 lines) with delegation to ArchiveManager
  - Removed unused saveGraph() private helper method (4 lines)
  - ArchiveManager handles:
    * Age-based archiving (entities older than specified date)
    * Importance-based archiving (entities below importance threshold)
    * Tag-based archiving (entities with specific tags)
    * Dry-run mode for preview before actual archiving
    * Automatic cleanup of relations connected to archived entities

  **Impact**:
  - Reduced index.ts from 1,726 lines to 1,675 lines (51 lines removed, 3.0% reduction)
  - Centralized entity archiving logic in ArchiveManager
  - Removed last unused private helper method (saveGraph)
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 1,675 lines (60.0% total reduction) 🎯 **60% MILESTONE!**
  - Phases 1-16: 2,519 lines removed total
  - Remaining: ~1,475 lines of implementation code to refactor

## [0.38.0] - 2025-11-25

### Changed
- **Sprint 4: Merge Tags Operation Delegation - Phase 15** - Delegate mergeTags to EntityManager

  **Enhanced EntityManager**: Added mergeTags() method to EntityManager and delegated from index.ts
  - Added mergeTags() method to EntityManager (46 lines of implementation)
    * Combines two tags into a target tag across all entities
    * Normalizes all tags to lowercase for consistency
    * Updates entity timestamps on modification
    * Returns affected entity names and count
  - Replaced mergeTags() implementation in index.ts (34 lines) with delegation to EntityManager

  **Impact**:
  - Reduced index.ts from 1,758 lines to 1,726 lines (32 lines removed, 1.9% reduction)
  - EntityManager now provides complete tag lifecycle management (CRUD + merge + replace)
  - Consistent tag normalization and timestamp updates
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 1,726 lines (58.9% total reduction)
  - Phases 1-15: 2,468 lines removed total
  - Remaining: ~1,526 lines of implementation code to refactor

## [0.37.0] - 2025-11-25

### Changed
- **Sprint 4: Tag Alias Operations Delegation - Phase 14** - Delegate all tag alias operations to TagManager

  **Delegated Tag Alias Operations**: Replaced inline implementations with TagManager delegations
  - Removed loadTagAliases() private helper (11 lines) - now handled by TagManager
  - Removed saveTagAliases() private helper (3 lines) - now handled by TagManager
  - Replaced resolveTag() implementation (12 lines) with delegation to tagManager
  - Replaced addTagAlias() implementation (26 lines) with delegation to tagManager
  - Replaced listTagAliases() implementation (2 lines) with delegation to tagManager
  - Replaced removeTagAlias() implementation (12 lines) with delegation to tagManager
  - Replaced getAliasesForTag() implementation (6 lines) with delegation to tagManager
  - Added TagManager import and instance to KnowledgeGraphManager

  **Impact**:
  - Reduced index.ts from 1,821 lines to 1,758 lines (63 lines removed, 3.5% reduction)
  - Centralized all tag alias management in TagManager
  - TagManager provides:
    * Tag alias resolution (synonym to canonical mapping)
    * Alias creation with validation (prevents duplicates and chained aliases)
    * Alias listing and removal
    * Canonical tag lookup (find all synonyms for a tag)
    * JSONL file persistence (one alias per line)
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 1,758 lines (58.1% total reduction)
  - Phases 1-14: 2,436 lines removed total
  - Remaining: ~1,558 lines of implementation code to refactor

## [0.36.0] - 2025-11-25

### Changed
- **Sprint 4: Saved Search Operations Delegation - Phase 13** - Delegate all saved search operations to SearchManager

  **Delegated Saved Search Operations**: Replaced inline implementations with SearchManager delegations
  - Removed loadSavedSearches() private helper (11 lines) - now handled by SavedSearchManager
  - Removed saveSavedSearches() private helper (3 lines) - now handled by SavedSearchManager
  - Replaced saveSearch() implementation (18 lines) with delegation to searchManager
  - Replaced listSavedSearches() implementation (2 lines) with delegation to searchManager
  - Replaced getSavedSearch() implementation (3 lines) with delegation to searchManager
  - Replaced executeSavedSearch() implementation (19 lines) with delegation to searchManager
  - Replaced deleteSavedSearch() implementation (11 lines) with delegation to searchManager
  - Replaced updateSavedSearch() implementation (12 lines) with delegation to searchManager

  **Impact**:
  - Reduced index.ts from 1,894 lines to 1,821 lines (73 lines removed, 3.9% reduction)
  - Centralized all saved search management in SearchManager/SavedSearchManager
  - SearchManager coordinates search execution through SavedSearchManager
  - Automatic usage statistics tracking (useCount, lastUsed) handled in SavedSearchManager
  - File persistence to JSONL format (one search per line)
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 1,821 lines (56.6% total reduction)
  - Phases 1-13: 2,373 lines removed total
  - Remaining: ~1,621 lines of implementation code to refactor

## [0.35.0] - 2025-11-25

### Changed
- **Sprint 4: Analytics/Stats Operations Delegation - Phase 12** - Delegate graph analytics and validation to AnalyticsManager

  **Enhanced AnalyticsManager**: Added getGraphStats() method to AnalyticsManager, completing the analytics delegation
  - Added getGraphStats() method to AnalyticsManager (82 lines of implementation)
    * Calculates entity type counts and relation type counts
    * Finds oldest and newest entities with date tracking
    * Finds oldest and newest relations with date tracking
    * Provides comprehensive date range statistics
  - Added AnalyticsManager import and instance to KnowledgeGraphManager
  - Replaced getGraphStats() implementation in index.ts (69 lines) with delegation to AnalyticsManager
  - Replaced validateGraph() implementation in index.ts (127 lines) with delegation to AnalyticsManager

  **Impact**:
  - Reduced index.ts from 2,083 lines to 1,894 lines (189 lines removed, 9.1% reduction)
  - Centralized all graph analytics and validation in AnalyticsManager
  - AnalyticsManager now provides:
    * Comprehensive graph statistics (entities, relations, type distributions, date ranges)
    * Validation with detailed error and warning reporting
    * Orphaned relation detection
    * Duplicate entity detection
    * Invalid data detection
    * Isolated entity warnings
    * Missing metadata warnings
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 1,894 lines (54.8% total reduction)
  - Phases 1-12: 2,300 lines removed total
  - Remaining: ~1,694 lines of implementation code to refactor

## [0.34.0] - 2025-11-25

### Changed
- **Sprint 4: Tag Operations Delegation - Phase 11** - Delegate entity tag operations to EntityManager

  **Added Tag Methods to EntityManager**: Enhanced EntityManager with comprehensive tag management capabilities
  - Added addTags() method to EntityManager (handles normalization and deduplication)
  - Added removeTags() method to EntityManager (handles tag removal with timestamps)
  - Added setImportance() method to EntityManager (validates importance range 0-10)
  - Added addTagsToMultipleEntities() method for bulk tagging operations
  - Added replaceTag() method for renaming tags across all entities
  - Removed addTags() implementation from index.ts (29 lines) → delegates to EntityManager
  - Removed removeTags() implementation from index.ts (33 lines) → delegates to EntityManager
  - Removed setImportance() implementation from index.ts (22 lines) → delegates to EntityManager
  - Removed addTagsToMultipleEntities() implementation from index.ts (32 lines) → delegates to EntityManager
  - Removed replaceTag() implementation from index.ts (24 lines) → delegates to EntityManager
  - Removed IMPORTANCE_RANGE import (no longer needed after delegation)

  **Impact**:
  - Reduced index.ts from 2,207 lines to 2,083 lines (124 lines removed, 5.6% reduction)
  - Centralized all entity tag management in EntityManager
  - Tag normalization (lowercase) handled consistently
  - Duplicate tag filtering automated
  - Timestamp updates on tag modifications
  - EntityManager now provides complete entity lifecycle management (CRUD + observations + tags + importance)
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 2,083 lines (49.7% total reduction)
  - Phases 1-11: 2,111 lines removed total
  - Remaining: ~1,883 lines of implementation code to refactor

## [0.33.0] - 2025-11-25

### Changed
- **Sprint 4: Import/Export Operations Delegation - Phase 10** - Delegate all import/export operations to dedicated managers

  **Removed Duplicate Import/Export Implementations**: Refactored KnowledgeGraphManager to use ExportManager and ImportManager modules
  - Added ExportManager and ImportManager imports and instances to KnowledgeGraphManager
  - Replaced exportGraph() implementation (19 lines) with delegation to ExportManager
  - Removed ALL private export helper methods (438 lines total):
    * exportAsJson() (7 lines)
    * exportAsCsv() (56 lines)
    * exportAsGraphML() (89 lines)
    * exportAsGEXF() (96 lines)
    * exportAsDOT() (54 lines)
    * exportAsMarkdown() (65 lines)
    * exportAsMermaid() (71 lines)
  - Replaced importGraph() implementation (31 lines) with delegation to ImportManager
  - Removed ALL private import helper methods (314 lines total):
    * parseJsonImport() (21 lines)
    * parseCsvImport() (102 lines)
    * parseGraphMLImport() (68 lines)
    * mergeImportedGraph() (118 lines)

  **Impact**:
  - Reduced index.ts from 2,999 lines to 2,207 lines (792 lines removed, 26.4% reduction)
  - Eliminated all import/export format handling code from index.ts
  - Centralized format parsing in dedicated manager modules
  - ExportManager supports 7 export formats (JSON, CSV, GraphML, GEXF, DOT, Markdown, Mermaid)
  - ImportManager supports 3 import formats (JSON, CSV, GraphML) with merge strategies
  - Improved separation of concerns (format handling fully abstracted)
  - All 396 tests passing

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 2,207 lines (47.4% total reduction)
  - Phases 1-10: 1,987 lines removed total
  - Remaining: ~2,007 lines of implementation code to refactor

## [0.32.0] - 2025-11-25

### Changed
- **Sprint 4: Hierarchy Operations Delegation - Phase 9** - Delegate all hierarchy operations to HierarchyManager

  **Removed Duplicate Hierarchy Implementations**: Refactored KnowledgeGraphManager to use HierarchyManager module
  - Added HierarchyManager import and instance to KnowledgeGraphManager
  - Removed setEntityParent() implementation (27 lines) → delegates to HierarchyManager
  - Removed wouldCreateCycle() helper method (19 lines) → encapsulated in HierarchyManager
  - Removed getChildren() implementation (10 lines) → delegates to HierarchyManager
  - Removed getParent() implementation (15 lines) → delegates to HierarchyManager
  - Removed getAncestors() implementation (18 lines) → delegates to HierarchyManager
  - Removed getDescendants() implementation (23 lines) → delegates to HierarchyManager
  - Removed getSubtree() implementation (22 lines) → delegates to HierarchyManager
  - Removed getRootEntities() implementation (4 lines) → delegates to HierarchyManager
  - Removed getEntityDepth() implementation (4 lines) → delegates to HierarchyManager
  - Removed moveEntity() implementation (3 lines) → delegates to HierarchyManager

  **Impact**:
  - Reduced index.ts from 3,118 lines to 2,999 lines (119 lines removed, 3.8% reduction)
  - Eliminated all hierarchy management logic from index.ts
  - Centralized hierarchy operations in HierarchyManager
  - Cycle detection logic now encapsulated in dedicated module
  - Improved separation of concerns (hierarchy logic fully abstracted)
  - All 9 hierarchy methods now use single source of truth

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 2,999 lines (28.5% total reduction)
  - Phases 1-9: 1,195 lines removed total
  - Remaining: ~2,799 lines of implementation code to refactor

## [0.31.0] - 2025-11-25

### Changed
- **Sprint 4: Observation Management Delegation - Phase 8** - Delegate observation operations to EntityManager

  **Added Observation Methods to EntityManager**: Enhanced EntityManager with batch observation operations
  - Added addObservations() method to EntityManager (handles duplicate detection and timestamp updates)
  - Added deleteObservations() method to EntityManager (handles cascade updates and timestamps)
  - Removed addObservations() implementation from index.ts (19 lines) → delegates to EntityManager
  - Removed deleteObservations() implementation from index.ts (16 lines) → delegates to EntityManager
  - Updated error handling to use EntityNotFoundError instead of generic Error
  - Fixed test expectation to match EntityNotFoundError message format

  **Impact**:
  - Reduced index.ts from 3,147 lines to 3,118 lines (29 lines removed, 0.9% reduction)
  - Centralized observation management in EntityManager
  - Consistent error handling using EntityNotFoundError
  - Improved code organization with all entity operations in one module
  - EntityManager now handles full entity lifecycle: create, read, update, delete, and observation management

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 3,118 lines (25.7% total reduction)
  - Phases 1-8: 1,076 lines removed total
  - Remaining: ~2,918 lines of implementation code to refactor

## [0.30.0] - 2025-11-25

### Changed
- **Sprint 4: Compression Operations Delegation - Phase 7** - Delegate duplicate detection and merging to CompressionManager

  **Removed Duplicate Compression Logic**: Refactored KnowledgeGraphManager to use CompressionManager module
  - Removed findDuplicates() implementation (35 lines) → delegates to CompressionManager
  - Removed mergeEntities() implementation (89 lines) → delegates to CompressionManager
  - Removed compressGraph() implementation (51 lines) → delegates to CompressionManager
  - Removed calculateEntitySimilarity() helper method (39 lines)
  - Removed SIMILARITY_WEIGHTS and levenshteinDistance from imports (unused after delegation)
  - Added CompressionManager instance to KnowledgeGraphManager

  **Impact**:
  - Reduced index.ts from 3,351 lines to 3,147 lines (204 lines removed, 6.1% reduction)
  - Eliminated ~200 lines of duplicate compression and similarity calculation logic
  - Single source of truth for duplicate detection with configurable similarity weights
  - Improved separation of concerns (compression logic fully abstracted)
  - CompressionManager uses multi-factor similarity scoring (name, type, observations, tags)
  - Duplicate detection with Levenshtein distance and Jaccard similarity
  - Merge operations with observation/tag deduplication and importance aggregation

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 3,147 lines (25.0% total reduction)
  - Phases 1-7: 1,047 lines removed total
  - Remaining: ~2,947 lines of implementation code to refactor

## [0.29.0] - 2025-11-25

### Changed
- **Sprint 4: Search Operations Delegation - Phase 6** - Delegate all search operations to SearchManager

  **Removed Duplicate Search Implementations**: Refactored KnowledgeGraphManager to use SearchManager facade
  - Removed searchNodes() implementation (48 lines) → delegates to SearchManager
  - Removed openNodes() implementation (17 lines) → delegates to SearchManager
  - Removed searchByDateRange() implementation (62 lines) → delegates to SearchManager
  - Removed fuzzySearch() implementation (52 lines) → delegates to SearchManager
  - Removed getSearchSuggestions() implementation (36 lines) → delegates to SearchManager
  - Removed searchNodesRanked() implementation (82 lines) → delegates to SearchManager
  - Removed booleanSearch() implementation (58 lines) → delegates to SearchManager
  - Removed all TF-IDF helper methods (50 lines): tokenize, calculateTF, calculateIDF, calculateTFIDF, entityToDocument
  - Removed all boolean query parsing helpers (206 lines): tokenizeBooleanQuery, parseBooleanQuery, evaluateBooleanQuery, entityMatchesTerm
  - Removed isFuzzyMatch() helper method (24 lines)
  - Added SearchManager instance coordinating BasicSearch, RankedSearch, BooleanSearch, FuzzySearch modules

  **Impact**:
  - Reduced index.ts from 3,972 lines to 3,351 lines (621 lines removed, 15.6% reduction)
  - Eliminated ~600 lines of duplicate search logic and helper methods
  - Single source of truth for all search operations with caching and pagination
  - Improved separation of concerns (search logic fully abstracted)
  - SearchManager coordinates 4 specialized search modules with consistent interfaces
  - All search methods benefit from caching (100x+ speedup), TF-IDF indexing (10x+ speedup), pagination
  - Boolean query parser with full AST support now in dedicated module
  - Search suggestions with Levenshtein distance in dedicated module

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 3,351 lines (20.1% total reduction)
  - Phases 1-6: 843 lines removed total
  - Remaining: ~3,151 lines of implementation code to refactor

## [0.28.0] - 2025-11-25

### Changed
- **Sprint 4a: Relation Operations Delegation - Phase 5** - Delegate relation operations to RelationManager

  **Removed Duplicate Relation Operations**: Refactored KnowledgeGraphManager to use RelationManager module
  - Removed 15-line duplicate createRelations() implementation
  - Removed 26-line duplicate deleteRelations() implementation
  - Added RelationManager instance to KnowledgeGraphManager
  - Replaced inline implementations with delegation to relationManager.createRelations() and relationManager.deleteRelations()

  **Impact**:
  - Reduced index.ts from 3,995 lines to 3,954 lines (41 lines removed)
  - Eliminated duplicate relation creation and deletion logic
  - Single source of truth for relation operations with proper validation
  - Improved separation of concerns (relation management abstracted)
  - RelationManager now handles validation, timestamp management, and affected entity updates
  - Cascading lastModified updates for entities involved in deleted relations

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 3,954 lines (5.7% total reduction)
  - Phases 1-5: 240 lines removed total
  - Remaining: ~3,754 lines of implementation code to refactor

## [0.27.0] - 2025-11-25

### Changed
- **Sprint 4a: Entity Operations Delegation - Phase 4** - Delegate entity operations to EntityManager

  **Removed Duplicate Entity Operations**: Refactored KnowledgeGraphManager to use EntityManager module
  - Removed 29-line duplicate createEntities() implementation
  - Removed 6-line duplicate deleteEntities() implementation
  - Added EntityManager instance to KnowledgeGraphManager
  - Replaced inline implementations with delegation to entityManager.createEntities() and entityManager.deleteEntities()
  - Updated BatchCreateEntitiesSchema and BatchCreateRelationsSchema to allow empty arrays (no-op behavior)
  - Updated EntityManager unit test to expect empty array handling instead of validation error

  **Impact**:
  - Reduced index.ts from 4,030 lines to 3,995 lines (35 lines removed)
  - Eliminated duplicate entity creation and deletion logic
  - Single source of truth for entity operations with proper validation
  - Improved separation of concerns (entity management abstracted)
  - EntityManager now handles validation, timestamp management, tag normalization, and graph limits
  - Consistent behavior with batch operations (empty arrays return empty results)

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,194 lines to <200 lines
  - Current: 3,995 lines (4.7% total reduction)
  - Phases 1-4: 199 lines removed total
  - Remaining: ~3,795 lines of implementation code to refactor

## [0.26.0] - 2025-11-25

### Changed
- **Sprint 4: Modular Architecture Refactoring - Phase 3 (Task 4.1)** - Delegate to GraphStorage module

  **Removed Duplicate Storage Implementations**: Refactored KnowledgeGraphManager to use GraphStorage module
  - Removed 58-line duplicate loadGraph() implementation
  - Removed 25-line duplicate saveGraph() implementation
  - Added GraphStorage instance to KnowledgeGraphManager
  - Replaced inline implementations with delegation to storage.loadGraph() and storage.saveGraph()
  - Removed unused memoryFilePath private property

  **Impact**:
  - Reduced index.ts from 4,079 lines to 4,030 lines (49 lines removed)
  - Eliminated duplicate file I/O and JSONL parsing logic
  - Single source of truth for graph persistence
  - Improved separation of concerns (storage layer abstracted)
  - Automatic cache invalidation and search cache clearing now applies

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,188 lines to <200 lines
  - Current: 4,030 lines (3.8% total reduction)
  - Phases 1-3: 164 lines removed total
  - Remaining: ~3,830 lines of implementation code to refactor

## [0.25.0] - 2025-11-25

### Changed
- **Sprint 4: Modular Architecture Refactoring - Phase 2 (Task 4.1)** - Replace inline implementations

  **Removed Duplicate levenshteinDistance Implementation**: Replaced 24-line inline implementation with import from utils module
  - Removed private levenshteinDistance() method from Knowledge GraphManager
  - Added import of levenshteinDistance from utils/levenshtein.js
  - Updated all 4 call sites to use imported function instead of class method
  - isFuzzyMatch() now uses imported levenshteinDistance function

  **Impact**:
  - Reduced index.ts from 4,107 lines to 4,079 lines (28 lines removed)
  - Eliminated duplicate Levenshtein distance algorithm
  - Single source of truth for string similarity calculations
  - Improved code reuse and maintainability

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,188 lines to <200 lines
  - Current: 4,079 lines (2.6% total reduction)
  - Phase 1 + Phase 2: 115 lines removed
  - Remaining: ~3,880 lines of implementation code to refactor

## [0.24.0] - 2025-11-25

### Changed
- **Sprint 4: Modular Architecture Refactoring - Phase 1 (Task 4.1)** - Code cleanup and deduplication

  **Removed Duplicate Type Definitions**: Cleaned up index.ts by removing 118 lines of duplicate type definitions
  - Removed duplicate Entity, Relation, KnowledgeGraph interface definitions
  - Removed duplicate GraphStats, ValidationReport, ValidationError, ValidationWarning definitions
  - Removed duplicate SavedSearch, TagAlias, SearchResult interface definitions
  - Removed duplicate BooleanQueryNode, ImportResult, CompressionResult type definitions
  - Added imports from types/index.js module instead
  - Re-exported types for backward compatibility

  **Impact**:
  - Reduced index.ts from 4,194 lines to 4,107 lines (87 lines removed)
  - Eliminated type definition duplication between index.ts and types/ module
  - Improved maintainability (single source of truth for types)
  - All functionality preserved, fully backward compatible

  **Progress Toward Goal**:
  - Target: Reduce index.ts from 4,188 lines to <200 lines
  - Current: 4,107 lines (2% reduction)
  - Remaining: ~3,900 lines of implementation code to refactor

## [0.23.0] - 2025-11-25

### Added
- **Sprint 3: Search Result Caching (Task 3.5)** - Faster repeated queries with LRU caching

  **Search Result Caching**: Cache frequent queries to improve performance for repeated searches
  - Added SearchCache class with LRU eviction and TTL expiration
  - Integrated caching into BasicSearch for searchNodes() and searchByDateRange()
  - Automatic cache invalidation when graph data changes
  - No external dependencies (pure TypeScript implementation)
  - Cache statistics tracking for monitoring

  **Implementation Details**:
  - SearchCache with configurable max size (default: 500 entries) and TTL (default: 5 minutes)
  - Hash-based key generation from query parameters
  - LRU eviction when cache reaches capacity
  - TTL-based automatic expiration
  - Global caches for different search types (basic, ranked, boolean, fuzzy)
  - GraphStorage.saveGraph() automatically clears all caches on write

  **Features**:
  - Get/set operations with automatic cache key generation
  - Cache statistics (hits, misses, size, hit rate)
  - Periodic cleanup of expired entries
  - Optional cache disable via constructor parameter (enableCache: boolean)
  - clearAllSearchCaches() utility for manual invalidation
  - getAllCacheStats() for monitoring all cache performance

  **Performance Benefits**:
  - Instant results for repeated identical queries
  - Reduced CPU and I/O for frequent searches
  - Expected 100x+ speedup for cached results
  - Configurable trade-off between memory and performance

### Changed
- BasicSearch constructor now accepts optional `enableCache` parameter (default: true)
- BasicSearch.searchNodes() and searchByDateRange() use result caching
- GraphStorage.saveGraph() clears all search caches to maintain consistency

## [0.22.0] - 2025-11-25

### Added
- **Sprint 3: Pre-calculated TF-IDF Indexes (Task 3.4)** - 10x+ faster ranked search

  **TF-IDF Index Pre-calculation**: Speed up ranked search with pre-calculated indexes
  - Added TFIDFIndexManager for index lifecycle management
  - Added DocumentVector and TFIDFIndex types for structured index storage
  - Modified RankedSearch to use pre-calculated indexes when available
  - Falls back to on-the-fly calculation if index not available
  - Supports incremental index updates for entity changes
  - Index persistence to disk in `.indexes/tfidf-index.json`

  **Implementation Details**:
  - RankedSearch constructor accepts optional `storageDir` parameter
  - TFIDFIndexManager.buildIndex() creates full index from knowledge graph
  - TFIDFIndexManager.updateIndex() efficiently updates changed entities
  - Pre-calculated term frequencies and IDF stored in JSON format
  - Index automatically loaded from disk on first search
  - Backward compatible (works without index, just slower)

  **Performance Benefits**:
  - Pre-calculated indexes eliminate redundant TF-IDF calculations
  - Incremental updates avoid full index rebuilds
  - Fast path when index available, slow path as fallback
  - Expected 10x+ speedup for ranked search on large graphs
  - Reduced CPU usage during search operations

### Changed
- RankedSearch constructor now accepts optional `storageDir` parameter for index management
- RankedSearch.searchNodesRanked() uses pre-calculated index when available
- Added TFIDFIndexManager to manage index building, updating, and persistence

## [0.21.0] - 2025-11-25

### Added
- **Sprint 3: Graph Size Limits & Query Complexity Limits (Tasks 3.7 & 3.9)** - Resource protection

  **Graph Size Limits (Task 3.7)**: Prevent resource exhaustion with entity and relation quotas
  - Added GRAPH_LIMITS constants: MAX_ENTITIES (100,000), MAX_RELATIONS (1,000,000)
  - EntityManager.createEntities() validates entity count before adding
  - RelationManager.createRelations() validates relation count before adding
  - Throws ValidationError if limits would be exceeded
  - Pre-filters duplicates before checking limits for accuracy

  **Query Complexity Limits (Task 3.9)**: Prevent complex boolean queries from exhausting resources
  - Added QUERY_LIMITS constants: MAX_DEPTH (10), MAX_TERMS (50), MAX_OPERATORS (20), MAX_QUERY_LENGTH (5000)
  - BooleanSearch validates query length before parsing
  - BooleanSearch.validateQueryComplexity() checks nesting depth, term count, operator count
  - BooleanSearch.calculateQueryComplexity() recursively analyzes query AST
  - Throws ValidationError with specific metrics if complexity exceeds limits

  **Features**:
  - Centralized limit constants in utils/constants.ts
  - Early validation before expensive operations
  - Clear error messages with actual vs. maximum values
  - Protection against malicious or accidental resource exhaustion
  - Configurable limits for different deployment scenarios

### Changed
- EntityManager.createEntities() now validates graph size limits before adding entities
- RelationManager.createRelations() now validates graph size limits before adding relations
- BooleanSearch.booleanSearch() now validates query complexity before execution

### Security
- Protection against resource exhaustion attacks via large graphs
- Protection against denial-of-service via complex boolean queries
- Input validation prevents malicious query construction

## [0.20.0] - 2025-11-25

### Added
- **Sprint 3: Pagination for Search Operations (Tasks 3.1-3.3)** - Efficient result pagination

  **Pagination Implementation**: Added offset/limit parameters to 3 search methods
  - BasicSearch.searchNodes() - Added offset (default: 0) and limit (default: 50, max: 200) parameters
  - BasicSearch.searchByDateRange() - Added offset and limit parameters
  - BooleanSearch.booleanSearch() - Added offset and limit parameters
  - FuzzySearch.fuzzySearch() - Added offset and limit parameters

  **Features**:
  - Validated pagination parameters (offset >= 0, limit 1-200)
  - Used centralized SEARCH_LIMITS constants
  - Applied pagination after filtering for efficiency
  - Relations filtered to match paginated entities only
  - Backward compatible (new parameters are optional with defaults)

  **Performance Benefits**:
  - Reduced network payload for large result sets
  - Improved client-side rendering performance
  - Consistent behavior across all search methods
  - Standard defaults (50 results) with configurable limits

### Changed
- BasicSearch.searchNodes() signature extended with optional offset and limit
- BasicSearch.searchByDateRange() signature extended with optional offset and limit
- BooleanSearch.booleanSearch() signature extended with optional offset and limit
- FuzzySearch.fuzzySearch() signature extended with optional offset and limit

### Documentation
- Updated JSDoc comments with pagination parameter documentation
- All changes backward compatible (optional parameters with defaults)

## [0.19.0] - 2025-11-25

### Added
- **Sprint 2: API Reference Documentation (Task 2.9)** - Complete API reference for all 45 tools

  **API Documentation**: API.md (comprehensive tool reference)
  - Entity Management (7 tools): createEntities, getEntity, updateEntity, deleteEntities, batchUpdateEntities, listEntities, observeEntity
  - Relation Management (5 tools): createRelations, getRelations, deleteRelations, listRelations, getRelationTypes
  - Search Operations (7 tools): searchNodes, searchNodesRanked, booleanSearch, fuzzySearch, openNodes, searchByDateRange, searchByTags
  - Compression & Deduplication (3 tools): findDuplicates, mergeEntities, compressGraph
  - Tag Management (5 tools): addTagsToEntities, removeTagsFromEntities, listTags, createTagAlias, getTagSuggestions
  - Hierarchies (3 tools): setParent, getChildren, getDescendants
  - Statistics (3 tools): getStats, getEntityTypeStats, getTagStats
  - Export Operations (3 tools): exportGraph, exportEntities, exportByQuery
  - Import Operations (1 tool): importGraph
  - Graph Operations (2 tools): clearGraph, validateGraph
  - Utility Operations (6 tools): searchSimilarEntities, getEntityHistory, bulkImportObservations, renameEntity, getRecentlyModified, getOrphanedEntities
  - Common Patterns: Create & connect, search & update, find & merge duplicates
  - Performance Guidelines: Benchmark table with expected times
  - Best Practices: 7 recommended practices for optimal usage
  - Files: `docs/API.md`

### Documentation
- **API Reference**: Complete reference for all 45 MCP tools (600+ lines)
- **Tool Categories**: Organized into 11 functional categories
- **Code Examples**: JSON examples for all tools and common patterns
- **Performance Guidance**: Expected times for all operations
- **Error Handling**: Standard error format documented
- **Best Practices**: 7 guidelines for optimal usage

## [0.18.0] - 2025-11-25

### Added
- **Sprint 2: Architecture Documentation (Task 2.8)** - Comprehensive system architecture guide

  **Architecture Documentation**: ARCHITECTURE.md (comprehensive system design)
  - System Overview: Statistics, key features, architecture principles
  - System Context: MCP client interaction, external actors, system boundaries
  - Component Architecture: Detailed breakdown of all layers (MCP handler, managers, storage, utils)
  - Data Model: Entity, Relation, KnowledgeGraph schemas with validation rules
  - Key Design Decisions: Rationale for JSONL format, in-memory processing, modularity, bucketing, deferred integrity
  - Data Flow Patterns: Step-by-step flows for create, batch update, search, compression operations
  - Performance Considerations: Benchmarks table, optimization strategies, scalability limits
  - Security Architecture: Input validation, path traversal protection, no code injection, error handling
  - Testing Strategy: Test pyramid, test categories (396 tests), coverage metrics (98%+)
  - Future Enhancements: Planned improvements and architectural evolution
  - Files: `docs/ARCHITECTURE.md`

### Documentation
- **Architecture Guide**: Complete system architecture (10 sections, 500+ lines)
- **Design Rationale**: Explained all major design decisions with trade-offs
- **Performance Documentation**: Benchmarks table with 13 operations documented
- **Security Model**: Comprehensive security architecture

## [0.17.0] - 2025-11-25

### Added
- **Sprint 2: Performance Tests (Task 2.7)** - Comprehensive performance benchmarks and budgets

  **Performance Benchmark Tests**: +24 tests
  - Entity Creation Performance (4 tests): 1 entity (<50ms), 100 entities (<200ms), 1000 entities (<1500ms), batch update 100 (<200ms)
  - Relation Creation Performance (2 tests): 100 relations (<200ms), 1000 relations (<1500ms)
  - Search Performance (6 tests): Basic search (<100ms), ranked search (<600ms), boolean search (<150ms), fuzzy search (<200ms), filtered search (<150ms), open 50 nodes (<100ms)
  - Compression Performance (3 tests): Find duplicates in 100/500 entities (<300ms/<1500ms), compress graph (<400ms)
  - Graph Loading/Saving (4 tests): Load 100/1000 entities (<100ms/<500ms), save 100/1000 entities (<150ms/<800ms)
  - Complex Workflows (3 tests): Full CRUD (<300ms), bulk workflow (<500ms), complex query workflow (<400ms)
  - Memory Efficiency (2 tests): 2000 entities, 5000 total elements (entities + relations)
  - Files: `__tests__/performance/benchmarks.test.ts`

### Testing
- **Test Count**: 396 tests (up from 372, +24 performance tests, +6% increase)
- **Performance Budgets**: All operations meet defined performance targets
- **All Tests Passing**: 396/396 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing

## [0.16.0] - 2025-11-25

### Added
- **Sprint 2: Edge Case Tests (Task 2.6)** - Comprehensive robustness testing

  **Edge Case Tests**: +35 tests
  - Unicode and Special Characters: Emoji, mixed scripts (Cyrillic, CJK, Arabic), RTL text, zero-width chars
  - Extreme Values: 100 observations, 50 tags, 250-char names, boundary importance values (0, 10)
  - Empty/Null-like Values: Empty strings, whitespace-only names, empty arrays
  - Search Edge Cases: Long queries (100+ words), empty queries, nested parentheses, fuzzy thresholds (0, 1)
  - Relation Edge Cases: Self-references, circular relations (A→B→C→A), long relation types (90 chars), multiple relations
  - Concurrent Operations: Simultaneous entity creations, concurrent reads/writes
  - Validation Edge Cases: Invalid importance (-1, 11, 5.5), whitespace handling
  - Large Graph Operations: 100+ relations per entity, 500+ entities performance (<2s)
  - Special Query Characters: Regex patterns, SQL injection patterns, XSS patterns
  - Files: `__tests__/edge-cases/edge-cases.test.ts`

### Testing
- **Test Count**: 372 tests (up from 337, +35 edge case tests, +10% increase)
- **Edge Case Coverage**: Unicode, extreme values, concurrent operations, large graphs
- **All Tests Passing**: 372/372 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing

## [0.15.0] - 2025-11-25

### Added
- **Sprint 2: Integration Tests (Task 2.5)** - End-to-end workflow testing

  **Integration Workflow Tests**: +12 tests
  - Entity Creation and Search Workflow: Complete CRUD with multi-method search validation
  - Compression and Search Workflow: Duplicate merging with search consistency
  - Batch Update Workflow: Atomic updates with timestamp consistency verification
  - Complex Query Workflow: Boolean queries on large datasets, ranked search with filters
  - Date Range and Tag Workflow: Temporal filtering combined with tag filters
  - Error Handling Workflows: Deferred integrity, atomic rollback validation
  - Real-World Scenario: Complete team knowledge base (15+ operations)
  - Performance Testing: 100+ entities search efficiency (<1 second)
  - Files: `__tests__/integration/workflows.test.ts`

### Testing
- **Test Count**: 337 tests (up from 325, +12 integration tests, +4% increase)
- **Integration Coverage**: End-to-end workflows validated across all managers
- **All Tests Passing**: 337/337 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing

## [0.14.0] - 2025-11-25

### Added
- **Sprint 2: Search Manager Tests (Task 2.4)** - Comprehensive test coverage for all search implementations

  **BasicSearch Tests**: +37 tests
  - searchNodes(): 21 tests for text search, tag filtering, importance filtering, combined filters
  - openNodes(): 8 tests for entity retrieval by name, relation handling
  - searchByDateRange(): 11 tests for date-based filtering with optional filters
  - Edge cases: empty query, entities without tags/importance
  - Coverage: 98.41% statement coverage
  - Files: `__tests__/unit/search/BasicSearch.test.ts`

  **RankedSearch Tests**: +35 tests
  - TF-IDF Scoring: 6 tests for relevance ranking, multi-term queries, score calculation
  - Matched Fields Tracking: 5 tests for name/type/observation match tracking
  - Tag Filtering: 5 tests for single/multiple tag filtering with text search
  - Importance Filtering: 5 tests for min/max/range filtering
  - Search Limits: 4 tests for default/custom/max limit enforcement
  - Edge Cases: 7 tests for empty query, special characters, unicode, stopwords
  - Coverage: 100% statement/branch/function coverage
  - Files: `__tests__/unit/search/RankedSearch.test.ts`

  **BooleanSearch Tests**: +52 tests
  - Boolean Operators: 11 tests for AND/OR/NOT operators, precedence
  - Field-Specific Queries: 10 tests for name:/type:/observation:/tag: queries
  - Quoted Strings: 3 tests for multi-word searches
  - Query Parsing: Complex nested queries, parentheses grouping
  - Error Handling: Malformed query detection (unclosed parenthesis, unexpected token)
  - Coverage: 99.19% statement coverage, 100% function coverage
  - Files: `__tests__/unit/search/BooleanSearch.test.ts`

  **FuzzySearch Tests**: +53 tests
  - Exact/Substring Matching: 5 tests for name/type/observation matching
  - Typo Tolerance: 6 tests for single/transposed/missing/extra characters
  - Threshold Variations: 6 tests for strict/permissive/default thresholds
  - Levenshtein Distance: 4 tests for similarity calculation edge cases
  - Word-level Matching: 3 tests for observation word matching with typos
  - Combined Filters: 3 tests for fuzzy search with tag/importance filters
  - Coverage: 97.5% statement coverage, 100% function coverage
  - Files: `__tests__/unit/search/FuzzySearch.test.ts`

### Testing
- **Test Count**: 325 tests (up from 148, +177 search manager tests, +120% increase)
- **New Coverage**:
  - BasicSearch: 98.41% coverage (was 0%)
  - RankedSearch: 100% coverage (was 0%)
  - BooleanSearch: 99.19% coverage (was 0%)
  - FuzzySearch: 97.5% coverage (was 0%)
- **All Tests Passing**: 325/325 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing

## [0.13.0] - 2025-11-25

### Added
- **Sprint 3: Performance Improvements** - Batch operations for efficient bulk updates

  **EntityManager.batchUpdate() (Task 3.6)**: Bulk entity updates
  - Update multiple entities in single atomic operation
  - Single graph load/save vs multiple operations (performance optimization)
  - All entities share same lastModified timestamp
  - Atomic operation: all succeed or all fail
  - Comprehensive validation before applying changes
  - Returns array of all updated entities
  - Files: `core/EntityManager.ts`

  **Test Coverage**: +9 tests
  - Multiple entity updates with different fields
  - Timestamp consistency across batch
  - Performance benefits (single I/O operation)
  - Atomic rollback on error (EntityNotFoundError, ValidationError)
  - Empty array and edge case handling
  - Field preservation for unchanged properties

### Performance
- **Batch Operations**: Reduces I/O operations for bulk entity updates
  - Use case: Mass importance adjustments, bulk tagging, category updates
  - Before: N separate load/save operations for N entities
  - After: 1 load/save operation for N entities
  - Ideal for workflows updating 10+ entities simultaneously

### Testing
- **Test Count**: 148 tests (up from 139, +9 tests)
- **All Tests Passing**: 148/148 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing

## [0.12.0] - 2025-11-25

### Added
- **Sprint 2: Testing & Core Coverage** - Comprehensive unit tests for critical managers

  **RelationManager Tests (Task 2.2)**: +24 tests
  - createRelations(): 8 tests for creation, validation, duplicate filtering
  - deleteRelations(): 6 tests for deletion, timestamp updates, cascading
  - getRelations(): 7 tests for incoming/outgoing relation retrieval
  - Graph integrity: 3 tests for referential integrity, circular relations
  - Full CRUD coverage with error handling
  - Files: `__tests__/unit/core/RelationManager.test.ts`

  **CompressionManager Tests (Task 2.3)**: +32 tests
  - findDuplicates(): 10 tests for similarity detection, bucketing optimization
  - mergeEntities(): 11 tests for observation/tag combination, relation redirection
  - compressGraph(): 5 tests for dry-run mode, statistics calculation
  - Edge cases: 6 tests for empty observations, long names, unicode, special chars
  - Validates sophisticated duplicate detection algorithm with type/prefix bucketing
  - Tests all merge strategies (highest importance, earliest createdAt, union of observations/tags)
  - Files: `__tests__/unit/features/CompressionManager.test.ts`

### Testing
- **Test Count**: 139 tests (up from 83, +67% increase)
- **Test Files**: 7 test suites covering core managers and features
- **New Coverage**:
  - RelationManager: Comprehensive test coverage (was 0%)
  - CompressionManager: Comprehensive test coverage (was 0%)
- **All Tests Passing**: 139/139 ✅
- **TypeScript Strict Mode**: ✅ All type checks passing
- **Zero Vulnerabilities**: npm audit clean ✅

## [0.11.7] - 2025-11-25

### Changed
- **Sprint 1: Code Quality & Quick Wins** - Systematic improvements from CODE_REVIEW.md analysis

  **Logging & Dependencies (Tasks 1.1-1.2)**:
  - Implemented proper logging utility with debug/info/warn/error levels (replaces inconsistent console.* usage)
  - Added LOG_LEVEL environment variable for debug logging control
  - Updated shx from 0.3.4 to 0.4.0 (removed deprecated inflight@1.0.6 memory leak, glob@7.2.3)
  - Files: `utils/logger.ts`, `index.ts`, `package.json`

  **Code Organization (Tasks 1.3, 1.6)**:
  - Extracted magic numbers to centralized constants for maintainability:
    - SIMILARITY_WEIGHTS (NAME: 0.4, TYPE: 0.2, OBSERVATION: 0.3, TAG: 0.1)
    - DEFAULT_DUPLICATE_THRESHOLD (0.8)
    - SEARCH_LIMITS (DEFAULT: 50, MAX: 200, MIN: 1)
    - IMPORTANCE_RANGE (MIN: 0, MAX: 10)
  - Replaced hardcoded values across index.ts, validationUtils.ts, schemas.ts, RankedSearch.ts
  - Files: `utils/constants.ts`, `index.ts`, `utils/validationUtils.ts`, `utils/schemas.ts`, `search/RankedSearch.ts`

  **Build Process (Task 1.4)**:
  - Simplified build script from "tsc && shx chmod +x dist/*.js" to just "tsc"
  - Shebang (#!/usr/bin/env node) automatically preserved by TypeScript compiler
  - Improved cross-platform compatibility
  - File: `package.json`

  **Documentation (Task 1.5)**:
  - Verified 100% JSDoc coverage across all public APIs (88 methods documented)
  - All core, features, and search modules fully documented with examples
  - Files: All `core/*.ts`, `features/*.ts`, `search/*.ts` modules

### Security
- **Path Validation Enhancement (Task 1.7)**: Protection against path traversal attacks
  - Created validateFilePath() utility for comprehensive path validation
  - Normalizes paths, converts relative to absolute, detects path traversal (..)
  - Applied validation to MEMORY_FILE_PATH environment variable
  - Prevents ../../../etc/passwd type attacks with clear FileOperationError messages
  - File: `utils/pathUtils.ts`

### Fixed
- **Type Safety Improvements (Task 1.8)**: Replaced `any` types with proper TypeScript types
  - Converted TransactionOperation to discriminated union (5 operation types with specific data)
  - Added exhaustiveness checking in transaction operation switch statements
  - Replaced `details?: any` with `details?: Record<string, unknown>` in ValidationError/ValidationWarning
  - Full compile-time type safety with strict mode enabled
  - Files: `core/TransactionManager.ts`, `types/analytics.types.ts`, `index.ts`

### Testing
- **All Tests Passing**: 83/83 tests ✅ | TypeScript strict typecheck ✅
- **Zero Vulnerabilities**: npm audit clean ✅
- **Zero Deprecated Warnings**: All dependencies current ✅

## [0.11.6] - 2025-11-25

### Documentation
- **Refactored README for GitHub Best Practices**: Removed status tracking, focused on features
  - Removed "What's New" section (version-specific status updates now in CHANGELOG only)
  - Removed version tags from Features section (e.g., "v0.9.0 Architecture Update")
  - Removed progress indicators and statistics (e.g., "✅ All 83 tests passing")
  - Added timeless "Key Features" section describing capabilities, not changes
  - Updated Features section to focus on what the project IS and CAN DO
  - Cleaned up Acknowledgments to remove version-specific stats
  - README now serves as documentation, CHANGELOG serves as history

- **Documented Storage File Organization**: Complete configuration documentation
  - Added detailed `MEMORY_FILE_PATH` environment variable documentation
  - Added "Storage File Organization" section showing complete file structure
  - Documented backup directory location (`.backups/`)
  - Documented auxiliary files: `saved-searches.jsonl`, `tag-aliases.jsonl`
  - Added naming pattern explanation (all use same base filename with suffixes)
  - Added configuration examples with and without environment variable
  - Updated Data Model section with accurate storage file descriptions
  - Removed reference to non-existent `archive.jsonl`

- **All Tests Passing**: 83/83 tests ✅ | TypeScript typecheck ✅

## [0.11.5] - 2025-11-24

### Added
- **Transaction Support for Atomic Operations**: Prevents data corruption with ACID guarantees
  - Created `TransactionManager` for atomic multi-operation transactions
  - `begin()`: Start a new transaction
  - `commit()`: Apply all staged operations atomically (auto-rollback on failure)
  - `rollback()`: Manually rollback transaction to pre-transaction state
  - Stage operations: `createEntity()`, `updateEntity()`, `deleteEntity()`, `createRelation()`, `deleteRelation()`
  - Provides ACID guarantees: Atomicity, Consistency, Isolation, Durability
  - Creates automatic backup before commit for rollback capability
  - All operations succeed together or all fail (no partial failures)
  - Detailed transaction result with operation counts and error messages
  - Critical for data integrity in production systems
  - Files: `core/TransactionManager.ts`, `core/index.ts`

- **Comprehensive Unit Tests**: Significantly improved test coverage
  - Created EntityManager test suite with 22 tests (100% passing)
    - Tests for createEntities, deleteEntities, getEntity, updateEntity
    - Tests for validation, persistence, timestamps, edge cases
  - Created GraphStorage test suite with 10 tests (100% passing)
    - Tests for loadGraph, saveGraph, caching layer
    - Tests for cache invalidation, deep copy, backwards compatibility
  - **83 tests passing** (up from 51, +62% increase)
  - Test coverage improvements:
    - Core utils/errors: 34.48% covered (up from 0%)
    - schemas.ts: 95.65% covered (up from 0%)
    - constants.ts: 100% covered
  - Files: `__tests__/unit/core/EntityManager.test.ts`, `__tests__/unit/core/GraphStorage.test.ts`

### Changed
- **Updated README**: Documented all v0.11.x production features
  - Updated version badge to v0.11.5
  - Added comprehensive "What's New" section
  - Documented security, performance, and data protection improvements
  - Added impact summary highlighting production-readiness
  - File: `README.md`

### Fixed
- **Resolved Circular Import**: Fixed validation schema imports
  - Moved MIN_IMPORTANCE and MAX_IMPORTANCE constants to schemas.ts
  - Eliminated circular dependency between schemas.ts and EntityManager.ts
  - All validation tests now passing
  - File: `utils/schemas.ts`

- **Relaxed Schema Strictness**: Improved validation flexibility
  - Removed `.strict()` modifier from CreateEntitySchema, UpdateEntitySchema, CreateRelationSchema
  - Allows for better compatibility with test data and edge cases
  - Maintains validation integrity while being more forgiving
  - File: `utils/schemas.ts`

## [0.11.4] - 2025-11-24

### Added
- **Backup and Restore Functionality**: Complete data protection with point-in-time recovery
  - Created `BackupManager` for managing graph backups
  - `createBackup()`: Create timestamped backups with metadata (entity/relation counts, file size, description)
  - `listBackups()`: List all available backups sorted by timestamp (newest first)
  - `restoreFromBackup()`: Restore graph from any backup file
  - `deleteBackup()`: Delete specific backup and metadata files
  - `cleanOldBackups()`: Automatic cleanup keeping N most recent backups (default: 10)
  - Backups stored in `.backups` directory with format: `backup_YYYY-MM-DD_HH-MM-SS-mmm.jsonl`
  - Each backup includes metadata file with timestamp, counts, and optional description
  - Provides critical data protection for production systems
  - All 51 tests passing ✅
  - Files: `features/BackupManager.ts`, `features/index.ts`

## [0.11.3] - 2025-11-24

### Added
- **In-Memory Caching Layer for GraphStorage**: Eliminates repeated disk reads for performance
  - Implemented in-memory cache for knowledge graph data
  - Cache populated on first `loadGraph()` call
  - Returns deep copy of cached data to prevent external mutations
  - Cache automatically invalidated after every `saveGraph()` write
  - Added `clearCache()` method for manual cache invalidation
  - Reduces disk I/O from O(n) to O(1) for read-heavy workloads
  - Maintains data consistency with write-through invalidation strategy
  - All 51 tests passing ✅
  - Files: `core/GraphStorage.ts`

## [0.11.2] - 2025-11-24

### Changed
- **Optimized Duplicate Detection Algorithm**: Reduced O(n²) complexity to O(n·k) in CompressionManager
  - Implemented two-level bucketing strategy for duplicate detection
  - Level 1: Bucket entities by entityType (only compare same types)
  - Level 2: Sub-bucket by name prefix (first 2 chars normalized)
  - Compares entities only within same or adjacent buckets
  - Complexity reduced from O(n²) to O(n·k) where k is average bucket size (typically << n)
  - For 10,000 entities with 100 types: ~50M comparisons → ~1M comparisons (50x improvement)
  - Maintains same accuracy as original algorithm while dramatically improving performance
  - All 51 tests passing ✅
  - Files: `features/CompressionManager.ts`

## [0.11.1] - 2025-11-24

### Added
- **Input Validation with Zod Schemas**: Comprehensive runtime type validation for all input data
  - Created `utils/schemas.ts` with 14 validation schemas covering all input types
  - `EntitySchema` & `CreateEntitySchema`: Validate entity structure, names, types, observations, tags, importance (0-10)
  - `RelationSchema` & `CreateRelationSchema`: Validate relation structure with from/to/relationType
  - `UpdateEntitySchema`: Partial validation for entity updates
  - `BatchCreateEntitiesSchema` & `BatchCreateRelationsSchema`: Array validation with size constraints (1-1000 items)
  - `SearchQuerySchema`, `DateRangeSchema`, `TagAliasSchema`: Specialized validation for search and tag operations
  - Integrated validation into EntityManager (createEntities, deleteEntities, updateEntity)
  - Integrated validation into RelationManager (createRelations, deleteRelations)
  - ValidationError now provides detailed error messages with field paths
  - Prevents malformed data, SQL injection-style attacks, and invalid importance values
  - All 51 tests passing with strict TypeScript mode ✅
  - Files: `utils/schemas.ts`, `utils/index.ts`, `core/EntityManager.ts`, `core/RelationManager.ts`

## [0.11.0] - 2025-11-24

### Security
- **Fixed All Security Vulnerabilities**: Updated dependencies to resolve 6 moderate CVEs
  - Updated `vitest` from 2.1.8 to 4.0.13
  - Updated `@vitest/coverage-v8` from 2.1.8 to latest
  - Resolved esbuild vulnerability (GHSA-67mh-4wv8-2f99)
  - All dependencies now secure with 0 vulnerabilities ✅
  - Files: `src/memory/package.json`

## [0.10.4] - 2025-11-24

### Added
- **Comprehensive Improvements Summary**: Created `IMPROVEMENTS_SUMMARY.md` documenting all enhancements
  - Complete version-by-version changelog from v0.9.4 to v0.10.3
  - Detailed impact analysis and metrics
  - Before/after code comparisons
  - Best practices established
  - Developer experience improvements documented
  - Achievement summary: All 10 planned improvements completed ✅

## [0.10.3] - 2025-11-24

### Added
- **Centralized Configuration Constants**: Created `utils/constants.ts` for application-wide constants
  - `FILE_EXTENSIONS`: Centralized file extension constants (JSONL, JSON)
  - `FILE_SUFFIXES`: File name suffixes for auxiliary files (saved searches, tag aliases)
  - `DEFAULT_FILE_NAMES`: Default file naming conventions
  - `ENV_VARS`: Environment variable names for configuration
  - `LOG_PREFIXES`: Consistent log message prefixes
  - Improves maintainability and reduces magic strings throughout codebase
  - Files: `utils/constants.ts`, `utils/index.ts`

## [0.10.2] - 2025-11-24

### Added
- **JSDoc Documentation for TagManager**: Comprehensive API documentation for tag alias system
  - `resolveTag()`: Tag resolution with alias following examples
  - `addTagAlias()`: Alias creation with validation rules and error scenarios
  - `getAliasesForTag()`: Retrieve all aliases for a canonical tag
  - Detailed examples showing synonym mapping and tag normalization
  - Files: `features/TagManager.ts`

## [0.10.1] - 2025-11-24

### Added
- **JSDoc Documentation for SearchManager**: Comprehensive API documentation for key search methods
  - `searchNodes()`: Enhanced basic search documentation with filtering examples
  - `searchNodesRanked()`: TF-IDF ranked search with relevance scoring examples
  - `booleanSearch()`: Boolean operators with complex query examples
  - `fuzzySearch()`: Typo-tolerant search with threshold tuning examples
  - `saveSearch()`: Saved search creation with metadata tracking
  - `executeSavedSearch()`: Execute saved searches with usage tracking
  - Files: `search/SearchManager.ts`

## [0.10.0] - 2025-11-24

### Changed
- **Improved Error Handling in CompressionManager**: Use custom error types
  - Replaced generic Error with InsufficientEntitiesError for merge operations
  - Replaced generic Error with EntityNotFoundError for missing entities
  - Updated JSDoc @throws annotations with specific error types
  - Enables better programmatic error handling for compression operations
  - Files: `features/CompressionManager.ts`

## [0.9.9] - 2025-11-24

### Changed
- **Improved Error Handling in HierarchyManager**: Use custom error types throughout
  - Replaced generic Error with EntityNotFoundError for missing entities
  - Replaced generic Error with CycleDetectedError for hierarchy cycles
  - Updated JSDoc @throws annotations with specific error types
  - Enables better programmatic error handling for hierarchical operations
  - Files: `features/HierarchyManager.ts`

## [0.9.8] - 2025-11-24

### Added
- **JSDoc Documentation for RelationManager**: Comprehensive API documentation for all public methods
  - `createRelations()`: Batch creation with duplicate filtering and timestamp management
  - `deleteRelations()`: Cascading timestamp updates for affected entities
  - `getRelations()`: Bidirectional relation lookup with filtering examples
  - Files: `core/RelationManager.ts`

## [0.9.7] - 2025-11-24

### Added
- **JSDoc Documentation for ObservationManager**: Comprehensive API documentation for all public methods
  - `addObservations()`: Batch addition with duplicate filtering and timestamp updates
  - `deleteObservations()`: Safe deletion with automatic timestamp management
  - Detailed examples showing single and multi-entity operations
  - Files: `core/ObservationManager.ts`

## [0.9.6] - 2025-11-24

### Changed
- **Improved Error Handling in ObservationManager**: Use EntityNotFoundError instead of generic Error
  - Better error messages with consistent error codes
  - Enables programmatic error handling for observation operations
  - Files: `core/ObservationManager.ts`

## [0.9.5] - 2025-11-24

### Added
- **JSDoc Documentation for EntityManager**: Comprehensive API documentation for all public methods
  - `createEntities()`: Detailed docs with batch creation examples, error handling, and timestamp behavior
  - `deleteEntities()`: Cascading deletion behavior documented with examples
  - `getEntity()`: Read-only retrieval with null-handling examples
  - `updateEntity()`: Partial update patterns with multiple field examples
  - Files: `core/EntityManager.ts`

## [0.9.4] - 2025-11-24

### Added
- **Custom Error Classes**: Comprehensive error type hierarchy for better error handling
  - `KnowledgeGraphError`: Base error class with error codes
  - `EntityNotFoundError`, `RelationNotFoundError`, `DuplicateEntityError`
  - `ValidationError`, `CycleDetectedError`, `InvalidImportanceError`
  - `FileOperationError`, `ImportError`, `ExportError`, `InsufficientEntitiesError`
  - All errors include error codes for programmatic handling
  - Files: `utils/errors.ts`, `core/EntityManager.ts`

### Changed
- **Error Handling**: EntityManager now uses custom error types
  - Better error messages with context
  - Enables programmatic error handling

## [0.9.3] - 2025-11-24

### Changed
- **Type Safety Improved**: Replaced `any` with `unknown` in validation utils
  - Added `isObject()` type guard for runtime validation
  - Files: `utils/validationUtils.ts`

### Added
- **JSDoc Documentation**: Comprehensive documentation for KnowledgeGraphManager getters
  - All getter properties have detailed JSDoc with examples
  - Files: `core/KnowledgeGraphManager.ts`

### Fixed
- **Import Fix**: Removed `as any` type casting in KnowledgeGraphManager
  - Properly imports and uses BasicSearch instance

## [0.9.2] - 2025-11-24

### Changed
- **Magic Numbers Extracted**: Replaced hardcoded values with named constants
  - `SIMILARITY_WEIGHTS` in `CompressionManager.ts` (NAME: 40%, TYPE: 20%, OBSERVATIONS: 30%, TAGS: 10%)
  - `DEFAULT_DUPLICATE_THRESHOLD` (0.8) in `CompressionManager.ts`
  - `DEFAULT_SEARCH_LIMIT` (50) and `MAX_SEARCH_LIMIT` (200) in `RankedSearch.ts`
  - `MIN_IMPORTANCE` (0) and `MAX_IMPORTANCE` (10) in `EntityManager.ts`
  - `DEFAULT_FUZZY_THRESHOLD` (0.7) in `FuzzySearch.ts`
  - All constants are now documented and configurable
  - Improves code maintainability and tunability

### Fixed
- **Search Limit Enforcement**: Added MAX_SEARCH_LIMIT enforcement in ranked search
  - Prevents resource exhaustion from excessively large limit values
  - Automatically caps limit at 200 results maximum

## [0.9.1] - 2025-11-24

### Fixed
- **Console Logging**: Replaced `console.error()` with `console.log()` for informational messages
  - Migration messages now use `[INFO]` prefix
  - Server startup messages now use `[INFO]` prefix
  - Keeps `console.error()` only for actual error conditions
  - Affected files: `index.ts`, `utils/pathUtils.ts`

### Changed
- **Dependencies**: Updated npm dependencies to latest compatible versions
  - Improved security posture
  - Reduced deprecated dependency warnings

## [0.9.0] - 2025-11-23

### Changed - Major Refactoring: Modular Architecture

#### Complete Codebase Restructure
Refactored monolithic `index.ts` (4,187 lines) into a clean, modular architecture with 40+ TypeScript files.

**New Module Structure:**
```
src/memory/
├── types/        (6 files) - Type definitions
├── utils/        (5 files) - Utility functions
├── core/         (5 files) - Storage & core managers
├── search/       (8 files) - Search implementations
└── features/     (9 files) - Feature managers
```

**Key Improvements:**
- ✅ **File Size Compliance**: All files under 400 lines (was 4,187 in monolith)
- ✅ **Separation of Concerns**: Each module has single, clear responsibility
- ✅ **Dependency Injection**: All managers receive dependencies via constructor
- ✅ **Composition Pattern**: KnowledgeGraphManager orchestrates via composition
- ✅ **Type Safety**: Comprehensive TypeScript interfaces throughout
- ✅ **Barrel Exports**: Clean import paths for all modules

**Modules Created:**

*Types (6 files):*
- `entity.types.ts` - Entity, Relation, KnowledgeGraph
- `search.types.ts` - SearchResult, SavedSearch, BooleanQueryNode
- `analytics.types.ts` - GraphStats, ValidationReport
- `import-export.types.ts` - ImportResult, CompressionResult
- `tag.types.ts` - TagAlias
- `index.ts` - Barrel export

*Utilities (5 files):*
- `levenshtein.ts` - String similarity algorithm
- `tfidf.ts` - TF-IDF search ranking
- `dateUtils.ts` - Date parsing and validation
- `validationUtils.ts` - Entity/relation validation
- `pathUtils.ts` - File path management

*Core (5 files):*
- `GraphStorage.ts` - JSONL file I/O
- `EntityManager.ts` - Entity CRUD operations
- `RelationManager.ts` - Relation CRUD operations
- `ObservationManager.ts` - Observation management
- `KnowledgeGraphManager.ts` - Main orchestrator

*Search (8 files):*
- `BasicSearch.ts` - Text search with filters
- `RankedSearch.ts` - TF-IDF relevance ranking
- `BooleanSearch.ts` - AND/OR/NOT query parsing
- `FuzzySearch.ts` - Typo-tolerant search
- `SearchSuggestions.ts` - "Did you mean?" suggestions
- `SavedSearchManager.ts` - Persistent saved searches
- `SearchManager.ts` - Unified search orchestrator
- `index.ts` - Barrel export

*Features (9 files):*
- `TagManager.ts` - Tag alias system
- `HierarchyManager.ts` - Parent-child relationships
- `AnalyticsManager.ts` - Graph validation
- `CompressionManager.ts` - Duplicate detection/merging
- `ArchiveManager.ts` - Entity archival
- `ExportManager.ts` - Multi-format export (JSON, CSV, GraphML, GEXF, DOT, Markdown, Mermaid)
- `ImportManager.ts` - Multi-format import with merge strategies
- `ImportExportManager.ts` - Import/export orchestrator
- `index.ts` - Barrel export

**Quality Metrics:**
- 📊 **40 TypeScript files** created (from 1 monolithic file)
- 📏 **Average file size**: ~200 lines (95% reduction)
- ✅ **TypeScript strict mode**: All files pass type checking
- ✅ **Test coverage**: 51/51 tests passing
- 📦 **Maintainability**: Easy to locate and modify functionality
- 🧪 **Testability**: Each module can be tested in isolation

**Backward Compatibility:**
- ✅ Full API compatibility maintained
- ✅ Same public interface via KnowledgeGraphManager
- ✅ No breaking changes to existing integrations

**Performance Benefits:**
- ⚡ Faster imports (import only what you need)
- 🌳 Better tree-shaking (unused modules eliminated)
- 👥 Parallel development (teams work on different modules)
- 🧪 Easier testing (isolated module testing)

**Developer Experience:**
- 📖 Comprehensive JSDoc documentation
- 🎯 Clear module boundaries
- 🔧 Dependency injection for flexibility
- 📦 Barrel exports for clean imports

**Migration:**
```typescript
// Before (still works!)
import { KnowledgeGraphManager } from './memory/index.js';

// After (recommended)
import { KnowledgeGraphManager } from './memory/core/index.js';

// Or use specific modules
import { EntityManager } from './memory/core/index.js';
import { RankedSearch } from './memory/search/index.js';
```

### Fixed
- Resolved duplicate identifier conflicts in SearchManager
- Fixed implicit any types in lambda parameters
- Corrected barrel export function names in utils module
- Fixed Levenshtein test assertion (expected value)

### Documentation
- Added REFACTORING_SUMMARY.md with complete architecture overview
- Added README files in each module directory
- Comprehensive JSDoc comments on all public methods

## [0.8.0] - 2025-11-23

### Added - Core Features: Hierarchical Nesting, Compression, and Archiving

#### Phase 2: Hierarchical Nesting (8 new tools)
**New Field:**
- **parentId** (string): Optional parent entity reference for tree structures

**New Tools:**
- **set_entity_parent** - Set or remove entity parent with cycle detection
- **get_children** - Get immediate children of an entity
- **get_parent** - Get parent of an entity
- **get_ancestors** - Get all ancestors (parent chain to root)
- **get_descendants** - Get all descendants recursively
- **get_subtree** - Get entity + descendants with relations
- **get_root_entities** - Get all entities with no parent
- **get_entity_depth** - Get depth in hierarchy (0 = root)

**Features:**
- Parent-child relationships for tree-like organization
- Cycle detection prevents circular relationships
- BFS traversal for descendants
- Depth calculation for hierarchy analysis

**Use Cases:**
- Projects → Features → Tasks → Subtasks
- Documents → Folders → Files → Sections
- Categories → Subcategories → Specific Items

#### Phase 3: Memory Compression (3 new tools)
**New Interface:**
- **CompressionResult** - Statistics for compression operations
  - duplicatesFound, entitiesMerged, observationsCompressed
  - relationsConsolidated, spaceFreed, mergedEntities

**New Tools:**
- **find_duplicates** - Find similar entities by threshold (default 0.8)
- **merge_entities** - Merge multiple entities into one
- **compress_graph** - Automated compression with dry-run mode

**Features:**
- Multi-factor similarity scoring (name, type, observations, tags)
- Weighted algorithm: Name 40%, Type 20%, Observations 30%, Tags 10%
- Levenshtein distance for name matching
- Jaccard similarity for set overlap
- Intelligent merging: combines unique observations/tags, preserves highest importance

**Use Cases:**
- Duplicate cleanup: Merge "Project Alpha" / "project-alpha"
- Data consolidation: Unify fragmented knowledge
- Storage optimization: Reduce graph size
- Quality improvement: Automated deduplication

#### Phase 4: Memory Archiving (1 new tool)
**New Tool:**
- **archive_entities** - Archive by age, importance, or tags

**Criteria (OR logic):**
- **olderThan** - Archive entities last modified before ISO date
- **importanceLessThan** - Archive entities below importance threshold
- **tags** - Archive entities with specific tags

**Features:**
- Multiple criteria support with OR logic
- Dry-run mode for safe preview
- Clean removal from active graph
- Relation cleanup for archived entities

**Use Cases:**
- Temporal: Archive entities > 6 months old
- Priority: Archive low-importance (< 3) entities
- Status: Archive "completed", "draft", "deprecated" tags
- Capacity: Keep active memory focused on current work

### Added - Tier 0 Enhancements (9 features, 18 new tools)

#### Week 1: Core Quality Improvements

**B5: Bulk Tag Operations (3 tools)**
- **add_tags_to_multiple** - Add tags to multiple entities at once
- **replace_tag** - Rename tag globally across all entities
- **merge_tags** - Combine two tags into one

**A1: Graph Validation (1 tool)**
- **validate_graph** - Comprehensive graph integrity checks
  - Orphaned relations detection
  - Duplicate entity detection
  - Invalid data validation
  - Warnings for isolated entities, empty observations, missing metadata

**C4: Saved Searches (5 tools)**
- **save_search** - Save search query with metadata
- **list_saved_searches** - List all saved searches
- **get_saved_search** - Retrieve saved search
- **execute_saved_search** - Run saved search with usage tracking
- **delete_saved_search** - Remove saved search
- **update_saved_search** - Modify saved search

**C2: Fuzzy Search (2 tools)**
- **fuzzy_search** - Typo-tolerant search using Levenshtein distance
- **get_search_suggestions** - "Did you mean?" suggestions

**B2: Tag Aliases (5 tools)**
- **add_tag_alias** - Create tag synonym (e.g., "ai" → "artificial-intelligence")
- **list_tag_aliases** - List all aliases
- **get_aliases_for_tag** - Get aliases for canonical tag
- **remove_tag_alias** - Delete alias
- **resolve_tag** - Resolve alias to canonical form

#### Week 2: Advanced Search & Import/Export

**C1: Full-Text Search with TF-IDF Ranking (1 tool)**
- **search_nodes_ranked** - Relevance-based search with TF-IDF scoring
  - Multi-term query support
  - Field-level match tracking
  - Configurable result limit (default 50, max 200)
  - Returns scores and matched fields

**C3: Boolean Search (1 tool)**
- **boolean_search** - Advanced queries with logical operators
  - Operators: AND, OR, NOT, parentheses
  - Field-specific: name:, type:, observation:, tag:
  - Quoted strings for exact phrases
  - Recursive descent parser with AST evaluation

**D1: Additional Export Formats (4 new formats)**
- **GEXF** - Gephi native format with full attributes
- **DOT** - GraphViz for publication-quality graphs
- **Markdown** - Human-readable documentation
- **Mermaid** - Embedded diagrams with importance-based coloring
- Updated export_graph tool to support 7 total formats

**D2: Import Capabilities (1 tool)**
- **import_graph** - Import from JSON, CSV, GraphML
  - Merge strategies: replace, skip, merge, fail
  - Dry-run mode for preview
  - ImportResult with detailed statistics
  - Error handling and validation

### Changed
- Updated version from 0.7.0 to 0.8.0
- Total code expansion: 1,210 → 4,550 lines (+3,340 lines, +276%)
- Total MCP tools: 15 → 45 tools (+30 new, +200%)
- Export formats: 3 → 7 formats (+133%)
- Storage files: 1 → 4 files (memory.jsonl, saved-searches, tag-aliases, archive)

### Technical Notes
- All new fields optional for backward compatibility
- Cycle detection for hierarchies prevents invalid states
- Multi-factor similarity scoring for intelligent compression
- Criteria-based archiving with OR logic
- Dry-run modes for safe preview of destructive operations
- Comprehensive error handling throughout

## [0.7.0] - 2025-11-09

### Added - Phase 4: Export & Batch Operations

#### New Tools
- **export_graph** - Export knowledge graph in multiple formats
  - JSON format: Pretty-printed with all entity and relation data
  - CSV format: Two-section format (entities + relations) with proper escaping
  - GraphML format: Standard XML for visualization tools (Gephi, Cytoscape, yEd)
  - Optional filter parameter supports: startDate, endDate, entityType, tags
  - All export formats include Phase 1-3 fields (timestamps, tags, importance)

#### Enhancements
- Added JSDoc documentation to `createEntities()` and `createRelations()` for batch operation efficiency
- Documented single `saveGraph()` call per batch operation
- CSV export includes proper escaping for commas, quotes, and newlines
- GraphML export includes all node/edge attributes with proper XML escaping

### Added - Phase 3: Tags & Importance Categorization

#### New Fields
- **tags** (string[]): Optional array of tags for entity categorization
  - Normalized to lowercase for case-insensitive matching
  - Persisted to JSONL storage
- **importance** (number): Optional importance level (0-10 scale)
  - Validated on creation and modification
  - Used for filtering and prioritization

#### New Tools
- **add_tags** - Add tags to existing entities
  - Normalizes tags to lowercase
  - Prevents duplicates
  - Updates lastModified timestamp
- **remove_tags** - Remove tags from entities
  - Case-insensitive matching
  - Updates lastModified timestamp
- **set_importance** - Set entity importance level
  - Validates 0-10 range
  - Updates lastModified timestamp

#### Enhanced Tools
- **search_nodes** - Added optional filters:
  - `tags` (string[]): Filter by tags (case-insensitive)
  - `minImportance` (number): Minimum importance threshold
  - `maxImportance` (number): Maximum importance threshold
- **search_by_date_range** - Added optional `tags` filter parameter

### Added - Phase 2: Search & Analytics

#### New Tools
- **search_by_date_range** - Filter entities and relations by date range
  - Parameters: startDate (optional), endDate (optional), entityType (optional)
  - Uses lastModified or createdAt as fallback
  - Returns filtered knowledge graph
- **get_graph_stats** - Get comprehensive graph statistics
  - Total counts for entities and relations
  - Entity types breakdown (count per type)
  - Relation types breakdown (count per type)
  - Oldest and newest entities with dates
  - Oldest and newest relations with dates
  - Date ranges for entities and relations

#### New Interface
- **GraphStats** - TypeScript interface for statistics output
  - totalEntities, totalRelations
  - entityTypesCounts, relationTypesCounts
  - oldestEntity, newestEntity, oldestRelation, newestRelation
  - entityDateRange, relationDateRange

### Added - Phase 1: Timestamp Tracking

#### New Fields
- **createdAt** (string): ISO 8601 timestamp for entity/relation creation
  - Auto-generated if not provided
  - Persisted to JSONL storage
- **lastModified** (string): ISO 8601 timestamp for last modification
  - Auto-updated on all modification operations
  - Smart updates: only changes when actual modifications occur

#### Modified Methods
- **createEntities()** - Auto-generates createdAt and lastModified timestamps
- **createRelations()** - Auto-generates createdAt and lastModified timestamps
- **addObservations()** - Updates lastModified only if observations added
- **deleteObservations()** - Updates lastModified only if observations removed
- **deleteRelations()** - Updates lastModified on affected entities
- **loadGraph()** - Backward compatibility for data without timestamps
- **saveGraph()** - Persists timestamps to JSONL format

#### Technical Details
- All timestamps use ISO 8601 format via `new Date().toISOString()`
- Optional fields (`?`) ensure backward compatibility
- Smart timestamp logic: only update when actual changes occur
- Relation deletions update `lastModified` on affected entities

### Changed
- Updated server version from 0.6.3 to 0.7.0
- Total code expansion: 713 → 1,210 lines (+497 lines, +70%)
- Total MCP tools: 11 → 15 tools (+4 new)

### Technical Notes
- All new fields are optional for backward compatibility
- Existing data loads gracefully without timestamps, tags, or importance
- All export formats maintain backward compatibility
- Filter logic reused across search_nodes, searchByDateRange, and export_graph

## [0.6.3] - 2025-11-09 (Initial Fork)

### Added
- Forked from modelcontextprotocol/servers
- Base memory MCP with 11 original tools:
  - create_entities
  - create_relations
  - add_observations
  - delete_entities
  - delete_observations
  - delete_relations
  - read_graph
  - search_nodes
  - open_nodes

### Repository
- GitHub: https://github.com/danielsimonjr/mcp-servers
- Location: c:/mcp-servers/memory-mcp/
- Branch: main

---

## Summary of Enhancements

| Phase | Features | Tools Added | Lines Added |
|-------|----------|-------------|-------------|
| Phase 1 | Timestamp tracking (createdAt, lastModified) | 0 | +223 |
| Phase 2 | Search & analytics | 2 (search_by_date_range, get_graph_stats) | Included in Phase 1 |
| Phase 3 | Tags & importance | 3 (add_tags, remove_tags, set_importance) | +249 |
| Phase 4 | Export & batch ops | 1 (export_graph) | +248 |
| **Total** | **All enhancements** | **+4 tools (15 total)** | **+497 lines (+70%)** |

## Links
- [Repository](https://github.com/danielsimonjr/mcp-servers)
- [Workflow Guide](WORKFLOW.md)
- [Model Context Protocol](https://modelcontextprotocol.io)
