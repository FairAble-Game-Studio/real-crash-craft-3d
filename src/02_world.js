
// ===================== RENDERER, WORLD: walled arena, pads, passengers =====================
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fc8f2);
scene.fog = new THREE.Fog(0xa9d4f2, 700, 2100);
const cams = [new THREE.PerspectiveCamera(68, 1, 0.3, 4000), new THREE.PerspectiveCamera(68, 1, 0.3, 4000)];

scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5a6a4a, 0.95));
const sun = new THREE.DirectionalLight(0xfff4dc, 1.6); sun.position.set(400, 700, 250); scene.add(sun);

// sky dome
{
  const geo = new THREE.SphereGeometry(3000, 24, 12);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x2f7fd6) }, bot: { value: new THREE.Color(0xcfe9fb) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 bot; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, pow(h, 0.6)), 1.0); }' });
  scene.add(new THREE.Mesh(geo, mat));
}
// clouds
const clouds = new THREE.Group();
{
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 26; i++) {
    const g = new THREE.Group(); const n = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(rand(18, 40), 8, 6), m); s.position.set(k * 30 - n * 15, rand(-4, 6), rand(-12, 12)); s.scale.y = 0.45; g.add(s); }
    g.position.set(rand(-1400, 1400), rand(230, 420), rand(-1400, 1400)); clouds.add(g);
  }
  scene.add(clouds);
}

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// ground: concrete apron with grid every 50m, runway stripes, distance rings
const groundTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#6f7a70'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5000; i++) { g.fillStyle = 'rgba(' + (Math.random() > .5 ? '255,255,255,' : '0,0,0,') + (Math.random() * .07) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  const px = w / 1400; // texture covers 1400m
  g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 2;
  for (let m = -700; m <= 700; m += 50) { const p = (m + 700) * px; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  g.strokeStyle = 'rgba(255,230,90,0.55)'; g.lineWidth = 4;
  for (let m = -700; m <= 700; m += 200) { const p = (m + 700) * px; g.beginPath(); g.moveTo(p, 0); g.lineTo(p, h); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(w, p); g.stroke(); }
  // central cross runways
  g.fillStyle = 'rgba(40,44,48,0.85)';
  g.fillRect(0, (700 - 22) * px, w, 44 * px); g.fillRect((700 - 22) * px, 0, 44 * px, h);
  g.fillStyle = 'rgba(255,255,255,0.85)';
  for (let m = -680; m < 680; m += 40) { g.fillRect((m + 700) * px, (700 - 1.2) * px, 20 * px, 2.4 * px); g.fillRect((700 - 1.2) * px, (m + 700) * px, 2.4 * px, 20 * px); }
  // distance rings from center every 100m
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
  for (let r = 100; r <= 600; r += 100) { g.beginPath(); g.arc(700 * px, 700 * px, r * px, 0, Math.PI * 2); g.stroke(); }
}, null);
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: groundTex }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshLambertMaterial({ color: 0x5d7a4c }));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.6; scene.add(outer);
}

// perimeter walls: armored panels with hazard chevrons, distance markers every 100m, steel ribs
const wallTex = canvasTex(1024, 256, (g, w, h) => {
  g.fillStyle = '#8d99a6'; g.fillRect(0, 0, w, h);
  // armor plates
  g.strokeStyle = 'rgba(20,25,30,0.55)'; g.lineWidth = 3;
  for (let x = 0; x <= w; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = 'rgba(30,35,40,0.7)';
  for (let x = 12; x < w; x += 32) { g.beginPath(); g.arc(x, 8, 3, 0, 7); g.fill(); g.beginPath(); g.arc(x, h - 8, 3, 0, 7); g.fill(); }
  // hazard chevron band (bottom third)
  const by = h * 0.62, bh = h * 0.26;
  g.save(); g.beginPath(); g.rect(0, by, w, bh); g.clip(); g.fillStyle = '#ffd21f'; g.fillRect(0, by, w, bh);
  g.fillStyle = '#151515'; for (let x = -bh; x < w + bh; x += 64) { g.beginPath(); g.moveTo(x, by + bh); g.lineTo(x + 32, by + bh); g.lineTo(x + 32 + bh, by); g.lineTo(x + bh, by); g.closePath(); g.fill(); }
  g.restore();
  // top warning stripe
  g.fillStyle = '#e53935'; g.fillRect(0, 0, w, h * 0.06);
  // distance marker label: texture spans 100m, label at its start
  g.fillStyle = '#ffffff'; g.fillRect(6, h * 0.12, 120, h * 0.4);
  g.fillStyle = '#0d1b2a'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText('100m', 66, h * 0.44);
  g.fillStyle = '#ffeb3b'; g.fillRect(0, h * 0.12, 8, h * 0.4);
});
wallTex.wrapS = THREE.RepeatWrapping;
const beacons = [];
{
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x3b4652, metalness: 0.6, roughness: 0.45 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, metalness: 0.35, roughness: 0.6 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0x2b333c, metalness: 0.5, roughness: 0.5 });
  for (let side = 0; side < 4; side++) {
    const grp = new THREE.Group();
    const t = wallTex.clone(); t.needsUpdate = true; t.repeat.set(12, 1); // 1200m / 100m
    const m = wallMat.clone(); m.map = t;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(2 * HALF + 8, WALL_H, 8), [ribMat, ribMat, topMat, ribMat, m, m]);
    wall.position.set(0, WALL_H / 2, -HALF - 4); grp.add(wall);
    // reinforced steel ribs every 50m
    for (let x = -HALF; x <= HALF; x += 50) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(4, WALL_H + 4, 5), ribMat); rib.position.set(x, WALL_H / 2, -HALF + 2); grp.add(rib);
      const butt = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 26), ribMat); butt.position.set(x, 1.5, -HALF + 14); grp.add(butt);
    }
    // big distance numbers every 200m (canvas sprites)
    for (let x = -HALF + 200; x < HALF; x += 200) {
      const tx = canvasTex(256, 128, (g) => { g.fillStyle = '#10243a'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#ffd21f'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 118); g.fillStyle = '#fff'; g.font = 'bold 70px sans-serif'; g.textAlign = 'center'; g.fillText((x + HALF) + 'm', 128, 88); });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshBasicMaterial({ map: tx })); p.position.set(x, 118, -HALF + 0.2); grp.add(p);
    }
    // red warning beacons on top every 100m
    for (let x = -HALF; x <= HALF; x += 100) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 8, 6), ribMat); post.position.set(x, WALL_H + 4, -HALF - 4); grp.add(post);
      const b = new THREE.Mesh(new THREE.SphereGeometry(3, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); b.position.set(x, WALL_H + 10, -HALF - 4); grp.add(b); beacons.push(b);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xff3030, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })); halo.scale.set(22, 22, 1); b.add(halo); b.userData.halo = halo;
    }
    grp.rotation.y = side * Math.PI / 2; scene.add(grp);
  }
}
function glowTex() {
  if (glowTex.t) return glowTex.t;
  glowTex.t = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  return glowTex.t;
}

// altitude ceiling: faint holographic grid high up
{
  const t = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(120,220,255,0.9)'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); }, [24, 24]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, 2 * HALF), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = Math.PI / 2; m.position.y = CEIL_Y + 3; scene.add(m); G_.ceilMesh = m;
}

// landing pads / passenger stations
const padRings = [];
const passengers = [];
function makePerson(col) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 3, 8), new THREE.MeshLambertMaterial({ color: col })); body.position.y = 0.9; g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf1c9a5 })); head.position.y = 1.85; g.add(head);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.3), new THREE.MeshLambertMaterial({ color: 0x5d4037 })); bag.position.set(0.6, 0.35, 0); g.add(bag);
  return g;
}
const PCOLS_PPL = [0xe53935, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa, 0xfb8c00, 0xeeeeee, 0x3949ab];
PADS.forEach((p, pi) => {
  const grp = new THREE.Group(); grp.position.set(p.x, 0, p.z);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R + 6, PAD_R + 7, 0.6, 48), new THREE.MeshLambertMaterial({ color: 0x3a424b })); base.position.y = 0.3; grp.add(base);
  const tex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#2b3138'; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = '#ffffff'; g.lineWidth = 14; g.beginPath(); g.arc(256, 256, 215, 0, 7); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(170, 120, 44, 272); g.fillRect(298, 120, 44, 272); g.fillRect(170, 236, 172, 44);
    g.fillStyle = '#' + p.col.toString(16).padStart(6, '0'); g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText(p.en.toUpperCase(), 256, 470);
  });
  const top = new THREE.Mesh(new THREE.CircleGeometry(PAD_R, 48), new THREE.MeshLambertMaterial({ map: tex })); top.rotation.x = -Math.PI / 2; top.position.y = 0.62; grp.add(top);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_R + 1.5, 1.1, 8, 64), new THREE.MeshBasicMaterial({ color: p.col })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.9; grp.add(ring);
  const glow = new THREE.Mesh(new THREE.RingGeometry(PAD_R - 1, PAD_R + 5, 64), new THREE.MeshBasicMaterial({ color: p.col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); glow.rotation.x = -Math.PI / 2; glow.position.y = 0.7; grp.add(glow);
  padRings.push({ ring, glow, pad: p });
  // control tower outside the landing circle
  const dx = p.x === 0 ? 0 : Math.sign(p.x), dz = p.z === 0 ? 0 : Math.sign(p.z);
  const tx = (dx || 0.7) * 52, tz = (dz || 0.7) * 52;
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 5, 34, 10), new THREE.MeshLambertMaterial({ color: 0xd7dde3 })); tower.position.set(tx, 17, tz); grp.add(tower);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(7, 5.5, 6, 10), new THREE.MeshLambertMaterial({ color: 0x2a6f97 })); cab.position.set(tx, 37, tz); grp.add(cab);
  const tb = new THREE.Mesh(new THREE.SphereGeometry(1.8, 8, 6), new THREE.MeshBasicMaterial({ color: p.col })); tb.position.set(tx, 41.5, tz); grp.add(tb);
  // terminal building + boarding zone
  const term = new THREE.Mesh(new THREE.BoxGeometry(30, 8, 12), new THREE.MeshLambertMaterial({ color: 0xb0bec5 })); term.position.set(tx * 0.9 - (dz ? 0 : 0), 4, tz * 0.9); 
  const termG = new THREE.Group(); termG.add(term); termG.position.set(dx ? tx * 1.25 : -tx * 0.2, 0, dz ? tz * 1.25 : tz * 1.1); termG.lookAt(0, 0, 0); grp.add(termG);
  const bz = new THREE.Mesh(new THREE.RingGeometry(PAD_R + 7, PAD_R + 12, 48, 1, Math.PI * 0.15, Math.PI * 0.5), new THREE.MeshBasicMaterial({ color: 0xffeb3b, side: THREE.DoubleSide })); bz.rotation.x = -Math.PI / 2; bz.position.y = 0.65; bz.rotation.z = Math.atan2(tz, tx) - Math.PI / 2; grp.add(bz);
  // sign
  const st = canvasTex(512, 128, (g) => { g.fillStyle = '#0d1b2a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#' + p.col.toString(16).padStart(6, '0'); g.lineWidth = 10; g.strokeRect(5, 5, 502, 118); g.fillStyle = '#fff'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText(p.th + ' · ' + p.en, 256, 86); });
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: st })); sign.scale.set(40, 10, 1); sign.position.set(tx, 50, tz); grp.add(sign);
  // destination beacon (tall light column), hidden until this pad is a destination
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 260, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.position.y = 130; beam.visible = false; grp.add(beam); p.beam = beam;
  const srcBeam = beam.clone(); srcBeam.material = beam.material.clone(); srcBeam.material.color.set(0x3cff8a); srcBeam.visible = false; grp.add(srcBeam); p.srcBeam = srcBeam;
  // waiting passengers
  p.people = [];
  for (let k = 0; k < 9; k++) {
    const person = makePerson(PCOLS_PPL[(k + pi * 2) % PCOLS_PPL.length]);
    const a = Math.atan2(tz, tx) + (k - 4) * 0.11; const r = PAD_R + 9 + (k % 2) * 2.2;
    person.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); person.rotation.y = -a + Math.PI / 2 + rand(-0.3, 0.3);
    person.userData.ph = rand(0, 6); grp.add(person); p.people.push(person); passengers.push(person);
  }
  scene.add(grp);
});

// a few scattered cargo containers / markers for speed reference (away from pads)
{
  const cols = [0xc0392b, 0x2980b9, 0x27ae60, 0xf39c12, 0x8e44ad];
  for (let i = 0; i < 28; i++) {
    const x = rand(-520, 520), z = rand(-520, 520);
    if (Math.hypot(x, z) < 90) continue; if (PADS.some((p) => Math.hypot(p.x - x, p.z - z) < 70)) continue;
    if (Math.abs(x) < 30 || Math.abs(z) < 30) continue;
    const h = rand(3, 6); const b = new THREE.Mesh(new THREE.BoxGeometry(rand(8, 14), h, rand(4, 6)), new THREE.MeshLambertMaterial({ color: cols[i % cols.length] }));
    b.position.set(x, h / 2, z); b.rotation.y = rand(0, 3); scene.add(b);
  }
}
