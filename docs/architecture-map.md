---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Architecture Map
Status: current
---

# Architecture Map

A single orientation document for agents and humans: what runs where, which
files own which responsibilities, and how data moves through the system. Deep
dives live in the linked docs; this map is the index between them.

## System overview

```mermaid
flowchart LR
    subgraph Build["Build time (src/build/)"]
        SD[data/site-data.json + partials] --> TPL[templates step]
        CFG[src/build/settings.js] --> TPL
        TPL --> DIST[dist/ static output]
    end

    subgraph Browser["Browser (runtime)"]
        PAGE[Page scripts main/] --> STORES[Nanostores stores.js]
        STORES <--> IDB[(IndexedDB)]
        PAGE -->|BroadcastChannel| SWREG[Service worker sw.reg.js]
        SWREG --> SWDATA[sw.data.js staging + batching]
        SWDATA <--> IDB
        TIMER[sw.timer.js heartbeat] --> SWDATA
    end

    subgraph Server["Data service (src/application/server/)"]
        API[/api/data/app + /api/data/user/] --> METHODS[data/methods.js]
        METHODS --> DB[(MariaDB application_* user_* tables)]
    end

    DIST -->|served, precached by SW| PAGE
    SWDATA -->|batched commits with OCC versions| API
    AUTHZ[Authorizer auth service :9010] -.->|RBAC tokens| API
```

Key property: **the page never talks to the API directly for data mutations.**
All writes are staged in IndexedDB by the service worker and committed in
batches, which is what makes offline-first and OCC work. See
[batch-updates.md](batch-updates.md).

## Directory responsibilities

### Build pipeline — `src/build/`

One file per step, orchestrated by [index.js](../src/build/index.js), configured
by [settings.js](../src/build/settings.js), driven by the `nbs` runner via
[build.js](../build.js) at the repo root.

| File | Step / responsibility |
| :--- | :--- |
| `images.js` | Responsive image generation + metadata for preload tags; updates in-memory site-data |
| `styles.js` | Sass compilation from `src/application/client/styles/` |
| `scripts.js` | Client JS bundling/minification (Rollup) |
| `assets.js` | robots.txt, sitemap.xml, web manifest, browser config |
| `revision.js` | 10-char hex hash revisioning of asset filenames |
| `templates.js` | HTML generation from site-data + Handlebars partials; registers page/content/inline-CSS partials |
| `sw.js` | Service worker + satellite file generation |
| `html.js` | Final HTML minification and CSP policy generation |
| `jsonld.js`, `jsonld-validate.js` | Structured data output and validation (`npm run jsonld:validate`) |

Pipeline order (see [build.md](build.md)): images → styles → scripts → assets →
asset revisions → templates → page revisions → service worker → html.

### Client — `src/application/client/scripts/`

| Area | Files | Responsibility |
| :--- | :--- | :--- |
| `main/` | `app.js`, `index.js` | Per-page application bootstrap; stateless navigation model |
| | `stores.js` | Persistent nanostores (proxied objects over IndexedDB); `createStore`, `updateStore`, mutation queueing (`queueMutation`), change events (`storeEvents`, `onChange`) |
| | `data.js`, `seed.js`, `request.js` | Data access helpers, request seed in localStorage, page data updates |
| | `login.js`, `user.js` | Auth flow; sessionStorage user profile |
| | `pages/` | Optional per-page modules for pages that need app state |
| | `heartbeat.js` | Page-side heartbeat coordination with the SW timer |
| `sw/` | `sw.reg.js`, `sw.custom.js` | Service worker registration and custom SW entry |
| | `sw.data.js` | The data core: `refreshData`, `upsertData`, `deleteData`, `batchUpdate` / `processBatchUpdates`, request queue replay, `versionConflict` (three-way merge) |
| | `sw.data.source.js`, `sw.data.helpers.js`, `sw.data.constants.js`, `sw.data.conflicts.js` | DB install/source, helpers, constants, conflict handling |
| | `sw.timer.js` | Heartbeat timer driving background reconciliation when idle/navigating/closing |
| `inline/` | — | Scripts inlined into HTML at build time (incl. trusted-types bootstrap) |
| `utils/` | `browser.js`, `constants.js`, `javascript.js`, `storeType.js` | Shared vanilla-JS utilities; prefer these over new deps |

### Server — `src/application/server/`

| Path | Responsibility |
| :--- | :--- |
| `index.js` | Express entry point (port 5000 in dev); serves built app + mounts API at `/api` |
| `api/index.js` | API sub-application; versioned routers under `api/<version>/` |
| `api/1.0.0/data/index.js` | Data routes: `/app/:document/:collection` etc. (admin-gated via `authAdmin`) and `/user/...` (via `authUser`) |
| `api/1.0.0/data/methods.js` | Stored-procedure calls, input validation (`transformAndValidateInput`), OCC version handling |
| `api/1.0.0/auth.js`, `metrics.js` | Auth middleware glue; metrics endpoints |

### Data — `data/` and `data/database/`

| Path | Responsibility |
| :--- | :--- |
| `site-data.json` | Build directives + page definitions + site metadata (single source for nav, sitemap, templates) |
| `partials/page/*.hbs` | Page layout templates (`main-banner`, `nav-links`, prompts...) |
| `partials/content/<file>/*.hbs` | Per-page content sections; registered as `<file>-<section>` partials |
| `database/002..004-*.sql` | Generic schema: documents → collections → properties (JSON), in `application_*` and `user_*` tiers; applied by test setup / docker, no migration runner |

## Data flow: reads

```mermaid
sequenceDiagram
    participant UI as Page UI
    participant ST as stores.js (nanostores)
    participant IDB as IndexedDB
    participant SW as Service worker (sw.data.js)
    participant API as /api/data/*

    UI->>ST: read store[storeType][doc][col]
    ST->>IDB: load entry (scope, doc, col)
    Note over ST,IDB: Network-first with local fallback:<br/>fresh data requested via SW
    ST->>SW: refreshData request (BroadcastChannel)
    SW->>API: GET /api/data/app|user/:document/:collection
    API-->>SW: properties + document_version
    SW->>IDB: write updated entry
    SW-->>ST: broadcast 'database-data-update'
    ST->>UI: storeEvents change listeners fire
```

## Data flow: writes (batched, OCC)

```mermaid
sequenceDiagram
    participant UI as Page UI
    participant ST as stores.js
    participant IDB as IndexedDB (staging)
    participant SW as Service worker
    participant API as /api/data/*
    participant DB as MariaDB

    UI->>ST: mutate proxied store object
    ST->>IDB: stage mutation locally
    ST->>SW: queueMutation (batch request)
    Note over SW: Commit triggers: user idle,<br/>navigation, page close, logout,<br/>or heartbeat timer
    SW->>API: batched PUT/POST with document_version
    API->>DB: stored procedure write (version check)
    alt version matches
        DB-->>API: ok (new version)
        API-->>SW: success + updated version
        SW->>IDB: reconcile staged entries
    else conflict (stale version)
        API-->>SW: 409-style conflict signal
        SW->>SW: three-way merge favoring latest local changes
        SW->>API: retry resolved batch
    end
    SW-->>ST: broadcast update; UI re-renders
```

Detailed sequence variants and conflict-resolution diagrams live in
[diagrams/](diagrams/) (`.mermaid` sources): `data-flow-sequence-diagram-*`,
`batch-update-sequence-diagram-*`, `conflict-resolution-diagram-*`,
`timer-architecture-diagram`.

## Where to go next

| Question | Doc |
| :--- | :--- |
| Why service-worker-first? | [how-different.md](how-different.md) |
| How does the SSG work? | [static-site-generator.md](static-site-generator.md), [build.md](build.md) |
| Store internals and events | [nanostores.md](nanostores.md) |
| Batching, commits, conflicts | [batch-updates.md](batch-updates.md) |
| Background reconciliation timing | [heartbeat-timer.md](heartbeat-timer.md) |
| CSP and trusted types | [fe-security.md](fe-security.md) |
| Data model design points | [data.md](data.md) |
| Common change tasks | [recipes/index.md](recipes/index.md) |