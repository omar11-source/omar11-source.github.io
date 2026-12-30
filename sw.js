'use strict';

/* LISAN PWA service worker.
   Shell is precached so the app opens offline; the course page and the audio
   are cached the first time they are used. Range requests are passed straight
   through so audio seeking keeps working. */

const VERSION = 'lisan-pwa-20261230013631';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';

const SHELL = [
  "./",
  ".last_build_id",
  "assets/AssetManifest.bin",
  "assets/AssetManifest.bin.json",
  "assets/FontManifest.json",
  "assets/NOTICES",
  "assets/assets/a1-catalog.json",
  "assets/assets/alphabet.json",
  "assets/assets/audio/ar/alphabet.ogg",
  "assets/assets/audio/ru/01.wav",
  "assets/assets/audio/ru/02.wav",
  "assets/assets/audio/ru/03.wav",
  "assets/assets/audio/ru/04.wav",
  "assets/assets/audio/ru/05.wav",
  "assets/assets/audio/ru/06.wav",
  "assets/assets/audio/ru/07.wav",
  "assets/assets/audio/ru/08.wav",
  "assets/assets/audio/ru/09.wav",
  "assets/assets/audio/ru/10.wav",
  "assets/assets/audio/ru/11.wav",
  "assets/assets/audio/ru/12.wav",
  "assets/assets/audio/ru/13.wav",
  "assets/assets/audio/ru/14.wav",
  "assets/assets/audio/ru/15.wav",
  "assets/assets/audio/ru/16.wav",
  "assets/assets/audio/ru/17.wav",
  "assets/assets/audio/ru/18.wav",
  "assets/assets/audio/ru/19.wav",
  "assets/assets/audio/ru/20.wav",
  "assets/assets/audio/ru/21.wav",
  "assets/assets/audio/ru/22.wav",
  "assets/assets/audio/ru/23.wav",
  "assets/assets/audio/ru/24.wav",
  "assets/assets/audio/ru/25.wav",
  "assets/assets/audio/ru/26.wav",
  "assets/assets/audio/ru/27.wav",
  "assets/assets/audio/ru/28.wav",
  "assets/assets/audio/ru/29.wav",
  "assets/assets/audio/ru/30.wav",
  "assets/assets/audio/ru/31.wav",
  "assets/assets/audio/ru/32.wav",
  "assets/assets/audio/ru/33.wav",
  "assets/assets/brand/google.png",
  "assets/assets/brand/open-book.png",
  "assets/assets/brand/telegram.png",
  "assets/assets/fonts/NotoSans.ttf",
  "assets/assets/fonts/NotoSansArabic.ttf",
  "assets/assets/fonts/NotoSansMath.ttf",
  "assets/assets/licenses/CC-BY-SA-3.0.txt",
  "assets/assets/licenses/GFDL-1.2.txt",
  "assets/assets/licenses/NOTO-LICENSE.txt",
  "assets/assets/licenses/audio-provenance.json",
  "assets/fonts/MaterialIcons-Regular.otf",
  "assets/fonts/fallback/Roboto-Regular.ttf",
  "assets/packages/flutter_soloud/web/init_module.dart.js",
  "assets/packages/flutter_soloud/web/libflutter_soloud_plugin.js",
  "assets/packages/flutter_soloud/web/libflutter_soloud_plugin.wasm",
  "assets/packages/flutter_soloud/web/worker.dart.js",
  "assets/packages/material_ui/shaders/ink_sparkle.frag",
  "assets/shaders/ink_sparkle.frag",
  "assets/shaders/stretch_effect.frag",
  "canvaskit/canvaskit.js",
  "canvaskit/canvaskit.wasm",
  "canvaskit/chromium/canvaskit.js",
  "canvaskit/chromium/canvaskit.wasm",
  "favicon.png",
  "flutter.js",
  "flutter_bootstrap.js",
  "icons/Icon-192.png",
  "icons/Icon-512.png",
  "icons/Icon-maskable-192.png",
  "icons/Icon-maskable-512.png",
  "icons/apple-touch-icon-180.png",
  "index.html",
  "lisan-pilot-config.json",
  "main.dart.js",
  "manifest.json",
  "splash/1080x2340.png",
  "splash/1125x2436.png",
  "splash/1170x2532.png",
  "splash/1179x2556.png",
  "splash/1242x2688.png",
  "splash/1284x2778.png",
  "splash/1290x2796.png",
  "splash/750x1334.png",
  "splash/828x1792.png",
  "version.json"
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL.map(async (url) => {
      try {
        const res = await fetch(new Request(url, { cache: 'reload' }));
        if (res && res.ok) await cache.put(url, res);
      } catch (e) {
        /* a missing optional file must not fail the install */
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
      .map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

function isCacheable(res) {
  return res && res.ok && res.status === 200 && res.type !== 'opaque';
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.headers.has('range')) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (isCacheable(fresh)) {
          const cache = await caches.open(SHELL_CACHE);
          cache.put('index.html', fresh.clone());
        }
        return fresh;
      } catch (e) {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match('index.html')) || (await cache.match('./')) ||
          new Response('offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }

  /* Code and data go to the network first: a cached main.dart.js or catalog
     served next to a fresh index.html is how a deploy turns into a blank or
     stale screen. Media stays cache-first because it never changes in place. */
  const isCode = /\.(?:html|js|json|css|bin)$/.test(url.pathname) || url.pathname.endsWith('.bin.json');

  if (isCode) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      try {
        const res = await fetch(req);
        if (isCacheable(res)) cache.put(req, res.clone());
        return res;
      } catch (e) {
        const hit = (await cache.match(req)) || (await (await caches.open(SHELL_CACHE)).match(req));
        if (hit) return hit;
        throw e;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(RUNTIME_CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    const shell = await caches.open(SHELL_CACHE);
    const shellHit = await shell.match(req);
    if (shellHit) return shellHit;
    const res = await fetch(req);
    if (isCacheable(res)) cache.put(req, res.clone());
    return res;
  })());
});
