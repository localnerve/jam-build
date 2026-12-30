# Changelog

All notable changes to this project, newest version first.

**How to read this file.** This is the aggregate index of release history. The
detailed, authoritative write-up for each documented version lives in
[docs/releases/](docs/releases/) as `<version>.md`; entries here are condensed
and point at that file. Category headings match the ones used in the release
notes: **New**, **Changed**, **Fixed**, **Security**, **Testing**,
**Housekeeping**, **Deployment Notes**.

**Coverage.** Detailed notes start at 2.10.0 (imported from its GitHub release);
everything before that is in git tags and commit messages
(`git tag --sort=-v:refname`). Versions marked *(no release note)* were dependency
and security maintenance releases — their entries are summarized from the tagged
commits, not from prose.

**Dates** are the dates of the corresponding `v<version>` git tag. List them with:

```sh
git for-each-ref --sort=-creatordate --format='%(refname:short) %(creatordate:short)' 'refs/tags/v2.*'
```

## 2.18.1 — 2026-12-30

Fixes the inline waiting detector added in 2.18.0, which never prompted. It
compared the waiting and active workers' script URLs, but every version is
`/sw.main.js`, so they always matched. It also listened for `controllerchange`
on `window`, where the event never fires, so accepting an update would not have
reloaded the page. Full write-up:
[docs/releases/2.18.1.md](docs/releases/2.18.1.md).

### Fixed

- `inline/sw.js` treats any worker waiting behind an active one as an update,
  prompts once per page view, and listens for `controllerchange` on
  `navigator.serviceWorker`.

### Testing

- `page.sw-update.test.js` stubs now use the real, equal script URLs, and a new
  test runs a real update with `sw.reg.js` missing.

## 2.18.0 — 2026-12-29

Closes the production update gap where an already-open cached page 404s on
the deleted fingerprinted `sw.reg-<hash>.js` and nothing page-side notices a
newly installed waiting service worker, so the update prompt never fires. An
inline waiting detector (in the always-inlined bundle, which cannot 404) now
observes `registration.waiting` with local-only APIs and raises the existing
`pageInstallPrompt`; accepting posts `SKIP_WAITING` and a gated
`controllerchange` reload adopts the new version. Offline the detector is
inert by construction. New [update architecture
documentation](docs/update-architecture.md) with mermaid diagrams. Also
fixes dev-container Caddy setup stripping site blocks with nested braces.
Full write-up: [docs/releases/2.18.0.md](docs/releases/2.18.0.md).

### Changed

- Inline waiting detector in `inline/sw.js`; new `docs/update-architecture.md`
  and diagram sources.

### Fixed

- `devcontainer/setup.js` site-block stripping now tracks brace depth, so
  nested blocks (e.g. `reverse_proxy` health checks) no longer leave a
  dangling `}` that breaks the Caddy admin reload.

### Testing

- New `src/test/pages/page.sw-update.test.js` covering both detector paths
  (prompt + SKIP_WAITING on version mismatch; silence on version match).

## 2.17.3 — 2026-12-28

Maintenance release with a developer-workflow improvement: the dev-container
Caddy setup script now handles hostname handoff between projects sharing the
dev-container (each project's script strips its addresses from other projects'
`conf.d` files, so whichever ran last owns the hostnames — no manual cleanup
when switching projects), and the Caddy admin reload switches from `fetch` to
`node:http` to avoid a 403 caused by undici's `Sec-Fetch-Mode` header.
Development dependencies are updated — including a major bump of the
build-time-only `html-minifier-terser` to 8.0.0 — production `dependencies`
are unchanged, and there are no application-code changes. Full notes:
[docs/releases/2.17.3.md](docs/releases/2.17.3.md).

### Changed

- **Dev-container Caddy setup** (`devcontainer/setup.js`): strips jam-build's
  site addresses from other projects' `conf.d/*.Caddyfile` files before
  installing its own; Caddy reload now uses `node:http` instead of `fetch`
  (undici's `Sec-Fetch-Mode: cors` header is rejected by Caddy's admin
  endpoint).
- Development dependencies updated (no additions or removals):
  `html-minifier-terser` ^7.2.0 → ^8.0.0 (major; build-time only, replaces the
  `camel-case`/`no-case`/`param-case`/`dot-case`/`iconv-lite` chain with
  `change-case` and `entities` ^9), `tar` ^8.1.12 → ^8.2.3, `testcontainers`
  and `@testcontainers/mariadb` ^12.2.3 → ^12.2.4, plus dependabot
  minor-and-patch updates merged from main (rollup ^5.2.1, stylelint ^18.3.0,
  and others). Overrides refreshed:
  `glob` ^15.0.17, `minimatch` ^11.0.28, `parse5` unpinned to ^8.1.1, and a
  new `encoding-sniffer` ^1.0.2 pin for cheerio's transitive dependency.

### Documentation

- `docs/localsetup.md`: new *Shared Dev-Container Caddy (Project Switching)*
  section; `docs/testing-documentation.md`: re-run
  `npm run test:devcontainer:setup` after switching projects in the shared
  dev-container.

## 2.17.2 - 2026-12-22 *(no release note)*

Development dependency updates (rollup ^5.0.2 → ^5.2.0, sass ^2.1.0 → ^2.3.0,
`@localnerve/csp-hashes` ^8.0.11, `@localnerve/sass-asset-functions` ^8.2.0,
lighthouse ^13.9.1, tar ^8.1.12, globals ^17.15.1) plus dependabot's
minor-and-patch updates (`@playwright/test` 1.66.1, `typescript` 7.1.2) and a
new `parse5` override. The repo banner PR was merged in this window.

## 2.17.1 - 2026-12-17 *(no release note)*

Dependency maintenance: the build moves to **rollup 5** (new `.npmrc` with
relaxed peer enforcement for `rollup-plugin-polyfill-node`; Dockerfile stages
copy `.npmrc`), `@localnerve/sass-asset-functions` moves to 8, and production
dependency patches land (`@localnerve/debug` 1.0.18, `mariadb` 3.5.6) alongside
devdep bumps (lighthouse ^13.9.0, puppeteer ^26.3.0, and others). Also
includes docs/automation work: stats-doc refresh automation
(`src/scripts/update-stats.js`) and agent instructions for e2e prod testing.

## 2.17.0 — 2026-12-12

Maintenance and security release: the Node baseline moves to **24.24.0** (an
upstream security release fixing fifteen CVEs across `http2`, `tls`, `crypto`,
`net`, `http`/`https`, and `permission`, plus OpenSSL 3.5.10 and other bundled
dependency updates), the compose stack's **MariaDB moves to 12.3.4** (LTS patch,
includes all fixes from 11.8.10) and **Redis to 8.12.2** (upstream `SECURITY`
release). Development dependencies are updated; production `dependencies` are
unchanged, and there are no application-code changes beyond a test-harness
constant that keeps the Testcontainers MariaDB image in sync with compose. Full
notes: [docs/releases/2.17.0.md](docs/releases/2.17.0.md).

### Security

- Node baseline 24.22.3 → 24.24.0 (`.nvmrc`, all four Dockerfile stages, Verify
  workflow `NODE_VERSION`); Redis 8.10.1 → 8.12.2; MariaDB 12.3.3 → 12.3.4
  (`mariadb`, `backup`, and `restore` services).

### Housekeeping

- Development dependencies updated (no additions or removals): Playwright
  ^1.65.2 → ^1.66.0, eslint ^10.16.0 → ^10.17.0, lighthouse ^13.7.0 → ^13.8.0,
  the rollup plugin set, postcss ^8.5.34 → ^8.5.35, tar ^8.1.5 → ^8.1.7, and
  `@localnerve/trusted-types-rules` ^1.2.0 → ^1.2.1.

## 2.16.1 - 2026-12-09 *(no release note)*

Development dependency updates.

## 2.16.0 — 2026-12-07

Agent-facing documentation set: an agent entry point, machine-readable and
status-tagged documentation indexes, task recipes, an architecture map, ADRs, an
aggregated changelog, and a glossary — plus development-dependency and CI action
updates. The only application-code change is a stale identifier in a JSDoc
comment; production `dependencies` are unchanged. Full notes:
[docs/releases/2.16.0.md](docs/releases/2.16.0.md).

### New

- **`AGENTS.md`** (repo root) — agent operating guide: verification loop with an
  explicit no-Docker path (`lint`, `build:dev`, `jsonld:validate`) and when Docker
  plus the local services are needed for `npm test`, repository map, constraints
  (no new dependencies, service-worker-first data flow, build-time CSP/trusted
  types, never commit secrets), and a task-to-doc table.
- **`llms.txt`** (repo root) — machine-readable documentation index per the
  llmstxt.org convention, labeling proposed and historical documents so they are
  not read as current specification. Unrelated to the build-generated
  `dist/llms.txt`, which comes from `site-data.json`.
- **`docs/index.md`** — every document with purpose, status (`current` /
  `proposed` / `historical`) and git-derived last-updated date, plus the command
  that regenerates those dates.
- **`docs/recipes/`** — add-a-page, add-data-fields, update-dependencies, each with
  exact file lists and verification steps grounded in the page system, data model,
  and `/api/data` routes.
- **`docs/architecture-map.md`** — mermaid system flowchart, directory
  responsibility tables, and read/write sequence diagrams, kept in sync with
  `docs/diagrams/*.mermaid`.
- **`docs/decisions/`** — index, template, and seven accepted ADRs (service-worker
  first, stateless navigation, persistent nanostores, batched mutations and OCC,
  heartbeat timers, generic data model, build-time CSP with trusted types) as
  Context / Decision / Consequences, linking to rather than replacing the deep-dive
  docs.
- **`CHANGELOG.md`** (repo root) — this file: release history condensed from
  `docs/releases/*.md`, dated by git tag; also imports `docs/releases/2.10.0.md`
  from its published GitHub release.
- **`docs/glossary.md`** — 56 project terms in eight sections, each pointing at the
  code or document that defines it (`storeType`, mid-level asset, batched commit,
  conflict sentinel, heartbeat timer, data tiers and scopes, and more).

### Changed

- README quick links include the agent guide, documentation index, changelog, and
  glossary; `docs/index.md`, `llms.txt`, `AGENTS.md`, and the README are updated
  together whenever a document is added.
- `.github/copilot-instructions.md` and `.github/instructions/mermaid.instructions.md`
  are committed (installed by the Mermaid VS Code extension, not hand-written) so the
  repository's diagram workflow travels with it.
- Development dependencies updated — `@localnerve/gulp-images` to ^1.0.1 (major),
  rollup tooling, `lighthouse`, `node-build-stream`, `tar`, and the `glob` npm
  override — and CI's `actions/setup-node` pin bumped to v7.2.0; production
  `dependencies` are unchanged. Verified by the full Verify workflow (production
  build with strict JSON-LD validation, lint, Chromium browser tests).

### Fixed

- **SSG documentation drift** — `docs/static-site-generator.md` documented the
  pre-2.14.0 `rev: css` / `cssRevision` build stage; it now shows `rev: midlevel` /
  `midLevelRevision`, adds a "Revision Stages" subsection covering the three
  production-only revision passes and their exclusions, and corrects the stale
  `cssRevision` reference in the `pageRevision` JSDoc.

### Deployment Notes

- No runtime-behavior changes: no configuration, data, schema, or service changes,
  and nothing to migrate; build-tooling updates are devDependencies only. Confirm
  the heading date above matches the `v2.16.0` tag date when tagging.

## 2.15.0 — 2026-12-04

Trusted Types policy registration fix and build-tool updates. Full notes:
[docs/releases/2.15.0.md](docs/releases/2.15.0.md).

### Fixed

- **Static markup policy** — `window.trustedStaticHtml` now uses the
  `jam-app-static` policy passed directly to the bootstrap's helper callback. The
  previous code tried `trustedTypes.getPolicy`, which is not a Trusted Types API.
  Development builds and browsers without Trusted Types still get a plain string.
- **Trust boundary** — `jam-app-static` passes markup through and must only
  receive author-controlled static HTML; user-influenced strings belong to the
  escaping `default` policy.

### Changed

- `@localnerve/trusted-types-bootstrap` and `@localnerve/trusted-types-rules`
  bumped to `^1.2.0`: the bootstrap exposes its registered policy to the helper,
  and the rules package audits sinks and discovers policy names in JavaScript
  (including minified forms).
- The production HTML build allowlists `default` and `jam-app-static` explicitly
  in the trusted-types audit, because the bootstrap registers them outside the
  scanned application source. Audit findings are warnings that require review;
  sink detection is heuristic, not proof of coverage.
- Front-end security and bootstrap design docs updated; duplicate dependency
  declarations removed from the manifests.

### Deployment Notes

- No configuration changes. Rebuild and deploy so the inline bootstrap and its
  CSP hash update together, and keep new bootstrap-managed policy names in the
  build audit's allowlist.

## 2.14.7 — 2026-12-02 *(no release note)*

Dependency updates including security fixes (`puppeteer` 26,
`node-build-stream` 1.1, `@localnerve/csp-hashes` 8.0.8,
`@localnerve/trusted-types-rules` 1.1.2).

## 2.14.6 — 2026-11-20 *(no release note)*

Development dependency updates.

## 2.14.5 — 2026-11-16 *(no release note)*

Node baseline security update to 24.22.3 (`.nvmrc`) plus development dependency
updates.

## 2.14.4 — 2026-11-13 *(no release note)*

Dependency updates.

## 2.14.3 — 2026-11-09 *(no release note)*

`stylelint` 18 major bump, dependency and transitive updates, lockfile refresh.

## 2.14.2 — 2026-10-31 *(no release note)*

Development dependency updates.

## 2.14.1 — 2026-10-23 *(no release note)*

`node-build-stream` promoted to 1.0.0.

## 2.14.0 — 2026-10-22

Mid-level asset revisioning: the second stage of production fingerprinting gets
a name and a clearer role. Full notes:
[docs/releases/2.14.0.md](docs/releases/2.14.0.md).

### New

- **Mid-level asset revisioning** — a dedicated `rev: midlevel` build stage runs
  after regular assets are fingerprinted. It rewrites references to stage 1
  filenames inside mid-level assets, fingerprints the updated files, and merges
  their mappings into `rev-manifest.json`. Mid-level means "needs revisioning and
  references already-fingerprinted assets" — CSS, `site.webmanifest`, and
  `browserconfig.xml` today.
- **Per-format revision reporting** — the build logs how many mid-level files it
  revised, counted by CSS, XML, and web-manifest extension.

### Changed

- One shared stage 2 pipeline replaces CSS-only revisioning; the step is no
  longer described as `rev: css`. HTML page references are rewritten afterward
  from the combined revision manifest.

### Housekeeping

- Broad development dependency updates across build, lint, and test tooling.

### Deployment Notes

- No configuration changes. The extra stage runs in production builds only.

## 2.13.0 — 2026-10-16

The entire build pipeline moves off gulp onto
[node-build-stream](https://github.com/localnerve/node-build-stream). Full notes:
[docs/releases/2.13.0.md](docs/releases/2.13.0.md).

### New

- **NBS runner layer** — `gulpfile.js` becomes `build.js`, registering
  `task('build')` and `task('dev-build')` as thunks that return the lazy schedule
  (nothing starts at import time). `gulp-run`/`gulp-debug` scripts become
  `nbs-run`/`nbs-debug`; public script names (`build`, `build:dev`, …) are
  unchanged. Adds `node-build-stream` and explicit `vinyl`.
- **Pipeline swap** — every `gulp.src().pipe().pipe(gulp.dest())` chain in
  `src/build/{index,copy,html,images,styles}.js` becomes
  `pipeline(src(...), ...transforms..., dest(d))`, with `gulp.series` → NBS
  `series`. Plain object-mode transforms carry over unchanged.
- **Revision stage rewritten as pure NBS** — no gulp revision plugins remain; it
  is three sequential passes (fingerprint assets → rewrite/fingerprint css →
  rewrite pages) sharing one manifest.
- **Direct tool usage instead of gulp wrappers** — `postcssProcess()` runs
  PostCSS + autoprefixer directly, `sassCompile()` calls `dartSass.compile` and
  surfaces dart-sass errors as NBS FileErrors, and `minifyHtmlFiles()` uses
  html-minifier-terser v7's async named export.
- **Stage-level build progress logging** — a `stage(name, run)` wrapper logs
  `→ name` / `✓ name` (or `✗ name failed`) around each stage, with per-stage file
  counts, so a production build reads as a narrative. No direct `console.*`
  remains in `src/build`.

### Changed

- **Uniform rollup output naming** — `[name]-[hash:10].js` for all entries; the
  service worker scripts lose their mid-filename hash (`sw.reg-[hash].js`,
  `sw.custom-[hash].js`).
- **`pageRevision` scope expanded** to all top-level pages
  (`*.{html,webmanifest,xml}`), so icon URLs in the web manifest resolve too.
- **Single-pass token replacement** — the chained-manifest mapping is gone now
  that double-fingerprinting is fixed.

### Fixed

- **`sw.reg.js` double-fingerprinting** — rollup's `sw-[hash].reg.js` shape was
  re-hashed by asset revisioning because only trailing hashes were recognized.
  With uniform naming, already-fingerprinted files are skipped and the
  registration script lives solely in `rollup-manifest.json`.
- **NBS `series()` thenable-unwrap race** — an async factory item was awaited
  immediately, starting its schedule out of order; the images/styles stages now
  pass thunks.

### Testing

- The Lighthouse audit suite writes its JSON report *before* asserting on score
  thresholds, so a failing audit still produces a report.

### Housekeeping

- Removed `gulp`, `gulp-filter`, `gulp-rev`, `gulp-rev-rewrite`, `gulp-postcss`,
  `gulp-html-minifier-terser`, `@localnerve/gulp-rev-delete-original`,
  `plugin-error`. Added `node-build-stream`, `vinyl`, `postcss`,
  `html-minifier-terser`.

### Deployment Notes

- Build output is behaviorally identical and the fingerprinting convention is
  unchanged; stable-URL exclusions (`robots.txt`, `sitemap.xml`, `llms.txt`,
  `.well-known/*`) are preserved. The only observable filename changes are the
  service worker scripts, which are manifest-rewritten — redeploy anything that
  hardcodes old SW paths.

## 2.12.6 — 2026-10-13 *(no release note)*

Workflow dependency updates; `express` 5.3.0 and development dependencies
(closes #128, #129, #130).

## 2.12.5 — 2026-10-05 *(no release note)*

Dependency updates only (closes #126); adds the `test:debug:prod` script.

## 2.12.4 — 2026-09-28 *(no release note)*

Dependency update release; Node baseline 24.21.

## 2.12.3 — 2026-09-21 *(no release note)*

Image download retry in the build; `mariadb` 12.3.3, `typescript` 7,
`schema-dts` 2.

## 2.12.2 — 2026-09-15

Per-page JSON-LD structured data generated at build time from the same
`site-data.json` that renders the markup, with a layered validation strategy.
Full notes: [docs/releases/2.12.2.md](docs/releases/2.12.2.md).

### New

- **JSON-LD data islands** — `src/build/jsonld.js` builds a schema.org graph per
  page: shared `Organization` and `WebSite` nodes referenced by `@id`, a
  page-specific node resolved through a builder registry, and a `BreadcrumbList`
  for every non-home page. Emitted as `<script type="application/ld+json">`.
  Pages typed `admin` or `none` intentionally emit no island.
- **Layer 1 — internal graph consistency** (`validateGraph`) runs on every local
  build: dangling `@id` stubs, missing `@type`, nodes with neither `name` nor
  `url`. Warnings locally; `{ strict: true }` (CI's `--strict`) makes them hard
  failures.
- **Layer 2 — vocabulary drift** via `schema-dts` types and JSDoc annotations on
  the builders, checked by `tsconfig.lint.json` as the third stage of
  `npm run lint`. A schema-dts major bump surfaces spec changes through `tsc`.
- **Layer 3 — consumption correctness** — `npm run jsonld:validate` extracts each
  island from built HTML and validates it against the live schema.org vocabulary
  plus Google Rich Results rules, with a local cache fallback for offline runs.
- **Strict CI build flag** — `--strict` threads through to both `loadJsonLd()`
  call sites; CI builds strict, then validates structured data.

### Changed

- `BreadcrumbList` nodes are exempt from the name/url check (their identifying
  data lives on child `itemListElement` entries).
- CI's build step is renamed "Check Production Build (strict JSON-LD)" and a
  structured-data validation step follows it.

### Housekeeping

- Dependency updates; corrected a mock URL in `data/site-data.json`.

### Deployment Notes

- Islands are inert data, outside CSP `script-src`, so they neither require nor
  break CSP hashing. `jsonld:validate` runs after the build against `dist/` and
  needs network access to schema.org (falls back to a cached vocabulary). Adds
  `@adobe/structured-data-validator`, `schema-dts`, and `typescript` (used as a
  type linter, files opt in via `// @ts-check`).

## 2.12.1 — 2026-09-06

A production test mode: build and run the real production image behind TLS and
point the whole Playwright suite at it. Full notes:
[docs/releases/2.12.1.md](docs/releases/2.12.1.md).

### New

- **Production test pipeline** — `npm run test:prod` (plus `:firefox`, `:webkit`)
  builds a production Docker image, serves it under TLS, and runs the full suite
  against it. A `runtime-prod-cover` stage ships the production build with
  devDependencies so server coverage comes from a production-like app.
- **Mode-distinct image tags** (`jam-build-test` / `jam-build-test-prod`) so
  switching modes never reuses a stale wrong-mode image; `FORCE_BUILD=1` forces
  a rebuild.
- **Pre-build endpoint validation** — authorizer and app endpoints are resolved
  and checked before building (they are baked into the bundle and CSP), failing
  fast instead of with a mysterious CSP violation later.
- **Testing architecture documentation** —
  [docs/testing-architecture.md](docs/testing-architecture.md) covers build-time
  vs runtime endpoint resolution, `__authorizerOverrides`, dev-vs-prod CSP
  differences, and the coverage pipeline.

### Changed

- **All page-side test code runs through `page.evaluate()` /
  `page.addInitScript()`**, which sit outside both `script-src` and Trusted
  Types enforcement. This is a standing rule: the test image's CSP stays
  byte-identical to a real deployment and is never weakened for tests.
- **Service worker instrumentation is mode-gated** (`SW_INSTRUMENT=${TEST_BUILD:+1}`),
  so real deployments ship a clean worker.
- **Brittle webspecs assertions made mode-agnostic** — stylesheet and manifest
  URLs are read from the rendered DOM instead of regexing raw HTML, since prod
  minification strips attribute quotes.
- **Fingerprinting exclusions** extended to `llms.txt` and `.well-known/*`, so
  well-known protocol endpoints keep stable URLs in production builds.

### Housekeeping

- Development dependency updates (`@playwright/test`, `eslint`, `sass`,
  `stylelint`, `autoprefixer`, `@localnerve/sass-asset-functions`).

### Deployment Notes

- Real deployments are untouched unless `TEST_BUILD=prod` is set explicitly, and
  that flag only affects the test image. Prod output does change: `llms.txt` and
  `.well-known/*` are no longer fingerprinted (intended). Prod test mode requires
  TLS, and only one app container can run at a time.

## 2.12.0 — 2026-09-03

Front-end security architecture: Trusted Types enforced on every page with a
policy allowlist computed at build time, plus cross-origin isolation headers.
Full notes: [docs/releases/2.12.0.md](docs/releases/2.12.0.md). See also
[docs/fe-security.md](docs/fe-security.md) and
[ADR 0007](docs/decisions/0007-build-time-csp-trusted-types.md).

### New

- **Trusted Types enforcement on every page** — the CSP carries
  `require-trusted-types-for 'script'` with a computed `trusted-types` allowlist.
  Plain strings can no longer reach injection sinks; untrusted values are escaped
  by the reserved `default` policy and script URLs must be same-origin.
- **Shared bootstrap package** —
  [`@localnerve/trusted-types-bootstrap`](https://www.npmjs.com/package/@localnerve/trusted-types-bootstrap)
  is inlined as the first script on every page (~4 KB). It registers `default`
  (escaping `createHTML`, same-origin-only `createScriptURL`, deliberately no
  `createScript` hook so `eval()`/`new Function()` stay blocked by CSP),
  `jam-app-static` (pass-through for author-controlled markup only), and a
  passthrough shim for browsers without Trusted Types.
- **Build-time policy audit** —
  [`@localnerve/trusted-types-rules`](https://www.npmjs.com/package/@localnerve/trusted-types-rules)
  scans every built JS file for injection sinks and `createPolicy` registrations
  (AST + text heuristics, minification-safe), then rewrites the
  `trusted-types default` placeholder in the page template with the computed
  directive. Component-registered policies are detected automatically; app-level
  names are passed explicitly because their registration lives in node_modules.
- **Cross-origin isolation baseline** — pages send
  `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Resource-Policy: same-site`; assets intentionally carry neither.
- **Colorized build logger** — a shared `log(owner, message)` helper gives the
  pipeline consistent timestamped output.

### Changed

- `frame-ancestors` removed from the CSP meta tag (not valid meta-only per spec);
  clickjacking protection ships as the response header instead (see 2.11.0).
- `packages/` is gitignored — the rules package moved to a published scoped npm
  dependency.

### Security

- `editable-object` bumped to 0.5.x-rc: it registers its own `editable-object`
  policy with helper code inlined at its build time.
- The login greeting sink (`Welcome, ${profile.email}`) runs through the escaping
  `default` policy, so user-influenced data can never render as markup.

### Testing

- New assertions for COOP/CORP on page routes, and a test proving assets do *not*
  carry page-only security headers.

### Deployment Notes

- No configuration changes: the directive and inline-script CSP hashes are
  regenerated on every production build. A new app-level policy name must be
  added to `policyNames` in `src/build/html.js`; component-registered names are
  picked up automatically.

## 2.11.0 — 2026-08-30

Closes the gaps found auditing against [The Website Specification](https://specification.website)
and adds a permanent regression guard for it. Full notes:
[docs/releases/2.11.0.md](docs/releases/2.11.0.md).

### New

- **`/llms.txt`** — a curated Markdown index of the site's public pages, generated
  at build time from `site-data.json` and advertised on page routes via the HTTP
  `Link` header (`rel="llms-text"`) for agents that never parse HTML.
- **Explicit AI-crawler policy in `robots.txt`** — GPTBot, Google-Extended,
  ClaudeBot, PerplexityBot, and Bytespider are named and disallowed by default.

### Security

- **HSTS** sent only when the app actually serves over TLS, detected via a new
  `--TLS` argument (implied inside the devcontainer where Caddy terminates TLS),
  avoiding browser lockout on plain-HTTP local environments.
- `Referrer-Policy: strict-origin-when-cross-origin` on every response;
  `Permissions-Policy` disabling unused powerful features (`camera`, `microphone`,
  `geolocation`, `payment`, `usb`).
- **Clickjacking protection moved to the response header** —
  `Content-Security-Policy: frame-ancestors 'self'`; the `<meta>` tag cannot carry
  a working `frame-ancestors` directive.
- Fingerprinted assets cached `immutable`
  (`Cache-Control: public, max-age=31536000, immutable`).

### Fixed

- **`/.well-known/security.txt` was never served** — the file is generated and
  advertised, but `express.static` ignores dot-segment paths by default. Static
  serving now allows dotfiles, and a test asserts on the live response.

### Testing

- New `page.webspecs.test.js` suite (16 tests) organized by specification
  category: Foundations, Performance, Security, SEO, Accessibility, Well-known
  URIs, Agent Readiness — covering document basics, cache headers, the header
  baseline, CSP presence, no inline event handlers, robots/sitemap/llms.txt
  content, landmarks, manifest installability, security.txt fields, and
  Link-header discovery.

### Deployment Notes

- The production compose accepts app arguments through the environment:
  `.env.proxy` sets `APP_ARGS=--TLS`, so `docker/compose-container.sh proxy` runs
  with HSTS enabled behind the external TLS proxy. Behind any TLS proxy, start the
  app with `--TLS`.

## 2.10.0 — 2026-04-04

Exponential backoff conflict resolution and the cooperative heartbeat timer it
depends on. Full notes: [docs/releases/2.10.0.md](docs/releases/2.10.0.md)
(imported from the [GitHub release](https://github.com/localnerve/jam-build/releases/tag/v2.10.0)).

### Changed

- **Exponential backoff conflict resolution** — OCC version conflicts are retried
  with exponential backoff instead of resolved in a single pass, so resolution can
  continue over an extended period while the application keeps receiving user data
  updates. Service-worker documentation updated to match.
- **Trade-off:** when the retry budget is exhausted without resolving, user changes
  can be lost. The budget is `conflictMaxRetries` in
  `src/application/client/scripts/utils/constants.js`.

### New

- **Cooperative heartbeat timer** — the timer can be started in a mode that ignores
  user activity, which backoff resolution needs to keep working while the page is
  in use. It still yields when the browser closes or the service worker could be
  killed.

### Housekeeping

- Image processing removed from this project and factored out for multi-project
  reuse as [@localnerve/gulp-images](https://github.com/localnerve/gulp-images).

## Maintaining this file

1. Write the release note first: `docs/releases/<version>.md`, following the
   existing section format (see [AGENTS.md](AGENTS.md)).
2. Add a condensed entry here under a `## <version> — <tag date>` heading, using
   the same category headings, and link to the full note.
3. Tag the release (`v<version>`) so the date above matches the tag; patch
   releases without a written note get a one-line entry marked *(no release
   note)*.
4. Keep [docs/index.md](docs/index.md), [llms.txt](llms.txt), and the README quick
   links pointing at the newest version when you bump it.