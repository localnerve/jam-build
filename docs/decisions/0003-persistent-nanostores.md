# 0003 — Plain proxied-object nanostores over IndexedDB

- Status: accepted
- Date: 2025-08-30 (initial design); reaffirmed through 2.15.0

## Context

The client needs reactive, persistent state without a framework or state library
(the project's minimal-dependency policy). Redux-style stores would require
action/reducer boilerplate and in-memory-only state; a database-only approach
would lose reactivity. The store must also feed the SW batching pipeline (ADR 0004)
and survive page reloads, browser sessions, and SW lifecycle events.

## Decision

Application state lives in "persistent nanostores": plain JavaScript objects
wrapped in `Proxy` handlers (`createHandler` in `main/stores.js`), backed by
IndexedDB. Direct property assignment (`store.userStore.home.state.p = v`)
triggers persistence, SW batch sync, and subscriber notifications — no action
creators, no reducers, no dispatch. Store structures can be created reactively on
access (`buildNewDocumentIfRequired`).

## Consequences

**Easier:** ergonomic data access that reads like plain objects; automatic
persistence and reactivity with zero library code; mutations are naturally
intercepted for batching because every write flows through the proxy handler.

**Harder:** implicit side effects on assignment can surprise developers coming
from explicit-dispatch frameworks; deep object graphs need care (the proxy
handler tracks paths); debugging requires understanding `onChange`/`storeEvents`
wiring rather than stepping through reducers.

**Do not:** mutate underlying data by bypassing the proxies (e.g., writing raw to
IndexedDB from page code), or add a state-management library "for consistency" —
the proxy pattern is the point.

## Links

- Deep dive: [nanostores.md](../nanostores.md)
- Code: `src/application/client/scripts/main/stores.js` (`createStore`, `updateStore`, `queueMutation`, `onChange`, `storeEvents`)
- Related ADRs: 0002 (stateless navigation), 0004 (batched mutations + OCC)