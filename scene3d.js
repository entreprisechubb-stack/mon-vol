/* Mon Vol — vue 3D (three.js r128) : l'avion au-dessus de la Terre, la cabine, ton personnage, le hublot */
{
'use strict';
const MV = window.MV;
const $ = s => document.querySelector(s);
const rad = Math.PI / 180;
const R = 16000;              // rayon de la Terre dans la scène (l'avion est agrandi pour être bien visible)
const KM = R / 6371;          // unités de scène par km
const ALT_X = 5;              // altitude exagérée ×5
let T = null;
const st = { ready: false, loading: false, visible: false, mode: 'ext', cfg: null, pos: null, disp: null, track: [], trackDirty: true, dirtyCfg: true, err: false, geo: null };
let renderer, scene, camera, world, earth, earthTex, patch, cloudLayer, puffs, halo, sky, stars, sunLight, hemi, amb;
let plane = null, skin = null, cabin = null, me = null, meHead = null, myRing = null, lights = null, marker, routeLine, trackLine, apMarks = [];
let raf = 0, lastT = 0, lastTrack = 0, prevHdg = null, bank = 0, pitch = 0, lastPuff = null;
const orbit = { ext: { th: -2.5, ph: 0.25, d: 95 }, cabin: { th: 0, ph: 0.15, d: 1.6 }, globe: { th: 0, ph: 1.3, d: 2.35 * R }, win: { yaw: 0.15, pitch: -0.28, fov: 62 } };
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function loadScript(u) { return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => ko(new Error('Impossible de charger la 3D (' + u.split('/')[2] + ')')); document.head.appendChild(s); }); }
function showErr(e) {
  st.err = true; const box = $('#err3d');
  box.textContent = "La 3D n'a pas pu démarrer : " + (e && e.message ? e.message : e) + (navigator.onLine ? '' : " · Ouvre l'appli une fois avec internet pour l'enregistrer.");
  box.classList.add('show'); $('#load3d').style.display = 'none';
}
const latLon = (la, lo, r) => new T.Vector3(Math.cos(la * rad) * Math.cos(lo * rad) * r, Math.sin(la * rad) * r, -Math.cos(la * rad) * Math.sin(lo * rad) * r);

/* ---------- API pour l'appli ---------- */
window.MV3D = {
  show(on) {
    st.visible = on;
    if (on) { if (!st.ready && !st.loading) boot(); else if (st.ready && !raf) { lastT = performance.now(); raf = requestAnimationFrame(frame); } }
    else { cancelAnimationFrame(raf); raf = 0; }
  },
  setConfig(c) { st.cfg = c; st.dirtyCfg = true; },
  mode(m) { setMode(m); },
  update(p, track) { st.pos = p; st.track = track || []; st.trackDirty = true; }
};
st.cfg = MV.cfg(); st.pos = MV.S.pos; st.track = MV.trackPts();
document.querySelectorAll('#modes3d button').forEach(b => b.onclick = () => setMode(b.dataset.m));
const HINTS = { ext: "Glisse pour tourner autour de l'avion · pince pour zoomer", cabin: 'Ta place · glisse pour tourner autour de toi', window: 'Par le hublot · glisse pour regarder dehors', globe: 'La Terre en ce moment · jour et nuit réels' };
function setMode(m) {
  st.mode = m;
  document.querySelectorAll('#modes3d button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  $('#hint3d').textContent = HINTS[m];
  if (st.ready) applyMode();
}

async function boot() {
  st.loading = true;
  try {
    if (!window.THREE) await loadScript(MV.URLS.three);
    T = window.THREE;
    build();
    st.ready = true; $('#load3d').style.display = 'none';
    if (MV.WORLD.feats.length) paintEarth(); else MV.WORLD.listeners.push(() => { if (st.ready) { paintEarth(); lastPuff = null; } });
    setMode(st.mode);
    if (st.visible) { lastT = performance.now(); raf = requestAnimationFrame(frame); }
  } catch (e) { showErr(e); }
  st.loading = false;
}

/* ---------- textures dessinées dans l'appli (aucune image à télécharger) ---------- */
const LAND_STOPS = [[90, '#f3f6f8'], [74, '#dfe6e4'], [66, '#8f9c7c'], [56, '#4c7445'], [46, '#668d4e'], [37, '#a99a63'], [28, '#cdb077'], [18, '#b3a565'], [9, '#4e8b3d'], [0, '#3f7d35'], [-9, '#4f8a3d'], [-19, '#9d9a5e'], [-27, '#c4a66d'], [-36, '#8c9a5b'], [-46, '#6b8d55'], [-56, '#7d8b72'], [-63, '#e7edef'], [-90, '#f6f8fa']];
function paintLand(ctx, W, H, proj, seed) {
  const path = d3.geoPath(proj, ctx), feats = MV.WORLD.feats, fc = MV.WORLD.fc;
  const yOf = la => proj([0, la])[1];
  const sea = ctx.createLinearGradient(0, yOf(90), 0, yOf(-90));
  sea.addColorStop(0, '#2c5f80'); sea.addColorStop(0.25, '#124a73'); sea.addColorStop(0.5, '#0d3f66'); sea.addColorStop(0.75, '#124a73'); sea.addColorStop(1, '#2c5f80');
  ctx.fillStyle = sea; ctx.fillRect(0, 0, W, H);
  if (!feats.length) return;
  ctx.lineJoin = 'round';
  ctx.beginPath(); path(fc); ctx.strokeStyle = 'rgba(70,170,200,.35)'; ctx.lineWidth = Math.max(4, W / 600); ctx.stroke();
  const land = ctx.createLinearGradient(0, yOf(90), 0, yOf(-90));
  LAND_STOPS.forEach(s => land.addColorStop((90 - s[0]) / 180, s[1]));
  ctx.beginPath(); path(fc); ctx.fillStyle = land; ctx.fill();
  ctx.save(); ctx.beginPath(); path(fc); ctx.clip();
  const r = rng(seed), n = Math.round(W * H / 2600);
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, s = 2 + r() * W / 260;
    ctx.fillStyle = r() < 0.5 ? `rgba(30,60,25,${0.05 + r() * 0.08})` : `rgba(240,225,180,${0.04 + r() * 0.07})`;
    ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); feats.forEach(f => path(f)); ctx.strokeStyle = 'rgba(70,55,30,.32)'; ctx.lineWidth = Math.max(1, W / 2400); ctx.stroke();
}
/* images satellite NASA (les mêmes que la carte, gardées hors-ligne) */
function loadImg(u) {
  return new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 15000); i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); }; i.src = u; });
}
async function satInto(ctx, W, H, z, laTop, laBot, loL, loR) {
  if (!MV.URLS.sat || MV.inFrame) return 0;
  const n = 2 ** z, X0 = MV.mx(loL) * n, X1 = MV.mx(loR) * n;
  const jT = Math.max(0, Math.floor(MV.my(Math.min(85.05, laTop)) * n)), jB = Math.min(n - 1, Math.floor(MV.my(Math.max(-85.05, laBot)) * n));
  const iL = Math.floor(X0), iR = Math.floor(X1 - 1e-9), imgs = {}, jobs = [];
  for (let j = jT; j <= jB; j++) for (let i = iL; i <= iR; i++) {
    const key = (((i % n) + n) % n) + '/' + j;
    if (!(key in imgs)) { imgs[key] = null; jobs.push(loadImg(MV.URLS.sat(z, ((i % n) + n) % n, j)).then(im => { imgs[key] = im; })); }
  }
  await Promise.all(jobs);
  let got = 0; for (const k in imgs) if (imgs[k]) got++;
  if (!got) return 0;
  const dw = W / (X1 - X0);
  for (let y = 0; y < H; y++) {
    const la = laTop - (y + 0.5) / H * (laTop - laBot); if (Math.abs(la) > 85.05) continue;
    const Ym = MV.my(la) * n * 256, j = Math.floor(Ym / 256), sy = Math.min(255, Math.max(0, Math.floor(Ym - j * 256)));
    for (let i = iL; i <= iR; i++) { const im = imgs[(((i % n) + n) % n) + '/' + j]; if (im) ctx.drawImage(im, 0, sy, 256, 1, (i - X0) * dw, y, dw + 0.6, 1); }
  }
  return got / jobs.length;
}
async function satLayer(target, W, H, levels, laTop, laBot, loL, loR) {
  const tmp = document.createElement('canvas'); tmp.width = W; tmp.height = H;
  const ctx = tmp.getContext('2d'); ctx.drawImage(target, 0, 0);
  let any = 0;
  for (const z of levels) any += await satInto(ctx, W, H, z, laTop, laBot, loL, loR);
  if (!any) return false;
  try { ctx.getImageData(0, 0, 1, 1); } catch (e) { return false; }   // image non autorisée : on garde la carte dessinée
  target.getContext('2d').drawImage(tmp, 0, 0);
  return true;
}
function paintEarth() {
  const W = renderer.capabilities.maxTextureSize >= 4096 ? 4096 : 2048, H = W / 2;
  const c = earthTex.image; c.width = W; c.height = H;
  paintLand(c.getContext('2d'), W, H, d3.geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2]), 3);
  earthTex.needsUpdate = true;
  updatePatch(true);
  satLayer(c, W, H, [W >= 4096 ? 4 : 3], 90, -90, -180, 180).then(ok => { if (ok) { earthTex.needsUpdate = true; st.sat = true; } }).catch(() => {});
}
function updatePatch(force) {
  const p = st.disp; if (!p || !MV.WORLD.feats.length) return;
  if (!force && patch.userData.la != null && MV.hav(p.lat, p.lon, patch.userData.la, patch.userData.lo) < 280) return;
  const Dl = 6, la0 = p.lat, lo0 = p.lon;
  const laMax = Math.min(88, la0 + Dl), laMin = Math.max(-88, la0 - Dl), dLo = Dl / Math.max(0.35, Math.cos(la0 * rad));
  const W = 2048, s = W / (2 * dLo), H = Math.max(64, Math.round(s * (laMax - laMin)));
  const c = patch.material.map.image; c.width = W; c.height = H;
  const proj = d3.geoEquirectangular().rotate([-lo0, 0]).center([0, (laMax + laMin) / 2]).scale(s * 180 / Math.PI).translate([W / 2, H / 2]);
  paintLand(c.getContext('2d'), W, H, proj, Math.round(la0 * 100 + lo0 * 10));
  patch.material.map.needsUpdate = true;
  const token = (st.patchToken = (st.patchToken || 0) + 1);
  satLayer(c, W, H, [5, 7], laMax, laMin, lo0 - dLo, lo0 + dLo).then(ok => { if (ok && token === st.patchToken) patch.material.map.needsUpdate = true; }).catch(() => {});
  patch.geometry.dispose();
  patch.geometry = new T.SphereGeometry(R + 0.6, 96, 96, (lo0 - dLo + 180) * rad, 2 * dLo * rad, (90 - laMax) * rad, (laMax - laMin) * rad);
  patch.userData = { la: la0, lo: lo0 };
  patch.visible = true;
  makePuffs(la0, lo0);
}
function cloudCanvas() {
  const W = 1024, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'), r = rng(11);
  for (let k = 0; k < 520; k++) {
    const lat = (r() - 0.5) * 150, band = Math.exp(-((Math.abs(lat) - 50) ** 2) / 300) + Math.exp(-(lat ** 2) / 80) * 0.8 + 0.25;
    if (r() > band) continue;
    const cx0 = r() * W, cy0 = (90 - lat) / 180 * H, n = 5 + r() * 12;
    for (let i = 0; i < n; i++) {
      const x = cx0 + (r() - 0.5) * 60, y = cy0 + (r() - 0.5) * 22, rr = 4 + r() * 22;
      [x, x - W, x + W].forEach(xx => { const g = ctx.createRadialGradient(xx, y, 0, xx, y, rr); g.addColorStop(0, `rgba(255,255,255,${0.25 + r() * 0.35})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(xx - rr, y - rr, rr * 2, rr * 2); });
    }
  }
  return c;
}
function puffCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d'), r = rng(5);
  for (let i = 0; i < 14; i++) {
    const x = 34 + r() * 60, y = 50 + r() * 34, rr = 16 + r() * 22, g = ctx.createRadialGradient(x, y - rr * 0.2, 0, x, y, rr);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.7, 'rgba(240,244,250,.6)'); g.addColorStop(1, 'rgba(230,236,245,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill();
  }
  return c;
}
let puffMat = null;
function makePuffs(la0, lo0) {
  if (puffs) { world.remove(puffs); }
  puffs = new T.Group(); world.add(puffs);
  const r = rng(Math.round((la0 + 90) * 7 + (lo0 + 180) * 13));
  const cover = 0.35 + r() * 0.5;
  for (let i = 0; i < 260 * cover; i++) {
    const la = la0 + (r() - 0.5) * 9, lo = lo0 + (r() - 0.5) * 9 / Math.max(0.35, Math.cos(la0 * rad));
    const sp = new T.Sprite(puffMat);
    sp.position.copy(latLon(la, lo, R + 45 + r() * 55));
    const sc = 120 + r() * 320; sp.scale.set(sc, sc * 0.62, 1);
    puffs.add(sp);
  }
  puffs.visible = st.mode !== 'globe';
}
function liveryCanvases(geo) {
  const W = 512, H = 2048, c = document.createElement('canvas'), e = document.createElement('canvas');
  c.width = e.width = W; c.height = e.height = H;
  const x = c.getContext('2d'), y = e.getContext('2d');
  x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, W, H);
  y.fillStyle = '#000'; y.fillRect(0, 0, W, H);
  x.fillStyle = '#d5dbe1'; x.fillRect(0, 0, W * 0.16, H); x.fillRect(W * 0.84, 0, W * 0.16, H);
  const vOf = z => H - (z - geo.zN) / (geo.zT - geo.zN) * H;      // v : 0 au nez (en bas du dessin)
  const uR = Math.acos(-geo.wy / geo.r) / (2 * Math.PI), uL = 1 - uR;
  const top = vOf(geo.zT - 3), bot = vOf(geo.zN + 2.2);
  [uR, uL].forEach(u => {
    const s = u < 0.5 ? -1 : 1;
    x.fillStyle = '#ff6a45'; x.fillRect(u * W + s * 14 - 4, top, 8, bot - top);
    x.fillStyle = '#17324d'; x.fillRect(u * W + s * 24 - 2, top, 4, bot - top);
    geo.rowsZ.forEach(z => {
      const v = vOf(z - 0.08), hw = 0.13 / (geo.zT - geo.zN) * H, hh = 0.18 / (2 * Math.PI * geo.r) * W;
      x.fillStyle = '#1b2733'; x.beginPath(); x.ellipse(u * W, v, hh, hw, 0, 0, 7); x.fill();
      y.fillStyle = '#ffcf7a'; y.beginPath(); y.ellipse(u * W, v, hh, hw, 0, 0, 7); y.fill();
    });
    x.fillStyle = '#1b2733'; x.beginPath(); x.ellipse((u < 0.5 ? 0.36 : 0.64) * W, vOf(geo.zN + 1.1 * geo.r), 14, 18, 0, 0, 7); x.fill();
  });
  return [c, e];
}

/* ---------- construction de la scène ---------- */
function build() {
  renderer = new T.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  $('#three').appendChild(renderer.domElement);
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(55, 1, 0.03, 500000);
  scene.fog = new T.Fog(0xa8d1f2, 400, 9000);

  sunLight = new T.DirectionalLight(0xfff6e8, 1.1); scene.add(sunLight); scene.add(sunLight.target);
  hemi = new T.HemisphereLight(0xcfe4ff, 0x30402c, 0.45); scene.add(hemi);
  amb = new T.AmbientLight(0xffffff, 0.12); scene.add(amb);

  sky = new T.Mesh(new T.SphereGeometry(1000, 32, 16), new T.ShaderMaterial({
    uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunDir: { value: new T.Vector3(0, 1, 0) }, sunCol: { value: new T.Color(1, 0.9, 0.7) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vDir; void main(){ vec3 d = normalize(vDir); float h = d.y; vec3 c = mix(hor, top, smoothstep(-0.02, 0.5, h)); c = mix(hor * 0.6, c, smoothstep(-0.3, 0.0, h)); float s = max(dot(d, normalize(sunDir)), 0.0); float vis = smoothstep(-0.12, 0.03, normalize(sunDir).y); c += sunCol * (pow(s, 1200.0) * 3.0 + pow(s, 14.0) * 0.22) * vis; gl_FragColor = vec4(c, 1.0); }',
    side: T.BackSide, depthWrite: false, depthTest: false, fog: false
  }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

  const sg = new T.BufferGeometry(), sp = [], r = rng(9);
  for (let i = 0; i < 2200; i++) { const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u); sp.push(q * Math.cos(a) * 300000, u * 300000, q * Math.sin(a) * 300000); }
  sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
  stars = new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false, depthWrite: false }));
  scene.add(stars);

  world = new T.Group(); scene.add(world);
  const ec = document.createElement('canvas'); ec.width = 2048; ec.height = 1024;
  earthTex = new T.CanvasTexture(ec); earthTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  paintLand(ec.getContext('2d'), 2048, 1024, d3.geoEquirectangular().scale(2048 / (2 * Math.PI)).translate([1024, 512]), 3);
  earth = new T.Mesh(new T.SphereGeometry(R, 128, 64), new T.MeshPhongMaterial({ map: earthTex, specular: 0x1a2a3a, shininess: 14 }));
  world.add(earth);
  const pc = document.createElement('canvas'); pc.width = pc.height = 16;
  const ptex = new T.CanvasTexture(pc); ptex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  patch = new T.Mesh(new T.SphereGeometry(R + 0.6, 4, 4, 0, 0.01, 1.5, 0.01), new T.MeshPhongMaterial({ map: ptex, specular: 0x1a2a3a, shininess: 14 }));
  patch.visible = false; patch.userData = {}; world.add(patch);
  cloudLayer = new T.Mesh(new T.SphereGeometry(R + 70, 96, 48), new T.MeshLambertMaterial({ map: new T.CanvasTexture(cloudCanvas()), transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }));
  world.add(cloudLayer);
  puffMat = new T.SpriteMaterial({ map: new T.CanvasTexture(puffCanvas()), transparent: true, depthWrite: false, opacity: 0.92 });
  halo = new T.Mesh(new T.SphereGeometry(R * 1.035, 64, 32), new T.ShaderMaterial({
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vN; void main(){ float i = pow(clamp(0.78 - dot(vN, vec3(0.0, 0.0, 1.0)), 0.0, 2.0), 4.0); gl_FragColor = vec4(0.35, 0.62, 1.0, 1.0) * i * 0.75; }',
    side: T.BackSide, blending: T.AdditiveBlending, transparent: false, depthWrite: false, depthTest: false, fog: false
  }));
  halo.renderOrder = -5; world.add(halo);

  routeLine = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({ color: 0xff6a45, dashSize: 260, gapSize: 180, fog: false }));
  trackLine = new T.Line(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffffff, fog: false }));
  world.add(routeLine); world.add(trackLine);

  marker = new T.Group();
  const cone = new T.Mesh(new T.ConeGeometry(R * 0.012, R * 0.04, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff6a45, fog: false }));
  const ring = new T.Mesh(new T.RingGeometry(R * 0.022, R * 0.026, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: T.DoubleSide, fog: false }));
  cone.position.y = R * 0.01; marker.add(cone); marker.add(ring); marker.userData.ring = ring;
  scene.add(marker);

  input();
}

/* ---------- l'avion, la cabine et ton personnage ---------- */
function geometryOf(L) {
  const r = L.r, k = r / 2, cabLen = L.rows * L.pitch;
  const zRow = i => -cabLen / 2 + (i - 0.5) * L.pitch - r * 0.3;
  const zF = zRow(1) - 1.2, zB = zRow(L.rows) + 1.0, b0 = zF - 0.5, b1 = zB + 0.5;
  const zN = b0 - 2.6 * r, zT = b1 + 3.5 * r;
  const yF = -0.38 * r, yC = yF + (r < 2.5 ? 2.15 : 2.45), wall = r - 0.15, wy = yF + 1.02;
  const letters = L.letters.split(''), sw = 0.47, aw = 0.5;
  const total = letters.length * sw + (L.groups.length - 1) * aw;
  const xs = []; let x = -total / 2 + sw / 2, idx = 0;
  L.groups.forEach((g, gi) => { for (let j = 0; j < g; j++) { xs.push(x); x += sw; idx++; } x += gi < L.groups.length - 1 ? aw : 0; });
  const rowsZ = []; for (let i = 1; i <= L.rows; i++) rowsZ.push(zRow(i));
  return { r, k, zRow, zF, zB, b0, b1, zN, zT, yF, yC, wall, wy, letters, xs, rowsZ, L };
}
function lam(color, glow) { const c = new T.Color(color); return new T.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(glow == null ? 0.28 : glow) }); }
function buildPlane() {
  if (plane) { scene.remove(plane); plane.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  const c = st.cfg; const g = geometryOf(c.layout); st.geo = g;
  const { r, k, zN, zT, b0, b1 } = g;
  plane = new T.Group(); scene.add(plane);

  // fuselage
  const pts = [], n = 110;
  for (let i = 0; i <= n; i++) {
    const z = zN + (zT - zN) * i / n; let rr;
    if (z < b0) { const t = (z - zN) / (b0 - zN); rr = r * Math.pow(Math.max(0, 1 - (1 - t) ** 2), 0.5); }
    else if (z > b1) { const t = (z - b1) / (zT - b1); rr = r * (1 - 0.86 * t ** 1.6); }
    else rr = r;
    pts.push(new T.Vector2(i === 0 || i === n ? 0.001 : rr, z));
  }
  const fg = new T.LatheGeometry(pts, 48); fg.rotateX(Math.PI / 2);
  const pa = fg.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    const z = pa.getZ(i);
    if (z > b1) { const t = (z - b1) / (zT - b1); pa.setY(i, pa.getY(i) + t ** 1.5 * r * 0.55); }
    if (z < b0) { const t = (z - zN) / (b0 - zN); pa.setY(i, pa.getY(i) - (1 - t) ** 2 * r * 0.15); }
  }
  fg.computeVertexNormals();
  const [lc, le] = liveryCanvases(g);
  skin = new T.Group();
  const fus = new T.Mesh(fg, new T.MeshPhongMaterial({ map: new T.CanvasTexture(lc), emissiveMap: new T.CanvasTexture(le), emissive: 0xffffff, emissiveIntensity: 0, shininess: 70, specular: 0x777777, side: T.DoubleSide }));
  skin.add(fus); skin.userData.fus = fus;

  // ailes
  const L = c.layout, zLEr = g.zRow(L.wing[0]) - 0.9, zTEr = g.zRow(L.wing[1]) + 0.6, span = 17 * k;
  const zLEt = zLEr + span * 0.5, zTEt = zLEt + 1.7 * k;
  const wingMat = new T.MeshPhongMaterial({ color: 0xd8dde3, shininess: 40, specular: 0x555555, side: T.DoubleSide });
  const poly = pts2 => { const s = new T.Shape(); s.moveTo(pts2[0][0], pts2[0][1]); pts2.slice(1).forEach(q => s.lineTo(q[0], q[1])); s.closePath(); return s; };
  const yW = -0.55 * r;
  [1, -1].forEach(sd => {
    const wingShape = poly([[sd * r * 0.6, -zLEr], [sd * span, -zLEt], [sd * span, -zTEt], [sd * r * 0.6, -zTEr]]);
    const wg = new T.ExtrudeGeometry(wingShape, { depth: 0.32 * k, bevelEnabled: false }); wg.rotateX(-Math.PI / 2); wg.translate(0, -0.16 * k, 0);
    const w = new T.Mesh(wg, wingMat); w.position.y = yW; w.rotation.z = sd * 0.085; skin.add(w);
    const wl = new T.Mesh(new T.BoxGeometry(0.12 * k, 1.6 * k, 1.3 * k), wingMat);
    wl.position.set(sd * span, yW + span * Math.tan(0.085) + 0.7 * k, zLEt + 0.9 * k); wl.rotation.z = -sd * 0.12; skin.add(wl);
    // moteur
    const ex = sd * 6.2 * k, ez = zLEr + (zLEt - zLEr) * (6.2 * k / span) - 1.7 * k, ey = yW + 6.2 * k * Math.tan(0.085) - 1.2 * k;
    const eng = new T.Mesh(new T.CylinderGeometry(0.85 * k, 0.68 * k, 3.6 * k, 28).rotateX(Math.PI / 2), new T.MeshPhongMaterial({ color: 0xeef1f4, shininess: 60 }));
    eng.position.set(ex, ey, ez); skin.add(eng);
    const fan = new T.Mesh(new T.CircleGeometry(0.78 * k, 28), new T.MeshBasicMaterial({ color: 0x1a1f26 })); fan.rotation.y = Math.PI; fan.position.set(ex, ey, ez - 1.81 * k); skin.add(fan);
    const lip = new T.Mesh(new T.TorusGeometry(0.82 * k, 0.07 * k, 8, 28), new T.MeshPhongMaterial({ color: 0xb9c1ca })); lip.position.set(ex, ey, ez - 1.8 * k); skin.add(lip);
    const py = new T.Mesh(new T.BoxGeometry(0.22 * k, 1.0 * k, 2.6 * k), wingMat); py.position.set(ex, ey + 0.85 * k, ez + 0.6 * k); skin.add(py);
    // stabilisateurs
    const hs = poly([[sd * 0.3 * r, -(zT - 6.6 * k)], [sd * 6.4 * k, -(zT - 2.7 * k)], [sd * 6.4 * k, -(zT - 1.5 * k)], [sd * 0.3 * r, -(zT - 3.3 * k)]]);
    const hg = new T.ExtrudeGeometry(hs, { depth: 0.2 * k, bevelEnabled: false }); hg.rotateX(-Math.PI / 2);
    const h = new T.Mesh(hg, wingMat); h.position.y = r * 0.42; h.rotation.z = sd * 0.1; skin.add(h);
  });
  // dérive aux couleurs corail
  const fin = new T.Shape(); fin.moveTo(zT - 8 * k, r * 0.75); fin.lineTo(zT - 0.8 * k, r * 0.75); fin.lineTo(zT + 0.4 * k, r * 0.8 + 6.2 * k); fin.lineTo(zT - 2.4 * k, r * 0.8 + 6.2 * k); fin.closePath();
  const fing = new T.ExtrudeGeometry(fin, { depth: 0.36 * k, bevelEnabled: false }); fing.rotateY(-Math.PI / 2); fing.translate(0.18 * k, 0, 0);
  skin.add(new T.Mesh(fing, new T.MeshPhongMaterial({ color: 0xff6a45, shininess: 50 })));
  [1, -1].forEach(sd => {
    const logo = new T.Mesh(new T.CircleGeometry(1.0 * k, 32), new T.MeshBasicMaterial({ color: 0xffffff }));
    logo.position.set(sd * 0.19 * k, r * 0.8 + 3.2 * k, zT - 2.6 * k); logo.rotation.y = sd * Math.PI / 2; skin.add(logo);
    const dot = new T.Mesh(new T.CircleGeometry(0.5 * k, 32), new T.MeshBasicMaterial({ color: 0x17324d }));
    dot.position.set(sd * 0.2 * k, r * 0.8 + 3.45 * k, zT - 2.45 * k); dot.rotation.y = sd * Math.PI / 2; skin.add(dot);
  });
  plane.add(skin);

  // feux de navigation
  lights = { nav: [], beacon: [], strobe: [] };
  const bulb = (col, x, y, z, list) => { const m = new T.Mesh(new T.SphereGeometry(0.16 * k, 10, 8), new T.MeshBasicMaterial({ color: col, fog: false })); m.position.set(x, y, z); skin.add(m); list.push(m); return m; };
  const tipY = yW + span * Math.tan(0.085);
  bulb(0xff2a2a, -span, tipY, zLEt + 0.3 * k, lights.nav); bulb(0x22ff66, span, tipY, zLEt + 0.3 * k, lights.nav);
  bulb(0xff2020, 0, r * 1.02, 0, lights.beacon); bulb(0xff2020, 0, -r * 1.02, -2, lights.beacon);
  bulb(0xffffff, -span, tipY, zTEt, lights.strobe); bulb(0xffffff, span, tipY, zTEt, lights.strobe);

  buildCabin(g);
  applyMode();
}
function buildCabin(g) {
  const c = st.cfg, { r, yF, yC, wall, wy, zF, zB, xs, rowsZ, letters } = g;
  cabin = new T.Group(); plane.add(cabin);
  const len = zB - zF, zc = (zF + zB) / 2;
  const ww = 0.25, wh = 0.36, rr = 0.1;
  const rrect = (p, cx, cy, w, h, q) => { p.moveTo(cx - w / 2 + q, cy - h / 2); p.lineTo(cx + w / 2 - q, cy - h / 2); p.quadraticCurveTo(cx + w / 2, cy - h / 2, cx + w / 2, cy - h / 2 + q); p.lineTo(cx + w / 2, cy + h / 2 - q); p.quadraticCurveTo(cx + w / 2, cy + h / 2, cx + w / 2 - q, cy + h / 2); p.lineTo(cx - w / 2 + q, cy + h / 2); p.quadraticCurveTo(cx - w / 2, cy + h / 2, cx - w / 2, cy + h / 2 - q); p.lineTo(cx - w / 2, cy - h / 2 + q); p.quadraticCurveTo(cx - w / 2, cy - h / 2, cx - w / 2 + q, cy - h / 2); };
  // parois avec hublots (de vrais trous : on voit dehors)
  const ws = new T.Shape(); ws.moveTo(zF, yF); ws.lineTo(zB, yF); ws.lineTo(zB, yC); ws.lineTo(zF, yC); ws.closePath();
  rowsZ.forEach(z => { const h = new T.Path(); rrect(h, z - 0.08, wy, ww, wh, rr); ws.holes.push(h); });
  const wallMat = new T.MeshLambertMaterial({ color: 0xebe7df, emissive: 0x4a4740, side: T.DoubleSide });
  [1, -1].forEach(sd => { const m = new T.Mesh(new T.ShapeGeometry(ws, 4).rotateY(-Math.PI / 2), wallMat); m.position.x = sd * wall; cabin.add(m); });
  // cadres de hublots
  const fs = new T.Shape(); rrect(fs, 0, 0, ww + 0.13, wh + 0.13, rr + 0.05); const fh = new T.Path(); rrect(fh, 0, 0, ww, wh, rr); fs.holes.push(fh);
  const frames = new T.InstancedMesh(new T.ShapeGeometry(fs, 4).rotateY(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0xf7f5f0, emissive: 0x55534d, side: T.DoubleSide }), rowsZ.length * 2);
  const M = new T.Matrix4(); let fi = 0;
  rowsZ.forEach(z => [1, -1].forEach(sd => { M.makeTranslation(sd * (wall - 0.015), wy, z - 0.08); frames.setMatrixAt(fi++, M); }));
  frames.frustumCulled = false; cabin.add(frames);
  // sol, plafond, coffres, cloisons
  const floor = new T.Mesh(new T.PlaneGeometry(wall * 2, len).rotateX(-Math.PI / 2), lam(0x34465c, 0.3)); floor.position.set(0, yF, zc); cabin.add(floor);
  const ceil = new T.Mesh(new T.PlaneGeometry(wall * 2, len).rotateX(Math.PI / 2), lam(0xf3f1eb, 0.45)); ceil.position.set(0, yC, zc); cabin.add(ceil);
  const strip = new T.Mesh(new T.PlaneGeometry(0.25, len - 1).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xfff4dc })); strip.position.set(0, yC - 0.01, zc); cabin.add(strip);
  [1, -1].forEach(sd => { const b = new T.Mesh(new T.BoxGeometry(0.72, 0.48, len - 0.4), lam(0xf0eee8, 0.4)); b.position.set(sd * (wall - 0.36), yC - 0.26, zc); cabin.add(b); });
  [[zF, 0], [zB, Math.PI]].forEach(([z, ry]) => { const m = new T.Mesh(new T.PlaneGeometry(wall * 2, yC - yF), lam(0xd9d4c9, 0.4)); m.material.side = T.DoubleSide; m.position.set(0, (yF + yC) / 2, z); m.rotation.y = ry; cabin.add(m); });

  // sièges
  const nS = rowsZ.length * letters.length;
  const cush = new T.InstancedMesh(new T.BoxGeometry(0.44, 0.12, 0.46), lam(0xffffff, 0.22), nS);
  const back = new T.InstancedMesh(new T.BoxGeometry(0.44, 0.74, 0.1), lam(0xffffff, 0.22), nS);
  const head = new T.InstancedMesh(new T.BoxGeometry(0.3, 0.16, 0.11), lam(0xf4f4f0, 0.35), nS);
  const fabric = new T.Color(0x2b4a6e), mine = new T.Color(0xff6a45), col = new T.Color();
  const mySeat = /^(\d+)([A-Z])$/.exec(c.seat), myRow = +mySeat[1], myL = letters.indexOf(mySeat[2]);
  const groupOf = li => { let acc = 0; for (let gi = 0; gi < g.L.groups.length; gi++) { acc += g.L.groups[gi]; if (li < acc) return gi; } return 0; };
  const myGroup = groupOf(myL);
  const E = new T.Euler(), Q = new T.Quaternion(), P = new T.Vector3(), S1 = new T.Vector3(1, 1, 1);
  let si = 0;
  const rnd = rng(myRow * 31 + myL * 7 + 3), pax = [];
  rowsZ.forEach((z, ri) => letters.forEach((l, li) => {
    const x = xs[li], isMe = ri + 1 === myRow && li === myL;
    col.copy(isMe ? mine : fabric).offsetHSL(0, 0, isMe ? 0 : (rnd() - 0.5) * 0.04);
    M.makeTranslation(x, yF + 0.42, z - 0.02); cush.setMatrixAt(si, M); cush.setColorAt(si, col);
    E.set(0.12, 0, 0); Q.setFromEuler(E); P.set(x, yF + 0.84, z + 0.24); M.compose(P, Q, S1); back.setMatrixAt(si, M); back.setColorAt(si, col);
    P.set(x, yF + 1.12, z + 0.29); M.compose(P, Q, S1); head.setMatrixAt(si, M);
    si++;
    const free = ri + 1 === myRow && groupOf(li) === myGroup;
    if (!isMe && !free && rnd() < 0.62) pax.push([x, z]);
  }));
  [cush, back, head].forEach(o => { o.frustumCulled = false; cabin.add(o); });
  // autres passagers
  const PSK = [0xf2d3bd, 0xe2b08a, 0xc28859, 0x8a5838, 0x5a3825], PHR = [0x241912, 0x4a3020, 0x8c5528, 0xd8b064, 0xbdbdbd, 0x111111], PTP = [0x3d6fb0, 0x9a3b3b, 0x3d8a5a, 0xd9a43a, 0x6b4fa0, 0xe6e6e6, 0x2a2f36, 0x2a8c8c];
  const torso = new T.InstancedMesh(new T.CylinderGeometry(0.15, 0.18, 0.56, 12), lam(0xffffff, 0.22), pax.length);
  const legs = new T.InstancedMesh(new T.BoxGeometry(0.33, 0.14, 0.46), lam(0x2c333d, 0.22), pax.length);
  const heads = new T.InstancedMesh(new T.SphereGeometry(0.105, 14, 10), lam(0xffffff, 0.25), pax.length);
  const hair = new T.InstancedMesh(new T.SphereGeometry(0.112, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), lam(0xffffff, 0.2), pax.length);
  E.set(0.3, 0, 0); const Qh = new T.Quaternion().setFromEuler(E);
  pax.forEach(([x, z], i) => {
    M.makeTranslation(x, yF + 0.8, z + 0.02); torso.setMatrixAt(i, M); torso.setColorAt(i, col.setHex(PTP[Math.floor(rnd() * PTP.length)]));
    M.makeTranslation(x, yF + 0.53, z - 0.18); legs.setMatrixAt(i, M);
    M.makeTranslation(x, yF + 1.2, z + 0.05); heads.setMatrixAt(i, M); heads.setColorAt(i, col.setHex(PSK[Math.floor(rnd() * PSK.length)]));
    P.set(x, yF + 1.215, z + 0.06); M.compose(P, Qh, S1); hair.setMatrixAt(i, M); hair.setColorAt(i, col.setHex(PHR[Math.floor(rnd() * PHR.length)]));
  });
  if (pax.length) [torso, legs, heads, hair].forEach(o => { o.frustumCulled = false; cabin.add(o); });

  // toi
  const zr = g.zRow(myRow), xsMe = xs[myL];
  me = buildMe(c.perso, c.colors); me.position.set(xsMe, yF, zr); cabin.add(me);
  const side = xsMe < -0.01 ? -1 : xsMe > 0.01 ? 1 : -1;
  const winX = xs[side < 0 ? 0 : xs.length - 1];
  st.seat = { row: myRow, x: xsMe, z: zr, side, head: new T.Vector3(xsMe, yF + 1.27, zr + 0.04), eye: new T.Vector3(winX + side * 0.1, yF + 1.12, zr - 0.04), win: new T.Vector3(side * (Math.sqrt(Math.max(0, r * r - wy * wy)) + 0.04), wy, zr - 0.08), isWin: myL === 0 || myL === letters.length - 1 };
  myRing = new T.Mesh(new T.RingGeometry(0.2, 0.3, 32), new T.MeshBasicMaterial({ color: 0xff6a45, side: T.DoubleSide, fog: false }));
  myRing.position.copy(st.seat.win); myRing.rotation.y = side * Math.PI / 2; skin.add(myRing);
}
function buildMe(p, C) {
  const grp = new T.Group(), hd = new T.Group(), man = p.g === 'h';
  const skinC = C.SKIN[p.skin] || C.SKIN[0], hairC = C.HAIRC[p.hairC] || C.HAIRC[0], topC = C.TOPS[p.top] || C.TOPS[0], accC = C.TOPS[(p.top + 3) % C.TOPS.length];
  const sleeves = p.style && p.style !== 'tshirt';
  const mS = lam(skinC, 0.3), mH = lam(hairC, 0.2), mT = lam(topC, 0.25), mTd = lam(new T.Color(topC).multiplyScalar(0.72), 0.2), mP = lam(p.style === 'costume' ? topC : 0x2b3442, 0.22);
  const mK = new T.MeshBasicMaterial({ color: 0x151515 }), mA = lam(accC, 0.25), mW = lam(0xf4f4f4, 0.35);
  const add = (geo, mat, x, y, z, rx, ry, rz, parent) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); (parent || grp).add(m); return m; };
  const sh = man ? 0.235 : 0.21;
  // jambes, bras
  [-1, 1].forEach(s => {
    add(new T.CylinderGeometry(0.075, 0.07, 0.44, 12), mP, s * 0.09, 0.53, -0.18, Math.PI / 2);
    add(new T.CylinderGeometry(0.065, 0.055, 0.44, 12), mP, s * 0.09, 0.27, -0.4);
    add(new T.BoxGeometry(0.11, 0.08, 0.25), p.style === 'costume' ? lam(0x1a1a1a, 0.2) : lam(0xf2f2f2, 0.3), s * 0.09, 0.04, -0.46);
    add(new T.CylinderGeometry(man ? 0.058 : 0.05, man ? 0.05 : 0.045, 0.3, 10), mT, s * sh, 0.93, 0.05, 0, 0, s * 0.12);
    add(new T.CylinderGeometry(0.046, 0.04, 0.28, 10), sleeves ? mT : mS, s * (sh - 0.015), 0.79, -0.1, Math.PI / 2);
    add(new T.SphereGeometry(0.045, 10, 8), mS, s * (sh - 0.015), 0.79, -0.26);
  });
  // buste selon homme / femme
  const torso = add(new T.CylinderGeometry(man ? 0.18 : 0.155, man ? 0.19 : 0.18, 0.56, 16), mT, 0, 0.82, 0.03, 0.08);
  const shs = add(new T.SphereGeometry(0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mT, 0, 1.07, 0.05); shs.scale.set(man ? 1.25 : 1.05, 0.45, 0.8);
  add(new T.CylinderGeometry(0.048, 0.055, 0.1, 10), mS, 0, 1.14, 0.04);
  // tenue
  if (p.style === 'sweat') {
    const hood = add(new T.SphereGeometry(0.13, 16, 10), mTd, 0, 1.13, 0.15); hood.scale.set(1.15, 0.55, 0.7);
    [-1, 1].forEach(s => add(new T.CylinderGeometry(0.006, 0.006, 0.13, 6), mW, s * 0.035, 1.0, -0.165, 0.1));
  }
  if (p.style === 'chemise') {
    [-1, 1].forEach(s => add(new T.BoxGeometry(0.08, 0.045, 0.012), mW, s * 0.045, 1.115, -0.115, 0.2, 0, s * 0.55));
    for (let i = 0; i < 4; i++) add(new T.SphereGeometry(0.008, 6, 4), mTd, 0, 1.04 - i * 0.09, -0.147 - i * 0.004);
  }
  if (p.style === 'costume') {
    add(new T.BoxGeometry(0.08, 0.24, 0.012), mW, 0, 1.0, -0.15, 0.08);
    add(new T.BoxGeometry(0.035, 0.22, 0.014), lam(0xb3263a, 0.25), 0, 0.98, -0.157, 0.08);
    [-1, 1].forEach(s => add(new T.BoxGeometry(0.05, 0.2, 0.014), mTd, s * 0.055, 1.0, -0.153, 0.08, 0, -s * 0.25));
  }
  if (p.style === 'doudoune') {
    [0.66, 0.8, 0.94].forEach(y => { const t = add(new T.TorusGeometry(man ? 0.188 : 0.172, 0.022, 8, 24), mT, 0, y, 0.03 + (y - 0.82) * 0.08, Math.PI / 2 + 0.08); t.scale.set(1, 1, 1); });
    add(new T.CylinderGeometry(0.075, 0.085, 0.08, 16, 1, true), mT, 0, 1.14, 0.04).material.side = T.DoubleSide;
  }
  torso.userData.style = p.style;
  // tête
  grp.add(hd); hd.position.set(0, 1.27, 0.04);
  const h = add(new T.SphereGeometry(0.11, 24, 16), mS, 0, 0, 0, 0, 0, 0, hd); h.scale.set(1, 1.08, 1);
  [-1, 1].forEach(s => { add(new T.SphereGeometry(0.014, 8, 6), mK, s * 0.038, 0.015, -0.098, 0, 0, 0, hd); add(new T.SphereGeometry(0.022, 8, 6), mS, s * 0.108, 0.0, 0.005, 0, 0, 0, hd); });
  [-1, 1].forEach(s => add(new T.BoxGeometry(man ? 0.038 : 0.032, man ? 0.009 : 0.005, 0.008), lam(new T.Color(hairC).multiplyScalar(0.8), 0.1), s * 0.039, 0.045, -0.104, 0, 0, s * (man ? 0 : -0.15), hd));
  add(new T.SphereGeometry(0.018, 8, 6), mS, 0, -0.012, -0.108, 0, 0, 0, hd);
  const beardFull = p.beard === 'barbe';
  add(new T.TorusGeometry(0.03, 0.006, 6, 14, Math.PI), new T.MeshBasicMaterial({ color: 0x7a3b2e }), 0, -0.038, beardFull ? -0.123 : -0.103, 0, 0, Math.PI, hd);
  // barbe
  if (p.beard === 'courte') { const m = lam(hairC, 0.15); m.transparent = true; m.opacity = 0.5; add(new T.SphereGeometry(0.1125, 20, 10, Math.PI, Math.PI, 0.56 * Math.PI, 0.36 * Math.PI), m, 0, 0, 0, 0, 0, 0, hd).scale.set(1, 1.08, 1); }
  if (beardFull) add(new T.SphereGeometry(0.119, 20, 10, Math.PI, Math.PI, 0.55 * Math.PI, 0.4 * Math.PI), mH, 0, 0, 0, 0, 0, 0, hd).scale.set(1, 1.08, 1.02);
  if (p.beard === 'moustache' || p.beard === 'bouc' || beardFull) add(new T.SphereGeometry(0.028, 10, 6), mH, 0, -0.026, beardFull ? -0.121 : -0.106, 0, 0, 0, hd).scale.set(1.7, 0.45, 0.6);
  if (p.beard === 'bouc') add(new T.SphereGeometry(0.03, 10, 8), mH, 0, -0.088, -0.088, 0, 0, 0, hd).scale.set(1, 1.3, 0.7);
  // cheveux
  const cap = r0 => new T.SphereGeometry(r0, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const hairStyle = p.hair === 'rase' ? 'degrade' : p.hair;
  if (['court', 'long', 'queue', 'chignon', 'tresses', 'herisse'].includes(hairStyle)) add(cap(0.119), mH, 0, 0.01, 0.012, 0.3, 0, 0, hd);
  if (hairStyle === 'degrade' || hairStyle === 'crete') add(cap(0.1135), lam(hairC, 0.1), 0, 0.005, 0.01, 0.28, 0, 0, hd);
  if (hairStyle === 'long') add(new T.CylinderGeometry(0.115, 0.13, 0.3, 16, 1, false, -Math.PI / 2, Math.PI), mH, 0, -0.12, 0.02, 0, 0, 0, hd).material.side = T.DoubleSide;
  if (hairStyle === 'chignon') add(new T.SphereGeometry(0.055, 12, 10), mH, 0, 0.1, 0.09, 0, 0, 0, hd);
  if (hairStyle === 'queue') { add(new T.SphereGeometry(0.034, 10, 8), mA, 0, 0.03, 0.118, 0, 0, 0, hd); add(new T.CylinderGeometry(0.03, 0.012, 0.2, 10), mH, 0, -0.07, 0.14, 0.25, 0, 0, hd); }
  if (hairStyle === 'tresses') [-1, 1].forEach(s => { add(new T.CylinderGeometry(0.02, 0.016, 0.32, 8), mH, s * 0.075, -0.17, 0.05, 0.1, 0, 0, hd); add(new T.SphereGeometry(0.02, 8, 6), mA, s * 0.075, -0.34, 0.035, 0, 0, 0, hd); });
  if (hairStyle === 'herisse') { const up = new T.Vector3(0, 1, 0), rr = rng(8); for (let i = 0; i < 12; i++) { const a = rr() * Math.PI * 2, e = 0.75 + rr() * 0.7, d = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); const c = add(new T.ConeGeometry(0.02, 0.06, 6), mH, d.x * 0.12, d.y * 0.12 + 0.01, d.z * 0.12 + 0.01, 0, 0, 0, hd); c.quaternion.setFromUnitVectors(up, d); } }
  if (hairStyle === 'crete') add(new T.BoxGeometry(0.035, 0.07, 0.2), mH, 0, 0.115, 0.015, 0, 0, 0, hd);
  if (hairStyle === 'boucles') {
    const rr = rng(4);
    for (let i = 0; i < 34; i++) { const a = rr() * Math.PI * 2, e = 0.15 + rr() * 1.25, d = new T.Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); if (d.z < -0.35 && d.y < 0.75) continue; add(new T.SphereGeometry(0.042, 8, 6), mH, d.x * 0.112, d.y * 0.112 + 0.01, d.z * 0.112, 0, 0, 0, hd); }
  }
  if (hairStyle === 'afro') {
    add(new T.SphereGeometry(0.155, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mH, 0, 0.065, 0.045, 0, 0, 0, hd);
    [-1, 1].forEach(s => add(new T.SphereGeometry(0.075, 12, 10), mH, s * 0.098, -0.005, 0.045, 0, 0, 0, hd));
    add(new T.SphereGeometry(0.11, 14, 10), mH, 0, 0.0, 0.085, 0, 0, 0, hd);
  }
  // accessoires
  if (p.acc === 'casque') {
    add(new T.TorusGeometry(0.128, 0.013, 8, 24, Math.PI), lam(0x1d232b, 0.2), 0, 0.0, 0.0, 0, 0, 0, hd);
    [-1, 1].forEach(s => { add(new T.CylinderGeometry(0.048, 0.048, 0.04, 16), lam(0x1d232b, 0.2), s * 0.125, -0.01, 0, 0, 0, Math.PI / 2, hd); add(new T.CylinderGeometry(0.02, 0.02, 0.042, 12), mA, s * 0.127, -0.01, 0, 0, 0, Math.PI / 2, hd); });
  }
  if (p.acc === 'casquette') { add(new T.SphereGeometry(0.122, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mA, 0, 0.02, 0.01, 0.12, 0, 0, hd); add(new T.CylinderGeometry(0.105, 0.105, 0.012, 24, 1, false, Math.PI / 2, Math.PI), mA, 0, 0.035, -0.06, 0.12, 0, 0, hd); }
  if (p.acc === 'lunettes' || p.acc === 'solaires') {
    [-1, 1].forEach(s => { add(new T.TorusGeometry(0.028, 0.0055, 6, 18), mK, s * 0.04, 0.015, -0.112, 0, 0, 0, hd); if (p.acc === 'solaires') add(new T.CircleGeometry(0.028, 18), new T.MeshBasicMaterial({ color: 0x0d1014 }), s * 0.04, 0.015, -0.113, 0, Math.PI, 0, hd); });
    add(new T.BoxGeometry(0.024, 0.006, 0.006), mK, 0, 0.018, -0.114, 0, 0, 0, hd);
  }
  if (p.acc === 'bonnet') { add(new T.SphereGeometry(0.124, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mA, 0, 0.012, 0.01, 0.2, 0, 0, hd); add(new T.SphereGeometry(0.04, 10, 8), lam(0xf3f3f3, 0.3), 0, 0.135, 0.03, 0, 0, 0, hd); }
  if (p.acc === 'chapeau') { const hc = lam(new T.Color(accC).multiplyScalar(0.6), 0.2); add(new T.CylinderGeometry(0.2, 0.2, 0.012, 28), hc, 0, 0.075, 0.01, 0.12, 0, 0, hd); add(new T.CylinderGeometry(0.1, 0.118, 0.11, 24), hc, 0, 0.13, 0.02, 0.12, 0, 0, hd); add(new T.CylinderGeometry(0.119, 0.119, 0.025, 24, 1, true), mA, 0, 0.09, 0.012, 0.12, 0, 0, hd).material.side = T.DoubleSide; }
  if (p.acc === 'masque') add(new T.CylinderGeometry(0.119, 0.119, 0.045, 20, 1, true, Math.PI / 2, Math.PI), mA, 0, 0.06, 0, 0, 0, 0, hd).material.side = T.DoubleSide;
  meHead = hd;
  return grp;
}

/* ---------- route, trajet, aéroports ---------- */
function updateRoute() {
  const c = st.cfg; apMarks.forEach(m => world.remove(m)); apMarks = [];
  if (!c || !c.dep || !c.arr || c.dep === c.arr) { routeLine.visible = false; return; }
  const ip = d3.geoInterpolate([c.dep.lon, c.dep.lat], [c.arr.lon, c.arr.lat]), pts = [];
  for (let i = 0; i <= 160; i++) { const p = ip(i / 160); pts.push(latLon(p[1], p[0], R + 40)); }
  routeLine.geometry.dispose(); routeLine.geometry = new T.BufferGeometry().setFromPoints(pts); routeLine.computeLineDistances();
  [c.dep, c.arr].forEach(a => { const m = new T.Mesh(new T.SphereGeometry(R * 0.006, 16, 12), new T.MeshBasicMaterial({ color: 0xff6a45, fog: false })); m.position.copy(latLon(a.lat, a.lon, R + 20)); m.userData.code = a.code; world.add(m); apMarks.push(m); });
}
function updateTrack() {
  const tr = st.track || [];
  if (tr.length < 2) { trackLine.visible = false; return; }
  const step = Math.max(1, Math.floor(tr.length / 1500)), pts = [];
  for (let i = 0; i < tr.length; i += step) pts.push(latLon(tr[i][0], tr[i][1], R + 45));
  trackLine.geometry.dispose(); trackLine.geometry = new T.BufferGeometry().setFromPoints(pts);
  trackLine.visible = st.mode === 'globe';
}

/* ---------- modes de vue ---------- */
function applyMode() {
  if (!plane) return;
  const m = st.mode, inside = m === 'cabin' || m === 'window';
  skin.userData.fus.visible = !inside; myRing.visible = !inside; cabin.visible = inside; me.visible = m === 'cabin'; meHead.visible = true;
  marker.visible = m === 'globe'; halo.visible = m === 'globe'; sky.visible = m !== 'globe';
  if (puffs) puffs.visible = m !== 'globe';
  routeLine.visible = m === 'globe' && !!(st.cfg && st.cfg.dep && st.cfg.arr && st.cfg.dep !== st.cfg.arr);
  trackLine.visible = m === 'globe' && (st.track || []).length > 1;
  cloudLayer.material.opacity = m === 'globe' ? 0.8 : 0.45;
  camera.fov = m === 'window' ? orbit.win.fov : 55; camera.updateProjectionMatrix();
}
function sph(o) { return new T.Vector3(o.d * Math.cos(o.ph) * Math.sin(o.th), o.d * Math.sin(o.ph), o.d * Math.cos(o.ph) * Math.cos(o.th)); }
function placeCamera() {
  const m = st.mode;
  if (m === 'ext') { camera.up.set(0, 1, 0); camera.position.copy(sph(orbit.ext)); camera.lookAt(0, 0, 0); }
  else if (m === 'globe') { const tg = world.position; camera.up.set(0, 1, 0); camera.position.copy(sph(orbit.globe)).add(tg); camera.lookAt(tg); }
  else {
    const g = st.geo, s = st.seat; plane.updateMatrixWorld();
    const up = new T.Vector3(0, 1, 0).transformDirection(plane.matrixWorld);
    if (m === 'cabin') {
      const loc = sph(orbit.cabin).add(s.head);
      loc.x = Math.max(-g.wall + 0.12, Math.min(g.wall - 0.12, loc.x)); loc.y = Math.max(g.yF + 0.25, Math.min(g.yC - 0.08, loc.y)); loc.z = Math.max(g.zF + 0.15, Math.min(g.zB - 0.15, loc.z));
      camera.position.copy(plane.localToWorld(loc)); camera.up.copy(up); camera.lookAt(plane.localToWorld(s.head.clone()));
    } else {
      const w = orbit.win, sd = s.side, t0 = performance.now() / 1000;
      const dir = new T.Vector3(sd * Math.cos(w.pitch) * Math.cos(w.yaw), Math.sin(w.pitch), -Math.cos(w.pitch) * Math.sin(w.yaw));
      const eye = s.eye.clone(); eye.y += Math.sin(t0 * 1.7) * 0.004 + Math.sin(t0 * 3.1) * 0.002;
      camera.position.copy(plane.localToWorld(eye.clone())); camera.up.copy(up); camera.lookAt(plane.localToWorld(eye.add(dir)));
    }
  }
}
function input() {
  const el = renderer.domElement, pts = new Map(); let pinch = 0;
  const zoom = f => {
    const m = st.mode;
    if (m === 'ext') orbit.ext.d = Math.max(22 * st.geo.k, Math.min(2500, orbit.ext.d / f));
    else if (m === 'cabin') orbit.cabin.d = Math.max(0.55, Math.min(3.4, orbit.cabin.d / f));
    else if (m === 'globe') orbit.globe.d = Math.max(1.25 * R, Math.min(8 * R, orbit.globe.d / f));
    else { orbit.win.fov = Math.max(28, Math.min(80, orbit.win.fov / f)); camera.fov = orbit.win.fov; camera.updateProjectionMatrix(); }
  };
  el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
  el.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const p0 = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; return; }
    const dx = (e.clientX - p0[0]) * 0.006, dy = (e.clientY - p0[1]) * 0.006, m = st.mode;
    if (m === 'window') { const w = orbit.win, sd = st.seat.side; w.yaw = Math.max(-1.25, Math.min(1.25, w.yaw - dx * sd * 0.7)); w.pitch = Math.max(-1.1, Math.min(0.6, w.pitch + dy * 0.7)); }
    else { const o = orbit[m]; o.th -= dx; o.ph = Math.max(m === 'globe' ? -1.4 : -0.5, Math.min(1.45, o.ph + dy)); }
  });
  const up = e => { pts.delete(e.pointerId); pinch = 0; };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
}
function resetCabinOrbit() {
  const s = st.seat; if (!s) return;
  const d = new T.Vector3(-s.side * 1.2, 0.32, -0.95);
  orbit.cabin.d = d.length(); orbit.cabin.th = Math.atan2(d.x, d.z); orbit.cabin.ph = Math.asin(d.y / orbit.cabin.d);
  orbit.win.yaw = 0.12; orbit.win.pitch = -0.14;
  orbit.ext.th = s.side < 0 ? -2.3 : 2.3; orbit.ext.d = 42 * st.geo.k + 18;
}

/* ---------- soleil réel (jour / nuit) ---------- */
function sunLL(date) {
  const d = date / 864e5 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d;
  const Lm = (q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * rad, e = (23.439 - 0.00000036 * d) * rad;
  const dec = Math.asin(Math.sin(e) * Math.sin(Lm)), ra = Math.atan2(Math.cos(e) * Math.sin(Lm), Math.cos(Lm));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  let lon = (ra / rad / 15 - gmst) * 15; lon = ((lon % 360) + 540) % 360 - 180;
  return [dec / rad, lon];
}
const C = {};
function skyColors(sinEl) {
  if (!C.dT) Object.assign(C, { dT: new T.Color(0x2b66c9), dH: new T.Color(0xaed5f4), sT: new T.Color(0x2b3b72), sH: new T.Color(0xf39a62), nT: new T.Color(0x02040b), nH: new T.Color(0x0e1b3a), t: new T.Color(), h: new T.Color() });
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const day = sm(0.0, 0.22, sinEl), night = 1 - sm(-0.2, -0.02, sinEl), dusk = Math.max(0, 1 - day - night);
  C.t.setRGB(C.dT.r * day + C.sT.r * dusk + C.nT.r * night, C.dT.g * day + C.sT.g * dusk + C.nT.g * night, C.dT.b * day + C.sT.b * dusk + C.nT.b * night);
  C.h.setRGB(C.dH.r * day + C.sH.r * dusk + C.nH.r * night, C.dH.g * day + C.sH.g * dusk + C.nH.g * night, C.dH.b * day + C.sH.b * dusk + C.nH.b * night);
  return { day, night, dusk };
}

/* ---------- boucle d'animation ---------- */
function targetPos() {
  if (st.pos) return st.pos;
  const c = st.cfg; if (c && c.dep) { const h = c.arr && c.arr !== c.dep ? MV.hav && bearingTo(c.dep, c.arr) : 90; return { lat: c.dep.lat, lon: c.dep.lon, alt: 0, spd: 0, hdg: h || 90, vs: 0 }; }
  return { lat: 48.86, lon: 2.35, alt: 0, spd: 0, hdg: 90, vs: 0 };
}
function bearingTo(a, b) { const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad), x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad); return (Math.atan2(y, x) / rad + 360) % 360; }
const wrap = a => ((a % 360) + 540) % 360 - 180;
function frame(now) {
  raf = requestAnimationFrame(frame);
  try {
    const dt = Math.min(0.1, (now - lastT) / 1000 || 0.016); lastT = now;
    if (st.dirtyCfg && st.cfg) { st.dirtyCfg = false; buildPlane(); updateRoute(); resetCabinOrbit(); }
    if (!plane) return;
    const el = $('#three'), w = el.clientWidth, h = el.clientHeight;
    if (renderer.domElement.width !== Math.round(w * renderer.getPixelRatio()) || renderer.domElement.height !== Math.round(h * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }

    // position affichée qui glisse en douceur vers la vraie
    const tp = targetPos(), d = st.disp;
    if (!d || Math.abs(tp.lat - d.lat) > 1.5 || Math.abs(wrap(tp.lon - d.lon)) > 1.5) st.disp = { lat: tp.lat, lon: tp.lon, alt: tp.alt || 0, hdg: tp.hdg || 0 };
    else { const f = 1 - Math.exp(-dt * 2.5); d.lat += (tp.lat - d.lat) * f; d.lon = wrap(d.lon + wrap(tp.lon - d.lon) * f); d.alt += ((tp.alt || 0) - d.alt) * f; d.hdg = (d.hdg + wrap((tp.hdg || 0) - d.hdg) * f + 360) % 360; }
    const p = st.disp;
    const hU = 1.6 * st.geo.r + 0.6 + Math.max(0, p.alt) / 1000 * KM * ALT_X;

    // la Terre tourne sous l'avion (l'avion reste au centre de la scène)
    const U = latLon(p.lat, p.lon, 1), E = new T.Vector3(-Math.sin(p.lon * rad), 0, -Math.cos(p.lon * rad)), N = new T.Vector3().crossVectors(U, E);
    const F = N.clone().multiplyScalar(Math.cos(p.hdg * rad)).add(E.clone().multiplyScalar(Math.sin(p.hdg * rad)));
    const Rv = new T.Vector3().crossVectors(F, U), B = F.clone().negate();
    const M = new T.Matrix4().set(Rv.x, Rv.y, Rv.z, 0, U.x, U.y, U.z, 0, B.x, B.y, B.z, 0, 0, 0, 0, 1);
    world.quaternion.setFromRotationMatrix(M); world.position.set(0, -(R + hU), 0); world.updateMatrixWorld();
    updatePatch(false);
    if (st.trackDirty && now - lastTrack > 1500) { st.trackDirty = false; lastTrack = now; updateTrack(); }

    // attitude : cabré en montée, incliné en virage
    const spd = tp.spd || 0, vs = Math.max(-25, Math.min(25, tp.vs || 0));
    const tgtPitch = p.alt < 30 && spd < 70 ? 0 : Math.max(-0.12, Math.min(0.2, Math.atan2(vs, Math.max(60, spd)) + 0.04));
    let turn = 0; if (prevHdg != null) turn = wrap(p.hdg - prevHdg) / Math.max(dt, 0.001); prevHdg = p.hdg;
    const tgtBank = p.alt > 200 ? Math.max(-0.42, Math.min(0.42, turn * 0.14)) : 0;
    pitch += (tgtPitch - pitch) * (1 - Math.exp(-dt * 1.5)); bank += (tgtBank - bank) * (1 - Math.exp(-dt * 1.2));
    plane.rotation.set(pitch, 0, -bank);

    // soleil, ciel, lumières
    const [sLa, sLo] = sunLL(Date.now());
    const sun = latLon(sLa, sLo, 1).applyQuaternion(world.quaternion);
    sunLight.position.copy(sun).multiplyScalar(1000); sunLight.target.position.set(0, 0, 0);
    const sinEl = sun.y, k = skyColors(sinEl);
    sky.material.uniforms.top.value.copy(C.t); sky.material.uniforms.hor.value.copy(C.h); sky.material.uniforms.sunDir.value.copy(sun);
    sky.position.copy(camera.position);
    const globe = st.mode === 'globe';
    if (globe) { scene.background = C.black || (C.black = new T.Color(0x02040a)); scene.fog.near = 1e7; scene.fog.far = 2e7; sunLight.intensity = 1.5; hemi.intensity = 0.0; amb.intensity = 0.08; stars.material.opacity = 0.9; }
    else {
      scene.background = C.h; scene.fog.color.copy(C.h); const hz = Math.sqrt(2 * R * hU); scene.fog.near = Math.max(250, hz * 0.15); scene.fog.far = Math.max(1500, hz * 1.2);
      sunLight.intensity = 0.85 * Math.max(0, Math.min(1, (sinEl + 0.04) / 0.14)); hemi.intensity = 0.12 + 0.35 * k.day; amb.intensity = 0.05 + 0.08 * k.day + 0.2 * k.night + (st.mode === 'cabin' || st.mode === 'window' ? 0.25 : 0);
      hemi.color.copy(C.t).lerp(C.white || (C.white = new T.Color(0xffffff)), 0.5); stars.material.opacity = k.night * 0.9 + k.dusk * 0.25;
    }
    stars.position.copy(camera.position);
    if (puffMat) { const lv = Math.min(1, 0.22 + 0.78 * Math.max(k.day, globe ? 1 : 0) + 0.25 * k.dusk); puffMat.color.setRGB(lv, lv * (0.96 + 0.04 * k.day), lv * (1.02 - 0.06 * k.dusk)); }
    skin.userData.fus.material.emissiveIntensity = (1 - k.day) * 0.9;
    cloudLayer.rotation.y += dt * 0.00002;

    // feux
    const tt = now / 1000;
    lights.beacon.forEach(b => { b.visible = (tt % 1.2) < 0.15; });
    lights.strobe.forEach(s => { s.visible = (tt % 1.4) < 0.07 || ((tt % 1.4) > 0.16 && (tt % 1.4) < 0.21); });
    myRing.scale.setScalar(1 + 0.25 * Math.sin(tt * 4));
    if (marker.visible) { marker.userData.ring.scale.setScalar(1 + 0.4 * ((tt * 0.7) % 1)); marker.userData.ring.material.opacity = 0.8 * (1 - (tt * 0.7) % 1); marker.rotation.set(0, 0, 0); }

    placeCamera();
    renderer.render(scene, camera);
    labels();
  } catch (e) { cancelAnimationFrame(raf); raf = 0; showErr(e); }
}
const labEls = {};
function lab(key, txt, v, cls) {
  let el = labEls[key];
  if (!el) { el = labEls[key] = document.createElement('div'); el.className = 'lab ' + (cls || ''); $('#labels').appendChild(el); }
  if (!v) { el.style.display = 'none'; return; }
  const p = v.clone().project(camera), w = renderer.domElement.clientWidth, h = renderer.domElement.clientHeight;
  if (p.z > 1 || p.x < -1.2 || p.x > 1.2 || p.y < -1.2 || p.y > 1.2) { el.style.display = 'none'; return; }
  el.textContent = txt; el.style.display = 'block'; el.style.left = ((p.x + 1) / 2 * w) + 'px'; el.style.top = ((1 - p.y) / 2 * h - 8) + 'px';
}
function labels() {
  const c = st.cfg, m = st.mode, name = (c && c.perso.name) || 'Moi', seat = c ? c.seat : '';
  plane.updateMatrixWorld();
  lab('me', `${name} · ${seat}`, m === 'ext' ? plane.localToWorld(st.seat.win.clone()) : m === 'cabin' ? plane.localToWorld(st.seat.head.clone().add(new T.Vector3(0, 0.2, 0))) : m === 'globe' ? new T.Vector3(0, R * 0.06, 0) : null, 'me');
  apMarks.forEach((a, i) => { const v = m === 'globe' ? a.getWorldPosition(new T.Vector3()) : null; if (v && v.clone().sub(camera.position).dot(v.clone().sub(world.position)) > 0) lab('ap' + i, '', null); else lab('ap' + i, a.userData.code, v); });
  if (apMarks.length < 2) { lab('ap0', '', null); lab('ap1', '', null); }
}
}
