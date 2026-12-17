# AGENTS.md

Guidance for AI coding agents working in this repository. Humans: this file is also
a good orientation doc; see [README.md](README.md) for the project pitch.

## What this project is

jam-build is a fullstack web application **reference project**: an offline-first,
service-worker-centric multi-page app (JAMstack) with batched data mutations,
multi-user optimistic concurrency control (OCC), and RBAC authz. It is deliberately
built as a readable, "no magic" example — vanilla JS client, minimal dependencies,
custom Sass/Handlebars static site generator.

Design philosophy: **minimal, established toolchain, no hidden processes.** When in
doubt, prefer the boring, explicit solution that matches existing code over clever
abstractions or new dependencies.

## Environment

- Node version is pinned in [.nvmrc](.nvmrc). Use it (`nvm use` / `fnm use`).
- Install deps with `npm ci` (lockfile is committed; do not hand-edit
  package.json versions without running the install and tests).
- The project is ESM (`"type": "module"` in package.json) throughout.

## Verification loop

Run the smallest command that covers your change, then escalate:

| Step | Command | Needs Docker? | Notes |
| :--- | :--- | :--- | :--- |
| Lint (JS + CSS + types) | `npm run lint` | No | eslint, stylelint, and `tsc -p tsconfig.lint.json`. Run after every change. |
| Dev build | `npm run build:dev` | No | Builds app to `dist/`; catches template/script/sass errors. |
| JSON-LD validation | `npm run jsonld:validate` | No | Validates structured data output. |
| Production e2e (devcontainer) | `npm run test:build:prod`, then `npm run test:prod` | Docker daemon only | **Preferred full verification after a major change inside the devcontainer.** See below. |
| Full test suite | `npm test` | **Yes** | Playwright in self-contained docker (Chromium). See below. |

### Production e2e flow (devcontainer — preferred)

After a major change, run the full end-to-end suite against the production build. This
works out of the box inside this dev container: Testcontainers starts MariaDB and the
authorizer on the shared `devcontainer-net` network with conventional aliases, and the
dev container's already-running Caddy reverse-proxies them at
`ln.rp-localnerve.duckdns.org` / `rp-localnerve.duckdns.org`. No compose file, no
bind mounts, no extra setup:

1. `npm run test:build:prod` — rebuild the prod test image (`jam-build-test-prod`) and
   prove it boots (a few minutes on a cold build cache).
2. `npm run test:prod:webkit` — quick WebKit smoke test (~2 min).
3. `npm run test:prod` — full Chromium production suite (the real e2e gate).

If Docker is unavailable, say so explicitly in your report — do not claim tests passed
when only lint/build ran. Do **not** conclude the e2e suite "cannot run here" without
trying this flow; previous reports of denied docker bind mounts applied to other setups,
not the devcontainer prod path.

### Other ways to run full tests

1. **Docker (self-contained):** start services with `docker/compose-container.sh`
   (ports 5000 and 9010 must be free), then `npm test`.
2. **Local:** `npm run dev` plus the authorizer service running, then
   `npm run test:local`.

Full setup: [docs/localsetup.md](docs/localsetup.md); prod-mode details:
[docs/testing-documentation.md](docs/testing-documentation.md); complete command list:
[docs/commands.md](docs/commands.md).

## Repository map

| Path | Role |
| :--- | :--- |
| `src/application/client/scripts/` | Client JS: `inline/`, `main/`, `sw/` (service worker), `utils/`. Vanilla JS, no framework. |
| `src/application/client/styles/` | Sass sources; compiled by the build's styles step. |
| `src/application/server/` | Express data service API (`api/`) and entry point (`index.js`). |
| `src/build/` | The static site generator pipeline (images, styles, scripts, templates, service worker, revisions). One file per step; orchestrated by `index.js`, configured by `settings.js`. |
| `build.js` | Build entry point used by the `nbs` runner. |
| `src/test/` | Playwright tests and testcontainers setup (`api/`, `data/`, `pages/`). |
| `data/` | Site data: `site-data.json` (build-directive + content), `partials/` (page/content templates). |
| `packages/` | Local workspace packages. |
| `docker/` | Compose files and scripts for the authz service, MariaDB, and test containers. |
| `docs/` | All project documentation (map below). |

Import aliases are defined in package.json `imports`: `#client-utils/*`,
`#client-main/*`, `#test/*`, `#root/*`. Use them instead of long relative paths.

## Conventions and constraints

- **No new dependencies** without strong justification; the minimal-dependency
  policy is a project feature. Prefer existing utils in `src/application/client/scripts/utils/`.
- **Service worker first:** client behavior is designed around SW caching, offline
  data staging (IndexedDB), and batched commits. Changes to data flow must respect
  the batching/OCC design — read [docs/batch-updates.md](docs/batch-updates.md)
  and [docs/nanostores.md](docs/nanostores.md) before touching it.
- **Security:** CSP is generated at build time; trusted-types are used for dynamic
  HTML. See [docs/fe-security.md](docs/fe-security.md) before changing anything that
  injects markup or scripts.
- **Never commit secrets.** `private/` (local env files, DB passwords) and `tmp/`
  (scratch space) are gitignored — treat both as non-authoritative; do not read
  them as sources of truth, and never add their contents to commits.
- Generated output (`dist/`, `coverage/`, `test-results/`, `stats/`, `dump/`) is
  gitignored; don't commit or hand-edit it.
- Release notes live in `docs/releases/<version>.md`; follow the existing format
  when documenting a release. [CHANGELOG.md](CHANGELOG.md) at the repo root is
  the aggregated history — add a condensed entry there (with the tag date and a
  link to the full note) as part of the same change.

## Documentation map

A machine-readable index of all docs (with status/freshness metadata) is at
[llms.txt](llms.txt); the human-facing version is [docs/index.md](docs/index.md).

Read the doc that matches your task before coding:

| Task | Read |
| :--- | :--- |
| Decode a project term (storeType, mid-level asset, tier, heartbeat…) | [docs/glossary.md](docs/glossary.md) |
| Run the app locally / set up services | [docs/localsetup.md](docs/localsetup.md) |
| Understand the architecture at a glance | [docs/how-different.md](docs/how-different.md), [README.md](README.md) |
| Change the build or SSG pipeline | [docs/build.md](docs/build.md), [docs/static-site-generator.md](docs/static-site-generator.md) |
| Change data flow, stores, batching | [docs/nanostores.md](docs/nanostores.md), [docs/batch-updates.md](docs/batch-updates.md), [docs/data.md](docs/data.md) |
| Service worker / offline behavior | [docs/heartbeat-timer.md](docs/heartbeat-timer.md) |
| Front-end security (CSP, trusted types) | [docs/fe-security.md](docs/fe-security.md), [docs/trusted-types-bootstrap-design.md](docs/trusted-types-bootstrap-design.md) |
| Write or run tests | [docs/testing-documentation.md](docs/testing-documentation.md), [docs/testing-architecture.md](docs/testing-architecture.md), [docs/browser-testing-doc.md](docs/browser-testing-doc.md) |
| Performance work | [docs/performance-audits.md](docs/performance-audits.md) |
| Find a command | [docs/commands.md](docs/commands.md) |
| What changed in a version / release history | [CHANGELOG.md](CHANGELOG.md), [docs/releases/](docs/releases/) |

Analysis artifacts (`analysis.md`, `data-redesign-analysis.md`,
`backoff-conflict-sentinel-analysis.md`) are point-in-time investigations; treat
their conclusions as historical context, not current spec.