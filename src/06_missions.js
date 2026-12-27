
// ===================== MISSIONS: passengers & combat =====================
const isPax = () => G_.mode === 'pax' || G_.mode === 'all';
const isCombat = () => G_.mode === 'combat' || G_.mode === 'all';

function padById(id) { return PADS.find((p) => p.id === id); }
function padUnder(p) { return PADS.find((q) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < PAD_R) || null; }
function nearestPad(p) { let b = null, bd = 1e9; for (const q of PADS) { const d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < bd) { bd = d; b = q; } } return b; }

function newMission(p) {
  if (!isPax()) { p.mission = null; return; }
  const here = padUnder(p) || nearestPad(p);
  // source: pad we are at if close, else nearest pad
  const src = here;
  let dst; do { dst = PADS[Math.floor(Math.random() * PADS.length)]; } while (dst === src);
  p.mission = { src: src.id, dst: dst.id, state: 'pickup', count: 0 };
}
function updateBeams() {
  for (const q of PADS) { q.beam.visible = false; q.srcBeam.visible = false; }
  if (!isPax()) return;
  for (const p of G_.players) {
    if (!p.mission) continue;
    if (p.mission.state === 'pickup') padById(p.mission.src).srcBeam.visible = true;
    else padById(p.mission.dst).beam.visible = true;
  }
}
function onLanded(p, soft, v) {
  if (!isPax() || !p.mission) return;
  const pad = padUnder(p);
  if (!pad) return;
  const sp = Math.hypot(p.vel.x, p.vel.z);
  if (p.mission.state === 'pickup' && pad.id === p.mission.src) {
    if (soft && sp < 5 && p.sys.door) boardPassengers(p, pad);
    else toast(p, ' LAND SLOWER & SOFTER TO PICK UP PASSENGERS (< 5 m/s)');
  } else if (p.mission.state === 'deliver' && pad.id === p.mission.dst) {
    if (soft && sp < 5 && p.sys.door) deliverPassengers(p, pad);
    else { toast(p, ' PASSENGERS SCARED! HARD LANDING — TRY A SOFT LANDING'); p.stars = Math.max(0, p.stars - 0); }
  }
}
function checkBoarding(p, dt) {
  // also allow boarding if already sitting still on the pad (e.g. spawned there)
  if (!isPax() || !p.mission || !p.alive || !p.onGround) return;
  const pad = padUnder(p); if (!pad) return;
  const sp = Math.hypot(p.vel.x, p.vel.z);
  if (sp >= 5) return;
  if (!p.sys.door) {
    const m = p.mission;
    if ((m.state === 'pickup' && pad.id === m.src) || (m.state === 'deliver' && pad.id === m.dst)) { p.doorHintT = (p.doorHintT || 0) + dt; if (p.doorHintT > 2.5) { p.doorHintT = 0; hint(p, ' OPEN DOOR TO ' + (m.state === 'pickup' ? 'BOARD' : 'DROP OFF') + ' PASSENGERS', 2.2); } }
    p.boardT = 0; return;
  }
  if (p.mission.state === 'pickup' && pad.id === p.mission.src) { p.boardT = (p.boardT || 0) + dt; if (p.boardT > 1.0) { p.boardT = 0; boardPassengers(p, pad); } }
  else if (p.mission.state === 'deliver' && pad.id === p.mission.dst && p.lastLand && p.lastLand.soft) { p.boardT = (p.boardT || 0) + dt; if (p.boardT > 0.6) { p.boardT = 0; deliverPassengers(p, pad); } }
  else p.boardT = 0;
}
function tryDoorService(p) {
  if (!isPax() || !p.mission || !p.onGround) return;
  const pad = padUnder(p); if (!pad) return;
  if (Math.hypot(p.vel.x, p.vel.z) >= 5) return;
  if (p.mission.state === 'pickup' && pad.id === p.mission.src) boardPassengers(p, pad);
  else if (p.mission.state === 'deliver' && pad.id === p.mission.dst) deliverPassengers(p, pad);
}
function boardPassengers(p, pad) {
  const n = Math.min(p.C.pax, 3 + Math.floor(Math.random() * 4));
  p.pax = n; p.mission.state = 'deliver'; p.mission.count = n;
  for (let k = 0; k < Math.min(n, pad.people.length); k++) pad.people[k].visible = false;
  setTimeout(() => { for (const q of pad.people) q.visible = true; }, 6000);
  toast(p, ' BOARDED ' + n + ' PASSENGERS AT PAD ' + pad.en.toUpperCase() + ' DELIVER TO PAD ' + padById(p.mission.dst).en.toUpperCase(), 3);
  SND.ok(); updateBeams();
  if (G_.tutorial) tutEvent('board');
}
function deliverPassengers(p, pad) {
  const n = p.pax; p.pax = 0;
  const stars = 3; p.delivered += n; p.stars += stars; p.coins += n * 10;
  G_.delivered += n; G_.coins += n * 10; G_.stars += stars;
  toast(p, ' DELIVERED ' + n + ' PASSENGERS TO PAD ' + pad.en.toUpperCase() + '!  +' + (n * 10) + ' COINS', 3.2);
  SND.ok();
  if (G_.online) netSend({ t: 'score', slot: p.slot, d: p.delivered });
  let dst; do { dst = PADS[Math.floor(Math.random() * PADS.length)]; } while (dst === pad);
  p.mission = { src: pad.id, dst: dst.id, state: 'pickup', count: 0 };
  updateBeams();
  if (G_.tutorial) tutEvent('deliver');
}

// ---------------- weapons ----------------
const shotGeo = new THREE.SphereGeometry(0.55, 8, 6);
function fireCannon(p) {
  if (!isCombat() || !p.alive || p.fireCd > 0) return;
  if (!p.sys.masterArm) { hint(p, ' MASTER ARM IS OFF', 1.5); return; }
  p.fireCd = 0.16;
  const fwd = fwdOf(p.yaw);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: p.slot === 0 ? 0x40e0ff : 0xfff060 }));
    const right = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
    m.position.copy(p.pos).addScaledVector(fwd, p.radius * 0.9).addScaledVector(right, s * 1.6); m.position.y += 2;
    m.scale.set(1, 1, 4);
    scene.add(m);
    const v = fwd.clone().multiplyScalar(220).add(p.vel);
    G_.shots.push({ m, vel: v, life: 2.2, owner: p, enemy: false });
  }
  SND.laser();
  if (G_.online) netSend({ t: 'fire', slot: p.slot });
}
function fireMissile(p) {
  if (!isCombat() || !p.alive || p.mslCd > 0) return;
  if (!p.sys.masterArm) { hint(p, ' MASTER ARM IS OFF', 1.5); return; }
  p.mslCd = 1.6;
  const fwd = fwdOf(p.yaw);
  const g = new THREE.Group();
  addMesh(g, new THREE.CylinderGeometry(0.3, 0.3, 2.4, 8), mat(0xeeeeee), 0, 0, 0, Math.PI / 2);
  addMesh(g, new THREE.ConeGeometry(0.3, 0.8, 8), mat(0xff3030), 0, 0, -1.6, -Math.PI / 2);
  g.position.copy(p.pos).addScaledVector(fwd, 2); g.position.y += 1.2; g.rotation.y = p.yaw;
  scene.add(g);
  // target: nearest alive enemy in front
  let tgt = null, bd = 1e9;
  for (const e of G_.enemies) { if (!e.alive) continue; const d = e.pos.distanceTo(p.pos); if (d < bd) { bd = d; tgt = e; } }
  G_.missiles.push({ m: g, vel: fwd.clone().multiplyScalar(70).add(p.vel), tgt, life: 6, owner: p, smokeT: 0 });
  SND.missile();
}
function stepShots(dt) {
  for (let i = G_.shots.length - 1; i >= 0; i--) {
    const s = G_.shots[i]; s.life -= dt;
    s.m.position.addScaledVector(s.vel, dt);
    const P = s.m.position; let dead = s.life <= 0 || P.y < 0 || Math.abs(P.x) > HALF || Math.abs(P.z) > HALF;
    if (!dead && !s.enemy) {
      for (const e of G_.enemies) {
        if (!e.alive) continue;
        if (P.distanceTo(e.pos) < e.radius + 1.5) { hitEnemy(e, 12, s.owner); burst(P, 0xffc040, 8, 10, 0.4); dead = true; break; }
      }
    }
    if (!dead && s.enemy) {
      for (const p of G_.players) {
        if (!p.alive) continue;
        const c = p.pos.clone(); c.y += 2.5;
        if (P.distanceTo(c) < p.radius * 0.8) { if (!(p.flareT > 0)) damagePlayerWeapon(p, 4); else burst(P, 0xfff0a0, 4, 6, 0.4); burst(P, 0xff6040, 8, 10, 0.4); dead = true; break; }
      }
    }
    if (dead) { scene.remove(s.m); G_.shots.splice(i, 1); }
  }
  for (let i = G_.missiles.length - 1; i >= 0; i--) {
    const s = G_.missiles[i]; s.life -= dt;
    if (s.tgt && s.tgt.alive) {
      const want = s.tgt.pos.clone().sub(s.m.position).normalize().multiplyScalar(110);
      s.vel.lerp(want, Math.min(1, dt * 2.5));
    } else s.vel.multiplyScalar(1 + dt * 0.5);
    s.m.position.addScaledVector(s.vel, dt);
    s.m.lookAt(s.m.position.clone().add(s.vel));
    s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.04; spawnSmoke(s.m.position, 0xcccccc, 1, false, 0.5); }
    const P = s.m.position; let dead = s.life <= 0 || P.y < 0 || Math.abs(P.x) > HALF || Math.abs(P.z) > HALF;
    if (P.y < 0 || Math.abs(P.x) > HALF || Math.abs(P.z) > HALF) burst(P, 0xffa040, 14, 14, 0.6);
    for (const e of G_.enemies) { if (dead || !e.alive) continue; if (P.distanceTo(e.pos) < e.radius + 3) { hitEnemy(e, 45, s.owner); fireball(P.clone()); SND.crunch(); dead = true; } }
    if (dead) { scene.remove(s.m); G_.missiles.splice(i, 1); }
  }
}
function damagePlayerWeapon(p, dmg) {
  if (p.shield > 0) { toast(p, ' SHIELD BLOCKED IT!'); return; }
  p.hull -= dmg * p.hullMax / 100 * (p.mode === 'x' ? 1 : 1) / Math.sqrt(p.C.armor);
  SND.hit(); addShake(p, 0.2);
  if (p.hull <= 0) { p.hull = 0; destroyCraft(p, { v: 0, kmh: 0, g: 0, level: 'hard', what: 'shot', side: 'nose' }, p.pos); }
}

// ---------------- enemies ----------------
function spawnEnemies(n) {
  clearEnemies();
  for (let i = 0; i < n; i++) {
    const kind = i % 3 === 2 ? 'interceptor' : 'drone';
    const mesh = buildEnemy(kind); scene.add(mesh);
    const a = (i / n) * Math.PI * 2 + 0.4;
    const e = { kind, mesh, pos: new THREE.Vector3(Math.cos(a) * rand(260, 480), rand(35, 90), Math.sin(a) * rand(260, 480)), vel: new THREE.Vector3(),
      yaw: rand(0, 6), hp: kind === 'drone' ? 40 : 70, hpMax: kind === 'drone' ? 40 : 70, alive: true, falling: false, radius: mesh.userData.radius,
      fireT: rand(2, 5), ang: { x: 0, y: 0, z: 0 }, smokeT: 0, orbit: rand(0, 6), speed: kind === 'drone' ? 28 : 45, id: i };
    G_.enemies.push(e);
  }
}
function clearEnemies() { for (const e of G_.enemies) scene.remove(e.mesh); G_.enemies = []; for (const s of G_.shots) scene.remove(s.m); G_.shots = []; for (const s of G_.missiles) scene.remove(s.m); G_.missiles = []; }
function hitEnemy(e, dmg, owner) {
  if (!e.alive || e.falling) return;
  e.hp -= dmg; SND.hit();
  if (e.hp <= 0) {
    e.falling = true; e.hp = 0;
    e.ang = { x: rand(-2, 2), y: rand(-4, 4), z: rand(2, 5) * (Math.random() < 0.5 ? -1 : 1) };
    if (owner) { owner.kills++; G_.kills++; toast(owner, ' ENEMY HIT! ENGINE DESTROYED — GOING DOWN...', 2); }
  } else if (owner && Math.random() < 0.3) toast(owner, ' HIT! ENEMY HP ' + Math.ceil(e.hp) + ' HP', 1);
}
function enemyCrash(e, v, point) {
  e.alive = false; e.mesh.visible = false;
  const fake = { vel: e.vel, slot: -1 };
  const kinds = ['nose', 'body', 'wingL', 'wingR', 'engine', 'tail', 'shard', 'shard', 'shard', 'shard', 'cockpit'];
  for (const k of kinds) spawnDebrisPiece(fake, e.pos, k, 0.8);
  fireball(e.pos.clone()); SND.boom();
  setTimeout(() => { if (G_.running && isCombat()) respawnEnemy(e); }, 5000);
}
function respawnEnemy(e) {
  const a = rand(0, 6.28);
  e.pos.set(Math.cos(a) * rand(300, 500), rand(40, 90), Math.sin(a) * rand(300, 500)); e.vel.set(0, 0, 0);
  e.hp = e.hpMax; e.alive = true; e.falling = false; e.mesh.visible = true; e.mesh.rotation.set(0, 0, 0);
}
function stepEnemies(dt) {
  if (!isCombat()) return;
  const players = G_.players.filter((p) => p.alive);
  for (const e of G_.enemies) {
    if (!e.alive) continue;
    if (e.falling) {
      // damaged engine: loses control, spirals down under gravity
      e.vel.y -= G * 0.8 * dt;
      const sp = Math.hypot(e.vel.x, e.vel.z) || e.speed * 0.6;
      e.yaw += e.ang.z * dt * 0.9;
      e.vel.x = Math.sin(e.yaw) * sp; e.vel.z = -Math.cos(e.yaw) * sp;
      e.pos.addScaledVector(e.vel, dt);
      e.mesh.rotation.z += e.ang.z * dt; e.mesh.rotation.x += e.ang.x * dt * 0.3;
      e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.05; spawnSmoke(e.pos, Math.random() < 0.5 ? 0x222 : 0xff6a1a, 1, Math.random() < 0.5, 1.2); }
      const lim = HALF - e.radius;
      if (e.pos.y <= 0.5 || Math.abs(e.pos.x) >= lim || Math.abs(e.pos.z) >= lim) { enemyCrash(e, e.vel.length(), e.pos); }
      e.mesh.position.copy(e.pos);
      continue;
    }
    // patrol / chase nearest player
    let tgt = null, bd = 1e9;
    for (const p of players) { const d = p.pos.distanceTo(e.pos); if (d < bd) { bd = d; tgt = p; } }
    e.orbit += dt * 0.3;
    let goal;
    if (tgt && bd < 520) {
      const away = bd < 90 ? -1 : 1;
      goal = tgt.pos.clone().add(new THREE.Vector3(Math.cos(e.orbit) * 120 * away, 12 + Math.sin(e.orbit * 2) * 8, Math.sin(e.orbit) * 120 * away));
    } else goal = new THREE.Vector3(Math.cos(e.orbit + e.id) * 380, 60, Math.sin(e.orbit * 0.7 + e.id) * 380);
    goal.x = clamp(goal.x, -HALF + 60, HALF - 60); goal.z = clamp(goal.z, -HALF + 60, HALF - 60); goal.y = clamp(goal.y, 15, CEIL_Y - 20);
    const dir = goal.sub(e.pos); const d = dir.length();
    if (d > 0.1) dir.multiplyScalar(Math.min(e.speed, d * 1.2) / d);
    e.vel.lerp(dir, Math.min(1, dt * 1.5));
    e.pos.addScaledVector(e.vel, dt);
    const hs = Math.hypot(e.vel.x, e.vel.z);
    if (hs > 1) { const ty = Math.atan2(e.vel.x, -e.vel.z); e.yaw += wrapPi(ty - e.yaw) * Math.min(1, dt * 3); }
    e.mesh.position.copy(e.pos); e.mesh.rotation.set(0, e.yaw, clamp(-wrapPi(e.yaw - (e.pyaw || e.yaw)) * 8, -0.6, 0.6)); e.pyaw = e.yaw;
    // damaged enemies smoke
    if (e.hp < e.hpMax * 0.5) { e.smokeT -= dt; if (e.smokeT <= 0) { e.smokeT = 0.1; spawnSmoke(e.pos, 0x444444, 1); } }
    // fire at players
    e.fireT -= dt;
    if (tgt && e.fireT <= 0 && bd < 380) {
      e.fireT = e.kind === 'drone' ? rand(2.2, 3.6) : rand(1.6, 2.8);
      const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: 0xff4040 }));
      m.position.copy(e.pos); scene.add(m);
      const aim = tgt.pos.clone().add(new THREE.Vector3(0, 2.5, 0)).addScaledVector(tgt.vel, bd / 150).sub(e.pos).normalize().multiplyScalar(150);
      G_.shots.push({ m, vel: aim, life: 3, enemy: true });
      SND.elaser();
    }
    // enemy hits player by ramming
    for (const p of players) { if (p.pos.distanceTo(e.pos) < p.radius + e.radius) { const rel = p.vel.clone().sub(e.vel).length(); if (rel > 5) { hitEnemy(e, 50, p); } } }
  }
}

function dropFlares(p) {
  if (!isCombat() || !p.alive || p.flareCd > 0) return;
  p.flareCd = 4; p.flareT = 3;
  for (let k = 0; k < 8; k++) { const q = p.pos.clone().add(new THREE.Vector3(rand(-3, 3), rand(0, 2), rand(2, 6))); burst(q, 0xfff0a0, 6, 8, 1.2); spawnSmoke(q, 0xffd060, 1, true, 1.5); }
  sndNoise(0.6, 2000, 400, 0.3);
  toast(p, ' FLARES! Enemy fire diverted for 3 s', 1.6);
}
