
// ===================== RENDERER, WORLD: walled arena, pads, passengers =====================
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fc8f2);
scene.fog = new THREE.Fog(0xa9d4f2, 1800, 6500);
const cams = [new THREE.PerspectiveCamera(68, 1, 0.3, 14000), new THREE.PerspectiveCamera(68, 1, 0.3, 14000)];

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
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshLambertMaterial({ map: groundTex }));
  G_.groundTiles = ground;
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), new THREE.MeshLambertMaterial({ color: 0x5d7a4c }));
  G_.outerGround = outer;
  outer.rotation.x = -Math.PI / 2; outer.position.y = -8; scene.add(outer);
}

const beacons = [];
function glowTex() {
  if (glowTex.t) return glowTex.t;
  glowTex.t = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  return glowTex.t;
}

// altitude ceiling: faint holographic grid high up
{
  const t = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(120,220,255,0.9)'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); }, [24, 24]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = Math.PI / 2; m.position.y = CEIL_Y + 3; scene.add(m); G_.ceilMesh = m;
}

const padRings = [];
const passengers = [];
