<!-- mermaid-ai-skills:start -->
## Mermaid Diagrams

When the user asks to create, edit, or visualize a diagram, follow the
instructions in `.github/instructions/mermaid.instructions.md`.
<!-- mermaid-ai-skills:end -->

## End-to-end testing after major changes (devcontainer)

After a major change, verify with the production e2e flow. It is fully runnable from
this dev container — no extra setup, no compose file:

1. `npm run test:build:prod` — rebuild the prod test image (`jam-build-test-prod`) and boot-check it.
2. `npm run test:prod:webkit` — WebKit smoke test (fast signal before the full run).
3. `npm run test:prod` — full Chromium production suite; this is the e2e gate.

How it works: Testcontainers starts MariaDB + authorizer on the shared
`devcontainer-net` network (aliases `jam-build-app`, `jam-build-authorizer`,
`mariadb`), and the dev container's running Caddy proxies them at
`ln.rp-localnerve.duckdns.org` / `rp-localnerve.duckdns.org`. Prerequisites are just a
working Docker daemon, `DEVCONTAINER=true`, and `DEVCONTAINER_NETWORK` set (all default
in this environment).

Notes:

- Run these as long-running background commands; the image build can take several minutes
  on a cold cache and the full suite several more. They finish on their own — read the
  output rather than re-running.
- Only one app container runs at a time (shared alias/port); never run dev-mode
  (`npm test`) and prod-mode suites concurrently.
- Reports of "docker bind mounts denied" do not apply to this flow; that was an issue
  with other setups. If a prod run fails, debug the actual error — do not conclude the
  suite is unrunnable without trying it.
- Details: `docs/testing-documentation.md` (Production Test Builds section) and
  `docs/testing-architecture.md`.
