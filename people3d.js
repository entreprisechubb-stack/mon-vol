/* Mon Vol — personnages 3D : corps articulé, visage complet, mains, vêtements, valise, sac à dos.
   Chaque morceau du corps est une seule géométrie colorée (rapide sur téléphone). */
(function () {
'use strict';
let T = null, MAT = null;
const GEO = {};
const MVP = window.MVP = {};

MVP.init = function (three) {
  if (T) return;
  T = three;
  MAT = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x1c1c1c });
  MVP.MAT = MAT;
};
const C = c => (c && c.isColor) ? c : new T.Color(c);
const mix = (a, b, t) => C(a).clone().lerp(C(b), t);
const G = (k, f) => GEO[k] || (GEO[k] = f());
MVP.quality = 1;
const Q = (n, min) => Math.max(min || 4, Math.round(n * MVP.quality));
const sph = (r, w, h, ps, pl, ts, tl) => { w = Q(w || 12, 5); h = Q(h || 9, 4); return G(['s', r, w, h, ps, pl, ts, tl].join(), () => new T.SphereGeometry(r, w, h, ps || 0, pl == null ? Math.PI * 2 : pl, ts || 0, tl == null ? Math.PI : tl)); };
const cyl = (a, b, h, s, open, ts, tl) => { s = Q(s || 10, 5); return G(['c', a, b, h, s, open, ts, tl].join(), () => new T.CylinderGeometry(a, b, h, s, 1, !!open, ts || 0, tl == null ? Math.PI * 2 : tl)); };
const box = (x, y, z) => G(['b', x, y, z].join(), () => new T.BoxGeometry(x, y, z));
const tor = (r, t, a, b, arc) => { a = Q(a, 3); b = Q(b, 6); return G(['t', r, t, a, b, arc].join(), () => new T.TorusGeometry(r, t, a, b, arc == null ? Math.PI * 2 : arc)); };
const cone = (r, h, s) => G(['k', r, h, s].join(), () => new T.ConeGeometry(r, h, s || 8));

/* fusion de formes colorées en une géométrie */
function merge(list) {
  let total = 0; const parts = [];
  for (const p of list) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    g.applyMatrix4(p.m); parts.push([g, p.c]); total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const [g, c] of parts) {
    const n = g.attributes.position.count, gc = g.attributes.color;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < n; i++) { const k = (o + i) * 3; if (c) { col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; } else if (gc) { col[k] = gc.getX(i); col[k + 1] = gc.getY(i); col[k + 2] = gc.getZ(i); } }
    o += n; g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nor, 3));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
MVP.merge = merge;
const _q = () => new T.Quaternion(), _v = () => new T.Vector3();
class Piece {
  constructor() { this.list = []; }
  add(g, c, x, y, z, rx, ry, rz, sx, sy, sz) {
    const m = new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), _q().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
    this.list.push({ g, c: C(c), m }); return this;
  }
  addM(g, c, m) { this.list.push({ g, c: C(c), m }); return this; }
  mesh() { const m = new T.Mesh(merge(this.list), MAT); m.castShadow = false; return m; }
}
MVP.Piece = Piece;

/* ---------- tête : visage, cheveux, barbe, accessoires ---------- */
function head(P, o, hr, y) {
  const q = hr / 0.11, skin = C(o.skin), hairC = C(o.hairC), acc = C(o.accC || '#ff6a45');
  const dk = mix(skin, '#000', 0.12), brow = mix(hairC, '#000', 0.25), lips = mix(skin, '#9c3f38', 0.55), white = C('#f7f7f3');
  P.add(sph(hr, 16, 12), skin, 0, y, 0, 0, 0, 0, 0.95, 1.08, 1);
  [-1, 1].forEach(s => {
    P.add(sph(hr * 0.22, 8, 6), dk, s * hr * 0.93, y, 0.01, 0, 0, 0, 0.6, 1, 1);
    P.add(sph(hr * 0.17, 10, 8), white, s * hr * 0.36, y + hr * 0.12, -hr * 0.86, 0, 0, 0, 1.15, 0.9, 0.7);
    P.add(sph(hr * 0.1, 8, 6), o.eye || '#3b2a20', s * hr * 0.36, y + hr * 0.12, -hr * 0.98, 0, 0, 0, 1, 1, 0.5);
    P.add(sph(hr * 0.045, 6, 4), '#111', s * hr * 0.36, y + hr * 0.12, -hr * 1.03);
    P.add(box(hr * 0.36, hr * (o.g === 'h' ? 0.08 : 0.05), hr * 0.08), brow, s * hr * 0.36, y + hr * 0.38, -hr * 0.92, 0, 0, s * (o.g === 'h' ? 0.04 : -0.14));
  });
  P.add(cone(hr * 0.15, hr * 0.38, 6), dk, 0, y - hr * 0.08, -hr * 1.0, -Math.PI / 2);
  P.add(tor(hr * 0.2, hr * 0.045, 5, 10, Math.PI), lips, 0, y - hr * 0.46, -hr * 0.93, 0, 0, Math.PI);
  // barbe
  const stub = mix(skin, hairC, 0.5);
  if (o.beard === 'courte') P.add(sph(hr * 1.015, 14, 8, Math.PI, Math.PI, 0.6 * Math.PI, 0.32 * Math.PI), stub, 0, y, 0, 0, 0, 0, 0.95, 1.08, 1);
  if (o.beard === 'barbe') P.add(sph(hr * 1.07, 14, 8, Math.PI, Math.PI, 0.56 * Math.PI, 0.38 * Math.PI), hairC, 0, y, 0, 0, 0, 0, 0.95, 1.08, 1.02);
  if (o.beard === 'barbe' || o.beard === 'moustache' || o.beard === 'bouc') P.add(sph(hr * 0.25, 8, 6), hairC, 0, y - hr * 0.27, -hr * (o.beard === 'barbe' ? 1.04 : 0.97), 0, 0, 0, 1.6, 0.42, 0.55);
  if (o.beard === 'bouc') P.add(sph(hr * 0.26, 8, 6), hairC, 0, y - hr * 0.78, -hr * 0.78, 0, 0, 0, 1, 1.3, 0.7);
  // cheveux
  const cap = (r0, tl) => sph(r0, 16, 9, 0, Math.PI * 2, 0, Math.PI * (tl || 0.52));
  const h = o.hair === 'rase' ? 'degrade' : o.hair;
  if (['court', 'long', 'queue', 'chignon', 'tresses', 'herisse'].includes(h)) P.add(cap(hr * 1.08), hairC, 0, y + hr * 0.08, hr * 0.1, 0.3);
  if (h === 'degrade' || h === 'crete') P.add(cap(hr * 1.035), mix(hairC, skin, 0.25), 0, y + hr * 0.05, hr * 0.08, 0.28);
  if (h === 'long') P.add(cyl(hr * 1.04, hr * 1.18, hr * 2.7, 12, true, -Math.PI / 2, Math.PI), hairC, 0, y - hr * 1.05, hr * 0.15);
  if (h === 'long') P.add(cyl(hr * 1.0, hr * 1.12, hr * 2.6, 12, true, -Math.PI / 2, Math.PI), hairC, 0, y - hr * 1.05, hr * 0.13, 0, Math.PI);
  if (h === 'chignon') P.add(sph(hr * 0.5, 10, 8), hairC, 0, y + hr * 0.95, hr * 0.75);
  if (h === 'queue') { P.add(sph(hr * 0.3, 8, 6), acc, 0, y + hr * 0.3, hr * 1.07); P.add(cyl(hr * 0.27, hr * 0.1, hr * 1.9, 8), hairC, 0, y - hr * 0.6, hr * 1.27, 0.25); }
  if (h === 'tresses') [-1, 1].forEach(s => { P.add(cyl(hr * 0.18, hr * 0.14, hr * 3.0, 7), hairC, s * hr * 0.68, y - hr * 1.55, hr * 0.45, 0.1); P.add(sph(hr * 0.18, 6, 5), acc, s * hr * 0.68, y - hr * 3.1, hr * 0.32); });
  if (h === 'herisse') for (let i = 0; i < 11; i++) { const a = i * 2.4, e = 0.8 + (i % 3) * 0.22, d = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); if (d.z < -0.5) continue; const m = new T.Matrix4().compose(d.clone().multiplyScalar(hr * 1.08).add(new T.Vector3(0, y + hr * 0.08, hr * 0.05)), _q().setFromUnitVectors(new T.Vector3(0, 1, 0), d), new T.Vector3(1, 1, 1)); P.addM(cone(hr * 0.18, hr * 0.55, 5), hairC, m); }
  if (h === 'crete') P.add(box(hr * 0.32, hr * 0.65, hr * 1.9), hairC, 0, y + hr * 1.05, hr * 0.12);
  if (h === 'boucles') for (let i = 0; i < 26; i++) { const a = i * 2.39996, e = 0.2 + (i / 26) * 1.2, d = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); if (d.z < -0.35 && d.y < 0.75) continue; P.add(sph(hr * 0.38, 7, 5), hairC, d.x * hr * 1.02, y + d.y * hr * 1.02 + hr * 0.08, d.z * hr * 1.02); }
  if (h === 'afro') { P.add(sph(hr * 1.3, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), hairC, 0, y + hr * 0.5, hr * 0.38); [-1, 1].forEach(s => P.add(sph(hr * 0.6, 9, 7), hairC, s * hr * 0.88, y - hr * 0.05, hr * 0.4)); P.add(sph(hr, 10, 8), hairC, 0, y, hr * 0.78); }
  // accessoires
  const blk = C('#1d232b');
  if (o.acc === 'casque') { P.add(tor(hr * 1.16, hr * 0.12, 6, 18, Math.PI), blk, 0, y, 0); [-1, 1].forEach(s => { P.add(cyl(hr * 0.44, hr * 0.44, hr * 0.36, 12), blk, s * hr * 1.12, y - hr * 0.1, 0, 0, 0, Math.PI / 2); P.add(cyl(hr * 0.2, hr * 0.2, hr * 0.38, 10), acc, s * hr * 1.15, y - hr * 0.1, 0, 0, 0, Math.PI / 2); }); }
  if (o.acc === 'casquette') { P.add(sph(hr * 1.11, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), acc, 0, y + hr * 0.18, hr * 0.08, 0.12); P.add(cyl(hr * 0.95, hr * 0.95, hr * 0.1, 16, false, Math.PI / 2, Math.PI), acc, 0, y + hr * 0.32, -hr * 0.55, 0.12); }
  if (o.acc === 'lunettes' || o.acc === 'solaires') { [-1, 1].forEach(s => { P.add(tor(hr * 0.25, hr * 0.05, 5, 14), '#15191e', s * hr * 0.36, y + hr * 0.12, -hr * 1.02); if (o.acc === 'solaires') P.add(cyl(hr * 0.24, hr * 0.24, hr * 0.02, 12), '#0d1014', s * hr * 0.36, y + hr * 0.12, -hr * 1.03, Math.PI / 2); }); P.add(box(hr * 0.22, hr * 0.05, hr * 0.05), '#15191e', 0, y + hr * 0.15, -hr * 1.04); }
  if (o.acc === 'bonnet') { P.add(sph(hr * 1.13, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), acc, 0, y + hr * 0.1, hr * 0.08, 0.2); P.add(sph(hr * 0.36, 8, 6), '#f3f3f3', 0, y + hr * 1.22, hr * 0.27); }
  if (o.acc === 'chapeau') { const hc = mix(acc, '#000', 0.4); P.add(cyl(hr * 1.85, hr * 1.85, hr * 0.1, 20), hc, 0, y + hr * 0.68, hr * 0.08, 0.12); P.add(cyl(hr * 0.9, hr * 1.07, hr * 1.0, 16), hc, 0, y + hr * 1.18, hr * 0.15, 0.12); }
  if (o.acc === 'masque') P.add(cyl(hr * 1.07, hr * 1.07, hr * 0.42, 14, true, Math.PI / 2, Math.PI), acc, 0, y + hr * 0.52, 0);
}

/* ---------- personnage complet ---------- */
MVP.makePerson = function (o) {
  const kid = !!o.kid, s = (kid ? 0.62 : 1) * (o.height || 1), b = o.build || 1, man = o.g === 'h', hs = kid ? 1.3 : 1;
  const skin = C(o.skin), top = C(o.top), dk = mix(top, '#000', 0.28), white = C('#f4f4f1');
  const dress = o.style === 'robe', pants = C(dress ? o.skin : (o.pants || (o.style === 'costume' ? top : '#2b3442'))), shoes = C(o.shoes || (o.style === 'costume' ? '#1a1a1a' : '#eeeeee'));
  const thighL = 0.44 * s, shinL = 0.43 * s, hipY = thighL + shinL + 0.06 * s, torsoH = 0.56 * s;
  const shW = (man ? 0.19 : 0.165) * b * s, hipW = (man ? 0.092 : 0.098) * b * s, hr = 0.105 * s * hs;
  const longSleeve = !['tshirt', 'robe'].includes(o.style);
  const root = new T.Group(), hips = new T.Group(); hips.position.y = hipY; root.add(hips);
  // buste
  const P = new Piece();
  const prof = man ? [[0.15, 0], [0.152, 0.1], [0.15, 0.22], [0.165, 0.36], [0.185, 0.46], [0.172, 0.53], [0.11, 0.565], [0.05, 0.575]]
                   : [[0.158, 0], [0.152, 0.08], [0.128, 0.2], [0.148, 0.34], [0.155, 0.44], [0.148, 0.52], [0.1, 0.56], [0.05, 0.57]];
  P.add(new T.LatheGeometry(prof.map(p => new T.Vector2(p[0] * b * s, p[1] * s)), Q(12, 6)), top, 0, 0, 0, 0, 0, 0, 1, 1, 0.74);
  P.add(cyl(0.152 * b * s, 0.15 * b * s, 0.13 * s, 12), dress ? top : pants, 0, 0.0, 0, 0, 0, 0, 1, 1, 0.76);
  P.add(cyl(0.045 * s * hs, 0.05 * s * hs, 0.1 * s, 8), skin, 0, torsoH + 0.03 * s, 0);
  if (o.style === 'sweat') { P.add(sph(0.12 * s, 10, 7), dk, 0, torsoH - 0.01 * s, 0.11 * s * b, 0, 0, 0, 1.25 * b, 0.55, 0.7); [-1, 1].forEach(k => P.add(cyl(0.006 * s, 0.006 * s, 0.13 * s, 4), white, k * 0.035 * s, torsoH - 0.13 * s, -0.12 * s * b)); }
  if (o.style === 'chemise') { [-1, 1].forEach(k => P.add(box(0.08 * s, 0.045 * s, 0.012 * s), white, k * 0.045 * s, torsoH - 0.01 * s, -0.075 * s * b, 0.25, 0, k * 0.55)); for (let i = 0; i < 4; i++) P.add(sph(0.008 * s, 5, 4), dk, 0, torsoH - 0.1 * s - i * 0.1 * s, -0.122 * s * b); }
  if (o.style === 'costume') { P.add(box(0.08 * s, 0.24 * s, 0.012 * s), white, 0, torsoH - 0.14 * s, -0.122 * s * b, 0.08); P.add(box(0.035 * s, 0.22 * s, 0.014 * s), o.tie || '#b3263a', 0, torsoH - 0.16 * s, -0.13 * s * b, 0.08); [-1, 1].forEach(k => P.add(box(0.05 * s, 0.22 * s, 0.014 * s), dk, k * 0.055 * s, torsoH - 0.14 * s, -0.125 * s * b, 0.08, 0, -k * 0.25)); }
  if (o.style === 'doudoune') { [0.14, 0.28, 0.42].forEach(y => P.add(tor(0.162 * b * s, 0.022 * s, 6, 18), top, 0, y * s, 0, Math.PI / 2, 0, 0, 1, 0.74, 1)); P.add(cyl(0.075 * s, 0.085 * s, 0.08 * s, 10), top, 0, torsoH + 0.02 * s, 0); }
  if (dress) P.add(cyl(0.15 * b * s, 0.27 * b * s, 0.5 * s, 12), top, 0, -0.2 * s, 0, 0, 0, 0, 1, 1, 0.8);
  if (o.uniform) { P.add(box(0.07 * s, 0.05 * s, 0.01 * s), '#e9c46a', 0.08 * s, torsoH - 0.12 * s, -0.12 * s * b); }
  head(P, o, hr, torsoH + 0.08 * s + hr * 1.05);
  const torso = P.mesh(); hips.add(torso);
  // jambes
  const J = {};
  [-1, 1].forEach(sd => {
    const th = new T.Group(); th.position.set(sd * hipW, 0, 0); hips.add(th);
    const tp = new Piece().add(cyl(0.075 * b * s, 0.064 * b * s, thighL, 9), pants, 0, -thighL / 2, 0);
    th.add(tp.mesh());
    const kn = new T.Group(); kn.position.y = -thighL; th.add(kn);
    const sp = new Piece().add(cyl(0.062 * b * s, 0.048 * s, shinL, 9), dress ? skin : pants, 0, -shinL / 2, 0)
      .add(box(0.1 * s, 0.075 * s, 0.25 * s), shoes, 0, -shinL - 0.028 * s, -0.05 * s);
    kn.add(sp.mesh());
    const sh = new T.Group(); sh.position.set(sd * (shW + 0.02 * s), torsoH - 0.06 * s, 0); sh.rotation.z = sd * 0.08; hips.add(sh);
    const upL = 0.29 * s, foL = 0.25 * s;
    sh.add(new Piece().add(sph(0.058 * b * s, 9, 7), top, 0, 0, 0).add(cyl(0.052 * b * s, 0.045 * b * s, upL, 9), (o.style === 'tshirt' || dress) ? (dress ? skin : top) : top, 0, -upL / 2, 0).mesh());
    const el = new T.Group(); el.position.y = -upL; sh.add(el);
    el.add(new Piece().add(cyl(0.044 * s, 0.037 * s, foL, 8), longSleeve ? top : skin, 0, -foL / 2, 0).add(sph(0.045 * s, 8, 6), skin, 0, -foL - 0.035 * s, 0, 0, 0, 0, 0.75, 1.15, 0.55).mesh());
    J[sd < 0 ? 'lt' : 'rt'] = th; J[sd < 0 ? 'lk' : 'rk'] = kn; J[sd < 0 ? 'ls' : 'rs'] = sh; J[sd < 0 ? 'le' : 're'] = el;
    J.foL = foL;
  });
  // sac à dos
  let bag = null;
  if (o.backpack) {
    const bc = C(o.backpack), bp = new Piece().add(box(0.28 * s, 0.36 * s, 0.14 * s), bc, 0, torsoH * 0.6, 0.12 * s * b + 0.07 * s)
      .add(box(0.22 * s, 0.14 * s, 0.05 * s), mix(bc, '#000', 0.2), 0, torsoH * 0.48, 0.12 * s * b + 0.16 * s);
    [-1, 1].forEach(k => bp.add(box(0.04 * s, 0.32 * s, 0.03 * s), mix(bc, '#000', 0.3), k * 0.1 * s, torsoH * 0.72, -0.02 * s, 0.15));
    bag = bp.mesh(); hips.add(bag);
  }
  const p = { root, hips, torso, bag, J, s, hipY, hr, headY: hipY + torsoH + 0.08 * s + hr * 1.05, state: 'idle', phase: Math.random() * 6, speed: 1.3, t: Math.random() * 10, item: null, seatY: 0.45 };
  p.update = dt => pose(p, dt);
  return p;
};

/* ---------- poses ---------- */
function setArms(J, l, le, r, re) { J.ls.rotation.x = l; J.le.rotation.x = le; J.rs.rotation.x = r; J.re.rotation.x = re; }
function pose(p, dt) {
  const J = p.J; p.t += dt;
  const st = p.state; let y = p.hipY;
  J.lt.rotation.set(0, 0, 0); J.rt.rotation.set(0, 0, 0); J.lk.rotation.x = 0; J.rk.rotation.x = 0;
  p.hips.rotation.set(0, 0, 0);
  if (st === 'walk' || st === 'pull' || st === 'run') {
    const run = st === 'run', stride = (run ? 1.6 : 1.25) * p.s;
    p.phase += dt * p.speed / stride * Math.PI * 2;
    const a = Math.sin(p.phase), amp = run ? 0.7 : 0.45;
    J.lt.rotation.x = amp * a; J.rt.rotation.x = -amp * a;
    J.lk.rotation.x = -Math.max(0, Math.sin(p.phase - 1.3)) * (run ? 1.2 : 0.7);
    J.rk.rotation.x = -Math.max(0, Math.sin(p.phase + Math.PI - 1.3)) * (run ? 1.2 : 0.7);
    setArms(J, -0.38 * a * (run ? 1.6 : 1), 0.3 + (run ? 0.9 : 0), 0.38 * a * (run ? 1.6 : 1), 0.3 + (run ? 0.9 : 0));
    if (st === 'pull') { J.rs.rotation.x = -0.32; J.re.rotation.x = 0.05; }
    y += Math.abs(Math.cos(p.phase)) * 0.025 * p.s - 0.012 * p.s;
    p.hips.rotation.x = run ? 0.12 : 0.03;
  } else if (st.startsWith('sit') || st === 'eat') {
    y = p.seatY + 0.07 * p.s;
    J.lt.rotation.x = J.rt.rotation.x = Math.PI / 2 - 0.08; J.lk.rotation.x = J.rk.rotation.x = -(Math.PI / 2 - 0.12);
    setArms(J, 0.4, 0.85, 0.4, 0.85);
    if (st === 'eat' || st === 'sitDrink') { const k = 0.5 + 0.5 * Math.sin(p.t * (st === 'eat' ? 1.4 : 0.9)); J.rs.rotation.x = 0.4 + 0.75 * k; J.re.rotation.x = 0.85 + 1.0 * k; }
    if (st === 'sitPhone') { J.rs.rotation.x = 0.75; J.re.rotation.x = 1.7; J.ls.rotation.x = 0.6; J.le.rotation.x = 1.25; }
    if (st === 'sitStretch') { setArms(J, 2.9, 0.2, 2.9, 0.2); y += 0.02 * p.s; }
    p.hips.rotation.x = -0.06;
  } else if (st === 'show') { setArms(J, 0.05, 0.15, 1.2, 0.35); }
  else if (st === 'lift') { setArms(J, 2.9, 0.25, 2.9, 0.25); y += 0.03 * p.s; }
  else if (st === 'phone') { setArms(J, 0.05, 0.15, 0.6, 1.9); }
  else if (st === 'standPull') { setArms(J, 0.05, 0.15, -0.2, 0.05); }
  else { setArms(J, 0.04 + Math.sin(p.t * 1.1) * 0.02, 0.18, 0.04 - Math.sin(p.t * 1.1) * 0.02, 0.18); y += Math.sin(p.t * 1.6) * 0.003 * p.s; }
  p.hips.position.y = y;
  if (p.suitcase) placeSuitcase(p);
}
MVP.pose = pose;

/* objets dans la main : pièce d'identité, carte d'embarquement, plateau */
MVP.hold = function (p, kind) {
  if (p.item) { p.item.parent.remove(p.item); p.item = null; }
  if (!kind) return;
  const s = p.s, P = new Piece();
  if (kind === 'id') P.add(box(0.085 * s, 0.055 * s, 0.006 * s), '#3d6fb5', 0, 0, 0).add(box(0.025 * s, 0.03 * s, 0.007 * s), '#e8d5b5', -0.02 * s, 0, 0);
  if (kind === 'pass') P.add(box(0.19 * s, 0.08 * s, 0.004 * s), '#f6f1e6', 0, 0, 0).add(box(0.05 * s, 0.081 * s, 0.005 * s), '#ff6a45', 0.07 * s, 0, 0);
  if (kind === 'tray') P.add(box(0.36, 0.02, 0.26), '#8a5a3c', 0, 0, 0).add(cyl(0.035, 0.03, 0.12, 8), '#f2f2f2', 0.1, 0.07, 0).add(cyl(0.06, 0.06, 0.05, 10), '#d9a35a', -0.06, 0.035, 0);
  if (kind === 'phone') P.add(box(0.072 * s, 0.145 * s, 0.012 * s), '#15191e', 0, 0, 0).add(box(0.062 * s, 0.128 * s, 0.003 * s), '#8fc1ff', 0, 0, -0.007 * s);
  if (kind === 'coffee') P.add(cyl(0.035, 0.03, 0.11, 8), '#f2f2f2', 0, 0, 0).add(cyl(0.037, 0.037, 0.03, 8), '#7a4a2a', 0, 0.02, 0);
  const m = P.mesh();
  m.position.set(0, -p.J.foL - 0.06 * s, kind === 'tray' ? -0.15 : -0.03);
  if (kind === 'id' || kind === 'pass') m.rotation.x = -1.2;
  if (kind === 'phone') { m.rotation.x = -0.6; m.position.z = -0.02; }
  p.J.re.add(m); p.item = m;
};

/* valise à roulettes */
MVP.makeSuitcase = function (color) {
  const c = C(color || '#2f80ed'), d = mix(c, '#000', 0.3), P = new Piece();
  P.add(box(0.38, 0.56, 0.24), c, 0, 0.34, 0).add(box(0.39, 0.03, 0.25), d, 0, 0.5, 0).add(box(0.39, 0.03, 0.25), d, 0, 0.2, 0);
  [-1, 1].forEach(k => { P.add(cyl(0.035, 0.035, 0.03, 8), '#111', k * 0.15, 0.04, 0.09, 0, 0, Math.PI / 2); P.add(cyl(0.008, 0.008, 0.42, 5), '#9aa1a8', k * 0.08, 0.82, 0.1); });
  P.add(box(0.2, 0.025, 0.03), '#333', 0, 1.03, 0.1);
  const g = new T.Group(); g.add(P.mesh());
  return g;
};
function placeSuitcase(p) {
  const sc = p.suitcase, pulling = p.state === 'pull';
  if (sc.parent !== p.root) p.root.add(sc);
  if (pulling) { sc.position.set(0.24 * p.s, 0, 0.55 * p.s); sc.rotation.set(-0.55, 0, 0); }
  else { sc.position.set(0.32 * p.s, 0, -0.05); sc.rotation.set(0, 0, 0); }
}
MVP.attachSuitcase = function (p, sc) { p.suitcase = sc; if (sc) placeSuitcase(p); };
MVP.detachSuitcase = function (p) { const sc = p.suitcase; p.suitcase = null; return sc; };

/* fige un personnage dans sa pose en une seule géométrie (passagers assis, foule immobile) */
MVP.bake = function (p, matrix, out) {
  p.root.updateMatrixWorld(true);
  const inv = new T.Matrix4().copy(p.root.matrixWorld).invert();
  p.root.traverse(o => { if (o.isMesh && o.visible) out.push({ g: o.geometry, c: null, m: new T.Matrix4().multiplyMatrices(matrix, new T.Matrix4().multiplyMatrices(inv, o.matrixWorld)) }); });
};

/* tirage d'un passager au hasard */
MVP.random = function (r, kind) {
  const pick = a => a[Math.floor(r() * a.length)];
  const kid = kind === 'kid', senior = kind === 'senior', staff = kind === 'staff';
  const g = r() < 0.5 ? 'h' : 'f';
  const hairs = g === 'h' ? ['court', 'degrade', 'herisse', 'boucles', 'afro', 'court', 'degrade', 'crete', senior ? 'chauve' : 'court'] : ['long', 'queue', 'chignon', 'boucles', 'afro', 'tresses', 'long', 'court'];
  const hc = senior ? ['#bdbdbd', '#e6e6e6', '#9e9e9e', '#cfcfcf'] : ['#1b1411', '#3b2617', '#6b4423', '#a3612b', '#dcb46b', '#1b1411', '#3b2617'];
  const tops = ['#ff6a45', '#2f80ed', '#27ae60', '#f2c94c', '#9b51e0', '#f1f1f1', '#232a33', '#1f3a68', '#e86aa6', '#8a8f5a', '#7b2337', '#4ecdc4', '#c0392b', '#95a5a6'];
  const styles = g === 'f' ? ['tshirt', 'sweat', 'chemise', 'robe', 'doudoune', 'tshirt'] : ['tshirt', 'sweat', 'chemise', 'costume', 'doudoune', 'tshirt'];
  const o = {
    g, kid, skin: pick(['#f8dcc8', '#eec2a0', '#d9a27a', '#b57b52', '#8c5a3a', '#5b3926']),
    hair: pick(hairs), hairC: pick(hc), beard: g === 'h' && !kid && r() < 0.45 ? pick(['courte', 'barbe', 'moustache', 'bouc', 'courte']) : 'aucune',
    style: pick(styles), top: pick(tops), pants: pick(['#2b3442', '#1f2a3a', '#4a3f35', '#596273', '#222222', '#7a6a55', '#3d5a80']),
    shoes: pick(['#eeeeee', '#1a1a1a', '#6b4a2e', '#2f80ed', '#d0d0d0']), acc: r() < 0.28 ? pick(['lunettes', 'casquette', 'casque', 'bonnet', 'solaires', 'chapeau']) : 'aucun',
    accC: pick(tops), eye: pick(['#3b2a20', '#5a3d24', '#2f5d8a', '#4c6b3a', '#3b2a20']),
    height: kid ? 0.75 + r() * 0.4 : (g === 'h' ? 0.97 : 0.92) + r() * 0.12, build: kid ? 0.95 : 0.88 + r() * 0.38
  };
  if (staff) Object.assign(o, { style: 'costume', top: '#1f3a68', pants: '#1f3a68', shoes: '#1a1a1a', acc: 'aucun', uniform: true, tie: '#ff6a45' });
  return o;
};
})();
