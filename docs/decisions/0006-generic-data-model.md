# 0006 — Generic documents → collections → properties data model

- Status: accepted
- Date: initial design; reaffirmed through 2.15.0 (see also the proposed redesign analysis, which is historical context, not a decision)

## Context

jam-build is a reference project meant to be adapted to many kinds of web apps.
A per-domain relational schema would have to be rewritten for every fork, and
would fight the offline/batching design (fixed columns don't stage well in
IndexedDB). The data service needs one shape that supports arbitrary content,
multi-user scopes, and OCC on whole documents.

## Decision

The database uses a generic property-relation model — **documents 1=< collections
*=< properties**, where a property is a named JSON value — instantiated in two
tiers: `application_*` tables (admin-managed, shared) and `user_*` tables
(per-user). The same shape is mirrored client-side in IndexedDB stores. Schema
lives in `data/database/002..004-*.sql` (tables, procedures, privileges), applied
by test-container setup / docker compose; there is no migration runner. API access
goes through stored procedures under `/api/data/app|user/:document(/:collection)`
with OCC version checks.

## Consequences

**Easier:** adding content or "fields" usually requires no schema change at all —
new documents/collections/properties are rows (see the add-data-fields recipe);
forks start from one flexible model; client and server shapes match, simplifying
staging and merge.

**Harder:** no relational constraints or joins — integrity is enforced in
application code (`transformAndValidateInput`, stored procedures); querying across
documents is by convention, not SQL; schema changes are rare, manual, and must be
made idempotent because DDL re-runs on fresh volumes.

**Do not:** add one-off domain tables "just for this feature" without superseding
this ADR; write client mutations that bypass the version check; treat
`data-redesign-analysis.md` as current spec (it is a historical proposal).

## Links

- Deep dive: [data.md](../data.md), recipe: [add-data-fields.md](../recipes/add-data-fields.md)
- Code: `data/database/*.sql`, `src/application/server/api/1.0.0/data/{index.js,methods.js}`
- Related ADRs: 0004 (batched mutations + OCC operate on this model), 0003 (client store mirrors it)