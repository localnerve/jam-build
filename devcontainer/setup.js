/**
 * Setup the devcontainer.
 * A one-time setup to extend the devcontainer caddy service with our project's named RPs and aliases.
 * Run inside the devcontainer only.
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
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

if (process.env.DEVCONTAINER !== 'true') {
  console.log('Not in devcontainer — skipping Caddy registration.');
  process.exit(0);
}

const src = path.resolve('./devcontainer/jam-build.Caddyfile');
const dest = '/etc/caddy/conf.d/jam-build.Caddyfile';

// Caddy cannot serve the same hostname from two site blocks, and other
// projects in the shared devcontainer (e.g. localnerve-com) may have
// registered one of our addresses in their own conf.d file. Strip our
// addresses from other projects' files before installing ours — whichever
// setup.js ran last owns the hostnames. Unrelated site blocks in those
// files are left intact; a file is removed only if no content remains.
const config = fs.readFileSync(src, 'utf8');
const siteAddresses = [ ...config.matchAll(/^(\S+)\s*\{/gm) ].map(m => m[1]);

function stripSiteBlocks (text, addresses) {
  const kept = [];
  // Brace depth, >0 while inside a stripped site block. Site blocks may
  // contain nested blocks (e.g. reverse_proxy health checks), so a simple
  // "skip until }" would leave the outer closing brace behind.
  let depth = 0;
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (depth === 0 && trimmed.includes('{') && addresses.some(a => trimmed.startsWith(a))) {
      depth = (trimmed.match(/{/g) || []).length - (trimmed.match(/}/g) || []).length;
      continue;
    }
    if (depth > 0) {
      depth += (trimmed.match(/{/g) || []).length;
      depth -= (trimmed.match(/}/g) || []).length;
      continue;
    }
    kept.push(line);
  }
  return kept.join('\n');
}

const confDir = path.dirname(dest);
for (const entry of fs.readdirSync(confDir)) {
  if (!entry.endsWith('.Caddyfile')) continue;
  const other = path.join(confDir, entry);
  if (other === dest) continue;
  const text = fs.readFileSync(other, 'utf8');
  if (!siteAddresses.some(a => text.includes(a))) continue;
  const stripped = stripSiteBlocks(text, siteAddresses).replace(/\n{3,}/g, '\n\n').trimEnd();
  const hasContent = stripped.split('\n')
    .some(line => line.trim() !== '' && !line.trim().startsWith('#'));
  if (hasContent) {
    fs.writeFileSync(other, `${stripped}\n`);
    console.log(`Stripped our site blocks from ${other}.`);
  } else {
    fs.unlinkSync(other);
    console.log(`Removed ${other} (only claimed our site addresses).`);
  }
}

fs.copyFileSync(src, dest);
console.log(`Installed ${dest}`);

// Trigger a reload — Caddy's admin API is reachable directly since
// dev-workstation and caddy share the devcontainer network.
// Uses node:http rather than fetch: fetch (undici) sends a
// Sec-Fetch-Mode: cors header, which Caddy's admin endpoint rejects with
// 403 ("client is not allowed to access from origin ''").
function postLoad (body) {
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '172.19.0.2',
      port: 2019,
      method: 'POST',
      path: '/load',
      headers: { 'Content-Type': 'text/caddyfile' }
    }, res => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

const resp = await postLoad(fs.readFileSync('/etc/caddy/Caddyfile', 'utf8'));

if (resp.status !== 200) {
  throw new Error(`Caddy reload failed: ${resp.status} ${resp.body}`);
}
console.log('Caddy reloaded.');