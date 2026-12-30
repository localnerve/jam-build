/**
 * Tests for the inline service worker update detector (inline/sw.js)
 *
 * The detector observes registration.waiting with local-only APIs and raises
 * the install prompt even when the fingerprinted sw.reg.js is gone (404 after
 * a deploy). These tests stub the service worker APIs so a waiting worker can
 * be simulated without a real deploy; register() is stubbed too so no real
 * worker installs and only the inline detector can raise a prompt.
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
/* global window, location */

import http from 'node:http';
import { test, expect } from '#test/fixtures.js';

/**
 * Stub the service worker APIs the detector observes.
 *
 * getRegistration resolves a fake registration with a waiting worker whose
 * scriptURL is the same as the active worker's, as it always is on this site.
 * With hasActive false, there is no active worker, as in a first install.
 * register is stubbed so workbox-window in sw.reg.js receives a
 * registration with no waiting worker and stays silent, and so no real
 * worker claims control mid-test.
 *
 * @param {import('@playwright/test').Page} page - Playwright page
 * @param {Boolean} hasActive - true when a worker is already active, meaning
 *   the waiting worker is an update
 */
async function stubServiceWorker (page, hasActive) {
  await page.addInitScript(({ hasActive }) => {
    if (!('serviceWorker' in navigator)) {
      return;
    }

    const scriptURL = `${location.origin}/sw.main.js`;
    const fakeRegistration = {
      waiting: {
        scriptURL,
        postMessage: message => {
          window.__skipWaitingMessage = message;
        }
      },
      active: hasActive ? { scriptURL } : null,
      addEventListener: () => {}
    };

    navigator.serviceWorker.getRegistration = () => {
      window.__waitingChecks = (window.__waitingChecks || 0) + 1;
      return Promise.resolve(fakeRegistration);
    };
    navigator.serviceWorker.register = () => Promise.resolve({
      waiting: null,
      active: null,
      addEventListener: () => {}
    });
  }, { hasActive });
}

// No coverage hooks (see coverage.js): this suite stubs the service worker
// APIs, so the service worker coverage handshake in stopJS would never
// resolve. Page scripts are only partially exercised here.
test.describe('inline service worker update detector', () => {
  let baseUrl;

  test.beforeAll(() => {
    baseUrl = process.env.BASE_URL;
  });

  test('prompts to install a waiting worker and posts SKIP_WAITING on accept', async ({ page }) => {
    await stubServiceWorker(page, true);
    await page.goto(baseUrl);

    const prompt = page.locator('.pp-prompt');
    await expect(prompt).toHaveClass(/\bshow\b/);
    await expect(prompt).toHaveClass(/\binstall\b/);

    await page.locator('.pp-install .pp-action').click();
    await page.waitForFunction(() => window.__skipWaitingMessage?.type === 'SKIP_WAITING');
  });

  test('stays silent when the waiting worker is a first install', async ({ page }) => {
    await stubServiceWorker(page, false);
    await page.goto(baseUrl);

    // The parse-time and pageshow checks both ran: the detector observed the
    // registration and correctly declined to prompt.
    await page.waitForFunction(() => window.__waitingChecks >= 2);
    await expect(page.locator('.pp-prompt')).not.toHaveClass(/\binstall\b/);
  });

  // No stubs: a real worker is installed, then a new version is deployed and the
  // page's fingerprinted registration script is gone. The site is served through
  // a local proxy, because the browser's own update fetch can't be routed.
  test('prompts and reloads for a real update when sw.reg.js is gone', async ({ page, request }) => {
    const site = { version: 1, hasRegScript: true };
    const proxy = http.createServer(async (req, res) => {
      if (!site.hasRegScript && req.url.startsWith('/sw.reg')) {
        res.writeHead(404).end();
        return;
      }
      try {
        const response = await request.get(new URL(req.url, baseUrl).href);
        const headers = response.headers();
        for (const name of ['content-encoding', 'content-length', 'transfer-encoding']) {
          delete headers[name];
        }
        if (req.url.startsWith('/sw.reg')) {
          headers['cache-control'] = 'no-store'; // or the http cache hides the 404
        }
        const body = await response.body();
        const suffix = req.url === '/sw.main.js' ? `\n// version ${site.version}` : '';
        res.writeHead(response.status(), headers).end(Buffer.concat([body, Buffer.from(suffix)]));
      } catch {
        res.destroy(); // the app or the test closed the request
      }
    });
    await new Promise(resolve => { proxy.listen(0, '127.0.0.1', resolve); });

    try {
      await page.goto(`http://127.0.0.1:${proxy.address().port}/`);
      await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

      site.version = 2;
      site.hasRegScript = false;
      await page.reload(); // a return visit, the browser finds the new worker
      await page.evaluate(() => { window.__beforeUpdate = true; });

      await expect(page.locator('.pp-prompt')).toHaveClass(/\binstall\b/, { timeout: 15000 });
      await page.locator('.pp-install .pp-action').click();

      await page.waitForFunction(() => !window.__beforeUpdate);
      await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration()
        .then(registration => Boolean(registration.waiting)))).toBe(false);
    } finally {
      proxy.closeAllConnections();
      await new Promise(resolve => { proxy.close(resolve); });
    }
  });
});
