# Memory MCP - Data Flow Documentation

This document shows how a request moves through this repository: from the MCP client, through the five files of the server layer, into the `@danielsimonjr/memoryjs` library and back.
The internal flows of the library (its caches, its search algorithms and its storage writes) are in the
[memoryjs architecture documents](https://github.com/danielsimonjr/memoryjs/tree/master/docs/architecture).

---

## Table of Contents

1. [Overview](#overview)
2. [Request Processing Flow](#request-processing-flow)
3. [Example: create_entities](#example-create_entities)
4. [Handler Patterns](#handler-patterns)
5. [Response Compression Flow](#response-compression-flow)
6. [Error Handling Flow](#error-handling-flow)
7. [Verification](#verification)

---

## Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  MCP client request (JSON-RPC, stdio)                           │
└─────────────────────────┬───────────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│  Server layer (this repository)                                 │
│  MCPServer  ──►  handleToolCall  ──►  toolHandlers[name]        │
│                                         │                       │
│                                         ├─ validateWithSchema   │
│                                         ├─ ManagerContext call  │
│                                         └─ format the response  │
│                                            (withCompression for │
│                                             seven tools)        │
└─────────────────────────┬───────────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│  memoryjs: ManagerContext, managers, search, storage            │
│  JSONL file (default) or SQLite database                        │
└─────────────────────────┬───────────────────────────────────────┘
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│  MCP client response: one text content item                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## Request Processing Flow

```
1. The client sends tools/call with a tool name and an arguments object.
        │
        ▼
2. The tools/call handler of MCPServer calls
   handleToolCall(name, args ?? {}, ctx).
        │
        ▼
3. handleToolCall looks up the name in toolHandlers.
   - A name that is not an own property of toolHandlers returns
     "Error: Unknown tool: <name>" with isError: true.
        │
        ▼
4. The handler runs inside a try block.
   - It checks each argument with validateWithSchema or a Zod schema.
   - It calls a manager, or the storage, through the ManagerContext.
        │
        ▼
5. The handler formats the result with formatToolResponse (JSON text),
   formatTextResponse (plain text) or formatRawResponse (a text that is
   already final).
        │
        ▼
6. An exception at step 4 returns "Error: <message>" with isError: true.
   Otherwise the response goes back to the client.
```

The library does the storage work at step 4. A read tool reads the graph. A write tool changes the graph and writes it to the JSONL file or the SQLite database.

---

## Example: create_entities

```typescript
// 1. Client request
{
  "method": "tools/call",
  "params": {
    "name": "create_entities",
    "arguments": {
      "entities": [
        { "name": "Alice", "entityType": "person", "observations": ["Engineer"] }
      ]
    }
  }
}

// 2. handleToolCall finds toolHandlers['create_entities'].
// 3. The handler checks args.entities with BatchCreateEntitiesSchema.
// 4. The handler adds the active project scope to each entity that has no projectId (see set_project_scope).
// 5. The handler calls the entity manager of the context to create the entities.
// 6. The handler returns formatToolResponse(createdEntities).

// 7. Client response
{
  "content": [{
    "type": "text",
    "text": "[\n  {\n    \"name\": \"Alice\",\n    \"entityType\": \"person\",\n    \"observations\": [\"Engineer\"],\n    \"id\": \"...\",\n    \"createdAt\": \"...\",\n    \"lastModified\": \"...\"\n  }\n]"
  }]
}
```

The text is the JSON of the created entities. The library adds `id`, `createdAt` and `lastModified`. In the real response, `JSON.stringify` indents the text with two spaces.

---

## Handler Patterns

Each handler follows one of these patterns. [API.md](API.md) states the parameters and the response of each tool.

| Pattern | What the handler does | Example tools |
|---|---|---|
| Write | Checks the arguments, calls the library to change the graph, and returns the changed records or a message. | `create_entities`, `add_observations`, `create_relations` |
| Read | Checks the arguments, reads the graph, and returns records or a derived value. | `open_nodes`, `search_nodes`, `get_graph_stats` |
| Cascade | A library call changes more than the named record. `delete_entities` also removes the relations of the deleted entities. | `delete_entities` |
| Export | Reads the graph, converts it to the chosen format, and returns the text, a compressed form, or writes a file (see API.md). | `export_graph` |
| Import | Checks the format and the merge strategy, merges the data into the graph, and returns a count of what changed. | `import_graph` |
| Session state | Changes state that lives in the server process, not in the graph. | `set_project_scope` |

A call that refers to an entity that does not exist returns an error response. For example, `create_relations` with a name that has no entity returns `Error: Relations reference non-existent entities`.

---

## Response Compression Flow

Seven handlers pass their work to `withCompression`: `read_graph`, `open_nodes`, `search_nodes`, `get_subtree`, `synthesize_collaborative_context`, `search_cross_agent` and `get_visible_memories`.

```
handler work ──► ToolResponse (text) ──► withCompression
                                            │
                      content[0] is not text? ── yes ──► return it unchanged
                                            │ no
                                            ▼
                         maybeCompressResponse(text)
                                            │
              text size <= threshold? ── yes ──► return the original response
                                            │ no
                                            ▼
        Brotli compress, Base64 encode, return JSON text of a CompressedResponse
        { compressed: true, compressionFormat: 'brotli', encoding: 'base64',
          originalSize, compressedSize, data }
```

A client that receives text with `"compressed": true` decodes the `data` field. `decompressResponse` in `responseCompressor.ts` does the same in code.
`export_graph` has its own `compress` option. See API.md.

---

## Error Handling Flow

```
┌─────────────────────────────────────────────────────────────┐
│ Sources of an error                                          │
│ ├── an unknown tool name                                     │
│ ├── validateWithSchema rejects an argument (ValidationError) │
│ └── the library throws (for example, an entity is missing)   │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│ handleToolCall                                               │
│ try { return await handler(ctx, args); }                     │
│ catch (error) { text = `Error: ${message}` }                 │
└─────────────────────────────────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│ MCP response                                                 │
│ {                                                            │
│   "content": [{ "type": "text",                              │
│                 "text": "Error: Invalid entities data" }],   │
│   "isError": true                                            │
│ }                                                            │
└─────────────────────────────────────────────────────────────┘
```

`handleToolCall` never throws. The message of a validation error is the text that the handler passed to `validateWithSchema`, for example `Invalid entities data`. It holds no path inside the argument.
The section "Error Handling" of API.md states the two forms of an error text. A few handlers catch their own errors and return a text with no `Error:` prefix, so a client tests `isError`.

---

## Verification

Generated 2026-10-16 by `repo-tools map`.
Regenerate the generated reports: `npm run docs:deps` · Check: `repo-tools check . --docs=docs/architecture`

The claims below and the generated reports in this directory come from `repo-tools map .`, which reads the whole repository.

| Claim | Value | Source |
|---|---|---|
| entryRoots | 2 | repo-tools map (whole repository) |
| reachableFiles | 5 | repo-tools map (whole repository) |
| orphanedFiles | 0 | repo-tools map (whole repository) |
| noImporterFileCount | 0 | repo-tools map (whole repository) |
| runtimeCircularDeps | 0 | repo-tools map (whole repository) |

**`reachableFiles` is 5, far below `totalSourceFiles`. The low value is expected.** The two package entry points reach the server layer.
`entryRoots` is 10. Two roots are the package entry points: `src/index.ts` and `src/server/MCPServer.ts`.
Three more roots are `src/server/responseCompressor.ts`, `src/server/toolDefinitions.ts` and `src/server/toolHandlers.ts`.
The last five roots are the helper files of the API.md Returns gate: `check.ts`, `conform.ts`, `derive.ts`, `doc.ts` and `shape.ts` in `tests/unit/api-docs/`.
The script `typecheck:tests` runs `tsc -p tsconfig.test.json`.
The tsconfig includes `src/**/*` and `tests/**/*`.
`repo-tools map` takes each file of those folders that is not a `.test.ts` file as a root.
Without the script, `entryRoots` is 2.
The other files are the test suite and the tooling. Nothing imports them, because a runner starts them.
`orphanedFiles` and `noImporterFileCount` are both 0, so the graph has no unexplained file.
