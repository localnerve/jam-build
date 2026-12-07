# 0007 — Build-time CSP and Trusted Types for dynamic HTML

- Status: accepted
- Date: 2026-09-03 (documented); trusted-types bootstrap package extraction proposed, not yet migrated; reaffirmed through 2.15.0

## Context

The primary client-side threat for a data-driven app is XSS through injection
sinks (`innerHTML`, `document.write`, dynamic script). But the app also needs to
render dynamic HTML from user-editable data (the editable-object feature), which
naively conflicts with a strict CSP and Trusted Types. Hand-writing CSP headers
per deployment drifts from what the build actually emits; loosening policy to make
dynamic markup work defeats the purpose.

## Decision

Defense in depth, computed at build time:

1. **Strict CSP** delivered as a meta tag from `data/partials/page/header.hbs`,
   finalized by `src/build/html.js` in production builds (minify → compute Trusted
   Types directive → add sha256 hashes for every inline script/style). Dev builds
   strip the meta content so local development is unconstrained.
2. **`require-trusted-types-for 'script'`** with an explicit allowlist of named
   policies (`default`, `editable-object`, `jam-app-static`): dynamic HTML must be
   produced by a policy that vouches for it; the `default` policy escapes
   `createHTML`, allows same-origin-only `createScriptURL`, and provides no
   `createScript`.
3. **Isolated browsing contexts** via COOP/CORP headers to reduce cross-origin
   attack surface.

A future extraction of the inline bootstrap into a reusable package
(`@localnerve/trusted-types-bootstrap`) is designed but not yet migrated — see
[trusted-types-bootstrap-design.md](../trusted-types-bootstrap-design.md)
(status: proposed/scaffolded).

## Consequences

**Easier:** policy can never drift from build output (it's generated from it);
dynamic markup keeps working under enforced Trusted Types through named policies;
security regressions surface at build time, not in production.

**Harder:** anything that injects markup or scripts must go through the right
policy — adding a new sink means updating both the policy list and the bootstrap;
dev/prod CSP differences can mask issues locally (test against production builds
for security-sensitive changes).

**Do not:** weaken the policy to accommodate a feature, add inline event handlers
or `eval`, or hand-edit generated CSP in `dist/`. Read
[fe-security.md](../fe-security.md) before changing anything that injects markup.

## Links

- Deep dive: [fe-security.md](../fe-security.md), proposal: [trusted-types-bootstrap-design.md](../trusted-types-bootstrap-design.md)
- Code: `src/build/html.js` (CSP generation), `src/application/client/scripts/inline/trusted-types.js` (bootstrap)
- Related ADRs: 0001 (SW-first — SW-generated content also passes through these policies)