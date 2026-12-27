
// ===================== INFINITE OPEN WORLD: world airports, mega airport BKK, city, tunnel, train =====================
// World coordinates are JS doubles (meters). Rendering uses a floating origin (ORIGIN) so GPU float32 never jitters.
const ORIGIN = { x: 0, z: 0 };
const WORLD_OBJS = []; // static objects: {o, wx, wz}
function placeWorld(o, wx, wz) { o.userData.wx = wx; o.userData.wz = wz; WORLD_OBJS.push(o); scene.add(o); return o; }

const AIRPORTS = [
  { code: 'BKK', name: 'Bangkok Suvarnabhumi', x: 0, z: 0, big: true },
  { code: 'DMK', name: 'Bangkok Don Mueang', x: 3000, z: -17750 },
  { code: 'SIN', name: 'Singapore Changi', x: 920000, z: 1095000 },
  { code: 'HKG', name: 'Hong Kong Intl', x: 1210000, z: -1210000 },
  { code: 'ICN', name: 'Seoul Incheon', x: 1230000, z: -3490000 },
  { code: 'NRT', name: 'Tokyo Narita', x: 3000000, z: -3490000 },
  { code: 'DXB', name: 'Dubai Intl', x: -4890000, z: -300000 },
  { code: 'SYD', name: 'Sydney Kingsford Smith', x: 3900000, z: 6400000 },
  { code: 'LHR', name: 'London Heathrow', x: -9300000, z: -1900000 },
  { code: 'JFK', name: 'New York JFK', x: -13300000, z: -3900000 },
];
// passenger stations = airport aprons
PADS.length = 0;
AIRPORTS.forEach((a, i) => { PADS.push({ id: a.code.toLowerCase(), en: a.code, name: a.name, x: a.x + (a.big ? 800 : 260), z: a.z + (a.big ? 600 : 200), col: [0x2fe07a, 0x33b5ff, 0xffc23a, 0xff6bd6][i % 4], airport: a }); });
const PAD_R2 = 70;

const SOLIDS = []; // collidable boxes in world coords: {x0,x1,z0,z1,y0,y1,kind}
function addSolid(wx, wz, sx, sy, sz, kind) { SOLIDS.push({ x0: wx - sx / 2, x1: wx + sx / 2, z0: wz - sz / 2, z1: wz + sz / 2, y0: 0, y1: sy, kind: kind || 'building' }); }
G_.solids = SOLIDS;
G_.trainSolids = [];

const RWY_X = []; for (let i = 0; i < 10; i++) RWY_X.push(-630 + i * 140);
const RWY_LEN = 2400, RWY_W = 45;

function runwayTex(num, len) {
  return canvasTex(128, 1024, (g, w, h) => {
    g.fillStyle = '#3a3f45'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f2f2';
    // edges
    g.fillRect(4, 0, 3, h); g.fillRect(w - 7, 0, 3, h);
    // centerline dashes
    for (let y = 120; y < h - 100; y += 60) g.fillRect(w / 2 - 3, y, 6, 34);
    // threshold piano keys both ends
    for (let x = 12; x < w - 12; x += 12) { g.fillRect(x, 14, 6, 70); g.fillRect(x, h - 84, 6, 70); }
    // aiming points
    g.fillRect(22, 200, 18, 90); g.fillRect(w - 40, 200, 18, 90); g.fillRect(22, h - 290, 18, 90); g.fillRect(w - 40, h - 290, 18, 90);
    g.fillStyle = '#ffffff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center';
    g.fillText(num, w / 2, 125);
    g.save(); g.translate(w / 2, h - 125); g.rotate(Math.PI); g.fillText(String(((+num + 18 - 1) % 36) + 1).padStart(2, '0'), 0, 0); g.restore();
  });
}
function textSprite(text, color, w, h, fs) {
  const t = canvasTex(512, 128, (g) => { g.fillStyle = 'rgba(8,18,30,0.85)'; g.fillRect(0, 0, 512, 128); g.strokeStyle = color || '#ffd23f'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 120); g.fillStyle = '#fff'; g.font = 'bold ' + (fs || 60) + 'px sans-serif'; g.textAlign = 'center'; g.fillText(text, 256, 86); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(w, h, 1); return s;
}
const ASPHALT = new THREE.MeshLambertMaterial({ color: 0x4a4f55 });
const CONCRETE = new THREE.MeshLambertMaterial({ color: 0x8d9298 });

function buildRunway(parent, lx, lz, num, len, wid) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), new THREE.MeshLambertMaterial({ map: runwayTex(num, len) }));
  m.rotation.x = -Math.PI / 2; m.position.set(lx, 0.08, lz); parent.add(m);
  // approach lights at both ends
  const lm = new THREE.MeshBasicMaterial({ color: 0xfff4c0 });
  for (const e of [-1, 1]) for (let k = 1; k <= 6; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(1.2, 6, 4), lm); l.position.set(lx, 1, lz + e * (len / 2 + k * 30)); parent.add(l); }
  return m;
}

// ---------- BKK mega airport ----------
const bkkGroup = new THREE.Group();
placeWorld(bkkGroup, 0, 0);
{
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(1900, 3200), CONCRETE); apron.rotation.x = -Math.PI / 2; apron.position.set(-40, 0.03, 0); bkkGroup.add(apron);
  for (let i = 0; i < 10; i++) buildRunway(bkkGroup, RWY_X[i], 0, String(i + 1).padStart(2, '0'), RWY_LEN, RWY_W);
  // taxiways: two cross taxiways connecting all runways, plus east taxiway to terminal
  for (const z of [-1320, 1320, 0]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(1500, 30), ASPHALT); t.rotation.x = -Math.PI / 2; t.position.set(-70, 0.06, z); bkkGroup.add(t);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1.2), new THREE.MeshBasicMaterial({ color: 0xffd23f })); line.rotation.x = -Math.PI / 2; line.position.set(-70, 0.07, z); bkkGroup.add(line); }
  const et = new THREE.Mesh(new THREE.PlaneGeometry(30, 2700), ASPHALT); et.rotation.x = -Math.PI / 2; et.position.set(700, 0.06, 0); bkkGroup.add(et);
  // terminal with gates
  const term = new THREE.Mesh(new THREE.BoxGeometry(120, 32, 900), new THREE.MeshLambertMaterial({ color: 0xcfd8e0 })); term.position.set(1000, 16, 0); bkkGroup.add(term);
  addSolid(1000, 0, 120, 32, 900, 'terminal');
  const roof = new THREE.Mesh(new THREE.BoxGeometry(140, 4, 920), new THREE.MeshLambertMaterial({ color: 0x6d7f8f })); roof.position.set(1000, 34, 0); bkkGroup.add(roof);
  for (let k = 0; k < 8; k++) { const z = -420 + k * 120; const br = new THREE.Mesh(new THREE.BoxGeometry(70, 6, 8), new THREE.MeshLambertMaterial({ color: 0xaab4be })); br.position.set(905, 8, z); bkkGroup.add(br);
    const gate = textSprite('GATE ' + (k + 1), '#9fd8ff', 26, 6.5, 60); gate.position.set(905, 16, z); bkkGroup.add(gate); }
  const tsign = textSprite('BKK SUVARNABHUMI MEGA AIRPORT', '#ffd23f', 220, 40, 44); tsign.position.set(1000, 60, 0); bkkGroup.add(tsign);
  // control tower
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(6, 9, 90, 12), new THREE.MeshLambertMaterial({ color: 0xe0e4e8 })); tw.position.set(860, 45, -560); bkkGroup.add(tw);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(16, 12, 12, 12), new THREE.MeshLambertMaterial({ color: 0x2a6f97 })); cab.position.set(860, 95, -560); bkkGroup.add(cab);
  addSolid(860, -560, 18, 101, 18, 'tower');
  // hangars
  for (let k = 0; k < 3; k++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 110, 16, 1, false, 0, Math.PI), new THREE.MeshLambertMaterial({ color: 0x9aa7b3, side: THREE.DoubleSide })); h.rotation.z = Math.PI / 2; h.rotation.y = Math.PI / 2; h.position.set(880, 0, 300 + k * 130); h.scale.set(1, 1, 0.7); bkkGroup.add(h); addSolid(880, 300 + k * 130, 90, 32, 110, 'hangar'); }
}
// passenger pad at BKK apron
function buildPad(p) {
  const grp = new THREE.Group(); placeWorld(grp, p.x, p.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R2, PAD_R2 + 2, 0.5, 48), new THREE.MeshLambertMaterial({ color: 0x3a424b })); base.position.y = 0.25; grp.add(base);
  const tex = canvasTex(512, 512, (g) => { g.fillStyle = '#2b3138'; g.fillRect(0, 0, 512, 512); g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 215, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.fillRect(170, 120, 44, 272); g.fillRect(298, 120, 44, 272); g.fillRect(170, 236, 172, 44); g.fillStyle = '#' + p.col.toString(16).padStart(6, '0'); g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText(p.en, 256, 470); });
  const top = new THREE.Mesh(new THREE.CircleGeometry(PAD_R2 - 2, 48), new THREE.MeshLambertMaterial({ map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.52; grp.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_R2, 1.4, 8, 64), new THREE.MeshBasicMaterial({ color: p.col })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.8; grp.add(ring);
  const glow = new THREE.Mesh(new THREE.RingGeometry(PAD_R2 - 2, PAD_R2 + 6, 64), new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.6; grp.add(glow);
  padRings.push({ ring, glow, pad: p });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 10, 400, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.y = 200; beam.visible = false; grp.add(beam); p.beam = beam;
  const srcBeam = beam.clone(); srcBeam.material = beam.material.clone(); srcBeam.material.color.set(0x3cff8a); srcBeam.visible = false; grp.add(srcBeam); p.srcBeam = srcBeam;
  const sign = textSprite(p.airport.code + ' ' + p.airport.name.toUpperCase() + ' - PASSENGER APRON', '#' + p.col.toString(16).padStart(6, '0'), 90, 18, 36); sign.position.set(0, 30, -PAD_R2 - 20); grp.add(sign);
  p.people = [];
  const cols = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xfb8c00, 0xeeeeee, 0x3949ab];
  for (let k = 0; k < 10; k++) {
    const person = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 3, 8), new THREE.MeshLambertMaterial({ color: cols[k % cols.length] })); body.position.y = 0.9; person.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf1c9a5 })); head.position.y = 1.85; person.add(head);
    const a = Math.PI * 0.1 + k * 0.12; person.position.set(Math.cos(a) * (PAD_R2 + 8), 0, Math.sin(a) * (PAD_R2 + 8)); person.userData.ph = rand(0, 6);
    grp.add(person); p.people.push(person); passengers.push(person);
  }
  p.group = grp;
}
PADS.forEach(buildPad);

// ---------- other airports (built once, shown when within 25 km) ----------
const AIRPORT_GROUPS = [{ a: AIRPORTS[0], g: bkkGroup }];
for (let i = 1; i < AIRPORTS.length; i++) {
  const a = AIRPORTS[i]; const g = new THREE.Group(); placeWorld(g, a.x, a.z);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(900, 3400), CONCRETE); apron.rotation.x = -Math.PI / 2; apron.position.set(60, 0.03, 0); g.add(apron);
  buildRunway(g, -120, 0, '09', 3000, 60); buildRunway(g, 20, 0, '10', 3000, 60);
  const t = new THREE.Mesh(new THREE.PlaneGeometry(30, 3000), ASPHALT); t.rotation.x = -Math.PI / 2; t.position.set(140, 0.06, 0); g.add(t);
  const term = new THREE.Mesh(new THREE.BoxGeometry(110, 26, 600), new THREE.MeshLambertMaterial({ color: 0xd5dde4 })); term.position.set(a.x * 0 + 330, 13, 0); g.add(term);
  addSolid(a.x + 330, a.z, 110, 26, 600, 'terminal');
  const tw = new THREE.Mesh(new THREE.CylinderGeometry(5, 7, 70, 12), new THREE.MeshLambertMaterial({ color: 0xe0e4e8 })); tw.position.set(250, 35, -420); g.add(tw);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(13, 10, 10, 12), new THREE.MeshLambertMaterial({ color: 0x2a6f97 })); cab.position.set(250, 74, -420); g.add(cab);
  addSolid(a.x + 250, a.z - 420, 14, 79, 14, 'tower');
  for (let k = 0; k < 2; k++) { const h = new THREE.Mesh(new THREE.BoxGeometry(90, 26, 80), new THREE.MeshLambertMaterial({ color: 0x9aa7b3 })); h.position.set(330, 13, 420 + k * 110); g.add(h); addSolid(a.x + 330, a.z + 420 + k * 110, 90, 26, 80, 'hangar'); }
  const sign = textSprite(a.code + ' ' + a.name.toUpperCase(), '#ffd23f', 200, 36, 44); sign.position.set(330, 55, 0); g.add(sign);
  AIRPORT_GROUPS.push({ a, g });
}

// ---------- living 3D city (east of BKK) ----------
const CITY = { x0: 1500, x1: 3100, z0: -1100, z1: 1100 };
{
  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(CITY.x1 - CITY.x0 + 200, CITY.z1 - CITY.z0 + 200), new THREE.MeshLambertMaterial({ color: 0x5b6066 }));
  cityGround.rotation.x = -Math.PI / 2; cityGround.position.set((CITY.x0 + CITY.x1) / 2, 0.02, 0); bkkGroup.add(cityGround);
  // roads / avenues
  const roadM = new THREE.MeshLambertMaterial({ color: 0x2e3236 });
  for (let x = CITY.x0; x <= CITY.x1; x += 200) { const r = new THREE.Mesh(new THREE.PlaneGeometry(26, CITY.z1 - CITY.z0 + 200), roadM); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.04, 0); bkkGroup.add(r); }
  for (let z = CITY.z0; z <= CITY.z1; z += 200) { const r = new THREE.Mesh(new THREE.PlaneGeometry(CITY.x1 - CITY.x0 + 200, 26), roadM); r.rotation.x = -Math.PI / 2; r.position.set((CITY.x0 + CITY.x1) / 2, 0.045, z); bkkGroup.add(r); }
  // skyscrapers: instanced boxes with varied heights
  const cells = [];
  for (let x = CITY.x0 + 100; x < CITY.x1; x += 200) for (let z = CITY.z0 + 100; z < CITY.z1; z += 200) {
    if (Math.abs(z - 0) < 60 && x > 2400) continue; // tunnel corridor
    cells.push([x, z]);
  }
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), cells.length * 2);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), col = new THREE.Color();
  const palette = [0x7f9bb3, 0x9fb3c4, 0x6d8399, 0xb0a89a, 0x88a0a8, 0x5f7488];
  let n = 0;
  cells.forEach(([x, z], ci) => {
    for (let k = 0; k < 2; k++) {
      const sx = rand(40, 80), sz = rand(40, 80);
      const downtown = Math.hypot(x - 2300, z) < 600;
      const h = downtown ? rand(120, 320) : rand(35, 140);
      const px = x + (k ? 45 : -45), pz = z + (k ? -40 : 40);
      M.compose(new THREE.Vector3(px, 0, pz), Q, new THREE.Vector3(sx, h, sz));
      inst.setMatrixAt(n, M); col.set(palette[(ci + k) % palette.length]); inst.setColorAt(n, col); n++;
      addSolid(px, pz, sx, h, sz, 'building');
    }
  });
  inst.count = n; inst.instanceMatrix.needsUpdate = true; bkkGroup.add(inst);
  G_.cityInst = inst;
  const csign = textSprite('BANGKOK DOWNTOWN', '#9fd8ff', 180, 34, 50); csign.position.set(2300, 380, 0); bkkGroup.add(csign);
}

// ---------- fly-through mountain/concrete tunnel ----------
const TUNNEL = { x0: 2500, x1: 3300, z: 0, w: 90, h: 60 };
G_.tunnel = TUNNEL;
{
  const len = TUNNEL.x1 - TUNNEL.x0, cx = (TUNNEL.x0 + TUNNEL.x1) / 2;
  const rock = new THREE.MeshLambertMaterial({ color: 0x6b6f5a });
  const conc = new THREE.MeshLambertMaterial({ color: 0x9a9a92 });
  // mountain mass above and beside
  const mtn = new THREE.Mesh(new THREE.ConeGeometry(520, 330, 7), new THREE.MeshLambertMaterial({ color: 0x5d6b4a })); mtn.position.set(cx, 165, TUNNEL.z); bkkGroup.add(mtn);
  const wallT = 30;
  for (const s of [-1, 1]) {
    const wside = new THREE.Mesh(new THREE.BoxGeometry(len, TUNNEL.h + 10, wallT), conc); wside.position.set(cx, (TUNNEL.h + 10) / 2, TUNNEL.z + s * (TUNNEL.w / 2 + wallT / 2)); bkkGroup.add(wside);
    SOLIDS.push({ x0: TUNNEL.x0, x1: TUNNEL.x1, z0: Math.min(TUNNEL.z + s * TUNNEL.w / 2, TUNNEL.z + s * (TUNNEL.w / 2 + wallT)), z1: Math.max(TUNNEL.z + s * TUNNEL.w / 2, TUNNEL.z + s * (TUNNEL.w / 2 + wallT)), y0: 0, y1: TUNNEL.h + 10, kind: 'tunnel' });
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 16, TUNNEL.w + wallT * 2), conc); roof.position.set(cx, TUNNEL.h + 8, TUNNEL.z); bkkGroup.add(roof);
  SOLIDS.push({ x0: TUNNEL.x0, x1: TUNNEL.x1, z0: TUNNEL.z - TUNNEL.w / 2 - wallT, z1: TUNNEL.z + TUNNEL.w / 2 + wallT, y0: TUNNEL.h, y1: TUNNEL.h + 16, kind: 'tunnel' });
  // tunnel lights
  for (let x = TUNNEL.x0 + 40; x < TUNNEL.x1; x += 80) { const l = new THREE.Mesh(new THREE.BoxGeometry(6, 0.6, 2), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); l.position.set(x, TUNNEL.h - 0.5, TUNNEL.z); bkkGroup.add(l); }
  for (const e of [TUNNEL.x0, TUNNEL.x1]) { const s = textSprite('TUNNEL', '#ffd23f', 60, 14, 60); s.position.set(e, TUNNEL.h + 26, TUNNEL.z); bkkGroup.add(s); }
}

// ---------- bridges (over a river south of the city) ----------
{
  const river = new THREE.Mesh(new THREE.PlaneGeometry(2600, 160), new THREE.MeshLambertMaterial({ color: 0x2f6f9f })); river.rotation.x = -Math.PI / 2; river.position.set(2000, 0.05, 1500); bkkGroup.add(river);
  for (const x of [1700, 2300, 2900]) {
    const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 220), new THREE.MeshLambertMaterial({ color: 0x777d84 })); deck.position.set(x, 14, 1500); bkkGroup.add(deck);
    for (const s of [-1, 1]) { const tw = new THREE.Mesh(new THREE.BoxGeometry(5, 70, 6), new THREE.MeshLambertMaterial({ color: 0xd0d4d8 })); tw.position.set(x, 35, 1500 + s * 60); bkkGroup.add(tw); addSolid(x, 1500 + s * 60, 5, 70, 6, 'bridge'); }
  }
}

// ---------- moving multi-car train on a loop ----------
const TRAIN = { pts: [], cum: [], len: 0, s: 0, speed: 28, cars: [], group: new THREE.Group() };
{
  // rounded rectangle loop around city & near airport
  const x0 = 1250, x1 = 3250, z0 = -1300, z1 = 1250, r = 180;
  const pts = [];
  const arc = (cx, cz, a0, a1) => { for (let k = 0; k <= 10; k++) { const a = a0 + (a1 - a0) * k / 10; pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  const line = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 60); for (let k = 0; k < n; k++) pts.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); };
  line(x0 + r, z0, x1 - r, z0); arc(x1 - r, z0 + r, -Math.PI / 2, 0);
  line(x1, z0 + r, x1, z1 - r); arc(x1 - r, z1 - r, 0, Math.PI / 2);
  line(x1 - r, z1, x0 + r, z1); arc(x0 + r, z1 - r, Math.PI / 2, Math.PI);
  line(x0, z1 - r, x0, z0 + r); arc(x0 + r, z0 + r, Math.PI, Math.PI * 1.5);
  TRAIN.pts = pts;
  let c = 0; TRAIN.cum.push(0);
  for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; c += Math.hypot(b[0] - a[0], b[1] - a[1]); TRAIN.cum.push(c); }
  TRAIN.len = c;
  // track rails + sleepers (instanced sleepers)
  const railM = new THREE.MeshLambertMaterial({ color: 0x555a60 });
  const segGeo = new THREE.BoxGeometry(1, 0.4, 2.2);
  const rails = new THREE.InstancedMesh(segGeo, railM, pts.length * 2);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  let n = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
    Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
    const nx = Math.cos(ang), nz = -Math.sin(ang);
    for (const s of [-1.2, 1.2]) { M.compose(new THREE.Vector3((a[0] + b[0]) / 2 + nx * s, 0.4, (a[1] + b[1]) / 2 + nz * s), Q, new THREE.Vector3(0.3, 1, L + 0.2)); rails.setMatrixAt(n++, M); }
  }
  rails.count = n; bkkGroup.add(rails);
  placeWorld(TRAIN.group, 0, 0);
  const locoM = new THREE.MeshLambertMaterial({ color: 0xc62828 });
  const carM = new THREE.MeshLambertMaterial({ color: 0xe8e8e8 });
  const winM = new THREE.MeshBasicMaterial({ color: 0xfff1a8 });
  for (let k = 0; k < 7; k++) {
    const car = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.6, k === 0 ? 20 : 22), k === 0 ? locoM : carM); body.position.y = 2.6; car.add(body);
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, k === 0 ? 14 : 18), winM); w.position.set(s * 1.72, 3.2, 0); car.add(w); }
    if (k === 0) { for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffcc })); hl.position.set(s * 1.0, 2.2, -10.1); car.add(hl); } }
    TRAIN.group.add(car); TRAIN.cars.push(car);
  }
}
function trainAt(s) {
  s = ((s % TRAIN.len) + TRAIN.len) % TRAIN.len;
  let i = 0; while (i < TRAIN.pts.length - 1 && TRAIN.cum[i + 1] < s) i++;
  const a = TRAIN.pts[i], b = TRAIN.pts[(i + 1) % TRAIN.pts.length];
  const seg = TRAIN.cum[i + 1] - TRAIN.cum[i] || 1; const t = (s - TRAIN.cum[i]) / seg;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
function stepTrain(dt) {
  TRAIN.s += TRAIN.speed * dt;
  G_.trainSolids.length = 0;
  TRAIN.cars.forEach((car, k) => {
    const p = trainAt(TRAIN.s - k * 24);
    car.position.set(p.x, 0, p.z); car.rotation.y = p.ang + Math.PI;
    G_.trainSolids.push({ x: p.x, z: p.z, ang: p.ang, hl: 11, hw: 2.0, y1: 4.6 });
  });
}

// ---------- distant scenery: low hills ring far away (visual only) ----------
// (kept minimal for performance)

// ---------- floating origin + streaming ----------
function updateWorldStreaming(px, pz) {
  ORIGIN.x = px; ORIGIN.z = pz;
  for (const w of WORLD_OBJS) { w.position.x = w.userData.wx - px; w.position.z = w.userData.wz - pz; }
  for (const ag of AIRPORT_GROUPS) { const d = Math.hypot(ag.a.x - px, ag.a.z - pz); ag.g.visible = d < 25000 + 3000; }
  // terrain follows camera, snapped to grid to avoid swimming
  const snap = 200;
  const gx = Math.round(px / snap) * snap, gz = Math.round(pz / snap) * snap;
  if (G_.groundTiles) { G_.groundTiles.position.x = gx - px; G_.groundTiles.position.z = gz - pz; }
  if (G_.outerGround) { G_.outerGround.position.x = gx - px; G_.outerGround.position.z = gz - pz; }
  if (G_.ceilMesh) { G_.ceilMesh.position.x = gx - px; G_.ceilMesh.position.z = gz - pz; }
}
const rx = (wx) => wx - ORIGIN.x;
const rz = (wz) => wz - ORIGIN.z;
