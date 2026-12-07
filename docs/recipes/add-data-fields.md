---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Recipe — Add Data Fields
Status: current
---

# Recipe: Add Application or User Data

The data model is deliberately generic: **documents → collections → properties**,
where a property is a named JSON value. Two tiers exist — `application_*` tables
(admin-managed, shared) and `user_*` tables (per-user). Because properties are
generic key-value rows, **most "add a field" tasks need no schema change at all** —
you add data through the API or admin UI, not migrations.

## Case A: Add content/data with the existing model (no code changes)

Data lives as documents and collections of JSON properties. To add it:

1. **Identify the tier:** application data (site-wide, admin role) vs. user data
   (per-user, authenticated user role). Routes mirror this: `/api/data/app/...`
   (admin-gated) and `/api/data/user/...` (user-gated) — see
   [src/application/server/api/1.0.0/data/index.js](../../src/application/server/api/1.0.0/data/index.js).

2. **Create the data** via the admin UI at `/_admin` when running locally, or by
   POSTing to the data API. The service-worker client stages mutations in
   IndexedDB and batch-commits them (see [batch-updates.md](../batch-updates.md));
   direct API writes bypass staging and are useful for seeding/test data only.

3. **Read it back** through the nanostores layer — client code subscribes to
   plain proxied objects backed by IndexedDB, never fetches ad hoc. See
   [nanostores.md](../nanostores.md) before writing client data access.

4. **Seed test data** with the local-data scripts when you need fixtures:
   `npm run test:local:_data` (create) and `npm run test:local:_clean` (remove).

## Case B: Add a new document/collection shape (still usually no migration)

New documents and collections are rows, not schema. Choose names that fit the
existing convention (lowercase, descriptive — inspect current rows via the admin
UI or `GET /api/data/app`). Document the new names where they're consumed so
other agents/humans can discover them.

## Case C: Change the database schema (rare)

Only reach for this when the generic model genuinely cannot express the data
(e.g., a new tier, an index requirement, or a stored-procedure change).

| File | Action |
| :--- | :--- |
| `data/database/002-mariadb-ddl-tables.sql` | New tables (follow the `application_*` / `user_*` pairing pattern). |
| `data/database/003-mariadb-ddl-procedures.sql` | New/changed stored procedures. |
| `data/database/004-mariadb-ddl-privileges.sql` | Grant privileges to `jbadmin` / `jbuser`. |
| `src/application/server/api/1.0.0/data/methods.js` | API methods that call the new procedures. |

Notes:

- These DDL files are applied by the test-container setup
  ([src/test/services.js](../../src/test/services.js)) and docker compose — there
  is no separate migration runner. Keep them idempotent (`IF NOT EXISTS`,
  `DROP ... IF EXISTS` where appropriate) since they re-run on fresh volumes.
- Every table exists in both tiers; a change to one tier almost always means the
  same change to the other, with role-appropriate privileges.
- OCC is built into the design: documents carry `document_version`, and commits
  use three-way merge. Do not add write paths that bypass the version check —
  read [batch-updates.md](../batch-updates.md) first.

## Verify

```sh
npm run lint
npm run build:dev
```

Schema or API changes additionally need the full suite (Docker or local
services): `npm test`, or targeted API tests with services running:
`npm run test:local:api`. See [AGENTS.md](../../AGENTS.md) for the verification
loop and service requirements.

## Gotchas

- Property values are JSON columns with a `JSON_VALID` check — validate shapes
  server-side in `methods.js`, not just in the client.
- Never write credentials or seeded secrets into tracked files; local DB
  passwords live in gitignored `private/`.
- Client mutations must go through the service-worker batching path so offline
  staging and OCC keep working; direct `fetch` writes from page scripts break
  that invariant.