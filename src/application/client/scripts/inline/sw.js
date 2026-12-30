/**
 * Service worker related inline code.
 * 
 * ServiceWorker 'message' handler, Why here?
 * Per https://developers.google.com/web/tools/workbox/modules/workbox-broadcast-update:
 *   "Make sure to add the message event listener before the DOMContentLoaded event, 
 *    as browsers will queue messages received early in the page load (before your JavaScript code has had a chance to run)
 *    up until (but not after) the DOMContentLoaded event."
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

/**
 * Service Worker Message Handler
 * Handle early messages from sw to the page.
 *
 * @param {Event} event - Message Event
 * @param {Object} event.data - Service Worker message data envelope
 * @param {String} event.data.meta - Identifier for the message
 * @param {String} [event.data.payload] - A message payload
 */
function swMessageHandler (event) {
  const msgId = event?.data?.meta;
  const payload = event?.data?.payload;

  switch (msgId) {
    case 'workbox-broadcast-update':
      window.App.exec('pageUpdatePrompt');
      break;

    case 'database-update-required':
      window.App.exec('pageReloadOnUpdate', {
        args: {
          isUpdate: true,
          duration: 1000
        }
      });
      break;

    case 'database-data-update':
      window.App.exec('pageDataUpdate', {
        args: payload
      });
      break;
    
    default:
      break;
  }
}

/**
 * Inline waiting-service-worker detector.
 *
 * sw.reg.js (workbox-window) normally raises the install prompt when a new
 * service worker installs and waits. But sw.reg.js is fingerprinted and
 * removed on deploy: an already-open cached page can 404 on it, and then
 * nothing page-side notices the new worker the browser has already installed
 * (the browser checks the unfingerprinted, must-revalidate sw.main.js on
 * every navigation, independent of any page script).
 *
 * This detector lives in the inline bundle, so it cannot 404. It only
 * observes local browser state: getRegistration() is a local lookup and
 * postMessage to an installed worker is local IPC — neither makes a network
 * request. Offline the browser cannot install a new worker, so there is
 * nothing to detect; activating an already-installed worker is offline-safe
 * (workbox precache installs are all-or-nothing and the runtime cache is
 * shared across versions).
 */
let skipWaitingSent = false;
let watchingForUpdate = false;
let promptedWorker = null;

/**
 * Raise the install prompt when a service worker is installed and waiting.
 * Runs at page parse, on every pageshow (including bfcache restores, which
 * can surface installs from other tabs), and whenever an in-progress install
 * changes state.
 */
function checkForWaitingUpdate () {
  navigator.serviceWorker.getRegistration().then(registration => {
    if (!registration) {
      return;
    }

    // Watch for an install that starts after this page loaded.
    if (!watchingForUpdate) {
      watchingForUpdate = true;
      registration.addEventListener('updatefound', () => {
        const installing = registration.installing;
        if (installing) {
          installing.addEventListener('statechange', checkForWaitingUpdate);
        }
      });
    }

    // A worker waiting behind an active one is always a genuine update: the
    // browser only installs a worker whose script bytes changed. The script
    // urls can't tell versions apart, every version is /sw.main.js.
    // With no active worker, this is a first install about to activate.
    const waiting = registration.waiting;
    if (!waiting || !registration.active) {
      return;
    }

    // Several triggers can see the same waiting worker, ask once per page view.
    if (waiting === promptedWorker) {
      return;
    }
    promptedWorker = waiting;

    window.App.exec('pageInstallPrompt', {
      args: {
        startInstall: () => {
          skipWaitingSent = true;
          waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    });
  }).catch(() => {
    // getRegistration rejects only in exceptional cases; nothing to update.
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', swMessageHandler);

  // Inline waiting detector — cannot 404, unlike fingerprinted sw.reg.js.
  checkForWaitingUpdate();
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      promptedWorker = null; // restored from bfcache, prompts were cleared
    }
    checkForWaitingUpdate();
  });

  // Mirror sw.reg.js: after the user accepts an update and the new worker
  // takes control, reload to serve the updated version. Only after this page
  // posted SKIP_WAITING, so a first-visit claim or an out-of-band activation
  // never triggers an unexpected reload.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (skipWaitingSent) {
      window.App.exec('pageReloadOnUpdate', {
        args: {
          isUpdate: true,
          duration: 1500
        }
      });
    }
  });

  // defer install prompt
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    const installPromptEvent = new CustomEvent('installPromptAvailable', { detail: e });
    window.App.add('installPromptEvent', () => {
      document.dispatchEvent(installPromptEvent);
    });
  });
}