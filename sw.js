// 通信できるときは最新を取得し、圏外では保存した分を使う
const CACHE = 'pips-dojo-v17';
const FILES = ['./', 'index.html', 'style.css', 'src/app.js', 'src/lessons.js', 'src/logic.js', 'src/sim.js', 'src/remind.js', 'src/figs.js', 'src/glossary.js', 'src/terms.js', 'src/tools.js', 'src/missions.js', 'src/intros/index.js', 'src/intros/u1.js', 'src/intros/u2.js', 'src/intros/u3.js', 'src/intros/u4.js', 'src/intros/u5.js', 'src/intros/a.js', 'src/intros/b.js', 'src/intros/c.js', 'src/intros/d.js', 'src/intros/e.js', 'src/q.js', 'src/units/a.js', 'src/units/b.js', 'src/units/c.js', 'src/units/d.js', 'src/units/e.js', 'src/help.js', 'src/mascot.js', 'src/sound.js', 'src/effects.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pips-dojo-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith(fetch(request)
    .then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy));
      }
      return res;
    })
    .catch(async () => (await caches.match(request)) ?? Response.error()));
});
