---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Documentation Index
Status: current
---

# Documentation Index

Index of every document in this repository with its purpose, status, and last
updated date. Agents: use this to decide what to read before coding; humans:
this is the table of contents for [docs/](.).

**Status values:**

- **current** — describes how the project works today; safe to treat as spec.
- **proposed** — a design that is not (yet) implemented as described.
- **historical** — point-in-time analysis, discussion, or snapshot; context only,
  not current specification.

Last-updated dates come from git history and reflect the last content change to
each file. Regenerate them with:

```sh
for f in docs/*.md; do echo "$(git log -1 --format=%ad --date=short -- "$f")  $f"; done
```

## Core documents

| Document | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [architecture-map.md](architecture-map.md) | System overview, directory responsibilities, and mermaid read/write data-flow diagrams — start here for orientation | current | 2026-12-06 |
| [localsetup.md](localsetup.md) | Getting started: Docker or local service setup, test users, default data | current | 2026-05-31 |
| [commands.md](commands.md) | Command reference for build, run, lint, and test scripts | current | 2026-04-25 |
| [build.md](build.md) | Build process overview: pipeline steps from images to minified HTML with CSP | current | 2026-04-25 |
| [how-different.md](how-different.md) | How this project differs from typical web apps (service-worker-first design) | current | 2025-08-31 |
| [static-site-generator.md](static-site-generator.md) | The custom Sass/Handlebars static site generator in detail | current | 2026-10-16 |
| [nanostores.md](nanostores.md) | Data store and data flow architecture (plain JS object persistent nanostores) | current | 2025-08-31 |
| [batch-updates.md](batch-updates.md) | Batch update processing: offline staging, batched commits, conflict resolution | current | 2026-04-04 |
| [data.md](data.md) | Data design points: application/user regions, reusable general data design | current | 2025-08-31 |
| [heartbeat-timer.md](heartbeat-timer.md) | Service worker timer architecture for background reconciliation | current | 2026-04-15 |
| [fe-security.md](fe-security.md) | Front-end security: build-time CSP, trusted types | current | 2026-12-04 |
| [update-architecture.md](update-architecture.md) | Service worker update architecture: versioning, caching layers, waiting-worker detection, prompt lifecycle | current | 2026-12-29 |
| [glossary.md](glossary.md) | Project vocabulary — every jam-build-specific term, with the code or doc that defines it | current | 2026-12-06 |

## Testing and performance

| Document | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [testing-documentation.md](testing-documentation.md) | Testing procedure and detail | current | 2026-09-06 |
| [testing-architecture.md](testing-architecture.md) | Non-obvious test dependencies and the multi-tier testing arrangement | current | 2026-09-06 |
| [browser-testing-doc.md](browser-testing-doc.md) | Multi-browser (Chromium, Firefox, WebKit) testing guide | current | 2025-12-22 |
| [performance-audits.md](performance-audits.md) | Performance auditing with Lighthouse | current | 2025-09-02 |

## Design proposals

| Document | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [trusted-types-bootstrap-design.md](trusted-types-bootstrap-design.md) | Proposed reusable trusted-types bootstrap package | proposed | 2026-12-04 |
| [data-redesign-analysis.md](data-redesign-analysis.md) | Database redesign: pain points and unified/hybrid target design | proposed | 2026-05-31 |

## Historical context

These are point-in-time artifacts. Their conclusions may be outdated or
superseded; use them for background, not as specification.

| Document | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [analysis.md](analysis.md) | Index of analysis artifacts in this repository | historical (index) | 2026-09-03 |
| [backoff-conflict-sentinel-analysis.md](backoff-conflict-sentinel-analysis.md) | Exponential backoff implementation analysis | historical | 2026-04-04 |
| [front-end.md](front-end.md) | Front-end discussion transcript with an LLM (May 2026) | historical | 2026-05-31 |
| [stats.md](stats.md) | Project statistics snapshot | current (refreshed by `npm run stats:update`) | 2026-12-17 |

## Architecture decision records

Why the code is shaped this way — Context / Decision / Consequences for each
load-bearing design choice, with status fields. Read before changing data flow,
caching, or security code.

| ADR | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [decisions/index.md](decisions/index.md) | Decisions index + template for new ADRs | current | 2026-12-06 |
| [decisions/0001-service-worker-first.md](decisions/0001-service-worker-first.md) | SW is the application's center of gravity, not a caching layer | accepted | 2026-12-06 |
| [decisions/0002-stateless-navigation.md](decisions/0002-stateless-navigation.md) | No client-side router; fresh minimal JS per page load | accepted | 2026-12-06 |
| [decisions/0003-persistent-nanostores.md](decisions/0003-persistent-nanostores.md) | Plain proxied-object nanostores over IndexedDB | accepted | 2026-12-06 |
| [decisions/0004-batched-mutations-and-occ.md](decisions/0004-batched-mutations-and-occ.md) | Staged batched commits with OCC + three-way merge | accepted | 2026-12-06 |
| [decisions/0005-heartbeat-timers.md](decisions/0005-heartbeat-timers.md) | Cooperative heartbeat timers for critical SW work | accepted | 2026-12-06 |
| [decisions/0006-generic-data-model.md](decisions/0006-generic-data-model.md) | Generic documents → collections → properties, two tiers | accepted | 2026-12-06 |
| [decisions/0007-build-time-csp-trusted-types.md](decisions/0007-build-time-csp-trusted-types.md) | Build-time CSP; Trusted Types for dynamic HTML | accepted | 2026-12-06 |

## Task recipes

Step-by-step walkthroughs for common change tasks, with exact file lists and
verification steps. Agents should follow these before improvising.

| Recipe | Purpose | Status | Last updated |
| :--- | :--- | :--- | :--- |
| [recipes/index.md](recipes/index.md) | Recipes index | current | 2026-12-06 |
| [recipes/add-a-page.md](recipes/add-a-page.md) | Add a new page (site-data entry, content partials, nav, sitemap) | current | 2026-12-06 |
| [recipes/add-data-fields.md](recipes/add-data-fields.md) | Add application/user data; when schema changes are (and aren't) needed | current | 2026-12-06 |
| [recipes/update-dependencies.md](recipes/update-dependencies.md) | Update or add npm dependencies safely | current | 2026-12-06 |

## Other locations

| Location | Contents |
| :--- | :--- |
| [../CHANGELOG.md](../CHANGELOG.md) | Aggregated release history (repo root), condensed from the notes below, newest first |
| [releases/](releases/) | Per-version release notes (`<version>.md`), newest: 2.17.3, oldest: 2.10.0 |
| [insights/](insights/) | Working notes and deeper-dive analyses (informal, mixed status) |
| [diagrams/](diagrams/) | Mermaid source diagrams for batch updates, conflict resolution, data flow, timer architecture |
| [images/](images/) | Generated diagram images |

## Machine-readable index

A machine-readable summary of this documentation set is available at
[llms.txt](../llms.txt) in the repository root (llmstxt.org convention).