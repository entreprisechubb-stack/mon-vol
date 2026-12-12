/* Mon Vol — l'aéroport en 3D : ton parcours en temps réel, de la dépose jusqu'au décollage */
(function () {
'use strict';
const MVA = window.MVA = { ready: false, ground: () => (A ? A.groundY : 0) };
let T, MVP, A = null;

/* ---------- petits outils ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
function path(pts) {
  const segs = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, len, L0: L }); L += len; }
  return {
    L, pts,
    at(d) {
      d = clamp(d, 0, L); let s = segs[segs.length - 1];
      for (const g of segs) if (d <= g.L0 + g.len) { s = g; break; }
      const t = s.len ? (d - s.L0) / s.len : 0;
      return { x: s.a[0] + (s.b[0] - s.a[0]) * t, z: s.a[1] + (s.b[1] - s.a[1]) * t, yaw: yawTo(s.b[0] - s.a[0], s.b[1] - s.a[1]) };
    }
  };
}
/* file d'attente qui avance par petits pas */
function queueDist(tau, Tq, L) {
  if (Tq <= 1) return { d: L, moving: false };
  const n = Math.max(1, Math.ceil(L / 0.95)), si = Tq / n, k = Math.floor(tau / si), f = (tau - k * si);
  const d = Math.min(L, 0.95 * k + 0.95 * Math.min(1, f / 1.1));
  return { d, moving: f < 1.1 && d < L };
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const t = new T.CanvasTexture(c); t.anisotropy = 4; t.userData = { c, x, draw }; draw(x, w, h); t.needsUpdate = true; return t;
}
function redraw(t) { const u = t.userData; u.x.clearRect(0, 0, u.c.width, u.c.height); u.draw(u.x, u.c.width, u.c.height); t.needsUpdate = true; }
function sign(tex, w, h, x, y, z, ry, scene) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); m.rotation.y = ry || 0; scene.add(m); return m;
}

/* ---------- construction ---------- */
MVA.build = function (three, ctx) {
  T = three; MVP = window.MVP; MVP.init(T);
  const g = ctx.geo, r = g.r, groundY = -(1.6 * r + g.yF);
  const scene = new T.Scene();
  MVA.scene = scene;
  A = { scene, ctx, g, groundY, walkers: [], queues: {}, objs: {}, t: 0, seed: 7, me: null, lastBoard: 0 };
  const R = rng(11);
  const E = new MVP.Piece(), GL = new MVP.Piece(), LUM = new MVP.Piece();
  const bx = (w, h, d, x, y, z, c, ry) => E.add(new T.BoxGeometry(w, h, d), c, x, y, z, 0, ry || 0, 0);
  const cy = (rt, rb, h, x, y, z, c, s) => E.add(new T.CylinderGeometry(rt, rb, h, s || 12), c, x, y, z);
  const glass = (w, h, d, x, y, z) => GL.add(new T.BoxGeometry(w, h, d), '#a9d3ea', x, y, z);

  // sol, pistes, parkings avions
  const fieldTex = canvasTex(256, 256, (x, w, h) => { const R2 = rng(5); x.fillStyle = '#5d7f45'; x.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { x.fillStyle = ['#557a3f', '#6a8a4c', '#7d9152', '#4f7240', '#8c9a5b', '#62834a'][Math.floor(R2() * 6)]; x.fillRect(Math.floor(R2() * 8) * 32, Math.floor(R2() * 8) * 32, 32 * (1 + Math.floor(R2() * 3)), 32 * (1 + Math.floor(R2() * 2))); } });
  fieldTex.wrapS = fieldTex.wrapT = T.RepeatWrapping; fieldTex.repeat.set(60, 60);
  const ground = new T.Mesh(new T.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: fieldTex }));
  ground.position.y = groundY - 0.05; scene.add(ground);
  const asph = new T.MeshLambertMaterial({ color: 0x55595e });
  const slab = (w, d, x, z, mat) => { const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat || asph); m.position.set(x, groundY, z); scene.add(m); return m; };
  slab(260, 300, 120, -40);
  slab(26, 560, 106, -280);
  slab(230, 26, 200, -480);
  const rwTex = canvasTex(64, 512, (x, w, h) => { x.fillStyle = '#3e4246'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f4f4'; x.fillRect(30, 0, 4, h * 0.45); x.fillRect(2, 0, 2, h); x.fillRect(w - 4, 0, 2, h); });
  rwTex.wrapT = T.RepeatWrapping; rwTex.repeat.set(1, 40);
  const rw = slab(50, 4200, 300, 1300, new T.MeshLambertMaterial({ map: rwTex })); rw.position.y += 0.03;
  for (let i = 0; i < 10; i++) bx(3, 0.04, 22, 300 - 20 + i * 4.4, groundY + 0.06, -470, '#f4f4f4');
  // bâtiment : dalle, sol, plafond
  const H0 = -groundY;
  bx(52.4, H0, 100.4, 0, -H0 / 2, -20, '#cfcac0');
  bx(52, 0.02, 100, 0, 0.0, -20, '#dcd8cf');
  bx(30, 0.03, 34, 11, 0.01, -52, '#55657d');
  bx(52.4, 0.4, 100.4, 0, 9.2, -20, '#eeebe4');
  for (let z = 26; z > -68; z -= 6) for (let x = -20; x <= 20; x += 8) LUM.add(new T.BoxGeometry(3, 0.05, 0.5), '#fff8e6', x, 8.98, z);
  // murs
  bx(0.4, 9, 100.4, -26, 4.5, -20, '#e6e1d8');
  bx(0.4, 9, 64, 26, 4.5, -2, '#e6e1d8');
  bx(23.2, 9, 0.4, -14.6, 4.5, -70, '#e6e1d8'); bx(23.2, 9, 0.4, 14.6, 4.5, -70, '#e6e1d8'); bx(6, 5.6, 0.4, 0, 6.2, -70, '#e6e1d8');
  bx(0.5, 1.1, 100, -25.7, 0.55, -20, '#b9b1a3'); bx(0.5, 1.1, 64, 25.7, 0.55, -2, '#b9b1a3');
  // façade vitrée côté route, portes automatiques
  [[-26, -7.5], [-4.5, 4.5], [7.5, 26]].forEach(([a, b]) => glass(b - a, 9, 0.12, (a + b) / 2, 4.5, 30));
  [-6, 6].forEach(x => glass(3, 6, 0.12, x, 6, 30));
  for (let x = -26; x <= 26; x += 3) bx(0.12, 9, 0.2, x, 4.5, 30, '#3a4048');
  bx(52.4, 0.3, 0.25, 0, 3.0, 30, '#3a4048');
  const doorMat = new T.MeshLambertMaterial({ color: 0xa9d3ea, transparent: true, opacity: 0.3, depthWrite: false });
  A.doors = [-6, 6].map(x => [-1, 1].map(k => { const m = new T.Mesh(new T.BoxGeometry(1.5, 3, 0.08), doorMat); m.position.set(x + k * 0.75, 1.5, 30); scene.add(m); return { m, x0: x + k * 0.75, k }; }));
  // vitre côté avions (salle d'embarquement)
  glass(0.12, 9, 15.6, 26, 4.5, -41.8); glass(0.12, 9, 18.8, 26, 4.5, -60.6); glass(0.12, 6.3, 2.4, 26, 5.85, -50);
  for (let z = -70; z <= -34; z += 3) bx(0.2, 9, 0.12, 26, 4.5, z, '#3a4048');
  // route surélevée, trottoir, auvent
  bx(220, H0, 15, 0, -H0 / 2 - 0.02, 37.5, '#4a4d52');
  bx(70, 0.16, 3.5, 0, 0.08, 31.8, '#bdb8ae');
  for (let x = -60; x <= 60; x += 6) bx(2.6, 0.02, 0.15, x, 0.01, 38.8, '#e8e8e8');
  bx(70, 0.3, 7, 0, 6.2, 33.5, '#d7d3cb'); [-24, -12, 12, 24].forEach(x => cy(0.25, 0.25, 6.2, x, 3.1, 36.6, '#9aa1a8'));
  const car = (P, x, z, c, ry) => {
    const add = (w, h, d, px, py, pz, col) => P.add(new T.BoxGeometry(w, h, d), col, x + Math.cos(ry) * px, py, z - Math.sin(ry) * px, 0, ry, 0);
    add(4.3, 0.7, 1.8, 0, 0.6, 0, c); add(2.3, 0.62, 1.65, -0.2, 1.25, 0, c); add(2.32, 0.42, 1.67, -0.2, 1.27, 0, '#22303c');
    [-1.4, 1.4].forEach(px => [-0.8, 0.8].forEach(pz => P.add(new T.CylinderGeometry(0.34, 0.34, 0.25, 12), '#151515', x + Math.cos(ry) * px + Math.sin(ry) * pz, 0.34, z - Math.sin(ry) * px + Math.cos(ry) * pz, Math.PI / 2, ry, 0)));
  };
  [[-40, 41.5, '#c0392b'], [-30, 41.5, '#ecf0f1'], [22, 41.5, '#2c3e50'], [36, 36, '#7f8c8d'], [48, 41.5, '#27ae60']].forEach(([x, z, c]) => car(E, x, z, c, 0));
  const taxi = new MVP.Piece(); car(taxi, 0, 0, '#f2c94c', 0); taxi.add(new T.BoxGeometry(0.6, 0.2, 0.3), '#222', -0.2, 1.65, 0);
  A.taxi = taxi.mesh(); scene.add(A.taxi);

  // enregistrement : comptoirs, tapis, files
  bx(18, 3, 0.3, -13, 1.5, 10.6, '#2f4b6e'); bx(18, 3, 0.3, 13, 1.5, 10.6, '#2f4b6e');
  A.desks = [];
  [-21, -18.5, -16, -13.5, 13.5, 16, 18.5, 21].forEach(x => {
    bx(1.8, 1.05, 0.8, x, 0.52, 12.3, '#e9e4da'); bx(1.82, 0.06, 0.82, x, 1.07, 12.3, '#8a7a66');
    bx(0.5, 0.35, 0.6, x + 1.2, 0.18, 12.4, '#3a3f45'); bx(0.6, 0.1, 1.6, x + 1.2, 0.42, 11.5, '#2a2d31');
    bx(0.45, 0.32, 0.04, x - 0.3, 1.3, 12.1, '#1e2228');
    A.desks.push(x);
  });
  for (const [z, x0, x1] of [[21.15, -18.4, -8.6], [19.05, -20.4, -10.6], [16.95, -18.4, -11.6]]) {
    for (let x = x0; x <= x1 + 0.01; x += 1.96) cy(0.035, 0.05, 1.0, x, 0.5, z, '#9aa1a8', 8);
    bx(x1 - x0, 0.06, 0.03, (x0 + x1) / 2, 0.9, z, '#2a5caa');
  }
  // contrôle de sécurité
  [-6, 0, 6].forEach(xl => {
    bx(0.7, 0.75, 9, xl + 1, 0.375, 0, '#4b5058'); bx(0.72, 0.03, 9, xl + 1, 0.77, 0, '#222');
    bx(1.15, 1.35, 2.2, xl + 1, 0.95, 0.8, '#8d949c'); bx(0.8, 0.7, 2.21, xl + 1, 1.0, 0.8, '#1a1d21');
    bx(0.12, 2.1, 0.5, xl - 0.8, 1.05, 0, '#cfd3d8'); bx(0.12, 2.1, 0.5, xl + 0.2, 1.05, 0, '#cfd3d8'); bx(1.12, 0.16, 0.5, xl - 0.3, 2.15, 0, '#cfd3d8');
  });
  [[-26, -7.3], [-4.7, -1.3], [1.3, 4.7], [7.3, 26]].forEach(([a, b]) => glass(b - a, 1.4, 0.06, (a + b) / 2, 0.7, -0.5));
  A.archLights = [-6, 0, 6].map(xl => { const m = new T.Mesh(new T.BoxGeometry(0.3, 0.08, 0.1), new T.MeshBasicMaterial({ color: 0x46d39a })); m.position.set(xl - 0.3, 2.28, -0.27); scene.add(m); return m; });
  // café, tables, boutiques, plantes
  bx(7, 1.1, 0.9, -16, 0.55, -16.4, '#8a5a3c'); bx(7.05, 0.06, 0.95, -16, 1.12, -16.4, '#e0d6c6');
  bx(7, 2.2, 0.4, -16, 1.1, -18.6, '#5b3a26'); [-18.5, -16.5, -14].forEach(x => bx(0.5, 0.6, 0.45, x, 1.45, -16.5, '#2b2b2b'));
  A.tables = [];
  [-20, -16, -12, -8].forEach(x => [-23.5, -27, -30.5].forEach(z => {
    cy(0.06, 0.25, 0.72, x, 0.36, z, '#3b3b3b'); cy(0.5, 0.5, 0.04, x, 0.74, z, '#f1ece2', 18);
    [-1, 1].forEach(k => { bx(0.42, 0.06, 0.42, x, 0.45, z + k * 0.85, '#c9a27e'); bx(0.42, 0.45, 0.05, x, 0.7, z + k * 1.05, '#c9a27e'); [-1, 1].forEach(j => cy(0.02, 0.02, 0.45, x + j * 0.17, 0.22, z + k * 0.85, '#555', 5)); });
    A.tables.push([x, z]);
  }));
  const shops = [['Presse', '#2f80ed'], ['Boulangerie', '#d98b3a'], ['Souvenirs', '#9b51e0'], ['Pharmacie', '#27ae60']];
  shops.forEach(([n, c], i) => { const z = -12 - i * 6.2; bx(6, 4, 5.8, 22.8, 2, z, '#f4f1ea'); bx(0.1, 0.9, 5.6, 19.78, 3.4, z, c); bx(0.08, 2.4, 3.6, 19.78, 1.25, z, '#9fc6dc'); for (let k = 0; k < 3; k++) bx(0.6, 1.4, 3.4, 21 + k * 0.9, 0.7, z, ['#e74c3c', '#f1c40f', '#3498db'][k]); });
  [[-24, 25], [24, 25], [-24, -8], [24, -8], [-24, -40], [20, -66], [-20, -66], [0, -34]].forEach(([x, z]) => { cy(0.35, 0.28, 0.6, x, 0.3, z, '#7b5e45'); E.add(new T.SphereGeometry(0.6, 10, 8), '#3f7d3a', x, 1.1, z); E.add(new T.SphereGeometry(0.45, 10, 8), '#4f9a48', x + 0.2, 1.5, z + 0.1); });
  for (let z = 24; z > -66; z -= 12) [-14, 14].forEach(x => { if (z < 10 && z > -8) return; cy(0.35, 0.35, 9, x, 4.5, z, '#f1eee8'); });
  // salle d'embarquement : rangées de sièges, comptoir de porte
  A.gateSeats = [];
  [6, 11, 16].forEach(x => {
    for (let i = 0; i < 39; i++) { const z = -61.4 + i * 0.62; bx(0.5, 0.08, 0.5, x, 0.45, z, '#2c3e57'); bx(0.06, 0.5, 0.5, x - 0.24, 0.72, z, '#2c3e57'); A.gateSeats.push([x, z]); }
    bx(0.08, 0.42, 24.4, x, 0.21, -49.3, '#7d8590');
  });
  bx(0.8, 1.1, 1.6, 24.6, 0.55, -47.6, '#e9e4da'); bx(0.82, 0.06, 1.62, 24.6, 1.12, -47.6, '#8a7a66');
  // passerelle vers l'avion
  const zDoor = g.zF - 0.4, Cx = 26.2 + 12.6 - zDoor, Cz = -50 - r, doorX = Cx + zDoor;
  A.C = { x: Cx, y: -g.yF, z: Cz }; A.doorX = doorX; A.zDoor = zDoor;
  const BR = new MVP.Piece(), blen = doorX - 26.4;
  BR.add(new T.BoxGeometry(blen, 2.7, 2.6), '#c9ced4', 26.4 + blen / 2, 1.35, -50);
  BR.add(new T.BoxGeometry(blen, 0.05, 2.5), '#6b7280', 26.4 + blen / 2, 0.02, -50);
  for (let x = 28; x < doorX - 1; x += 2.4) BR.add(new T.BoxGeometry(1.2, 0.6, 2.62), '#4f6b85', x, 1.9, -50);
  BR.add(new T.BoxGeometry(1.6, 3.0, 3.0), '#aab1b9', doorX - 0.6, 1.4, -50);
  const bmat = MVP.MAT.clone(); bmat.side = T.DoubleSide;
  A.bridge = new T.Mesh(MVP.merge(BR.list), bmat); scene.add(A.bridge);
  bx(0.5, H0, 0.5, 33, -H0 / 2, -50, '#7b8188'); bx(1.6, 0.6, 1.2, 33, groundY + 0.3, -50, '#3a3f45');

  // l'avion (copie de celui du vol), avec sa porte avant
  A.plane = ctx.skin.clone(true);
  A.plane.traverse(o => { o.visible = true; if (o.isMesh) o.frustumCulled = false; });
  const door = new T.Mesh(new T.PlaneGeometry(1.0, 1.9), new T.MeshBasicMaterial({ color: 0x9aa3ad, side: T.DoubleSide }));
  door.position.set(-r - 0.03, g.yF + 1.0, zDoor); door.rotation.y = -Math.PI / 2; A.plane.add(door);
  scene.add(A.plane);
  const tug = new MVP.Piece(); tug.add(new T.BoxGeometry(2.2, 1.0, 3.4), '#f2c94c', 0, 0.8, 0).add(new T.BoxGeometry(1.6, 0.8, 1.2), '#2b2b2b', 0, 1.6, 0.8);
  [-1, 1].forEach(k => [-1, 1].forEach(j => tug.add(new T.CylinderGeometry(0.4, 0.4, 0.3, 10), '#111', k * 1.1, 0.4, j * 1.2, 0, 0, Math.PI / 2)));
  A.tug = tug.mesh(); scene.add(A.tug);
  {
    const GR = new MVP.Piece(), r2 = r, wl = g.L.wing, zM = (g.zRow(wl[0]) + g.zRow(wl[1])) / 2 + 0.6, zNg = g.zN + 1.15 * r2, wr = 0.24 * r2, yG = -1.6 * r2;
    [-1, 1].forEach(sd => {
      GR.add(new T.CylinderGeometry(0.07 * r2, 0.07 * r2, -0.5 * r2 - (yG + wr) + 0.05, 8), '#c9ced4', sd * 0.85 * r2, (-0.5 * r2 + yG + wr) / 2, zM);
      [-1, 1].forEach(k => GR.add(new T.CylinderGeometry(wr, wr, 0.22, 14), '#1b1b1b', sd * 0.85 * r2 + k * 0.2, yG + wr, zM, 0, 0, Math.PI / 2));
    });
    GR.add(new T.CylinderGeometry(0.05 * r2, 0.05 * r2, -0.82 * r2 - (yG + 0.17 * r2), 8), '#c9ced4', 0, (-0.82 * r2 + yG + 0.17 * r2) / 2, zNg);
    [-1, 1].forEach(k => GR.add(new T.CylinderGeometry(0.17 * r2, 0.17 * r2, 0.16, 12), '#1b1b1b', k * 0.13, yG + 0.17 * r2, zNg, 0, 0, Math.PI / 2));
    A.gear = new T.Mesh(MVP.merge(GR.list), MVP.MAT); A.plane.add(A.gear); A.mainX = 0.85 * r2;
  }
  A.smoke = [];
  for (let i = 0; i < 10; i++) { const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshLambertMaterial({ color: 0xeeeeee, transparent: true, opacity: 0.6, depthWrite: false })); m.visible = false; scene.add(m); A.smoke.push(m); }
  // panneaux : tableau des départs, comptoir, sécurité, café, porte
  A.boardTex = canvasTex(1024, 560, (x, w, h) => drawBoard(x, w, h));
  sign(A.boardTex, 6.4, 3.5, 4, 5.4, 21.4, 0, scene);
  bx(6.6, 3.7, 0.2, 4, 5.4, 21.25, '#20262e');
  A.deskTex = canvasTex(1024, 128, (x, w, h) => panel(x, w, h, 'Enregistrement · ' + flightTxt(), '#1f3a68'));
  sign(A.deskTex, 9.6, 1.2, -17.2, 3.6, 10.8, 0, scene);
  sign(canvasTex(1024, 128, (x, w, h) => panel(x, w, h, 'Contrôle de sécurité', '#ff6a45')), 7, 0.9, 0, 4.2, 7.5, 0, scene);
  sign(canvasTex(1024, 256, (x, w, h) => { panel(x, w, h * 0.45, 'Café · Boulangerie', '#5b3a26'); x.fillStyle = '#fff8e6'; x.font = '600 44px Barlow, sans-serif'; x.fillText('Café 2,80 €   Croissant 1,90 €   Sandwich 6,50 €', 40, h * 0.75); }), 7, 1.75, -16, 3.2, -18.38, 0, scene);
  shops.forEach(([n, c], i) => sign(canvasTex(512, 96, (x, w, h) => panel(x, w, h, n, c)), 5.2, 0.85, 19.7, 3.4, -12 - i * 6.2, -Math.PI / 2, scene));
  A.gateTex = canvasTex(1024, 256, (x, w, h) => drawGate(x, w, h));
  sign(A.gateTex, 3.6, 0.9, 24.2, 3.3, -45.5, -Math.PI / 2, scene);
  bx(0.15, 1.0, 3.7, 24.35, 3.3, -45.5, '#20262e');
  sign(canvasTex(512, 96, (x, w, h) => panel(x, w, h, 'Portes B1 – B20 →', '#1f3a68')), 5, 0.95, 0, 5.5, -33.8, 0, scene);

  // ---------- l'arrivée : seuil nord, feux de piste, sortie rapide ----------
  for (let i = 0; i < 10; i++) bx(3, 0.04, 22, 300 - 20 + i * 4.4, groundY + 0.06, 3370, '#f4f4f4');
  bx(46, 0.04, 1.2, 300, groundY + 0.06, 3395, '#f4f4f4');
  slab(26, 1230, 106, 705); slab(220, 26, 203, 1300);
  const LT = new MVP.Piece();
  for (let z = -780; z <= 3390; z += 60) [-26, 26].forEach(dx => LT.add(new T.BoxGeometry(0.5, 0.35, 0.5), '#fff3cf', 300 + dx, groundY + 0.18, z));
  for (let d = 60; d <= 900; d += 60) for (let k = -2; k <= 2; k++) LT.add(new T.BoxGeometry(0.7, 0.45, 0.7), '#fff1c2', 300 + k * 3, groundY + 0.3, 3400 + d);
  for (let k = -10; k <= 10; k++) LT.add(new T.BoxGeometry(0.5, 0.3, 0.5), '#5dff9a', 300 + k * 2.4, groundY + 0.15, 3404);
  for (let k = 0; k < 4; k++) LT.add(new T.BoxGeometry(1.2, 0.6, 0.8), k < 2 ? '#ff4a3d' : '#ffffff', 300 - 34 - k * 9, groundY + 0.4, 3080);
  A.rwLights = new T.Mesh(MVP.merge(LT.list), new T.MeshBasicMaterial({ vertexColors: true })); scene.add(A.rwLights);

  // ---------- salle des bagages (au sud de la salle d'embarquement) ----------
  bx(52.4, H0, 58.4, 0, -H0 / 2, -99, '#cfcac0');
  bx(52, 0.02, 58, 0, 0.0, -99, '#d9d5cc');
  bx(52.4, 0.4, 58.4, 0, 9.2, -99, '#eeebe4');
  for (let z = -74; z > -127; z -= 6) for (let x = -20; x <= 20; x += 8) LUM.add(new T.BoxGeometry(3, 0.05, 0.5), '#fff8e6', x, 8.98, z);
  bx(0.4, 9, 58.4, 26, 4.5, -99, '#e6e1d8');
  bx(52.4, 9, 0.4, 0, 4.5, -128, '#e6e1d8');
  bx(0.4, 9, 24.2, -26, 4.5, -116.1, '#e6e1d8'); bx(0.4, 9, 26.2, -26, 4.5, -82.9, '#e6e1d8'); bx(0.4, 5.6, 8, -26, 6.2, -100, '#e6e1d8');
  bx(0.5, 1.1, 58, 25.7, 0.55, -99, '#b9b1a3'); bx(52, 1.1, 0.5, 0, 0.55, -127.7, '#b9b1a3');
  // tapis à bagages (forme de stade) avec leur toboggan et leur écran
  const stad = (a, rr) => { const s = new T.Shape(); s.moveTo(rr, -a); s.lineTo(rr, a); s.absarc(0, a, rr, 0, Math.PI, false); s.lineTo(-rr, -a); s.absarc(0, -a, rr, Math.PI, Math.PI * 2, false); return s; };
  const ringG = (a, ro, ri, h, y, cx, cz, col) => { const s = stad(a, ro); if (ri > 0) s.holes.push(stad(a, ri)); const gg = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 14 }); gg.rotateX(-Math.PI / 2); gg.translate(cx, y, cz); E.add(gg, col, 0, 0, 0); };
  A.beltTex = canvasTex(512, 256, (x, w, h) => drawBelt(x, w, h));
  [C1, C2].forEach((c, i) => {
    ringG(c.a, 2.95, 1.75, 0.42, 0, c.x, c.z, '#9aa1a8');
    ringG(c.a, 2.9, 1.9, 0.03, 0.42, c.x, c.z, '#2b2d31');
    ringG(c.a, 1.75, 0, 0.6, 0, c.x, c.z, '#c3c8ce');
    bx(1.8, 2.6, 1.4, c.x, 1.3, c.z - c.a - 3.9, '#7b8188'); bx(1.3, 0.8, 0.05, c.x, 0.75, c.z - c.a - 3.18, '#1a1d21');
    bx(0.15, 3.0, 0.15, c.x, 1.5, c.z + c.a + 3.6, '#555b62'); bx(2.5, 1.4, 0.12, c.x, 3.4, c.z + c.a + 3.6, '#20262e');
    sign(i ? canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#0b1622'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffc861'; x.font = '700 70px "Barlow Condensed", sans-serif'; x.textBaseline = 'middle'; x.fillText('Tapis 2', 24, 60); x.fillStyle = '#e8eef3'; x.font = '500 44px Barlow, sans-serif'; x.fillText('Londres · Rome', 24, 160); }) : A.beltTex, 2.3, 1.2, c.x, 3.4, c.z + c.a + 3.53, Math.PI, scene);
  });
  // barrière, gens qui attendent avec des pancartes, portes de sortie
  bx(0.1, 0.06, 11, -21, 1.0, -107, '#9aa1a8'); bx(0.1, 0.06, 11, -21, 1.0, -93, '#9aa1a8');
  for (let z = -112.5; z <= -87.5; z += 2.5) if (Math.abs(z + 100) > 1.6) cy(0.04, 0.04, 1.0, -21, 0.5, z, '#9aa1a8', 6);
  const doorMat2 = new T.MeshLambertMaterial({ color: 0xa9d3ea, transparent: true, opacity: 0.3, depthWrite: false });
  A.doors2 = [-1, 1].map(k => { const m = new T.Mesh(new T.BoxGeometry(0.08, 3, 1.5), doorMat2); m.position.set(-26, 1.5, -100 + k * 0.75); scene.add(m); return { m, z0: -100 + k * 0.75, k }; });
  glass(0.12, 3.0, 8, -26, 4.4, -100);
  // panneaux de l'arrivée
  sign(canvasTex(1024, 128, (x, w, h) => panel(x, w, h, 'Bagages · Sortie ↓', '#1f3a68')), 5.6, 0.7, 0, 4.0, -69.75, 0, scene);
  A.welTex = canvasTex(1024, 160, (x, w, h) => panel(x, w, h, 'Bienvenue à ' + arrVille(), '#ff6a45'));
  sign(A.welTex, 10, 1.56, 0, 6.6, -70.25, Math.PI, scene);
  sign(canvasTex(1024, 128, (x, w, h) => panel(x, w, h, 'Bagages · Baggage claim  ·  Tapis 1 – 2', '#1f3a68')), 8, 1.0, 0, 5.4, -84, 0, scene);
  sign(canvasTex(512, 96, (x, w, h) => panel(x, w, h, 'Rien à déclarer', '#1e8a4c')), 3.2, 0.6, -21, 2.4, -100, Math.PI / 2, scene);
  sign(canvasTex(512, 96, (x, w, h) => panel(x, w, h, '← Sortie · Taxis', '#1f3a68')), 4.4, 0.82, -12, 4.6, -88.5, 0, scene);
  sign(canvasTex(512, 96, (x, w, h) => panel(x, w, h, 'Arrivées · Arrivals', '#ff6a45')), 6, 1.1, -26.3, 6.6, -100, -Math.PI / 2, scene);
  A.greetTex = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#c0392b'; x.font = '700 40px "Barlow Condensed", sans-serif'; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(greetText(), w / 2, h / 2); });
  [['M. Dupont', -23.4, -103.5], ['Famille Silva', -23.2, -107], ['Taxi ' + arrVille(), -23.6, -95.6], ['Welcome Anna', -23.3, -91.5]].forEach(([t, x, z]) => sign(canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#20262e'; c.font = '700 36px "Barlow Condensed", sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(t, w / 2, h / 2); }), 0.62, 0.32, x + 0.42, 1.28, z, Math.PI / 2, scene));
  sign(A.greetTex, 0.7, 0.36, -22.9, 1.3, -98.2, Math.PI / 2, scene);
  // trottoir des arrivées, taxis
  bx(34, H0, 62, -43.2, -H0 / 2 - 0.02, -99, '#4a4d52');
  bx(7, 0.16, 62, -29.7, 0.08, -99, '#bdb8ae');
  for (let z = -127; z <= -71; z += 6) bx(0.15, 0.02, 2.6, -40, 0.01, z, '#e8e8e8');
  bx(7, 0.3, 36, -29.8, 6.2, -100, '#d7d3cb'); [-114, -86].forEach(z => cy(0.25, 0.25, 6.2, -32.6, 3.1, z, '#9aa1a8'));
  car(E, -36.2, -118, '#f2c94c', Math.PI / 2); car(E, -36.2, -84, '#f2c94c', Math.PI / 2); car(E, -44, -110, '#2c3e50', -Math.PI / 2);
  const taxi2 = new MVP.Piece(); car(taxi2, 0, 0, '#f2c94c', Math.PI / 2); taxi2.add(new T.BoxGeometry(0.3, 0.2, 0.6), '#222', 0, 1.65, 0.2);
  A.taxi2 = taxi2.mesh(); A.taxi2.visible = false; scene.add(A.taxi2);

  A.env = E.mesh(); scene.add(A.env);
  const gmat = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
  const gm = new T.Mesh(MVP.merge(GL.list), gmat); gm.renderOrder = 2; scene.add(gm);
  scene.add(new T.Mesh(MVP.merge(LUM.list), new T.MeshBasicMaterial({ vertexColors: true })));

  // foule immobile : personnel, gens assis à la porte et au café
  A.staticCrowd = new T.Group(); scene.add(A.staticCrowd);
  buildCrowd(R);
  // foule qui bouge
  buildWalkers(R);
  buildQueues(R);
  A.belt1 = []; A.belt2 = [];
  const bc = ['#2f80ed', '#e74c3c', '#2b2b2b', '#f2c94c', '#9b51e0', '#95a5a6', '#16a085', '#d35400'];
  for (let i = 0; i < 14; i++) { const b = MVP.makeSuitcase(bc[Math.floor(R() * bc.length)]); b.rotation.order = 'YXZ'; b.visible = false; scene.add(b); A.belt1.push(b); }
  for (let i = 0; i < 8; i++) { const b = MVP.makeSuitcase(bc[Math.floor(R() * bc.length)]); b.rotation.order = 'YXZ'; scene.add(b); A.belt2.push(b); }
  // lumières et ciel
  A.sun = new T.DirectionalLight(0xfff4e0, 1.0); scene.add(A.sun); scene.add(A.sun.target);
  A.hemi = new T.HemisphereLight(0xdfeeff, 0x6b6250, 0.55); scene.add(A.hemi);
  A.amb = new T.AmbientLight(0xffffff, 0.35); scene.add(A.amb);
  A.sky = new T.Mesh(new T.SphereGeometry(1000, 32, 16), ctx.skyMat.clone()); A.sky.renderOrder = -10; A.sky.frustumCulled = false; scene.add(A.sky);
  scene.fog = new T.Fog(0xaed5f4, 500, 9000);
  A.trayOnTable = new MVP.Piece().add(new T.BoxGeometry(0.36, 0.02, 0.26), '#8a5a3c', 0, 0, 0).add(new T.CylinderGeometry(0.035, 0.03, 0.12, 8), '#f2f2f2', 0.1, 0.07, 0).add(new T.CylinderGeometry(0.07, 0.07, 0.05, 10), '#d9a35a', -0.06, 0.035, 0).mesh();
  A.trayOnTable.position.set(-12, 0.77, -23.25); A.trayOnTable.visible = false; scene.add(A.trayOnTable);
  MVA.setPerso(ctx.cfg);
  MVA.ready = true;
};


/* ---------- l'arrivée : tapis à bagages, textes ---------- */
const ARR_AIR = ['approche', 'atterrissage', 'roulage_arr'], ARR_ALL = ['approche', 'atterrissage', 'roulage_arr', 'debarquement', 'bagages', 'sortie', 'fin'];
const C1 = { x: -9, z: -100, a: 6, rb: 2.4 }, C2 = { x: 11, z: -100, a: 6, rb: 2.4 };
const BELT_V = 0.45, BAG_IN = 330, S_ME = 22.54, SPOT = [-12.6, -97], S_IN = 4 * C1.a + 1.5 * Math.PI * C1.rb;
// position sur le tapis (en forme de stade) à la distance s
function stadPos(c, s) {
  const a = c.a, r = c.rb, L = 4 * a + 2 * Math.PI * r; s = ((s % L) + L) % L;
  let x, z, tx, tz;
  if (s < 2 * a) { x = c.x + r; z = c.z - a + s; tx = 0; tz = 1; }
  else if (s < 2 * a + Math.PI * r) { const th = (s - 2 * a) / r; x = c.x + r * Math.cos(th); z = c.z + a + r * Math.sin(th); tx = -Math.sin(th); tz = Math.cos(th); }
  else if (s < 4 * a + Math.PI * r) { x = c.x - r; z = c.z + a - (s - 2 * a - Math.PI * r); tx = 0; tz = -1; }
  else { const th = Math.PI + (s - 4 * a - Math.PI * r) / r; x = c.x + r * Math.cos(th); z = c.z - a + r * Math.sin(th); tx = -Math.sin(th); tz = Math.cos(th); }
  return { x, z, yaw: yawTo(tx, tz), L };
}
function myBagArrive() { const L = 4 * C1.a + 2 * Math.PI * C1.rb; let ds = (S_ME - S_IN) % L; if (ds < 0) ds += L; return BAG_IN + ds / BELT_V; }
function arrVille() { const c = A && A.ctx.cfg; return c && c.arr ? c.arr.ville : 'destination'; }
function greetText() { const n = A && A.ctx.cfg.perso && A.ctx.cfg.perso.name; return n && n !== 'Moi' ? 'Bienvenue ' + n + ' !' : 'Bienvenue !'; }
function drawBelt(x, w, h) {
  const c = A && A.ctx.cfg;
  x.fillStyle = '#0b1622'; x.fillRect(0, 0, w, h); x.textBaseline = 'middle';
  x.fillStyle = '#ffc861'; x.font = '700 70px "Barlow Condensed", sans-serif'; x.fillText('Tapis 1', 24, 60);
  x.fillStyle = '#e8eef3'; x.font = '600 46px Barlow, sans-serif'; x.fillText(((c && c.flightNo) || 'Ton vol') + ' · ' + (c && c.dep ? c.dep.ville : ''), 24, 150);
  x.fillStyle = '#46d39a'; x.font = '500 36px Barlow, sans-serif'; x.fillText(A && A.stepKey === 'bagages' ? 'Livraison en cours' : 'Bagages à venir', 24, 215);
}
// l'avion après le toucher des roues : freinage, sortie de piste, roulage, arrivée à la porte
const ZTD = 3050, VAPP = 72;
function arrPath() { if (!A.arrP) A.arrP = path([[300, ZTD], [300, 1300], [106, 1300], [106, A.C.z], [A.C.x, A.C.z]]); return A.arrP; }
function arrDist(t) {
  const L = arrPath().L, s1 = 1750, s3 = L - 53;
  if (t <= 40) return 72 * t - 0.775 * t * t;
  let d = 1640 + 10 * (t - 40); if (d <= s1) return d;
  const t1 = 40 + (s1 - 1640) / 10; d = s1 + 9 * (t - t1); if (d <= s3) return d;
  const t3 = t1 + (s3 - s1) / 9, u = Math.min(1, (t - t3) / 26);
  return s3 + 53 * (1 - (1 - u) * (1 - u));
}

/* ---------- textes des panneaux ---------- */
function flightTxt() { const c = A.ctx.cfg; return (c.flightNo || 'MV') + ' ' + (c.arr ? c.arr.ville : ''); }
function panel(x, w, h, txt, bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `700 ${Math.round(h * 0.55)}px "Barlow Condensed", Barlow, sans-serif`; x.textBaseline = 'middle'; x.fillText(txt, h * 0.35, h * 0.52); }
function hhmm(t, tz) { try { return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: tz }).format(new Date(t)); } catch (e) { return new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(t)); } }
function myStatus() {
  const s = A.sched, k = A.stepKey; if (!s) return 'À l’heure';
  if (k === 'embarquement') return 'Embarquement';
  if (k === 'cabine' || k === 'roulage') return 'Clôturé';
  if (k === 'decollage' || k === 'vol') return 'Parti';
  return s.delay > 0 ? 'Retardé' : 'À l’heure';
}
function drawBoard(x, w, h) {
  x.fillStyle = '#0b1622'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ffc861'; x.font = '700 46px "Barlow Condensed", Barlow, sans-serif'; x.textBaseline = 'middle'; x.fillText('Départs · Departures', 24, 36);
  x.font = '600 26px Barlow, sans-serif'; x.fillStyle = '#93a9bb';
  const cols = [24, 150, 290, 700, 820];
  ['Heure', 'Vol', 'Destination', 'Porte', 'Statut'].forEach((t, i) => x.fillText(t, cols[i], 86));
  const c = A && A.ctx.cfg, s = A && A.sched, tz = c && c.dep ? c.dep.tz : undefined, rows = (A && A.boardRows) || [];
  rows.forEach((row, i) => {
    const y = 132 + i * 50, mine = row.mine;
    if (mine) { x.fillStyle = 'rgba(255,106,69,.25)'; x.fillRect(12, y - 23, w - 24, 46); }
    x.fillStyle = mine ? '#ffffff' : '#e8eef3'; x.font = `${mine ? 700 : 500} 32px "Barlow Condensed", Barlow, sans-serif`;
    x.fillText(hhmm(row.t, tz), cols[0], y); x.fillText(row.no, cols[1], y); x.fillText(row.dest.slice(0, 24), cols[2], y); x.fillText(row.gate, cols[3], y);
    x.fillStyle = mine ? '#ffc861' : '#46d39a'; x.fillText(mine ? myStatus() : row.st, cols[4], y);
  });
  if (!rows.length) { x.fillStyle = '#e8eef3'; x.font = '500 32px Barlow, sans-serif'; x.fillText('Entre l’heure de ton vol dans Mon vol', 24, 200); }
}
function drawGate(x, w, h) {
  const c = A && A.ctx.cfg, s = A && A.sched;
  x.fillStyle = '#0b1622'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#ff6a45'; x.fillRect(0, 0, 220, h);
  x.fillStyle = '#fff'; x.font = '700 120px "Barlow Condensed", Barlow, sans-serif'; x.textBaseline = 'middle'; x.fillText(c ? c.gate : 'B12', 20, c && c.terminal ? h / 2 - 18 : h / 2);
  if (c && c.terminal) { x.font = '600 40px "Barlow Condensed", Barlow, sans-serif'; x.fillText('Terminal ' + c.terminal, 22, h - 34); }
  if (A && A.arrMode) { x.font = '700 60px "Barlow Condensed", Barlow, sans-serif'; x.fillText('De ' + (c && c.dep ? c.dep.ville : ''), 250, 80); x.font = '500 44px Barlow, sans-serif'; x.fillStyle = '#46d39a'; x.fillText(`${c.flightNo || ''}  ·  Arrivé`, 250, 180); return; }
  x.font = '700 64px "Barlow Condensed", Barlow, sans-serif'; x.fillText(c && c.arr ? c.arr.ville : '', 250, 80);
  x.font = '500 44px Barlow, sans-serif'; x.fillStyle = '#ffc861';
  x.fillText(s ? `${c.flightNo || ''}  ·  ${hhmm(s.D, c.dep.tz)}  ·  ${A.stepKey === 'embarquement' ? 'Embarquement' : myStatus()}` : '', 250, 180);
}
function boardRows() {
  const c = A.ctx.cfg, s = A.sched, R = rng(c.dep ? c.dep.code.charCodeAt(0) * 31 + c.dep.code.charCodeAt(1) : 3);
  if (!s) return [];
  const ap = window.MV_DATA.airports.filter(a => !c.dep || a.code !== c.dep.code), rows = [];
  const airlines = ['MV', 'AL', 'EU', 'SK', 'NB', 'OC', 'TR'];
  for (let i = 0; i < 8; i++) {
    const t = s.D + (i - 3) * 9 * 60000 + Math.round(R() * 6) * 60000;
    rows.push({ t, no: airlines[Math.floor(R() * airlines.length)] + ' ' + (100 + Math.floor(R() * 8800)), dest: ap[Math.floor(R() * ap.length)].ville, gate: 'B' + (1 + Math.floor(R() * 20)), st: t < Date.now() - 60000 ? 'Parti' : R() < 0.15 ? 'Retardé' : 'À l’heure' });
  }
  rows.push({ t: s.D, no: c.flightNo || 'MV', dest: c.arr ? c.arr.ville : '', gate: c.gate, mine: true });
  rows.sort((a, b) => a.t - b.t);
  return rows.slice(0, 8);
}

/* ---------- foule ---------- */
let templates = null;
function crowdTemplates(R) {
  if (templates) return templates;
  templates = { sit: [], stand: [], staff: [], eat: [] };
  const mk = (kind, state, n, opt) => { for (let i = 0; i < n; i++) { const o = MVP.random(R, opt || (R() < 0.12 ? 'kid' : R() < 0.15 ? 'senior' : 'adult')); const p = MVP.makePerson(o); p.state = state; p.update(0); const list = []; MVP.bake(p, new T.Matrix4(), list); templates[kind].push(MVP.merge(list)); } };
  MVP.quality = 0.6;
  mk('sit', 'sit', 14); mk('stand', 'idle', 8); mk('staff', 'idle', 4, 'staff'); mk('eat', 'eat', 6);
  MVP.quality = 1;
  return templates;
}
function buildCrowd(R) {
  const tp = crowdTemplates(R), list = [], put = (arr, x, z, yaw) => list.push({ g: arr[Math.floor(R() * arr.length)], c: null, m: new T.Matrix4().compose(new T.Vector3(x, 0, z), new T.Quaternion().setFromEuler(new T.Euler(0, yaw, 0)), new T.Vector3(1, 1, 1)) });
  A.desks.forEach(x => put(tp.staff, x, 11.35, Math.PI));
  [-6, 0, 6].forEach(xl => { put(tp.staff, xl - 1.6, -0.9, -Math.PI / 2); put(tp.staff, xl + 2.2, 1.6, Math.PI / 2); });
  put(tp.staff, -16, -17.4, 0); put(tp.staff, -17.8, -17.4, 0);
  put(tp.staff, 25.3, -47.6, Math.PI / 2);
  A.tables.forEach(([x, z]) => { if (x === -12 && z === -23.5) return; if (R() < 0.45) put(tp.eat, x, z + 0.85, 0); if (R() < 0.35) put(tp.eat, x, z - 0.85, Math.PI); });
  A.gateSeats.forEach(([x, z]) => { if (Math.abs(x - 11) < 0.1 && Math.abs(z - seatZ()) < 0.7) return; if (R() < 0.42) put(tp.sit, x, z, -Math.PI / 2); });
  for (let i = 0; i < 6; i++) put(tp.stand, 18 + R() * 5, -40 - R() * 18, -Math.PI / 2 + (R() - 0.5));
  for (let i = 0; i < 5; i++) put(tp.stand, 16 + R() * 3, -12 - R() * 20, -Math.PI / 2);
  // autour des tapis à bagages
  [[-5.3, -104, Math.PI / 2], [-5.3, -100.5, Math.PI / 2], [-5.4, -96, Math.PI / 2], [-9.5, -90.4, 0], [-12.6, -104, -Math.PI / 2], [-12.7, -107.5, -Math.PI / 2], [-7.5, -109.6, Math.PI],
   [7.3, -103, -Math.PI / 2], [7.4, -97, -Math.PI / 2], [14.7, -100, Math.PI / 2], [14.6, -95, Math.PI / 2], [11, -90.4, 0]].forEach(([x, z, yw]) => put(tp.stand, x, z, yw + (R() - 0.5) * 0.4));
  // les gens qui attendent les voyageurs, derrière la barrière
  [-91.5, -95.6, -98.2, -103.5, -107, -110.5].forEach(z => put(tp.stand, -23.8, z, -Math.PI / 2));
  put(tp.staff, -20.2, -102.4, Math.PI / 2);
  const m = new T.Mesh(MVP.merge(list), MVP.MAT); A.staticCrowd.add(m);
}
const LAND = [[-6, 27], [6, 27], [0, 23.5], [-15, 24.5], [12, 19], [18, 24], [-22, 26], [10, 14.5], [20, 16], [-2, 15]];
const HALL = [[0, -76], [-4, -86], [3, -90], [2, -110], [-16, -112], [-17, -90], [18, -88], [20, -112], [0, -120], [-19.5, -100]];
const AIR = [[0, -8], [-6, -12], [6, -18], [14, -24], [-4, -28], [2, -34], [4, -48], [20, -42], [-10, -34], [18, -60], [3, -62], [12, -36], [-20, -14], [-22, -36]];
function spawn(R, kind, area, opts) {
  const o = MVP.random(R, kind), p = MVP.makePerson(Object.assign(o, opts && opts.bag ? { backpack: ['#2c3e50', '#c0392b', '#16a085', '#8e44ad'][Math.floor(R() * 4)] } : {}));
  if (opts && opts.suitcase) MVP.attachSuitcase(p, MVP.makeSuitcase(['#2f80ed', '#e74c3c', '#2b2b2b', '#f2c94c', '#9b51e0', '#95a5a6'][Math.floor(R() * 6)]));
  A.scene.add(p.root); return p;
}
function buildWalkers(R) {
  const add = (area, kind, opts) => {
    const nodes = area === 'land' ? LAND : area === 'hall' ? HALL : AIR, n = nodes[Math.floor(R() * nodes.length)];
    const p = spawn(R, kind, area, opts); p.root.position.set(n[0] + (R() - 0.5) * 2, 0, n[1] + (R() - 0.5) * 2);
    const w = { p, nodes, tgt: nodes[Math.floor(R() * nodes.length)], wait: R() * 4, speed: kind === 'kid' ? 1.5 : 1.05 + R() * 0.45, R, coffee: opts && opts.coffee };
    if (w.coffee) MVP.hold(p, 'coffee');
    A.walkers.push(w); return w;
  };
  for (let i = 0; i < 5; i++) add('land', R() < 0.2 ? 'senior' : 'adult', { suitcase: R() < 0.8, bag: R() < 0.5 });
  for (let i = 0; i < 7; i++) add('air', R() < 0.15 ? 'senior' : 'adult', { bag: R() < 0.6, coffee: R() < 0.3 });
  for (let i = 0; i < 5; i++) add('hall', R() < 0.2 ? 'senior' : 'adult', { suitcase: true, bag: R() < 0.5 });
  // familles avec enfants
  [['land', 1], ['air', 2]].forEach(([area, kids]) => { const par = add(area, 'adult', { suitcase: area === 'land', bag: true }); for (let k = 0; k < kids; k++) { const kd = add(area, 'kid', { bag: R() < 0.5 }); kd.follow = par; kd.side = k ? -0.7 : 0.7; } });
}
function stepWalkers(dt) {
  for (const w of A.walkers) {
    const p = w.p, pos = p.root.position;
    let tx, tz, speed = w.speed;
    if (w.follow) {
      const f = w.follow.p.root.position, yaw = w.follow.p.root.rotation.y;
      tx = f.x + Math.cos(yaw) * w.side; tz = f.z - Math.sin(yaw) * w.side;
      const d = Math.hypot(tx - pos.x, tz - pos.z);
      if (d < 0.25) { p.state = 'idle'; p.root.rotation.y = yaw; p.update(dt); continue; }
      speed = d > 2 ? 2.2 : w.follow.p.state === 'idle' || w.follow.p.state === 'standPull' ? 0.8 : w.follow.speed;
      p.speed = speed; p.state = speed > 1.8 ? 'run' : 'walk';
    } else {
      if (w.wait > 0) { w.wait -= dt; p.state = p.suitcase ? 'standPull' : 'idle'; p.update(dt); continue; }
      tx = w.tgt[0]; tz = w.tgt[1];
      const d = Math.hypot(tx - pos.x, tz - pos.z);
      if (d < 0.4) { w.tgt = w.nodes[Math.floor(w.R() * w.nodes.length)]; w.wait = 1 + w.R() * 7; continue; }
      p.speed = speed; p.state = p.suitcase ? 'pull' : 'walk';
    }
    const dx = tx - pos.x, dz = tz - pos.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, speed * dt);
    pos.x += dx / d * step; pos.z += dz / d * step;
    const yw = yawTo(dx, dz); let dy = ((yw - p.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    p.root.rotation.y += dy * Math.min(1, dt * 6);
    p.update(dt);
  }
}
/* files d'attente (enregistrement, sécurité, embarquement) */
function buildQueues(R) {
  const mk = (key, pts, ahead, behind, opts) => {
    const q = { path: path(pts), people: [] };
    for (let k = -behind; k <= ahead; k++) { if (k === 0) continue; const p = spawn(R, R() < 0.12 ? 'kid' : 'adult', 'q', opts); q.people.push({ p, k }); }
    A.queues[key] = q;
  };
  mk('checkin', [[-8.6, 22.2], [-19.4, 22.2], [-19.4, 20.1], [-9.6, 20.1], [-9.6, 18.0], [-19.4, 18.0], [-19.4, 15.9], [-13.5, 15.9], [-13.5, 13.4]], 12, 3, { suitcase: true, bag: true });
  mk('secu', [[-6, 9.4], [-6, 5.0]], 4, 3, { bag: true });
  mk('board', [[14.2, -50.6], [23.6, -50.6]], 8, 4, { bag: true });
}
function aheadGap(key, dMe) { const q = A.queues[key], n = q.people.filter(e => e.k > 0).length; return Math.max(0.95, (q.path.L - Math.max(0, dMe)) / (n + 0.6)); }
function aheadCount(key, dMe) { const q = A.queues[key], s = aheadGap(key, dMe); return q.people.filter(e => e.k > 0 && dMe + e.k * s <= q.path.L + 0.01).length; }
function placeQueue(key, dMe, moving, dt, show) {
  const q = A.queues[key], L = q.path.L, gap = aheadGap(key, dMe);
  for (const e of q.people) {
    const d = dMe + e.k * (e.k > 0 ? gap : 0.95), vis = show && d >= -0.01 && d <= L + 0.01;
    e.p.root.visible = vis; if (!vis) continue;
    const a = q.path.at(d); e.p.root.position.set(a.x, 0, a.z); e.p.root.rotation.y = a.yaw;
    e.p.speed = 0.9; e.p.state = moving ? (e.p.suitcase ? 'pull' : 'walk') : (e.p.suitcase ? 'standPull' : 'idle');
    e.p.update(dt);
  }
}

/* ---------- ton personnage ---------- */
MVA.setPerso = function (cfg) {
  if (!A) return;
  A.ctx.cfg = cfg;
  if (A.me) { A.scene.remove(A.me.root); if (A.bagLoose) A.scene.remove(A.bagLoose); if (A.suitLoose) A.scene.remove(A.suitLoose); }
  const o = cfg.personOpts;
  A.me = MVP.makePerson(Object.assign({}, o));
  A.myBagColor = o.backpack;
  A.myCase = MVP.makeSuitcase(o.suitcase || '#2f80ed'); A.myCase.rotation.order = 'YXZ';
  if (A.greetTex) redraw(A.greetTex);
  A.scene.add(A.me.root); A.scene.add(A.myCase);
  A.bagLoose = new MVP.Piece().add(new T.BoxGeometry(0.28, 0.36, 0.14), o.backpack || '#2c3e50', 0, 0.18, 0).mesh(); A.bagLoose.visible = false; A.scene.add(A.bagLoose);
  if (A.deskTex) { redraw(A.deskTex); }
};

/* le script de tes étapes : tout dépend de l'heure, donc l'appli peut être rouverte n'importe quand */
const P_ARR_A = [[-6, 36.6], [-6, 33], [-6, 30], [-5, 27], [1.5, 25.2]], P_ARR_B = [[1.5, 25.2], [-6, 23.5], [-8.6, 22.2]];
const P_C = [[-13.5, 13.4], [-3, 14.2], [0, 10.5], [-6, 9.4]];
const P_E = [[-5.8, -4.4], [-9, -8], [-15.6, -15.2]];
const P_F = [[-15.6, -15.2], [-13, -19], [-12, -22.65]];
function seatZ() { return -61.4 + 27 * 0.62; }
const P_G = () => [[-12, -22.65], [-12, -21.2], [-2, -27], [4, -36], [10.3, seatZ()], [11, seatZ()]];
const P_BQ0 = () => [[11, seatZ()], [12.6, -47.2], [14.2, -50.6]];
function walkSeg(tau, t0, pts, v) { const p = path(pts), d = (tau - t0) * (v || 1.25); return Object.assign(p.at(d), { done: d >= p.L, dur: p.L / (v || 1.25) }); }
function meScript(key, tau, Dur) {
  const o = { x: 0, z: 0, yaw: 0, state: 'idle', vis: true, item: null, suit: 'with', bag: 'on', sub: '', taxi: null, suitPos: null, bagPos: null, tray: false, arch: false };
  const st = (x, z, yaw, state) => Object.assign(o, { x, z, yaw, state });
  const W = (t0, pts, v, after) => { const w = walkSeg(tau, t0, pts, v); Object.assign(o, { x: w.x, z: w.z, yaw: w.yaw, state: w.done ? (after || 'idle') : (o.suit === 'with' ? 'pull' : 'walk') }); return w; };
  if (key === 'avant') { o.vis = false; o.sub = 'Ton parcours n’a pas encore commencé'; return o; }
  // ---------- à l'arrivée ----------
  if (ARR_AIR.includes(key)) { o.vis = false; o.suit = 'gone'; o.x = A.C.x; o.z = A.C.z; return o; }
  if (key === 'debarquement') {
    o.suit = 'gone';
    const ex = A.exitTau || 200;
    if (tau < ex) { o.vis = false; o.sub = 'Dans l’avion · attend son tour pour sortir'; return o; }
    const pts = [[A.doorX - 0.4, -50], [25.2, -50], [22.8, -50.6], [20.5, -64.5], [3, -67.5], [0, -70.5], [0, -76], [-6, -90], SPOT];
    const w = walkSeg(tau, ex, pts, 1.2), dd = (tau - ex) * 1.2;
    if (!w.done) { Object.assign(o, { x: w.x, z: w.z, yaw: w.yaw, state: 'walk' }); o.sub = dd < 14 ? 'Sort de l’avion par la passerelle' : w.z > -70 ? 'Suit les panneaux « Bagages »' : 'Entre dans la salle des bagages'; return o; }
    st(SPOT[0], SPOT[1], -Math.PI / 2, 'idle'); o.sub = 'Attend les bagages devant le tapis 1'; return o;
  }
  if (key === 'bagages') {
    const tA = myBagArrive();
    if (tau < tA) {
      st(SPOT[0], SPOT[1], -Math.PI / 2, 'idle'); o.suit = 'gone';
      if (tau >= BAG_IN) { const p = stadPos(C1, S_IN + BELT_V * (tau - BAG_IN)); o.suit = 'belt'; o.suitPos = [p.x, 0.57, p.z]; o.suitYaw = p.yaw; o.flat = true; }
      o.sub = tau < 90 ? 'Attend que le tapis démarre' : tau > tA - 25 ? 'Voit arriver sa valise !' : 'Guette sa valise sur le tapis';
      return o;
    }
    if (tau < tA + 3) {
      st(SPOT[0], SPOT[1], -Math.PI / 2, 'lift'); const u = (tau - tA) / 3, p = stadPos(C1, S_ME);
      o.suit = 'belt'; o.suitPos = [p.x + (SPOT[0] + 0.5 - p.x) * u, 0.57 + 0.45 * Math.sin(u * Math.PI), p.z + (SPOT[1] - p.z) * u]; o.suitYaw = p.yaw; o.flat = u < 0.75;
      o.sub = 'Attrape sa valise !'; return o;
    }
    o.suit = 'with';
    if (tau < tA + 10) { st(SPOT[0], SPOT[1], -Math.PI / 2, 'standPull'); o.sub = 'A récupéré sa valise'; return o; }
    const w = W(tA + 10, [SPOT, [-16.5, -99.4], [-19.5, -100]], 1.1, 'standPull');
    o.sub = w.done ? 'Passe la douane · « Rien à déclarer »' : 'Se dirige vers la sortie'; return o;
  }
  if (key === 'sortie') {
    o.suit = 'with';
    if (tau < 3) { st(-19.5, -100, Math.PI / 2, 'standPull'); o.sub = 'Passe la douane · « Rien à déclarer »'; return o; }
    const w = W(3, [[-19.5, -100], [-26, -100], [-29.6, -100]], 1.1, 'standPull');
    if (!w.done) { o.sub = w.x > -22 ? 'Passe devant les gens qui attendent' : 'Sort de l’aérogare'; return o; }
    const t2 = 3 + w.dur;
    const tx = t2 + 110;   // le taxi arrive
    o.taxi2 = tau < tx - 10 ? null : tau < tx ? -128 + 28 * ease((tau - tx + 10) / 10) : tau < tx + 16 ? -100 : -100 + 0.6 * (tau - tx - 16) ** 2;
    if (tau < tx) {
      st(-29.6, -100, Math.PI / 2, 'standPull'); const u = tau - t2;
      if (u < 8) { o.yaw = Math.PI / 2 + 0.6; o.sub = 'Respire l’air de ' + arrVille(); }
      else if (u < 30) { o.state = 'phone'; o.item = 'phone'; o.sub = 'Appelle un taxi'; }
      else { o.sub = 'Attend son taxi'; }
      return o;
    }
    if (tau < tx + 4) { W(tx, [[-29.6, -100], [-33.4, -102.8], [-35.2, -103.2]], 1.2, 'standPull'); o.sub = 'Va jusqu’au taxi'; return o; }
    if (tau < tx + 7) { st(-35.2, -103.2, 0, 'lift'); o.suit = 'gone'; o.sub = 'Met sa valise dans le coffre'; return o; }
    o.suit = 'gone';
    if (tau < tx + 10) { W(tx + 7, [[-35.2, -103.2], [-34.0, -101.2]], 1.0); o.sub = 'Monte dans le taxi'; return o; }
    st(-35.2, Math.min(-70, o.taxi2), 0, 'idle'); o.vis = false; o.sub = 'Part en taxi · Bienvenue à ' + arrVille() + ' !'; return o;
  }
  if (key === 'fin') { st(-29.6, -100, Math.PI / 2, 'idle'); o.vis = false; o.suit = 'gone'; o.sub = 'Bienvenue à ' + arrVille() + ' ! Bon séjour 🎉'; return o; }
  if (key === 'arrivee') {
    o.taxi = tau < 12 ? -6 - 64 * (1 - tau / 12) ** 2 : tau < 30 ? -6 : -6 + 1.5 * (tau - 30) ** 2;
    if (tau < 13) { o.vis = false; o.sub = 'Arrive en taxi'; return o; }
    if (tau < 18) { st(-6, 36.6, 0, 'standPull'); o.sub = 'Sort sa valise du coffre'; return o; }
    if (tau < 91) { const w = W(18, P_ARR_A, 1.2, 'standPull'); if (w.done) { o.yaw = yawTo(4 - o.x, 21.4 - o.z); o.sub = 'Regarde le tableau des départs'; } else o.sub = 'Entre dans le terminal'; return o; }
    const w = W(91, P_ARR_B, 1.2, 'standPull'); o.sub = w.done ? 'Se met dans la file d’enregistrement' : 'Va à l’enregistrement'; o.q = { key: 'checkin', d: 0 }; return o;
  }
  if (key === 'enregistrement') {
    const Tq = Math.max(30, Dur - 240), Lq = A.queues.checkin.path.L;
    if (tau < Tq) { const q = queueDist(tau, Tq, Lq), a = A.queues.checkin.path.at(q.d); st(a.x, a.z, a.yaw, q.moving ? 'pull' : 'standPull'); o.q = { key: 'checkin', d: q.d, moving: q.moving }; const n = aheadCount('checkin', q.d); o.sub = n ? `Fait la queue · ${n} personne${n > 1 ? 's' : ''} devant` : 'Arrive au comptoir'; return o; }
    const u = tau - Tq; o.q = { key: 'checkin', d: Lq };
    st(-13.5, 13.4, 0, 'idle');
    if (u < 40) { o.state = 'show'; o.item = 'id'; o.sub = 'Montre sa pièce d’identité'; o.suit = 'with'; o.state = 'show'; return o; }
    if (u < 75) { o.suit = 'belt'; o.suitPos = u < 45 ? [-13.2 + 0.7 * (u - 40) / 5, 0.45 * (u - 40) / 5, 12.9] : u < 60 ? [-12.5, 0.45, 12.6] : [-12.3, 0.48, 12.6 - 1.9 * (u - 60) / 15]; o.sub = 'Dépose sa valise sur le tapis'; return o; }
    o.suit = 'gone';
    if (u < 120) { o.sub = 'L’agent imprime l’étiquette'; return o; }
    if (u < 140) { o.state = 'show'; o.item = 'pass'; o.sub = 'Reçoit sa carte d’embarquement'; return o; }
    const w = W(140, P_C, 1.3); o.item = u < 160 ? 'pass' : null; o.sub = w.done ? 'Arrive au contrôle de sécurité' : 'Va au contrôle de sécurité'; o.q = { key: 'secu', d: 0, show: true, leave: true }; return o;
  }
  o.suit = 'gone';
  if (key === 'securite') {
    const Tq = Math.max(30, Dur - 200), Lq = A.queues.secu.path.L;
    if (tau < Tq) { const q = queueDist(tau, Tq, Lq), a = A.queues.secu.path.at(q.d); st(a.x, a.z, a.yaw, q.moving ? 'walk' : 'idle'); o.q = { key: 'secu', d: q.d, moving: q.moving }; const n = aheadCount('secu', q.d); o.sub = n ? `File de sécurité · ${n} personne${n > 1 ? 's' : ''} devant` : 'C’est son tour'; return o; }
    const u = tau - Tq; o.q = { key: 'secu', d: Lq + 1 };
    if (u < 8) { W(0 + Tq, [[-6, 5.0], [-5.9, 4.6]], 0.6); o.sub = 'S’approche du tapis'; return o; }
    if (u < 20) { st(-5.9, 4.6, -Math.PI / 2 * 0 + yawTo(1, -0.4), 'show'); if (u >= 14) { o.bag = 'belt'; o.bagPos = [-5, 0.95, 4.2]; } o.sub = 'Pose son sac dans le bac'; return o; }
    if (u < 60) { o.bag = 'belt'; o.bagPos = [-5, 0.95, 4.2 - 8.2 * clamp((u - 20) / 30, 0, 1)]; }
    if (u < 26) { W(Tq + 20, [[-5.9, 4.6], [-6.3, 1.6]], 1.1); o.sub = 'Va au portique'; return o; }
    if (u < 34) { st(-6.3, 1.6, 0, 'idle'); o.sub = 'Attend que l’agent lui fasse signe'; return o; }
    if (u < 44) { W(Tq + 34, [[-6.3, 1.6], [-6.3, -1.6], [-5.8, -4.4]], 0.9); o.arch = u < 38; o.sub = 'Passe sous le portique'; return o; }
    if (u < 58) { st(-5.8, -4.4, yawTo(1, 0.6), u > 54 ? 'show' : 'idle'); if (u >= 50) { o.bag = 'belt'; o.bagPos = [-5, 0.95, -4.0]; } o.sub = 'Récupère son sac'; return o; }
    const w = W(Tq + 58, P_E, 1.25); o.sub = w.done ? 'Fait la queue au café' : 'Va au café'; if (w.done) o.yaw = 0; return o;
  }
  if (key === 'repas') {
    if (tau < 150) { st(-15.6, -15.2, 0, 'idle'); o.sub = 'Commande à manger'; return o; }
    if (tau < 175) { st(-15.6, -15.2, 0, 'show'); o.item = 'id'; o.sub = 'Paie'; return o; }
    if (tau < 185) { st(-15.6, -15.2, 0, 'show'); o.item = 'tray'; o.sub = 'Prend son plateau'; return o; }
    const w = walkSeg(tau, 185, P_F, 1.0);
    if (!w.done) { Object.assign(o, { x: w.x, z: w.z, yaw: w.yaw, state: 'walk', item: 'tray' }); o.sub = 'Cherche une table'; return o; }
    st(-12, -22.65, 0, 'eat'); o.tray = true; o.sit = true; o.sub = tau > Dur - 300 ? 'Finit de manger' : 'Mange tranquillement'; return o;
  }
  if (key === 'porte') {
    if (tau < 6) { st(-12, -22.65, 0, 'idle'); o.sub = 'Se lève'; return o; }
    const w = W(6, P_G(), 1.25);
    if (w.done) {
      const tt = tau - 6 - w.dur, u = (tt - 150) % 420, sz = seatZ();
      if (tt > 150 && u < 42 && tau < Dur - 90) {
        const out = [[11, sz], [12.6, sz - 1.4], [22.6, sz - 2.2]];
        if (u < 2) { st(11, sz, -Math.PI / 2, 'idle'); o.sub = 'Se lève pour se dégourdir les jambes'; o.calm = true; return o; }
        if (u < 16) { const ww = walkSeg(u, 2, out, 1.0); Object.assign(o, { x: ww.x, z: ww.z, yaw: ww.yaw, state: ww.done ? 'idle' : 'walk' }); o.sub = 'Va regarder les avions par la vitre'; return o; }
        if (u < 28) { st(22.6, sz - 2.2, -Math.PI / 2, 'idle'); o.sub = 'Regarde ton avion par la vitre'; o.calm = true; return o; }
        const ww = walkSeg(u, 28, out.slice().reverse(), 1.0);
        if (!ww.done) { Object.assign(o, { x: ww.x, z: ww.z, yaw: ww.yaw, state: 'walk' }); o.sub = 'Retourne s’asseoir'; return o; }
      }
      st(11, sz, -Math.PI / 2, 'sit'); o.sit = true; o.sub = 'Attend à la porte · ton avion est derrière la vitre'; return o;
    }
    o.sub = 'Va à la porte ' + (A.ctx.cfg.gate || ''); return o;
  }
  if (key === 'embarquement') {
    const Lq = A.queues.board.path.L, Tq = Math.max(60, Dur - 75);
    if (tau < 14) { st(11, seatZ(), -Math.PI / 2, 'sit'); o.sit = true; o.sub = 'Entend l’appel à l’embarquement'; o.q = { key: 'board', d: -0.95, show: true }; return o; }
    const w0 = walkSeg(tau, 14, P_BQ0(), 1.2);
    if (!w0.done) { Object.assign(o, { x: w0.x, z: w0.z, yaw: w0.yaw, state: 'walk' }); o.sub = 'Se met dans la file d’embarquement'; o.q = { key: 'board', d: 0, show: true }; return o; }
    const t1 = 14 + w0.dur;
    if (tau < Tq) { const q = queueDist(tau - t1, Tq - t1, Lq), a = A.queues.board.path.at(q.d); st(a.x, a.z, a.yaw, q.moving ? 'walk' : 'idle'); o.item = 'pass'; o.q = { key: 'board', d: q.d, moving: q.moving, show: true }; o.sub = 'Attend son tour, carte d’embarquement en main'; return o; }
    const u = tau - Tq; o.q = { key: 'board', d: Lq, show: true };
    if (u < 20) { st(23.6, -50.6, yawTo(1, 0.6), 'show'); o.item = 'pass'; o.sub = 'Montre sa carte d’embarquement'; return o; }
    const w = walkSeg(tau, Tq + 20, [[23.6, -50.6], [25.2, -50.0], [A.doorX - 0.4, -50.0]], 1.1);
    if (!w.done) { Object.assign(o, { x: w.x, z: w.z, yaw: w.yaw, state: 'walk' }); o.sub = 'Prend la passerelle'; return o; }
    o.vis = false; o.sub = 'Est monté dans l’avion'; return o;
  }
  o.vis = false; o.sub = '';
  return o;
}
/* petits gestes pendant les attentes : téléphone, regarder autour, s'étirer, boire un café */
function fidget(ms, tau, key) {
  if (!ms.vis || ms.calm) return;
  if (ms.state === 'sit' && key === 'porte') {
    const c = tau % 75;
    if (c < 16) { ms.state = 'sitPhone'; ms.item = 'phone'; }
    else if (c > 30 && c < 34) ms.state = 'sitStretch';
    else if (c > 46 && c < 58) { ms.state = 'sitDrink'; ms.item = 'coffee'; }
    else if (c > 62 && c < 68) ms.yawOff = 0.45;
    return;
  }
  if (ms.state === 'idle' || ms.state === 'standPull') {
    const c = (tau + 7) % 34;
    if (c < 4) ms.yawOff = 0.55;
    else if (c > 10 && c < 14) ms.yawOff = -0.55;
    else if (ms.state === 'idle' && !ms.item && c > 18 && c < 28) { ms.state = 'phone'; ms.item = 'phone'; }
    else if (ms.state === 'idle' && ms.item === 'pass' && c > 18 && c < 22) ms.state = 'show';
  }
}
/* l'avion : repoussage, roulage, décollage */
function planeScript(key, tau, Dur) {
  const C = A.C, res = { x: C.x, y: C.y, z: C.z, yaw: Math.PI / 2, pitch: 0, bridge: 0, tug: false, door: true, gear: true };
  // ---------- l'arrivée ----------
  if (key === 'approche') {
    const s = Math.max(0, Dur - tau), h = s > 6 ? 3.77 * s : 22.6 * Math.pow(s / 6, 1.6);
    Object.assign(res, { x: 300, z: ZTD + VAPP * s, y: C.y + h, yaw: 0, pitch: s > 6 ? 0.045 : 0.045 + 0.05 * (1 - s / 6), bridge: 2.4, door: false });
    return res;
  }
  if (key === 'atterrissage' || key === 'roulage_arr') {
    const t = key === 'atterrissage' ? tau : 60 + tau, P = arrPath(), d = arrDist(t), a = P.at(d), b1 = P.at(Math.max(0, d - 14)), b2 = P.at(Math.min(P.L, d + 14));
    Object.assign(res, { x: a.x, z: a.z, yaw: d >= P.L - 1 ? Math.PI / 2 : yawTo(b2.x - b1.x, b2.z - b1.z), bridge: 2.4, door: false });
    if (key === 'atterrissage') { res.pitch = tau < 4 ? 0.095 * (1 - tau / 4) : 0; res.smoke = tau; }
    if (key === 'roulage_arr') res.bridge = tau < 200 ? 2.4 : 2.4 * (1 - ease((tau - 200) / 60));
    return res;
  }
  if (ARR_ALL.includes(key)) return res;
  if (key !== 'roulage' && key !== 'decollage' && key !== 'vol') return res;
  if (key === 'roulage') {
    res.bridge = ease(tau / 90) * 2.4; res.door = tau < 60;
    const xb = C.x + 48, zt = -480;
    const s1 = 240, s2 = 420, s3 = 440, d3 = Math.abs(C.z - zt) / 8, s4 = s3 + d3, s5 = s4 + 15, d5 = (300 - xb) / 8, s6 = s5 + d5, s7 = s6 + 15;
    if (tau < s1) return res;
    if (tau < s2) { res.x = C.x + 48 * ease((tau - s1) / (s2 - s1)); res.tug = true; return res; }
    res.x = xb;
    if (tau < s3) { res.yaw = Math.PI / 2 * (1 - ease((tau - s2) / 20)); return res; }
    res.yaw = 0;
    if (tau < s4) { res.z = C.z - (C.z - zt) * ((tau - s3) / d3); return res; }
    res.z = zt;
    if (tau < s5) { res.yaw = -Math.PI / 2 * ease((tau - s4) / 15); return res; }
    res.yaw = -Math.PI / 2;
    if (tau < s6) { res.x = xb + (300 - xb) * ((tau - s5) / d5); return res; }
    res.x = 300;
    res.yaw = -Math.PI / 2 - Math.PI / 2 * ease((tau - s6) / 15); return res;
  }
  res.x = 300; res.yaw = -Math.PI; res.bridge = 2.4; res.door = false;
  const t = key === 'vol' ? 400 : tau;
  if (t <= 40) { res.z = -480 + t * t; return res; }
  const c = t - 40;
  res.z = -480 + 1600 + 82 * c;
  res.y = C.y + (c < 15 ? 0.5 * 0.8 * c * c : 90 + 13 * (c - 15));
  res.pitch = Math.min(0.16, c * 0.03);
  res.gear = c < 7;
  return res;
}

/* ---------- mise à jour à chaque image ---------- */
MVA.planeObj = () => A && A.plane;
MVA.setInside = v => { if (A && A.plane) { A.plane.children[0].visible = !v; } };
MVA.update = function (dt, now, sched, info) {
  A.t += dt; A.sched = sched;
  let key = 'avant', tau = 0, Dur = 1;
  if (sched) {
    const st = sched.steps; let i = -1;
    for (let k = 0; k < st.length; k++) if (now >= st[k].t) i = k;
    if (i >= 0) { key = st[i].key; tau = (now - st[i].t) / 1000; Dur = ((st[i + 1] ? st[i + 1].t : st[i].t + 600000) - st[i].t) / 1000; }
    if (info && info.forceKey) key = info.forceKey;
    if (key === 'decollage' && info && info.hold) tau = info.holdTau;
  }
  A.stepKey = key; A.arrMode = ARR_ALL.includes(key); A.exitTau = info && info.exitTau;
  if (now - A.lastBoard > 20000 || A.lastKey !== key) { A.lastBoard = now; A.lastKey = key; A.boardRows = boardRows(); redraw(A.boardTex); redraw(A.gateTex); redraw(A.deskTex); redraw(A.beltTex); redraw(A.welTex); redraw(A.greetTex); }
  const ms = meScript(key, tau, Dur), me = A.me;
  fidget(ms, tau, key);
  me.root.visible = ms.vis;
  me.root.position.set(ms.x, 0, ms.z);
  let dy = ((ms.yaw + (ms.yawOff || 0) - me.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; me.root.rotation.y += dy * Math.min(1, dt * (ms.yawOff ? 3 : 8));
  me.state = ms.state; me.speed = ms.state === 'pull' ? 1.2 : 1.25; me.seatY = 0.45;
  if (me.itemKind !== ms.item) { MVP.hold(me, ms.item); me.itemKind = ms.item; }
  // valise
  if (ms.suit === 'with' && ms.vis) { if (!me.suitcase) MVP.attachSuitcase(me, A.myCase); }
  else { if (me.suitcase) { MVP.detachSuitcase(me); A.scene.add(A.myCase); } A.myCase.visible = ms.suit === 'belt'; if (ms.suitPos) { A.myCase.position.set(ms.suitPos[0], ms.suitPos[1], ms.suitPos[2]); A.myCase.rotation.set((ms.flat != null ? ms.flat : ms.suitPos[1] > 0.3) ? -Math.PI / 2 : 0, ms.suitYaw || 0, 0); } }
  if (ms.suit === 'with' && !ms.vis) A.myCase.visible = false; else if (ms.suit === 'with') A.myCase.visible = true;
  // sac à dos
  if (me.bag) me.bag.visible = ms.bag === 'on';
  A.bagLoose.visible = ms.bag === 'belt'; if (ms.bagPos) A.bagLoose.position.set(ms.bagPos[0], ms.bagPos[1], ms.bagPos[2]);
  A.trayOnTable.visible = !!ms.tray;
  me.update(dt);
  // taxi
  A.taxi.visible = ms.taxi != null && ms.taxi < 80; if (ms.taxi != null) A.taxi.position.set(ms.taxi, 0, 38.5);
  A.taxi2.visible = ms.taxi2 != null && ms.taxi2 < -70; if (ms.taxi2 != null) A.taxi2.position.set(-35.2, 0, ms.taxi2);
  // valises sur les tapis à bagages
  const sb = sched && sched.steps.find(s => s.key === 'bagages'), tB = sb ? (now - sb.t) / 1000 : -1, beltOn = sb && ['bagages', 'sortie', 'fin'].includes(key);
  A.belt1.forEach((b, i) => { const tE = 90 + i * 17, tR = tE + 150 + (i * 53) % 230, vis = beltOn && tB >= tE && tB < tR; b.visible = vis; if (!vis) return; const p = stadPos(C1, S_IN + BELT_V * (tB - tE)); b.position.set(p.x, 0.57, p.z); b.rotation.set(-Math.PI / 2, p.yaw, 0); });
  A.belt2.forEach((b, i) => { const p = stadPos(C2, i * 4.9 + BELT_V * (now / 1000)); b.position.set(p.x, 0.57, p.z); b.rotation.set(-Math.PI / 2, p.yaw, 0); });
  // files d'attente
  const q = ms.q || {};
  placeQueue('checkin', q.key === 'checkin' ? q.d : key === 'avant' ? 0 : A.queues.checkin.path.L, q.key === 'checkin' && q.moving, dt, true);
  placeQueue('secu', q.key === 'secu' ? q.d : key === 'avant' || key === 'arrivee' || key === 'enregistrement' ? 0 : A.queues.secu.path.L + 2, q.key === 'secu' && q.moving, dt, true);
  placeQueue('board', q.key === 'board' ? q.d : -1, q.key === 'board' && q.moving, dt, key === 'embarquement');
  stepWalkers(dt);
  // portes automatiques
  A.doors.forEach((pair, i) => { const dx = me.root.position.x - (i ? 6 : -6), dz = me.root.position.z - 30, open = ms.vis && Math.hypot(dx, dz) < 4 ? 1 : 0; pair.forEach(d => { d.o = (d.o || 0) + (open - (d.o || 0)) * Math.min(1, dt * 4); d.m.position.x = d.x0 + d.k * 1.35 * d.o; }); });
  A.archLights.forEach((l, i) => { l.material.color.setHex(i === 0 && ms.arch ? 0xffc861 : 0x46d39a); });
  { const open = ms.vis && Math.hypot(me.root.position.x + 26, me.root.position.z + 100) < 4 ? 1 : 0; A.doors2.forEach(d => { d.o = (d.o || 0) + (open - (d.o || 0)) * Math.min(1, dt * 4); d.m.position.z = d.z0 + d.k * 1.35 * d.o; }); }
  // avion
  const ps = planeScript(key, tau, Dur);
  A.plane.position.set(ps.x, ps.y, ps.z); A.plane.rotation.set(0, ps.yaw, 0); A.plane.rotateX(ps.pitch);
  A.bridge.position.x = -ps.bridge;
  A.tug.visible = ps.tug; if (ps.tug) { A.tug.position.set(ps.x + A.g.zN - 3, A.groundY, ps.z); }
  A.gear.visible = ps.gear !== false;
  // fumée des pneus au toucher des roues
  A.smoke.forEach((m, i) => {
    const k = i >> 1, sd = i & 1 ? 1 : -1, age = ps.smoke != null ? ps.smoke - k * 0.18 : -1;
    m.visible = age > 0 && age < 2.6; if (!m.visible) return;
    m.position.set(300 + sd * A.mainX, A.groundY + 0.4 + age * 0.5, ZTD - 72 * k * 0.18 - age * 4);
    m.scale.setScalar(0.5 + age * 1.6); m.material.opacity = 0.65 * (1 - age / 2.6);
  });
  // soleil local
  const sun = A.ctx.sunLocal(now, A.arrMode), k = A.ctx.skyColors(sun.y);
  A.sun.position.copy(sun).multiplyScalar(500); A.sun.intensity = 0.9 * clamp((sun.y + 0.04) / 0.14, 0, 1);
  A.hemi.intensity = 0.2 + 0.4 * k.day; A.amb.intensity = 0.38 + 0.12 * k.night;
  const C = A.ctx.C;
  A.sky.material.uniforms.top.value.copy(C.t); A.sky.material.uniforms.hor.value.copy(C.h); A.sky.material.uniforms.sunDir.value.copy(sun);
  A.scene.background = C.h; A.scene.fog.color.copy(C.h);
  A.plane.traverse(o => { if (o.isMesh && o.material && o.material.emissiveMap) o.material.emissiveIntensity = (1 - k.day) * 0.9; });
  // ce que la caméra suit
  const followPlane = (info && info.followPlane) || key === 'cabine' || key === 'roulage' || key === 'decollage' || key === 'vol' || (key === 'embarquement' && !ms.vis) || ARR_AIR.includes(key) || (key === 'debarquement' && !ms.vis);
  const target = followPlane ? new T.Vector3(ps.x, ps.y + 2, ps.z) : new T.Vector3(ms.x, ms.sit ? 1.0 : 1.25, ms.z);
  const labels = [];
  if (ms.vis && !(info && info.followPlane)) labels.push({ key: 'ap_me', text: (A.ctx.cfg.perso.name || 'Moi') + (A.ctx.cfg.seatLabel ? ' · ' + A.ctx.cfg.seatLabel : ''), pos: new T.Vector3(ms.x, me.headY + 0.45, ms.z), cls: 'me' });
  if (followPlane) labels.push({ key: 'ap_plane', text: 'Ton avion' + ((A.ctx.cfg.flightNo || A.ctx.cfg.seatLabel) ? ' · ' + (A.ctx.cfg.flightNo || A.ctx.cfg.seatLabel) : ''), pos: new T.Vector3(ps.x, ps.y + 9, ps.z), cls: 'me' });
  const subs = { cabine: 'À bord · s’installe' + (A.ctx.cfg.seatLabel ? ' à la place ' + A.ctx.cfg.seatLabel : ' à sa place'), roulage: tau < 240 ? 'Portes fermées · la passerelle se retire' : tau < 420 ? 'L’avion est repoussé' : 'L’avion roule vers la piste', decollage: info && info.waiting ? 'En attente de décollage au bout de la piste' : tau < 40 ? 'Accélère sur la piste' : 'Décolle !', vol: 'En vol',
    approche: Dur - tau > 60 ? 'Approche finale · train sorti, aligné sur la piste' : Dur - tau > 8 ? 'Descend vers la piste · ' + Math.round(Math.max(0, Dur - tau) * 3.77) + ' m' : 'L’avion se cabre juste avant de toucher',
    atterrissage: tau < 3 ? 'Touché des roues !' : tau < 40 ? 'Freine sur la piste' : 'Quitte la piste', roulage_arr: tau < 190 ? 'Roule jusqu’à la porte' : 'Se gare · la passerelle arrive' };
  return { target, follow: followPlane ? 'plane' : 'me', key, tau, Dur, sub: ms.sub || subs[key] || '', labels, inside: !followPlane && ms.vis && ms.z < 29.8 && ms.z > -127.8 && ms.x < 25.8 && ms.x > -25.8, box: followPlane || !ms.vis ? null : ms.x < 25.8 && ms.x > -25.8 ? (ms.z < -70 ? [-25.4, 25.4, -127.4, -70.6] : ms.z < 29.8 ? [-25.4, 25.4, -69.4, 29.4] : null) : null, inBridge: ms.vis && ms.x > 26 };
};
})();
