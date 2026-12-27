
// ===================== IMPACT PHYSICS, DAMAGE, DESTRUCTION =====================
const PART_EN = { nose: 'NOSE', wingL: 'LEFT WING', wingR: 'RIGHT WING', engine: 'ENGINE', tail: 'TAIL' };
function armorOf(p) { return p.C.armor; }

// generic impact resolver for players. n = surface normal pointing away from surface toward craft (horizontal or vertical)
function applyImpact(p, vImpact, n, point, what, side) {
  if (vImpact < 1.5) return 'none';
  const key = what + side;
  const now = G_.time;
  if (p.cool[key] && now - p.cool[key] < 0.45) return 'cool';
  p.cool[key] = now;
  const kmh = Math.round(vImpact * 3.6);
  // estimated G: deceleration over crush distance ~1.2m
  const gF = Math.round((vImpact * vImpact) / (2 * 1.2 * G));
  const arm = armorOf(p);
  let level;
  if (vImpact >= 24) level = 'hard';
  else if (vImpact >= 13) level = 'medium';
  else if (vImpact >= 5) level = 'light';
  else level = 'bump';
  const rec = { v: vImpact, kmh, g: gF, level, what, side, t: now };
  p.lastImpact = rec; p.impacts.push(rec); if (p.impacts.length > 20) p.impacts.shift();
  if (level === 'bump') { SND.bump(); burst(point, 0xfff2a0, 4, 6, 0.4); return level; }
  if (level === 'hard') {
    destroyCraft(p, rec, point);
    return level;
  }
  let dmg;
  if (level === 'light') { dmg = (5 + (vImpact - 5) / 8 * 10) / arm; SND.scrape(); burst(point, 0xffd060, 14, 14, 0.6); addShake(p, 0.25); }
  else { dmg = (25 + (vImpact - 13) / 11 * 30) / arm; SND.crunch(); burst(point, 0xffc040, 40, 22, 0.9); burst(point, 0xff6020, 12, 10, 0.6); addShake(p, 0.8); }
  dmg = Math.round(dmg);
  p.hull -= dmg * p.hullMax / 100;
  let partTxt = '';
  if (level === 'medium') {
    const part = side === 'nose' ? 'nose' : side === 'left' ? 'wingL' : side === 'right' ? 'wingR' : side === 'tail' ? 'tail' : side === 'bottom' ? 'engine' : 'nose';
    p.parts[part] = Math.max(0.1, p.parts[part] - rand(0.35, 0.6));
    partTxt = ' · ' + PART_EN[part] + ' DAMAGED';
    if (part === 'engine' || Math.random() < 0.5) p.sys.fire = true;
    if (p.ui) p.ui.glassDmg = Math.min(2, (p.ui.glassDmg || 0) + 1);
    // break off a small sub-piece
    spawnDebrisPiece(p, point, part, 0.45);
    // angular recoil spin
    p.angVel.yaw += (side === 'left' ? -1 : side === 'right' ? 1 : rand(-1, 1)) * vImpact * 0.06;
  } else {
    p.angVel.yaw += rand(-1, 1) * vImpact * 0.02;
  }
  const label = level === 'light' ? ' LIGHT IMPACT' : ' MEDIUM CRASH';
  toast(p, label + ' ' + kmh + ' km/h (~' + gF + ' G) (-' + dmg + '% HULL)' + partTxt, level === 'medium' ? 2.6 : 1.8);
  if (p.hull <= 0) { p.hull = 0; destroyCraft(p, rec, point); }
  return level;
}

function collideWalls(p) {
  const lim = HALF - p.radius;
  const checks = [
    { over: p.pos.x - lim, n: new THREE.Vector3(-1, 0, 0), axis: 'x', sgn: 1 },
    { over: -lim - p.pos.x, n: new THREE.Vector3(1, 0, 0), axis: 'x', sgn: -1 },
    { over: p.pos.z - lim, n: new THREE.Vector3(0, 0, -1), axis: 'z', sgn: 1 },
    { over: -lim - p.pos.z, n: new THREE.Vector3(0, 0, 1), axis: 'z', sgn: -1 },
  ];
  let near = Infinity;
  for (const c of checks) {
    near = Math.min(near, -c.over);
    if (c.over <= 0) continue;
    p.pos[c.axis] -= c.sgn * c.over;
    const vn = -(p.vel.x * c.n.x + p.vel.z * c.n.z); // speed into the wall
    const point = p.pos.clone().addScaledVector(c.n, -p.radius); point.y += 2.5;
    if (vn > 0) {
      // which side of the craft hit? compare wall normal with heading
      const fwd = fwdOf(p.yaw); const right = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
      const dn = c.n.x * fwd.x + c.n.z * fwd.z; const dr = c.n.x * right.x + c.n.z * right.z;
      const side = Math.abs(dn) >= Math.abs(dr) ? (dn < 0 ? 'nose' : 'tail') : (dr < 0 ? 'right' : 'left');
      // bounce
      const e = vn > 13 ? 0.25 : 0.45;
      p.vel.x += c.n.x * vn * (1 + e); p.vel.z += c.n.z * vn * (1 + e);
      // friction along wall
      p.vel.x *= 0.92; p.vel.z *= 0.92;
      applyImpact(p, vn, c.n, point, 'wall', side);
      if (!p.alive) return;
    }
  }
  p.wallDist = near;
}
function groundContact(p) {
  if (p.pos.y > 0) { if (p.onGround && p.pos.y > 0.05) p.onGround = false; return; }
  const vy = p.vel.y;
  p.pos.y = 0;
  if (p.onGround) { p.vel.y = 0; return; }
  if (vy > 0.5) return; // just rotated / lifting off: climbing away from the runway
  const vImpact = -vy;
  p.onGround = true; p.vel.y = 0;
  if (!p.sys.gear) {
    const pt = p.pos.clone(); pt.y = 0.3;
    toast(p, ' GEAR UP LANDING! BELLY SCRAPE', 2.2);
    applyImpact(p, Math.max(vImpact, 9) + 4, new THREE.Vector3(0, 1, 0), pt, 'belly', 'bottom');
    burst(pt, 0xffc040, 30, 16, 0.8);
    p.lastLand = { v: vImpact, soft: false, t: G_.time };
    return;
  }
  const point = p.pos.clone(); point.y = 0.3;
  const bankAbs = Math.abs(wrapPi(p.roll)), steepNose = p.pitch < -0.35;
  if (vImpact < 10 && bankAbs < 0.6 && !steepNose) { // forgiving touchdown for gentle landings
    if (p.wasAir) { toast(p, ' SOFT LANDING (' + (vImpact * 3.6).toFixed(0) + ' km/h down)'); if (vImpact > 1) SND.bump(); }
    p.wasAir = false; p.lastLand = { v: vImpact, soft: true, t: G_.time };
    onLanded(p, true, vImpact);
  } else if (vImpact <= 16 && bankAbs < 0.8 && !steepNose) {
    p.wasAir = false; toast(p, ' HARD LANDING ' + Math.round(vImpact * 3.6) + ' km/h'); SND.bump(); burst(point, 0xccbb99, 10, 8, 0.5); addShake(p, 0.3);
    p.lastLand = { v: vImpact, soft: false, t: G_.time };
    onLanded(p, false, vImpact);
  } else {
    p.wasAir = false; p.lastLand = { v: vImpact, soft: false, t: G_.time };
    const lvl = applyImpact(p, vImpact, new THREE.Vector3(0, 1, 0), point, 'ground', 'bottom');
    if (p.alive && vImpact < 24) { p.vel.y = vImpact * 0.2; p.onGround = false; }
    onLanded(p, false, vImpact);
  }
}
function collideCrafts(p) {
  const others = [];
  for (const q of G_.players) if (q !== p && q.alive) others.push(q);
  for (const id in G_.remotes) { const r = G_.remotes[id]; if (r.alive !== false) others.push(r); }
  for (const q of others) {
    const dx = p.pos.x - q.pos.x, dz = p.pos.z - q.pos.z, dy = p.pos.y - q.pos.y;
    const rr = p.radius + (q.radius || 5);
    const d = Math.hypot(dx, dz);
    if (d < rr && Math.abs(dy) < 5 && d > 0.001) {
      const nx = dx / d, nz = dz / d;
      const push = (rr - d);
      p.pos.x += nx * push * 0.6; p.pos.z += nz * push * 0.6;
      const rvx = p.vel.x - (q.vel ? q.vel.x : 0), rvz = p.vel.z - (q.vel ? q.vel.z : 0);
      const vn = -(rvx * nx + rvz * nz);
      if (vn > 0) {
        p.vel.x += nx * vn * 1.3; p.vel.z += nz * vn * 1.3;
        const pt = p.pos.clone().add(new THREE.Vector3(-nx * p.radius, 2.5, -nz * p.radius));
        applyImpact(p, vn * 0.8, new THREE.Vector3(nx, 0, nz), pt, 'craft', 'nose');
      }
    }
  }
}

// ---------------- debris ----------------
const debrisGeoCache = {};
function debrisMesh(kind, color) {
  let geo;
  if (kind === 'nose') geo = new THREE.ConeGeometry(1.4, 3.2, 8);
  else if (kind === 'wingL' || kind === 'wingR') geo = new THREE.BoxGeometry(5, 0.3, 2.8);
  else if (kind === 'engine') geo = new THREE.CylinderGeometry(0.9, 1.1, 2.8, 10);
  else if (kind === 'tail') geo = new THREE.BoxGeometry(0.4, 3, 2.2);
  else if (kind === 'body') geo = new THREE.CapsuleGeometry(1.6, 3.5, 4, 10);
  else if (kind === 'cockpit') geo = new THREE.SphereGeometry(1.3, 10, 8);
  else geo = new THREE.TetrahedronGeometry(rand(0.6, 1.5));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.4 }));
  if (kind === 'nose') m.rotation.x = -Math.PI / 2;
  return m;
}
function spawnDebrisPiece(p, at, kind, scale, extra) {
  const color = kind === 'shard' ? [0x9aa5b1, 0x555f6b, 0xd0d6dc][Math.floor(Math.random() * 3)] : 0xb0b8c2;
  const m = debrisMesh(kind, color); if (scale) m.scale.setScalar(scale);
  m.position.copy(at || p.pos).add(new THREE.Vector3(rand(-2, 2), rand(1, 4), rand(-2, 2)));
  m.rotation.set(rand(0, 6), rand(0, 6), rand(0, 6));
  scene.add(m);
  const v = p.vel.clone().multiplyScalar(rand(0.35, 0.8));
  v.x += rand(-14, 14); v.z += rand(-14, 14); v.y += rand(6, 20);
  if (extra) v.add(extra);
  m.scale.multiplyScalar(kind === 'shard' ? 1.6 : 1.35);
  const d = { mesh: m, vel: v, ang: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)), life: rand(9, 14), r: 1.2 * (scale || 1), fire: kind !== 'shard' || Math.random() < 0.5, smokeT: 0, owner: p.slot };
  G_.debris.push(d);
  return d;
}
function stepDebris(dt) {
  for (let i = G_.debris.length - 1; i >= 0; i--) {
    const d = G_.debris[i]; d.life -= dt;
    d.vel.y -= G * dt; d.vel.multiplyScalar(Math.exp(-0.25 * dt));
    d.mesh.position.addScaledVector(d.vel, dt);
    d.mesh.rotation.x += d.ang.x * dt; d.mesh.rotation.y += d.ang.y * dt; d.mesh.rotation.z += d.ang.z * dt;
    const P = d.mesh.position;
    if (P.y < d.r * 0.6) { P.y = d.r * 0.6; if (d.vel.y < 0) { d.vel.y = -d.vel.y * 0.42; if (Math.abs(d.vel.y) < 1.2) d.vel.y = 0; } d.vel.x *= 0.9; d.vel.z *= 0.9; d.ang.multiplyScalar(0.8); }
    const lim = HALF - d.r;
    if (P.x > lim) { P.x = lim; d.vel.x = -Math.abs(d.vel.x) * 0.45; d.ang.multiplyScalar(-0.7); }
    if (P.x < -lim) { P.x = -lim; d.vel.x = Math.abs(d.vel.x) * 0.45; }
    if (P.z > lim) { P.z = lim; d.vel.z = -Math.abs(d.vel.z) * 0.45; }
    if (P.z < -lim) { P.z = -lim; d.vel.z = Math.abs(d.vel.z) * 0.45; }
    d.smokeT -= dt;
    if (d.fire && d.smokeT <= 0 && d.life > 3) { d.smokeT = 0.07; spawnSmoke(P, Math.random() < 0.4 ? 0xff7a1a : 0x333333, 1, Math.random() < 0.4, 0.8); }
    if (d.life <= 0) { scene.remove(d.mesh); G_.debris.splice(i, 1); }
    else if (d.life < 1.5) { d.mesh.scale.multiplyScalar(Math.exp(-dt * 1.5)); }
  }
}

function destroyCraft(p, rec, point) {
  if (!p.alive) return;
  p.alive = false; p.hull = 0; G_.crashes++;
  p.crashInfo = rec;
  const at = point || p.pos;
  // break into 10-14 real 3D parts
  const kinds = ['nose', 'cockpit', 'body', 'wingL', 'wingR', 'engine', 'engine', 'tail', 'shard', 'shard', 'shard', 'shard'];
  if (Math.random() < 0.6) kinds.push('shard'); if (Math.random() < 0.4) kinds.push('body');
  const rebound = new THREE.Vector3();
  if (rec && rec.what === 'wall') { rebound.copy(p.vel).multiplyScalar(-0.3); }
  for (const k of kinds) spawnDebrisPiece(p, p.pos, k, k === 'shard' ? 1 : 0.9, rebound);
  p.mesh.visible = false;
  fireball(p.pos.clone().add(new THREE.Vector3(0, 2, 0)));
  SND.boom(); addShake(p, 1.6);
  flashScreen(0.7);
  showCrashReport(p, rec);
  if (G_.online) netSend({ t: 'crash', slot: p.slot, x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z) });
}
function respawnPlayer(p) {
  if (p.alive) { // repair in place if not crashed: reset to pad area
    resetPlayer(p, true); toast(p, ' REPAIRED — HULL 100%'); return;
  }
  resetPlayer(p, true);
  toast(p, ' REPAIR / RESPAWN — HULL 100%');
  SND.ok();
}

// ---------------- particles / fx ----------------
const smokeTexRef = () => glowTex();
function spawnSmoke(pos, color, n, fire, size) {
  for (let k = 0; k < n; k++) {
    if (G_.parts.length > 700) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTexRef(), color, transparent: true, opacity: fire ? 0.9 : 0.55, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending }));
    const sc = (size || 1) * rand(2.5, 4.5); s.scale.set(sc, sc, 1);
    s.position.copy(pos).add(new THREE.Vector3(rand(-0.6, 0.6), rand(-0.3, 0.6), rand(-0.6, 0.6)));
    scene.add(s);
    G_.parts.push({ s, vel: new THREE.Vector3(rand(-1.5, 1.5), rand(2, 5), rand(-1.5, 1.5)), life: fire ? rand(0.3, 0.6) : rand(1.4, 2.6), max: 2.6, grow: fire ? 2 : 3.5, fire });
  }
}
function burst(pos, color, n, speed, life) {
  for (let k = 0; k < n; k++) {
    if (G_.parts.length > 800) return;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTexRef(), color: Math.random() < 0.3 ? 0xffffff : color, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    const sc = rand(0.5, 1.3); s.scale.set(sc, sc, 1); s.position.copy(pos);
    scene.add(s);
    const v = new THREE.Vector3(rand(-1, 1), rand(-0.2, 1), rand(-1, 1)).normalize().multiplyScalar(rand(speed * 0.3, speed));
    G_.parts.push({ s, vel: v, life: life * rand(0.6, 1.2), max: life, grow: 0, spark: true });
  }
}
function fireball(pos) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  ball.position.copy(pos); scene.add(ball); G_.fx.push({ m: ball, t: 0, dur: 0.9, kind: 'ball' });
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xfff0b0, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
  core.position.copy(pos); core.scale.set(30, 30, 1); scene.add(core); G_.fx.push({ m: core, t: 0, dur: 0.5, kind: 'core' });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(pos); ring.position.y = Math.max(0.5, pos.y - 1); scene.add(ring); G_.fx.push({ m: ring, t: 0, dur: 1.2, kind: 'ring' });
  const ring2 = ring.clone(); ring2.material = ring.material.clone(); ring2.rotation.set(0, 0, 0); scene.add(ring2); G_.fx.push({ m: ring2, t: 0, dur: 1.0, kind: 'ring' });
  burst(pos, 0xffa030, 60, 35, 1.2); burst(pos, 0xffe080, 30, 20, 0.8);
  for (let k = 0; k < 26; k++) spawnSmoke(pos.clone().add(new THREE.Vector3(rand(-3, 3), rand(0, 8), rand(-3, 3))), k % 3 ? 0x2a2a2a : 0x555555, 1, false, 2.5);
  for (let k = 0; k < 10; k++) spawnSmoke(pos.clone().add(new THREE.Vector3(rand(-2, 2), rand(0, 3), rand(-2, 2))), 0xff6a1a, 1, true, 3);
}
function stepFx(dt) {
  for (let i = G_.parts.length - 1; i >= 0; i--) {
    const q = G_.parts[i]; q.life -= dt;
    if (q.spark) q.vel.y -= 18 * dt;
    q.s.position.addScaledVector(q.vel, dt);
    const f = Math.max(0, q.life / q.max);
    q.s.material.opacity = (q.spark ? 1 : q.fire ? 0.9 : 0.55) * f;
    if (q.grow) q.s.scale.multiplyScalar(1 + q.grow * dt * 0.3);
    if (q.life <= 0) { scene.remove(q.s); q.s.material.dispose(); G_.parts.splice(i, 1); }
  }
  for (let i = G_.fx.length - 1; i >= 0; i--) {
    const f = G_.fx[i]; f.t += dt; const k = f.t / f.dur;
    if (f.kind === 'ball') { f.m.scale.setScalar(1 + k * 4.5); f.m.material.opacity = 0.95 * (1 - k); f.m.position.y += dt * 4; }
    else if (f.kind === 'core') { f.m.scale.setScalar(30 + k * 60); f.m.material.opacity = 1 - k; }
    else if (f.kind === 'ring') { f.m.scale.setScalar(1 + k * 32); f.m.material.opacity = 0.9 * (1 - k); }
    if (k >= 1) { scene.remove(f.m); G_.fx.splice(i, 1); }
  }
}
function flashScreen(a) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = String(a); requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = '0'; }); }
function addShake(p, amt) { G_.shake[p.slot] = Math.min(2.5, (G_.shake[p.slot] || 0) + amt); }
