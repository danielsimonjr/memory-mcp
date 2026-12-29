# Standalone tools

Three self-contained utilities. Each directory holds its own `package.json`,
`package-lock.json` and `tsconfig.json`, and builds with npm (not bun).

| Directory | Purpose |
|---|---|
| `chunking-for-files/` | Split a large file into chunks and merge it back, for context-limited editors. |
| `compress-for-context/` | Compress and decompress files with CTON for smaller LLM contexts. |
| `migrate-from-jsonl-to-sqlite/` | Convert the memory store between JSONL and SQLite. Its `scripts/rebuild-native.mjs` rebuilds the native SQLite binding after an install. |

## Building all three

From the repository root:

```bash
bun run tools:install   # npm install in each tools/ directory
bun run tools:build     # tsc build in each tools/ directory
```

Dependabot updates the three directories as separate dependency scopes.

To run one tool, change into its directory and follow its `package.json` scripts.
