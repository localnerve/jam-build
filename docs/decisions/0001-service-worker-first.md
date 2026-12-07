# 0001 — Service worker is the application's center of gravity

- Status: accepted
- Date: 2025-08-31 (initial design); reaffirmed through 2.15.0

## Context

Most web apps treat a service worker as an optional caching layer bolted onto a
main-thread application. jam-build inverts this: the project exists to show what
an offline-first, versionable MPA looks like when the SW owns rendering, data
synchronization, and update delivery. The reference value of the repo depends on
demonstrating that pattern honestly rather than approximating it with framework
conventions.

## Decision

The service worker handles most application logic: HTML/CSS are rendered from
the SW cache (stale-while-revalidate), data mutations are staged and committed
entirely in SW context, version updates for pages and the app itself are managed
by the SW, and background reconciliation runs on SW-side timers.

## Consequences

**Easier:** true offline-first behavior; single coordination point for data
consistency across navigations; users always receive updated versions through a
defined update-prompt flow.

**Harder:** every contributor/agent must think SW-first — page scripts are
minimal and stateless, and "just fetch from the API in a click handler" breaks
the design. Debugging spans two contexts (page + SW) communicating via
BroadcastChannel/messages. Some browser behaviors (SW termination, timer
unreliability) require dedicated machinery (see ADR 0005).

**Do not:** move data mutation logic into page scripts, bypass the SW for writes,
or treat the SW as a pure cache. Those changes silently break offline staging and
OCC guarantees.

## Links

- Deep dive: [how-different.md](../how-different.md), [architecture-map.md](../architecture-map.md)
- Code: `src/application/client/scripts/sw/` (`sw.reg.js`, `sw.custom.js`, `sw.data.js`)
- Related ADRs: 0002 (stateless navigation), 0004 (batched mutations), 0005 (heartbeat timers)