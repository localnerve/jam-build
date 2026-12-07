# 0005 — Cooperative heartbeat timers for critical SW work

- Status: accepted
- Date: 2026-04-04 (documented); reaffirmed through 2.15.0

## Context

Service workers can be terminated unpredictably by the browser, so plain
`setTimeout`/`setInterval` are unreliable for critical operations like committing
batched data mutations (ADR 0004). If a timer never fires, staged user work may
sit uncommitted — effectively data loss offline. The batch collection window and
conflict backoff timers must therefore survive SW lifecycle events.

## Decision

Critical timing is implemented as a cooperative heartbeat system rather than raw
SW timers: `sw.timer.js` in the service worker manages timer state and countdown
logic, while `main/heartbeat.js` on the main thread monitors user activity and
browser state, with bidirectional messaging between them. Timer windows extend
with activity (each batch mutation resets the collection window; the heartbeat
keeps the SW aware of liveness), and pending work is reconstructed from persistent
state after any SW restart instead of relying on in-memory timers.

## Consequences

**Easier:** batch commits and conflict retries happen even when the browser kills
and respawns the SW; behavior degrades gracefully under aggressive resource
management (mobile, battery saver).

**Harder:** timer logic is split across two contexts with a message protocol —
changes to timing constants (`batchCollectionWindow`, backoff parameters) or
heartbeat handling must be reasoned about together. Tests for timing behavior need
the full browser environment (see testing docs), not unit tests alone.

**Do not:** replace the heartbeat mechanism with plain SW timers, or assume timer
state survives termination — always reconstruct from IndexedDB state.

## Links

- Deep dive: [heartbeat-timer.md](../heartbeat-timer.md) (components, flow, configuration, sequence diagram in `docs/diagrams/timer-architecture-diagram.mermaid`)
- Code: `src/application/client/scripts/sw/sw.timer.js`, `src/application/client/scripts/main/heartbeat.js`
- Related ADRs: 0001 (SW-first), 0004 (batched mutations — the work these timers protect)