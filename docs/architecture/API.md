# Memory MCP - API Reference


Complete reference for all 243 MCP tools of the Memory MCP server. Each tool has one section, in the order of the table of contents. A section states the Parameters of the tool. Many sections also show a Returns block and an Example. Three tools have an extended section in "Extended Tools": `export_graph`, `create_entities` and `set_memory_visibility`.

---

## Table of Contents

The sections [Response Format](#response-format) and [Common Types](#common-types) come before the categories. Response Format describes the response forms and the compression envelope that all tools share. Common Types defines `Entity`, `Relation` and `RelationProperties`.

1. [Entity Operations](#entity-operations) (4 tools)
2. [Relation Operations](#relation-operations) (2 tools)
3. [Observation Management](#observation-management) (3 tools)
4. [Search Operations](#search-operations) (7 tools)
5. [Intelligent Search](#intelligent-search) (3 tools)
6. [Semantic Search](#semantic-search) (3 tools)
7. [Saved Searches](#saved-searches) (5 tools)
8. [Tag Management](#tag-management) (6 tools)
9. [Tag Aliases](#tag-aliases) (5 tools)
10. [Hierarchy Operations](#hierarchy-operations) (9 tools)
11. [Graph Algorithms](#graph-algorithms) (4 tools)
12. [Analytics](#analytics) (2 tools)
13. [Compression & Deduplication](#compression--deduplication) (4 tools)
14. [Import/Export Operations](#importexport-operations) (2 tools)
15. [Project Scoping](#project-scoping) (1 tool)
16. [Memory Versioning](#memory-versioning) (2 tools)
17. [Semantic Forget](#semantic-forget) (1 tool)
18. [Profiles](#profiles) (2 tools)
19. [Temporal KG](#temporal-kg) (3 tools)
20. [Ingestion](#ingestion) (1 tool)
21. [Agent Diary](#agent-diary) (2 tools)
22. [Entity Bitemporal Validity](#entity-bitemporal-validity) (5 tools)
23. [Optimistic Concurrency Control](#optimistic-concurrency-control) (1 tool)
24. [RBAC](#rbac) (4 tools)
25. [Procedural Memory](#procedural-memory) (6 tools)
26. [Active Retrieval](#active-retrieval) (1 tool)
27. [Causal Reasoning](#causal-reasoning) (4 tools)
28. [World Model](#world-model) (3 tools)
29. [Extended Tools](#extended-tools) — `export_graph`, `create_entities`, `set_memory_visibility`

Additional categories, documented after the sections above:

- [Ref Index](#ref-index) (4 tools)
- [Artifacts](#artifacts) (3 tools)
- [Temporal Search](#temporal-search) (1 tool)
- [Distillation](#distillation) (1 tool)
- [Freshness](#freshness) (5 tools)
- [LLM Query](#llm-query) (1 tool)
- [Governance](#governance) (4 tools)
- [Role Profiles](#role-profiles) (2 tools)
- [Entropy](#entropy) (2 tools)
- [Consolidation](#consolidation) (3 tools)
- [Formatter](#formatter) (1 tool)
- [Collaborative Synthesis](#collaborative-synthesis) (1 tool)
- [Failure Handling](#failure-handling) (2 tools)
- [Cognitive Load](#cognitive-load) (2 tools)
- [Dream Engine](#dream-engine) (3 tools)
- [Active Project Scope](#active-project-scope) (2 tools)
- [Session & Working Memory](#session--working-memory) (9 tools)
- [Auto-Enhancement](#auto-enhancement) (7 tools)
- [Context Compression](#context-compression) (1 tool)
- [Decay & Salience](#decay--salience) (5 tools)
- [Multi-Agent](#multi-agent) (5 tools)
- [Observability](#observability) (4 tools)
- [Tool Affordance](#tool-affordance) (11 tools)
- [Heuristic Guidelines](#heuristic-guidelines) (10 tools)
- [Project Context](#project-context) (12 tools)
- [Decision Rationale](#decision-rationale) (10 tools)
- [Exclusion / do_not_remember](#exclusion--do_not_remember) (5 tools)
- [Observation Dedup](#observation-dedup) (2 tools)
- [Spell Correction](#spell-correction) (3 tools)
- [Engineering / Diagnostics](#engineering--diagnostics) (10 tools)
- [Event Memory](#event-memory) (5 tools)
- [Reconstructive Memory](#reconstructive-memory) (3 tools)
- [Relation Consolidation](#relation-consolidation) (2 tools)
- [Agent Reflection](#agent-reflection) (4 tools)
- [Reconstructive Memory Persistence](#reconstructive-memory-persistence) (2 tools)

---

## Response Format

Every tool returns one content item of type `text`. The text has one of the forms below. The Returns block of a tool shows the form that the tool uses. A tool that fails returns an error. See [Error Handling](#error-handling).

### JSON text

Most tools return JSON. The server writes the JSON with 2-space indentation. The Returns block shows the JSON value.

`Entity` and `Relation` are types of the memoryjs library. A Returns block writes each name and does not expand it. [Common Types](#common-types) lists every key of both types.

### Plain text

Some tools return a message and no JSON. The Returns block of such a tool shows `string`. A comment gives the message. A name in angle brackets, for example `<count>`, stands for a value that the tool inserts. When a tool has a second message, a sentence after the block gives the second message.

### Compressed response

A wrapped tool can return a large response. When the JSON text is larger than 262,144 bytes, the server compresses the text. The size is the UTF-8 length of the text. These tools are wrapped:

- `read_graph`
- `open_nodes`
- `search_nodes`
- `get_subtree`
- `synthesize_collaborative_context`
- `search_cross_agent`
- `get_visible_memories`

For a large response, the server returns this envelope in place of the JSON text:

```typescript
{
  compressed: true;
  compressionFormat: 'brotli';
  encoding: 'base64';
  originalSize: number;    // Size of the JSON text in bytes, before compression
  compressedSize: number;  // Size of the compressed data in bytes
  data: string;            // The JSON text, compressed with brotli and encoded as base64
}
```

A response of 262,144 bytes or less comes back unchanged. A client never receives `compressed: false` from these tools. The Returns block of a wrapped tool shows the JSON text before compression.

To decode an envelope, follow these steps:

1. Decode `data` from base64.
2. Decompress the bytes with brotli.
3. Read the result as UTF-8. The result is the JSON text that the Returns block shows.

`export_graph` has its own `compress` parameter. The `export_graph` response does not use this envelope. See [export_graph](#export_graph).

## Common Types

`Entity`, `Relation` and `RelationProperties` are types of the memoryjs library (version 5.2.0). A Returns block writes the names `Entity` and `Relation` and does not expand them. This section lists every key of each type. `Entity` has 25 keys. `Relation` has 9 keys. `RelationProperties` has 8 keys. A test compares each block with the library type, and compares the keys with the real handlers (`tests/unit/api-docs/api-types.test.ts`).

A tool omits a key that has no value. A client must treat each key with `?` as optional.

### Entity

```typescript
{
  name: string;                  // Unique name. The primary key of an entity
  entityType: string;            // Category, for example "person"
  observations: string[];        // Facts about the entity
  id?: string;                   // Opaque identifier. The server assigns a UUID at creation
  createdAt?: string;            // ISO 8601. The server sets it at creation
  lastModified?: string;         // ISO 8601. The server sets it on each change
  tags?: string[];               // Lowercase tags
  importance?: number;           // 0 (low) to 10 (high)
  parentId?: string;             // Name of the parent entity
  ttl?: number;                  // Time to live in milliseconds
  confidence?: number;           // Belief strength, 0 to 1
  freshnessScore?: number;       // Computed, 0 to 1. Never stored
  expiresAt?: string;            // ISO 8601. create_entities stores it as sent; check_freshness computes it from createdAt plus ttl
  projectId?: string;            // Project scope. No value means global
  version?: number;              // Version number in the version chain. Starts at 1
  parentEntityName?: string;     // Name of the previous version
  rootEntityName?: string;       // Name of the first version in the chain
  isLatest?: boolean;            // True for the newest version in the chain
  supersededBy?: string;         // Name of the entity that replaced this one
  causedByFailureId?: string;    // Id of the failure record that caused this version. No value on older entities
  contentHash?: string;          // SHA-256 of the content, 64 characters
  lifecycleStatus?: 'draft' | 'published' | 'archived';  // No value means published
  validFrom?: string;            // ISO 8601. The entity is valid from this instant
  validUntil?: string;           // ISO 8601. The entity is valid until this instant
  observationMeta?: Array<{      // Time data for single observations
    content: string;             // The text of the observation that the entry describes
    validFrom?: string;          // ISO 8601
    validUntil?: string;         // ISO 8601
    recordedAt?: string;         // ISO 8601. When the fact was recorded
    sourceRef?: string;          // Identifier of the ingest chunk that produced the observation
    meta?: Record<string, string[]>;  // Open provenance keys, for example "source". Values keep their order
  }>;
}
```

Keys of `Entity` by source:

- `create_entities` declares these keys in its inputSchema: `name`, `entityType`, `observations`, `tags`, `importance`, `parentId`, `ttl`, `confidence`, `projectId`, `validFrom`, `validUntil` and `observationMeta`. The inputSchema declares `content`, `validFrom`, `validUntil` and `recordedAt` for each `observationMeta` entry.
- `create_entities` refuses these system fields: `id`, `version`, `isLatest`, `supersededBy`, `lifecycleStatus`, `createdAt`, `lastModified`, `contentHash`, `parentEntityName` and `rootEntityName`. The server sets them. The tool returns an error that names each refused field, and it creates no entity. The tool still accepts and stores as sent `causedByFailureId`, and `sourceRef` and `meta` in an `observationMeta` entry. The inputSchema does not declare these three.
- `freshnessScore` is computed. `create_entities` rejects it with `Error: Invalid entities data`. No tool stores it. `check_freshness` returns it in the `annotated` entity. `expiresAt` is stored as sent when a client passes it to `create_entities`. `check_freshness` returns an `expiresAt` that it computes from `createdAt` plus `ttl`.
- `ttl` is in milliseconds. The library computes `expiresAt` as `createdAt` plus `ttl`.
- With the SQLite backend, `create_entities` fails when `parentId` names an entity that does not exist (`FOREIGN KEY constraint failed`). The JSONL backend stores any value.

### Relation

```typescript
{
  from: string;                  // Name of the source entity
  to: string;                    // Name of the target entity
  relationType: string;          // Type of the relation, in active voice, for example "works_at"
  createdAt?: string;            // ISO 8601. The server sets it at creation
  lastModified?: string;         // ISO 8601. The server sets it at creation
  weight?: number;               // Strength of the relation, 0 to 1
  confidence?: number;           // Confidence in the relation, 0 to 1
  properties?: RelationProperties;  // Typed properties. See RelationProperties
  metadata?: Record<string, unknown>;  // Free-form data
}
```

Keys of `Relation` by source:

- `create_relations` declares `from`, `to`, `relationType`, `weight`, `confidence` and `metadata` in its inputSchema.
- `create_relations` refuses the system fields `createdAt` and `lastModified`. The server sets them. The tool also accepts `properties`, which the inputSchema does not declare.
- `create_relations` stores only `bidirectional`, `validFrom` and `validUntil` of `properties`. It drops each other key without an error, and the stored `properties` object then lacks that key. `invalidate_relation` sets `validUntil`.

### RelationProperties

```typescript
{
  bidirectional?: boolean;       // True when A to B implies B to A
  validFrom?: string;            // ISO 8601. The relation is valid from this instant
  validUntil?: string;           // ISO 8601. The relation is valid until this instant
  source?: string;               // Where the relation came from
  method?: 'observed' | 'inferred' | 'declared' | 'imported';  // How the relation was established
  confirmationCount?: number;    // Number of confirmations
  contradictionCount?: number;   // Number of contradictions
  custom?: Record<string, unknown>;  // Domain-specific values
}
```

`RelationProperties` has 8 keys in the library type. `create_relations` stores only `bidirectional`, `validFrom` and `validUntil`. The library type has the other five keys. `create_relations` does not store them.

---

## Entity Operations

### create_entities

Create one or more entities in the knowledge graph.

**Parameters:**
```typescript
{
  entities: Array<{
    name: string;              // Unique identifier (1-500 chars)
    entityType: string;        // Category (1-100 chars)
    observations: string[];    // Descriptions (1-5000 chars each)
    tags?: string[];           // Optional tags (normalized to lowercase)
    importance?: number;       // Optional priority (0-10, integer)
    parentId?: string;         // Optional parent entity name
    ttl?: number;              // Optional time to live in milliseconds
    confidence?: number;       // Optional belief strength, 0 to 1
    projectId?: string;        // Optional project scope
    validFrom?: string;        // Optional ISO 8601 start of validity
    validUntil?: string;       // Optional ISO 8601 end of validity
    observationMeta?: Array<{  // Optional time data for single observations
      content: string;         // Text of the observation that the entry describes
      validFrom?: string;
      validUntil?: string;
      recordedAt?: string;     // ISO 8601, when the fact was recorded
    }>;
  }>
}
```

**Returns:**
```typescript
Entity[]
```

A call that holds one name more than once fails with `Error: Entity "<name>" appears more than once in one call`. The tool creates no entity from that call. A name that already exists in the graph is not a repeat in this sense.

**Example:**
```json
{
  "entities": [
    {
      "name": "Alice",
      "entityType": "person",
      "observations": ["Software engineer", "Works on AI projects"],
      "tags": ["team", "engineering"],
      "importance": 8
    }
  ]
}
```

**Validation:**
- Maximum 1000 entities per batch
- Entity names must be unique
- Duplicate entities are filtered out
- Tags normalized to lowercase
- Automatic timestamp generation

**System fields that the tool refuses:**

The tool refuses these keys on each entity: `id`, `version`, `isLatest`, `supersededBy`, `lifecycleStatus`, `createdAt`, `lastModified`, `contentHash`, `parentEntityName` and `rootEntityName`. The server sets them. A request that holds one returns `isError: true` with the text `create_entities refuses the system fields: <names>`. The text names each refused field of the whole batch. The tool creates no entity. [Common Types](#common-types) defines every key of `Entity`.

---

### delete_entities

Delete one or more entities from the knowledge graph.

**Parameters:**
```typescript
{
  entityNames: string[];  // Array of entity names to delete
}
```

**Returns:**
```typescript
string  // Deleted <count> entities
```

**Notes:**
- Maximum 1000 entities per batch
- Relations involving deleted entities are also removed
- Child entities remain but lose their parent reference

**Example:**
```json
{
  "entityNames": ["Alice", "Bob"]
}
```

---

### read_graph

Read the entire knowledge graph.

**Parameters:** None

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Notes:**
- Returns complete graph data
- Use with caution on large graphs
- Consider using search operations for filtered access

---

### open_nodes

Retrieve specific entities by name with their relations.

**Parameters:**
```typescript
{
  names: string[];  // Entity names to retrieve
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];  // Relations between opened entities
}
```

**Notes:**
- Only returns relations where BOTH from and to are in the list
- Useful for graph visualization
- Guaranteed to return results for existing entities

**Example:**
```json
{
  "names": ["Alice", "Bob", "Project_X"]
}
```

---

## Relation Operations

### create_relations

Create one or more relations between entities.

**Parameters:**
```typescript
{
  relations: Array<{
    from: string;           // Source entity name
    to: string;             // Target entity name
    relationType: string;   // Relation type (1-100 chars)
    weight?: number;        // Strength of the relation, 0 to 1
    confidence?: number;    // Confidence in the relation, 0 to 1
    metadata?: object;      // Free-form data stored with the relation
  }>
}
```

**Returns:**
```typescript
Relation[]
```

**Notes:**
- Maximum 1000 relations per batch
- Duplicate relations filtered out
- Both entities of a relation must exist. When one does not, the tool returns `Error: Relations reference non-existent entities` and creates no relation
- Automatic timestamp generation
- The tool refuses the system fields `createdAt` and `lastModified`. A request that holds one returns `isError: true` with the text `create_relations refuses the system fields: <names>`, and the tool creates no relation.
- The tool accepts `properties`, which the inputSchema does not declare. It stores only `bidirectional`, `validFrom` and `validUntil` of it. [Common Types](#common-types) defines every key of `Relation`.

**Example:**
```json
{
  "relations": [
    { "from": "Alice", "to": "Project_X", "relationType": "works_on" },
    { "from": "Alice", "to": "Bob", "relationType": "mentors" }
  ]
}
```

The entities Alice, Bob and Project_X must exist before the call.

---

### delete_relations

Delete one or more relations from the knowledge graph.

**Parameters:**
```typescript
{
  relations: Array<{
    from: string;
    to: string;
    relationType: string;
  }>
}
```

**Returns:**
```typescript
string  // Deleted <count> relations
```

**Notes:**
- Maximum 1000 relations per batch
- Non-existent relations silently ignored
- The tool matches a relation on `from`, `to` and `relationType` only. The validator accepts the other relation keys (`weight`, `confidence`, `metadata`, `properties`, `createdAt`, `lastModified`) and ignores them. A request with a different `weight` still deletes the relation.

**Example:**
```json
{
  "relations": [
    { "from": "Alice", "to": "Project_X", "relationType": "works_on" }
  ]
}
```

---

## Observation Management

### add_observations

Add observations to existing entities.

**Parameters:**
```typescript
{
  observations: Array<{
    entityName: string;
    contents: string[];  // New observations to add
  }>
}
```

**Returns:**
```typescript
Array<{
  entityName: string;
  addedObservations: string[];
  superseded?: boolean;
  autoLinkResults?: Array<{
    sourceEntity: string;         // Name of the entity whose observations were scanned
    mentionedEntities: string[];  // Names of entities that were mentioned in observations
    relationsCreated: number;     // Number of new relations created (excludes duplicates)
  }>;
}>
```

**Notes:**
- Observations are appended, not replaced
- Duplicate observations within the same request are filtered
- `lastModified` automatically updated

**Example:**
```json
{
  "observations": [
    {
      "entityName": "Alice",
      "contents": ["Led project Alpha", "Promoted to senior engineer"]
    }
  ]
}
```

---

### delete_observations

Remove specific observations from entities.

**Parameters:**
```typescript
{
  deletions: Array<{
    entityName: string;
    observations: string[];  // Observations to remove (exact match)
  }>
}
```

**Returns:**
```typescript
string  // Observations deleted successfully
```

**Example:**
```json
{
  "deletions": [
    {
      "entityName": "Alice",
      "observations": ["Old observation to remove"]
    }
  ]
}
```

---

### normalize_observations

Normalize the observations of one entity, or of all entities, by resolving coreferences and anchoring temporal references. With `persist` set to true, the tool writes the normalized observations to storage.

**Parameters:**
```typescript
{
  entityName?: string;               // Entity to normalize (default: all entities)
  options?: {                        // The tool rejects any other key
    resolveCoreferences?: boolean;   // Replace pronouns with the entity name (default: true)
    anchorTimestamps?: boolean;      // Convert relative dates to absolute dates (default: true)
    extractKeywords?: boolean;       // Extract keywords (default: false)
  };
  persist?: boolean;                 // Write the result to storage (default: false)
}
```

**Returns:**
```typescript
{
  entitiesProcessed: number;  // Number of entities that the tool checked
  persisted: boolean;         // true when the call stored the result
  results: Array<{
    entityName: string;
    changes: Array<{
      original: string;
      normalized: string;
      changes: string[];
      keywords?: string[];
    }>;  // Only the observations that changed
    normalized: string[];  // All observations of the entity after normalization
  }>;  // Only the entities that have a change
}
```

When `entityName` names no entity, the tool returns the text `Entity "<entityName>" not found`.

**Features:**
- **Coreference Resolution**: Replaces pronouns (he, she, they, it, etc.) with the entity name
- **Temporal Anchoring**: Converts relative dates ("yesterday", "last week", "3 days ago") to absolute ISO dates
- **Keyword Extraction**: Extracts significant keywords with TF-IDF-like scoring

**Example:**
```json
{
  "entityName": "Alice",
  "options": {
    "resolveCoreferences": true,
    "anchorTimestamps": true,
    "extractKeywords": true
  }
}
```

**Example Response:**

Alice has the observations `She joined the team yesterday` and `Leads the machine learning initiative`. A call without `persist` changes nothing in storage.

```json
{
  "entitiesProcessed": 1,
  "persisted": false,
  "results": [
    {
      "entityName": "Alice",
      "changes": [
        {
          "original": "She joined the team yesterday",
          "normalized": "Alice joined the team 2026-10-20",
          "changes": [
            "Resolved pronouns to 'Alice'",
            "'yesterday' -> '2026-10-20'"
          ],
          "keywords": [
            "alice",
            "joined",
            "team",
            "20261020"
          ]
        }
      ],
      "normalized": [
        "Alice joined the team 2026-10-20",
        "Leads the machine learning initiative"
      ]
    }
  ]
}
```

---

## Search Operations

### search_nodes

Basic text search with optional filters.

**Parameters:**
```typescript
{
  query: string;              // Search query
  tags?: string[];            // Filter by tags
  minImportance?: number;     // Minimum importance
  maxImportance?: number;     // Maximum importance
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Search Scope:**
- Entity names
- Entity types
- Observations

**Performance:** <100ms for 500 entities

**Example:**
```json
{
  "query": "engineering",
  "tags": ["team"],
  "minImportance": 5
}
```

---

### search_by_date_range

Search entities by creation/modification date.

**Parameters:**
```typescript
{
  startDate?: string;         // ISO 8601 format
  endDate?: string;           // ISO 8601 format
  entityType?: string;
  tags?: string[];
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Notes:**
- Uses `createdAt` if available, otherwise `lastModified`
- Both dates optional (omit for open-ended ranges)

**Example:**
```json
{
  "startDate": "2025-01-01T00:00:00Z",
  "endDate": "2025-12-31T23:59:59Z",
  "entityType": "person"
}
```

---

### search_nodes_ranked

TF-IDF ranked search with relevance scoring.

**Parameters:**
```typescript
{
  query: string;
  tags?: string[];
  minImportance?: number;
  maxImportance?: number;
  limit?: number;              // Max results (default: 50, max: 200)
}
```

**Returns:**
```typescript
Array<{
  entity: Entity;  // The entity that matched the search
  score: number;   // Relevance score (0.0 to 1.0, higher is more relevant)
  matchedFields: {
    name?: boolean;           // True if entity name matched
    entityType?: boolean;     // True if entity type matched
    observations?: string[];  // Array of observations that matched the query
  };  // Details about which fields matched the search query
}>
```

**Features:**
- TF-IDF scoring for relevance
- Results sorted by score (descending)
- Shows which fields matched

**Performance:** <600ms for 500 entities

**Example:**
```json
{
  "query": "senior software engineer",
  "tags": ["engineering"],
  "limit": 10
}
```

---

### boolean_search

Boolean query search with AND/OR/NOT operators.

**Parameters:**
```typescript
{
  query: string;              // Boolean expression
  tags?: string[];
  minImportance?: number;
  maxImportance?: number;
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Query Syntax:**
- `AND`: Both terms must match
- `OR`: Either term must match
- `NOT`: Term must not match
- `()`: Grouping
- `field:value`: Field-specific search (name, type, obs)

**Performance:** <150ms for 500 entities

**Examples:**
```json
{
  "query": "engineer AND (python OR javascript)"
}
```
```json
{
  "query": "type:person AND NOT contractor"
}
```

---

### fuzzy_search

Typo-tolerant search using Levenshtein distance.

**Parameters:**
```typescript
{
  query: string;
  threshold?: number;         // 0.0-1.0 (default: 0.7)
  tags?: string[];
  minImportance?: number;
  maxImportance?: number;
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Threshold Guide:**
- 0.9-1.0: Very strict (minor typos)
- 0.7-0.9: Moderate (recommended)
- 0.5-0.7: Lenient (major differences)

**Performance:** <200ms for 500 entities

**Example:**
```json
{
  "query": "enginer",
  "threshold": 0.8
}
```

---

### get_search_suggestions

Get search query suggestions based on existing content.

**Parameters:**
```typescript
{
  query: string;              // Partial query (1 to 1000 characters)
  maxSuggestions?: number;    // Maximum suggestions (default: 5)
}
```

**Returns:**
```typescript
string[]
```

**Example:**
```json
{
  "query": "eng",
  "maxSuggestions": 5
}
```

---

### search_auto

Automatically select the best search strategy based on query analysis.

**Parameters:**
```typescript
{
  query: string;    // Search query (1 to 1000 characters)
  limit?: number;   // Maximum results (default: 10; the tool accepts 1 to 200)
}
```

**Returns:**
```typescript
{
  selectedMethod: 'boolean' | 'semantic' | 'ranked' | 'basic' | 'fuzzy';  // The search method that was selected
  selectionReason: string;  // Why this method was selected
  estimates: Array<{
    method: 'boolean' | 'semantic' | 'ranked' | 'basic' | 'fuzzy';  // The search method being estimated
    estimatedTimeMs: number;                // Estimated execution time in milliseconds
    complexity: 'medium' | 'low' | 'high';  // Query complexity level
    entityCount: number;                    // Number of entities in the graph
    recommendation: string;                 // Human-readable recommendation
    isRecommended: boolean;                 // Whether this method is recommended for the query
  }>;  // Cost estimates for all considered methods
  results: Array<{
    entity: Entity;  // The entity that matched the search
    score: number;   // Relevance score (0.0 to 1.0, higher is more relevant)
    matchedFields: {
      name?: boolean;           // True if entity name matched
      entityType?: boolean;     // True if entity type matched
      observations?: string[];  // Array of observations that matched the query
    };  // Details about which fields matched the search query
  }>;  // The actual search results
  executionTimeMs: number;  // Actual execution time in milliseconds
}
```

The tool picks one search method for the query. The query cost estimator of memoryjs makes the choice, and this reference does not repeat its rules.

**Example:**
```json
{
  "query": "engineer AND python",
  "limit": 5
}
```

---

## Intelligent Search

Three-layer hybrid search architecture combining semantic, lexical, and symbolic signals for advanced query understanding and result refinement.

### hybrid_search

Multi-layer search combining semantic (vector similarity), lexical (TF-IDF/BM25), and symbolic (metadata filtering) signals.

**Parameters:**
```typescript
{
  query: string;                    // Search query (1 to 1000 characters)
  weights?: {                       // The search normalizes the weights to a sum of 1
    semantic?: number;              // Semantic similarity (default: 0.5)
    lexical?: number;               // Lexical matching (default: 0.3)
    symbolic?: number;              // Metadata filters (default: 0.2)
  };
  filters?: {
    tags?: string[];
    entityTypes?: string[];
    dateRange?: {
      start: string;                // ISO 8601 start date. Required when dateRange is present.
      end: string;                  // ISO 8601 end date. Required when dateRange is present.
    };
    minImportance?: number;
    maxImportance?: number;
  };
  limit?: number;                   // Maximum results (default: 10; the tool accepts 1 to 200)
  graphWeight?: number;             // Weight of the graph channel, 0 to 1 (default: 0, or the value of MEMORY_HYBRID_GRAPH_WEIGHT when the server sets it)
  expandNeighbors?: {               // One-hop neighbor expansion
    topK?: number;                  // Results to expand from (default: 10; the tool accepts 1 to 100)
    damping?: number;               // Factor for the combined score of the parent result, 0 to 1 (default: 0.3)
  };
  explain?: boolean;                // Add evidence paths to each result
  lookFor?: string;                 // Free-text description of the wanted connection; ranks the neighbors that the expansion adds
}
```

**Returns:**
```typescript
{
  query: string;
  weights: {
    graph?: number;
    semantic: number;
    lexical: number;
    symbolic: number;
  };
  resultCount: number;
  results: Array<{
    name: string;
    entityType: string;
    scores: {
      semantic: number;
      lexical: number;
      symbolic: number;
      combined: number;  // Weighted combined score
      graph?: number;    // Normalized graph-connectivity score. Present when the graph layer ran
    };
    matchedLayers: Array<'semantic' | 'lexical' | 'symbolic' | 'graph'>;
    observations: string[];
    tags?: string[];
    evidencePaths?: Array<{
      nodes: string[];  // Entity names along the path, anchor first, result last
      relations: Array<{
        from: string;          // Source entity name (as stored on the relation)
        to: string;            // Target entity name (as stored on the relation)
        relationType: string;  // Relation type
      }>;  // Relation hops connecting consecutive nodes
      anchor: string;                                           // The anchor entity (direct query match) this path starts from
      viaLayer: 'semantic' | 'lexical' | 'symbolic' | 'graph';  // Search layer through which the anchor matched the query
    }>;
    evidenceTruncated?: boolean;
    lookForScore?: number;
  }>;
}
```

**Example:**
```json
{
  "query": "engineers who worked on AI projects last year",
  "weights": { "semantic": 0.5, "lexical": 0.3, "symbolic": 0.2 },
  "filters": { "entityTypes": ["person"], "minImportance": 5 },
  "limit": 10
}
```

---

### analyze_query

Analyze a natural language query to extract entities, temporal references, and question characteristics.

**Parameters:**
```typescript
{
  query: string;           // Query to analyze (at least 1 character)
  includePlan?: boolean;   // Add an execution plan to the result (default: false; any other type returns an error)
}
```

**Returns:**
```typescript
{
  query: string;
  analysis: {
    query: string;  // Original query text
    entities: Array<{
      name: string;
      type: 'unknown' | 'person' | 'location' | 'organization';
    }>;  // Extracted entities (combined persons, locations, organizations)
    persons: string[];        // Extracted person names
    locations: string[];      // Extracted location names
    organizations: string[];  // Extracted organization names
    temporalRange: {
      start?: string;
      end?: string;
      relative?: string;
    } | null;  // Temporal range if detected
    questionType: 'factual' | 'temporal' | 'comparative' | 'aggregation' | 'multi-hop' | 'conceptual';  // Type of question
    complexity: 'medium' | 'low' | 'high';  // Query complexity level
    confidence: number;                     // Confidence in the analysis (0-1)
    requiredInfoTypes: string[];            // Types of information being requested
    subQueries?: string[];                  // Decomposed sub-queries for multi-hop
  };
  plan?: {
    originalQuery: string;
    subQueries: Array<{
      id: string;
      query: string;
      targetLayer: 'semantic' | 'lexical' | 'symbolic' | 'hybrid';
      priority: number;
      filters?: {
        tags?: string[];
        entityTypes?: string[];
        dateRange?: {
          start: string;
          end: string;
        };
        importance?: {
          min?: number;
          max?: number;
        };
        parentId?: string;
        hasObservations?: boolean;
      };
      dependsOn?: string[];
    }>;
    executionStrategy: 'parallel' | 'sequential' | 'iterative';
    mergeStrategy: 'union' | 'intersection' | 'weighted';
    estimatedComplexity: number;
  };
}
```

**Example:**
```json
{
  "query": "Who are the senior engineers who joined after January 2025?"
}
```

**Example Response:**
```json
{
  "query": "Who are the senior engineers who joined after January 2025?",
  "analysis": {
    "query": "Who are the senior engineers who joined after January 2025?",
    "entities": [
      {
        "name": "January",
        "type": "person"
      }
    ],
    "persons": [
      "January"
    ],
    "locations": [],
    "organizations": [],
    "temporalRange": null,
    "questionType": "factual",
    "complexity": "low",
    "confidence": 0.9,
    "requiredInfoTypes": [
      "person"
    ]
  }
}
```

---

### smart_search

Orchestrates query analysis, planning, and reflection-based iterative refinement until results meet adequacy threshold.

**Parameters:**
```typescript
{
  query: string;                  // Search query (at least 1 character)
  maxIterations?: number;         // Maximum reflection iterations (default: 3; the tool accepts 1 to 10)
  adequacyThreshold?: number;     // Adequacy threshold, 0 to 1 (default: 0.7)
  includePlan?: boolean;          // Add an execution plan to the result (default: true; any other type returns an error)
  limit?: number;                 // Maximum results (default: 10; the tool accepts 1 to 200)
}
```

**Returns:**
```typescript
{
  query: string;
  analysis: {
    questionType: 'factual' | 'temporal' | 'comparative' | 'aggregation' | 'multi-hop' | 'conceptual';
    complexity: 'medium' | 'low' | 'high';
    persons: string[];
    temporalRange: {
      start?: string;
      end?: string;
      relative?: string;
    } | null;
  };
  plan?: {
    originalQuery: string;
    subQueries: Array<{
      id: string;
      query: string;
      targetLayer: 'semantic' | 'lexical' | 'symbolic' | 'hybrid';
      priority: number;
      filters?: {
        tags?: string[];
        entityTypes?: string[];
        dateRange?: {
          start: string;
          end: string;
        };
        importance?: {
          min?: number;
          max?: number;
        };
        parentId?: string;
        hasObservations?: boolean;
      };
      dependsOn?: string[];
    }>;
    executionStrategy: 'parallel' | 'sequential' | 'iterative';
    mergeStrategy: 'union' | 'intersection' | 'weighted';
    estimatedComplexity: number;
  };
  reflection: {
    iterations: number;  // Number of refinement iterations
    adequate: boolean;
    adequacyScore: number;
    refinements: string[];
  };
  resultCount: number;
  results: Array<{
    name: string;
    entityType: string;
    scores: {
      semantic: number;
      lexical: number;
      symbolic: number;
      combined: number;
    };
    matchedLayers: Array<'semantic' | 'lexical' | 'symbolic' | 'graph'>;
    observations: string[];
  }>;
}
```

**Example:**
```json
{
  "query": "Find all people related to the machine learning initiative",
  "maxIterations": 3,
  "adequacyThreshold": 0.8
}
```

**Example Response:**

The graph has the entities Alice, Bob and Machine Learning Initiative. The response has three results. The block shows the first result only, and `resultCount` is 3.

```json
{
  "query": "Find all people related to the machine learning initiative",
  "analysis": {
    "questionType": "multi-hop",
    "complexity": "low",
    "persons": [],
    "temporalRange": null
  },
  "plan": {
    "originalQuery": "Find all people related to the machine learning initiative",
    "subQueries": [
      {
        "id": "sq_0",
        "query": "Find all people related to the machine learning initiative",
        "targetLayer": "hybrid",
        "priority": 1
      }
    ],
    "executionStrategy": "iterative",
    "mergeStrategy": "weighted",
    "estimatedComplexity": 1
  },
  "reflection": {
    "iterations": 1,
    "adequate": false,
    "adequacyScore": 0.6138533911936956,
    "refinements": []
  },
  "resultCount": 3,
  "results": [
    {
      "name": "Machine Learning Initiative",
      "entityType": "project",
      "scores": {
        "semantic": 0,
        "lexical": 0.22525839339342466,
        "symbolic": 0,
        "combined": 0.06757751801802739
      },
      "matchedLayers": [
        "lexical"
      ],
      "observations": [
        "A project about machine learning"
      ]
    }
  ]
}
```

---

## Semantic Search

### semantic_search

Search using semantic similarity with embeddings.

**Parameters:**
```typescript
{
  query: string;              // Natural language query
  limit?: number;             // Max results (default: 10, max: 100)
  minSimilarity?: number;     // Min similarity threshold (0.0-1.0)
}
```

**Returns:**
```typescript
{
  query: string;
  results: Array<{
    entity: Entity;
    similarity: number;
  }>;
  count: number;
}
```

When the server has no semantic search because no embedding provider is set, the tool returns the text `Semantic search is not available. Set MEMORY_EMBEDDING_PROVIDER environment variable to "openai", "local", or "llamacpp".`

**Notes:**
- Requires embedding provider configuration via `MEMORY_EMBEDDING_PROVIDER`
- Supported providers: `openai`, `local`, `llamacpp`, `none`
- Call `index_embeddings` first to build the vector index

**Example:**
```json
{
  "query": "people who work on machine learning projects",
  "limit": 10,
  "minSimilarity": 0.7
}
```

---

### find_similar_entities

Find entities similar to a given entity.

**Parameters:**
```typescript
{
  entityName: string;         // Reference entity
  limit?: number;             // Max results (default: 10, max: 100)
  minSimilarity?: number;     // Min similarity threshold (0.0-1.0)
}
```

**Returns:**
```typescript
{
  entityName: string;
  similarEntities: Array<{
    entity: Entity;
    similarity: number;
  }>;
  count: number;
}
```

When the server has no semantic search because no embedding provider is set, the tool returns the text `Semantic search is not available. Set MEMORY_EMBEDDING_PROVIDER environment variable to "openai", "local", or "llamacpp".`

**Example:**
```json
{
  "entityName": "Alice",
  "limit": 5
}
```

---

### index_embeddings

Index all entities for semantic search.

**Parameters:**
```typescript
{
  forceReindex?: boolean;     // Re-index even if already indexed (default: false)
}
```

**Returns:**
```typescript
{
  totalEntities: number;
  stats: {
    indexed: boolean;
    indexedCount: number;
    provider: string;
    model: string;
    dimensions: number;
  };
  indexed: number;
  skipped: number;  // Number already indexed (if not forcing)
  errors: number;
}
```

When the server has no semantic search because no embedding provider is set, the tool returns the text `Semantic search is not available. Set MEMORY_EMBEDDING_PROVIDER environment variable to "openai", "local", or "llamacpp".`

**Notes:**
- Call after adding entities to enable semantic search
- Requires embedding provider configuration
- Can be slow for large graphs (batches API calls)

---

## Saved Searches

### save_search

Save a search query for later reuse.

**Parameters:**
```typescript
{
  name: string;             // Name of the saved search (1 to 200 characters)
  query: string;            // Search query (1 to 1000 characters)
  description?: string;     // Up to 1000 characters
  tags?: string[];          // Tag filter
  minImportance?: number;   // Integer, 0 to 10
  maxImportance?: number;   // Integer, 0 to 10
  entityType?: string;      // Entity type filter. The saved search applies it when it runs
}
```

`execute_saved_search` passes the query, the tags, the two importance limits and `entityType` to the search.

**Returns:**
```typescript
{
  name: string;            // Unique name for the saved search
  description?: string;    // Optional description of what this search does
  query: string;           // The search query string
  tags?: string[];         // Optional tags to filter by
  minImportance?: number;  // Optional minimum importance level (0-10)
  maxImportance?: number;  // Optional maximum importance level (0-10)
  entityType?: string;     // Optional entity type to filter by
  createdAt: string;       // ISO 8601 timestamp when search was created
  lastUsed?: string;       // ISO 8601 timestamp when search was last executed
  useCount: number;        // Number of times this search has been executed
}
```

**Example:**
```json
{
  "name": "active-engineers",
  "query": "engineer",
  "tags": ["active"],
  "minImportance": 5
}
```

---

### execute_saved_search

Execute a previously saved search.

**Parameters:**
```typescript
{
  name: string;  // Saved search name
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

**Example:**
```json
{
  "name": "active-engineers"
}
```

---

### list_saved_searches

List all saved searches.

**Parameters:** None

**Returns:**
```typescript
Array<{
  name: string;            // Unique name for the saved search
  description?: string;    // Optional description of what this search does
  query: string;           // The search query string
  tags?: string[];         // Optional tags to filter by
  minImportance?: number;  // Optional minimum importance level (0-10)
  maxImportance?: number;  // Optional maximum importance level (0-10)
  entityType?: string;     // Optional entity type to filter by
  createdAt: string;       // ISO 8601 timestamp when search was created
  lastUsed?: string;       // ISO 8601 timestamp when search was last executed
  useCount: number;        // Number of times this search has been executed
}>
```

---

### delete_saved_search

Delete a saved search.

**Parameters:**
```typescript
{
  name: string;  // Saved search name to delete
}
```

**Returns:**
```typescript
string  // Saved search "<name>" deleted successfully
```

When no saved search has that name, the text is `Saved search "<name>" not found`.

---

### update_saved_search

Update an existing saved search.

**Parameters:**
```typescript
{
  name: string;                // Name of the saved search
  updates: {                   // Fields to change. The tool rejects any other key.
    query?: string;
    description?: string;
    tags?: string[];
    minImportance?: number;    // Integer, 0 to 10
    maxImportance?: number;    // Integer, 0 to 10
    entityType?: string;       // Entity type filter. The saved search applies it when it runs
  };
}
```

The inputSchema of `updates` declares `query`, `description`, `tags`, `minImportance`, `maxImportance` and `entityType`.

**Returns:**
```typescript
{
  name: string;            // Unique name for the saved search
  description?: string;    // Optional description of what this search does
  query: string;           // The search query string
  tags?: string[];         // Optional tags to filter by
  minImportance?: number;  // Optional minimum importance level (0-10)
  maxImportance?: number;  // Optional maximum importance level (0-10)
  entityType?: string;     // Optional entity type to filter by
  createdAt: string;       // ISO 8601 timestamp when search was created
  lastUsed?: string;       // ISO 8601 timestamp when search was last executed
  useCount: number;        // Number of times this search has been executed
}
```

---

## Tag Management

### add_tags

Add tags to a single entity.

**Parameters:**
```typescript
{
  entityName: string;
  tags: string[];  // Tags to add (normalized to lowercase)
}
```

**Returns:**
```typescript
{
  entityName: string;
  addedTags: string[];
}
```

**Example:**
```json
{
  "entityName": "Alice",
  "tags": ["senior", "lead"]
}
```

---

### remove_tags

Remove tags from a single entity.

**Parameters:**
```typescript
{
  entityName: string;
  tags: string[];
}
```

**Returns:**
```typescript
{
  entityName: string;
  removedTags: string[];
}
```

---

### set_importance

Set the importance score for an entity.

**Parameters:**
```typescript
{
  entityName: string;
  importance: number;  // 0-10
}
```

**Returns:**
```typescript
{
  entityName: string;
  importance: number;
}
```

**Example:**
```json
{
  "entityName": "Alice",
  "importance": 9
}
```

---

### add_tags_to_multiple_entities

Add tags to multiple entities at once.

**Parameters:**
```typescript
{
  entityNames: string[];
  tags: string[];
}
```

**Returns:**
```typescript
Array<{
  entityName: string;
  addedTags: string[];
}>
```

**Example:**
```json
{
  "entityNames": ["Alice", "Bob", "Charlie"],
  "tags": ["team-alpha"]
}
```

---

### replace_tag

Replace a tag across all entities.

**Parameters:**
```typescript
{
  oldTag: string;
  newTag: string;
}
```

**Returns:**
```typescript
{
  affectedEntities: string[];
  count: number;
}
```

**Example:**
```json
{
  "oldTag": "dev",
  "newTag": "developer"
}
```

---

### merge_tags

Merge two tags into one target tag. The tool compares tags in lower case.

**Parameters:**
```typescript
{
  tag1: string;       // First tag to merge
  tag2: string;       // Second tag to merge
  targetTag: string;  // Resulting tag
}
```

**Returns:**
```typescript
{
  affectedEntities: string[];
  count: number;
}
```

**Example:**
```json
{
  "tag1": "dev",
  "tag2": "developer",
  "targetTag": "engineering"
}
```

---

## Tag Aliases

### add_tag_alias

Create a tag alias for normalization.

**Parameters:**
```typescript
{
  alias: string;        // Alternate form
  canonical: string;    // Canonical tag
  description?: string;
}
```

**Returns:**
```typescript
{
  alias: string;         // The alias (synonym) tag name
  canonical: string;     // The canonical (official) tag name this maps to
  description?: string;  // Optional description of the alias relationship
  createdAt: string;     // ISO 8601 timestamp when alias was created
}
```

**Example:**
```json
{
  "alias": "js",
  "canonical": "javascript",
  "description": "JavaScript abbreviation"
}
```

---

### list_tag_aliases

List all tag aliases.

**Parameters:** None

**Returns:**
```typescript
Array<{
  alias: string;         // The alias (synonym) tag name
  canonical: string;     // The canonical (official) tag name this maps to
  description?: string;  // Optional description of the alias relationship
  createdAt: string;     // ISO 8601 timestamp when alias was created
}>
```

---

### remove_tag_alias

Remove a tag alias.

**Parameters:**
```typescript
{
  alias: string;
}
```

**Returns:**
```typescript
string  // Tag alias "<alias>" removed successfully
```

When the alias does not exist, the text is `Tag alias "<alias>" not found`.

---

### get_aliases_for_tag

Get all aliases that map to a canonical tag.

**Parameters:**
```typescript
{
  canonicalTag: string;
}
```

**Returns:**
```typescript
string[]
```

---

### resolve_tag

Resolve a tag alias to its canonical form.

**Parameters:**
```typescript
{
  tag: string;
}
```

**Returns:**
```typescript
{
  tag: string;
  resolved: string;
}
```

**Example:**
```json
{
  "tag": "js"
}
```

With the alias `js` of the tag `javascript`, the response is `{ "tag": "js", "resolved": "javascript" }`. A tag that is not an alias resolves to itself.

---

## Hierarchy Operations

### set_entity_parent

Set the parent entity for hierarchical organization.

**Parameters:**
```typescript
{
  entityName: string;
  parentName: string | null;  // null to remove parent
}
```

**Returns:**
```typescript
Entity
```

**Notes:**
- Cycle detection prevents invalid parent assignments
- Setting null removes the parent relationship

**Example:**
```json
{
  "entityName": "Engineering_Team",
  "parentName": "Company"
}
```

---

### get_children

Get all direct children of an entity.

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
Entity[]
```

---

### get_parent

Get the parent of an entity.

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
Entity | null
```

---

### get_ancestors

Get all ancestors of an entity (parent, grandparent, etc.).

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
Entity[]
```

---

### get_descendants

Get all descendants of an entity (children, grandchildren, etc.).

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
Entity[]
```

---

### get_subtree

Get an entity and all its descendants as a subgraph.

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
{
  entities: Entity[];
  relations: Relation[];
}
```

---

### get_root_entities

Get all entities with no parent (root level).

**Parameters:** None

**Returns:**
```typescript
Entity[]
```

---

### get_entity_depth

Get the depth of an entity in the hierarchy.

**Parameters:**
```typescript
{
  entityName: string;
}
```

**Returns:**
```typescript
{
  entityName: string;
  depth: number;  // 0 for root entities
}
```

---

### move_entity

Move an entity to a new parent.

**Parameters:**
```typescript
{
  entityName: string;
  newParentName: string | null;
}
```

**Returns:**
```typescript
Entity
```

**Notes:**
- Validates that the move doesn't create a cycle
- Updates lastModified timestamp

---

## Graph Algorithms

### find_shortest_path

Find the shortest path between two entities.

**Parameters:**
```typescript
{
  source: string;             // Starting entity name
  target: string;             // Target entity name
  relationTypes?: string[];   // Filter by relation types
  direction?: 'outgoing' | 'incoming' | 'both';  // Traversal direction (default: both)
}
```

**Returns:**
```typescript
{
  path: string[];             // Entity names in order
  relations: Relation[];      // Relations along the path
  length: number;             // Number of hops
}
```

**Example:**
```json
{
  "source": "Alice",
  "target": "Project_Z",
  "direction": "outgoing"
}
```

---

### find_all_paths

Find all paths between two entities up to a maximum depth.

**Parameters:**
```typescript
{
  source: string;
  target: string;
  maxDepth?: number;          // Max path length (default: 5)
  relationTypes?: string[];
  direction?: 'outgoing' | 'incoming' | 'both';
}
```

**Returns:**
```typescript
{
  paths: Array<{
    path: string[];         // Path from source to target as array of node names
    length: number;         // Total length of the path (number of hops or weighted distance)
    relations: Relation[];  // Relations along the path
  }>;
  count: number;
}
```

**Example:**
```json
{
  "source": "Alice",
  "target": "Charlie",
  "maxDepth": 3
}
```

---

### get_connected_components

Find all connected components in the graph.

**Parameters:** None

**Returns:**
```typescript
{
  components: string[][];        // Array of components, each containing array of entity names
  count: number;                 // Number of components found
  largestComponentSize: number;  // Size of the largest component
}
```

**Notes:**
- Useful for identifying isolated subgraphs
- Treats relations as undirected for connectivity

---

### get_centrality

Calculate centrality metrics for entities.

**Parameters:**
```typescript
{
  algorithm?: 'degree' | 'betweenness' | 'pagerank';  // default: degree
  topN?: number;              // Return top N entities (default: 10)
  direction?: 'in' | 'out' | 'both';  // For degree centrality
  dampingFactor?: number;     // For PageRank (default: 0.85)
  approximate?: boolean;      // Use approximation for betweenness (default: false)
  sampleRate?: number;        // Sample rate for approximation (0.0-1.0, default: 0.2)
}
```

**Returns:**
```typescript
{
  approximate?: true;  // Present when the algorithm is betweenness and the call set approximate
  algorithm: 'degree' | 'betweenness' | 'pagerank';
  topEntities: Array<{
    name: string;
    score: number;
  }>;
  totalEntities: number;  // Number of entities that have a score
}
```

**Algorithm Notes:**
- `degree`: Count of connections (fastest)
- `betweenness`: How often entity appears on shortest paths (slow for large graphs)
- `pagerank`: Importance based on incoming connections

**Example:**
```json
{
  "algorithm": "pagerank",
  "topN": 5,
  "dampingFactor": 0.85
}
```

---

## Analytics

### get_graph_stats

Get comprehensive knowledge graph statistics.

**Parameters:** None

**Returns:**
```typescript
{
  totalEntities: number;                           // Total number of entities in the graph
  totalRelations: number;                          // Total number of relations in the graph
  entityTypesCounts: { [key: string]: number };    // Count of entities by type
  relationTypesCounts: { [key: string]: number };  // Count of relations by type
  oldestEntity?: {
    name: string;
    date: string;
  };  // Information about the oldest entity (by createdAt)
  newestEntity?: {
    name: string;
    date: string;
  };  // Information about the newest entity (by createdAt)
  oldestRelation?: {
    from: string;
    to: string;
    relationType: string;
    date: string;
  };  // Information about the oldest relation (by createdAt)
  newestRelation?: {
    from: string;
    to: string;
    relationType: string;
    date: string;
  };  // Information about the newest relation (by createdAt)
  entityDateRange?: {
    earliest: string;
    latest: string;
  };  // Date range of all entities
  relationDateRange?: {
    earliest: string;
    latest: string;
  };  // Date range of all relations
  cacheStats?: {
    totalEntries: number;          // Total number of entries in the cache
    compressedEntries: number;     // Number of compressed entries
    uncompressedEntries: number;   // Number of uncompressed (hot) entries
    estimatedMemorySaved: number;  // Estimated memory saved by compression in bytes
  };
}
```

**Example Response:**

The graph has the entities Alice, Bob and Machine Learning Initiative, and two relations.

```json
{
  "totalEntities": 3,
  "totalRelations": 2,
  "entityTypesCounts": {
    "person": 2,
    "project": 1
  },
  "relationTypesCounts": {
    "leads": 1,
    "works_on": 1
  },
  "oldestEntity": {
    "name": "Alice",
    "date": "2026-10-21T22:00:19.425Z"
  },
  "newestEntity": {
    "name": "Alice",
    "date": "2026-10-21T22:00:19.425Z"
  },
  "oldestRelation": {
    "from": "Alice",
    "to": "Machine Learning Initiative",
    "relationType": "leads",
    "date": "2026-10-21T22:00:19.435Z"
  },
  "newestRelation": {
    "from": "Alice",
    "to": "Machine Learning Initiative",
    "relationType": "leads",
    "date": "2026-10-21T22:00:19.435Z"
  },
  "entityDateRange": {
    "earliest": "2026-10-21T22:00:19.425Z",
    "latest": "2026-10-21T22:00:19.425Z"
  },
  "relationDateRange": {
    "earliest": "2026-10-21T22:00:19.435Z",
    "latest": "2026-10-21T22:00:19.435Z"
  }
}
```

---

### validate_graph

Validate graph integrity and return issues.

**Parameters:** None

**Returns:**
```typescript
{
  isValid: boolean;  // True if graph has no issues (warnings are acceptable)
  issues: Array<{
    type: 'orphaned_relation' | 'duplicate_entity' | 'invalid_data';  // Type of issue
    message: string;                       // Human-readable issue message
    details?: { [key: string]: unknown };  // Additional details about the issue
  }>;  // Array of critical issues found
  warnings: Array<{
    type: 'isolated_entity' | 'empty_observations' | 'missing_metadata';  // Type of warning
    message: string;                       // Human-readable warning message
    details?: { [key: string]: unknown };  // Additional details about the warning
  }>;  // Array of warnings (non-critical issues)
  summary: {
    totalErrors: number;
    totalWarnings: number;
    orphanedRelationsCount: number;
    entitiesWithoutRelationsCount: number;
  };  // Summary statistics of validation results
}
```

**Checks:**
- Dangling relations (references non-existent entities)
- Missing parents (parentId references don't exist)
- Circular hierarchies (entity is its own ancestor)
- Duplicate entity names
- Invalid importance values

---

## Compression & Deduplication

### find_duplicates

Find potential duplicate entities using similarity scoring.

**Parameters:**
```typescript
{
  threshold?: number;  // 0.0-1.0 (default: 0.8)
}
```

**Returns:**
```typescript
string[][]
```

**Similarity Algorithm:**
- Weighted scoring: name (40%), type (30%), observations (20%), tags (10%)
- Two-level bucketing by entityType for performance
- Levenshtein distance for string comparison

**Performance:** <1500ms for 500 entities

**Example Response:**

The graph has the entities Alice Smith and Alice_Smith (with the same observations), Project Alpha and Project_Alpha (with the same observations), and Bob.

```json
[
  [
    "Alice Smith",
    "Alice_Smith"
  ],
  [
    "Project Alpha",
    "Project_Alpha"
  ]
]
```

---

### merge_entities

Merge multiple entities into one, combining observations and relations. A relation between two merged entities is dropped, and the result counts it in `selfRelationsDropped`.

**Parameters:**
```typescript
{
  entityNames: string[];       // Entities to merge (min 2)
  targetName?: string;         // Name for merged entity (default: first name)
}
```

**Returns:**
```typescript
{
  // The merged Entity
  name: string;
  id?: string;
  entityType: string;
  observations: string[];
  createdAt?: string;
  lastModified?: string;
  tags?: string[];
  importance?: number;
  parentId?: string;
  ttl?: number;
  confidence?: number;
  freshnessScore?: number;
  expiresAt?: string;
  projectId?: string;
  version?: number;
  parentEntityName?: string;
  rootEntityName?: string;
  isLatest?: boolean;
  supersededBy?: string;
  causedByFailureId?: string;
  contentHash?: string;
  lifecycleStatus?: string;
  validFrom?: string;
  validUntil?: string;
  observationMeta?: Array<{ content: string; validFrom?: string; validUntil?: string; recordedAt?: string; sourceRef?: string; meta?: Record<string, string[]> }>;
  // Relations between merged entities that the merge dropped
  selfRelationsDropped: number;
}
```

The result is the merged `Entity` with one more field, `selfRelationsDropped`: the count of relations between merged entities that the merge dropped.

**Merge Logic:**
- Observations: Combined (duplicates removed)
- Tags: Combined (duplicates removed)
- Importance: Maximum value
- Relations: Transferred to merged entity
- Original entities: Deleted

**Example:**
```json
{
  "entityNames": ["Alice Smith", "Alice_Smith"],
  "targetName": "Alice Smith"
}
```

---

### compress_graph

Find and merge all duplicates in one operation.

**Parameters:**
```typescript
{
  threshold?: number;  // 0.0-1.0 (default: 0.8)
  dryRun?: boolean;    // Preview without changes (default: false)
}
```

**Returns:**
```typescript
{
  duplicatesFound: number;         // Number of duplicate entities found
  entitiesMerged: number;          // Number of entities merged into others
  observationsCompressed: number;  // Number of observations compressed
  relationsConsolidated: number;   // Number of relations consolidated
  spaceFreed: number;              // Approximate character count saved
  mergedEntities: Array<{
    kept: string;
    merged: string[];
  }>;  // Details of which entities were merged
}
```

**Performance:** <400ms for 100 entities

**Example:**
```json
{
  "threshold": 0.85,
  "dryRun": true
}
```

---

### archive_entities

Archive entities. An entity moves to the archive when it meets at least one of three criteria. The criteria are: last modified before `olderThan`, importance below `importanceLessThan`, or at least one tag from `tags`.

**Parameters:**
```typescript
{
  olderThan?: string;            // ISO 8601 date-time; archive entities last modified before it
  importanceLessThan?: number;   // 0 to 10; archive entities with a lower importance. An entity without importance counts as lower.
  tags?: string[];               // Archive entities that have at least one of these tags
  dryRun?: boolean;              // Report the entities without archiving them (default: false)
}
```

**Returns:**
```typescript
{
  archived: number;           // Number of entities archived
  entityNames: string[];      // Names of archived entities
  archivePath?: string;       // Path to the archive file (if created)
  originalSize?: number;      // Original size of archive data in bytes
  compressedSize?: number;    // Compressed size in bytes
  compressionRatio?: number;  // Compression ratio (compressedSize / originalSize). Lower is better
}
```

**Example:**
```json
{
  "olderThan": "2024-01-01T00:00:00Z",
  "importanceLessThan": 3,
  "dryRun": true
}
```

---

## Import/Export Operations

### export_graph

Export the knowledge graph in specified format.

**Parameters:**
```typescript
{
  format: 'json' | 'csv' | 'graphml' | 'gexf' | 'dot' | 'markdown' | 'mermaid' | 'turtle' | 'rdf-xml' | 'json-ld';
  filter?: {                    // The tool rejects any other key
    startDate?: string;         // ISO 8601 date-time
    endDate?: string;           // ISO 8601 date-time
    entityType?: string;
    tags?: string[];
  };
  compress?: boolean;           // true: always compress. false: never compress. Omitted: compress an export larger than 100 KB.
  compressionQuality?: number;  // Brotli quality, integer 0 to 11 (default: 6)
  streaming?: boolean;          // Stream the export to outputPath. Without outputPath, the tool ignores this field.
  outputPath?: string;          // File to write. With 5000 or more entities, the tool streams the export to this file.
  redactPii?: boolean;          // Scrub PII from the observations before the export (default: false)
  includeRestricted?: boolean;  // Export entities that have an access restriction, in every format except json (default: false)
}
```

Every format except `json` refuses an entity that has an access restriction: a visibility other than `public`, `allowedRoles`, a visibility window (`visibleFrom`, `visibleUntil`), or an owner (`agentId`) with no visibility. A reader of such a file can drop the restriction. The refusal is a tool error that names the first ten entities and the option, for example `Error: 1 restricted entity ("SecretNote") cannot be exported as csv: ... Pass includeRestricted: true to export them all the same.` The tool writes no file for a refused streamed export. Set `includeRestricted: true` to export every entity all the same, for example for a backup. The file then shows each exported entity to each reader. The `json` format always exports the restriction fields and needs no option. The refusal adds that the read tools return the entity: the restriction applies to the format of the file only.

**Returns:**
```typescript
{
  format: string;
  entityCount: number;
  relationCount: number;
  compressed: boolean;
  encoding: 'utf-8' | 'base64';  // 'base64' in the compressed form
  originalSize: number;          // Size of the export in bytes, before compression
  compressedSize: number;
  compressionRatio: string;      // compressedSize divided by originalSize, as a percent, for example '24.4%'
  data?: string;                 // Compressed form only: the export, compressed with brotli and encoded as base64
  streamed?: true;               // Streamed form only
  outputPath?: string;           // Streamed form only: the file that holds the export
  message?: string;              // Streamed form only: 'Streamed to <outputPath>'
}
```

The response has one of three forms. Without compression and without streaming, the response is the export as plain text, in the chosen `format`. In the compressed form, `compressed` is true and `data` holds the export. In the streamed form, `streamed` is true. The tool writes the export to `outputPath`, and the response holds no export text.

**Supported Formats:**
| Format | Description |
|--------|-------------|
| json | Complete graph with all metadata |
| csv | Entities and relations in CSV format |
| graphml | XML-based graph format |
| gexf | Gephi exchange format |
| dot | Graphviz DOT language |
| markdown | Human-readable markdown |
| mermaid | Mermaid diagram syntax |
| turtle | RDF 1.1 Turtle |
| rdf-xml | RDF 1.1 XML |
| json-ld | JSON-LD 1.1 |

**Example:**
```json
{
  "format": "json",
  "filter": { "entityType": "person" }
}
```

---

### import_graph

Import entities and relations from external data.

**Parameters:**
```typescript
{
  format: 'json' | 'csv' | 'graphml';
  data: string;
  mergeStrategy?: 'replace' | 'skip' | 'merge' | 'fail';
  dryRun?: boolean;
}
```

**Returns:**
```typescript
{
  entitiesAdded: number;     // Number of new entities added
  entitiesSkipped: number;   // Number of entities skipped (duplicates or invalid)
  entitiesUpdated: number;   // Number of existing entities updated
  relationsAdded: number;    // Number of new relations added
  relationsSkipped: number;  // Number of relations skipped (duplicates or invalid)
  errors: string[];          // Array of error messages encountered during import
  warnings: string[];        // Notes that do not block the import, for example a JSON field that the import ignores
}
```

The CSV and GraphML formats are at version 3: each entity also carries `agentId`, `visibility`, `allowedRoles`, `visibleFrom` and `visibleUntil`, so an import keeps each restriction. The import reads a version 1 or 2 file as before. An import refuses a `visibility` outside `private`, `team`, `org`, `shared` and `public`, and a `visibleFrom` or `visibleUntil` that is not a UTC date-time.

**Merge Strategies:**
- `replace`: Overwrite existing entities
- `skip`: Skip entities that exist (default)
- `merge`: Combine observations and tags
- `fail`: Error if any conflicts

**Example:**
```json
{
  "format": "json",
  "data": "{\"entities\":[{\"name\":\"Carol\",\"entityType\":\"person\",\"observations\":[]}],\"relations\":[]}",
  "mergeStrategy": "merge",
  "dryRun": true
}
```

---

## Project Scoping

### list_projects

List the distinct project IDs of the entities in the graph.

**Parameters:** none

**Returns:**
```typescript
{
  projects: string[];  // All distinct projectId values
  count: number;
}
```

---

## Memory Versioning

### get_entity_versions

Get the latest version of an entity. When newer versions supersede the entity, the tool returns the most recent version. The tool returns one `Entity`, not a list. Use [get_version_chain](#get_version_chain) to read every version.

**Parameters:**
```typescript
{
  entityName: string;  // Name of the entity (any version)
}
```

**Returns:**
```typescript
Entity
```

---

### get_version_chain

Get the full version chain from root to latest for an entity.

**Parameters:**
```typescript
{
  entityName: string;  // Name of the entity (any version in chain)
}
```

**Returns:**
```typescript
{
  rootEntity: string;
  latestEntity: string | null;
  versions: Array<{
    name: string;
    version: number;
    isLatest: boolean;
    observations: string[];
  }>;
  count: number;
}
```

---

## Semantic Forget

### forget_memory

Delete a remembered fact. The tool looks for an observation with exactly the text of `content`, and deletes it from every entity that has it. If no observation matches exactly and semantic search is available, the tool deletes the most similar observation that reaches `threshold`. An entity with no observation left after the deletion is deleted too. With `dryRun` set to true, the tool reports the deletion and changes nothing.

**Parameters:**
```typescript
{
  content: string;     // Observation text to forget
  threshold?: number;  // Similarity threshold for the semantic fallback, 0 to 1 (default: 0.85)
  projectId?: string;  // Only entities of this project (default: all projects)
  dryRun?: boolean;    // Report the deletion without deleting (default: false)
}
```

**Returns:**
```typescript
{
  method: 'exact' | 'semantic';
  deletedObservations: Array<{
    entityName: string;
    observation: string;
  }>;
  deletedEntities: string[];
  similarity?: number;
}
```

When no memory matches, the tool returns the text `No matching memory found for: "<content>". Try a different search term.`

---

## Profiles

### get_profile

Retrieve the static and dynamic facts of a profile. The profile is global, or belongs to one project.

**Parameters:**
```typescript
{
  projectId?: string;  // Project of the profile (default: the global profile)
}
```

**Returns:**
```typescript
{
  static: string[];    // Long-lived stable facts (parsed from [static] observations)
  dynamic: string[];   // Recent session-derived context (parsed from [dynamic] observations)
  entityName: string;  // The backing Entity name
}
```

---

### update_profile

Add one fact to a profile. A fact is static or dynamic.

**Parameters:**
```typescript
{
  content: string;                 // Text of the fact
  type: 'static' | 'dynamic';      // Kind of fact
  projectId?: string;              // Project of the profile (default: the global profile)
}
```

**Returns:**
```typescript
string  // Added <type> profile fact: "<content>"
```

---

## Temporal KG

### invalidate_relation

Mark a relation as ended by setting its temporal validity end date.

**Parameters:**
```typescript
{
  from: string;          // Source entity name
  relationType: string;  // Relation type
  to: string;            // Target entity name
  ended?: string;        // ISO 8601 date or date-time at which the relation ended (default: now). The tool stores the string as given.
}
```

**Returns:**
```typescript
string  // Invalidated: <from> -[<relationType>]-> <to> (ended: <ended>)
```

The text shows `now` in place of `<ended>` when the call gives no `ended` value.

---

### query_as_of

Retrieve all relations for an entity that were valid at a given point in time.

**Parameters:**
```typescript
{
  entityName: string;                            // Entity to query relations for
  asOf: string;                                  // Point in time, as an ISO 8601 string
  direction?: 'outgoing' | 'incoming' | 'both';  // Relations to include (default: both)
}
```

**Returns:**
```typescript
{
  entity: string;
  asOf: string;
  relations: Relation[];  // Relations valid at the specified date
  count: number;
}
```

---

### timeline

Return a chronological list of relation events (created/invalidated) for an entity.

**Parameters:**
```typescript
{
  entityName: string;                            // Entity to list the relations of
  direction?: 'outgoing' | 'incoming' | 'both';  // Relations to include (default: both)
}
```

**Returns:**
```typescript
{
  entity: string;
  timeline: Array<{
    from: string;
    relationType: string;
    to: string;
    validFrom: string | null;
    validUntil: string | null;
    current: boolean;
  }>;
  count: number;
}
```

---

## Ingestion

### ingest

Ingest a list of messages into the knowledge graph with the `IOManager.ingest()` pipeline of memoryjs. If `messages` is empty, the tool returns a text message and ingests nothing.

**Parameters:**
```typescript
{
  messages: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp?: string;
  }>;                              // At least one message
  source?: string;                 // Name of the source of the messages
  projectId?: string;              // Project of the ingested entities
  tags?: string[];                 // Tags for the ingested entities. The tool also adds the tag "ingested".
  chunkBy?: 'exchange' | 'paragraph' | 'fixed';  // Chunking mode (default: exchange)
  dryRun?: boolean;                // Report without writing (default: false)
}
```

**Returns:**
```typescript
{
  entitiesCreated: number;
  observationsAdded: number;
  skippedDuplicates: number;
  entityNames: string[];
  ingestId: string;  // stable id of this ingest run (8 hex chars)
  manifestEntity: string;
  chunkCount: number;
  tokenUsage?: {
    input: number;
    output: number;
    approximate: boolean;  // True when any component was estimated via the chars/4 heuristic
  };  // summed LLM token usage; present only when the LLM was invoked
  validation?: {
    valid: boolean;
    issues?: string[];
  };  // feedback returned by the accurate-mode validator, when invoked
}
```

---

## Agent Diary

### diary_write

Append an entry to the persistent diary of an agent. The tool stores the entry as an observation of the entity `diary-<agentId>`. The text of the observation starts with a timestamp and the optional topic.

**Parameters:**
```typescript
{
  agentId: string;     // Agent identifier: letters, digits, hyphen and underscore
  entry: string;       // Diary entry text
  topic?: string;      // Topic label for the entry
}
```

**Returns:**
```typescript
string  // Diary entry written for agent '<agentId>'
```

---

### diary_read

Read the newest diary entries of an agent, optionally filtered by topic.

**Parameters:**
```typescript
{
  agentId: string;
  lastN?: number;       // Number of entries to return (default: 10)
  topic?: string;       // Only entries with this topic
}
```

**Returns:**
```typescript
{
  agentId: string;
  entries: string[];
  count: number;
}
```

---

## Entity Bitemporal Validity

5 tools for time-travel queries over entities and observations. Distinct from supersession in Memory Versioning (which models content edits over time): bitemporal validity models when a fact was true in the world. Entities and observations remain queryable for past timestamps after invalidation; only future-asOf queries return null.

### invalidate_entity

Mark an entity as no longer valid by setting `validUntil`. Idempotent. Does not delete — `entity_as_of` still returns it for past `asOf` timestamps.

```typescript
{
  name: 'invalidate_entity',
  arguments: {
    name: string;
    ended?: string;  // ISO 8601; defaults to current time
  }
}
```

### entity_as_of

Time-travel query: returns the entity at a given point in time. An entity is valid at `asOf` when `validFrom <= asOf AND (validUntil is undefined OR validUntil >= asOf)`.

```typescript
{
  name: 'entity_as_of',
  arguments: {
    name: string;
    asOf: string;  // ISO 8601
  }
}

// Returns: { entity: Entity | null, valid: boolean, asOf: string }
```

### entity_timeline

All temporal versions of an entity in chronological order (by `validFrom` ascending; unbounded entities last). Integrates the supersession chain of Memory Versioning when one exists.

```typescript
{
  name: 'entity_timeline',
  arguments: { name: string }
}

// Returns: { name: string, versions: Entity[], count: number }
```

### invalidate_observation

Mark a specific observation on an entity as no longer valid. Creates a parallel `observationMeta[]` entry if absent. Throws if observation not found on entity.

```typescript
{
  name: 'invalidate_observation',
  arguments: {
    entityName: string;
    content: string;  // exact observation text to invalidate
    ended?: string;   // ISO 8601
  }
}
```

### observations_as_of

Get observations valid at a given point in time. Observations with no `observationMeta` entry are treated as unbounded.

```typescript
{
  name: 'observations_as_of',
  arguments: {
    entityName: string;
    asOf: string;
  }
}

// Returns: { entityName: string, asOf: string, observations: string[], count: number }
```

---

## Optimistic Concurrency Control

### update_entity

Update an entity with optional optimistic concurrency control. Pass `expectedVersion` to assert the live entity is at that version; throws `VersionConflictError` on mismatch. Omit for legacy last-write-wins semantics. OCC-guarded writes auto-increment `version`.

```typescript
{
  name: 'update_entity',
  arguments: {
    name: string;
    updates: Partial<Entity>;
    expectedVersion?: number;
  }
}

// On success: returns updated Entity with bumped version
// On stale expectedVersion: error "Version conflict on entity 'X': expected vN, found vM"
```

---

## RBAC

4 tools for role-based access control. Roles: `reader` (read-only), `writer` (read+write), `admin` (read+write+delete), `owner` (all four). Optional `resourceType` narrows to one type; optional `scope` narrows to a name prefix; optional `validUntil` expires the grant.

### rbac_assign_role

```typescript
{
  name: 'rbac_assign_role',
  arguments: {
    agentId: string;
    role: string;  // 'reader' | 'writer' | 'admin' | 'owner' | custom
    resourceType?: 'entity' | 'relation' | 'observation' | 'session' | 'artifact';
    scope?: string;       // e.g. 'project-x:'
    validFrom?: string;   // ISO 8601
    validUntil?: string;
    notes?: string;
  }
}
```

### rbac_revoke_role

Match by `agentId + role + resourceType` (exact, including `undefined`).

```typescript
{
  name: 'rbac_revoke_role',
  arguments: {
    agentId: string;
    role: string;
    resourceType?: 'entity' | 'relation' | 'observation' | 'session' | 'artifact';
  }
}
```

### rbac_check_permission

Falls back to `defaultRole=reader` for agents with no assignments.

```typescript
{
  name: 'rbac_check_permission',
  arguments: {
    agentId: string;
    action: 'read' | 'write' | 'delete' | 'manage';
    resourceType: 'entity' | 'relation' | 'observation' | 'session' | 'artifact';
    resourceName?: string;  // for scope-prefix matching
    now?: string;           // hypothetical-time queries
  }
}

// Returns: { agentId, action, resourceType, allowed: boolean }
```

### rbac_list_assignments

```typescript
{
  name: 'rbac_list_assignments',
  arguments: {
    agentId: string;
    activeOnly?: boolean;  // default false
    now?: string;
  }
}
```

---

## Procedural Memory

6 tools for executable how-to sequences distinct from semantic facts and episodic events. Steps are 1-indexed with optional fallback chains. Auto-generates id when omitted.

### add_procedure

```typescript
{
  name: 'add_procedure',
  arguments: {
    id?: string;            // auto-generated if omitted
    name?: string;          // display name; get_procedure returns the id when the name is absent
    description?: string;
    steps: Array<{
      order: number;        // 1-indexed
      action: string;
      parameters: Record<string, string>;
      timeout?: number;     // ms
      fallback?: object;    // a step of the same shape
    }>;
    triggers?: string[];    // free-form match phrases
    successRate?: number;   // 0 to 1; accepted, not declared in the inputSchema
    executionCount?: number; // integer, 0 or more; accepted, not declared in the inputSchema
  }
}
```

The handler validates these arguments before it calls the library. A value of the wrong type returns `Invalid procedure data`. A key that is not listed is dropped. `successRate` and `executionCount` are for a restore: the library accepts them, and a new procedure normally starts with 0 for both.

### get_procedure

```typescript
{ name: 'get_procedure', arguments: { id: string } }
```

### delete_procedure

Delete a procedure by id. The library removes the procedure, its steps and fallbacks, its name entity and all their relations. A `procedure` entity deleted with `delete_entities` leaves the step and name entities behind.

```typescript
{ name: 'delete_procedure', arguments: { id: string } }

// Returns: { id: string, deleted: boolean }  // deleted is false when no procedure has the id
```

### match_procedure

Token-overlap match a context description against stored procedures. Returns ranked Jaccard-like scores.

```typescript
{
  name: 'match_procedure',
  arguments: {
    context: string;
    candidateIds?: string[];  // default: all procedures
    threshold?: number;       // default 0
  }
}

// Returns: { context, threshold, matches: [{procedure, score}], count }
```

### refine_procedure

Apply caller feedback after execution. Increments `executionCount` and updates `successRate` via EWMA (α=0.2).

```typescript
{
  name: 'refine_procedure',
  arguments: {
    id: string;
    succeeded: boolean;
    notes?: string;
    recordedAt?: string;
  }
}
```

### get_procedure_step

Load by 1-indexed `order`, OR get the step after `order` when `next: true`.

```typescript
{
  name: 'get_procedure_step',
  arguments: {
    id: string;
    order: number;
    next?: boolean;
  }
}
```

---

## Active Retrieval

### adaptive_retrieve

Iterative query rewriting: up to 3 rounds of (search → score coverage → rewrite), with 10 results per round. Stops early when the coverage reaches 0.6 or no expansion tokens remain. Pure symbolic — no LLM provider required.

The parameters `maxRounds`, `minCoverage`, `resultsPerRound` and `budgetTokens` are accepted and ignored. The library fixes these settings when it creates the controller, and the library reads only the query. No token budget is checked. A `budgetTokens` that is not a positive integer returns an error.

```typescript
{
  name: 'adaptive_retrieve',
  arguments: {
    query: string;
    maxRounds?: number;       // accepted and ignored; at most 3 rounds
    minCoverage?: number;     // accepted and ignored; the stop value is 0.6
    resultsPerRound?: number; // accepted and ignored; 10 results per round
    budgetTokens?: number;    // accepted and ignored; no budget is checked
  }
}

// Returns: {
//   bestResults: SearchResult[],
//   bestCoverage: number,
//   rounds: [{query, results, coverage, expansionTokens}]
// }
```

---

## Causal Reasoning

4 tools that walk causal relation types: `causes`, `enables`, `prevents`, `precedes`, `correlates`. Chains are scored by product of per-edge `causalStrength`.

> **CAVEAT**: `detect_causal_cycles` treats `prevents` as a directed edge, not as logical negation — `prevents` + `enables` triangles ARE flagged as cycles.

### find_causes

Causal chains ending at the named effect.

```typescript
{
  name: 'find_causes',
  arguments: {
    effect: string;
    candidates: string[];
    maxDepth?: number;  // default 6
  }
}

// Returns: { effect, candidates, chains: Chain[], count }
```

### find_effects

Symmetric counterpart starting at the named cause.

```typescript
{
  name: 'find_effects',
  arguments: {
    cause: string;
    candidates: string[];
    maxDepth?: number;
  }
}
```

### counterfactual_query

"What if we remove edge (`removeFrom` → `removeTo`)? Is `predict` still reachable from `seed`?" Returns chains from seed to predict that DO NOT use the removed edge. Pure: does not mutate the graph.

```typescript
{
  name: 'counterfactual_query',
  arguments: {
    seed: string;
    removeFrom: string;
    removeTo: string;
    predict: string;
    maxDepth?: number;
  }
}
```

### detect_causal_cycles

```typescript
{
  name: 'detect_causal_cycles',
  arguments: {
    seed: string;
    maxDepth?: number;
  }
}
```

---

## World Model

3 tools: snapshot the live graph, validate proposed observations against it, predict downstream effects of actions.

### get_world_state

Capture a fresh snapshot: `entitiesByName + takenAt timestamp + size`. Capped at `maxSnapshotSize` (default 1000); over-cap prefers high-importance entities.

```typescript
{ name: 'get_world_state', arguments: {} }

// Returns: { takenAt: string, entities: Array<{name, entityType, observationCount, ...}> }
```

### validate_fact_against_world

Validate a candidate observation against a target entity. Delegates to `MemoryValidator.validateConsistency`.

When the local embedding provider is selected and `@xenova/transformers` is not installed, the handler returns a structured graceful response. The handler does not leak the raw Node module-resolution error. The response is:
```json
{
  "observation": "...",
  "entityName": "...",
  "result": null,
  "reason": "embedding_provider_unavailable",
  "detail": "Failed to initialize local embedding service: ..."
}
```

```typescript
{
  name: 'validate_fact_against_world',
  arguments: {
    observation: string;
    entityName: string;
  }
}
```

### predict_outcome

Predict downstream effects of an action by walking the causal subgraph. Delegates to `CausalReasoner.findEffects`.

```typescript
{
  name: 'predict_outcome',
  arguments: {
    action: string;
    candidates: string[];
  }
}
```

---

## Extended Tools

### export_graph (extended)

`export_graph` also accepts three W3C Linked Data export formats and a PII redaction option:

| Field | Type | Notes |
|---|---|---|
| `format: 'turtle'` | RDF 1.1 Turtle | `@prefix rdf:`, `@prefix rdfs:`, `@prefix dcterms:` headers |
| `format: 'rdf-xml'` | RDF 1.1 XML | Statement reification for non-NCName predicates |
| `format: 'json-ld'` | JSON-LD 1.1 | `@context` mapping to RDFS + DCTerms |
| `redactPii?: boolean` | Default `false` | Scrubs email / SSN / credit-card / phone / IPv4 from observations using the default pattern bank of `PiiRedactor` |
| `includeRestricted?: boolean` | Default `false` | Every format except `json` refuses an entity that has an access restriction. `true` exports it all the same |

### create_entities (extended)

`create_entities` also accepts these per-entity fields for freshness, project scoping and bitemporal validity:

| Field | Type | Notes |
|---|---|---|
| `ttl?: number` | milliseconds | Freshness: time to live. The entity expires at `createdAt` plus `ttl` |
| `confidence?: number` | 0–1 | Freshness: belief strength |
| `projectId?: string` | string | Project scope identifier |
| `validFrom?: string` | ISO 8601 | Bitemporal validity: the entity is valid from this instant |
| `validUntil?: string` | ISO 8601 | Bitemporal validity: the entity is valid until this instant |
| `observationMeta?: Array<{...}>` | array | Bitemporal validity: per-observation temporal metadata indexed by content match |

### set_memory_visibility (extended)

Only `get_visible_memories` and `search_cross_agent` apply visibility, and they do not authenticate the agent id. `read_graph`, `open_nodes`, `search_nodes`, `visualize_graph` and a `json` export return every entity to every client.

`set_memory_visibility` also accepts a time window and a role gate:

| Field | Type | Notes |
|---|---|---|
| `allowedRoles?: string[]` | array | Role gate AND-combined with the visibility level check |
| `visibleFrom?: string` | UTC date-time | Memory becomes visible at this instant. The form is `2026-01-02T03:04:05.000Z`. It must not be later than `visibleUntil` |
| `visibleUntil?: string` | UTC date-time | Memory stops being visible at this instant. The form is `2026-01-02T03:04:05.000Z` |

The tool writes through `update_entity`, so the library checks the window on each write. A date in another form, or a `visibleFrom` later than `visibleUntil`, gives a tool error that names the cause, and the entity stays as it was. The handler promotes a plain `Entity` that is not yet an `AgentEntity`. During the promotion, the handler stamps `agentId`, `memoryType: 'semantic'`, `confidence: 0.8`, `confirmationCount: 0` and `accessCount: 0` before it applies visibility. After the promotion, the handler returns `{promoted: true, memoryName, agentId, visibility, ...}`, so callers can detect the promotion.

---

## Ref Index

### register_ref

Register a stable alias (ref) pointing to an entity name in the RefIndex for O(1) lookups

**Parameters:**
```typescript
{
  ref: string;
  entityName: string;
  description?: string;
}
```

### resolve_ref

Resolve a stable alias (ref) to its entity name via the RefIndex

**Parameters:**
```typescript
{
  ref: string;
}
```

### deregister_ref

Remove a stable alias (ref) from the RefIndex

**Parameters:**
```typescript
{
  ref: string;
}
```

### list_refs

List all registered refs in the RefIndex, optionally filtered by entity name

**Parameters:**
```typescript
{
  entityName?: string;
}
```

---

## Artifacts

### create_artifact

Create an artifact entity (tool output, code snippet, API response, etc.) with a stable auto-generated ref

**Parameters:**
```typescript
{
  content: string;
  toolName: string;
  artifactType: "tool_output" | "code_snippet" | "api_response" | "search_result" | "file_content" | "user_input";
  description?: string;
  sessionId?: string;
}
```

### get_artifact

Retrieve an artifact entity by its stable ref or entity name

**Parameters:**
```typescript
{
  ref: string;
}
```

### list_artifacts

List all artifact entities, with optional filtering by tool name, type, or date

**Parameters:**
```typescript
{
  toolName?: string;
  artifactType?: "tool_output" | "code_snippet" | "api_response" | "search_result" | "file_content" | "user_input";
  since?: string;
}
```

---

## Temporal Search

### search_by_time

Search entities using a natural language time expression (e.g. "last week", "yesterday", "in January")

**Parameters:**
```typescript
{
  query: string;
  field?: "createdAt" | "lastModified" | "any";
  includeUndated?: boolean;
}
```

---

## Distillation

### configure_distillation

Configure the distillation pipeline policy (default, noop, or none) that filters memories before context formatting

**Parameters:**
```typescript
{
  policy: "default" | "noop" | "none";
}
```

---

## Freshness

### check_freshness

Calculate the freshness score (0–1) for a specific entity based on its TTL and confidence

**Parameters:**
```typescript
{
  entityName: string;
}
```

### get_stale_entities

Return all entities whose freshness score is below a threshold

**Parameters:**
```typescript
{
  threshold?: number;
}
```

### get_expired_entities

Return all entities that have passed their TTL expiry

**Parameters:** none

### refresh_entity

Reset freshness for an entity by updating its creation timestamp to now and resetting confidence to 1.0

**Parameters:**
```typescript
{
  entityName: string;
}
```

### freshness_report

Generate a freshness report across all entities showing fresh, stale, and expired counts

**Parameters:**
```typescript
{
  threshold?: number;
}
```

---

## LLM Query

### query_natural_language

Decompose a natural language query into a structured search plan and return matching entities

**Parameters:**
```typescript
{
  query: string;
}
```

---

## Governance

### set_governance_policy

Restrict the write operations (create, update, delete) of the governance policy. The tool only adds restrictions: it refuses to lift one, and a restart of the server clears the policy. The tool is refused unless the operator sets MEMORY_GOVERNANCE_ENABLED=true and MEMORY_GOVERNANCE_ADMIN_TOOLS=true.

**Parameters:**
```typescript
{
  canCreate?: boolean;
  canUpdate?: boolean;
  canDelete?: boolean;
}
```

### audit_query

Query the audit log for operations matching filter criteria (operation type, agent ID, entity name, date range)

**Parameters:**
```typescript
{
  operation?: "create" | "update" | "delete" | "merge" | "archive";
  agentId?: string;
  entityName?: string;
  since?: string;
  until?: string;
  limit?: number;
}
```

### audit_history

Get the full audit history for a specific entity in chronological order

**Parameters:**
```typescript
{
  entityName: string;
}
```

### rollback_operation

Reverse a specific committed operation using its audit entry ID (restores entity to before-snapshot). A rollback skips the governance policy, so with MEMORY_GOVERNANCE_ENABLED=true the tool is refused unless the operator sets MEMORY_GOVERNANCE_ADMIN_TOOLS=true.

**Parameters:**
```typescript
{
  auditEntryId: string;
}
```

---

## Role Profiles

### set_agent_role

Apply a built-in role profile (researcher, planner, executor, reviewer, coordinator) to adjust salience weights and context budgets

**Parameters:**
```typescript
{
  role: "researcher" | "planner" | "executor" | "reviewer" | "default";
}
```

### list_role_profiles

List all built-in role profiles with their salience weight and context budget configurations

**Parameters:** none

---

## Entropy

### enable_entropy_filter

Enable or disable the Shannon entropy gate that drops low-information memories during consolidation

**Parameters:**
```typescript
{
  enabled: boolean;
  minEntropy?: number;
  minLength?: number;
}
```

### compute_entropy

Compute the Shannon entropy of a text string (in bits per character)

**Parameters:**
```typescript
{
  text: string;
  minEntropy?: number;
}
```

---

## Consolidation

### start_consolidation

Start the background consolidation scheduler that periodically deduplicates and merges memories

**Parameters:**
```typescript
{
  intervalMs?: number;
  autoMergeDuplicates?: boolean;
}
```

### stop_consolidation

Stop the background consolidation scheduler

**Parameters:** none

### run_consolidation_now

Run a consolidation cycle on demand, independently of the scheduled interval

**Parameters:** none

---

## Formatter

### format_with_salience_budget

Format memories for LLM prompt consumption with proportional token allocation based on salience scores

**Parameters:**
```typescript
{
  entityNames: Array<string>;
  salienceScores: {};
  totalTokenBudget: number;
  header?: string;
  separator?: string;
}
```

---

## Collaborative Synthesis

### synthesize_collaborative_context

Synthesize context by traversing the graph neighbourhood from a seed entity and merging high-salience neighbors across agents

**Parameters:**
```typescript
{
  seedEntityName: string;
  maxDepth?: number;
  minNeighborSalience?: number;
  maxNeighbors?: number;
  queryText?: string;
  currentTask?: string;
}
```

---

## Failure Handling

### distill_failure

Distill lessons from a failed session by tracing the causal chain and extracting actionable insights

**Parameters:**
```typescript
{
  sessionId: string;
  minLessonConfidence?: number;
  maxCauseChainLength?: number;
}
```

### end_session

End a session and trigger failure distillation if the session outcome was a failure

**Parameters:**
```typescript
{
  sessionId: string;
  outcome: "success" | "failure" | "partial";
  distillFailures?: boolean;
}
```

---

## Cognitive Load

### analyze_cognitive_load

Analyze the cognitive load of a set of entities: token density, redundancy ratio, diversity score, and composite load score

**Parameters:**
```typescript
{
  entityNames: Array<string>;
  loadThreshold?: number;
}
```

### adaptive_reduce_memories

Adaptively reduce a set of memories until their cognitive load falls below the configured threshold by removing low-salience redundant memories

**Parameters:**
```typescript
{
  entityNames: Array<string>;
  salienceScores: {};
  loadThreshold?: number;
}
```

---

## Dream Engine

### dream_start

Start the DreamEngine background memory maintenance. Runs 8 phases (temporal anchoring, freshness sweep, entropy pruning, consolidation, compression, entity enrichment, pattern promotion, graph hygiene) on a configurable interval.

**Parameters:**
```typescript
{
  intervalMs?: number;
  runOnSessionEnd?: boolean;
  maxDurationMs?: number;
  phases?: {
    temporalAnchoring?: boolean;
    freshnessSweep?: boolean;
    entropyPruning?: boolean;
    consolidation?: boolean;
    compression?: boolean;
    entityEnrichment?: boolean;
    patternPromotion?: boolean;
    graphHygiene?: boolean;
  };
}
```

### dream_stop

Stop the DreamEngine background process.

**Parameters:** none

### dream_run_now

Run a single dream cycle immediately. Returns detailed per-phase results.

**Parameters:**
```typescript
{
  phases?: {
    temporalAnchoring?: boolean;
    freshnessSweep?: boolean;
    entropyPruning?: boolean;
    consolidation?: boolean;
    compression?: boolean;
    entityEnrichment?: boolean;
    patternPromotion?: boolean;
    graphHygiene?: boolean;
  };
}
```

---

## Active Project Scope

### set_project_scope

Set the active project scope for this server session. New entities passed without an explicit projectId may be auto-stamped with this value by scope-aware handlers; pass an empty string to clear the scope. Returns { projectId } where projectId is the new active scope (null when cleared).

**Parameters:**
```typescript
{
  projectId: string;
}
```

### get_project_scope

Returns the active project scope for this server session (set via set_project_scope). Returns { projectId } where projectId is null when no scope is active.

**Parameters:** none

---

## Session & Working Memory

### session_start

Start a new agent session via AgentMemoryManager. Tracks session lifecycle, enables working memory, and supports session chaining. Returns a SessionEntity with id and timestamps.

**Parameters:**
```typescript
{
  taskDescription?: string;
  parentSessionId?: string;
  metadata?: {};            // accepted and ignored
}
```

The session record has no `metadata` field, so the tool stores nothing from `metadata`.

### session_end

End an agent session via AgentMemoryManager with summary generation and working memory promotion. Unlike end_session (which handles failure distillation on graph entities), this manages the full agent session lifecycle.

**Parameters:**
```typescript
{
  sessionId: string;
  status?: "completed" | "abandoned";
}
```

### session_checkpoint

Create a checkpoint snapshot of the current session state for later restore

**Parameters:**
```typescript
{
  sessionId: string;
  name?: string;
}
```

### session_restore

Restore a session from a previously created checkpoint

**Parameters:**
```typescript
{
  checkpointId: string;
}
```

### add_working_memory

Create a TTL-based short-term working memory entry scoped to a session. Working memories auto-expire and can be promoted to long-term storage.

**Parameters:**
```typescript
{
  sessionId: string;
  content: string;
  taskId?: string;
  importance?: number;
  ttlHours?: number;
}
```

### promote_working_memory

Promote a working memory entry to long-term episodic or semantic storage

**Parameters:**
```typescript
{
  memoryName: string;
  targetType?: "episodic" | "semantic";
}
```

### confirm_memory

Boost a memory's confidence score without resetting its timestamp. Unlike refresh_entity (which resets to 1.0), this incrementally increases confidence.

**Parameters:**
```typescript
{
  memoryName: string;
  confidenceBoost?: number;
}
```

### clear_expired_memories

Remove all working memories that have exceeded their TTL. Complements get_expired_entities (which lists but does not delete).

**Parameters:** none

### wake_up

Initialize a 4-layer memory stack context (~600 tokens). L0 loads profile identity, L1 loads top entities by importance. Returns a compact boot context for LLM consumption.

**Parameters:**
```typescript
{
  compress?: boolean;
}
```

---

## Auto-Enhancement

### auto_link_observations

Detect entity mentions in observation text and suggest cross-reference relations. Unlike normalize_observations (which resolves pronouns/dates), this finds entity name mentions.

**Parameters:**
```typescript
{
  text: string;
}
```

### extract_facts

Extract structured facts from observation text using rule-based extraction

**Parameters:**
```typescript
{
  text: string;
}
```

### detect_contradictions

Find conflicting observations within an entity using semantic similarity

**Parameters:**
```typescript
{
  entityName: string;
  threshold?: number;
}
```

### consolidate_session

Run the full `ConsolidationPipeline` on a session. The pipeline promotes working memory, merges duplicates, summarizes, and extracts patterns. Unlike `run_consolidation_now` (which runs the dedup scheduler), the `ConsolidationPipeline` is a comprehensive session-scoped pipeline.

**Parameters:**
```typescript
{
  sessionId: string;
}
```

### detect_patterns

Detect recurring token-based patterns across observations of a given entity type

**Parameters:**
```typescript
{
  entityType: string;
  minOccurrences?: number;
}
```

### summarize_entity

Auto-summarize redundant observations within a single entity. Unlike compress_graph (which merges similar entities), this condenses observations within one entity.

**Parameters:**
```typescript
{
  entityName: string;
  threshold?: number;
}
```

### priority_dedup

Smart priority-based deduplication that keeps the highest-scored entity per duplicate group (importance > recency > observation count > tags)

**Parameters:**
```typescript
{
  dryRun?: boolean;
}
```

---

## Context Compression

### compress_context

Compress text using n-gram abbreviation with a legend for token-efficient context loading. Unlike `format_with_salience_budget` (which allocates token budget), the tool performs text-level compression.

**Parameters:**
```typescript
{
  text: string;
  level?: "light" | "medium" | "aggressive";
}
```

---

## Decay & Salience

### run_decay_cycle

Run a single pass of time-based importance decay across all agent memories. Returns count of decayed and forgotten memories.

**Parameters:** none

### get_decayed_memories

List memories whose importance has fallen below a threshold due to time-based decay. Unlike get_stale_entities (which uses freshness timestamps), this uses decay engine importance calculations.

**Parameters:**
```typescript
{
  threshold?: number;
}
```

### forget_weak_memories

Bulk-delete memories that fell below a decay threshold. Unlike forget_memory (content match) or archive_entities (criteria-based move), this uses decay-based importance scoring.

**Parameters:**
```typescript
{
  threshold?: number;
  maxCount?: number;
  dryRun?: boolean;
}
```

### reinforce_memory

Boost a memory's decay resistance by increasing confirmation count and/or confidence. Unlike refresh_entity (timestamp reset) or set_importance (static score), this modulates the decay model.

**Parameters:**
```typescript
{
  memoryName: string;
  confirmationBoost?: number;
  confidenceBoost?: number;
}
```

### score_salience

Calculate 5-component relevance score for an entity: baseImportance, recencyBoost, frequencyBoost, contextRelevance, noveltyBoost. Use with format_with_salience_budget to score then format.

**Parameters:**
```typescript
{
  entityName: string;
  queryText?: string;
  taskDescription?: string;
  sessionId?: string;
}
```

---

## Multi-Agent

### register_agent

Register an agent for multi-agent operations with identity metadata. Unlike set_agent_role (which applies a role profile), this registers agent identity with type, trust level, and capabilities.

**Parameters:**
```typescript
{
  agentId: string;
  type?: string;
  trustLevel?: number;
  capabilities?: Array<string>;
}
```

### search_cross_agent

Search across agent memories with trust-weighted scoring and visibility filtering. The requesting agent id is not authenticated: a client can pass any id.

**Parameters:**
```typescript
{
  requestingAgentId: string;
  query: string;
  agentIds?: Array<string>;
}
```

### get_visible_memories

Get all memories visible to a specific agent based on visibility rules and trust levels. The agent id is not authenticated: a client can pass any id.

**Parameters:**
```typescript
{
  agentId: string;
}
```

### resolve_agent_conflict

Resolve a conflict between two agent memories using a specified strategy

**Parameters:**
```typescript
{
  primaryMemory: string;
  conflictingMemory: string;
  strategy?: "most_recent" | "highest_confidence" | "most_confirmations" | "trusted_agent";
}
```

### set_memory_visibility

Set the visibility of a memory for an agent. If the entity is a plain entity, the handler turns the entity into an agent entity first. If no entity has the name, the tool returns an error. The section "Extended Tools" describes `allowedRoles`, `visibleFrom` and `visibleUntil`.

**Parameters:**
```typescript
{
  memoryName: string;
  agentId: string;
  visibility: 'private' | 'team' | 'org' | 'shared' | 'public';
  allowedRoles?: string[];
  visibleFrom?: string;   // UTC date-time, for example 2026-01-02T03:04:05.000Z. Not later than visibleUntil
  visibleUntil?: string;  // UTC date-time, for example 2026-01-02T03:04:05.000Z
}
```

---

## Observability

### visualize_graph

Generate a self-contained interactive HTML page with a D3.js force-directed graph visualization. Nodes are colored by type and sized by importance.

**Parameters:**
```typescript
{
  maxEntities?: number;
  title?: string;
}
```

### split_transcript

Split concatenated multi-session transcripts into per-session chunks via delimiter detection. Preprocessing step before ingest.

**Parameters:**
```typescript
{
  text: string;
}
```

### estimate_query_cost

Estimate execution cost (time, tokens) for all available search methods on a given query. Unlike analyze_query (which extracts entities/complexity), this predicts per-method performance.

**Parameters:**
```typescript
{
  query: string;
}
```

### get_context_profile

Get a `ContextWindowManager` profile configuration (salience weights, retrieval strategy). Unlike `get_profile` (user profile facts), the tool returns context-aware retrieval settings.

**Parameters:**
```typescript
{
  name: string;
}
```

### retrieve_context

Select the agent memories (working, episodic, semantic) that fit a token budget, by salience. The tool returns the `ContextPackage` of memoryjs: the memories, the token counts, the excluded memories with the reason, and suggestions. `maxSlots` caps the number of selected memories. `composeHops: 1` adds the one-hop neighbours of the top query results. It has an effect only with `queryText` and when the server sets `MEMORY_CONTEXT_HYBRID_RANKING`. Otherwise the order is by salience. `summarizeExcluded: true` adds `excludedSummary`: a summary of the excluded memories, made locally by sentence extraction. No model is called.

**Parameters:**
```typescript
{
  maxTokens: number;
  queryText?: string;
  currentTask?: string;
  currentSession?: string;
  recentEntities?: string[];
  userIntent?: string;
  mustInclude?: string[];
  minSalience?: number;
  maxSlots?: number;
  composeHops?: 0 | 1;
  summarizeExcluded?: boolean;
  includeWorkingMemory?: boolean;
  includeEpisodicRecent?: boolean;
  includeSemanticRelevant?: boolean;
  profile?: "default" | "planning" | "incident" | "handoff" | "review" | "lookup" | "synthesis";
}
```

---

## Tool Affordance

### record_tool_outcome

Record a single tool-call outcome directly via ToolAffordanceManager (bypasses ToolCallObserver). Creates the record on first call; appends to rolling window on subsequent. Throws "conflict" on concurrent writer mismatch.

**Parameters:**
```typescript
{
  toolName: string;
  outcome: "success" | "failure" | "partial";
  errorMessage?: string;
  durationMs?: number;
}
```

### get_tool_affordance_stats

Flat rolling stats for a tool: success_rate, total_calls, common_failure_modes, avg_duration_ms.

**Parameters:**
```typescript
{
  toolName: string;
}
```

### suggest_tool

Suggest tools matching a task hint, ranked by successRate × recency factor (1.0 at ≤1d, linearly decays to 0.1 at ≥30d).

**Parameters:**
```typescript
{
  taskHint: string;
  limit?: number;
  minScore?: number;
}
```

### list_tool_affordances

All recorded ToolAffordanceRecords.

**Parameters:** none

### remove_tool_affordance

Drop a tool-affordance record by toolName.

**Parameters:**
```typescript
{
  toolName: string;
}
```

### observe_tool_start

Begin observing a tool call. Returns a callId the caller threads through observe_tool_complete / observe_tool_error / observe_tool_partial / observe_tool_cancel. Emits toolCall:start on the observer EventEmitter.

**Parameters:**
```typescript
{
  toolName: string;
  args?: {};
}
```

### observe_tool_complete

Record successful completion. Computes durationMs from observe_tool_start. No-op on unknown callId.

**Parameters:**
```typescript
{
  callId: string;
  result?: string;
}
```

### observe_tool_error

Record failure with an error message. No-op on unknown callId.

**Parameters:**
```typescript
{
  callId: string;
  errorMessage: string;
}
```

### observe_tool_partial

Record a partial result (tool returned a usable but incomplete result). No-op on unknown callId.

**Parameters:**
```typescript
{
  callId: string;
  reason: string;
}
```

### observe_tool_cancel

Drop an in-flight observation without recording (e.g. user cancelled). No-op on unknown callId.

**Parameters:**
```typescript
{
  callId: string;
}
```

### tool_observer_in_flight_count

Diagnostic: number of in-flight (started but not yet completed) tool-call observations.

**Parameters:** none

---

## Heuristic Guidelines

### add_heuristic

Register a new condition→action heuristic. Storage-backed; default confidence 0.5. Pass an explicit content-addressed id (e.g. h_<sha256(condition|action)>) for caller-managed idempotency.

**Parameters:**
```typescript
{
  condition: string;
  action: string;
  priority?: number;
  initialConfidence?: number;
  importance?: number;
  agentId?: string;
  id?: string;
}
```

### get_heuristic

Sync lookup by HeuristicId.

**Parameters:**
```typescript
{
  id: string;
}
```

### list_heuristics

All registered heuristics.

**Parameters:** none

### heuristic_count

Count of stored heuristics.

**Parameters:** none

### match_heuristics

Find heuristics whose condition matches input via Jaccard token-overlap × confidence; sorted descending, then by priority.

**Parameters:**
```typescript
{
  input: string;
  limit?: number;
  minScore?: number;
}
```

### reinforce_heuristic

Record a successful application: bumps support; raises confidence asymptotically (new = old + (1-old)*0.1). OCC-protected — surfaces "conflict" when concurrent writer collides.

**Parameters:**
```typescript
{
  id: string;
}
```

### record_heuristic_contradiction

Record a counter-example: bumps contradictions; lowers confidence (new = old - old*0.2). OCC-protected.

**Parameters:**
```typescript
{
  id: string;
}
```

### detect_heuristic_conflicts

Pair-wise overlap/contradiction detection across stored heuristics. Surfaces overlap (same condition tokens, different actions) and contradiction (opposing actions on overlapping conditions; negation prefixes such as "do not" / "never" / "avoid").

**Parameters:** none

### remove_heuristic

Drop a heuristic by id.

**Parameters:**
```typescript
{
  id: string;
}
```

### clear_heuristics

Drop every heuristic (across all entities of type "heuristic").

**Parameters:** none

---

## Project Context

### upsert_project_context

Merge structured project knowledge into the ProjectContextRecord for `projectId`. Array fields (facts/conventions/commands/glossary) append + dedup; scalars overwrite. One record per projectId.

**Parameters:**
```typescript
{
  projectId: string;
  facts?: Array<string>;
  conventions?: Array<string>;
  commands?: Array<{
    name: string;
    command: string;
    purpose: string;
  }>;
  glossary?: Array<{
    term: string;
    definition: string;
  }>;
}
```

### get_project_context

Sync lookup of the ProjectContextRecord for projectId.

**Parameters:**
```typescript
{
  projectId: string;
}
```

### append_project_fact

Append one fact to a project context (auto-creates the record on first call; dedups).

**Parameters:**
```typescript
{
  projectId: string;
  fact: string;
}
```

### append_project_convention

Append one convention to a project context (auto-creates; dedups).

**Parameters:**
```typescript
{
  projectId: string;
  convention: string;
}
```

### append_project_command

Append a documented project command (dedup by name).

**Parameters:**
```typescript
{
  projectId: string;
  name: string;
  command: string;
  purpose: string;
}
```

### append_project_glossary_term

Append a glossary term (dedup by term).

**Parameters:**
```typescript
{
  projectId: string;
  term: string;
  definition: string;
}
```

### remove_project_fact

Remove a single fact. Returns true if found.

**Parameters:**
```typescript
{
  projectId: string;
  fact: string;
}
```

### remove_project_convention

Remove a single convention. Returns true if found.

**Parameters:**
```typescript
{
  projectId: string;
  convention: string;
}
```

### remove_project_command

Remove a command by name. Returns true if found.

**Parameters:**
```typescript
{
  projectId: string;
  commandName: string;
}
```

### remove_project_glossary_term

Remove a glossary entry by term. Returns true if found.

**Parameters:**
```typescript
{
  projectId: string;
  term: string;
}
```

### clear_project_context

Wipe the four arrays (facts/conventions/commands/glossary) for projectId; keeps the entity.

**Parameters:**
```typescript
{
  projectId: string;
}
```

### format_project_context_for_llm

Render the ProjectContextRecord as a prose summary suitable for the wakeUp L0 layer or a system prompt. Honors budgetChars with ellipsis truncation.

**Parameters:**
```typescript
{
  projectId: string;
  budgetChars?: number;
}
```

---

## Decision Rationale

### propose_decision

Propose a new architecture-decision-record (ADR-equivalent). Creates a "proposed" DecisionRecord. Default importance 8.

**Parameters:**
```typescript
{
  context: string;
  decision: string;
  alternatives?: Array<string>;
  consequences?: Array<string>;
  relatedFiles?: Array<string>;
  supersedes?: string;
  sourceSessionId?: string;
  sourceProjectId?: string;
  importance?: number;
  agentId?: string;
}
```

### accept_decision

Transition a proposed decision to accepted. Returns one of: accepted | already-accepted | not-found | illegal-transition | conflict | vanished-mid-update.

**Parameters:**
```typescript
{
  id: string;
}
```

### reject_decision

Transition a proposed decision to rejected with a reason. Returns rejected | already-rejected | not-found | illegal-transition | conflict | vanished-mid-update.

**Parameters:**
```typescript
{
  id: string;
  reason: string;
}
```

### supersede_decision

Mark an accepted decision as superseded by another. illegal-transition when target is not accepted. not-found when target or replacement is missing.

**Parameters:**
```typescript
{
  id: string;
  by: string;
}
```

### find_decisions_by_context

Substring search across context, decision, and consequences fields.

**Parameters:**
```typescript
{
  query: string;
}
```

### get_decision_chain

Walk the supersedes link backward from the supplied id to the original proposal. Returns chain oldest-first; cycle-protected.

**Parameters:**
```typescript
{
  id: string;
}
```

### list_decisions

List decisions, optionally filtered by status / sourceSessionId / sourceProjectId.

**Parameters:**
```typescript
{
  status?: "proposed" | "accepted" | "superseded" | "rejected";
  sourceSessionId?: string;
  sourceProjectId?: string;
  limit?: number;
}
```

### get_decision

Sync lookup by DecisionId.

**Parameters:**
```typescript
{
  id: string;
}
```

### export_decision_as_adr_markdown

Render a stored decision as ADR-format markdown (# title, Status, Context, Decision, Consequences bullet list, Alternatives bullet list, optional Supersedes link).

**Parameters:**
```typescript
{
  id: string;
}
```

### parse_adr_markdown

Parse a hand-written or previously-exported ADR markdown into a DecisionInput shape (static; no persistence). Returns null when required Context or Decision sections are missing.

**Parameters:**
```typescript
{
  text: string;
}
```

---

## Exclusion / do_not_remember

### add_exclusion_rule

Add a content-pattern exclusion rule (do_not_remember). Hard-deletes existing matches (per `scope`) and write-blocks future ones when consulted by upstream callers. Substring matching only.

**Parameters:**
```typescript
{
  pattern: string;
  scope?: "future-only" | "past-only" | "both";
  entityType?: string;
  reason?: string;
}
```

### list_exclusion_rules

Return every registered ExclusionRule.

**Parameters:** none

### remove_exclusion_rule

Drop an exclusion rule by id. Does NOT restore previously deleted memories — the contract is "user said forget".

**Parameters:**
```typescript
{
  id: string;
}
```

### check_exclusion

Check whether content would be blocked by any active forward-blocking rule. Returns {blocked, ruleId?, reason?}. Past-only rules are skipped.

**Parameters:**
```typescript
{
  content: string;
  entityType?: string;
}
```

### find_matching_memories_for_rule

Dry-run preview: return entities whose observations would match the candidate exclusion pattern. Does NOT persist the rule.

**Parameters:**
```typescript
{
  pattern: string;
  entityType?: string;
}
```

---

## Observation Dedup

### find_duplicate_observations

Find verbatim duplicate observation strings across distinct entities (SHA-256 exact tier). Complementary to MemoryEngine.checkDuplicate (turn-level) and CompressionManager.findDuplicates (whole-entity). Report-only.

**Parameters:**
```typescript
{
  entityType?: unknown;
  projectId?: string;
  sessionId?: string;
  minOccurrences?: number;
  maxGroups?: number;
}
```

### find_jaccard_duplicate_observations

Find near-duplicate observation strings across distinct entities via token-Jaccard similarity with union-find grouping. More expensive than the exact tier (O(o²)); opt-in for higher recall.

**Parameters:**
```typescript
{
  entityType?: unknown;
  projectId?: string;
  sessionId?: string;
  minOccurrences?: number;
  maxGroups?: number;
}
```

---

## Spell Correction

### spell_suggest

Suggest close matches for a (potentially misspelled) query over the vocabulary of entity names + tag values. Two-stage: bigram-Jaccard pre-filter (NGramIndex) + Levenshtein re-rank.

**Parameters:**
```typescript
{
  query: string;
  limit?: number;
  minScore?: number;
  maxDistance?: number;
}
```

### spell_rebuild_vocabulary

Force a rebuild of the SpellChecker vocabulary + n-gram index. Call after bulk entity churn; the lazy cache is otherwise correct for low-churn graphs.

**Parameters:** none

### spell_vocabulary_size

Return the count of unique terms in the SpellChecker vocabulary (entity names + tag values by default). Mostly diagnostic.

**Parameters:** none

---

## Engineering / Diagnostics

### diag

Runtime + storage diagnostic snapshot: node version, platform, storage path/type/size, entity + relation counts, ISO timestamp. Good first call when something feels off.

**Parameters:** none

### health

Fast integrity checks: storage:loadGraph, entities:distinct-names, relations:no-orphans, hierarchy:no-cycles-no-missing-parents. Returns per-check duration; ok=false when any check fails.

**Parameters:** none

### check_graph

Detect orphan relations (from/to references a missing entity), missing parents (entity.parentId references a missing entity), and hierarchy cycles. Reports findings. With apply=true, deletes orphan relations and clears missing parentIds; cycles are always reported but never auto-repaired (no safe default for which edge to break).

**Parameters:**
```typescript
{
  apply?: boolean;
}
```

### reindex

Rebuild search-side indexes that may have drifted (TF-IDF ranked index + spell-checker vocabulary). Pass ranked=false or spell=false to scope. Returns per-target ok flag + durationMs.

**Parameters:**
```typescript
{
  ranked?: boolean;
  spell?: boolean;
}
```

### cache_stats

Per-tier snapshot of the global search caches (basic / ranked / boolean / fuzzy) showing hits / misses / size / hitRate. Process-local — every fresh server process starts at zero.

**Parameters:** none

### cache_clear

Bust all four global search caches. Idempotent; safe after manual graph edits to drop stale results.

**Parameters:** none

### graph_size

Graph + storage footprint: entity / relation / observation counts, distinct tag count, avg observations per entity, on-disk byte size + JSONL line count.

**Parameters:** none

### inspect_entity

Verbose snapshot of one entity. The snapshot lists observations, outgoing and incoming relations, tags, importance, timestamps, `parentId`, immediate children, and full ancestors. `ObservationManager` resolves the observations, so the column-store sidecar is consulted. The tool returns an error when the entity is not found.

**Parameters:**
```typescript
{
  name: string;
}
```

### hierarchy_tree

Hierarchy tree as nested JSON. With an explicit root, returns just that subtree; without, returns all root entities. Useful for visualising parent/child structure.

**Parameters:**
```typescript
{
  root?: string;
}
```

### entity_neighbors

Incoming + outgoing relations for one entity, plus in/out degree counts. Lighter than inspect_entity when you only need the graph-topology view.

**Parameters:**
```typescript
{
  name: string;
}
```

---

## Event Memory

### record_event

Record an n-ary event: the action becomes a first-class event hub entity with role-typed relations (actor_of/targeted/occurred_in/participant_in). Missing endpoints auto-create as concept stubs. Optional flowKey groups events into a named flow.

**Parameters:**
```typescript
{
  action: string;
  actor: string;
  target?: string;
  context?: string;
  participants?: Array<string>;
  occurredAt?: string;
  flowKey?: string;
  detail?: Array<string>;
  importance?: number;
}
```

### get_event

Load one recorded event by its entity name, joining the event hub with its role-typed relation endpoints (actor, target, context, participants).

**Parameters:**
```typescript
{
  name: string;
}
```

### query_events

Query recorded events by any combination of actor, target, action, flowKey, and inclusive time range. Results are chronologically ordered (occurredAt, falling back to createdAt). Uses relation/type indexes — never a full-graph scan.

**Parameters:**
```typescript
{
  actor?: string;
  target?: string;
  action?: string;
  flowKey?: string;
  timeRange?: {
    start?: string;
    end?: string;
  };
  limit?: number;
}
```

### get_event_flow

All events sharing a flow key (flow:<key> tag), chronologically ordered — the full timeline of a named flow (e.g. a release, an incident).

**Parameters:**
```typescript
{
  flowKey: string;
}
```

### who_did_what

Convenience join answering "who did what (to target / in context / within time range)?" over recorded events. Returns actor + action + event tuples; events without a resolvable actor are omitted.

**Parameters:**
```typescript
{
  target?: string;
  context?: string;
  timeRange?: {
    start?: string;
    end?: string;
  };
  limit?: number;
}
```

---

## Reconstructive Memory

### ingest_dialogue

Distill raw dialogue turns into the Cue–Tag–Content associative memory graph (MRAgent-style "memory is reconstructed, not retrieved"). Episodic/semantic/topic layers are also persisted into the live knowledge graph. Multiple calls accumulate.

**Parameters:**
```typescript
{
  turns: Array<{
    id: string;
    speaker?: string;
    text: string;
    timestamp?: string;
  }>;
}
```

### reconstruct_memory

Answer a query via active multi-step traversal of the reconstructive (Cue–Tag–Content) memory graph. Returns accumulated evidence, the step-by-step trajectory, and whether the loop stopped early on a satisfied condition vs. budget.

**Parameters:**
```typescript
{
  query: string;
  maxSteps?: number;
  perStepBudget?: number;
  evidenceTarget?: number;
}
```

### reconstructive_memory_stats

Size statistics of the reconstructive (Cue–Tag–Content) memory graph: cue / tag / content node counts and edge counts.

**Parameters:** none

---

## Relation Consolidation

### analyze_relation_duplicates

Dry-run the three-tier relation janitor. Tier 1 finds trivial relationType spelling variants (WorksAt/works-at/works_at) and redundant bidirectional mirrors. Tier 2 finds semantically equivalent same-pair relations when an embedding provider is configured. The tool only reports and never mutates the graph.

**Parameters:** none

### consolidate_relations

Run relation-duplicate analysis and — when apply=true — merge tier 1+2 duplicate groups (delete variants, create the canonical survivor with summed confirmationCount). apply=false (default) is identical to analyze_relation_duplicates.

**Parameters:**
```typescript
{
  apply?: boolean;
}
```

---

## Agent Reflection

### create_reflection

Persist an agent reflection — a generalized lesson distilled from experience, backed by evidence entities. Deduplicated by evidence hash; scoped to session, project, or global.

**Parameters:**
```typescript
{
  scope: "session" | "project" | "global";
  summary: string;
  evidence: Array<string>;
  generalizationConfidence: number;
  keyInsights?: Array<string>;
  experienceType?: string;
  sourceSessionId?: string;
  sourceProjectId?: string;
  importance?: number;
  agentId?: string;
}
```

### list_reflections

List stored agent reflections, filterable by scope, source session/project, and minimum generalization confidence. Archived reflections are excluded unless includeArchived is set.

**Parameters:**
```typescript
{
  scope?: "session" | "project" | "global";
  sourceSessionId?: string;
  sourceProjectId?: string;
  minConfidence?: number;
  includeArchived?: boolean;
  limit?: number;
}
```

### get_relevant_reflections

Reflections relevant to a session: matches by sourceSessionId, plus evidence overlap with the supplied session entity names. Use at session start to surface applicable past lessons.

**Parameters:**
```typescript
{
  sessionId: string;
  sessionEntityNames?: Array<string>;
  minConfidence?: number;
  limit?: number;
}
```

### archive_reflection

Archive a reflection by id so it no longer appears in default listings or relevance matches (soft delete — the record is retained).

**Parameters:**
```typescript
{
  id: string;
}
```

---

## Reconstructive Memory Persistence

### save_reconstructive_memory

Serialize the in-memory Cue–Tag–Content reconstructive graph to a JSON sidecar next to the storage file (<basename>-reconstructive.json). The CTC graph is process-local; save before shutdown to survive restarts.

**Parameters:** none

### load_reconstructive_memory

Restore the Cue–Tag–Content reconstructive graph from the <basename>-reconstructive.json sidecar written by save_reconstructive_memory, replacing the current in-memory graph. Errors if no sidecar exists.

**Parameters:** none

---

## Common Patterns

### Pattern 1: Create and Connect

```json
// 1. Create entities
{
  "tool": "create_entities",
  "arguments": {
    "entities": [
      { "name": "Alice", "entityType": "person", "observations": ["Engineer"] },
      { "name": "Project_X", "entityType": "project", "observations": ["AI project"] }
    ]
  }
}

// 2. Create relation
{
  "tool": "create_relations",
  "arguments": {
    "relations": [
      { "from": "Alice", "to": "Project_X", "relationType": "works_on" }
    ]
  }
}
```

### Pattern 2: Search and Tag

```json
// 1. Search for entities
{
  "tool": "search_nodes",
  "arguments": {
    "query": "engineer",
    "minImportance": 5
  }
}

// 2. Add tags to results
{
  "tool": "add_tags_to_multiple_entities",
  "arguments": {
    "entityNames": ["Alice", "Bob"],
    "tags": ["senior"]
  }
}
```

### Pattern 3: Find and Merge Duplicates

```json
// 1. Find duplicates
{
  "tool": "find_duplicates",
  "arguments": {
    "threshold": 0.85
  }
}

// 2. Review and merge
{
  "tool": "merge_entities",
  "arguments": {
    "entityNames": ["Alice Smith", "Alice_Smith"],
    "targetName": "Alice Smith"
  }
}
```

---

## Error Handling

A failed call returns one text item and `isError: true`. The text has one of two shapes. A client must test `isError`, not the text, because only the first shape has the `Error:` prefix.

**Shape 1: `Error: <message>`.** The function `handleToolCall` catches each error that a handler throws. The function then returns this shape. The message is the message of the error. The response does not carry the name of the error class.

```typescript
{
  "content": [{
    "type": "text",
    "text": "Error: <message>"
  }],
  "isError": true
}
```

| Cause | Example text |
|---|---|
| The name is not a tool | `Error: Unknown tool: no_such_tool` |
| An argument fails validation | `Error: Invalid entities data` |
| An entity does not exist | `Error: Entity "Missing" not found` |
| A change would create a hierarchy cycle | `Error: Setting parent "A" for entity "B" would create a cycle` |

**Shape 2: `<message>` with no prefix.** Eight handlers return their own text with `isError: true`. The text has no `Error:` prefix.

| Tool | Text |
|---|---|
| `get_entity_versions` | `Entity '<name>' not found` |
| `get_version_chain` | `Entity '<name>' not found` |
| `invalidate_relation` | The message of the error, for example `Relation "<from>" --[<type>]--> "<to>" not found` or `Invalid from`. The handler catches every error, so an invalid argument also has no prefix. |
| `detect_contradictions` | `Entity '<name>' not found` |
| `score_salience` | `Entity '<name>' not found` |
| `set_memory_visibility` | `Entity '<name>' not found — cannot set visibility` |
| `get_procedure` | `Procedure '<id>' not found` |
| `get_procedure_step` | `Step <order> not found in procedure '<id>'` |

An existing name is not an error. The tool `create_entities` skips an entity whose name exists, and it leaves that entity out of the result.
---

## Performance Guidelines

| Operation | Scale | Expected Time |
|-----------|-------|---------------|
| create_entities | 100 | <200ms |
| create_entities | 1000 | <1500ms |
| search_nodes | 500 entities | <100ms |
| search_nodes_ranked | 500 entities | <600ms |
| boolean_search | 500 entities | <150ms |
| fuzzy_search | 500 entities | <200ms |
| find_duplicates | 100 | <300ms |
| find_duplicates | 500 | <1500ms |
| compress_graph | 100 | <400ms |
| export_graph | 1000 entities | <1000ms |

---

## Best Practices

1. **Use Batch Operations**: Always prefer `create_entities` over multiple single entity calls
2. **Filter Early**: Use tags and importance filters to reduce result sets
3. **Choose Right Search**: Basic for simple queries, ranked for relevance, boolean for complex logic
4. **Regular Compression**: Run `find_duplicates` periodically to maintain quality
5. **Validate Imports**: Use `validate_graph` after importing data
6. **Tag Consistently**: Use `add_tag_alias` for normalization
7. **Export Before Major Changes**: Always backup before `compress_graph` or large merges

---

**Total Tools**: 243

## Verification

Generated 2026-10-16 by `repo-tools map`.
Regenerate the generated reports: `npm run docs:deps` · Check: `repo-tools check . --docs=docs/architecture`

The claims below and the generated reports in this directory come from `repo-tools map .`, which reads the whole repository.

| Claim | Value | Source |
|---|---|---|
| totalExports | 105 | repo-tools map (whole repository) |
| unusedExportsCount | 34 | repo-tools map (whole repository) |

**`unusedExportsCount` is not a deletion list.** The count covers exports that have no importer inside this repository.
This package is an MCP server. Protocol dispatch calls the tool handlers, so an import-graph analysis reads them as unused.
Confirm with a second method before you remove anything.
