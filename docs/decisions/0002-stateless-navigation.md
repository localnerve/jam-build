# 0002 — Stateless navigation: no client-side router

- Status: accepted
- Date: 2025-08-31 (initial design); reaffirmed through 2.15.0

## Context

SPA frameworks keep application state in memory and intercept navigation with a
client-side router, which requires component lifecycle management and store
synchronization across navigations. jam-build is deliberately an MPA: it wants to
show that a multi-page app can be offline-first and reactive without any of that
machinery, using only the platform (cache + IndexedDB + SW).

## Decision

Each navigation starts the JavaScript application from scratch. There is no
client-side router and no in-memory state carried across pages: the main thread
runs minimal, file-cached code fresh on every page load, and all required state
is drawn from persistent storage — IndexedDB for data, a localStorage "request
seed" for the page's documents/collections, sessionStorage for the logged-in
user profile. Pages that genuinely need app state load an optional page module
(`src/application/client/scripts/main/pages/`).

## Consequences

**Easier:** no router/store lifecycle code to maintain or explain; every page is
independently cacheable and precacheable by the SW; memory leaks across pages are
impossible by construction.

**Harder:** no instant client-side transitions between pages (navigation renders
from cache instead); any state a page needs must be persisted first — writing
"temporary" in-memory cross-page state is not possible by design.

**Do not:** add a router, hoist state into globals expected to survive navigation,
or assume module-level variables persist between pages.

## Links

- Deep dive: [how-different.md](../how-different.md) (State Management and Navigation), [nanostores.md](../nanostores.md)
- Code: `src/application/client/scripts/main/` (`app.js`, `seed.js`, `pages/`)
- Related ADRs: 0001 (SW-first), 0003 (persistent nanostores)