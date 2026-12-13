<!-- repo-map:no-verification -->
<!-- GENERATED FILE -- do not edit by hand.
     Regenerate with `repo-tools map`. -->

# @danielsimonjr/memory-mcp - Dependency Graph

**Version**: 14.0.1

This document provides a comprehensive dependency graph of all files, components, imports, functions, and variables in the codebase.

---

## Table of Contents

1. [Overview](#overview)
2. [Entry Dependencies](#entry-dependencies)
3. [Server Dependencies](#server-dependencies)
4. [Dependency Matrix](#dependency-matrix)
5. [Circular Dependency Analysis](#circular-dependency-analysis)
6. [Visual Dependency Graph](#visual-dependency-graph)
7. [Summary Statistics](#summary-statistics)

---

<a id="overview"></a>
## Overview

The codebase is organized into the following modules:

- **entry**: 1 file
- **server**: 6 files

---

<a id="entry-dependencies"></a>

## Entry Dependencies

### `src/index.ts` - MCP Memory Server Entry Point

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@danielsimonjr/memoryjs` | `logger, defaultMemoryPath, ensureMemoryFilePath, ManagerContext, Entity, Relation, KnowledgeGraph, GraphStats, ValidationReport, ValidationIssue, ValidationWarning, SavedSearch, TagAlias, SearchResult, BooleanQueryNode, ImportResult, CompressionResult, ArtifactEntity, ArtifactType, ArtifactFilter, FreshnessReport, AuditEntry, AuditOperation, RefEntry, RefIndexStats, AgentRole, RoleProfile, CognitiveLoadMetrics, AdaptiveReductionResult, SynthesisResult, FailureDistillationResult, DistilledLesson` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./server/MCPServer.js` | `MCPServer, shutdownSequence` | Import |

**Exports:**

---

<a id="server-dependencies"></a>

## Server Dependencies

### `src/server/MCPServer.ts` - MCP Server

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@modelcontextprotocol/server` | `Server, CallToolRequest, ListToolsResult, Tool` |
| `@modelcontextprotocol/server/stdio` | `serveStdio, StdioServerTransport, StdioServerHandle` |
| `@danielsimonjr/memoryjs` | `logger, ManagerContext` |

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `module` | `createRequire` |
| `stream` | `PassThrough` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./toolDefinitions.js` | `toolDefinitions` | Import |
| `./toolHandlers.js` | `handleToolCall` | Import |

**Exports:**
- Classes: `MCPServer`
- Functions: `closeContext`, `shutdownSequence`

---

### `src/server/responseCompressor.ts` - MCP Response Compression Module

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@danielsimonjr/memoryjs` | `compress, decompress, COMPRESSION_CONFIG` |

**Exports:**
- Interfaces: `CompressedResponse`, `ResponseCompressionOptions`
- Functions: `maybeCompressResponse`, `decompressResponse`, `isCompressedResponse`, `estimateCompressionRatio`

---

### `src/server/systemFields.ts` - System-managed fields of entities and relations.

**Exports:**
- Functions: `rejectSystemFields`
- Constants: `ENTITY_SYSTEM_FIELDS`, `RELATION_SYSTEM_FIELDS`

---

### `src/server/toolDefinitions.ts` - MCP Tool Definitions

**Exports:**
- Interfaces: `ToolDefinition`
- Constants: `toolDefinitions`

---

### `src/server/toolHandlers.ts` - MCP Tool Handlers

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@danielsimonjr/memoryjs` | `EntityNotFoundError, formatToolResponse, formatTextResponse, formatRawResponse, validateFilePath, BatchCreateEntitiesSchema, BatchCreateRelationsSchema, EntityNamesSchema, DeleteRelationsSchema, AddObservationsInputSchema, DeleteObservationsInputSchema, ArchiveCriteriaSchema, SavedSearchInputSchema, SavedSearchUpdateSchema, ImportFormatSchema, ExtendedExportFormatSchema, MergeStrategySchema, ExportFilterSchema, SearchQuerySchema, HybridSearchManager, QueryAnalyzer, QueryPlanner, ReflectionManager, ObservationNormalizer, RefIndex, FreshnessManager, ArtifactManager, CollaborativeSynthesis, FailureDistillation, CognitiveLoadAnalyzer, ConsolidationScheduler, DreamEngine, DistillationPipeline, DefaultDistillationPolicy, NoOpDistillationPolicy, computeEntropy, passesEntropyFilter, EntropyFilterStage, getRoleProfile, listRoleProfiles, QueryCostEstimator, ContradictionDetector, PiiRedactor, ManagerContext, AgentRole, ArtifactFilter, CollaborativeSynthesisConfig, FailureDistillationConfig, AuditFilter, SalienceContext, AgentEntity, DreamEngineConfig, DreamPhaseConfig, ForgetOptions, ConflictInfo, ConflictStrategy, DecisionManager, RankedSearch, RelationConsolidator, clearAllSearchCaches, getAllCacheStats, GraphStorage, RecordEventInput, EventQueryFilter, EventTimeRange, WhoDidWhatFilter, DialogueTurn, CTCGraphSnapshot` |
| `zod` | `z` |

**Node.js Built-in Dependencies:**
| Module | Import |
|--------|--------|
| `path` | `default` |
| `fs` | `promises` |
| `perf_hooks` | `performance` |

**Internal Dependencies:**
| File | Imports | Type |
|------|---------|------|
| `./systemFields.js` | `ENTITY_SYSTEM_FIELDS, RELATION_SYSTEM_FIELDS, rejectSystemFields` | Import |
| `./responseCompressor.js` | `maybeCompressResponse` | Import |
| `./validation.js` | `validateWithSchema, withValidationDetail` | Import |

**Exports:**
- Types: `ToolResponse`, `ToolHandler`
- Functions: `getActiveProjectScope`, `handleToolCall`
- Constants: `toolHandlers`

---

### `src/server/validation.ts` - Argument validation for tool handlers.

**External Dependencies:**
| Package | Import |
|---------|--------|
| `@danielsimonjr/memoryjs` | `ValidationError` |

**Exports:**
- Interfaces: `SchemaLike`
- Functions: `withValidationDetail`, `validateWithSchema`

---

<a id="dependency-matrix"></a>
## Dependency Matrix

### File Import/Export Matrix

| File | Imports From | Exports To |
|------|--------------|------------|
| `src/server/toolHandlers` | 3 files | 1 file |
| `src/server/MCPServer` | 2 files | 1 file |
| `src/index` | 1 file | 0 files |
| `src/server/responseCompressor` | 0 files | 1 file |
| `src/server/systemFields` | 0 files | 1 file |
| `src/server/toolDefinitions` | 0 files | 1 file |
| `src/server/validation` | 0 files | 1 file |

---

<a id="circular-dependency-analysis"></a>
## Circular Dependency Analysis

**No circular dependencies detected.**
---

<a id="visual-dependency-graph"></a>
## Visual Dependency Graph

```mermaid
graph TD
    subgraph Entry
        N0[index]
    end

    subgraph Server
        N1[MCPServer]
        N2[responseCompressor]
        N3[systemFields]
        N4[toolDefinitions]
        N5[toolHandlers]
        N6[validation]
    end

    N0 --> N1
    N1 --> N4
    N1 --> N5
    N5 --> N3
    N5 --> N2
    N5 --> N6
```

---

<a id="summary-statistics"></a>
## Summary Statistics

| Category | Count |
|----------|-------|
| Total Source Files | 91 |
| Subsystems | 2 |
| Total Lines of Code | 27691 |
| Total Exports | 105 |
| Total Re-exports | 0 |
| Total Classes | 1 |
| Total Interfaces | 12 |
| Total Functions | 42 |
| Total Type Guards | 1 |
| Total Enums | 0 |
| Type-only Imports | 9 |
| Runtime Cyclic Components | 0 |
| Type-only Cyclic Components | 0 |
| Files in Runtime Cycles | 0 |
| Files in Type-only Cycles | 0 |

---

*Version*: 14.0.1
