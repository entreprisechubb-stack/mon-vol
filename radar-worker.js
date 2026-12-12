// Relais radar de Mon Vol (Cloudflare Worker, gratuit)
// Va chercher les avions en direct sur adsb.lol (ou adsb.fi / OpenSky) et les renvoie à l'appli.
// Il ne relaie que ces services-là, et seulement pour le site de Mon Vol.
const ALLOW = ['api.adsb.lol', 'opendata.adsb.fi', 'opensky-network.org'];
const SITES = ['https://entreprisechubb-stack.github.io'];

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': SITES.includes(origin) ? origin : SITES[0],
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Vary': 'Origin'
    };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    let target;
    try { target = new URL(new URL(req.url).searchParams.get('u')); }
    catch (e) { return new Response('Relais radar Mon Vol : OK', { status: 200, headers: cors }); }
    if (target.protocol !== 'https:' || !ALLOW.includes(target.hostname)) {
      return new Response('Service non autorisé', { status: 403, headers: cors });
    }
    try {
      const r = await fetch(target.toString(), { headers: { 'User-Agent': 'MonVol/1.0 (radar perso)', 'Accept': 'application/json' } });
      const h = new Headers(cors);
      h.set('Content-Type', r.headers.get('Content-Type') || 'application/json');
      h.set('Cache-Control', 'no-store');
      return new Response(r.body, { status: r.status, headers: h });
    } catch (e) {
      return new Response('Service radar injoignable', { status: 502, headers: cors });
    }
  }
};
