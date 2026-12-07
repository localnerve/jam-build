# 0004 — Batched mutations with OCC and three-way merge

- Status: accepted
- Date: initial design through 2.9.x; asynchronous conflict retry + backoff landed in 2.10.0; reaffirmed through 2.15.0

## Context

Offline-first multi-user editing means the client mutates data without a server
round-trip per change, while other users may be editing the same documents.
Naive approaches fail: per-change API calls are chatty and break offline; simple
last-write-wins loses user work; synchronous conflict retry chains can storm the
API under repeated conflicts.

## Decision

All client mutations stage in IndexedDB (via the nanostore proxies, ADR 0003) and
are committed to the API by the service worker in batches:

1. Mutations are queued (`queueMutation` → `may-update` snapshots a pre-mutation
   **base** for later merge; `batch-update` records go to the batch store).
2. A collection window timer (extending with each new mutation) consolidates
   records — grouping by `storeType:document:collection`, delete-over-put
   precedence, oldest-to-newest ordering — then commits as POST/DELETE calls.
3. The API enforces optimistic concurrency control via `document_version`; a
   stale version yields a 409-style conflict signal.
4. Conflicts are resolved in the SW with a **three-way merge** (base + remote +
   local, favoring latest local changes). Since 2.10.0 the retry path is fully
   asynchronous: first conflict retries immediately; repeat conflicts use
   exponential backoff with jitter, guarded by in-memory conflict sentinels and an
   `AffiliatedLock` so re-entrant invocations coordinate safely with ongoing local
   edits.

## Consequences

**Easier:** offline editing works by construction; API chatter is minimized;
multi-user conflicts resolve automatically without user-visible data loss; retry
storms are prevented.

**Harder:** the commit path is one of the most complex parts of the codebase —
batch consolidation, version stores, conflict store, sentinels, and locks must all
be understood before modifying it. Debugging requires tracing across page/SW/DB
boundaries.

**Do not:** add write paths that skip staging/batching (direct `fetch` from page
scripts), bypass the version check server-side, or replace three-way merge with
last-write-wins "to simplify."

## Links

- Deep dive: [batch-updates.md](../batch-updates.md) (process flow, consolidation rules, conflict sequence diagrams in `docs/diagrams/`)
- Code: `src/application/client/scripts/sw/sw.data.js` (`batchUpdate`, `processBatchUpdates`, `versionConflict`), `sw.data.conflicts.js`; server `api/1.0.0/data/methods.js`
- Related ADRs: 0001 (SW-first), 0003 (nanostores), 0005 (heartbeat timers drive commit triggers)