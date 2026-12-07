---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Decisions Index
Status: current
---

# Architecture Decision Records (ADRs)

Concise records of the load-bearing design decisions in jam-build. Each ADR
captures Context / Decision / Consequences so agents and humans understand *why*
the code is shaped this way — and avoid "helpfully" reverting deliberate choices.

**Status values:** `accepted` (in force), `superseded by NNNN` (replaced),
`proposed` (not yet implemented).

| ADR | Decision | Status |
| :--- | :--- | :--- |
| [0001-service-worker-first.md](0001-service-worker-first.md) | Service worker is the application's center of gravity, not a caching layer | accepted |
| [0002-stateless-navigation.md](0002-stateless-navigation.md) | Stateless navigation: no client-side router, fresh minimal JS per page load | accepted |
| [0003-persistent-nanostores.md](0003-persistent-nanostores.md) | Plain proxied-object nanostores over IndexedDB instead of a state library | accepted |
| [0004-batched-mutations-and-occ.md](0004-batched-mutations-and-occ.md) | All writes stage locally and commit in batches with OCC + three-way merge | accepted |
| [0005-heartbeat-timers.md](0005-heartbeat-timers.md) | Cooperative heartbeat timers instead of raw SW setTimeout for critical work | accepted |
| [0006-generic-data-model.md](0006-generic-data-model.md) | Generic documents → collections → properties schema, two tiers | accepted |
| [0007-build-time-csp-trusted-types.md](0007-build-time-csp-trusted-types.md) | CSP generated at build time; Trusted Types for dynamic HTML | accepted |

## How to use these

- **Before changing data flow, caching, or security code:** read the relevant
  ADRs and the deep-dive docs they link to. If your change contradicts an
  accepted decision, either find another way or propose a new ADR that
  supersedes it — do not silently diverge.
- **When making a load-bearing choice** in a fork or derivative project, write
  an ADR here (copy the template below) so future readers understand the trade-off.

## Template

```markdown
# NNNN — Title

- Status: accepted | proposed | superseded by NNNN
- Date: YYYY-MM-DD

## Context
What forces are at play? What problem makes this decision necessary?

## Decision
The change we're making, stated in one or two sentences.

## Consequences
What becomes easier or harder. Known trade-offs and follow-ups.

## Links
Deep-dive docs, code paths, related ADRs.
```