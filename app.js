/* Mon Vol — appli principale : vol, GPS hors-ligne, carte, démo, radar */
{
'use strict';
const D = window.MV_DATA;
const $ = s => document.querySelector(s);
const rad = Math.PI / 180, RKM = 6371;
const inFrame = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
const URLS = {
  three: 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  world: ['https://cdn.jsdelivr.net/npm/datamaps@0.5.9/dist/datamaps.world.min.js',
          'https://cdn.jsdelivr.net/npm/echarts@4.9.0/map/js/world.js']
};

/* ---------- mémoire du téléphone ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('monvol.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('monvol.' + k, JSON.stringify(v)); } catch (e) {} }
};

const AP = Object.fromEntries(D.airports.map(a => [a.code, a]));
const LAYOUTS = {
  court: { nom: 'Moyen-courrier', groups: [3, 3], letters: 'ABCDEF', rows: 30, r: 2.0, pitch: 0.78, wing: [10, 19] },
  long: { nom: 'Long-courrier', groups: [3, 3, 3], letters: 'ABCDEFHJK', rows: 42, r: 2.9, pitch: 0.8, wing: [15, 27] }
};
const SKIN = ['#f8dcc8', '#eec2a0', '#d9a27a', '#b57b52', '#8c5a3a', '#5b3926'];
const HAIRC = ['#1b1411', '#3b2617', '#6b4423', '#a3612b', '#dcb46b', '#ece1c6', '#9e9e9e', '#c8432f'];
const TOPS = ['#ff6a45', '#2f80ed', '#27ae60', '#f2c94c', '#9b51e0', '#f1f1f1', '#232a33', '#1f3a68', '#e86aa6', '#8a8f5a', '#7b2337'];
const GENRES = [['h', 'Homme'], ['f', 'Femme']];
const HAIRS = [['court', 'Court'], ['degrade', 'Dégradé'], ['herisse', 'Hérissé'], ['long', 'Long'], ['queue', 'Queue de cheval'], ['chignon', 'Chignon'], ['boucles', 'Boucles'], ['afro', 'Afro'], ['tresses', 'Tresses'], ['crete', 'Crête'], ['chauve', 'Chauve']];
const BEARDS = [['aucune', 'Aucune'], ['courte', 'De 3 jours'], ['barbe', 'Barbe'], ['moustache', 'Moustache'], ['bouc', 'Bouc']];
const STYLES = [['tshirt', 'T-shirt'], ['sweat', 'Sweat à capuche'], ['chemise', 'Chemise'], ['costume', 'Costume'], ['doudoune', 'Doudoune'], ['robe', 'Robe']];
const TAILLES = [['0', 'Petite'], ['1', 'Moyenne'], ['2', 'Grande']], CORPUS = [['0', 'Mince'], ['1', 'Moyenne'], ['2', 'Forte']];
const ACCS = [['aucun', 'Aucun'], ['casque', 'Casque audio'], ['casquette', 'Casquette'], ['lunettes', 'Lunettes'], ['solaires', 'Lunettes de soleil'], ['bonnet', 'Bonnet'], ['chapeau', 'Chapeau'], ['masque', 'Masque de nuit']];
const PRESETS = [
  { g: 'h', skin: 1, hair: 'degrade', hairC: 0, beard: 'courte', style: 'sweat', top: 7, acc: 'casque' },
  { g: 'f', skin: 1, hair: 'long', hairC: 2, beard: 'aucune', style: 'tshirt', top: 0, acc: 'aucun' },
  { g: 'h', skin: 3, hair: 'court', hairC: 0, beard: 'barbe', style: 'chemise', top: 9, acc: 'aucun' },
  { g: 'f', skin: 4, hair: 'tresses', hairC: 0, beard: 'aucune', style: 'doudoune', top: 4, acc: 'lunettes' },
  { g: 'h', skin: 5, hair: 'chauve', hairC: 0, beard: 'bouc', style: 'costume', top: 6, acc: 'solaires' },
  { g: 'f', skin: 0, hair: 'queue', hairC: 4, beard: 'aucune', style: 'sweat', top: 8, acc: 'bonnet' },
  { g: 'h', skin: 0, hair: 'court', hairC: 6, beard: 'moustache', style: 'chemise', top: 10, acc: 'chapeau' },
  { g: 'h', skin: 2, hair: 'afro', hairC: 1, beard: 'aucune', style: 'tshirt', top: 2, acc: 'casque' }
];
function loadPerso() {
  const saved = LS.get('perso', null);
  if (saved && !saved.g) Object.assign(saved, { g: 'f', beard: 'aucune', style: 'tshirt' });   // personnage de la 1re version
  const p = Object.assign({ name: 'Moi', taille: 1, corpu: 1, valise: 1, sac: 7 }, PRESETS[0], saved || {});
  if (p.hair === 'rase') p.hair = 'degrade';
  return p;
}

const S = {
  dep: LS.get('dep', ''), arr: LS.get('arr', ''),
  layout: LS.get('layout', 'long'), seat: LS.get('seat', ''),
  perso: loadPerso(),
  track: LS.get('track', []), trackKey: LS.get('trackKey', ''),
  depDate: LS.get('depDate', ''), depTime: LS.get('depTime', ''), flightNo: LS.get('flightNo', ''), gateIn: LS.get('gateIn', ''), termIn: LS.get('termIn', ''), gateAuto: LS.get('gateAuto', false), delay: LS.get('delay', 0),
  pos: null, hist: [], src: 'off', tab: 'vol'
};

/* ---------- géographie ---------- */
const hav = (la1, lo1, la2, lo2) => {
  const a = Math.sin((la2 - la1) * rad / 2) ** 2 + Math.cos(la1 * rad) * Math.cos(la2 * rad) * Math.sin((lo2 - lo1) * rad / 2) ** 2;
  return 2 * RKM * Math.asin(Math.min(1, Math.sqrt(a)));
};
const bearing = (la1, lo1, la2, lo2) => {
  const y = Math.sin((lo2 - lo1) * rad) * Math.cos(la2 * rad);
  const x = Math.cos(la1 * rad) * Math.sin(la2 * rad) - Math.sin(la1 * rad) * Math.cos(la2 * rad) * Math.cos((lo2 - lo1) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
};
const ahead = (la, lo, brg, km) => {
  const d = km / RKM, b = brg * rad, p1 = la * rad, l1 = lo * rad;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
  const l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return [p2 / rad, ((l2 / rad + 540) % 360) - 180];
};
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const cardinal = h => CARD[Math.round(h / 45) % 8];

/* ---------- formats ---------- */
const nf = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const fmtN = n => nf.format(Math.round(n));
const fmtDur = h => { if (!isFinite(h) || h < 0) return '—'; const m = Math.round(h * 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'); };
const fmtTime = (d, tz) => { try { return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(d); } catch (e) { return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(d); } };
let regionNames = null;
try { regionNames = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch (e) {}
const countryFr = cc => { try { return regionNames ? regionNames.of(cc) : cc; } catch (e) { return cc; } };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/* ---------- carte du monde (chargée une fois, gardée hors-ligne) ---------- */
const WORLD = { feats: [], src: null, failed: false, listeners: [] };
function loadScript(u) {
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error(u)); document.head.appendChild(s); });
}
function topoToFeatures(t) {
  const tr = t.transform;
  const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(p => { if (tr) { x += p[0]; y += p[1]; return [x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]]; } return [p[0], p[1]]; }); });
  const arc = i => i < 0 ? arcs[~i].slice().reverse() : arcs[i];
  const ring = ids => { const pts = []; ids.forEach((i, k) => { const a = arc(i); for (let j = k ? 1 : 0; j < a.length; j++) pts.push(a[j]); }); return pts; };
  const obj = t.objects[Object.keys(t.objects)[0]];
  return obj.geometries.map(g => {
    if (g.type === 'Polygon') return { type: 'Feature', id: g.id, properties: g.properties || {}, geometry: { type: 'Polygon', coordinates: g.arcs.map(ring) } };
    if (g.type === 'MultiPolygon') return { type: 'Feature', id: g.id, properties: g.properties || {}, geometry: { type: 'MultiPolygon', coordinates: g.arcs.map(p => p.map(ring)) } };
    return null;
  }).filter(Boolean);
}
function echartsToFeatures(j) {
  if (j.UTF8Encoding) {
    const sc = j.UTF8Scale || 1024;
    const dec = (str, off) => { const out = []; let px = off[0], py = off[1]; for (let i = 0; i < str.length; i += 2) { let x = str.charCodeAt(i) - 64, y = str.charCodeAt(i + 1) - 64; x = (x >> 1) ^ (-(x & 1)); y = (y >> 1) ^ (-(y & 1)); x += px; y += py; px = x; py = y; out.push([x / sc, y / sc]); } return out; };
    j.features.forEach(f => {
      const g = f.geometry, eo = g.encodeOffsets;
      if (g.type === 'Polygon') g.coordinates = g.coordinates.map((r, i) => typeof r === 'string' ? dec(r, eo[i]) : r);
      else if (g.type === 'MultiPolygon') g.coordinates = g.coordinates.map((p, i) => p.map((r, k) => typeof r === 'string' ? dec(r, eo[i][k]) : r));
    });
  }
  return j.features.map(f => ({ type: 'Feature', id: f.id || (f.properties && f.properties.id), properties: f.properties || {}, geometry: f.geometry }));
}
function fixWinding(feats) {
  feats.forEach(f => {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    polys.forEach(p => { if (d3.geoArea({ type: 'Polygon', coordinates: p }) > 2 * Math.PI) p.forEach(r => r.reverse()); });
    f.bounds = d3.geoBounds(f);
    const cc = D.iso[f.id]; f.cc = cc || '';
    f.nom = cc ? countryFr(cc) : (f.properties.name || '');
  });
  return feats;
}
async function loadWorld() {
  const getters = [
    () => window.Datamap && window.Datamap.prototype.worldTopo && topoToFeatures(window.Datamap.prototype.worldTopo),
    () => window.__mvEch && echartsToFeatures(window.__mvEch)
  ];
  for (let i = 0; i < URLS.world.length; i++) {
    try {
      if (i === 1) window.echarts = { registerMap: (n, j) => { window.__mvEch = j; } };
      await loadScript(URLS.world[i]);
      const f = getters[i]();
      if (f && f.length > 50) { WORLD.feats = fixWinding(f); WORLD.src = URLS.world[i]; break; }
    } catch (e) { /* source suivante */ }
  }
  if (!WORLD.feats.length) WORLD.failed = true;
  WORLD.fc = { type: 'FeatureCollection', features: WORLD.feats };
  WORLD.listeners.forEach(fn => fn());
  drawMap(); refreshPlace(); checkOffline(); buildRoute();
}
function countryAt(lat, lon) {
  for (const f of WORLD.feats) {
    const b = f.bounds; if (!b) continue;
    const inLat = lat >= b[0][1] && lat <= b[1][1];
    const inLon = b[0][0] <= b[1][0] ? (lon >= b[0][0] && lon <= b[1][0]) : (lon >= b[0][0] || lon <= b[1][0]);
    if (inLat && inLon && d3.geoContains(f, [lon, lat])) return f;
  }
  return null;
}
function oceanName(la, lo) {
  const box = (a, b, c, d) => la >= a && la <= b && lo >= c && lo <= d;
  if (box(40.5, 47, 27.5, 42)) return 'la mer Noire';
  if (box(48.5, 51.2, -5.5, 2)) return 'la Manche';
  if (box(43.3, 48.5, -10, -1)) return 'le golfe de Gascogne';
  if (box(30, 46, -6, 36.5)) return 'la Méditerranée';
  if (box(36.5, 47.5, 46.5, 55)) return 'la mer Caspienne';
  if (box(53.5, 66, 9.5, 30.5)) return 'la mer Baltique';
  if (box(51, 61.5, -4, 9)) return 'la mer du Nord';
  if (box(12.3, 30, 32, 44)) return 'la mer Rouge';
  if (box(23.5, 30.5, 47.5, 57)) return 'le golfe Persique';
  if (box(5, 25.5, 55, 76)) return "la mer d'Arabie";
  if (box(5, 23, 80, 95)) return 'le golfe du Bengale';
  if (box(0, 23, 105, 121)) return 'la mer de Chine méridionale';
  if (box(34, 52, 127, 142)) return 'la mer du Japon';
  if (box(9, 22, -88, -59)) return 'la mer des Caraïbes';
  if (box(18, 31, -98, -80.5)) return 'le golfe du Mexique';
  if (box(51, 65, -95, -77)) return "la baie d'Hudson";
  if (box(-48, -28, 147, 173)) return 'la mer de Tasman';
  if (box(62, 72, -5, 15)) return 'la mer de Norvège';
  if (la >= 70) return "l'océan Arctique";
  if (la <= -60) return "l'océan Austral";
  const atl = lo < 20 && ((la >= 17 && lo > -98) || (la >= 8 && la < 17 && lo > -83) || (la < 8 && lo > -70));
  if (atl) return "l'océan Atlantique";
  if (lo >= 20 && lo <= 147 && la < 30 && (la < -10 ? true : lo < 115)) return "l'océan Indien";
  return "l'océan Pacifique";
}
function nearest(la, lo) {
  let best = null, bd = 1e9;
  for (const a of D.airports) { const d = hav(la, lo, a.lat, a.lon); if (d < bd) { bd = d; best = a; } }
  return { a: best, d: bd };
}
function placeName(la, lo, w) {
  if (!CITIES.list) {   // liste des villes pas encore téléchargée : grandes villes seulement
    const f = countryAt(la, lo), n = nearest(la, lo);
    const near = n.d < 140 ? ' · près de ' + n.a.ville : '';
    if (f) return (f.nom || 'la terre ferme') + near;
    if (WORLD.failed && n.d < 140) return 'près de ' + n.a.ville;
    return oceanName(la, lo) + near;
  }
  w = w || whereAt(la, lo);
  const land = w.f ? (w.f.nom || 'la terre ferme') : WORLD.failed ? '' : w.sea;
  if (w.over) return w.over.c[0] + (land ? ' · ' + land : '');
  if (w.near) return (land ? land + ' · ' : '') + 'à ' + fmtN(Math.max(1, w.near.d)) + ' km ' + DIR_FR[cardinal(bearing(w.near.c[1], w.near.c[2], la, lo))] + ' ' + deFr(w.near.c[0]);
  return land || '—';
}
/* ---------- villes, pays et mers survolés (gardés hors ligne) ---------- */
const CITY_URL = 'https://cdn.jsdelivr.net/npm/city-timezones/data/cityMap.json';
// noms français (la liste d'origine est en anglais, sans accents)
const FR_NAMES = {
  'Orleans|FR': 'Orléans', 'Besancon|FR': 'Besançon', 'Saint-Etienne|FR': 'Saint-Étienne', 'Beziers|FR': 'Béziers', 'Nimes|FR': 'Nîmes', 'Poitier|FR': 'Poitiers',
  'St.-Brieuc|FR': 'Saint-Brieuc', 'Brive|FR': 'Brive-la-Gaillarde', 'Liege|BE': 'Liège', 'Gent|BE': 'Gand', 'Brugge|BE': 'Bruges', 'Antwerpen|BE': 'Anvers',
  'Brussels|BE': 'Bruxelles', 'Neuchatel|CH': 'Neuchâtel', 'Delemont|CH': 'Delémont', 'Saint Gallen|CH': 'Saint-Gall', 'Luzern|CH': 'Lucerne', 'Basel|CH': 'Bâle',
  'Bern|CH': 'Berne', 'Zürich|CH': 'Zurich', 'Geneva|CH': 'Genève', 'Biel|CH': 'Bienne', 'Schaffhausen|CH': 'Schaffhouse', 'Solothurn|CH': 'Soleure', 'Glarus|CH': 'Glaris', 'Chur|CH': 'Coire',
  'Lisbon|PT': 'Lisbonne', 'Santarem|PT': 'Santarém', 'Covilha|PT': 'Covilhã', 'Evora|PT': 'Évora', 'Setubal|PT': 'Setúbal', 'Braganca|PT': 'Bragança', 'Braga|PT': 'Braga', 'Portimao|PT': 'Portimão', 'Aveiro|PT': 'Aveiro', 'Seville|ES': 'Séville', 'Zaragoza|ES': 'Saragosse', 'Barcelona|ES': 'Barcelone', 'Valencia|ES': 'Valence (Espagne)', 'Cordoba|ES': 'Cordoue', 'Cadiz|ES': 'Cadix',
  'Malaga|ES': 'Malaga', 'Cartagena|ES': 'Carthagène', 'Pamplona|ES': 'Pampelune', 'San Sebastian|ES': 'Saint-Sébastien', 'Vitoria|ES': 'Vitoria-Gasteiz', 'La Coruna|ES': 'La Corogne', 'Salamanca|ES': 'Salamanque', 'Segovia|ES': 'Ségovie', 'Valladolid|ES': 'Valladolid', 'Leon|ES': 'León', 'Cuenca|ES': 'Cuenca', 'Tarragona|ES': 'Tarragone', 'Lleida|ES': 'Lérida',
  'London|GB': 'Londres', 'Edinburgh|GB': 'Édimbourg', 'Dover|GB': 'Douvres', 'Cornwall|GB': 'Cornouailles',
  'Munich|DE': 'Munich', 'Cologne|DE': 'Cologne', 'Frankfurt|DE': 'Francfort', 'Hamburg|DE': 'Hambourg', 'Nürnberg|DE': 'Nuremberg', 'Dresden|DE': 'Dresde', 'Mainz|DE': 'Mayence', 'Koblenz|DE': 'Coblence',
  'Aachen|DE': 'Aix-la-Chapelle', 'Trier|DE': 'Trèves', 'Saarbrucken|DE': 'Sarrebruck', 'Freiburg|DE': 'Fribourg-en-Brisgau', 'Lubeck|DE': 'Lübeck', 'Wurzburg|DE': 'Wurtzbourg', 'Augsburg|DE': 'Augsbourg',
  'Hannover|DE': 'Hanovre', 'Brunswick|DE': 'Brunswick', 'Braunschweig|DE': 'Brunswick', 'Regensburg|DE': 'Ratisbonne', 'Furth|DE': 'Fürth',
  'Vienna|AT': 'Vienne (Autriche)', 'Salzburg|AT': 'Salzbourg', 'Warsaw|PL': 'Varsovie', 'Krakow|PL': 'Cracovie', 'Gdansk|PL': 'Gdańsk', 'Wroclaw|PL': 'Wrocław', 'Poznan|PL': 'Poznań', 'Lodz|PL': 'Łódź',
  'Prague|CZ': 'Prague', 'Pizen|CZ': 'Pilsen', 'Athens|GR': 'Athènes', 'Thessaloniki|GR': 'Thessalonique', 'Piraiévs|GR': 'Le Pirée', 'Patra|GR': 'Patras',
  'København|DK': 'Copenhague', 'Århus|DK': 'Aarhus', 'Gothenburg|SE': 'Göteborg', 'Moscow|RU': 'Moscou', 'St. Petersburg|RU': 'Saint-Pétersbourg', 'Kiev|UA': 'Kiev', 'Odessa|UA': 'Odessa',
  'Bucharest|RO': 'Bucarest', 'Budapest|HU': 'Budapest', 'Sofia|BG': 'Sofia', 'Belgrade|RS': 'Belgrade', 'Venice|IT': 'Venise', 'Milan|IT': 'Milan', 'Naples|IT': 'Naples', 'Florence|IT': 'Florence',
  'Turin|IT': 'Turin', 'Genoa|IT': 'Gênes', 'Rome|IT': 'Rome', 'Padua|IT': 'Padoue', 'Syracuse|IT': 'Syracuse', 'Leghorn|IT': 'Livourne', 'Livorno|IT': 'Livourne', 'Mantova|IT': 'Mantoue', 'Siena|IT': 'Sienne', 'Pisa|IT': 'Pise',
  'The Hague|NL': 'La Haye', 'Dublin|IE': 'Dublin', 'Reykjavík|IS': 'Reykjavik',
  'Algiers|DZ': 'Alger', 'Tlimcen|DZ': 'Tlemcen', 'Tiarat|DZ': 'Tiaret', 'Tangier|MA': 'Tanger', 'Marrakesh|MA': 'Marrakech', 'Fez|MA': 'Fès', 'Meknes|MA': 'Meknès', 'Tunis|TN': 'Tunis', 'Sfax|TN': 'Sfax',
  'Cairo|EG': 'Le Caire', 'Alexandria|EG': 'Alexandrie', 'El Giza|EG': 'Gizeh', 'Luxor|EG': 'Louxor', 'Aswan|EG': 'Assouan', 'Jerusalem|IL': 'Jérusalem', 'Damascus|SY': 'Damas', 'Beirut|LB': 'Beyrouth',
  'Baghdad|IQ': 'Bagdad', 'Tehran|IR': 'Téhéran', 'Mecca|SA': 'La Mecque', 'Medina|SA': 'Médine', 'Riyadh|SA': 'Riyad', 'Jeddah|SA': 'Djeddah', 'Kuwait|KW': 'Koweït',
  'Beijing|CN': 'Pékin', 'Shanghai|CN': 'Shanghai', 'Canton|CN': 'Canton', 'Guangzhou|CN': 'Canton', 'Singapore|SG': 'Singapour', 'Seoul|KR': 'Séoul', 'Pyongyang|KP': 'Pyongyang', 'Delhi|IN': 'Delhi', 'Kolkata|IN': 'Calcutta',
  'Mexico City|MX': 'Mexico', 'New Orleans|US': 'La Nouvelle-Orléans', 'Philadelphia|US': 'Philadelphie', 'Montreal|CA': 'Montréal', 'Quebec|CA': 'Québec', 'Havana|CU': 'La Havane', 'Sao Paulo|BR': 'São Paulo',
  'Bogota|CO': 'Bogota', 'Cape Town|ZA': 'Le Cap', 'Addis Ababa|ET': 'Addis-Abeba', 'Rangoon|MM': 'Rangoun', 'Hanoi|VN': 'Hanoï', 'Ho Chi Minh City|VN': 'Hô Chi Minh-Ville'
};
// « de Orléans » → « d’Orléans », « de Le Caire » → « du Caire »
const auDessus = n => /^les /i.test(n) ? 'Au-dessus des ' + n.slice(4) : /^le /i.test(n) ? 'Au-dessus du ' + n.slice(3) : 'Au-dessus de ' + n;
const deFr = n => /^Les /.test(n) ? 'des ' + n.slice(4) : /^Le /.test(n) ? 'du ' + n.slice(3) : /^[AEIOUYÉÈÊÎÔÂ]/i.test(n) ? 'd’' + n : 'de ' + n;
const DIR_FR = { N: 'au nord', NE: 'au nord-est', E: 'à l’est', SE: 'au sud-est', S: 'au sud', SO: 'au sud-ouest', O: 'à l’ouest', NO: 'au nord-ouest' };
const flag = cc => cc && /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(ch => 0x1F1A5 + ch.charCodeAt(0))) : '';
const CITIES = { list: null, grid: null, loading: false, tried: 0 };
function setCities(list) {
  list.forEach(c => { const fr = FR_NAMES[c[0] + '|' + c[4]]; if (fr) c[0] = fr; });   // noms français, même pour une liste déjà enregistrée
  const g = new Map();
  list.forEach((c, i) => { const k = (Math.floor(c[1]) + 90) * 400 + (Math.floor(c[2]) + 180); if (!g.has(k)) g.set(k, []); g.get(k).push(i); });
  CITIES.list = list; CITIES.grid = g; ROUTE.key = '';
}
async function loadCities(force) {
  if ((CITIES.list && !force) || CITIES.loading || !navigator.onLine || inFrame) return;
  if (!force && Date.now() - CITIES.tried < 60000) return;
  CITIES.loading = true; CITIES.tried = Date.now();
  try {
    const r = await fetch(CITY_URL); if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    const list = j.filter(c => c && c.city && isFinite(+c.lat) && isFinite(+c.lng))
      .map(c => [FR_NAMES[c.city + '|' + c.iso2] || c.city, +(+c.lat).toFixed(3), +(+c.lng).toFixed(3), Math.round((+c.pop || 0) / 1000), c.iso2 || '']);
    if (list.length > 1000) { setCities(list); LS.set('cities', list); placeT = 0; refreshPlace(); buildRoute(); checkTiles(); }
  } catch (e) { /* on réessaiera avec internet */ } finally { CITIES.loading = false; }
}
function citiesAround(la, lo, km) {
  const out = []; if (!CITIES.grid) return out;
  const dl = Math.ceil(km / 111), dlo = Math.min(180, Math.ceil(km / (111 * Math.max(0.12, Math.cos(la * rad))))), a0 = Math.floor(la), o0 = Math.floor(lo);
  for (let a = a0 - dl; a <= a0 + dl; a++) for (let o = o0 - dlo; o <= o0 + dlo; o++) {
    const oo = ((o + 180) % 360 + 360) % 360 - 180, ids = CITIES.grid.get((a + 90) * 400 + (oo + 180)); if (!ids) continue;
    for (const i of ids) { const c = CITIES.list[i], d = hav(la, lo, c[1], c[2]); if (d <= km) out.push({ c, d }); }
  }
  return out;
}
const urbanR = popK => Math.min(28, 3 + 3.2 * Math.sqrt(Math.max(0, popK) / 100));   // rayon de la ville (km)
function whereAt(la, lo) {
  const f = countryAt(la, lo); let over = null, near = null, ro = 1e9, ns = 1e9;
  citiesAround(la, lo, 75).forEach(o => {
    const r = o.d / urbanR(o.c[3]); if (r <= 1 && r < ro) { ro = r; over = o; }
    const s = o.d - 9 * Math.log10(o.c[3] + 1); if (s < ns) { ns = s; near = o; }
  });
  return { f, over, near, sea: f ? null : oceanName(la, lo) };
}
// distance le long de la route et écart (km, + = à droite de l'avion)
function alongCross(f, la, lo) {
  const R = 6371, d13 = hav(f.a.lat, f.a.lon, la, lo) / R, b = (bearing(f.a.lat, f.a.lon, la, lo) - bearing(f.a.lat, f.a.lon, f.b.lat, f.b.lon)) * rad;
  const xt = Math.asin(Math.sin(d13) * Math.sin(b)) * R;
  const at = Math.acos(Math.max(-1, Math.min(1, Math.cos(d13) / Math.cos(xt / R)))) * R * (Math.cos(b) < 0 ? -1 : 1);
  return { at, xt };
}
// vitesse type d'un vol (même modèle que la position estimée)
function flightProfile(L) {
  const T = L / 0.236 + 1500, a = Math.min(1500, T * 0.2), b = Math.min(1800, T * 0.25), vmax = L / (T - a / 2 - b / 2);
  const dist = tt => tt <= 0 ? 0 : tt >= T ? L : tt <= a ? vmax * tt * tt / (2 * a) : tt <= T - b ? vmax * (a / 2 + tt - a) : L - vmax * (T - tt) ** 2 / (2 * b);
  const tAt = d => { let lo = 0, hi = T; for (let k = 0; k < 36; k++) { const m = (lo + hi) / 2; if (dist(m) < d) lo = m; else hi = m; } return (lo + hi) / 2; };
  return { T, dist, tAt };
}

/* le fil du trajet : villes, frontières, mers, avec l'heure de passage */
const ROUTE = { key: '', items: [], L: 0, busy: false, all: false, shown: 0 };
const routeKey = () => { const f = flight(); return f ? [S.dep, S.arr, CITIES.list ? CITIES.list.length : 0, WORLD.feats.length, WORLD.failed ? 1 : 0].join('|') : ''; };
function buildRoute() {
  const f = flight(), key = routeKey();
  if (!f) { ROUTE.key = ''; ROUTE.items = []; renderRoute(true); return; }
  if (key === ROUTE.key || ROUTE.busy) return;
  ROUTE.busy = true;
  const L = f.km, ip = d3.geoInterpolate([f.a.lon, f.a.lat], [f.b.lon, f.b.lat]), n = Math.ceil(L / Math.max(4, L / 900)), zones = [];
  let i = 0;
  const work = () => {
    const t0 = performance.now();
    while (i <= n && performance.now() - t0 < 10) {
      const p = ip(i / n), ft = WORLD.feats.length ? countryAt(p[1], p[0]) : null;
      zones.push(ft ? { k: 'c' + ft.nom, nom: ft.nom, cc: ft.cc } : { k: 's' + oceanName(p[1], p[0]), nom: oceanName(p[1], p[0]), sea: true });
      i++;
    }
    if (i <= n) { setTimeout(work, 0); return; }
    finish();
  };
  const finish = () => {
    const items = [{ type: 'dep', d: 0, nom: 'Décollage ' + deFr(f.a.ville) }];
    // pays et mers traversés (on ignore les bouts de moins de 10 km : îlots, côtes)
    if (WORLD.feats.length) {
      let segs = [];
      zones.forEach((z, j) => { const d = j * L / n, s = segs[segs.length - 1]; if (s && s.k === z.k) s.d1 = d; else segs.push(Object.assign({}, z, { d0: d, d1: d })); });
      segs = segs.filter((s, j) => j === 0 || j === segs.length - 1 || s.d1 - s.d0 >= 10);
      const merged = []; segs.forEach(s => { const m = merged[merged.length - 1]; if (m && m.k === s.k) m.d1 = s.d1; else merged.push(s); });
      merged.forEach((s, j) => { if (!j) return; items.push(s.sea ? { type: 'sea', d: s.d0, nom: s.nom } : { type: merged[j - 1].sea ? 'coast' : 'border', d: s.d0, nom: s.nom, cc: s.cc }); });
    }
    // les villes près de la route, les plus grandes d'abord, bien espacées
    if (CITIES.list) {
      const cands = [];
      for (const c of CITIES.list) {
        if (hav(f.a.lat, f.a.lon, c[1], c[2]) > L + 80) continue;
        const { at, xt } = alongCross(f, c[1], c[2]), lim = Math.min(80, 15 + 8 * Math.log10(c[3] + 1) + c[3] / 100);   // d'en haut, on voit loin
        if (at < 30 || at > L - 30 || Math.abs(xt) > lim) continue;
        if (hav(c[1], c[2], f.a.lat, f.a.lon) < 45 || hav(c[1], c[2], f.b.lat, f.b.lon) < 45) continue;
        cands.push({ type: 'city', d: at, xt, nom: c[0], cc: c[4], pop: c[3], la: c[1], lo: c[2], score: (c[3] + 5) / (1 + Math.abs(xt) / 8) });
      }
      cands.sort((x, y) => y.score - x.score);
      const gap = Math.max(22, L / 70), kept = [];
      for (const c of cands) { if (kept.length >= 45) break; if (kept.every(k => Math.abs(k.d - c.d) >= gap)) kept.push(c); }
      items.push(...kept);
    }
    items.push({ type: 'arr', d: L, nom: 'Arrivée à ' + f.b.ville });
    items.sort((x, y) => x.d - y.d);
    Object.assign(ROUTE, { key, items, L, busy: false });
    if (routeKey() !== key) { ROUTE.key = ''; buildRoute(); return; }
    renderRoute(true); drawMap();
  };
  work();
}
// heure de passage de chaque point : horaire avant le vol, vraie vitesse GPS en vol
function routeClock() {
  const f = flight(); if (!f) return null;
  const P = flightProfile(f.km), s = schedule(), p = S.pos, v = p && p.spd ? p.spd / 1000 : 0;
  if (p && (S.src === 'gps' || S.src === 'demo' || S.src === 'sched')) {
    const a = Math.max(0, Math.min(f.km, alongCross(f, p.lat, p.lon).at));
    if (s && S.src === 'demo') return { now: a, t: d => s.D + P.tAt(d) * 1000, live: 'demo', sched: true };
    if (v > 0.15 && S.src !== 'sched') return { now: a, t: d => Date.now() + (d - a) / v * 1000, live: S.src };
    if (s && S.src === 'sched') return { now: a, t: d => s.D + P.tAt(d) * 1000 };
    const tm = P.tAt(a); return { now: a, t: d => Date.now() + (P.tAt(d) - tm) * 1000 };
  }
  if (s) return { now: Date.now() > s.D ? P.dist((Date.now() - s.D) / 1000) : -1, t: d => s.D + P.tAt(d) * 1000 };
  return { now: -1, t: null };
}
function seatSide() {
  if (!S.seat) return 0; const l = L(), ch = S.seat.slice(-1);
  return ch === l.letters[0] ? -1 : ch === l.letters[l.letters.length - 1] ? 1 : 0;
}
let routeT = 0;
function renderRoute(force) {
  const box = $('#routeBox'); if (!box) return;
  const now = Date.now(); if (!force && now - routeT < 4000) return; routeT = now;
  const f = flight();
  if (!f) { box.hidden = true; $('#dNext').textContent = ''; return; }
  box.hidden = false;
  if (!ROUTE.items.length || ROUTE.key !== routeKey()) { buildRoute(); if (!ROUTE.items.length) { $('#routeList').innerHTML = '<li class="msg">Calcul du trajet…</li>'; return; } }
  const clk = routeClock(), side = seatSide(), items = ROUTE.items;
  let nextI = items.findIndex(it => clk && it.d > clk.now + 0.5); if (nextI < 0) nextI = items.length;
  const row = (it, i) => {
    const t = clk && clk.t ? clk.t(it.d) : null, done = i < nextI && clk && clk.now >= 0;
    const ic = it.type === 'dep' ? '🛫' : it.type === 'arr' ? '🛬' : it.type === 'sea' ? '🌊' : it.type === 'border' || it.type === 'coast' ? (flag(it.cc) || '🏳️') : '🏙️';
    let nm = '', sub = '';
    if (it.type === 'city') {
      const ax = Math.abs(it.xt), sd = it.xt > 0 ? 1 : -1;
      nm = it.nom;
      sub = (ax <= urbanR(it.pop) ? 'juste en dessous' : 'à ' + (sd > 0 ? 'droite' : 'gauche') + ' · ' + fmtN(ax) + ' km') + (side && ax > 3 && sd === side ? ' · 👀 de ton hublot' : '');
    } else if (it.type === 'border') { nm = 'Frontière → ' + it.nom; }
    else if (it.type === 'coast') { nm = 'Côte → ' + it.nom; }
    else if (it.type === 'sea') { nm = auDessus(it.nom); }
    else nm = it.nom;
    const cls = done ? 'done' : i === nextI ? 'next' : '';
    const when = t ? fmtTime(new Date(t)) : '—';
    const inTxt = i === nextI && t && t > now ? 'dans ' + fmtDur((t - now) / 3600e3) : '', subT = [sub, inTxt].filter(Boolean).join(' · ');
    return `<li class="${cls}"><time>${when}</time><span class="ic">${ic}</span><span class="nm">${esc(nm)}${subT ? '<small>' + esc(subT) + '</small>' : ''}</span></li>`;
  };
  const list = ROUTE.all ? items.map((it, i) => [it, i]) : items.map((it, i) => [it, i]).filter(([, i]) => i >= Math.max(0, nextI - 1) && i < Math.max(0, nextI - 1) + 5);
  $('#routeList').innerHTML = list.map(([it, i]) => row(it, i)).join('') + (CITIES.list ? '' : '<li class="msg">Ouvre l’appli une fois avec internet pour enregistrer la liste des villes.</li>');
  $('#routeAll').textContent = ROUTE.all ? 'Réduire' : 'Tout voir (' + items.length + ')';
  $('#routeSrc').textContent = !clk || !clk.t ? 'Mets la date et l’heure du vol pour voir les heures de passage.' : clk.live === 'gps' ? 'Heures calculées avec ta vitesse GPS.' : clk.sched ? 'Vol de démo : heures d’après l’horaire de ton vol.' : clk.live ? 'Heures calculées avec la vitesse de l’avion de démo.' : 'Heures prévues d’après l’horaire (la route réelle peut varier un peu).';
  // prochain point dans la vue 3D
  const nx = items[nextI];
  $('#dNext').textContent = nx && clk && clk.t && clk.now >= 0 ? 'Prochain : ' + (nx.type === 'border' || nx.type === 'coast' ? nx.nom + ' ' + flag(nx.cc) : nx.type === 'city' ? nx.nom + (Math.abs(nx.xt) > urbanR(nx.pop) ? (nx.xt > 0 ? ' (à droite)' : ' (à gauche)') : '') : nx.nom) + ' · ' + fmtTime(new Date(clk.t(nx.d))) : '';
}
// alertes : nouveau pays, nouvelle mer, grande ville survolée
const ZONE = { cur: null, cand: null, n: 0, city: '', cityT: 0 };
function zoneAlerts(p, w) {
  const flying = p.alt != null ? p.alt > 900 : (p.spd || 0) > 70;
  const z = w.f ? 'c' + w.f.nom : w.sea ? 's' + w.sea : null;
  if (z && z !== ZONE.cur) {
    if (ZONE.cand === z) ZONE.n++; else { ZONE.cand = z; ZONE.n = 1; }
    if (ZONE.n >= 2 || !ZONE.cur) {
      if (ZONE.cur && flying && !WORLD.failed) { toast(w.f ? (ZONE.cur[0] === 's' ? 'Tu retrouves la terre : ' : 'Frontière franchie → ') + w.f.nom + ' ' + flag(w.f.cc) : 'Tu survoles maintenant ' + w.sea); try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) { } }
      ZONE.cur = z; ZONE.cand = null; ZONE.n = 0;
    }
  }
  if (w.over && flying && w.over.c[0] !== ZONE.city && w.over.c[3] >= 150 && Date.now() - ZONE.cityT > 90000) { ZONE.cityT = Date.now(); toast('Tu survoles ' + w.over.c[0]); }
  ZONE.city = w.over ? w.over.c[0] : '';
}


/* ---------- vol ---------- */
const flight = () => { const a = AP[S.dep], b = AP[S.arr]; return a && b && a !== b ? { a, b, km: hav(a.lat, a.lon, b.lat, b.lon) } : null; };
const estHours = km => km / 820 + 0.45;
const L = () => LAYOUTS[S.layout];
function validSeat() {
  if (!S.seat) return;   // pas encore de place choisie : la case reste vide
  const l = L(), m = /^(\d+)([A-Z])$/.exec(S.seat);
  if (!m || +m[1] < 1 || +m[1] > l.rows || !l.letters.includes(m[2])) S.seat = '';
}
// place utilisée pour dessiner la 3D tant que tu n'as pas choisi (jamais affichée)
const seat3d = () => { const l = L(); return S.seat || (Math.max(1, Math.round(l.rows * 0.6)) + l.letters[0]); };

/* ---------- horaires : ton parcours le jour du vol ---------- */
function tzOffset(t, tz) {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
    const g = k => +p.find(x => x.type === k).value;
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - t;
  } catch (e) { return -new Date(t).getTimezoneOffset() * 60000; }
}
function zonedToUtc(date, time, tz) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi); let t = guess - tzOffset(guess, tz);
  const o2 = tzOffset(t, tz); if (guess - o2 !== t) t = guess - o2;
  return t;
}
const gateOf = () => S.gateIn || ('B' + (1 + Math.abs([...(S.flightNo || S.arr || 'MV')].reduce((h, c) => h * 31 + c.charCodeAt(0), 7)) % 20));
const STEPS_LONG = [['arrivee', -180, 'Arrivée à l’aéroport'], ['enregistrement', -170, 'Enregistrement'], ['securite', -135, 'Contrôle de sécurité'], ['repas', -120, 'Pause repas'], ['porte', -90, 'Attente à la porte'], ['embarquement', -40, 'Embarquement'], ['cabine', -26, 'Installation à bord'], ['roulage', -15, 'Repoussage et roulage'], ['decollage', 0, 'Décollage'], ['vol', 3, 'En vol']];
const STEPS_SHORT = [['arrivee', -120, 'Arrivée à l’aéroport'], ['enregistrement', -110, 'Enregistrement'], ['securite', -80, 'Contrôle de sécurité'], ['repas', -65, 'Pause repas'], ['porte', -45, 'Attente à la porte'], ['embarquement', -30, 'Embarquement'], ['cabine', -18, 'Installation à bord'], ['roulage', -12, 'Repoussage et roulage'], ['decollage', 0, 'Décollage'], ['vol', 3, 'En vol']];
// l'arrivée : secondes par rapport au toucher des roues
const ARR_STEPS = [['approche', -150, 'Approche finale'], ['atterrissage', 0, 'Atterrissage'], ['roulage_arr', 60, 'Roulage jusqu’à la porte'], ['debarquement', 330, 'Débarquement'], ['bagages', 870, 'Récupération des bagages'], ['sortie', 1350, 'Sortie de l’aéroport'], ['fin', 1560, 'Arrivé !']];
const landKey = () => [S.dep, S.arr, S.depDate].join('|');
// « Je décolle maintenant » et « J'ai atterri » : on note l'heure réelle, tout se recale dessus
const takeoffMark = () => { const m = LS.get('takeoffAt', null); return m && m.k === landKey() ? m : null; };
const landMark = () => { const m = LS.get('landedAt', null); return m && m.k === landKey() ? m : null; };
function renderMarks() {
  const s = schedule(), f = flight(), now = Date.now(); let html = '';
  if (s && f && S.src !== 'demo') {
    const to = takeoffMark(), ld = landMark(), TL = s.TL;
    if (!to && !ld && now > s.D - 40 * 60000 && now < s.D + 75 * 60000) html += '<button class="btn mark" data-mk="to">✈️ Je décolle maintenant</button>';
    if (to && !ld && now - to.t < 20 * 60000) html += `<span class="mk-note">Décollage noté à ${fmtClock(to.t, f.a.tz)} · <button class="linkbtn" data-mk="to-x">annuler</button></span>`;
    if (!ld && TL && now > Math.min(TL - 40 * 60000, s.D + (TL - s.D) * 0.6) && now < TL + 60 * 60000) html += '<button class="btn mark" data-mk="ld">🛬 J’ai atterri</button>';
    if (ld && now - ld.t < 30 * 60000) html += `<span class="mk-note">Atterrissage noté à ${fmtClock(ld.t, f.b.tz)} · <button class="linkbtn" data-mk="ld-x">annuler</button></span>`;
  }
  ['#marksMap', '#marksTrip', '#marksStrip'].forEach(id => { const el = $(id); if (!el) return; if (el.innerHTML !== html) el.innerHTML = html; el.hidden = !html; });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mk]'); if (!b) return;
  const f = flight(), k = b.dataset.mk, now = Date.now(); if (!f) return;
  if (k === 'to') { LS.set('takeoffAt', { k: landKey(), t: now }); toast('Décollage noté à ' + fmtClock(now, f.a.tz) + ' · tout est recalé dessus'); }
  if (k === 'to-x') { LS.set('takeoffAt', null); toast('Décollage annulé · retour à l’horaire'); }
  if (k === 'ld') { LS.set('landedAt', { k: landKey(), t: now }); toast('Bienvenue à ' + f.b.ville + ' ! Atterrissage noté à ' + fmtClock(now, f.b.tz)); }
  if (k === 'ld-x') { LS.set('landedAt', null); toast('Atterrissage annulé'); }
  schedMemo.k = null; onConfig(); estTick(); tripTick(); renderRoute(true);
});
// heure du toucher des roues : détecté par le GPS, sinon estimé (GPS en vol), sinon d'après l'horaire
function landingTime(D) {
  const f = flight(); if (!f) return null;
  const ld = S.src !== 'demo' && landMark(); if (ld) return ld.t;
  const p = S.pos;
  if (S.src === 'gps' && p && (p.spd || 0) > 60) { const rem = hav(p.lat, p.lon, f.b.lat, f.b.lon); return Date.now() + rem / (Math.min(p.spd, 240) / 1000) * 1.08 * 1000 + 30000; }
  return D + flightProfile(f.km).T * 1000;
}
function detectLanding(p) {
  const f = flight(); if (!f || p.src !== 'gps') return;
  if ((p.spd || 0) > 90) S.wasFlying = true;
  const ld = LS.get('landedAt', null); if (ld && ld.k === landKey()) return;
  if (S.wasFlying && (p.spd || 0) < 45 && hav(p.lat, p.lon, f.b.lat, f.b.lon) < 12) {
    LS.set('landedAt', { k: landKey(), t: Date.now() - 18000 }); schedMemo.k = null;
    toast('Bienvenue à ' + f.b.ville + ' ! L’avion a atterri.');
  }
}
let schedMemo = { k: null, v: null };
function schedule() {
  const f = flight(); if (!f || !S.depDate || !S.depTime) return null;
  const to = takeoffMark(), k = [S.dep, S.arr, S.depDate, S.depTime, S.delay, to ? to.t : 0].join('|');
  if (schedMemo.k === k) return withArrival(schedMemo.v);
  let D; try { D = to ? to.t : zonedToUtc(S.depDate, S.depTime, f.a.tz) + (S.delay || 0) * 60000; } catch (e) { return null; }
  if (!isFinite(D)) return null;
  const steps = (f.km > 3500 ? STEPS_LONG : STEPS_SHORT).map(([key, m, label]) => ({ key, t: D + m * 60000, label }));
  schedMemo = { k, v: { D, steps, depSteps: steps, delay: S.delay || 0, long: f.km > 3500 } };
  return withArrival(schedMemo.v);
}
function withArrival(v) {
  const TL = landingTime(v.D);
  if (TL && (!v.TL || Math.abs(TL - v.TL) > 3000)) { v.TL = TL; v.steps = v.depSteps.concat(ARR_STEPS.map(([key, sec, label]) => ({ key, t: TL + sec * 1000, label, arr: true }))); }
  return v;
}
function phaseAt(now) {
  const s = schedule(); if (!s) return null;
  let i = -1; s.steps.forEach((st, k) => { if (now >= st.t) i = k; });
  if (i < 0) return { key: 'avant', label: 'Avant le départ', tau: (now - s.steps[0].t) / 1000, dur: 0, next: s.steps[0], s };
  const cur = s.steps[i], nx = s.steps[i + 1];
  return { key: cur.key, label: cur.label, tau: (now - cur.t) / 1000, dur: ((nx ? nx.t : cur.t + 600000) - cur.t) / 1000, next: nx, s, i };
}
function personOpts(p) {
  return { g: p.g, skin: SKIN[p.skin] || SKIN[0], hair: p.hair, hairC: HAIRC[p.hairC] || HAIRC[0], beard: p.g === 'h' ? p.beard : 'aucune', style: p.style || 'tshirt', top: TOPS[p.top] || TOPS[0], accC: TOPS[(p.top + 3) % TOPS.length], acc: p.acc, height: [0.94, 1, 1.06][p.taille == null ? 1 : p.taille], build: [0.88, 1, 1.22][p.corpu == null ? 1 : p.corpu], backpack: TOPS[p.sac == null ? 7 : p.sac], suitcase: TOPS[p.valise == null ? 1 : p.valise], eye: '#3b2a20' };
}

/* ---------- écran Mon vol ---------- */
function setupAC(inp, list, key) {
  let act = -1, items = [];
  const show = q => {
    const n = norm(q.trim());
    items = !n ? D.airports.slice(0, 8) : D.airports.filter(a => a.code.toLowerCase().startsWith(n) || norm(a.ville).includes(n) || norm(a.nom).includes(n) || norm(countryFr(a.cc)).startsWith(n)).slice(0, 8);
    act = -1;
    list.innerHTML = items.map((a, i) => `<li role="option" data-i="${i}"><b>${a.code}</b><span>${esc(a.ville)} · ${esc(a.nom)}<br><small class="mute">${esc(countryFr(a.cc))}</small></span></li>`).join('') || '<li><span class="mute">Aucun aéroport trouvé</span></li>';
    list.classList.add('open');
  };
  const pick = a => { if (!a) return; S[key] = a.code; LS.set(key, a.code); inp.value = a.code + ' · ' + a.ville; list.classList.remove('open'); onConfig(); };
  inp.addEventListener('focus', () => { inp.select(); show(''); });
  inp.addEventListener('input', () => show(inp.value));
  inp.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); act = Math.max(0, Math.min(items.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); [...list.children].forEach((li, i) => li.classList.toggle('act', i === act)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(items[Math.max(0, act)]); inp.blur(); }
    else if (e.key === 'Escape') list.classList.remove('open');
  });
  list.addEventListener('pointerdown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); pick(items[+li.dataset.i]); inp.blur(); } });
  inp.addEventListener('blur', () => setTimeout(() => { list.classList.remove('open'); const a = AP[S[key]]; inp.value = a ? a.code + ' · ' + a.ville : ''; }, 150));
}
function renderSeatmap() {
  const l = L(), letters = l.letters.split('');
  let head = '<div class="sletters"><span></span>', i = 0;
  l.groups.forEach((g, gi) => { for (let k = 0; k < g; k++) head += `<span>${letters[i++]}</span>`; if (gi < l.groups.length - 1) head += '<span class="aisle" style="width:16px"></span>'; });
  head += '<span></span></div>';
  let rows = '';
  for (let r = 1; r <= l.rows; r++) {
    let h = `<div class="srow${r >= l.wing[0] && r <= l.wing[1] ? ' wing' : ''}"><span class="rn">${r}</span>`; i = 0;
    l.groups.forEach((g, gi) => {
      for (let k = 0; k < g; k++) { const s = r + letters[i]; const win = i === 0 || i === letters.length - 1; h += `<button class="seat${win ? ' win' : ''}" data-s="${s}" aria-pressed="${s === S.seat}" aria-label="Siège ${s}${win ? ', hublot' : ''}">${letters[i]}</button>`; i++; }
      if (gi < l.groups.length - 1) h += '<span class="aisle"></span>';
    });
    rows += h + `<span class="rn">${r}</span></div>`;
  }
  $('#seatmap').innerHTML = head + rows;
  document.querySelectorAll('#layoutSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === S.layout));
  const cur = $('#seatmap').querySelector('[aria-pressed=true]');
  if (cur) { const sm = $('#seatmap'); sm.scrollTop = cur.offsetTop - sm.clientHeight / 2; }
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
function avatarSVG(p) {
  const sk = SKIN[p.skin] || SKIN[0], hc = HAIRC[p.hairC] || HAIRC[0], tp = TOPS[p.top] || TOPS[0], ac = TOPS[(p.top + 3) % TOPS.length];
  const man = p.g === 'h', dk = shade(tp, -0.25), brow = shade(hc, -0.2);
  const cap = 'M35 52C34 30 47 22 60 22C74 22 87 31 85 52C80 41 72 37 60 37C48 37 40 42 35 52Z';
  const sweep = 'M35 54C34 30 47 22 60 22C74 22 87 31 85 54C82 42 74 36 64 35C56 38 46 42 35 54Z';
  const thin = 'M37 50C37 32 48 26 60 26C73 26 83 33 83 50C79 42 71 39 60 39C49 39 41 43 37 50Z';
  const P = (d, f, x) => `<path d="${d}" fill="${f}" ${x || ''}/>`, Ci = (x, y, r, f, o) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${o ? `opacity="${o}"` : ''}/>`;
  let back = '', front = '', beard = '', moust = '', style = '', collar = '', acc = '';
  switch (p.hair) {
    case 'court': front = P(cap, hc); break;
    case 'degrade': front = P(thin, hc, 'opacity=".7"'); break;
    case 'herisse': front = P('M36 50L37 34L43 38L45 25L51 32L55 21L60 30L65 21L69 32L75 25L77 38L83 34L84 50C80 42 72 38 60 38C48 38 40 42 36 50Z', hc); break;
    case 'long': back = P('M33 54C32 28 47 20 60 20C74 20 88 29 87 54L90 96C80 100 40 100 30 96Z', hc); front = P(sweep, hc); break;
    case 'queue': back = P('M80 38C99 42 101 72 90 90C91 72 88 56 78 48Z', hc) + Ci(81, 41, 4, ac); front = P(sweep, hc); break;
    case 'chignon': back = Ci(60, 19, 11, hc); front = P(sweep, hc); break;
    case 'boucles': front = [[38, 44, 10], [45, 32, 11], [58, 26, 12], [72, 30, 11], [82, 42, 10], [36, 56, 7], [84, 56, 7]].map(c => Ci(c[0], c[1], c[2], hc)).join(''); break;
    case 'afro': back = Ci(60, 44, 35, hc) + [[30, 52, 12], [90, 52, 12], [36, 24, 12], [84, 24, 12], [60, 12, 13]].map(c => Ci(c[0], c[1], c[2], hc)).join(''); front = [[41, 39, 9], [51, 32, 10], [62, 30, 10], [72, 33, 10], [80, 41, 9]].map(c => Ci(c[0], c[1], c[2], hc)).join(''); break;
    case 'tresses': back = `<path d="M39 58C34 76 36 92 40 106M81 58C86 76 84 92 80 106" stroke="${hc}" stroke-width="9" stroke-linecap="round" fill="none"/>` + Ci(40, 107, 4, ac) + Ci(80, 107, 4, ac); front = P(sweep, hc); break;
    case 'crete': front = P(thin, hc, 'opacity=".35"') + P('M55 36C53 16 67 16 65 36Z', hc); break;
    case 'chauve': front = Ci(50, 40, 5, '#fff', '.1'); break;
  }
  const body = man ? 'M8 120C8 92 30 80 60 80C90 80 112 92 112 120Z' : 'M18 120C18 94 36 83 60 83C84 83 102 94 102 120Z', bw = [0.9, 1, 1.12][p.corpu == null ? 1 : p.corpu];
  if (p.style === 'robe') style = `<path d="M48 83Q60 99 72 83" fill="${shade(sk, -0.05)}"/>`;
  if (p.style === 'tshirt') style = `<path d="M50 83Q60 93 70 83" fill="none" stroke="rgba(0,0,0,.2)" stroke-width="3"/>`;
  if (p.style === 'sweat') style = P('M38 86C40 74 80 74 82 86C76 92 44 92 38 86Z', dk) + `<path d="M55 90v14M65 90v14" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
  if (p.style === 'chemise') style = P('M50 80L60 93L55 98L45 85Z', '#fff', 'opacity=".9"') + P('M70 80L60 93L65 98L75 85Z', '#fff', 'opacity=".9"') + Ci(60, 103, 1.8, dk) + Ci(60, 112, 1.8, dk);
  if (p.style === 'costume') style = P('M50 81L60 106L70 81Z', '#f5f5f5') + P('M58 87h4l2 4-4 18-4-18z', '#b3263a') + P('M50 81L60 106L43 93Z', 'rgba(0,0,0,.2)') + P('M70 81L60 106L77 93Z', 'rgba(0,0,0,.2)');
  if (p.style === 'doudoune') { style = `<path d="M18 100H102M12 112H108" stroke="rgba(0,0,0,.2)" stroke-width="2.5"/>`; collar = P('M46 77h28v9c-8 5-20 5-28 0z', tp, 'stroke="rgba(0,0,0,.18)" stroke-width="1.5"'); }
  const ms = P('M49 64C53 60 58 61 60 62.5C62 61 67 60 71 64C67 66.5 62 65.5 60 65.5C58 65.5 53 66.5 49 64Z', hc);
  if (p.beard === 'courte') beard = P('M37 56C37 82 50 84 60 84C70 84 83 82 83 56C80 70 72 77 60 77C48 77 40 70 37 56Z', hc, 'opacity=".45"');
  if (p.beard === 'barbe') { beard = P('M36 52C35 85 51 88 60 88C69 88 85 85 84 52C81 66 75 73 67 73C65 69 55 69 53 73C45 73 39 66 36 52Z', hc); moust = ms; }
  if (p.beard === 'moustache') moust = ms;
  if (p.beard === 'bouc') { moust = ms; beard = P('M53 73C54 82 66 82 67 73C63 75 57 75 53 73Z', hc); }
  if (p.acc === 'casque') acc = `<path d="M33 56C31 20 89 20 87 56" fill="none" stroke="#1d232b" stroke-width="5"/><rect x="27" y="48" width="10" height="18" rx="4" fill="#1d232b"/><rect x="83" y="48" width="10" height="18" rx="4" fill="#1d232b"/><rect x="85" y="52" width="4" height="10" rx="2" fill="${ac}"/>`;
  if (p.acc === 'casquette') acc = P('M35 46C36 24 84 24 85 46Z', ac) + P('M58 44L98 46C96 52 72 52 58 49Z', ac) + Ci(60, 27, 2.5, '#fff', '.6');
  if (p.acc === 'lunettes') acc = `<circle cx="51" cy="56" r="8" fill="rgba(160,210,255,.28)" stroke="#15191e" stroke-width="2.6"/><circle cx="69" cy="56" r="8" fill="rgba(160,210,255,.28)" stroke="#15191e" stroke-width="2.6"/><path d="M59 56h2" stroke="#15191e" stroke-width="2.6"/>`;
  if (p.acc === 'solaires') acc = P('M41 51h17v7c0 5-3 7-8.5 7S41 63 41 58zM62 51h17v7c0 5-3 7-8.5 7S62 63 62 58z', '#14181d') + `<path d="M58 53h4" stroke="#14181d" stroke-width="2.5"/><path d="M44 54l4-2M65 54l4-2" stroke="rgba(255,255,255,.45)" stroke-width="1.5"/>`;
  if (p.acc === 'bonnet') acc = P('M34 48C34 20 86 20 86 48Z', ac) + `<rect x="32" y="42" width="56" height="9" rx="4" fill="#f3f3f3"/>` + Ci(60, 18, 7, '#f3f3f3');
  if (p.acc === 'chapeau') acc = `<ellipse cx="60" cy="37" rx="38" ry="7" fill="${shade(ac, -0.35)}"/>` + P('M41 37C40 16 80 16 79 37Z', shade(ac, -0.2)) + `<rect x="41" y="30" width="38" height="5" fill="${ac}"/>`;
  if (p.acc === 'masque') acc = P('M37 37C46 31 74 31 83 37L83 46C74 42 46 42 37 46Z', ac) + P('M45 40q6 3 11 0M64 40q6 3 11 0', 'none', 'stroke="#fff" stroke-width="1.6"');
  const brows = man ? `<path d="M45 48h11M64 48h11" stroke="${brow}" stroke-width="3.2" stroke-linecap="round"/>` : `<path d="M46 48q5-3 10 0M64 48q5-3 10 0" stroke="${brow}" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M47.5 54l-2.5-2M72.5 54l2.5-2" stroke="#1b1b1b" stroke-width="1.4" stroke-linecap="round"/>`;
  const cheeks = man ? '' : Ci(45, 63, 3.5, '#ff7b7b', '.25') + Ci(75, 63, 3.5, '#ff7b7b', '.25');
  return back + `<g transform="translate(60 0) scale(${bw} 1) translate(-60 0)">` + P(body, tp) + style + '</g>' + `<rect x="52" y="68" width="16" height="16" rx="5" fill="${shade(sk, -0.12)}"/>` + collar
    + Ci(36, 57, 5, shade(sk, -0.05)) + Ci(84, 57, 5, shade(sk, -0.05)) + Ci(60, 54, 24, sk) + beard
    + Ci(51, 56, 2.7, '#1b1b1b') + Ci(69, 56, 2.7, '#1b1b1b') + brows + `<path d="M60 57q2.5 4-1 5.5" stroke="rgba(0,0,0,.25)" fill="none" stroke-width="1.6" stroke-linecap="round"/>`
    + `<path d="M52 67Q60 73 68 67" fill="none" stroke="#7a3b2e" stroke-width="2.4" stroke-linecap="round"/>` + moust + cheeks + front + acc;
}
function renderPersoOpts() {
  const p = S.perso;
  const sw = (id, arr, k) => { $(id).innerHTML = arr.map((c, i) => `<button style="background:${c}" data-k="${k}" data-v="${i}" aria-pressed="${p[k] === i}" aria-label="${k} ${i + 1}"></button>`).join(''); };
  const ch = (id, arr, k) => { $(id).innerHTML = arr.map(h => `<button data-k="${k}" data-v="${h[0]}" aria-pressed="${String(p[k]) === h[0]}">${h[1]}</button>`).join(''); };
  sw('#optSkin', SKIN, 'skin'); sw('#optHairC', HAIRC, 'hairC'); sw('#optTop', TOPS, 'top'); sw('#optValise', TOPS, 'valise'); sw('#optSac', TOPS, 'sac');
  ch('#optTaille', TAILLES, 'taille'); ch('#optCorpu', CORPUS, 'corpu');
  ch('#optG', GENRES, 'g'); ch('#optHair', HAIRS, 'hair'); ch('#optBeard', BEARDS, 'beard'); ch('#optStyle', STYLES, 'style'); ch('#optAcc', ACCS, 'acc');
  $('#presets').innerHTML = PRESETS.map((q, i) => `<button data-preset="${i}" aria-label="Modèle ${i + 1}"><svg viewBox="0 0 120 120">${avatarSVG(q)}</svg></button>`).join('');
  $('#avatar').innerHTML = avatarSVG(p);
  $('#avatarMini').innerHTML = avatarSVG(p);
}
function renderPass() {
  const f = flight(), a = AP[S.dep], b = AP[S.arr];
  $('#pDep').textContent = a ? a.code : '—'; $('#pDepCity').textContent = a ? a.ville : 'Départ';
  $('#pArr').textContent = b ? b.code : '—'; $('#pArrCity').textContent = b ? b.ville : 'Arrivée';
  $('#pName').textContent = S.perso.name || 'Moi';
  $('#pSeat').textContent = S.seat || '—';
  const sc = schedule();
  $('#pDist').textContent = S.depTime ? S.depTime.replace(':', ' h ') : '—';
  $('#pDur').textContent = f ? fmtDur(estHours(f.km)) : '—';
  $('#pDate').textContent = [S.depDate ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(S.depDate + 'T12:00:00Z')) : '', (S.flightNo || '').toUpperCase(), S.termIn ? 'Terminal ' + S.termIn : '', S.gateIn ? 'Porte ' + S.gateIn : ''].filter(Boolean).join(' · ');
  renderTimeline(sc);
  $('#hdrRoute').textContent = a && b ? `${a.code} → ${b.code}` + (S.seat ? ' · ' + S.seat : '') : '';
  $('#sDep').textContent = a ? a.code : '—'; $('#sArr').textContent = b ? b.code : '—';
  $('#tLocL').textContent = b ? 'Heure à ' + b.ville : "Heure à l'arrivée";
}
function onConfig() {
  validSeat(); LS.set('seat', S.seat); LS.set('layout', S.layout); LS.set('perso', S.perso);
  renderPass(); updateStats(); fitRoute(); drawMap(); checkTiles(); buildRoute(); renderRoute(true);
  if (window.MV3D) window.MV3D.setConfig(cfg());
}
const cfg = () => ({ layout: L(), layoutKey: S.layout, seat: seat3d(), seatLabel: S.seat || '', perso: S.perso, personOpts: personOpts(S.perso), colors: { SKIN, HAIRC, TOPS }, dep: AP[S.dep], arr: AP[S.arr], flightNo: (S.flightNo || '').toUpperCase(), gate: gateOf(), terminal: S.termIn || '' });

/* ---------- position : GPS réel ou démo ---------- */
function feed(fx) {
  const prev = S.pos;
  if (fx.src === 'gps' && prev && prev.src === 'sched') S.hist = [];
  S.hist.push(fx); while (S.hist.length > 12) S.hist.shift();
  const old = S.hist.find(h => fx.t - h.t >= 4000) || S.hist[0];
  const dt = (fx.t - old.t) / 1000;
  if ((fx.spd == null || isNaN(fx.spd)) && dt > 0.8) fx.spd = hav(old.lat, old.lon, fx.lat, fx.lon) * 1000 / dt;
  if ((fx.hdg == null || isNaN(fx.hdg)) && old !== fx && hav(old.lat, old.lon, fx.lat, fx.lon) > 0.05) fx.hdg = bearing(old.lat, old.lon, fx.lat, fx.lon);
  if ((fx.hdg == null || isNaN(fx.hdg)) && prev) fx.hdg = prev.hdg;
  fx.vs = (fx.alt != null && old.alt != null && dt > 0.8) ? (fx.alt - old.alt) / dt : (prev ? prev.vs : 0);
  S.pos = fx;
  detectLanding(fx);
  if (fx.src === 'gps') {
    const last = S.track[S.track.length - 1];
    if (!last || hav(last[0], last[1], fx.lat, fx.lon) > 1.5 || fx.t - last[3] > 60000) {
      S.track.push([+fx.lat.toFixed(4), +fx.lon.toFixed(4), fx.alt == null ? null : Math.round(fx.alt), fx.t]);
      if (S.track.length > 6000) S.track.splice(0, S.track.length - 6000);
      LS.set('track', S.track);
    }
  }
  updateStats(); refreshPlace(); drawMap();
  if (window.MV3D) window.MV3D.update(fx, trackPts());
}
const trackPts = () => S.src === 'demo' ? demo.track : S.track;

let watchId = null, wl = null;
async function wake() { try { if ('wakeLock' in navigator && !wl) { wl = await navigator.wakeLock.request('screen'); wl.addEventListener('release', () => { wl = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.src !== 'off') wake(); });
function setPill(cls, txt) { const p = $('#gpsPill'); p.className = 'pill ' + cls; p.lastElementChild.textContent = txt; }
function startGPS() {
  stopDemo();
  if (!('geolocation' in navigator)) { setPill('', 'Pas de GPS'); return; }
  const key = S.dep + S.arr + new Date().toDateString();
  if (S.trackKey !== key) { S.track = []; S.trackKey = key; LS.set('track', []); LS.set('trackKey', key); }
  S.src = 'gps'; S.hist = []; LS.set('active', true);
  setPill('wait', 'Recherche GPS…');
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = navigator.geolocation.watchPosition(p => {
    const c = p.coords;
    setPill('on', 'GPS ±' + Math.round(c.accuracy) + ' m');
    feed({ lat: c.latitude, lon: c.longitude, alt: c.altitude, spd: c.speed, hdg: c.heading, acc: c.accuracy, t: p.timestamp || Date.now(), src: 'gps' });
  }, e => {
    if (e.code === 1) { setPill('', inFrame ? 'GPS bloqué ici' : 'GPS refusé'); toast(inFrame ? "Dans l'aperçu de Claude le GPS est bloqué. Installe l'appli, ou lance le vol de démo." : "Autorise la position pour Mon Vol dans les réglages du téléphone."); stopGPS(true); }
    else setPill('wait', 'Recherche GPS…');
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 180000 });
  wake(); $('#gpsCtl') && ($('#gpsCtl').hidden = false);
}
function stopGPS(keep) {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null; if (S.src === 'gps') S.src = 'off';
  if (!keep) { LS.set('active', false); setPill('', 'GPS arrêté'); }
  if (wl) { try { wl.release(); } catch (e) {} wl = null; }
}

/* vol de démo : un vol réaliste simulé le long de la route */
const demo = { on: false, t: 0, T: 0, speed: 60, timer: null, last: 0, track: [] };
// le vrai GPS dit que l'avion vole (plus de 320 km/h) : ça prime sur l'horaire
const gpsFlying = () => { const q = S.pos; return S.src === 'gps' && !!q && q.src === 'gps' && Date.now() - q.t < 120000 && (q.spd || 0) > 90; };
const AIR_KEYS = ['decollage', 'vol', 'approche', 'atterrissage'];
const DEMO_ARR = 1620; // après le toucher : roulage, débarquement, bagages, sortie
// horloge du vol : la vraie heure, ou celle du vol de démo (début de la démo = décollage prévu)
function vNow() {
  if (S.src === 'demo' && demo.on) { const s = schedule(); if (s) return s.D + demo.t * 1000; }
  return Date.now();
}
function demoAt(t, TT) {
  const f = flight(); if (!f) return null;
  const T = TT || demo.T, Lk = f.km, a = Math.min(1500, T * 0.2), b = Math.min(1800, T * 0.25);
  const vmax = Lk / (T - a / 2 - b / 2);
  const dist = tt => tt <= a ? vmax * tt * tt / (2 * a) : tt <= T - b ? vmax * (a / 2 + tt - a) : Lk - vmax * (T - tt) ** 2 / (2 * b);
  const vel = tt => tt <= a ? vmax * tt / a : tt <= T - b ? vmax : vmax * (T - tt) / b;
  const cruise = Math.min(11300, 3000 + Lk * 12), sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const alt = t < a ? cruise * sm((t - 40) / (a * 0.95)) : t > T - b ? cruise * sm((T - t - 60) / (b * 0.95)) : cruise;
  const s = Math.max(0, Math.min(Lk, dist(t))) / Lk;
  const ip = d3.geoInterpolate([f.a.lon, f.a.lat], [f.b.lon, f.b.lat]);
  const p = ip(s), q = ip(Math.min(1, s + 0.002)), p0 = ip(Math.max(0, s - 0.002));
  const hdg = s < 0.998 ? bearing(p[1], p[0], q[1], q[0]) : bearing(p0[1], p0[0], p[1], p[0]);
  return { lat: p[1], lon: p[0], alt, spd: vel(Math.max(t, 1)) * 1000, hdg, acc: 5, t: Date.now(), src: 'demo' };
}
function startDemo() {
  const f = flight(); if (!f) { toast('Choisis un départ et une arrivée différents.'); return; }
  stopGPS(); $('#gpsCtl').hidden = true; S.src = 'demo'; demo.on = true; demo.T = f.km / 0.236 + 1500; demo.t = 0; demo.last = performance.now(); S.hist = [];
  clearInterval(demo.timer); demo.timer = setInterval(tickDemo, 250);
  $('#demoCtl').hidden = false; setPill('demo', 'Démo ×' + demo.speed); map.follow = true; map.z = 5;
  tickDemo(); switchTab('map');
}
function tickDemo() {
  const now = performance.now(); demo.t = Math.min(demo.T + DEMO_ARR, demo.t + (now - demo.last) / 1000 * demo.speed); demo.last = now;
  const n = 80, tf = Math.min(demo.t, demo.T); demo.track = [];
  for (let i = 0; i <= n; i++) { const p = demoAt(tf * i / n); demo.track.push([p.lat, p.lon, p.alt, 0]); }
  $('#demoSlider').value = Math.round(tf / demo.T * 1000);
  const p = demoAt(tf); if (p) { if (demo.t >= demo.T) { p.spd = 0; p.alt = 0; } feed(p); }
}
function stopDemo() {
  if (!demo.on) return;
  demo.on = false; clearInterval(demo.timer); $('#demoCtl').hidden = true; S.src = 'off'; S.pos = null; setPill('', 'GPS arrêté');
  updateStats(); drawMap(); if (window.MV3D) window.MV3D.update(null, []);
}

/* position estimée d'après l'horaire, quand le GPS n'est pas allumé */
function estTick() {
  if (S.src === 'demo') return;
  // GPS allumé mais sans signal depuis 2 min (fréquent dans l'avion) : on montre la position estimée en attendant
  const gpsWait = S.src === 'gps' && (!S.pos || S.pos.src !== 'gps' || Date.now() - S.pos.t > 120000);
  if (S.src === 'gps' && !gpsWait) return;
  const s = schedule(), f = flight();
  const el = s && f ? (Date.now() - s.D) / 1000 : -1, TT = f ? f.km / 0.236 + 1500 : 0;
  if (s && f && el > 150 && el < TT && !landMark()) {
    const p = demoAt(el, TT); if (!p) return; p.src = 'sched'; p.t = Date.now();
    if (gpsWait) { if (S.pos && S.pos.src === 'gps') S.hist = []; setPill('wait', 'Recherche GPS · position estimée'); feed(p); return; }
    if (S.src !== 'sched') { S.src = 'sched'; S.hist = []; }
    setPill('demo', 'Position estimée'); feed(p);
  } else if (S.src === 'sched') { S.src = 'off'; S.pos = null; setPill('', 'GPS arrêté'); updateStats(); drawMap(); if (window.MV3D) window.MV3D.update(null, []); }
}
/* panneau des étapes (3D) et chronologie (Mon vol) */
const fmtClock = (t, tz) => fmtTime(new Date(t), tz);
function renderTimeline(s) {
  const box = $('#timeline'); if (!box) return;
  const f = flight();
  if (!s) { box.innerHTML = '<li class="mute">Entre la date et l’heure de départ pour voir ton parcours, étape par étape.</li>'; return; }
  const now = vNow(), ph = phaseAt(now);
  box.innerHTML = s.steps.map((st, i) => `${st.key === 'approche' ? '<li class="sep">À l’arrivée · heure de ' + esc(f.b.ville) + '</li>' : ''}<li class="${ph && ph.i === i ? 'cur' : st.t < now ? 'done' : ''}"><b class="num">${fmtClock(st.t, st.arr ? f.b.tz : f.a.tz)}</b><span>${esc(st.label)}</span></li>`).join('');
}
function tripTick() {
  renderMarks();
  const s = schedule(), box = $('#trip'), v3 = $('#v-3d');
  const now = vNow(); let ph = s ? phaseAt(now) : null;
  const gpsAir = !!ph && gpsFlying() && !AIR_KEYS.includes(ph.key); if (gpsAir) ph = Object.assign({}, ph, { key: 'vol', label: 'En vol' });
  const show = !!s && ph && ph.key !== 'vol';
  v3.classList.toggle('trip-on', !!show || (window.MV3D && window.MV3D.isAuto && $('#v-3d').classList.contains('airport')));
  if (!s) { $('#tripStep').textContent = 'Ton parcours à l’aéroport'; $('#tripSub').textContent = 'Entre la date et l’heure de départ dans Mon vol pour le suivre en temps réel.'; $('#tripNext').textContent = ''; $('#tripCount').textContent = ''; return; }
  const f = flight(), tz = f.a.tz, left = s.D - now;
  $('#tripStep').textContent = ph.key === 'avant' ? 'Ton parcours commence à ' + fmtClock(s.steps[0].t, tz) : ph.label;
  $('#tripSub').textContent = (window.MV3D && window.MV3D.sub) || (ph.key === 'avant' ? 'Ton personnage arrivera à l’aéroport à ce moment-là.' : '');
  $('#tripNext').textContent = ph.next ? 'Ensuite : ' + ph.next.label + ' à ' + fmtClock(ph.next.t, ph.next.arr ? f.b.tz : tz) : '';
  const toLand = s.TL ? s.TL - now : 0;
  $('#tripCount').textContent = gpsAir ? 'En vol d’après ton GPS · l’horaire entré n’est pas à jour' : left > 0 ? 'Départ dans ' + fmtDur(left / 3600e3) + ' (' + fmtClock(s.D, tz) + ')' : toLand > 0 ? 'Atterrissage dans ' + fmtDur(toLand / 3600e3) + ' (' + fmtClock(s.TL, f.b.tz) + ' à ' + f.b.ville + ')' : s.TL ? 'Atterri à ' + fmtClock(s.TL, f.b.tz) + ' (heure de ' + f.b.ville + ')' : 'Parti à ' + fmtClock(s.D, tz);
  if (S.tab === 'vol') renderTimeline(s);
  box.dataset.delay = s.delay;
  const lb = liveBadge(), di = $('#delayInfo');
  di.textContent = lb ? lb.text : s.delay ? 'Retard : ' + s.delay + ' min' : ''; di.className = lb ? lb.cls : '';
}

/* ---------- retard ou à l'heure ? (AeroDataBox, clé gratuite, toutes les 15 min au terminal) ---------- */
const LIVE = { busy: false, err: '', last: LS.get('live', null) };
const LIVE_EVERY = 15 * 60000;
const LIVE_DONE = ['Departed', 'EnRoute', 'Approaching', 'Arrived', 'Canceled', 'Diverted'];
const STATUS_FR = { Expected: 'Prévu', CheckIn: 'Enregistrement ouvert', Boarding: 'Embarquement en cours', GateClosed: 'Porte fermée', Departed: 'Parti', Delayed: 'Retardé', EnRoute: 'En vol', Approaching: 'En approche', Arrived: 'Arrivé', Canceled: 'Annulé', CanceledUncertain: 'Peut-être annulé', Diverted: 'Dérouté', Unknown: 'Horaire prévu seulement' };
const liveMonth = () => new Date().toISOString().slice(0, 7);
const liveQuota = () => { const q = LS.get('apiCount', null); return q && q.m === liveMonth() ? q : { m: liveMonth(), n: 0 }; };
const liveMine = L => L && L.fn === (S.flightNo || '').toUpperCase() && L.date === S.depDate;
function parseApiTime(o) {
  const s = o && (typeof o === 'string' ? o : o.utc); if (!s) return null;
  const t = Date.parse(String(s).trim().replace(' ', 'T')); return isFinite(t) ? t : null;
}
function liveBadge() {
  const L = LIVE.last; if (!liveMine(L)) return null;
  if (L.status === 'Canceled') return { text: 'Vol annulé', cls: 'bad' };
  if (L.status === 'Diverted') return { text: 'Vol dérouté', cls: 'bad' };
  if (L.delay >= 5) return { text: 'Retard +' + L.delay + ' min', cls: 'warn' };
  if (!L.rev && L.status === 'Unknown') return { text: 'Pas d’info en direct', cls: '' };
  return { text: L.delay <= -5 ? 'En avance' : 'À l’heure', cls: 'ok' };
}
function renderLive() {
  const L = LIVE.last, mine = liveMine(L), key = LS.get('apiKey', ''), f = flight(), tz = f ? f.a.tz : undefined;
  const b = LIVE.busy ? { text: 'Vérification…', cls: '' } : liveBadge() || { text: key ? 'En attente' : 'Pas de clé', cls: '' };
  $('#liveBadge').textContent = b.text; $('#liveBadge').className = 'lbadge ' + b.cls;
  let msg;
  if (mine) {
    msg = [STATUS_FR[L.status] || L.status,
      L.rev && L.delay ? 'nouveau départ ' + fmtClock(L.rev, tz) + ' au lieu de ' + fmtClock(L.sched, tz) : L.sched ? 'départ ' + fmtClock(L.rev || L.sched, tz) : '',
      L.term ? 'terminal ' + L.term : '', L.gate ? 'porte ' + L.gate : ''].filter(Boolean).join(' · ');
    msg += '. Vérifié à ' + fmtTime(new Date(L.at)) + (L.delay >= 5 ? ' : ton parcours à l’aéroport est décalé tout seul.' : '.');
    if (!L.gate && !LIVE_DONE.includes(L.status)) msg += ' Porte pas encore annoncée : elle s’écrira toute seule dès qu’elle sera connue.';
    if (LIVE.lastNews && Date.now() - LIVE.lastNews.at < 30 * 60000) msg = LIVE.lastNews.msg + ' (à ' + fmtTime(new Date(LIVE.lastNews.at)) + '). ' + msg;
    if (L.other) msg = 'Attention : ce vol part de ' + L.other + ', pas de ' + S.dep + '. Vérifie ton trajet. ' + msg;
  } else if (!key) msg = 'Ajoute ta clé API gratuite (en dessous) : au terminal, l’appli vérifiera toute seule toutes les 15 min si ton vol a du retard.';
  else if (!S.flightNo || !S.depDate) msg = 'Entre la date et le numéro de vol pour suivre les retards.';
  else msg = 'Je vérifierai ton vol toutes les 15 min, de 4 h avant le départ jusqu’au décollage (quand l’appli est ouverte).';
  if (LIVE.err) msg = LIVE.err + (mine ? ' Dernière info : ' + msg : '');
  if (mine && !navigator.onLine) msg += ' (Pas d’internet : dernière info gardée.)';
  $('#liveMsg').textContent = msg;
  $('#liveQuota').textContent = key ? liveQuota().n + ' vérification' + (liveQuota().n > 1 ? 's' : '') + ' ce mois-ci · ~200 gratuites' : '';
  $('#liveBtn').disabled = LIVE.busy;
}
async function liveCheck(manual) {
  const key = LS.get('apiKey', '').trim(), prov = LS.get('apiProv', 'rapid'), fnRaw = (S.flightNo || '').toUpperCase();
  const say = m => { LIVE.err = m; renderLive(); if (manual) toast(m); };
  if (!key) { $('#liveSet').open = true; return say('Colle d’abord ta clé API gratuite.'); }
  if (!fnRaw || !S.depDate) return say('Entre la date et le numéro de vol.');
  if (!navigator.onLine) return say('Pas d’internet pour l’instant.');
  if (LIVE.busy) return;
  LIVE.busy = true; LS.set('liveTry', Date.now()); renderLive();
  const fn = encodeURIComponent(fnRaw.replace(/\s+/g, '')), d = S.depDate;
  const url = prov === 'rapid' ? `https://aerodatabox.p.rapidapi.com/flights/number/${fn}/${d}` : `https://prod.api.market/api/v1/aedbx/aerodatabox/flights/number/${fn}/${d}`;
  const headers = prov === 'rapid' ? { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' } : { 'x-api-market-key': key, Accept: 'application/json' };
  try {
    const r = await fetch(url, { headers, cache: 'no-store' });
    const txt = r.status === 204 ? '' : await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
    if (r.ok) { const q = liveQuota(); q.n++; LS.set('apiCount', q); }
    if (!r.ok) throw new Error(r.status === 401 || r.status === 403 || (r.status === 400 && /key/i.test(txt)) ? 'Clé refusée : vérifie qu’elle est bien copiée et que tu as pris l’offre gratuite AeroDataBox.' : r.status === 429 ? 'Trop de demandes, ou quota gratuit du mois épuisé.' : r.status === 404 || r.status === 400 ? 'Vol introuvable ce jour-là : vérifie le numéro et la date.' : 'Le service ne répond pas (' + r.status + '). Je réessaierai.');
    const list = Array.isArray(j) ? j : j && Array.isArray(j.items) ? j.items : j && j.departure ? [j] : [];
    if (!list.length) throw new Error('Vol introuvable ce jour-là : vérifie le numéro et la date.');
    const iata = x => x && x.departure && x.departure.airport && x.departure.airport.iata;
    const locOf = dp => (dp.scheduledTime && dp.scheduledTime.local) || dp.scheduledTimeLocal || '';
    const pick = list.find(x => iata(x) === S.dep && locOf(x.departure).slice(0, 10) === d) || list.find(x => iata(x) === S.dep) || list[0];
    const dp = pick.departure || {};
    const sched = parseApiTime(dp.scheduledTime) || parseApiTime(dp.scheduledTimeUtc);
    const rev = parseApiTime(dp.revisedTime) || parseApiTime(dp.predictedTime) || parseApiTime(dp.actualTimeUtc);
    const delay = sched && rev ? Math.round((rev - sched) / 60000) : 0;
    const other = iata(pick) && iata(pick) !== S.dep ? iata(pick) : '';
    LIVE.last = { at: Date.now(), fn: fnRaw, date: d, status: pick.status || 'Unknown', sched, rev, delay, gate: (dp.gate || '').toUpperCase(), term: dp.terminal || '', other };
    LS.set('live', LIVE.last); LIVE.err = '';
    // on recale tout le parcours sur les vraies infos
    if (!other) {
      let changed = false; const loc = locOf(dp);
      if (/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(loc)) {
        const nd = loc.slice(0, 10), nt = loc.slice(11, 16);
        if (nd !== S.depDate || nt !== S.depTime) { S.depDate = nd; S.depTime = nt; LS.set('depDate', nd); LS.set('depTime', nt); $('#depDate').value = nd; $('#depTime').value = nt; LIVE.last.date = nd; LS.set('live', LIVE.last); changed = true; }
      }
      const dl = LIVE.last.status === 'Canceled' ? (S.delay || 0) : Math.max(0, delay);
      if (dl !== (S.delay || 0)) { S.delay = dl; LS.set('delay', dl); changed = true; }
      if (autoFill(LIVE.last.term, LIVE.last.gate)) changed = true;
      if (changed) onConfig();
    }
    if (manual) { const b = liveBadge(), n = LIVE.lastNews && Date.now() - LIVE.lastNews.at < 3000 ? LIVE.lastNews.msg + ' · ' : ''; toast(n + (b ? b.text : 'Vol trouvé')); }
  } catch (e) {
    LIVE.err = e && e.name === 'TypeError' ? 'Pas de réponse du service (internet coupé ?). Je réessaierai.' : (e.message || 'Erreur');
    if (manual) toast(LIVE.err);
  } finally { LIVE.busy = false; renderLive(); tripTick(); }
}
// terminal et porte : écrits tout seuls dès qu'ils sont annoncés (ou qu'ils changent)
function autoFill(term, gate) {
  term = (term || '').toUpperCase().slice(0, 6); gate = (gate || '').toUpperCase().slice(0, 5);
  const oldT = S.termIn, oldG = S.gateIn, newT = term && term !== oldT, newG = gate && gate !== oldG;
  if (!newT && !newG) return false;
  if (newT) { S.termIn = term; LS.set('termIn', term); }
  if (newG) { S.gateIn = gate; LS.set('gateIn', gate); }
  S.gateAuto = true; LS.set('gateAuto', true);
  [['#termIn', S.termIn, newT], ['#gateIn', S.gateIn, newG]].forEach(([id, v, isNew]) => { const el = $(id); el.value = v || ''; el.classList.add('auto'); if (isNew) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } });
  const where = [S.termIn ? 'terminal ' + S.termIn : '', S.gateIn ? 'porte ' + S.gateIn : ''].filter(Boolean).join(' · ');
  const msg = newG && oldG && S.gateAuto ? 'Changement de porte : ' + oldG + ' → ' + S.gateIn + (S.termIn ? ' (terminal ' + S.termIn + ')' : '') : newG ? 'Ta porte est annoncée : ' + where : 'Ton terminal est annoncé : ' + where;
  LIVE.lastNews = { at: Date.now(), msg }; toast(msg);
  try { if (navigator.vibrate) navigator.vibrate([180, 90, 180]); } catch (e) { }
  return true;
}
function liveDue() {
  if (!LS.get('apiKey', '') || !S.flightNo || !S.depDate || !navigator.onLine || document.hidden) return false;
  const s = schedule(); if (!s) return false;
  const now = Date.now(); if (now < s.D - 4 * 3600e3 || now > s.D + 30 * 60000) return false;
  if (now - LS.get('liveTry', 0) < LIVE_EVERY) return false;
  const L = LIVE.last; if (liveMine(L) && LIVE_DONE.includes(L.status)) return false;
  return true;
}
const liveTick = () => { if (liveDue()) liveCheck(false); };

/* ---------- chiffres du vol ---------- */
function setT(id, v, sub) { $('#' + id).innerHTML = v; if (sub !== undefined) $('#' + id + '2').innerHTML = sub || '&nbsp;'; }
function updateStats() {
  const p = S.pos, f = flight();
  if (!p) {
    ['tAlt', 'tSpd', 'tHdg', 'tRem', 'tEta'].forEach(id => setT(id, '—', ''));
    $('#dAlt').textContent = $('#dSpd').textContent = $('#dRem').textContent = $('#dEta').textContent = '—';
    $('#sFill').style.width = '0%'; $('#sPlane').style.left = '0%';
    $('#sDone').textContent = f ? 'Pas encore parti' : 'Choisis ton trajet';
    $('#sLeft').textContent = f ? fmtN(f.km) + ' km à parcourir' : '';
    if (f) { setT('tLoc', fmtTime(new Date(), f.b.tz), 'chez toi ' + fmtTime(new Date())); setT('tRem', fmtDur(estHours(f.km)), 'durée estimée'); }
    $('#dOver').textContent = f ? `${f.a.ville} → ${f.b.ville} · lance « Embarquer » ou la démo` : 'Choisis ton trajet dans Mon vol';
    return;
  }
  const kmh = (p.spd || 0) * 3.6;
  if (p.alt != null) { setT('tAlt', fmtN(p.alt) + '<em>m</em>', fmtN(p.alt * 3.281) + ' ft' + (p.vs > 2.5 ? ' · monte' : p.vs < -2.5 ? ' · descend' : '')); $('#dAlt').textContent = fmtN(p.alt) + ' m'; }
  else { setT('tAlt', '—', 'non fournie'); $('#dAlt').textContent = '—'; }
  setT('tSpd', fmtN(kmh) + '<em>km/h</em>', fmtN(kmh / 1.852) + ' nœuds'); $('#dSpd').textContent = fmtN(kmh) + ' km/h';
  setT('tHdg', p.hdg != null ? Math.round(p.hdg) + '°' : '—', p.hdg != null ? 'vers le ' + cardinal(p.hdg) : '');
  if (f) {
    const left = hav(p.lat, p.lon, f.b.lat, f.b.lon), done = hav(f.a.lat, f.a.lon, p.lat, p.lon);
    const pr = Math.max(0, Math.min(1, done / (done + left || 1)));
    $('#sFill').style.width = (pr * 100) + '%'; $('#sPlane').style.left = (pr * 100) + '%';
    $('#sDone').textContent = fmtN(done) + ' km parcourus'; $('#sLeft').textContent = fmtN(left) + ' km restants';
    const arrived = left < 8 && kmh < 60;
    const useV = kmh > 650 || (left < 250 && kmh > 150);
    const hrs = arrived ? 0 : useV ? left / kmh + Math.min(0.25, left / 2000) : left / 820 + (done < 150 ? 0.1 : 0.3);
    const eta = new Date(Date.now() + hrs * 3600e3);
    setT('tRem', arrived ? 'Arrivé' : fmtDur(hrs), arrived ? 'bienvenue à ' + f.b.ville : useV ? 'à cette vitesse' : 'estimé');
    setT('tEta', arrived ? '—' : fmtTime(eta, f.b.tz), 'heure de ' + f.b.ville);
    setT('tLoc', fmtTime(new Date(), f.b.tz), 'chez toi ' + fmtTime(new Date()));
    $('#dRem').textContent = arrived ? 'Arrivé' : fmtDur(hrs); $('#dEta').textContent = arrived ? '—' : fmtTime(eta, f.b.tz);
  }
}
let placeT = 0;
function refreshPlace() {
  const p = S.pos; if (!p) { $('#sOver').innerHTML = 'Au-dessus de : —'; return; }
  const now = Date.now(); if (now - placeT < 2500 && S.src === 'gps') return; placeT = now;
  const w = CITIES.list || WORLD.feats.length ? whereAt(p.lat, p.lon) : null, txt = placeName(p.lat, p.lon, CITIES.list ? w : null);
  $('#sOver').innerHTML = 'Au-dessus de : <b>' + esc(txt) + '</b>';
  $('#dOver').textContent = 'Au-dessus de : ' + txt;
  if (w) zoneAlerts(p, w);
  renderRoute();
}

/* ---------- carte façon Google Maps : satellite NASA (gardé hors-ligne) ou plan ---------- */
const LAYERS = {
  sat: { url: (z, x, y) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpeg`, max: 8, zmax: 11, cors: true, bg: '#0b2a45', credit: 'Images satellite NASA Blue Marble (GIBS)', ok: 0, err: 0 },
  plan: { url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`, max: 18, zmax: 18, cors: false, bg: '#aad3df', credit: '© les contributeurs OpenStreetMap', ok: 0, err: 0 }
};
URLS.sat = LAYERS.sat.url;
const mx = lon => (lon + 180) / 360;
const my = lat => { const s = Math.sin(Math.max(-85.0511, Math.min(85.0511, lat)) * rad); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
const ilat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / rad;
const tiles = new Map();
const map = { lat: 46, lon: 2, z: 3, follow: true, layer: LS.get('layer', 'sat'), vec: false, raf: 0, pr: null, cxp: 0, cyp: 0 };
const PLANE = new Path2D('M0-13c1.3 0 2 1.2 2 2.8v6.6l9.6 5.8v2.6L2 2.8v6l3 2.3v2L0 12l-5 1.1v-2l3-2.3v-6l-9.6 3v-2.6L-2-4.6v-6.6C-2-11.8-1.3-13 0-13z');
const cv = $('#map'), cx = cv.getContext('2d');
function tile(k, z, x, y) {
  const key = k + z + '/' + x + '/' + y; let t = tiles.get(key);
  if (t) return t;
  const L = LAYERS[k]; t = { img: new Image(), ok: false, err: false };
  if (L.cors) t.img.crossOrigin = 'anonymous';
  t.img.onload = () => { t.ok = true; L.ok++; if (map.vec && k === 'sat') { map.vec = false; } drawMap(); };
  t.img.onerror = () => { t.err = true; L.err++; if (!L.ok && L.err >= 4) layerFailed(k); };
  t.img.src = L.url(z, x, y); tiles.set(key, t);
  if (tiles.size > 700) tiles.delete(tiles.keys().next().value);
  return t;
}
function layerFailed(k) {
  if (k === 'plan' && map.layer === 'plan') { toast('Le plan a besoin d’internet : retour à la carte satellite.'); setLayer('sat'); return; }
  if (k === 'sat') { map.vec = true; drawMap(); }
}
function setLayer(k) {
  map.layer = k; LS.set('layer', k);
  document.querySelectorAll('#layerSeg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
  drawMap();
}
function drawTile(k, z, x, y, sx, sy, ts) {
  const t = tile(k, z, x, y);
  if (t.ok) { cx.drawImage(t.img, sx, sy, ts + 0.6, ts + 0.6); return; }
  for (let d = 1; d <= Math.min(z, 6); d++) {
    const px = x >> d, py = y >> d, pt = d === 1 ? tile(k, z - 1, px, py) : tiles.get(k + (z - d) + '/' + px + '/' + py);
    if (pt && pt.ok) { const sub = 256 / 2 ** d; cx.drawImage(pt.img, (x - (px << d)) * sub, (y - (py << d)) * sub, sub, sub, sx, sy, ts + 0.6, ts + 0.6); return; }
  }
}
function viewBox() {
  const w = cv.clientWidth, h = cv.clientHeight, narrow = w < 900, sheetH = narrow ? Math.min(h * 0.42, 300) : 0;
  return { w, h, narrow, cxp: narrow ? w / 2 : (w - 400) / 2, cyp: narrow ? (h - sheetH) / 2 : h / 2, vh: h - sheetH, vw: narrow ? w : w - 420 };
}
function zLimits() { const w = cv.clientWidth || 360; return [Math.max(1, Math.log2(w / 256)), map.vec ? 10 : LAYERS[map.layer].zmax]; }
function fitRoute() {
  const f = flight(); if (!f || S.pos) return;
  const ip = d3.geoInterpolate([f.a.lon, f.a.lat], [f.b.lon, f.b.lat]);
  let prev = f.a.lon; const xs = [], ys = [];
  for (let i = 0; i <= 64; i++) { const p = ip(i / 64); let lo = p[0]; while (lo - prev > 180) lo -= 360; while (lo - prev < -180) lo += 360; prev = lo; xs.push(lo); ys.push(my(p[1])); }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), vb = viewBox();
  map.lon = ((x0 + x1) / 2 + 540) % 360 - 180; map.lat = ilat((y0 + y1) / 2);
  const zx = Math.log2(vb.vw * 0.78 / ((x1 - x0) / 360 * 256 + 1e-6)), zy = Math.log2(vb.vh * 0.7 / ((y1 - y0) * 256 + 1e-6));
  const [zmin] = zLimits(); map.z = Math.max(zmin, Math.min(7, zx, zy)); map.follow = false;
}
function drawMap() { if (!map.raf) map.raf = requestAnimationFrame(() => { map.raf = 0; paintMap(); }); }
let labelsCache = null;
const APV = new Set(D.airports.map(a => a.ville));
function countryLabels() {
  if (labelsCache || !WORLD.feats.length) return labelsCache || [];
  labelsCache = WORLD.feats.filter(f => f.nom).map(f => ({ nom: f.nom, c: d3.geoCentroid(f), a: d3.geoArea(f) }));
  return labelsCache;
}
function halo(txt, x, y, font, fill) { cx.font = font; cx.lineWidth = 3.5; cx.strokeStyle = 'rgba(0,0,0,.65)'; cx.lineJoin = 'round'; cx.strokeText(txt, x, y); cx.fillStyle = fill || '#fff'; cx.fillText(txt, x, y); }
function paintMap() {
  if (!$('#v-map').classList.contains('show')) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), vb = viewBox(), w = vb.w, h = vb.h;
  if (!w || !h) return;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const p = S.pos, f = flight();
  if (map.follow && p) { map.lat = p.lat; map.lon = p.lon; }
  const [zmin, zmax] = zLimits(); map.z = Math.max(zmin, Math.min(zmax, map.z));
  const Z = map.z, WZ = 256 * 2 ** Z, Xc = mx(map.lon) * WZ, Yc = my(map.lat) * WZ, cxp = vb.cxp, cyp = vb.cyp;
  const k = map.vec ? null : map.layer, L = k && LAYERS[k];
  const pr = d3.geoMercator().scale(WZ / (2 * Math.PI)).rotate([-map.lon, 0]).translate([cxp, cyp - Yc + WZ / 2]).precision(0.4);
  map.pr = pr;
  const path = d3.geoPath(pr, cx);
  cx.fillStyle = L ? L.bg : '#0f4468'; cx.fillRect(0, 0, w, h);
  if (WORLD.fc && k !== 'plan') { cx.beginPath(); path(WORLD.fc); cx.fillStyle = k === 'sat' ? '#55663f' : '#cbbd91'; cx.fill(); }
  if (L) {
    const z = Math.max(0, Math.min(L.max, Math.round(Z))), n = 2 ** z, ts = 256 * 2 ** (Z - z), ox = cxp - Xc, oy = cyp - Yc;
    const i0 = Math.floor(-ox / ts), i1 = Math.floor((w - ox) / ts), j0 = Math.max(0, Math.floor(-oy / ts)), j1 = Math.min(n - 1, Math.floor((h - oy) / ts));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) drawTile(k, z, ((i % n) + n) % n, j, i * ts + ox, j * ts + oy, ts);
  }
  cx.textBaseline = 'middle'; cx.textAlign = 'center';
  if (WORLD.fc && k !== 'plan') {
    cx.beginPath(); WORLD.feats.forEach(ft => path(ft)); cx.strokeStyle = k === 'sat' ? 'rgba(255,255,255,.28)' : 'rgba(92,78,44,.5)'; cx.lineWidth = 0.8; cx.stroke();
    if (Z >= 2.3 && Z <= 7) countryLabels().forEach(c => {
      const px = c.a * (WZ / (2 * Math.PI)) ** 2; if (px < 5000 || px > 4e6) return;
      const q = pr(c.c); if (!q || q[0] < -50 || q[0] > w + 50 || q[1] < -20 || q[1] > h + 20) return;
      halo(c.nom, q[0], q[1], '600 13px Barlow, system-ui, sans-serif', 'rgba(255,255,255,.95)');
    });
  }
  if (k !== 'plan' && Z >= 4.2) { const seen = new Set(); cx.textAlign = 'left'; D.airports.forEach(a => {
    if (f && (a === f.a || a === f.b)) return; if (seen.has(a.ville)) return; seen.add(a.ville);
    const q = pr([a.lon, a.lat]); if (!q || q[0] < -20 || q[0] > w + 20 || q[1] < -20 || q[1] > h + 20) return;
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(q[0], q[1], 3, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 1.2; cx.stroke();
    halo(Z >= 6 ? a.ville + ' · ' + a.code : a.ville, q[0] + 7, q[1], '600 12px Barlow, system-ui, sans-serif');
  }); }
  cx.textAlign = 'left';
  if (f) {
    cx.beginPath(); path({ type: 'LineString', coordinates: [[f.a.lon, f.a.lat], [f.b.lon, f.b.lat]] });
    cx.setLineDash([8, 6]); cx.strokeStyle = '#ff6a45'; cx.lineWidth = 3; cx.stroke(); cx.setLineDash([]);
  }
  if (f && k !== 'plan' && Z >= 3.6 && ROUTE.items.length) {
    cx.textAlign = 'left';
    ROUTE.items.forEach(it => {
      if (it.type !== 'city' || (Z < 5 && it.pop < 250) || APV.has(it.nom)) return;
      const q = pr([it.lo, it.la]); if (!q || q[0] < -20 || q[0] > w + 20 || q[1] < -20 || q[1] > h + 20) return;
      cx.fillStyle = '#ffe2d9'; cx.beginPath(); cx.arc(q[0], q[1], 3, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 1.2; cx.stroke();
      halo(it.nom, q[0] + 6, q[1], '600 12px Barlow, system-ui, sans-serif', '#ffe2d9');
    });
  }
  const tr = trackPts();
  if (tr && tr.length > 1) { cx.beginPath(); path({ type: 'LineString', coordinates: tr.map(t => [t[1], t[0]]) }); cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 6; cx.lineCap = 'round'; cx.stroke(); cx.strokeStyle = '#fff'; cx.lineWidth = 3.2; cx.stroke(); }
  if (f) [f.a, f.b].forEach(a => {
    const q = pr([a.lon, a.lat]); if (!q) return;
    cx.fillStyle = '#ff6a45'; cx.beginPath(); cx.arc(q[0], q[1], 6, 0, 7); cx.fill(); cx.strokeStyle = '#fff'; cx.lineWidth = 2; cx.stroke();
    cx.font = '700 15px "Barlow Condensed", Barlow, sans-serif';
    const label = a.code + ' ' + a.ville, tw = cx.measureText(label).width;
    cx.fillStyle = 'rgba(10,22,34,.85)'; cx.fillRect(q[0] + 10, q[1] - 11, tw + 12, 22);
    cx.fillStyle = '#fff'; cx.fillText(label, q[0] + 16, q[1] + 1);
  });
  if (S.tab === 'radar') radar.list.forEach(a => {
    const q = pr([a.lon, a.lat]); if (!q || q[0] < -20 || q[0] > w + 20 || q[1] < -20 || q[1] > h + 20) return;
    const sel = radar.sel === a.id; a.sx = q[0]; a.sy = q[1];
    cx.save(); cx.translate(q[0], q[1]); cx.rotate(screenAngle(pr, a.lat, a.lon, a.trk || 0)); cx.scale(sel ? 1.15 : 0.8, sel ? 1.15 : 0.8);
    cx.fillStyle = sel ? '#ff6a45' : '#ffe08a'; cx.strokeStyle = 'rgba(0,0,0,.6)'; cx.lineWidth = 1.5; cx.stroke(PLANE); cx.fill(PLANE); cx.restore();
    if (sel || Z >= 6) halo(a.cs, q[0] + 12, q[1] - 10, '600 12px Barlow, sans-serif');
  });
  map.planeXY = null;
  if (p) {
    const q = pr([p.lon, p.lat]);
    if (q) {
      map.planeXY = q;
      cx.save(); cx.translate(q[0], q[1]);
      cx.fillStyle = 'rgba(255,106,69,.25)'; cx.beginPath(); cx.arc(0, 0, 24, 0, 7); cx.fill();
      cx.rotate(screenAngle(pr, p.lat, p.lon, p.hdg || 0)); cx.scale(1.6, 1.6);
      cx.fillStyle = '#fff'; cx.strokeStyle = '#ff6a45'; cx.lineWidth = 1.6; cx.fill(PLANE); cx.stroke(PLANE); cx.restore();
      if (S.tab === 'map') halo('Touche l’avion pour la 3D', q[0] + 28, q[1] + 2, '600 12px Barlow, sans-serif', '#ffd7cb');
    }
  }
  $('#mapCredit').textContent = map.vec ? 'Carte simplifiée : satellite pas encore enregistré' + (inFrame ? ' (bloqué dans l’aperçu Claude)' : '') : LAYERS[map.layer].credit;
}
function screenAngle(pr, la, lo, hdg) {
  const a = pr([lo, la]), n = ahead(la, lo, hdg, 30), b = pr([n[1], n[0]]);
  return a && b ? Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2 : 0;
}
function onMapTap(x, y) {
  if (map.planeXY && Math.hypot(x - map.planeXY[0], y - map.planeXY[1]) < 34) { open3D(); return; }
  if (S.tab === 'radar') { const hit = radar.list.find(a => a.sx != null && Math.hypot(x - a.sx, y - a.sy) < 22); if (hit) { radar.sel = hit.id; renderRadarList(); drawMap(); } }
}
function open3D() { switchTab('3d'); if (window.MV3D && window.MV3D.mode) window.MV3D.mode('ext'); }
(function mapInput() {
  const box = $('#mapbox'), pts = new Map(); let pinch = 0, down = null;
  const zoom = f => { const [a, b] = zLimits(); map.z = Math.max(a, Math.min(b, map.z + Math.log2(f))); drawMap(); };
  box.addEventListener('pointerdown', e => { box.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); down = pts.size === 1 ? { x: e.clientX, y: e.clientY, t: Date.now(), moved: 0 } : null; });
  box.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; return; }
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    if (down && down.moved < 6) return;
    const WZ = 256 * 2 ** map.z;
    map.follow = false;
    map.lon = ((map.lon - dx / WZ * 360) + 540) % 360 - 180;
    map.lat = ilat(Math.max(0.001, Math.min(0.999, my(map.lat) - dy / WZ)));
    drawMap();
  });
  const up = e => {
    if (down && pts.size === 1 && down.moved < 6 && Date.now() - down.t < 450) { const r = box.getBoundingClientRect(); onMapTap(e.clientX - r.left, e.clientY - r.top); }
    pts.delete(e.pointerId); pinch = 0; if (!pts.size) down = null;
  };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', e => { pts.delete(e.pointerId); pinch = 0; down = null; });
  box.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.002)); }, { passive: false });
  box.addEventListener('dblclick', () => zoom(2));
  $('#zIn').onclick = () => zoom(2); $('#zOut').onclick = () => zoom(0.5);
  $('#zMe').onclick = () => { if (S.pos) { map.follow = true; map.z = Math.max(map.z, 5.5); } else fitRoute(); drawMap(); };
  $('#layerSeg').onclick = e => { const b = e.target.closest('button'); if (b) { map.vec = false; LAYERS[b.dataset.k].err = 0; setLayer(b.dataset.k); } };
  addEventListener('resize', drawMap);
})();

/* ---------- télécharger la carte satellite du trajet pour l'avion ---------- */
function tileListForRoute() {
  const f = flight(), set = new Set(), u = LAYERS.sat.url;
  for (let z = 0; z <= 4; z++) for (let x = 0; x < 2 ** z; x++) for (let y = 0; y < 2 ** z; y++) set.add(u(z, x, y));
  if (f) {
    const ip = d3.geoInterpolate([f.a.lon, f.a.lat], [f.b.lon, f.b.lat]), steps = Math.max(20, Math.ceil(f.km / 25)), RAD = { 5: 650, 6: 480, 7: 330, 8: 190 };
    for (let s = 0; s <= steps; s++) {
      const [lo, la] = ip(s / steps);
      for (const z of [5, 6, 7, 8]) {
        const n = 2 ** z, dLa = RAD[z] / 111, dLo = RAD[z] / (111 * Math.max(0.2, Math.cos(la * rad)));
        const x0 = Math.floor(mx(lo - dLo) * n), x1 = Math.floor(mx(lo + dLo) * n), y0 = Math.floor(my(Math.min(85, la + dLa)) * n), y1 = Math.floor(my(Math.max(-85, la - dLa)) * n);
        for (let x = x0; x <= x1; x++) for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) set.add(u(z, ((x % n) + n) % n, y));
      }
    }
  }
  return [...set];
}
function checkTiles() {
  const n = tileListForRoute().length, mb = Math.max(1, Math.round(n * 14 / 1024));
  const btn = $('#tilesBtn');
  if (inFrame) { btn.hidden = true; return setCk('#ckMap', 'bad', `Dans l'aperçu de Claude les images satellite sont bloquées. Dans l'appli installée : environ ${n} images, ${mb} Mo.`); }
  btn.hidden = false;
  const vil = CITIES.list ? ' Liste des villes survolées enregistrée.' : ' La liste des villes survolées sera enregistrée avec internet.';
  if (LS.get('tilesKey', '') === S.dep + S.arr) { btn.textContent = 'Mettre à jour'; return setCk('#ckMap', CITIES.list ? 'ok' : 'bad', `Carte satellite de ${S.dep} → ${S.arr} enregistrée pour le vol.` + vil); }
  btn.textContent = 'Télécharger';
  setCk('#ckMap', 'bad', `Pas encore enregistrée : environ ${n} images, ${mb} Mo. À faire avec le wifi.` + vil);
}
async function downloadTiles() {
  loadCities();
  if (!('caches' in window)) return setCk('#ckMap', 'bad', 'Ce navigateur ne peut pas garder la carte hors-ligne.');
  if (!navigator.onLine) return setCk('#ckMap', 'bad', 'Il faut internet pour télécharger la carte.');
  const urls = tileListForRoute(), q = urls.slice(), c = await caches.open('monvol-tiles'), btn = $('#tilesBtn');
  let done = 0, fail = 0; btn.disabled = true;
  const work = async () => {
    while (q.length) {
      const u = q.pop();
      try { if (!(await c.match(u))) { const r = await fetch(u, { mode: 'cors' }); if (!r.ok) throw new Error(r.status); await c.put(u, r); } } catch (e) { fail++; }
      done++; if (done % 8 === 0 || done === urls.length) setCk('#ckMap', '', `Téléchargement… ${done} / ${urls.length} images`);
    }
  };
  await Promise.all(Array.from({ length: 6 }, work));
  btn.disabled = false;
  if (fail > urls.length * 0.05) { setCk('#ckMap', 'bad', `${urls.length - fail} images enregistrées, ${fail} ratées : relance pour compléter.`); return; }
  LS.set('tilesKey', S.dep + S.arr); checkTiles();
}

/* ---------- radar en direct (il faut internet) ---------- */
const radar = { list: [], sel: null, timer: null, at: null, srcIdx: 0, busy: false };
const readsb = j => (j.ac || j.aircraft || []).filter(a => a.lat != null && a.lon != null).map(a => ({ id: a.hex, cs: (a.flight || '').trim() || a.r || a.hex, type: a.t || '', reg: a.r || '', lat: a.lat, lon: a.lon, ft: a.alt_baro === 'ground' ? 0 : (typeof a.alt_baro === 'number' ? a.alt_baro : a.alt_geom), kt: a.gs, trk: a.track != null ? a.track : (a.true_heading || 0) }));
// les services radar refusent les sites web : on passe par ton relais Cloudflare (radar-worker.js)
const RADAR_PROXY = 'https://monvol-radar.entreprisechubb.workers.dev';
const viaP = u => RADAR_PROXY && !RADAR_PROXY.startsWith('__') ? RADAR_PROXY + '/?u=' + encodeURIComponent(u) : u;
const SOURCES = [
  { n: 'adsb.lol', pt: (la, lo, nm) => viaP(`https://api.adsb.lol/v2/point/${la}/${lo}/${nm}`), cs: c => viaP(`https://api.adsb.lol/v2/callsign/${c}`), parse: readsb },
  { n: 'airplanes.live', pt: (la, lo, nm) => `https://api.airplanes.live/v2/point/${la}/${lo}/${nm}`, cs: c => `https://api.airplanes.live/v2/callsign/${c}`, parse: readsb },
  { n: 'OpenSky', pt: (la, lo) => viaP(`https://opensky-network.org/api/states/all?lamin=${(la - 2).toFixed(2)}&lomin=${(lo - 3).toFixed(2)}&lamax=${(la + 2).toFixed(2)}&lomax=${(lo + 3).toFixed(2)}`), cs: null,
    parse: j => (j.states || []).filter(s => s[5] != null && s[6] != null).map(s => ({ id: s[0], cs: (s[1] || '').trim() || s[0], type: '', reg: s[2] || '', lat: s[6], lon: s[5], ft: s[8] ? 0 : (s[7] != null ? s[7] * 3.281 : null), kt: s[9] != null ? s[9] * 1.944 : null, trk: s[10] || 0 })) }
];
async function getJSON(u) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 9000);
  try { const r = await fetch(u, { signal: ac.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); } finally { clearTimeout(t); }
}
async function radarLoad(center, callsign) {
  if (radar.busy) return; radar.busy = true;
  const st = $('#rpStatus');
  if (!navigator.onLine) { st.textContent = 'Pas d’internet'; radar.busy = false; return; }
  st.textContent = 'Chargement…';
  const order = SOURCES.map((s, i) => SOURCES[(radar.srcIdx + i) % SOURCES.length]);
  for (const s of order) {
    try {
      let list;
      if (callsign) { if (!s.cs) continue; list = s.parse(await getJSON(s.cs(encodeURIComponent(callsign)))); }
      else list = s.parse(await getJSON(s.pt(center[1].toFixed(3), center[0].toFixed(3), 150)));
      radar.srcIdx = SOURCES.indexOf(s);
      if (callsign) {
        if (!list.length) { st.textContent = callsign + ' introuvable en ce moment'; radar.busy = false; return; }
        const a = list[0]; radar.sel = a.id; map.follow = false; map.lat = a.lat; map.lon = a.lon; map.z = Math.max(map.z, 6); radar.at = [a.lon, a.lat]; radar.busy = false; return radarLoad(radar.at);
      }
      const c = center;
      list.forEach(a => { a.d = hav(c[1], c[0], a.lat, a.lon); });
      list.sort((x, y) => x.d - y.d); radar.list = list.slice(0, 120); radar.at = center;
      st.textContent = `${list.length} avions · ${s.n} · ${fmtTime(new Date())}`;
      renderRadarList(); drawMap(); radar.busy = false; return;
    } catch (e) { /* source suivante */ }
  }
  st.textContent = inFrame ? 'Bloqué dans l’aperçu Claude : marche dans l’appli installée' : 'Services radar injoignables, réessaie plus tard';
  radar.busy = false;
}
function renderRadarList() {
  $('#rpList').innerHTML = radar.list.slice(0, 40).map(a => {
    const alt = a.ft == null ? '—' : a.ft === 0 ? 'au sol' : fmtN(a.ft / 3.281) + ' m';
    const spd = a.kt == null ? '' : fmtN(a.kt * 1.852) + ' km/h';
    return `<li data-id="${esc(a.id)}" class="${radar.sel === a.id ? 'sel' : ''}"><b>${esc(a.cs)}</b><span class="r">${alt}</span><small>${esc([a.type, a.reg].filter(Boolean).join(' · ') || 'Avion')} · ${spd} · à ${fmtN(a.d)} km</small></li>`;
  }).join('') || '<li><small>Aucun avion trouvé ici.</small></li>';
}
$('#rpList').addEventListener('click', e => { const li = e.target.closest('li[data-id]'); if (!li) return; const a = radar.list.find(x => x.id === li.dataset.id); if (!a) return; radar.sel = a.id; map.follow = false; map.lat = a.lat; map.lon = a.lon; renderRadarList(); drawMap(); });
$('#rpHere').onclick = () => radarLoad([map.lon, map.lat]);
$('#rpMe').onclick = () => {
  if (S.pos) { map.follow = true; return radarLoad([S.pos.lon, S.pos.lat]); }
  if (!navigator.geolocation) return;
  $('#rpStatus').textContent = 'Localisation…';
  navigator.geolocation.getCurrentPosition(p => { const c = [p.coords.longitude, p.coords.latitude]; map.follow = false; map.lon = c[0]; map.lat = c[1]; map.z = Math.max(map.z, 7); radarLoad(c); },
    () => { $('#rpStatus').textContent = inFrame ? 'Position bloquée dans l’aperçu Claude' : 'Position refusée'; }, { timeout: 15000 });
};
$('#csForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#csIn').value.trim().toUpperCase().replace(/\s+/g, ''); if (v) radarLoad(null, v); });
function radarAuto(on) {
  clearInterval(radar.timer); radar.timer = null;
  if (!on) return;
  if (!radar.at) { const f = flight(); radar.at = S.pos ? [S.pos.lon, S.pos.lat] : (f ? [f.a.lon, f.a.lat] : [map.lon, map.lat]); if (!S.pos) { map.follow = false; map.lon = radar.at[0]; map.lat = radar.at[1]; map.z = Math.max(map.z, 6.5); } }
  radarLoad(radar.at);
  radar.timer = setInterval(() => { if (document.visibilityState === 'visible' && radar.at) radarLoad(radar.at); }, 12000);
}

/* ---------- onglets ---------- */
function switchTab(t) {
  S.tab = t;
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
  $('#v-vol').classList.toggle('show', t === 'vol');
  $('#v-map').classList.toggle('show', t === 'map' || t === 'radar');
  $('#v-map').classList.toggle('radar', t === 'radar');
  $('#v-3d').classList.toggle('show', t === '3d');
  radarAuto(t === 'radar');
  if (window.MV3D) window.MV3D.show(t === '3d');
  drawMap();
}
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => switchTab(b.dataset.t));

/* ---------- avant d'embarquer ---------- */
function setCk(id, cls, txt) { const li = $(id); li.classList.remove('ok', 'bad'); if (cls) li.classList.add(cls); li.querySelector('.st').textContent = cls === 'ok' ? '✓' : cls === 'bad' ? '!' : li.querySelector('.st').textContent; li.querySelector('small').textContent = txt; }
async function checkOffline() {
  if (inFrame) return setCk('#ckOff', 'bad', "Dans l'aperçu de Claude rien n'est gardé hors-ligne. Installe l'appli sur ton téléphone.");
  if (!('serviceWorker' in navigator) || !('caches' in window)) return setCk('#ckOff', 'bad', 'Ce navigateur ne peut pas garder l’appli hors-ligne. Essaie Safari ou Chrome.');
  try {
    const okApp = await caches.match('app.js', { ignoreSearch: true }) || await caches.match(new URL('app.js', location.href).href);
    const okWorld = WORLD.src ? await caches.match(WORLD.src) : null;
    const ok3d = await caches.match(URLS.three);
    if (okApp && okWorld && ok3d) setCk('#ckOff', 'ok', 'Appli, carte du monde et 3D enregistrées sur ce téléphone.');
    else setCk('#ckOff', 'bad', 'Enregistrement en cours… garde internet une minute puis rouvre cet écran.');
  } catch (e) { setCk('#ckOff', 'bad', 'Vérification impossible.'); }
}
$('#gpsTest').onclick = () => {
  if (!navigator.geolocation) return setCk('#ckGps', 'bad', 'Pas de GPS sur cet appareil.');
  setCk('#ckGps', '', 'Recherche de ta position…');
  navigator.geolocation.getCurrentPosition(p => setCk('#ckGps', 'ok', `Ça marche : précision ${Math.round(p.coords.accuracy)} m${p.coords.altitude != null ? ', altitude fournie' : ''}.`),
    e => setCk('#ckGps', 'bad', e.code === 1 ? (inFrame ? "Bloqué dans l'aperçu de Claude : teste-le dans l'appli installée." : 'Refusé : autorise la position pour cette appli dans les réglages.') : 'Pas de signal pour l’instant : réessaie près d’une fenêtre.'),
    { enableHighAccuracy: true, timeout: 30000, maximumAge: 0 });
};
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('#installBtn').hidden = false; });
$('#installBtn').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $('#installBtn').hidden = true; checkInstall(); };
function checkInstall() {
  const sa = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  if (sa) return setCk('#ckInst', 'ok', 'Installée : lance-la depuis son icône.');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  setCk('#ckInst', 'bad', inFrame ? 'Ouvre le lien de ton appli hébergée, puis ajoute-la à l’écran d’accueil.' : ios ? 'Dans Safari : bouton Partager, puis « Sur l’écran d’accueil ».' : 'Menu du navigateur, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».');
}

/* ---------- petits messages ---------- */
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.style.cssText = 'position:fixed;left:50%;bottom:calc(84px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:50;max-width:min(92vw,480px);padding:12px 16px;border-radius:12px;background:#22384d;color:#fff;font-size:15px;box-shadow:0 10px 30px rgba(0,0,0,.4)'; document.body.appendChild(t); }
  t.textContent = msg; t.style.display = 'block'; clearTimeout(t._h); t._h = setTimeout(() => { t.style.display = 'none'; }, 6000);
}

/* ---------- branchements ---------- */
setupAC($('#depIn'), $('#depList'), 'dep');
setupAC($('#arrIn'), $('#arrList'), 'arr');
$('#depIn').value = AP[S.dep] ? S.dep + ' · ' + AP[S.dep].ville : '';
$('#arrIn').value = AP[S.arr] ? S.arr + ' · ' + AP[S.arr].ville : '';
$('#swapBtn').onclick = () => { [S.dep, S.arr] = [S.arr, S.dep]; LS.set('dep', S.dep); LS.set('arr', S.arr); $('#depIn').value = AP[S.dep] ? S.dep + ' · ' + AP[S.dep].ville : ''; $('#arrIn').value = AP[S.arr] ? S.arr + ' · ' + AP[S.arr].ville : ''; onConfig(); };
// « Nouveau vol » : on efface le trajet, l'heure, le n° de vol, la porte… (le personnage, la place et la clé restent)
function clearFlight() {
  stopDemo(); stopGPS();
  Object.assign(S, { seat: '', dep: '', arr: '', depDate: '', depTime: '', flightNo: '', termIn: '', gateIn: '', gateAuto: false, delay: 0, track: [], trackKey: '', pos: null, hist: [] });
  ['dep', 'arr', 'depDate', 'depTime', 'flightNo', 'termIn', 'gateIn', 'trackKey'].forEach(k => LS.set(k, ''));
  LS.set('gateAuto', false); LS.set('delay', 0); LS.set('track', []); LS.set('live', null); LS.set('liveTry', 0); LS.set('landedAt', null); LS.set('takeoffAt', null); S.wasFlying = false;
  LIVE.last = null; LIVE.err = ''; LIVE.lastNews = null;
  ['#depIn', '#arrIn', '#depDate', '#depTime', '#flightNo', '#termIn', '#gateIn'].forEach(id => { const el = $(id); el.value = ''; el.classList.remove('auto', 'flash'); });
  $('#seatmap').querySelectorAll('.seat').forEach(x => x.setAttribute('aria-pressed', 'false'));
  onConfig(); tripTick(); renderLive(); if (window.MV3D) window.MV3D.update(null, []);
  window.scrollTo({ top: 0, behavior: 'smooth' }); toast('Vol effacé : entre ton nouveau trajet.');
}
$('#newFlight').onclick = e => {
  const b = e.currentTarget;
  if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Effacer ce vol ?'; clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Nouveau vol'; }, 4000); return; }
  clearTimeout(b._t); b.classList.remove('sure'); b.textContent = 'Nouveau vol'; clearFlight();
};
$('#layoutSeg').onclick = e => { const b = e.target.closest('button'); if (!b) return; S.layout = b.dataset.l; validSeat(); renderSeatmap(); onConfig(); };
$('#seatmap').onclick = e => { const b = e.target.closest('.seat'); if (!b) return; S.seat = b.dataset.s; $('#seatmap').querySelectorAll('.seat').forEach(x => x.setAttribute('aria-pressed', x === b)); onConfig(); };
document.querySelector('.perso').addEventListener('click', e => {
  const pb = e.target.closest('button[data-preset]');
  if (pb) { Object.assign(S.perso, PRESETS[+pb.dataset.preset]); renderPersoOpts(); onConfig(); return; }
  const b = e.target.closest('button[data-k]'); if (!b) return;
  const k = b.dataset.k; S.perso[k] = /^\d+$/.test(b.dataset.v) ? +b.dataset.v : b.dataset.v;
  if (k === 'g' && b.dataset.v === 'f') S.perso.beard = 'aucune';
  renderPersoOpts(); onConfig();
});
$('#nameIn').value = S.perso.name || '';
$('#nameIn').addEventListener('input', e => { S.perso.name = e.target.value.trim(); onConfig(); });
$('#randBtn').onclick = () => {
  const r = n => Math.floor(Math.random() * n);
  const g = r(2) ? 'h' : 'f', hairs = g === 'h' ? ['court', 'degrade', 'herisse', 'boucles', 'afro', 'crete', 'chauve', 'long'] : ['long', 'queue', 'chignon', 'boucles', 'afro', 'tresses', 'court', 'degrade'];
  Object.assign(S.perso, { g, skin: r(SKIN.length), hair: hairs[r(hairs.length)], hairC: r(HAIRC.length), beard: g === 'h' ? BEARDS[r(BEARDS.length)][0] : 'aucune', style: STYLES[r(STYLES.length)][0], top: r(TOPS.length), acc: ACCS[r(ACCS.length)][0] });
  renderPersoOpts(); onConfig();
};
[['#depDate', 'depDate'], ['#depTime', 'depTime'], ['#flightNo', 'flightNo'], ['#gateIn', 'gateIn'], ['#termIn', 'termIn']].forEach(([id, k]) => {
  const el = $(id); el.value = S[k] || '';
  if ((k === 'gateIn' || k === 'termIn') && S.gateAuto && S[k]) el.classList.add('auto');
  el.addEventListener('change', () => {
    S[k] = el.value.trim(); if (k === 'flightNo' || k === 'gateIn' || k === 'termIn') S[k] = S[k].toUpperCase();
    if (k === 'depDate' || k === 'depTime') { S.delay = 0; LS.set('delay', 0); }
    if (k === 'gateIn' || k === 'termIn') { el.classList.remove('auto'); }
    // autre vol : on efface la porte et le terminal trouvés pour l'ancien
    if ((k === 'flightNo' || k === 'depDate') && S.gateAuto) { S.gateIn = S.termIn = ''; S.gateAuto = false; LS.set('gateIn', ''); LS.set('termIn', ''); LS.set('gateAuto', false); ['#gateIn', '#termIn'].forEach(i => { $(i).value = ''; $(i).classList.remove('auto'); }); LIVE.lastNews = null; }
    LS.set(k, S[k]); onConfig(); tripTick();
  });
});
$('#apiKey').value = LS.get('apiKey', ''); $('#apiProv').value = LS.get('apiProv', 'rapid');
$('#apiKey').addEventListener('change', e => { LS.set('apiKey', e.target.value.trim()); LIVE.err = ''; LS.set('liveTry', 0); renderLive(); if (e.target.value.trim()) liveCheck(true); });
$('#apiProv').addEventListener('change', e => { LS.set('apiProv', e.target.value); LIVE.err = ''; renderLive(); });
$('#liveBtn').onclick = () => liveCheck(true);
['#depDate', '#depTime', '#flightNo'].forEach(id => $(id).addEventListener('change', () => { LIVE.err = ''; LS.set('liveTry', 0); renderLive(); }));
window.addEventListener('online', () => { renderLive(); liveTick(); });
window.addEventListener('offline', renderLive);
document.addEventListener('visibilitychange', () => { if (!document.hidden) liveTick(); });
setInterval(() => { liveTick(); renderLive(); }, 30000);
renderLive(); setTimeout(liveTick, 2500);
const setDelay = d => {
  const to = takeoffMark();
  if (to) LS.set('takeoffAt', { k: to.k, t: to.t + d * 60000 }); else { S.delay = Math.max(0, (S.delay || 0) + d); LS.set('delay', S.delay); }
  schedMemo.k = null; onConfig(); tripTick();
};
$('#delayPlus').onclick = () => setDelay(5); $('#delayMinus').onclick = () => setDelay(-5);
setInterval(() => { tripTick(); estTick(); renderRoute(); }, 1000);
{ const l = LS.get('cities', null); if (Array.isArray(l) && l.length > 1000) setCities(l); }
setTimeout(() => loadCities(), 2500); window.addEventListener('online', () => loadCities());
$('#routeAll').onclick = () => { ROUTE.all = !ROUTE.all; $('#routeBox').classList.toggle('all', ROUTE.all); renderRoute(true); };
$('#goBtn').onclick = () => { if (!flight()) return toast('Choisis un départ et une arrivée différents.'); startGPS(); map.follow = true; map.z = 5.5; switchTab('map'); };
$('#demoBtn').onclick = startDemo;
$('#demoStop').onclick = stopDemo;
$('#demoSpeed').innerHTML = [1, 30, 120, 600].map(v => `<button data-v="${v}" aria-pressed="${v === demo.speed}">×${v}</button>`).join('');
$('#demoSpeed').onclick = e => { const b = e.target.closest('button'); if (!b) return; demo.speed = +b.dataset.v; $('#demoSpeed').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); setPill('demo', 'Démo ×' + demo.speed); };
$('#demoSlider').oninput = e => { demo.t = demo.T * e.target.value / 1000; demo.last = performance.now(); tickDemo(); };
$('#sheetGrab').onclick = () => { $('#sheet').classList.toggle('mini'); drawMap(); };
(function gpsCtl() {
  const d = document.createElement('div'); d.id = 'gpsCtl'; d.hidden = true; d.style.cssText = 'margin-top:12px;display:flex;gap:8px;flex-wrap:wrap';
  d.innerHTML = '<button class="btn ghost small" id="gpsStop">Arrêter le suivi</button><button class="btn ghost small" id="trkClear">Effacer le trajet</button>';
  $('#sheet').appendChild(d);
  $('#gpsStop').onclick = () => { stopGPS(); d.hidden = true; };
  $('#trkClear').onclick = () => { S.track = []; LS.set('track', []); drawMap(); if (window.MV3D) window.MV3D.update(S.pos, []); };
})();

window.MV = { S, AP, LAYOUTS, WORLD, URLS, inFrame, hav, cfg, flight, trackPts, placeName, mx, my, schedule, phaseAt, now: vNow, gpsFlying };
if (inFrame) $('#previewNote').hidden = false;
validSeat(); renderSeatmap(); renderPersoOpts(); renderPass(); fitRoute(); updateStats(); checkInstall(); checkTiles(); setLayer(map.layer);
$('#tilesBtn').onclick = downloadTiles;
tripTick();
$('#see3d').onclick = open3D;
switchTab('vol');
loadWorld();
if (!inFrame && 'serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').then(() => setTimeout(checkOffline, 4000)).catch(() => {}); }
else checkOffline();
if (LS.get('active', false) && !inFrame) { startGPS(); switchTab('map'); }
}
