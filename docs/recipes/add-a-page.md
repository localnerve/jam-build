---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Recipe — Add a Page
Status: current
---

# Recipe: Add a Page

Pages are driven entirely by data: one entry in `data/site-data.json` plus
Handlebars content partials. There is no client-side router and no page
registration code — the build generates the HTML, sitemap entry, nav link, and
service-worker precache list from these inputs.

## Files to touch

| File | Action |
| :--- | :--- |
| `data/site-data.json` | Add a page entry under `pages`. |
| `data/partials/content/<file>/<section>.hbs` | Create content partials for the page (one file per section). |
| `data/partials/page/<template>.hbs` | Only if you need a new page layout; reuse an existing template otherwise. |

## Steps

1. **Add the page entry** to `pages` in [data/site-data.json](../../data/site-data.json).
   Model it on an existing nav page (e.g. `about`):

   ```json
   "pricing": {
     "title": "Pricing",
     "type": "nav",
     "name": "pricing",
     "route": "/pricing",
     "label": "Pricing",
     "template": "main-banner",
     "file": "pricing",
     "sitemap": { "changefreq": "monthly", "priority": 0.8 },
     "order": 2
   }
   ```

   Field meanings:
   - `type`: `"nav"` pages appear in the header nav (in JSON key order — place
     the entry where you want it in the menu). Other types (e.g. `_admin`,
     `login`) are utility pages excluded from nav.
   - `template`: name of a page partial in `data/partials/page/` (e.g.
     `main-banner`). Reuse one unless you need a new layout.
   - `file`: name of the content directory in `data/partials/content/`. The
     build registers each `<section>.hbs` file in that directory as a partial
     named `<file>-<section>` and renders them inside the page template in
     filename order (`hero-0`, `section-0`, `section-1`, ...).
   - `sitemap`: optional; drives `sitemap.xml` generation.

2. **Create content partials** at
   `data/partials/content/pricing/hero-0.hbs`, etc. Each file is one `<section>`
   of markup, Handlebars syntax, receiving the page context. Keep them small and
   semantic — this is a reference project for readable markup.

3. **Shared sections (optional):** files in `data/partials/content/all/` render
   on every page that uses the same template (unless the page sets
   `"skip-all": true`). Use for banners or CTAs common to all pages.

4. **New layout (only if needed):** add `data/partials/page/<name>.hbs`. Study
   [main-banner.hbs](../../data/partials/page/main-banner.hbs) — it shows the
   conventions: page title lookup from `siteData.pages`, per-page content loop,
   and the shared `all` content loop.

5. **Styles (only if needed):** add Sass under
   `src/application/client/styles/`. The build compiles all stylesheets; there
   is no per-page CSS registration.

## Verify

```sh
npm run lint          # sass/markup-adjacent JS checks
npm run build:dev     # generates dist/pricing/index.html, updates sitemap + nav
```

Then inspect `dist/` output: the page HTML exists, the nav includes the new
link, and `sitemap.xml` lists the route. Full browser tests (need Docker or
local services): `npm test` — see [AGENTS.md](../../AGENTS.md) verification loop.

## Gotchas

- Page order in nav follows JSON key insertion order in `site-data.json`, not
  the `order` field alone — check both when reordering menus.
- Content partial filenames control render order; name sections with numeric
  suffixes (`section-0`, `section-1`) to keep ordering explicit.
- The service worker precaches generated pages automatically at build time; do
  not hand-edit anything under `dist/`.