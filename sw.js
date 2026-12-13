/* Mon Vol — garde l'appli, la carte et la 3D sur le téléphone pour le mode avion */
const CACHE = 'monvol-v23', TILES = 'monvol-tiles';
const LOCAL = ['./', 'index.html', 'app.css', 'app.js', 'data.js', 'scene3d.js', 'people3d.js', 'airport3d.js', 'd3-geo.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];
const REMOTE = [
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://cdn.jsdelivr.net/npm/datamaps@0.5.9/dist/datamaps.world.min.js',
  'https://cdn.jsdelivr.net/npm/echarts@4.9.0/map/js/world.js',
  'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&display=swap'
];
const LIVE = /adsb\.lol|adsb\.fi|airplanes\.live|opensky-network\.org|workers\.dev|tile\.openstreetmap\.org|api\.market|rapidapi\.com/;   // jamais en cache : toujours la dernière info

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(LOCAL.map(u => new Request(u, { cache: 'reload' })));   // toujours la dernière version
    await Promise.all(REMOTE.map(async u => {
      try { const r = await fetch(u, { mode: 'cors' }); if (!r.ok) throw new Error(r.status); await c.put(u, r); }
      catch (err) { try { await c.put(u, await fetch(u, { mode: 'no-cors' })); } catch (e2) { /* hors ligne : on réessaiera */ } }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== TILES) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (LIVE.test(u.hostname)) return;                       // radar et plan : toujours en direct
  if (u.hostname === 'gibs.earthdata.nasa.gov') {           // carte satellite : gardée pour l'avion
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok) (await caches.open(TILES)).put(req, r.clone()); return r; } catch (err) { return Response.error(); }
    })());
    return;
  }
  const same = u.origin === self.location.origin;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: same });
    if (hit && !same) return hit;                            // bibliothèques figées : le cache suffit
    const net = fetch(same ? new Request(req.url, { cache: 'no-cache' }) : req).then(r => { if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }               // appli : réponse immédiate, mise à jour en fond
    const r = await net;
    if (r) return r;
    if (req.mode === 'navigate') return (await c.match('index.html')) || Response.error();
    return Response.error();
  })());
});
