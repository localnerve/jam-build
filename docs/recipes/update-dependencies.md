---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Recipe — Update Dependencies
Status: current
---

# Recipe: Update or Add an npm Dependency

This project treats its dependency list as a feature: minimal and established.
Additions need justification; updates should be boring and verifiable. The
lockfile (`package-lock.json`) is committed — never hand-edit it, and never
hand-edit `package.json` versions without running the install and tests.

## Updating an existing dependency

1. **Check what for:** read the package's changelog/release notes for breaking
   changes before touching anything (use the project's external-lookup rules:
   official docs/changelogs, not memory).

2. **Update via npm** so the lockfile stays consistent:

   ```sh
   npm install <pkg>@<version> --save-exact   # or `npm update <pkg>` within range
   ```

   Prefer staying within the existing semver range when possible; major bumps
   deserve their own focused change.

3. **Check peer/runtime impact:**
   - Client dependencies are bundled by the build's scripts step (Rollup) —
     verify bundle output still builds: `npm run build:dev`.
   - Server dependencies run under Node (version pinned in `.nvmrc`) — check
     the package's engine requirements against it.
   - Service-worker-affecting packages (workbox, idb, jsondiffpatch) change
     offline/caching behavior — re-read [batch-updates.md](../batch-updates.md)
     and watch for cache-name/version implications.

4. **Verify:**

   ```sh
   npm ci              # clean install from the updated lockfile
   npm run lint        # eslint + stylelint + tsc type checks
   npm run build:dev   # full dev build
   npm test            # full suite — needs Docker (docker/compose-container.sh) or local services
   ```

## Adding a new dependency

Before adding, answer honestly:

- Can an existing util in `src/application/client/scripts/utils/` or a Node
  built-in do this? (The project already vendors small helpers rather than
  depending on them.)
- Is the package maintained and established? The minimal-dependency policy is
  part of what this repo teaches.

If it still warrants adding:

1. `npm install <pkg>` — let npm write both manifests.
2. Place client vs. server imports correctly: client code lives under
   `src/application/client/` (bundled, browser-targeted); server code under
   `src/application/server/` (Node). Never import a Node-only package from
   client code — the build will fail or ship broken code.
3. Use the package.json `imports` aliases (`#client-utils/*`, `#client-main/*`,
   `#test/*`, `#root/*`) for internal cross-imports rather than adding path
   config for the new package.
4. Run the same verification loop as above, plus `npm run jsonld:validate` if
   the change touches build output structure.

## Verify (summary)

```sh
npm ci && npm run lint && npm run build:dev && npm test
```

If Docker/services are unavailable in your environment, report exactly which
steps ran and which did not — do not claim the suite passed on lint/build alone
(see [AGENTS.md](../../AGENTS.md)).

## Gotchas

- `npm run dev` and several scripts read env files from gitignored `private/`;
  a fresh clone needs local setup first ([localsetup.md](../localsetup.md)).
- Dependabot is configured (`.github/dependabot.yml`) — prefer reviewing its PRs
  for routine bumps over manual updates.
- After any dependency change that affects the service worker, clear old caches
  when testing manually (the SW update prompt handles this in-app).