
// ===================== BUILDING / TRAIN COLLISIONS, SIM RATE, DEST, AI AIRLINERS, FLOATING ORIGIN RENDER =====================
const CAUSE_EXTRA = { building: 'BUILDING IMPACT', terminal: 'TERMINAL IMPACT', tower: 'CONTROL TOWER IMPACT', hangar: 'HANGAR IMPACT', tunnel: 'TUNNEL WALL IMPACT', bridge: 'BRIDGE IMPACT', train: 'TRAIN IMPACT' };
Object.assign(CAUSE, CAUSE_EXTRA);

function hitSolid(p, n, vn, what) {
  const point = p.pos.clone().addScaledVector(n, -p.radius); point.y += 2;
  const fwd = fwdOf(p.yaw); const right = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
  const dn = n.x * fwd.x + n.z * fwd.z; const dr = n.x * right.x + n.z * right.z;
  let side = Math.abs(dn) >= Math.abs(dr) ? (dn < 0 ? 'nose' : 'tail') : (dr < 0 ? 'right' : 'left');
  if (Math.abs(n.y) > 0.7) side = n.y > 0 ? 'bottom' : 'top';
  const e = vn > 13 ? 0.25 : 0.45;
  if (vn > 0) {
    p.vel.addScaledVector(n, vn * (1 + e));
    p.vel.x *= 0.92; p.vel.z *= 0.92;
    applyImpact(p, vn, n, point, what, side);
  }
}

function collideSolids(p) {
  if (!p.alive) return;
  const R = p.radius;
  const px = p.pos.x, pz = p.pos.z, py = p.pos.y;
  // only check solids near BKK region or near streamed airports: quick reject by distance to nearest solid airport
  for (const b of SOLIDS) {
    if (px < b.x0 - R - 5 || px > b.x1 + R + 5 || pz < b.z0 - R - 5 || pz > b.z1 + R + 5) continue;
    if (py > b.y1 + R || py + 0.5 < b.y0 - R) continue;
    // closest point on box
    const cx = clamp(px, b.x0, b.x1), cz = clamp(pz, b.z0, b.z1);
    const cyTop = b.y1;
    const inside = cx === px && cz === pz;
    let n = new THREE.Vector3(), pen = 0;
    if (!inside) {
      const dx = px - cx, dz = pz - cz;
      const d = Math.hypot(dx, dz);
      if (d >= R) continue;
      // if above roof and closer vertically, land on roof
      if (py >= cyTop && cyTop - py < R * 0.6 && d < 0.001) continue;
      n.set(dx / (d || 1), 0, dz / (d || 1)); pen = R - d;
    } else {
      // inside footprint: push out via nearest side, or up onto roof if coming from above
      if (py >= cyTop - 1.5 && p.vel.y <= 0.5) {
        p.pos.y = cyTop; p.vel.y = Math.max(0, p.vel.y); continue;
      }
      const dl = px - b.x0, dr = b.x1 - px, db = pz - b.z0, df = b.z1 - pz;
      const m = Math.min(dl, dr, db, df);
      if (m === dl) n.set(-1, 0, 0); else if (m === dr) n.set(1, 0, 0); else if (m === db) n.set(0, 0, -1); else n.set(0, 0, 1);
      pen = m + R;
    }
    p.pos.addScaledVector(n, pen);
    const vn = -p.vel.dot(n);
    hitSolid(p, n, vn, b.kind);
    if (!p.alive) return;
  }
  // train cars (oriented boxes)
  for (const t of G_.trainSolids) {
    if (Math.abs(px - t.x) > 20 || Math.abs(pz - t.z) > 20 || py > t.y1 + 1) continue;
    const c = Math.cos(-t.ang), s = Math.sin(-t.ang);
    const dx = px - t.x, dz = pz - t.z;
    // local: forward along ang => local z
    const lx = dx * Math.cos(t.ang) - dz * Math.sin(t.ang);
    const lz = dx * Math.sin(t.ang) + dz * Math.cos(t.ang);
    const qx = clamp(lx, -t.hw, t.hw), qz = clamp(lz, -t.hl, t.hl);
    const ex = lx - qx, ez = lz - qz; const d = Math.hypot(ex, ez);
    let nlx, nlz, pen;
    if (d > 1e-4) { if (d >= R) continue; nlx = ex / d; nlz = ez / d; pen = R - d; }
    else { const a = t.hw - Math.abs(lx), b2 = t.hl - Math.abs(lz); if (a < b2) { nlx = Math.sign(lx) || 1; nlz = 0; pen = a + R; } else { nlx = 0; nlz = Math.sign(lz) || 1; pen = b2 + R; } }
    const nx = nlx * Math.cos(t.ang) + nlz * Math.sin(t.ang);
    const nz = -nlx * Math.sin(t.ang) + nlz * Math.cos(t.ang);
    const n = new THREE.Vector3(nx, 0, nz);
    p.pos.addScaledVector(n, pen);
    hitSolid(p, n, -p.vel.dot(n) + TRAIN.speed * 0.3, 'train');
    if (!p.alive) return;
  }
}

// ---------- destination & sim rate ----------
G_.dest = 1; // DMK by default
G_.simRate = 1;
const SIM_RATES = [1, 10, 50, 200];
function nearestAirportDist(p) { let d = Infinity, a0 = null; for (const a of AIRPORTS) { const q = Math.hypot(a.x - p.pos.x, a.z - p.pos.z); if (q < d) { d = q; a0 = a; } } return { d, a: a0 }; }
function cycleDest(p) { G_.dest = (G_.dest + 1) % AIRPORTS.length; const a = AIRPORTS[G_.dest]; toast(p, 'DEST ' + a.code + ' — ' + fmtKm(Math.hypot(a.x - p.pos.x, a.z - p.pos.z)), 2); SND.click && SND.click(); }
function cycleSimRate(p) { const i = SIM_RATES.indexOf(G_.simRate); G_.simRate = SIM_RATES[(i + 1) % SIM_RATES.length]; const nd = nearestAirportDist(p); if (G_.simRate > 1 && (nd.d < 12000 || p.pos.y < 150)) { G_.simRate = 1; toast(p, 'SIM RATE 1X — ONLY ABOVE 150 M AND 12 KM FROM AIRPORTS', 2.2); } else toast(p, 'SIM RATE ' + G_.simRate + 'X', 1.5); }
function fmtKm(m) { return m < 10000 ? (m / 1000).toFixed(1) + ' KM' : Math.round(m / 1000).toLocaleString('en-US') + ' KM'; }
function updateSimRate(p) {
  if (G_.simRate === 1) return;
  const nd = nearestAirportDist(p);
  if (nd.d < 12000 || p.pos.y < 150 || !p.alive) { G_.simRate = 1; toast(p, 'SIM RATE AUTO RESET TO 1X', 2); }
}
function destInfo(p) {
  const a = AIRPORTS[G_.dest];
  const dx = a.x - p.pos.x, dz = a.z - p.pos.z;
  const brg = (Math.atan2(dx, -dz) * 180 / Math.PI + 360) % 360;
  const rel = wrapPi((brg * Math.PI / 180) - p.yaw);
  return { a, dist: Math.hypot(dx, dz), brg, rel };
}

// ---------- AI commercial airliners: 10 - realPlayers ----------
const AIRLINERS = [];
function realPlayerCount() { return Math.max(1, G_.players.length) + Object.keys(G_.remotes || {}).length; }
function airlinerTarget() { return Math.max(0, 10 - realPlayerCount()); }
function makeAirliner(i) {
  const C = CRAFTS[i % 2 ? 7 : 6];
  const tint = [0x1f4fa3, 0xb08d2a, 0xc62828, 0x2e7d32, 0x6a1b9a][i % 5];
  const model = hsGetCraft(CRAFTS.indexOf(C), tint, true);
  const mesh = new THREE.Group(); mesh.add(model); scene.add(mesh);
  const from = AIRPORTS[i % AIRPORTS.length], to = AIRPORTS[(i * 3 + 1) % AIRPORTS.length];
  const a = { mesh, model, C, tint, from, to, pos: new THREE.Vector3(), yaw: 0, alt: 600 + (i % 5) * 250, spd: 220, t: Math.random() };
  AIRLINERS.push(a);
  placeAirliner(a, Math.random());
  return a;
}
function placeAirliner(a, t) {
  a.t = t;
  a.pos.set(a.from.x + (a.to.x - a.from.x) * t, a.alt, a.from.z + (a.to.z - a.from.z) * t);
  a.yaw = Math.atan2(a.to.x - a.from.x, -(a.to.z - a.from.z));
}
function stepAirliners(dt) {
  const want = G_.running ? airlinerTarget() : 0;
  while (AIRLINERS.length < want) makeAirliner(AIRLINERS.length);
  while (AIRLINERS.length > want) { const a = AIRLINERS.pop(); scene.remove(a.mesh); }
  for (const a of AIRLINERS) {
    const D = Math.hypot(a.to.x - a.from.x, a.to.z - a.from.z) || 1;
    a.t += a.spd * dt / D;
    if (a.t >= 1) { const f = a.from; a.from = a.to; a.to = f; a.t = 0; }
    placeAirliner(a, a.t);
    // altitude profile: descend near endpoints
    const edge = Math.min(a.t, 1 - a.t) * D;
    a.pos.y = Math.max(3, Math.min(a.alt, edge * 0.08));
    a.mesh.position.copy(a.pos);
    a.mesh.rotation.set(0, a.yaw, 0);
    hsSetAirlinerLOD(a);
    // collision with players
    for (const p of G_.players) {
      if (!p.alive) continue;
      const d = p.pos.distanceTo(a.pos.clone().add(new THREE.Vector3(0, 3, 0)));
      if (d < p.radius + 12) {
        const n = p.pos.clone().sub(a.pos).setY(0); if (n.lengthSq() < 1e-3) n.set(1, 0, 0); n.normalize();
        const vn = Math.max(8, -p.vel.dot(n) + a.spd * 0.5);
        p.pos.addScaledVector(n, p.radius + 12 - d + 0.5);
        hitSolid(p, n, vn, 'craft');
      }
    }
  }
}

// ---------- floating origin: shift dynamic objects for rendering, restore after ----------
const SHIFTED = [];
function shiftForRender(o) { SHIFTED.push(o, o.position.x, o.position.z); o.position.x -= ORIGIN.x; o.position.z -= ORIGIN.z; }
function beginRenderOrigin(viewPos) {
  updateWorldStreaming(viewPos.x, viewPos.z);
  SHIFTED.length = 0;
  for (const p of G_.players) if (p.mesh) shiftForRender(p.mesh);
  for (const id in G_.remotes) { const r = G_.remotes[id]; if (r.mesh) shiftForRender(r.mesh); }
  for (const e of G_.enemies) if (e.mesh) shiftForRender(e.mesh);
  for (const d of G_.debris) if (d.mesh) shiftForRender(d.mesh);
  for (const s of G_.shots) if (s.m) shiftForRender(s.m);
  for (const s of G_.missiles) if (s.m) shiftForRender(s.m);
  for (const s of G_.parts) if (s.m) shiftForRender(s.m); else if (s.mesh) shiftForRender(s.mesh);
  for (const s of G_.fx) if (s.m) shiftForRender(s.m); else if (s.mesh) shiftForRender(s.mesh);
  for (const a of AIRLINERS) shiftForRender(a.mesh);
}
function endRenderOrigin() {
  for (let i = 0; i < SHIFTED.length; i += 3) { const o = SHIFTED[i]; o.position.x = SHIFTED[i + 1]; o.position.z = SHIFTED[i + 2]; }
  SHIFTED.length = 0;
}
function renderView(cam) {
  const saved = [cam.position.x, cam.position.z];
  beginRenderOrigin(cam.position);
  cam.position.x -= ORIGIN.x; cam.position.z -= ORIGIN.z;
  renderer.render(scene, cam);
  cam.position.x = saved[0]; cam.position.z = saved[1];
  endRenderOrigin();
}
