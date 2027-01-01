// Caches only the empty app shell. Private rows and pictures are never cached here.
const CACHE = 'shell-v74';
const BASE = 'https://aaylzzlymgpkygndlnqs.supabase.co/storage/v1/object/public/app/v74/'; // work/release.mjs fills in the address of the app files
const SHELL = ['./', ...['app.css', 'tabs.css', 'app.js', 'room.js', 'room.css', 'fx.js', 'rooms-data.js', 'lines.js', 'talk.js', 'sfx.js', 'money.js', 'sfx/switch.mp3', 'sfx/click.mp3', 'fonts/rooms.css', 'schedule.js', 'store.js', 'config.js', 'vendor/supabase.js', 'fonts/plex.css', 'icon-192.png'].map(f => BASE + f)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const ours = url.origin === location.origin || (BASE && e.request.url.startsWith(BASE));
  if (e.request.method !== 'GET' || e.request.headers.has('range') || !ours || url.pathname.includes('/private/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
