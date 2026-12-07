---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Glossary of Project Terms
Status: current
---

# Glossary of Project Terms

Vocabulary as jam-build uses it. Every entry points at the code or document that
is authoritative for that term — when this glossary and the code disagree, the
code wins; fix the glossary.

Terms marked *(general)* are standard web/platform terms included because this
project uses them in a specific way. Everything else is jam-build-specific.

Agents: read the [architecture map](architecture-map.md) for structure and the
[decision records](decisions/index.md) for rationale; use this file to decode
names you meet in code, docs, or issues.

## Project and architecture

- **Jam-build** — this repository: an offline-first, service-worker-centric
  fullstack reference application (JAMstack MPA) with batched data mutations,
  multi-user OCC, and RBAC authz. See [README](../README.md).
- **JAM / JAMstack** *(general)* — JavaScript, APIs, Markup: a pre-built static
  front end plus remote APIs, no server-rendered pages. Here the "Markup" half is
  produced by the custom SSG and served from the service worker cache.
- **MPA (multi-page application)** — every navigation loads a fresh document;
  there is no client-side router. See [ADR 0002](decisions/0002-stateless-navigation.md).
- **PWA** *(general)* — installable, offline-capable progressive web app.
  jam-build is positioned as a starting point for one.
- **Service-worker-first (SW-centric)** — the service worker is the application's
  center of gravity: it serves pages, holds the data layer, and commits writes.
  Not "a caching layer in front of the app". See [ADR 0001](decisions/0001-service-worker-first.md).
- **Stateless navigation** — each page load runs only the minimal JS that page
  needs; no long-lived client application state survives navigation. All durable
  state lives in IndexedDB.
- **Page module** — optional per-page JavaScript under
  [`scripts/main/pages/`](../src/application/client/scripts/main/pages/) loaded
  only by the page that needs it (currently `home.js`).
- **Inline scripts / inline styles** — small per-page JS and Sass compiled at
  build time from [`scripts/inline/`](../src/application/client/scripts/inline/)
  and [`styles/inline/`](../src/application/client/styles/inline/) instead of the
  main bundles.
- **Minimal dependencies / "no magic"** — a project constraint, not an accident:
  vanilla JS client, few packages, explicit build steps. See [AGENTS.md](../AGENTS.md).

## Build and static site generation

- **SSG (static site generator)** — the custom pipeline in [`src/build/`](../src/build/)
  that turns `data/` + Sass/Handlebars sources into `dist/`. Detailed in
  [static-site-generator.md](static-site-generator.md).
- **nbs / node-build-stream** *(external)* — the task runner and stream library
  the build is written against: `series()` for ordered schedules,
  `pipeline(src(), through(), dest())` for file passes. See [build.md](build.md).
- **Stage** — one named step of the build series, wrapped by the `stage(name, run)`
  helper in [`src/build/index.js`](../src/build/index.js) that logs `→ name` /
  `✓ name`. Current stages: prepare, copy images, images, styles, scripts, assets,
  rev: assets, rev: midlevel, html templates, rev: pages, service worker, minify
  html, audit.
- **Thunk (build schedule)** — a zero-arg function wrapping a sequence factory
  (`() => getImageSequence(...)`) so the pipeline starts only when the series
  reaches that slot instead of at import time.
- **site-data.json** — [`data/site-data.json`](../data/site-data.json): build
  directives plus page, nav, image, and site metadata. Loaded once per build,
  cached in memory, and extended by image-processing metadata.
- **Page (site-data sense)** — an entry under `pages` in site-data.json with
  `title`, `type`, `name`, `route`, `label`, `template`, `file`, `sitemap`,
  `order`. Pages are also the unit of navigation and of document naming in data.
- **Nav page** — a page whose `"type": "nav"`; navigation is built by iterating
  `siteData.pages` in JSON key order and filtering on that type.
- **Page template (page partial)** — a layout fragment at
  [`data/partials/page/<template>.hbs`](../data/partials/page/); a page entry
  selects one with its `template` value (e.g. `main-banner`).
- **Content partial** — a page-body fragment under
  [`data/partials/content/<file>/`](../data/partials/content/). Each file is
  registered as the Handlebars partial `<folder>-<filename>`, e.g.
  `home/section-0.hbs` → `home-section-0`. Name sections with numeric suffixes to
  keep render order explicit. See [recipes/add-a-page.md](recipes/add-a-page.md).
- **Revisioning / fingerprinting** — renaming an asset to include a 10-hex-char
  SHA-256 content hash (`logo-a1b2c3d4e5.svg`) for cache busting. Production only;
  dev builds keep stable filenames. Implemented in
  [`src/build/revision.js`](../src/build/revision.js).
- **Mid-level asset** — an asset that *references* other revisioned assets and so
  must be rewritten before it is hashed: all `.css` files plus `site.webmanifest`
  and `browserconfig.xml`. Handled by the `rev: midlevel` stage.
- **rev-manifest.json** — `dist/rev-manifest.json`, the original→fingerprinted map
  merged across revision stages; the Rollup JS manifest (`rollup-manifest.json`)
  is folded in during `rev: pages`.
- **dist/** — build output directory (gitignored; never hand-edit or commit).
- **`--dump` / dump/** — inspection mode: writes `site-data.json`,
  `build-settings.json`, and `jsonld.json` from the build, plus
  `render-templates.json` and `hb-partials.json` from template compilation, into
  gitignored `dump/`.

## Data model

The schema is deliberately generic — three levels repeated per data domain. See
[ADR 0006](decisions/0006-generic-data-model.md) and [data.md](data.md).

- **Document** — a named object category (one row in `*_documents`). jam-build
  maps pages to documents, but any name works.
- **Collection** — an unordered set of properties inside a document; maps to a
  plain JavaScript object and may be empty.
- **Property** — a single name/value pair inside a collection. Values are
  JSON-compliant (no relational types beyond JSON).
- **Data domain / tier** — the two parallel structures: **application** data
  (`application_*` tables, `app` storeType) and **user** data (`user_*` tables,
  `user` storeType). Each has its own tables, DB user, connection pool, and
  security context. Some docs loosely call these "regions". DDL lives in
  [`data/database/`](../data/database/).
- **Scope** — the second half of a storeType: `public` for application data,
  `<userid-hash>` for one user's private data. Scopes are how multi-user
  isolation is expressed.
- **storeType** — an opaque `store:scope` string that keys a document path, e.g.
  `app:public` or `user:<hash>`. Built by `makeStoreType()` in
  [`utils/storeType.js`](../src/application/client/scripts/utils/storeType.js).
- **Keypath** — the array addressing one value: `[storeType, document, collection, property]`.
- **Request seed** — a persistent per-page record (localStorage) of which
  documents and collections to request, keeping the local copy consistent across
  loads. See [`main/seed.js`](../src/application/client/scripts/main/seed.js).

## Client state and synchronization

- **Persistent nanostore** — a plain proxied JavaScript object backed by IndexedDB
  that emits change events and routes mutations through the service worker. No
  store library is used; see [nanostores.md](nanostores.md) and
  [ADR 0003](decisions/0003-persistent-nanostores.md).
- **IndexedDB stores** — one database, `jam_build`. Main stores are named
  `<store>_documents_<schemaVersion>` (so `app_documents_1`, `user_documents_1`),
  alongside `version`, `conflict`, and `batch` stores created in the SW's upgrade
  handler ([`sw.data.source.js`](../src/application/client/scripts/sw/sw.data.source.js)).
- **Staged mutation** — a write applied locally first and queued; pages never call
  the data API directly. A main-thread queue dedupes rapid changes before they
  reach the service worker.
- **Batch / batched commit** — the SW collects staged mutations into a batch and
  commits it to the API when triggered (user inactive, navigation, page close,
  logout) or once the collection window elapses (`batchCollectionWindow`, 12s).
  See [batch-updates.md](batch-updates.md) and
  [ADR 0004](decisions/0004-batched-mutations-and-occ.md).
- **Reconciliation** — syncing local staged state against remote state after a
  commit or when connectivity returns.
- **Stale-while-revalidate** *(general)* — pages are served immediately from the
  SW cache and refreshed in the background.
- **Update prompt** — the UI flow that asks the user to adopt a new service worker
  / app version (`main/prompts.js` plus the `prompt-*` page partials).

## Concurrency and conflicts

- **OCC (optimistic concurrency control)** *(general)* — writers declare the
  version they read; the server rejects writes based on stale versions instead of
  taking locks. Conflicts are resolved client-side in the SW.
- **document_version** — per-document version counter incremented on write; the
  value OCC compares against.
- **Conflict** — a commit whose base version no longer matches the server's.
  Conflicted values are parked in the `conflict` store for retry.
- **Three-way merge** — the automatic conflict resolution strategy, favoring the
  latest local changes. See [batch-updates.md](batch-updates.md).
- **Conflict sentinel** — a marker on a document/collection recording that an
  unresolved conflict exists, so retries and refreshes do not clobber it
  (`isConflictSentinel` / `setConflictSentinel` in
  [`sw.data.conflicts.js`](../src/application/client/scripts/sw/sw.data.conflicts.js)).
- **Exponential backoff** — retry pacing for conflicted commits: base delay
  `conflictBackoffBase` (100ms) doubling per attempt, capped at
  `conflictBackoffMax` (8000ms), up to `conflictMaxRetries` (7) attempts.
  Constants in [`utils/constants.js`](../src/application/client/scripts/utils/constants.js).

## Timers and lifecycle

- **Heartbeat** — a periodic message from the main thread to the service worker
  proving the page is alive and active; it is what makes SW-side timing trustworthy.
- **Heartbeat timer / service timer** — an SW-side countdown validated against
  heartbeats rather than a bare `setTimeout`, which browsers may never fire. See
  [heartbeat-timer.md](heartbeat-timer.md) and
  [ADR 0005](decisions/0005-heartbeat-timers.md).
- **maxInactive** — inactivity threshold after which a heartbeat-driven timer
  stops early (unless `ignoreInactivity` is set).
- **nominalTimerInterval** — default 500ms resolution for heartbeat checks.

## Security and authorization

- **CSP (Content Security Policy)** *(general)* — the page policy, declared as a
  `<meta http-equiv="Content-Security-Policy">` tag in
  [`data/partials/page/header.hbs`](../data/partials/page/header.hbs) and finalized
  during production builds by `src/build/html.js` (Trusted Types directive plus
  sha256 hashes of inline scripts/styles); the meta content is stripped in dev.
  See [fe-security.md](fe-security.md) and
  [ADR 0007](decisions/0007-build-time-csp-trusted-types.md).
- **Trusted Types** *(general)* — browser API that forces dynamically generated
  HTML through named policies; bootstrapped in
  [`scripts/inline/trusted-types.js`](../src/application/client/scripts/inline/trusted-types.js).
- **RBAC / roles** — two data-tier roles: `user` and `admin`. Application-data
  writes require `admin`; user-data routes require an authenticated `user`.
- **Authorizer (authz) service** — the external authentication/authorization
  service, running on port 9010 in local development. See [localsetup.md](localsetup.md).
- **Data service API** — the Express API in [`src/application/server/`](../src/application/server/),
  mounted at `/api`, with data routes `/api/data/app|user/:document(/:collection)`
  versioned under `1.0.0` and selected by the `X-Api-Version` header.

## Services and environments

- **Data service** — the app's own Express server (port 5000 in local development)
  serving both static files and `/api`.
- **MariaDB** — the relational store behind the data service; schema and stored
  procedures in [`data/database/`](../data/database/).
- **testcontainers** *(external)* — how [`src/test/services.js`](../src/test/services.js)
  starts MariaDB, the authorizer, and the app container for `npm test`. See
  [testing-architecture.md](testing-architecture.md).

## Related reading

- [Documentation index](index.md) — every document with status and freshness.
- [Architecture map](architecture-map.md) — where each responsibility lives.
- [Decisions index](decisions/index.md) — why the design is shaped this way.