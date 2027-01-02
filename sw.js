'use strict';

/* LISAN PWA service worker.
   Shell is precached so the app opens offline; the course page and the audio
   are cached the first time they are used. Range requests are passed straight
   through so audio seeking keeps working.
   The precache holds only what the app cannot refetch cheaply later: the fonts,
   the icons, the catalogues and the small startup audio. The engine, main.dart.js
   and the sound engine are fetched by the app itself on the first load and land
   in the runtime cache there, so precaching them as well made the install race
   the boot for the same ~12 MB. The licence text, the unused chromium canvaskit
   copy and the iOS launch images rode along for nothing and are gone too. */

/* The build stamp. It changes on every deploy, even when nothing else in this
   file does: a worker only updates when these bytes change, so a deploy that
   left this line alone would leave every open app on the previous build. */
const VERSION = 'lisan-pwa-20261305000000';
const SHELL_CACHE = VERSION + '-shell';
const RUNTIME_CACHE = VERSION + '-runtime';

const SHELL = [
  "./",
  ".last_build_id",
  "assets/AssetManifest.bin",
  "assets/AssetManifest.bin.json",
  "assets/FontManifest.json",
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
  "assets/packages/flutter_soloud/web/libflutter_soloud_plugin.js",
  "assets/packages/material_ui/shaders/ink_sparkle.frag",
  "assets/shaders/ink_sparkle.frag",
  "assets/shaders/stretch_effect.frag",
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
  "manifest.json",
  "version.json"
];

/* The install must finish even when the network does not. A precache request
   that never settles used to hold install open for as long as the socket lived,
   so the new worker stayed in "installing", skipWaiting was never reached, and
   a returning guest kept the previous build with no controllerchange to react
   to. Every request now gives up after INSTALL_REQUEST_MS, and the whole
   precache gives up after INSTALL_DEADLINE_MS: whatever has landed by then is
   kept, the rest stays for the runtime cache to pick up on first use. */
const INSTALL_REQUEST_MS = 15000;
const INSTALL_DEADLINE_MS = 30000;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const live = new Set();
    const grab = async (url) => {
      const ctl = new AbortController();
      live.add(ctl);
      const timer = setTimeout(() => ctl.abort(), INSTALL_REQUEST_MS);
      try {
        const res = await fetch(new Request(url, { cache: 'reload', signal: ctl.signal }));
        if (res && res.ok) await cache.put(url, res);
      } catch (e) {
        /* a missing, slow or aborted optional file must not fail or stall the install */
      } finally {
        clearTimeout(timer);
        live.delete(ctl);
      }
    };
    const deadline = setTimeout(() => live.forEach((c) => c.abort()), INSTALL_DEADLINE_MS);
    await Promise.race([
      Promise.all(SHELL.map(grab)),
      new Promise((resolve) => setTimeout(resolve, INSTALL_DEADLINE_MS)),
    ]);
    clearTimeout(deadline);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    /* An upgrade replaces an older worker, and the page it left on screen is
       the older build. That page may also predate the update listener in
       index.html, so it would sit there until a manual reload. Move every open
       window onto this build once. A first install has no earlier worker and
       no older cache, and must not reload the page it just started. */
    const upgrade = keys.some((k) => k.startsWith('lisan-pwa-'));
    await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE)
      .map((k) => caches.delete(k)));
    await self.clients.claim();
    if (!upgrade) return;
    const windows = await self.clients.matchAll({ type: 'window' });
    await Promise.all(windows.map((c) => c.navigate(c.url).catch(() => {})));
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





