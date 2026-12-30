---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 29, 2026
Title: Service Worker Update Architecture
Status: current
---

# Service Worker Update Architecture

## Overview

This document describes how a jam-build site versions its application, how
those versions reach the browser, and how an open page learns about — and
adopts — a new version. It covers the build-time versioning machinery, the
three caching layers (HTTP expiry, service-worker precache, runtime SWR
cache), the page-side registration flow, and the inline waiting-worker
detector added in 2.18.0 and corrected in 2.18.1.

The central design constraint: **a deployed site must be able to retire any
fingerprinted asset without breaking the pages already in users' browsers.**
Every mechanism below exists to serve that constraint.

## Versioning and fingerprinting

| Concept | Value / shape | Where defined |
| :--- | :--- | :--- |
| `appVersion` | e.g. `2.18.1` | `src/build/settings.js` |
| `cachePrefix` | `${siteData.appHost}-${appVersion}` — workbox `cacheId` and `setCacheNameDetails` prefix | `src/build/sw.js` (`buildSwMain`), `sw/sw.custom.js` |
| `VERSION_BUILDSTAMP` | `${appVersion}-${new Date().toISOString()}` — injected into the `sw.custom` bundle; the active worker answers a `version` message with it | `src/build/utils.js` (`getVersionBuildstamp`), `sw/sw.custom.js` |
| Fingerprinted outputs | `[name]-[hash:10].js` in production | `rollupNames` in `src/build/settings.js` |
| Cache-busting exemption | fingerprinted URLs match `dontCacheBustURLsMatching` (`/.+-[a-f0-9]{10}(?:\.min)?\..{2,11}$/`) so workbox does not append query params | `src/build/sw.js` |

Fingerprinting applies to rollup outputs — including the page-side service
worker registration script (`sw.reg-<hash:10>.js`) and the `sw.custom`
bundle imported by the generated worker. Two files are deliberately **not**
fingerprinted:

- **`sw.main.js`** — the generated workbox worker itself. It must keep a
  stable URL so the browser can byte-compare it against the running worker
  on every navigation. It is served `must-revalidate` (see below).
- **The inline bundle** — emitted into the HTML page, never requested.

## HTTP expiry policy

The static server (`src/application/server/lib.js`, `setHeaders`) applies one
of two policies, decided by a fingerprint regex (`/[a-z0-9]{10}\.\w+/`):

| Asset class | Example | `Cache-Control` |
| :--- | :--- | :--- |
| Fingerprinted JS/CSS | `sw.reg-a1b2c3d4e5.js`, `main-f6g7h8i9j0.js` | `public, max-age=31536000, immutable` |
| Everything else | `sw.main.js`, HTML | `public, max-age=0, must-revalidate` |

HTML additionally carries an ETag. Far-future expiry is safe *only* because
the fingerprint changes whenever content changes: an `immutable` asset can
never be stale, and a stale name can never be fetched again. `sw.main.js`
and HTML are the two revalidation checkpoints that let a deploy be noticed.

## Service worker build outputs

`buildSwMain` (`src/build/sw.js`) generates `dist/sw.main.js` with workbox
`generateSW`:

- **Precache manifest**: `globPatterns` `**/*.{js,css,svg,ico,webp,webmanifest,xml}`
  plus `{privacy,terms}.html`, with `globIgnores` `['sitemap.xml', 'sw*.js',
  'images/ogimage*']`. **Service worker scripts are never precached** — they
  are always fetched fresh (subject to HTTP expiry), and the precache holds
  only versioned site assets. `cleanupOutdatedCaches: true` deletes caches
  from older `cacheId`s when the new worker activates.
- **No auto-activation**: `skipWaiting: false`. A new worker installs and
  *waits*; adoption is always a user decision (or the no-clients case below).
  `clientsClaim: true` makes the activated worker take control of open
  clients so the reload after adoption is seamless.
- **Runtime caching**: `StaleWhileRevalidate` for every site-data page route
  (`ssrCacheable`: pages with a route containing `/`), with
  `broadcastUpdate: { channelName: 'RUNTIME-PAGE-UPDATE', options: {
  headersToCheck: ['etag'] } }` — when a background revalidation returns a
  different ETag, the worker posts a `CACHE_UPDATED` message (meta
  `workbox-broadcast-update`) to clients. A `CacheFirst` rule covers Google
  static assets.
- **`importScripts`**: the fingerprinted `sw.custom-<hash>.js` bundle, which
  carries `VERSION_BUILDSTAMP`, data/database messaging, and the runtime
  update handlers (`runtime-update`, `version`, …).

## Page-side registration (sw.reg.js)

The registration script is loaded through the inline loader:

1. `data/partials/page/header.hbs` emits
   `<meta name="swregjs" content="{{scriptUrl 'sw.reg.js'}}" />` with the
   fingerprinted URL.
2. `inline/index.js` reads the `swregjs` and `appjs` metas and appends
   `<script async type="module">` elements. `onerror` is deliberately
   silent — a 404 here must not break the page.
3. `sw.reg.js` constructs `new Workbox('/sw.main.js')` and registers on
   `pageshow` (skipping bfcache restores, `event.persisted`). workbox-window
   reports `waiting` → `pageInstallPrompt` (accept posts skip-waiting via
   `wb.messageSkipWaiting()`), and `controlling` → `pageReloadOnUpdate`.

### The fingerprint-404 gap

Because `sw.reg-<hash>.js` is far-future-expired and deleted on deploy, an
**already-open old page** that later navigates or reloads will 404 on it. The
silent `onerror` means nothing page-side registers, so workbox-window never
reports a waiting worker — yet the browser's own machinery still byte-compares
`sw.main.js` on the navigation and can install a new worker into the waiting
state. Before 2.18.0 nothing on the page could observe that state, and the
update prompt never fired (observed in production: Chrome, an open cached tab
across a major-version deploy; the next visit — after all clients had closed,
letting the waiting worker activate — served the new app).

## Inline waiting detector (2.18.0)

The fix is an observer that lives in the **inline bundle**, which is emitted
into the HTML and therefore cannot 404. It is in
`src/application/client/scripts/inline/sw.js` and runs inside the existing
`if ('serviceWorker' in navigator)` block:

- **Triggers**: page parse, every `pageshow` (including bfcache restores,
  which can surface installs from other tabs), and an `updatefound` →
  `installing.statechange` watcher registered once per registration.
- **Observation only, local APIs**: `getRegistration()` is a local lookup and
  `postMessage` to an installed worker is local IPC. The detector makes **no
  network requests** and never triggers an update by itself.
- **Genuine-update check**: it prompts when `registration.waiting` exists behind
  an active worker. The browser only installs a worker whose script bytes
  changed, so a worker waiting behind an active one is always an update. Script
  URLs are not compared: every version is `/sw.main.js`, so they always match
  (2.18.0 did compare them, and so never prompted). With no active worker, the
  waiting worker is a first install and is ignored. Each waiting worker is
  prompted for once per page view.
- **Adoption**: raising `pageInstallPrompt` with a `startInstall` closure
  that posts `{ type: 'SKIP_WAITING' }` to the waiting worker — the same
  contract workbox-window uses. A `controllerchange` listener on
  `navigator.serviceWorker` then runs
  `pageReloadOnUpdate` (`isUpdate: true`, 1500 ms) **only if this page posted
  SKIP_WAITING**, so first-visit claims or out-of-band activations never
  cause an unexpected reload.

### Offline semantics

The detector is inert offline, by construction:

- Offline, the browser cannot fetch a new `sw.main.js`, so no new worker can
  install; `registration.waiting` stays `null` and every check returns
  silently. The detector never attempts an update the network cannot serve.
- If a worker is *already installed and waiting* when the user goes offline,
  accepting the prompt still works and is safe: activating a waiting worker
  is a local state transition, workbox precache installs are all-or-nothing,
  and the runtime cache is shared across versions. The reload after adoption
  serves the new HTML from the precache/runtime cache — the app lands on a
  coherent new version instead of a half-state.

```mermaid
flowchart TD
    A[Page load - inline sw.js runs] --> B{serviceWorker in navigator?}
    B -- no --> Z[No service worker behavior]
    B -- yes --> C[checkForWaitingUpdate - at parse time]
    C --> D[getRegistration - local lookup, no network]
    D --> E{registration exists?}
    E -- no --> F[return - nothing registered yet]
    E -- yes --> G[register one-time updatefound watcher<br/>installing.statechange -> checkForWaitingUpdate]
    G --> H{registration.waiting?}
    H -- no --> I[return - nothing installed]
    H -- yes --> J{an active worker exists?}
    J -- no --> K[return - first install]
    J -- yes --> L[pageInstallPrompt<br/>.pp-prompt.install shown]
    L --> M{user accepts?}
    M -- no --> N[prompt closed - worker stays waiting<br/>next pageshow rechecks]
    M -- yes --> O[skipWaitingSent = true<br/>waiting.postMessage SKIP_WAITING - local IPC]
    O --> P[new worker activates<br/>clientsClaim: true]
    P --> Q[controllerchange fires]
    Q --> R{skipWaitingSent?}
    R -- yes --> S[pageReloadOnUpdate isUpdate 1500ms<br/>then location.reload]

    T[pageshow - including bfcache restores] --> D
    G -. install starts after page load .-> U[installing worker statechange]
    U --> C

    V[Offline semantics:<br/>getRegistration and postMessage are local-only.<br/>Offline the browser cannot fetch a new sw.main.js,<br/>so no new worker can install and waiting stays null -<br/>the detector does nothing. Activating an already-installed<br/>waiting worker is offline-safe: precache installs are<br/>all-or-nothing and the runtime cache is version-independent.]
    V -.- D
```

Source: [diagrams/sw-update-detection-paths.mermaid](diagrams/sw-update-detection-paths.mermaid)

## The three prompts

The prompt registry (`main/prompts.js`) renders into one `.pp-prompt`
container; three prompts participate in updates, and they mean different
things:

| Prompt | Class | Trigger | Accept action |
| :--- | :--- | :--- | :--- |
| `pageUpdatePrompt` | `update` | Inline `swMessageHandler` receives `meta: 'workbox-broadcast-update'` — a runtime SWR page was revalidated with a different ETag | `updateAction`: posts `runtime-update` to the active worker (`updateRuntimeCache()` refreshes all runtime-cached pages), then reloads the current page |
| `pageInstallPrompt` | `install` | workbox-window `waiting` (sw.reg.js) **or** the inline detector finding a genuine waiting worker | `installAction`: posts SKIP_WAITING (`startInstall`), then the `controllerchange` reload applies the new version |
| `pageReloadOnUpdate` | *(none)* | `controlling` event, detector's gated `controllerchange`, or `database-update-required` message | Removes the spinner and reloads (`isUpdate`) |

`pageUpdatePrompt` is about **content** (the page you are reading is stale);
`pageInstallPrompt` is about the **application version** (a new worker is
waiting). The prompt queue shows one at a time.

## Update lifecycle

```mermaid
sequenceDiagram
    participant U as User (open tab)
    participant P as Old page (served from cache)
    participant I as Inline sw.js (detector)
    participant B as Browser SW machinery
    participant SW as Old worker (active)
    participant N as New worker (installing)

    Note over U,B: Deploy: new fingerprinted assets + new sw.main.js on the origin.<br/>sw.main.js is unfingerprinted and served must-revalidate.

    U->>B: Navigation (any page in scope)
    B->>B: Byte-compare /sw.main.js against the running worker's script
    alt sw.main.js unchanged
        B-->>P: No install - app stays on the current version
    else sw.main.js changed
        B->>N: Fetch + install new worker (precache manifest of new version)
        N->>N: Precache new fingerprinted assets (all-or-nothing)
        N->>N: State: installed - waiting (skipWaiting: false)
        Note over P: Old page's fingerprinted sw.reg.js is now 404:<br/>workbox-window never loads and cannot report 'waiting'.<br/>This is the gap the inline detector closes.
        I->>B: getRegistration() - local lookup
        B-->>I: registration.waiting = new worker
        I->>I: waiting behind an active worker
        I->>P: pageInstallPrompt (.pp-prompt.install)
        U->>I: Accept update
        I->>N: postMessage SKIP_WAITING - local IPC
        N->>N: skipWaiting -> activating -> activated
        N->>B: clientsClaim: true - claims open clients
        B->>I: controllerchange
        I->>P: pageReloadOnUpdate (isUpdate, 1500ms)
        P->>B: location.reload()
        B->>P: New HTML (must-revalidate + etag) - updated app
    end

    Note over B,N: Recovery without the detector: if every client closes,<br/>the waiting worker can activate on the next visit - which is why<br/>the next navigation after a missed prompt shows the new app.
```

Source: [diagrams/sw-update-lifecycle.mermaid](diagrams/sw-update-lifecycle.mermaid)

## Failure modes and recovery

- **Old page, 404 sw.reg.js, prompt missed (the production incident).** The
  pre-2.18.0 page has no detector (and a 2.18.0 page has one that never prompts) and its registration script is gone. If the
  runtime SWR revalidation of the visible page also fails to complete before
  the tab closes (revalidation happens on fetch — a page left idle is never
  revalidated; this is timing-sensitive and browser-dependent), no prompt
  fires. Recovery: the waiting worker activates once no clients remain, so
  the *next* visit serves the new app. With 2.18.1, pages that carry the
  detector close this gap for all subsequent deploys.
- **Incremental rollout caveat.** Pages cached before the detector release
  still have the gap: they were emitted by the old build. After one deploy
  cycle, every page in circulation carries the detector, so the gap does not
  reappear.
- **SWR revalidation that never completes.** A `pageUpdatePrompt` missed this
  way is self-healing: the next navigation revalidates again and re-broadcasts.
- **bfcache restores.** `sw.reg.js` intentionally skips registration on
  bfcache restores; the inline detector *does* recheck on `pageshow`
  (persisted or not), because an install can complete in another tab while
  this page was frozen.
- **First-visit claim.** `clientsClaim: true` can make the worker claim
  clients on a first visit. The detector's `controllerchange` reload is gated
  on `skipWaitingSent`, so this never produces a spurious reload.

## Testing

`src/test/pages/page.sw-update.test.js` stubs the service worker APIs via
`page.addInitScript` (fake registration with a waiting worker; `register`
stubbed so no real worker installs and only the inline detector can raise a
prompt) and verifies both paths: a worker waiting behind an active one raises
`.pp-prompt.install` and posting accept delivers `SKIP_WAITING`; a waiting first
install leaves the page silent while proving both the parse-time and `pageshow`
checks ran. A third test uses no stubs: it installs the real worker, serves a
changed `sw.main.js` with `sw.reg.js` missing, and expects the prompt, the
activation, and the reload.