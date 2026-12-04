/**
 * Trusted Types bootstrap - inline script, bundled with the other inline js.
 * 
 * Delegates to @localnerve/trusted-types-bootstrap (bootstrapTrustedTypes) to
 * register a Trusted Types policy under the reserved name `default`. Because
 * it is the default policy, every injection sink in the application (and in
 * web components like editable-object) is satisfied automatically without
 * call-site edits, while untrusted plain strings can no longer execute:
 *   - createHTML applies the industry-standard 6-char escape (& < > " ' `), so
 *     markup sinks render inert text instead of executing injected tags and the
 *     value stays safe in both element-content and attribute contexts.
 *   - createScriptURL only allows same-origin URLs, so code can never be loaded
 *     from another origin (<script src>, Workers, dynamic import()).
 *   - no createScript hook: eval() / new Function() remain blocked by CSP.
 * 
 * Also registers the app-named `jam-app-static` pass-through policy (for
 * static, author-controlled markup) and shims the API for browsers without
 * Trusted Types (e.g. Firefox < 148) with a passthrough effect: those browsers
 * ignore require-trusted-types-for, so plain strings pass through as before
 * and nothing throws.
 * 
 * This file must remain the first inline script in the page so the policy is
 * registered before any other code runs. It is hashed like every other inline
 * script in production builds (see src/build/html.js).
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

import { bootstrapTrustedTypes } from '@localnerve/trusted-types-bootstrap';

bootstrapTrustedTypes({
  // 'auto': register policies only when the CSP meta tag is present (prod)
  enforce: 'auto',
  // same-origin script URLs only
  scriptURLOrigins: ['self'],
  // Named policy for static, author-controlled markup that must render as real
  // HTML (e.g. the home page's no-data placeholder). Values passed through it
  // must never include user-influenced data - use the escaping default policy
  // for anything user-controlled. The name is registered by the bootstrap
  // package (node_modules, not scanned), so it is listed explicitly in the
  // build-time audit (src/build/html.js) to stay in the CSP allowlist.
  policies: {
    'jam-app-static': {
      hooks: { createHTML: html => String(html) },
      // The Trusted Types API has no getPolicy(name), so the helper receives
      // the registered policy. It is null when nothing was registered (dev
      // builds, old browsers): plain strings pass through.
      helper: (w, policy) => {
        /**
         * Create static, author-controlled markup as a trusted value when a
         * policy is registered; passthrough plain string otherwise.
         *
         * @param {String} html - Static, author-controlled markup.
         * @returns {TrustedHTML|String} The trusted value, or the input string.
         */
        w.trustedStaticHtml = html => policy ? policy.createHTML(html) : String(html);
      }
    }
  },
  logViolations: true,
  shimWhenUnavailable: true
});
