# TODO — memory-mcp

Open work for this repo. Landed changes are described in [`CHANGELOG.md`](CHANGELOG.md); this file
holds only what is still outstanding.

## Open

- [x] **Release 14.1.1: memoryjs 6.2.0.** Raise the dependency to `^6.2.0`, rebuild the bundle, the architecture reports and `sbom.json`, and run the gates. Done: version 14.1.1 set; release gate green, 1738 passed, 4 skipped
- [x] **Release 14.1.0: create_entities and create_relations refuse client-sent system fields (PR 274).** Bump the version in `package.json` and `.claude-plugin/plugin.json`, `CLAUDE.md`, the bundle, the architecture reports and `sbom.json`. Date the CHANGELOG section. Run the gates. Done: version 14.1.0 set; gates green, 1738 passed, 4 skipped

- [x] **Reject system fields in `create_entities` and `create_relations`.** The tools store `id`, `version`, `isLatest`, `supersededBy`, `lifecycleStatus`, `createdAt`, `lastModified`, `contentHash`, `parentEntityName` and `rootEntityName` of an entity, and `createdAt` and `lastModified` of a relation, as a client sends them. Refuse them with an error that names each field. Keep `weight`, `confidence` and `metadata` on a relation. Update API.md and the CHANGELOG.

- [x] **Release 14.0.1: closeAsync on shutdown (PR 270).** Bump the version in `package.json` and `.claude-plugin/plugin.json`, the bundle and `sbom.json`. Date the CHANGELOG section. Run the gates. Done: version 14.0.1 set; gates green, 1721 passed, 4 skipped, 0 failed.

- [x] **Close the memoryjs context with `closeAsync()` at shutdown.** `closeContext` waits for
      `flushAudits()` and then calls the synchronous `close()`. memoryjs 6.1.0 adds `closeAsync()`,
      which also waits for the other pending writes. Raise the dependency to `^6.1.0`, use
      `closeAsync()` inside the same time limit, and fall back to `close()` when the time limit ends.
      Keep the order drain, server close, context close. Rebuild the committed bundle. Done: memoryjs `^6.1.0`; `closeContext` uses `closeAsync()`; `shutdownSequence` pins the order.

- [x] **Upgrade `@danielsimonjr/memoryjs` from `^5.3.1` to `^6.0.0`.** Version 6 widens the governance
      policy to batches, transactions, adapters, agent managers, exports and imports. It also changes
      behaviour that a client can see: an export of a restricted entity, and a create call that holds
      one name twice, now fail. Audit every call site, keep the bundle equal to a fresh build, and
      release as a major version. Landed as 14.0.0.

- [x] **Add a `retrieve_context` tool for budgeted context retrieval.** memoryjs has
      `retrieveForContext` with `maxSlots`, `composeHops` and `summarizeExcluded`; no tool exposes it.
      Phase 1: the tool. `summarizeExcluded: true` is refused, because memoryjs wires no summarizer.

- [x] **The publish workflow could only fail: it is removed, and the package is published from the
      maintainer's own machine.** `.github/workflows/publish.yml` ran on every pushed `v*` tag and
      stopped in its first step, because the repository holds no `NPM` secret. It was red on `v12.9.1`,
      `v12.10.0` and `v13.0.0`. A local publish is guarded by `bun run check:release` (tag equals
      `package.json` version, no name holds the version yet), `bun run release:gate` and
      `prepublishOnly`. The one release procedure is the section "Publishing to npm" in `CLAUDE.md`.
      A local publish has no provenance attestation.

- [x] **`multi-agent-tools.test.ts` teardown races the manager — `main` went RED on a
      DOCS-ONLY commit.** Run 34119539526, leg `ci (ubuntu-latest, 22.x)`:
      `ENOTEMPTY: directory not empty, rmdir '/tmp/multi-agent-tools-O4eK3p'`. 36 of 37 files
      passed.

      **Not caused by the vitest 5 merge**, which is the obvious suspect: `cb73d5db` (the
      merge) went green, `e4bf9b62` (docs) green, `cccae138` (docs) RED — identical test code.
      3/3 green locally in isolation, so it only fails under full-suite contention.

      Root cause is in the test, and it is the same defect as the others found tonight:
      `afterEach` waits **50 ms of wall-clock** — *"allow pending async writes to settle"* —
      then removes the temp dir. The background consolidation writer is still going under
      load, so `fs.rm` races it. `ManagerContext` exposes an **idempotent `close()`** whose own
      doc example is `try { ... } finally { ctx.close(); }` — the test never calls it. Await
      the real signal instead of guessing at a duration.


- [x] **vitest 4 -> 5 blocked: `@vitest/coverage-v8` 5 breaks the coverage step.**
      **RESOLVED 2026-09-07 by landing both halves together (#172)** — heading kept verbatim
      so the closed item stays findable by the words it was filed under.
      Not a broken package: vitest 5 changed the core/provider contract, so
      `onAfterSuiteRun({ coverage })` expects a FILENAME the provider wrote, while coverage-v8
      v4 passes the raw V8 object inline. #172 and #174 were two halves of one bump, each red
      for the other's absence. Verified locally before pushing: the suite completes at 85.97%
      lines. #174 closed as superseded. Same fix landed in deepthinking-mcp #309.


- [x] **Decide which lockfile is authoritative — `bun.lock` or the root `package-lock.json`.**
  **Resolved 2026-09-05:** deleted the root `package-lock.json`; `bun.lock` is the single source of
  truth for the root package (matches CI `bun install --frozen-lockfile` and Dependabot's npm
  range-only updates). `tools/*` keep their own `package-lock.json` files. Root `/package-lock.json`
  is gitignored so it cannot reappear by accident.

- [x] **Decide the fate of `@danielsimonjr/enhanced-memory-mcp`** (raised 2026-09-03). It was
      updated 0.7.0 -> 12.8.3 so consumers of the legacy name stop receiving a ten-month-old
      build, which leaves **two names shipping identical code**. Either accept the standing
      obligation to publish this package twice on every release, or run a one-time
      `npm deprecate` on the legacy name pointing at `@danielsimonjr/memory-mcp` and end it.
      `npm deprecate` is outward-facing -> the owner's call. Until decided, **a release that
      publishes only `memory-mcp` re-creates the staleness this fixed.** DONE 2026-12-09: `npm deprecate` on every version of the legacy name, message "Renamed: install @danielsimonjr/memory-mcp instead. This name receives no further releases." (read back on 0.7.0 and 13.2.0). The release procedure in CLAUDE.md publishes one name.

- [ ] **Automate `bun.lock` on Dependabot PRs — this is now costing real time every cycle.**
      Carried forward from the lockfile-authority item resolved 2026-09-05: deleting the root
      `package-lock.json` settled WHICH lock is authoritative, but not who maintains it.
      Dependabot moves `package.json` and never touches `bun.lock`, so CI's
      `bun install --frozen-lockfile` fails on plumbing rather than on the bump.
      **Measured 2026-09-07: all 16 open Dependabot PRs across memory-mcp, deepthinking-mcp and
      math-mcp were red for exactly this, and every one needed the lock regenerated by hand.**
      That is the second time the whole backlog has been cleared this way (the first was
      2026-08-28). A step repeated 16 times in one morning is automation, not a chore.
      **Third data point, 2026-09-15 (memoryjs 4.2.0 uptake):** the manifest already declared
      `^4.0.0`, so 4.2.0 was in range — but `bun.lock` still pinned 4.0.0 and that is what
      installed. A satisfied semver range is not an uptake; the lock decides. The bump needed a
      hand-run `bun install` here too, which is the same missing automation seen from the other
      side: the lock does not move on its own whether Dependabot or a human moves the manifest.

- [x] **Confirm the nightly `schedule` on `typescript.yml` actually fires.** — **VERIFIED
  2026-08-29**: first scheduled run fired at 07:05:39Z, conclusion `success`, event `schedule`.
  The gap is closed by behaviour, not by syntax; the trigger validating was never the same as the
  trigger running. Added 2026-08-28 at 07:00 UTC to cover auto-merged Dependabot commits, which
  GitHub's recursion guard leaves with no `on: push` run. `bc341764` itself stays permanently
  ungauged — it predates the `workflow_dispatch` trigger, so no workflow can be run against it.

- [x] **`overrides.better-sqlite3` pinned `^12.11.1` while memoryjs 4.2.0 required `^13.0.3`.**
      Filed and ticked in one pass: **found during the 4.2.0 uptake**, not planned work. The
      override existed to guarantee a prebuild instead of a from-source MSVC compile, and had
      inverted into pinning the library's own dependency a major behind. Raised to `^13.0.3`.

- [x] **`stop_consolidation` answered "stopped" with a write still in flight.**
      **Found during the 4.2.0 uptake.** `ConsolidationScheduler.start()` fires a cycle
      immediately rather than waiting out its hour-long default interval, and `stop()` cannot
      cancel a cycle already running. Any caller acting on that answer raced the write. The
      handler now awaits `initialCyclePromise`; cycle-error count across the suite went 2 -> 0.

- [x] **`CHANGELOG.md` carried two separate `## [Unreleased]` headings**, split by a dated
      section, so "unreleased" named two different change sets. **Found during the uptake** while
      converting the heading into a released `[12.9.0]`.

- [x] **Doc hygiene: personal-name attributions and hand-maintained version/date stamps across
      `docs/**` and the root `*.md`.** 34 files, 69 lines, in two sweeps. **Directed in review and
      completed before the file-open-first process correction arrived**, so it is recorded ticked
      rather than retro-filed as open — an item that was never open cannot be completed, and
      back-dating one to move a counter is worse than the original miss.

- [x] **Two scope misses in my own sweep, recorded because an unwritten process miss repeats.**
      The first pass grepped `Maintained By` case-sensitively and missed `Maintained by` in
      `OVERVIEW.md`; it also matched `Document Version` and `Last Updated` but not a bare
      `**Version**:` header, leaving 23 files stamped. Both were caught by spot-checking the
      result rather than by review. The lesson is to match the pattern, not the strings already
      seen.

- [ ] **Decide the fate of the `README.md` "Developer" credit** (raised 2026-09-15). The
      `### Developer` section names a person. Repos are products written for a general reader, and
      the narrow exceptions are LICENSE and copyright lines, `package.json` author fields, git
      commit authorship, and the org name in URLs and package names — a README credits section is
      none of those. But it is the project's own authorship credit rather than a maintainer
      footer, and removing it is an owner decision, not a side effect of a stamp sweep. Left in
      place pending that call.

## Five-axis assessment — 2026-08-28

Per the workspace standing mandate, recorded so a later reader can see what was looked at and what
was deliberately left.

| Axis | Assessed | Left |
|---|---|---|
| Speed | not touched this pass | — |
| Stability | CI matrix (ubuntu/windows × Node 22/24) green on `main` | — |
| Reliability | **fixed** — `main` could carry an auto-merged commit with no CI run at all; nightly `schedule` + `workflow_dispatch` added | `bc341764` itself stays ungauged; it predates the dispatch trigger and cannot be backfilled |
| Security | **fixed** — `typescript.yml` now pins `permissions: contents: read` rather than inheriting the repo default (`read` today, but a repo-level setting that can widen silently). Advisory audit clean via temp-generated lock | — |
| Maintainability | **fixed** — root `package-lock.json` removed; `bun.lock` is sole root lockfile | tools/* remain npm-locked by design |
