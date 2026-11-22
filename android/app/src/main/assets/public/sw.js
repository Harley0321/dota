/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-5d155c7a'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "43817548bbda531a38ad0ec57c1a85e5"
  }, {
    "url": "pwa-512x512.png",
    "revision": "5959c79466ea390763ce6f17b6023bcd"
  }, {
    "url": "pwa-192x192.png",
    "revision": "2e79fc51ea54d5f5dbb191628ddc7596"
  }, {
    "url": "index.html",
    "revision": "ca7641eadcecca3b08e61a27f13e6771"
  }, {
    "url": "icon.svg",
    "revision": "99c7eb9cac3f9de394457243b785517d"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "796c772de10a81b2b1877c54d5dac535"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/index-fd6FIrgN.js",
    "revision": null
  }, {
    "url": "assets/index-D8tDxtOS.css",
    "revision": null
  }, {
    "url": "src/assets/images/hero_crystal_maiden_official.png",
    "revision": "5d518b2ef22a"
  }, {
    "url": "src/assets/images/hero_drow_official.png",
    "revision": "78cd885a0cb7"
  }, {
    "url": "src/assets/images/hero_earthshaker_official.png",
    "revision": "2d6b58ea1809"
  }, {
    "url": "src/assets/images/hero_invoker_official.png",
    "revision": "3053aed297aa"
  }, {
    "url": "src/assets/images/hero_juggernaut_official.png",
    "revision": "4ada3e8ce08d"
  }, {
    "url": "src/assets/images/hero_lina_official.png",
    "revision": "7ecf56ac2c26"
  }, {
    "url": "src/assets/images/hero_phantom_assassin_official.png",
    "revision": "2f11d8bfd739"
  }, {
    "url": "src/assets/images/hero_sniper_official.png",
    "revision": "4897c351e6b1"
  }, {
    "url": "src/assets/images/hero_sven_official.png",
    "revision": "1948afcca345"
  }, {
    "url": "src/assets/images/hero_zeus_official.png",
    "revision": "e804cef0b93d"
  }, {
    "url": "src/assets/images/title_bg_1795323665904.jpg",
    "revision": "d51aa936f10d"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "796c772de10a81b2b1877c54d5dac535"
  }, {
    "url": "icon.svg",
    "revision": "99c7eb9cac3f9de394457243b785517d"
  }, {
    "url": "pwa-192x192.png",
    "revision": "2e79fc51ea54d5f5dbb191628ddc7596"
  }, {
    "url": "pwa-512x512.png",
    "revision": "5959c79466ea390763ce6f17b6023bcd"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "43817548bbda531a38ad0ec57c1a85e5"
  }, {
    "url": "manifest.webmanifest",
    "revision": "06900ee23d24192e397bb405e2617127"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^\/src\/assets\/images\/.*/i, new workbox.CacheFirst({
    "cacheName": "hero-artwork-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 64,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(({
    sameOrigin,
    url
  }) => sameOrigin && !url.pathname.startsWith("/api/") && !url.pathname.endsWith("sw.js"), new workbox.NetworkFirst({
    "cacheName": "app-runtime-cache",
    "networkTimeoutSeconds": 3,
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 256,
      maxAgeSeconds: 2592000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
