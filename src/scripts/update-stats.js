/**
 * Refresh the snapshot images and captions used by docs/stats.md.
 *
 * Screenshots EXISTING report output only -- it never runs tests, c8, or the
 * build itself. Intended for release-time use (`npm run stats:update`).
 * Required inputs (produced by `npm test` / c8 coverage runs / `npm run build`):
 *
 *   - test-results/audits/public-home-page-audit.html   (Lighthouse, from the audit tests)
 *   - test-results/coverage/<suite>/lcov-report/...     (Playwright client+SW coverage)
 *   - test-results/coverage/<conflict suite>/lcov-report/src/application/client/scripts/sw/index.html
 *                                                        (complementary SW coverage shot)
 *   - coverage/<datetime>/lcov-report/index.html        (backend c8 coverage)
 *   - stats/main.html, stats/sw.custom.html             (rollup visualizer, from any build)
 *
 * It also renders a terminal-style listing of the dist/ output file sizes
 * (replacing the old Finder screenshot at docs/images/disk-sizes.png), and
 * updates docs/stats.md in place: front matter Date, Lighthouse caption, the
 * intro provenance line, and the minified bundle-size captions computed from
 * the actual dist/ files.
 *
 * Usage: npm run stats:update [-- --dry-run] [--coverage-dir <dir>] [--backend-dir <dir>]
 *   --dry-run       print what would be captured/changed without writing anything
 *   --coverage-dir  Playwright coverage dir to shoot instead of auto-picking the newest
 *   --backend-dir   c8 report dir (parent of lcov-report) instead of the newest under coverage/
 *
 * Exit codes: 0 = ok, 1 = a required input is missing or docs/stats.md changed shape.
 *
 * Jam-build, a web application practical reference.
 * Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC
 * 
 * This file is part of Jam-build.
 * Jam-build is free software: you can redistribute it and/or modify it
 * under the terms of the GNU Affero General Public License as published by the Free Software
 * Foundation, either version 3 of the License, or (at your option) any later version.
 * Jam-build is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
 * without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU Affero General Public License for more details.
 * You should have received a copy of the GNU Affero General Public License along with Jam-build.
 * If not, see <https://www.gnu.org/licenses/>.
 * Additional terms under GNU AGPL version 3 section 7:
 * a) The reasonable legal notice of original copyright and author attribution must be preserved
 *    by including the string: "Copyright (c) 2025 Alex Grant <info@localnerve.com> (https://www.localnerve.com), LocalNerve LLC"
 *    in this material, copies, or source code of derived works.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const IMAGES_DIR = 'docs/images';
const STATS_DOC = 'docs/stats.md';
const AUDIT_REPORT = 'test-results/audits/public-home-page-audit.html';
// Deep pages inside one Playwright coverage run: SW sources vs the built dist.
const SW_COVERAGE_PAGE = path.join('lcov-report', 'src/application/client/scripts/sw/index.html');
const MAIN_COVERAGE_PAGE = path.join('lcov-report', 'dist/index.html');
// Complementary screenshot: same SW sources page, from the conflict-resolution suite run.
const CONFLICT_SUITE_PREFIX = 'coverage-conflict-resolution-tests-';

function log (msg) {
  console.log(`[update-stats] ${msg}`);
}

// --- input discovery ---------------------------------------------------

async function exists (p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

/** Newest subdirectory of `root` that contains relPath; optionally only dirs whose name starts with `namePrefix`. */
async function latestDirWithFile (root, relPath, namePrefix = '') {
  let candidates = [];
  try {
    const names = await fs.readdir(root);
    for (const name of names) {
      if (namePrefix && !name.startsWith(namePrefix)) continue;
      const dir = path.join(root, name);
      if (!(await exists(path.join(dir, relPath)))) continue;
      const st = await fs.stat(dir);
      if (st.isDirectory()) candidates.push({ dir, mtimeMs: st.mtimeMs });
    }
  } catch { /* no coverage root yet */ }
  candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return candidates.length ? candidates[0].dir : null;
}

async function findSources (opts) {
  const sources = {};

  sources.lighthouse = AUDIT_REPORT;

  if (opts['coverage-dir']) {
    sources.clientCoverage = path.resolve(opts['coverage-dir']);
  } else {
    // Need one run that covers BOTH the sw scripts and dist.
    const dir = await latestDirWithFile('test-results/coverage', SW_COVERAGE_PAGE);
    sources.clientCoverage = dir && (await exists(path.join(dir, MAIN_COVERAGE_PAGE))) ? dir : null;

    // Newest conflict-resolution suite run covering the same SW sources page as sw-coverage.png.
    sources.conflictCoverage = await latestDirWithFile('test-results/coverage', SW_COVERAGE_PAGE, CONFLICT_SUITE_PREFIX);
  }

  if (opts['backend-dir']) {
    sources.backendCoverage = path.resolve(opts['backend-dir']);
  } else {
    sources.backendCoverage = await latestDirWithFile('coverage', 'lcov-report/index.html');
  }

  sources.visualizerSw = 'stats/sw.custom.html';
  sources.visualizerMain = 'stats/main.html';

  return sources;
}

async function collectMissing (sources) {
  const missing = [];
  const check = async (key, hint) => {
    if (!sources[key] || !(await exists(sources[key]))) missing.push(`${hint}: ${sources[key] ?? '<not found>'}`);
  };
  await check('lighthouse', `Lighthouse audit report (${AUDIT_REPORT})`);
  await check('clientCoverage', `Playwright client coverage page (${SW_COVERAGE_PAGE} under test-results/coverage/<suite>)`);
  await check('conflictCoverage', `Conflict-resolution SW coverage page (${SW_COVERAGE_PAGE} under test-results/${CONFLICT_SUITE_PREFIX}<n>)`);
  await check('backendCoverage', 'Backend c8 report (coverage/<datetime>/lcov-report/index.html)');
  await check('visualizerSw', 'Rollup visualizer SW report -- run a build first');
  await check('visualizerMain', 'Rollup visualizer main report -- run a build first');
  return missing;
}

// --- dist sizes ---------------------------------------------------------

function humanSize (bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function kSize (bytes) {
  return `${Math.max(1, Math.round(bytes / 1024))}k`;
}

async function listDistFiles (distDir = 'dist') {
  const out = [];
  async function walk (dir, rel) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      const relPath = `${rel}/${entry.name}`;
      if (entry.isDirectory()) {
        await walk(full, relPath);
      } else if (entry.isFile()) {
        out.push({ rel: relPath, size: (await fs.stat(full)).size });
      }
    }
  }
  await walk(distDir, distDir); // rel paths keep the 'dist/' prefix used by the size regexes below
  return out;
}

// "Main" bundles = every dist/*.js except the two SW bundles -- how the
// original caption counted them ("6 bundles" for _admin/data/home/index/login/sw.reg).
function mainBundleSizes (files) {
  return files
    .filter((f) => /^dist\/[^/]+\.js$/.test(f.rel))
    .filter((f) => !/^dist\/sw\.(custom|main)[.-]/.test(f.rel))
    .map((f) => f.size);
}

function isSwCustom (rel) {
  return /^dist\/sw\.custom[^/]*\.js$/.test(rel);
}

const TERM_WIDTH = 46;

/** Terminal-styled listing of the dist tree, screenshotted to disk-sizes.png. */
function terminalListHtml (files, stampLabel) {
  // Group by top-level directory: root files first, then one block per subdir.
  const groups = new Map(); // null key = files directly in dist/
  for (const f of files) {
    const parts = f.rel.split('/');
    const group = parts.length > 2 ? parts[1] : null;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(f);
  }

  const lines = [];
  for (const [group, members] of [...groups].sort(([a], [b]) => (a ?? '').localeCompare(b ?? ''))) {
    if (lines.length) lines.push('');
    if (!group) {
      // Files directly in dist/, listed individually.
      for (const f of members) {
        lines.push(f.rel.padEnd(TERM_WIDTH) + humanSize(f.size).padStart(10));
      }
      continue;
    }
    // Subdirectories collapse to one subtotal row, like a Finder/du summary.
    const size = members.reduce((sum, f) => sum + f.size, 0);
    lines.push(`dist/${group}/`.padEnd(TERM_WIDTH) + `${humanSize(size).padStart(10)}  (${members.length} files)`);
  }

  const total = files.reduce((sum, f) => sum + f.size, 0);
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>dist file sizes</title>
<style>
  body { margin: 0; background: #1a1b26; }
  pre {
    display: inline-block; min-width: 100%; box-sizing: border-box; margin: 0; padding: 24px 28px;
    color: #c0caf5; font: 13px/1.5 "SFMono-Regular", Menlo, Consolas, monospace; white-space: pre;
  }
  .prompt { color: #9ece6a; }
  .head { color: #7aa2f7; }
  .subtotal { color: #565f89; }
  .total { color: #e0af68; font-weight: bold; }
</style></head>
<body><pre><span class="prompt">$</span> stats dist/ <span class="head">-- ${stampLabel}</span>

${lines.join('\n')}

<span class="total">${`${files.length} files, TOTAL`.padEnd(TERM_WIDTH)}${humanSize(total).padStart(10)}</span>
</pre></body></html>`;
}

// --- screenshots --------------------------------------------------------

const SHOTS = [
  {
    key: 'lighthouse', image: 'lighthouse.png', sourceOf: (s) => s.lighthouse,
    shot: { viewport: { width: 1600, height: 1250 }, fullPage: false, scale: 1, settleMs: 900 }
  },
  {
    key: 'swCoverage', image: 'sw-coverage.png', sourceOf: (s) => s.clientCoverage && path.join(s.clientCoverage, SW_COVERAGE_PAGE),
    shot: { viewport: { width: 1600, height: 900 }, fullPage: true, scale: 1, settleMs: 300 }
  },
  {
    key: 'conflictCoverage', image: 'sw-coverage-conflict.png', sourceOf: (s) => s.conflictCoverage && path.join(s.conflictCoverage, SW_COVERAGE_PAGE),
    shot: { viewport: { width: 1600, height: 900 }, fullPage: true, scale: 1, settleMs: 300 }
  },
  {
    key: 'mainCoverage', image: 'main-coverage.png', sourceOf: (s) => s.clientCoverage && path.join(s.clientCoverage, MAIN_COVERAGE_PAGE),
    shot: { viewport: { width: 1600, height: 900 }, fullPage: true, scale: 1, settleMs: 300 }
  },
  {
    key: 'backendCoverage', image: 'backend-coverage.png', sourceOf: (s) => s.backendCoverage && path.join(s.backendCoverage, 'lcov-report/index.html'),
    shot: { viewport: { width: 1600, height: 900 }, fullPage: true, scale: 1, settleMs: 300 }
  },
  {
    key: 'visualizerSw', image: 'sw.custom.png', sourceOf: (s) => s.visualizerSw,
    shot: { viewport: { width: 1640, height: 896 }, fullPage: false, scale: 2, settleMs: 500 }
  },
  {
    key: 'visualizerMain', image: 'main.png', sourceOf: (s) => s.visualizerMain,
    shot: { viewport: { width: 1640, height: 896 }, fullPage: false, scale: 2, settleMs: 500 }
  }
];

async function shoot (page, source, outPath, shot) {
  await page.setViewportSize(shot.viewport);
  await page.goto(pathToFileURL(path.resolve(source)).href, { waitUntil: 'networkidle' });
  if (shot.settleMs) await page.waitForTimeout(shot.settleMs); // score gauges / treemaps render client-side
  await page.screenshot({ path: outPath, fullPage: shot.fullPage });
}

// --- stats.md update ----------------------------------------------------

function todayLabel () {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function replaceOnce (doc, pattern, replacement, what) {
  const matches = doc.match(new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`));
  if (!matches || matches.length !== 1) {
    throw new Error(`stats.md no longer has exactly one ${what} line matching /${pattern.source}/ -- update the script`);
  }
  return doc.replace(pattern, replacement);
}

function updateStatsDoc (doc, sizes, stampLabel) {
  let out = doc;
  const date = todayLabel();
  out = replaceOnce(out, /^Date: .*$/m, `Date: ${date}`, 'front matter Date');
  out = replaceOnce(
    out,
    /^(?:Lighthouse logged in admin user|Public Lighthouse Run).*$/m, // tolerate re-runs on an already-refreshed doc
    'Public Lighthouse Run (incognito)  ',
    'lighthouse caption'
  );

  const { swCustom, mainSizes } = sizes;
  if (!swCustom) throw new Error('dist/sw.custom-*.js not found -- run a production build first');
  out = replaceOnce(
    out,
    /^Service Worker Custom Add-on Bundle \([^)]*\).*$/m,
    `Service Worker Custom Add-on Bundle (${kSize(swCustom)} minified disk size)  `,
    'sw.custom caption'
  );

  if (!mainSizes.length) throw new Error('no main bundles found in dist -- run a production build first');
  out = replaceOnce(
    out,
    /^Main Bundles \([^)]*\).*$/m,
    `Main Bundles (${mainSizes.length} bundles, ${kSize(Math.min(...mainSizes))} - ${kSize(Math.max(...mainSizes))} minified disk size)  `,
    'main bundles caption'
  );

  out = replaceOnce(
    out,
    /^Snapshots of project stats\..*$/m,
    `Snapshots of project stats. To generate the current stats yourself, run the \`npm test\` command. Production build stats are generated by \`npm run build\`. These screenshots were refreshed on ${date} with \`npm run stats:update\` (build stamp ${stampLabel}). See [Commands](commands.md) for more.`,
    'intro line'
  );
  return out;
}

// --- main ---------------------------------------------------------------

async function main () {
  const { values: opts } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      'coverage-dir': { type: 'string' },
      'backend-dir': { type: 'string' },
      help: { type: 'boolean', default: false }
    }
  });

  if (opts.help) {
    console.log('Usage: npm run stats:update [-- --dry-run] [--coverage-dir <dir>] [--backend-dir <dir>]');
    return;
  }

  const sources = await findSources(opts);
  const missing = await collectMissing(sources);
  if (missing.length) {
    log('Missing required inputs:');
    for (const m of missing) console.log(`  - ${m}`);
    process.exitCode = 1;
    return;
  }

  // Sizes + captions come from the current dist.
  const files = await listDistFiles();
  const swCustomFile = files.find((f) => isSwCustom(f.rel));
  const sizes = { swCustom: swCustomFile ? swCustomFile.size : null, mainSizes: mainBundleSizes(files) };

  const stampLabel = new Date().toISOString().slice(0, 10);
  const docOld = await fs.readFile(STATS_DOC, 'utf8');
  const docNew = updateStatsDoc(docOld, sizes, stampLabel);

  log('Plan:');
  for (const t of SHOTS) {
    console.log(`  ${t.image.padEnd(20)} <- ${path.relative('.', path.resolve(t.sourceOf(sources)))}`);
  }
  console.log(`  disk-sizes.png       <- generated terminal-style listing of dist/ (${files.length} files)`);

  const oldLines = docOld.split('\n');
  let docChanged = false;
  docNew.split('\n').forEach((line, i) => {
    if (oldLines[i] !== line && oldLines[i] !== undefined) {
      docChanged = true;
      console.log(`  stats.md L${i + 1}:`);
      console.log(`    - ${oldLines[i]}`);
      console.log(`    + ${line}`);
    }
  });
  if (!docChanged) log('stats.md content unchanged');

  if (opts['dry-run']) {
    log('Dry run -- nothing written.');
    return;
  }

  const browser = await chromium.launch({ headless: true });
  try {
    for (const t of SHOTS) {
      const context = await browser.newContext({ deviceScaleFactor: t.shot.scale });
      const page = await context.newPage();
      await shoot(page, t.sourceOf(sources), path.join(IMAGES_DIR, t.image), t.shot);
      log(`captured ${IMAGES_DIR}/${t.image}`);
      await context.close();
    }

    // Terminal-style disk sizes listing.
    const tmpHtml = path.join('tmp', 'update-stats-disk-sizes.html');
    await fs.mkdir('tmp', { recursive: true });
    await fs.writeFile(tmpHtml, terminalListHtml(files, stampLabel));
    const context = await browser.newContext({ viewport: { width: 760, height: 800 } });
    const page = await context.newPage();
    await page.goto(pathToFileURL(path.resolve(tmpHtml)).href);
    await page.screenshot({ path: path.join(IMAGES_DIR, 'disk-sizes.png'), fullPage: true });
    log(`captured ${IMAGES_DIR}/disk-sizes.png`);
    await context.close();
  } finally {
    await browser.close();
  }

  if (docChanged) {
    await fs.writeFile(STATS_DOC, docNew);
    log(`updated ${STATS_DOC}`);
  }
}

main().catch((err) => {
  console.error(`[update-stats] ${err.message}`);
  process.exitCode = 1;
});