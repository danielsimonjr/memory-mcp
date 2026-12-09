# Memory MCP - System Architecture

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Architecture Principles](#architecture-principles)
3. [System Context](#system-context)
4. [Layers](#layers)
5. [Data Model](#data-model)
6. [Key Design Decisions](#key-design-decisions)
7. [Request Flow](#request-flow)
8. [Performance Considerations](#performance-considerations)
9. [Security Architecture](#security-architecture)
10. [Testing Strategy](#testing-strategy)

---

## System Overview

Memory MCP is a Model Context Protocol (MCP) server. It gives an AI client a persistent knowledge graph of entities, relations and observations.

This repository is the protocol layer only. It has five TypeScript files in `src/`. All graph logic lives in the
[`@danielsimonjr/memoryjs`](https://github.com/danielsimonjr/memoryjs) library, and `package.json` holds the version range of that library.
The architecture documents of memoryjs describe its managers, its storage classes and its search algorithms.

What the server does:

- **Tools**: The server exposes one MCP tool for each operation. [API.md](API.md) is the reference of every tool.
- **Graph**: The tools create and query entities, relations and observations.
- **Search**: The tools offer basic, ranked, boolean, fuzzy, semantic and hybrid search.
- **Organization**: The tools offer tags, importance, parent-child hierarchy, duplicate detection and archiving.
- **Memory features**: The tools also cover sessions, decay, governance, multi-agent visibility, temporal validity and ingestion. The memoryjs library implements each of these.
- **Transport**: The server speaks MCP over stdio. It serves the protocol revision 2026-07-28, and it accepts clients of the 2025 revision on the same connection.
- **Large responses**: A handler of a tool that can return a large payload compresses a response over the size limit. See "Response Compression".

---

## Architecture Principles

### 1. Thin Protocol Layer
- **No graph logic here**: Each handler validates its arguments, calls the library through `ManagerContext`, and formats the result.
- **One registry**: `toolHandlers` maps a tool name to a handler. The schema of each tool is in `toolDefinitions`.

### 2. Validate at the Handler
- **Handler-owned checks**: The `inputSchema` in a tool definition is the contract that `tools/list` shows to a client. Nothing between a client and a handler checks the arguments against it. Each handler checks its own arguments with Zod schemas and `validateWithSchema`.

### 3. Errors Stay in the Response
- **No thrown errors**: `handleToolCall` catches every exception and returns a response with `isError: true`.

### 4. Testability
- **Real context in tests**: Tests build a real `ManagerContext` on a temporary file and call `handleToolCall`. They need no mock of the library.

### 5. One Process, One Graph Store
- **Shared context**: One `ManagerContext` serves every connection of the process. The graph persists in storage.

---

## System Context

```
┌─────────────────────────────────────────────────────────────┐
│                     MCP Client (Claude)                      │
└───────────────────────────┬──────────────────────────────────┘
                            │ MCP protocol (JSON-RPC over stdio)
┌───────────────────────────┴──────────────────────────────────┐
│                   Memory MCP Server (this repository)        │
│                                                              │
│  src/index.ts          entry point, starts the server        │
│  src/server/MCPServer.ts      tools/list and tools/call      │
│  src/server/toolDefinitions.ts   the tool schemas            │
│  src/server/toolHandlers.ts      one handler for each tool   │
│  src/server/responseCompressor.ts   Brotli for big responses │
└───────────────────────────┬──────────────────────────────────┘
                            │ ManagerContext
┌───────────────────────────┴──────────────────────────────────┐
│   @danielsimonjr/memoryjs  (managers, search, storage)       │
└───────────────────────────┬──────────────────────────────────┘
                            │ file system
                ┌───────────┴───────────┐
                │ JSONL file (default)  │
                │ or SQLite database    │
                │ (MEMORY_STORAGE_TYPE  │
                │  =sqlite)             │
                └───────────────────────┘
```

### External Actors

1. **MCP Client (Claude)**: An AI assistant that calls the tools over the MCP protocol.
2. **File System**: Persistent storage of the graph. The file is a JSONL file by default, and a SQLite database when `MEMORY_STORAGE_TYPE=sqlite`.
3. **Developer**: Maintains and extends the server.

---

## Layers

### Layer 1: Protocol Layer (this repository)

[COMPONENTS.md](COMPONENTS.md) describes each of the five files, with the exported signatures. The roles are:

| File | Role |
|---|---|
| `src/index.ts` | Reads `MEMORY_FILE_PATH` and `MEMORY_STORAGE_TYPE`, creates the `ManagerContext` and the `MCPServer`, and exits when stdin closes. |
| `src/server/MCPServer.ts` | Builds one MCP `Server` for each stdio connection. Routes `tools/list` and `tools/call`. |
| `src/server/toolDefinitions.ts` | The array of tool schemas. |
| `src/server/toolHandlers.ts` | The handler registry and `handleToolCall`. |
| `src/server/responseCompressor.ts` | Compresses and decompresses a large text response. |

### Layer 2: Library Layer (memoryjs)

`ManagerContext` is the one object that the protocol layer holds. It creates its managers on first access. A handler reaches the managers, and the storage, through the context.
The library owns the logic for entities, relations, search, tags, hierarchy, compression of duplicates, import and export, and the memory features.

### Layer 3: Storage (memoryjs)

The library has two storage backends:

- **JSONL** (default): one file. Each line is one JSON record. A record has a `type` of `entity` or `relation`.
- **SQLite**: a database file. `MEMORY_STORAGE_TYPE=sqlite` selects it, and `src/index.ts` passes the choice to the context.

Any other value of `MEMORY_STORAGE_TYPE` selects JSONL.

---

## Data Model

The graph types come from memoryjs. The block below shows a subset of the keys. [API.md, Common Types](API.md#common-types) lists every key of `Entity` (24 keys) and `Relation` (9 keys).

```typescript
interface Entity {
  name: string;             // The key of the entity
  entityType: string;       // Category, for example "person"
  observations: string[];   // Free-form facts
  id?: string;
  createdAt?: string;       // ISO 8601
  lastModified?: string;    // ISO 8601
  tags?: string[];
  importance?: number;
  parentId?: string;
  // ... more optional fields: lifecycle, validity period, versioning, project scope
}

interface Relation {
  from: string;             // Source entity name
  to: string;               // Target entity name
  relationType: string;
  createdAt?: string;
  lastModified?: string;
  weight?: number;
  confidence?: number;
  metadata?: Record<string, unknown>;
  // ... more optional fields
}

interface KnowledgeGraph {
  entities: Entity[];
  relations: Relation[];
}
```

The package `@danielsimonjr/memoryjs` declares the complete types.

**JSONL storage format**: Each line is one record, for example:

```jsonl
{"type":"entity","name":"Alice","entityType":"person","observations":["Engineer"],"createdAt":"...","lastModified":"...","id":"..."}
{"type":"relation","from":"Alice","to":"Bob","relationType":"knows","createdAt":"...","lastModified":"..."}
```

---

## Key Design Decisions

### 1. Why a Separate Protocol Layer?

**Decision**: Keep the MCP server in its own package, and keep the graph logic in the memoryjs library.

**Rationale**:
- **Reuse**: Other programs use the library without an MCP server.
- **Small surface**: The protocol layer has five files, and a change to the protocol touches no graph logic.
- **Typed contract**: The protocol layer imports names from the library, and `bun run typecheck` fails when the library removes or renames one of them.

### 2. Why One Handler Registry?

**Decision**: `toolHandlers` is a plain record from tool name to handler. `handleToolCall` accepts a name only when it is an own property of the record.

**Rationale**:
- **One lookup**: A new tool is one schema in `toolDefinitions` and one handler in `toolHandlers`.
- **Safe lookup**: A client-supplied name such as `toString` is not a tool.

### 3. Why Errors in the Response?

**Decision**: `handleToolCall` returns `{ content: [{ type: 'text', text: 'Error: <message>' }], isError: true }` for an unknown tool and for an exception of a handler. It does not rethrow.

**Rationale**:
- **Client visibility**: A client reads the error text and can correct its call. A thrown error closes the request with a protocol error that has no useful text.

### 4. Why Compress in the Handler?

**Decision**: Seven handlers wrap their result in `withCompression`. The wrapper compresses a text over 256 KB with Brotli and returns a `CompressedResponse` as JSON text.

**Rationale**:
- **Bounded cost**: Only the tools that can return a whole graph or a whole subtree pay for the size check. A search with a limit stays small.

### 5. Why Is the JSONL File the Default?

**Decision**: JSONL is the default backend. SQLite is opt-in.

**Rationale**:
- **Readable**: A person can read and diff the file.
- **No native addon needed**: The default path needs no SQLite binding.

---

## Request Flow

[DATAFLOW.md](DATAFLOW.md) shows the flow of a request, the error frames and the compression step. In short:

1. The client sends `tools/call` with a tool name and an `arguments` object.
2. The `tools/call` handler of `MCPServer` calls `handleToolCall(name, args ?? {}, ctx)`.
3. `handleToolCall` finds the handler. A handler validates its arguments, calls the library, and formats the result.
4. The server returns the response to the client. The response is a text content item. When `isError` is true, the response is an error. A client tests `isError`, because a few handlers return an error text with no `Error:` prefix (see API.md, "Error Handling").

---

## Performance Considerations

### Optimization Strategies

1. **Library cache**: memoryjs keeps the graph in memory and invalidates the cache when a write happens.
2. **Lazy managers**: `ManagerContext` creates a manager on first access, so the server starts without the cost of the unused features.
3. **Response compression**: A response over 256 KB shrinks with Brotli before it goes over the transport.
4. **Bounded search tools**: The search tools that take a `limit` return a bounded result and need no compression.

The size limit and the Brotli quality come from `COMPRESSION_CONFIG` in memoryjs. [COMPONENTS.md](COMPONENTS.md) names the two settings.

---

## Security Architecture

### Input Validation

A handler checks each argument before it calls the library:

```typescript
const entities = validateWithSchema(args.entities, BatchCreateEntitiesSchema, 'Invalid entities data');
```

`validateWithSchema` throws a `ValidationError` when the value does not fit the schema. `handleToolCall` turns the error into a response with `isError: true` and the text `Error: Invalid entities data`. The text has the message of the handler and no path inside the value.

### File Paths

- **Storage path**: `ensureMemoryFilePath()` of memoryjs resolves the path of the storage file from `MEMORY_FILE_PATH`.
- **Export path**: The handler of `export_graph` passes `outputPath` through `validateFilePath` before it writes a file.

### Error Handling

`handleToolCall` returns the message of an exception as response text. A handler does not add stack traces or paths of its own.

### Code Execution

The protocol layer does no dynamic code evaluation and loads no module by a name that a client supplies.

---

## Testing Strategy

The tests in this package cover the server layer. They test the tool definitions, the tool handlers, the response compressor, the file-path logic and the MCP protocol. The tests of the graph logic live in `@danielsimonjr/memoryjs`. Vitest runs all tests from `tests/`.

### Test Layout

| Directory | Scope |
|-----------|-------|
| `tests/e2e/tools/` | One file for each group of tools, and a smoke test of the handlers. Each test calls the tool handlers and checks the responses. |
| `tests/integration/` | `server.test.ts` tests the `MCPServer` class. `mcp-2-protocol.test.ts` tests the MCP 2026-07-28 protocol revision. |
| `tests/unit/` | The response compressor, the read-only contract of `loadGraph()`, and the native-install probe of the migrate tool. |
| `tests/unit/server/` | The contract of the tool schemas, and the handler of `validate_fact_against_world`. |
| `tests/unit/api-docs/` | The API.md gates. One gate compares each Returns block with the type that its handler returns. The other gate calls each Example block of API.md on a seeded graph. |
| `tests/` | `ensureMemoryFilePath` and `KnowledgeGraphManager`. |

`TEST_COVERAGE.md` in this directory is a generated map from each source file to its test files.

### Coverage

The `test` script prints a V8 coverage table for `src/`. Read the figures from that table. This document does not copy the figures, because each test change moves them.

### Continuous Integration

```bash
# Run all tests with a coverage report
bun run test

# Type checking of the source and of the tests
bun run typecheck
bun run typecheck:tests

# Regenerate the dependency and test coverage reports
bun run docs:deps
```

---

## Verification

Generated 2026-10-16 by `repo-tools map`.
Regenerate the generated reports: `npm run docs:deps` · Check: `repo-tools check . --docs=docs/architecture`

The claims below and the generated reports in this directory both come from `repo-tools map .` (`npm run docs:deps`),
which reads the whole repository.

| Claim | Value | Source |
|---|---|---|
| totalSourceFiles | 76 | repo-tools map (whole repository) |
| runtimeCircularDeps | 0 | repo-tools map (whole repository) |
| typeOnlyCircularDeps | 0 | repo-tools map (whole repository) |

**Both circular-dependency counts are 0 and the search was not truncated**
(`circularDepsTruncated: false`). The counts are true zeros, not the result of an unfinished search.
