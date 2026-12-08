// オフライン用のキャッシュ。ファイルを更新したら VERSION を上げる。
const VERSION = 'ikai-v0.15.12';
const FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'js/config.js', 'js/hex.js', 'js/engine.js', 'js/battle.js', 'js/ai.js', 'js/meta.js', 'js/icons.js', 'js/render.js', 'js/audio.js', 'js/screens.js', 'js/ui.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return res; }).catch(() => caches.match('index.html'))));
});
