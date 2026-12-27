
// ===================== 10 SELECTABLE INFINITE WORLD MAP THEMES =====================
const MAPS = [
  { id: 'city', en: 'MEGA CITY DAY', sky: 0x8fc8f2, fog: 0xa9d4f2, fogN: 1800, fogF: 6500, ground: 0x5d7a4c, hemi: [0xdff1ff, 0x5a6a4a, 0.95], sun: [0xfff4dc, 1.6], city: 0xffffff, desc: 'Bright blue sky, bustling metropolis' },
  { id: 'sunset', en: 'GOLDEN SUNSET', sky: 0xf2a35e, fog: 0xf0b27a, fogN: 1400, fogF: 6000, ground: 0x6e6a45, hemi: [0xffd2a0, 0x6a4a3a, 0.9], sun: [0xffa040, 1.8], city: 0xffd9b0, desc: 'Warm amber dusk, glowing runway and city lights' },
  { id: 'night', en: 'NEON NIGHT', sky: 0x05081a, fog: 0x0a1030, fogN: 900, fogF: 5200, ground: 0x1d2a24, hemi: [0x334477, 0x111122, 0.55], sun: [0x8899cc, 0.5], city: 0x9fb8ff, desc: 'Dark starry night, illuminated skyscrapers, runway strobes' },
  { id: 'alpine', en: 'ALPINE PEAKS', sky: 0xa9d8f5, fog: 0xd6e9f5, fogN: 2000, fogF: 7500, ground: 0xe8eef2, hemi: [0xffffff, 0xaab8c0, 1.0], sun: [0xffffff, 1.7], city: 0xe6eef5, desc: 'Snowy mountain range around the hub, crisp alpine sky' },
  { id: 'tropical', en: 'TROPICAL ISLANDS', sky: 0x7fd3f0, fog: 0xb6e6f2, fogN: 1800, fogF: 6800, ground: 0x1fa6b8, hemi: [0xe0fbff, 0x3a8a8a, 1.0], sun: [0xfff8e0, 1.7], city: 0xfff1d0, desc: 'Turquoise ocean surroundings, sandy coasts' },
  { id: 'desert', en: 'DESERT CANYON', sky: 0x9fd0ee, fog: 0xe8cfa0, fogN: 1600, fogF: 6500, ground: 0xc98a4b, hemi: [0xfff0d0, 0xa06030, 1.0], sun: [0xffe0a0, 1.9], city: 0xe8b88a, desc: 'Red-rock arid mesas and warm golden sun' },
  { id: 'arctic', en: 'ARCTIC GLACIER', sky: 0x8fb8d8, fog: 0xc8dcea, fogN: 1500, fogF: 6200, ground: 0xdfeef5, hemi: [0xd0fff0, 0x88a0b0, 0.95], sun: [0xe8f4ff, 1.3], city: 0xd8ecf8, desc: 'Ice sheets, aurora-tinted polar sky' },
  { id: 'storm', en: 'STORM FRONT', sky: 0x3a414c, fog: 0x4a515c, fogN: 700, fogF: 4200, ground: 0x3f4a3a, hemi: [0x8890a0, 0x333830, 0.7], sun: [0xaab0b8, 0.7], city: 0x8a9098, desc: 'Dramatic dark storm clouds, rain streaks, lightning flashes' },
  { id: 'volcanic', en: 'VOLCANIC ISLE', sky: 0x5a3a4a, fog: 0x7a4a4a, fogN: 1200, fogF: 5600, ground: 0x3a2e2c, hemi: [0xffb090, 0x402020, 0.8], sun: [0xff8050, 1.4], city: 0xc89080, desc: 'Volcanic ridges, moody twilight glow' },
  { id: 'valley', en: 'GRAND VALLEY', sky: 0x86c5ee, fog: 0xb4dcf0, fogN: 1900, fogF: 7000, ground: 0x3f8a3a, hemi: [0xe8f8ff, 0x3a6a2a, 1.0], sun: [0xfff6dc, 1.7], city: 0xd0e0c0, desc: 'Lush emerald plains and dramatic canyon walls' },
];
if (S.map == null) S.map = 0;
try { const o = JSON.parse(localStorage.getItem('realcraft_s') || 'null'); if (o && o.map >= 0 && o.map < MAPS.length) S.map = o.map; } catch (e) {}
const _saveS = saveS;
saveS = function () { try { localStorage.setItem('realcraft_s', JSON.stringify(S)); } catch (e) {} };

const MAPFX = { group: new THREE.Group(), rain: null, stars: null, flash: 0, lights: [] };
scene.add(MAPFX.group);
const hemiLight = scene.children.find((o) => o.isHemisphereLight);
const sunLight = scene.children.find((o) => o.isDirectionalLight);

function clearMapFx() { while (MAPFX.group.children.length) { const c = MAPFX.group.children[0]; MAPFX.group.remove(c); } MAPFX.rain = null; MAPFX.stars = null; MAPFX.lights = []; }
function applyMap(idx) {
  const M = MAPS[idx] || MAPS[0]; S.map = MAPS.indexOf(M);
  scene.background = new THREE.Color(M.sky);
  scene.fog = new THREE.Fog(M.fog, M.fogN, M.fogF);
  if (G_.outerGround) G_.outerGround.material.color.set(M.ground);
  if (hemiLight) { hemiLight.color.set(M.hemi[0]); hemiLight.groundColor.set(M.hemi[1]); hemiLight.intensity = M.hemi[2]; }
  if (sunLight) { sunLight.color.set(M.sun[0]); sunLight.intensity = M.sun[1]; }
  if (G_.cityInst) { G_.cityInst.material.color.set(M.city); G_.cityInst.material.emissive = new THREE.Color(M.id === 'night' || M.id === 'sunset' ? 0x443311 : 0x000000); G_.cityInst.material.emissiveIntensity = M.id === 'night' ? 0.6 : 0.25; }
  clearMapFx();
  const rng = (a, b) => a + Math.random() * (b - a);
  const addRing = (make, n, r0, r1) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + rng(-0.1, 0.1), r = rng(r0, r1); const o = make(k); o.position.x += Math.cos(a) * r; o.position.z += Math.sin(a) * r; MAPFX.group.add(o); } };
  if (M.id === 'alpine' || M.id === 'arctic') {
    addRing(() => { const h = rng(500, 1400); const m = new THREE.Mesh(new THREE.ConeGeometry(rng(500, 1100), h, 6), new THREE.MeshLambertMaterial({ color: M.id === 'arctic' ? 0xe6f2f8 : 0xdfe8ee })); m.position.y = h / 2 - 8; return m; }, 26, 6500, 11000);
  }
  if (M.id === 'desert') {
    addRing(() => { const h = rng(120, 380); const m = new THREE.Mesh(new THREE.CylinderGeometry(rng(200, 500), rng(350, 700), h, 7), new THREE.MeshLambertMaterial({ color: 0xb5532e })); m.position.y = h / 2 - 8; return m; }, 22, 5500, 10000);
  }
  if (M.id === 'valley') {
    addRing(() => { const h = rng(300, 700); const m = new THREE.Mesh(new THREE.CylinderGeometry(rng(300, 600), rng(500, 900), h, 6), new THREE.MeshLambertMaterial({ color: 0xa0603a })); m.position.y = h / 2 - 8; return m; }, 18, 6000, 10000);
  }
  if (M.id === 'volcanic') {
    addRing((k) => { const h = rng(400, 1100); const m = new THREE.Mesh(new THREE.ConeGeometry(rng(400, 900), h, 7), new THREE.MeshLambertMaterial({ color: 0x2e2422 })); m.position.y = h / 2 - 8; if (k % 3 === 0) { const lava = new THREE.Mesh(new THREE.ConeGeometry(120, 60, 7), new THREE.MeshBasicMaterial({ color: 0xff5a1a })); lava.position.y = h / 2 - 20; m.add(lava); } return m; }, 18, 6000, 10000);
  }
  if (M.id === 'tropical') {
    addRing(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rng(150, 400), rng(250, 600), 6, 12), new THREE.MeshLambertMaterial({ color: 0xead9a0 })); m.position.y = -4; const palm = new THREE.Mesh(new THREE.ConeGeometry(60, 40, 6), new THREE.MeshLambertMaterial({ color: 0x2e8b3a })); palm.position.y = 25; m.add(palm); return m; }, 20, 4500, 9000);
  }
  if (M.id === 'night' || M.id === 'arctic') {
    const n = 900, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, e = rng(0.1, 1.4), r = 12000; pos[k * 3] = Math.cos(a) * Math.cos(e) * r; pos[k * 3 + 1] = Math.sin(e) * r; pos[k * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    MAPFX.stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 28, sizeAttenuation: true })); MAPFX.group.add(MAPFX.stars);
    if (M.id === 'arctic') { const aur = new THREE.Mesh(new THREE.PlaneGeometry(14000, 1800), new THREE.MeshBasicMaterial({ color: 0x40ffb0, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })); aur.position.set(0, 3500, -9000); MAPFX.group.add(aur); }
  }
  if (M.id === 'storm') {
    const n = 2500, pos = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { pos[k * 3] = rng(-900, 900); pos[k * 3 + 1] = rng(0, 700); pos[k * 3 + 2] = rng(-900, 900); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    MAPFX.rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xaac4dd, transparent: true, opacity: 0.55 }));
    // convert points to short streaks
    const p2 = new Float32Array(n * 6);
    for (let k = 0; k < n; k++) { p2[k * 6] = pos[k * 3]; p2[k * 6 + 1] = pos[k * 3 + 1]; p2[k * 6 + 2] = pos[k * 3 + 2]; p2[k * 6 + 3] = pos[k * 3] + 0.6; p2[k * 6 + 4] = pos[k * 3 + 1] - 7; p2[k * 6 + 5] = pos[k * 3 + 2]; }
    MAPFX.rain.geometry.setAttribute('position', new THREE.BufferAttribute(p2, 3));
    MAPFX.group.add(MAPFX.rain);
    for (let k = 0; k < 14; k++) { const cl = new THREE.Mesh(new THREE.SphereGeometry(rng(300, 700), 8, 6), new THREE.MeshLambertMaterial({ color: 0x3c424c })); cl.scale.y = 0.35; const a = k / 14 * Math.PI * 2; cl.position.set(Math.cos(a) * rng(1500, 5000), rng(1400, 2000), Math.sin(a) * rng(1500, 5000)); MAPFX.group.add(cl); }
  }
  if (M.id === 'sunset' || M.id === 'night') {
    // glowing runway edge lights along BKK runways
    const lm = new THREE.MeshBasicMaterial({ color: M.id === 'night' ? 0xffffff : 0xffd27a });
    for (let i = 0; i < 10; i++) for (let z = -1200; z <= 1200; z += 150) for (const s of [-1, 1]) { const l = new THREE.Mesh(new THREE.SphereGeometry(1.6, 5, 4), lm); l.position.set(RWY_X[i] + s * 24, 1.2, z); MAPFX.group.add(l); }
  }
}
function updateMapFx(dt, px, pz) {
  MAPFX.group.position.x = -ORIGIN.x; MAPFX.group.position.z = -ORIGIN.z;
  if (MAPFX.rain) {
    const arr = MAPFX.rain.geometry.attributes.position.array;
    for (let k = 0; k < arr.length; k += 6) { arr[k + 1] -= 60 * dt; arr[k + 4] -= 60 * dt; if (arr[k + 1] < 0) { arr[k + 1] += 700; arr[k + 4] += 700; } }
    MAPFX.rain.geometry.attributes.position.needsUpdate = true;
    MAPFX.rain.position.set(px, 0, pz);
    MAPFX.flash -= dt;
    if (MAPFX.flash < -rngFlash()) { MAPFX.flash = 0.18; }
    if (hemiLight) hemiLight.intensity = MAPFX.flash > 0 ? 3.0 : 0.7;
  }
}
let _nf = 3;
function rngFlash() { _nf = 2 + Math.random() * 5; return _nf; }
