---
Author: Alex Grant <alex@localnerve.com> (https://www.localnerve.com)
Date: December 6, 2026
Title: Recipes Index
Status: current
---

# Task Recipes

Step-by-step walkthroughs for the most common change tasks in this repository.
Each recipe lists the exact files to touch and how to verify the result without
Docker where possible. Agents: follow these before improvising — they encode the
project's "no magic" conventions.

| Recipe | Task |
| :--- | :--- |
| [add-a-page.md](add-a-page.md) | Add a new page (nav entry, route, content sections) |
| [add-data-fields.md](add-data-fields.md) | Add application/user data (properties, documents, collections) |
| [update-dependencies.md](update-dependencies.md) | Update or add an npm dependency safely |

## Related docs

- [Build process](../build.md) — how the SSG pipeline consumes site-data and partials.
- [Data design points](../data.md) — regions, batching, OCC overview.
- [Agent guide](../../AGENTS.md) — verification loop and constraints.