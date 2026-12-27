
// ===================== PLAYERS & NEWTONIAN FLIGHT / DRIVING PHYSICS =====================
function makeInput() { return { thr: false, brk: false, left: false, right: false, up: false, down: false, fire: false, missile: false, sx: 0, sy: 0 }; }

function createPlayer(slot, craftIdx, local) {
  const C = CRAFTS[craftIdx];
  const p = {
    slot, craftIdx, C, local, name: PNAMES[slot],
    pos: new THREE.Vector3(), vel: new THREE.Vector3(),
    yaw: 0, pitch: 0, roll: 0, angVel: { yaw: 0, pitch: 0, roll: 0 },
    mass: C.mass, onGround: true, hull: C.hull, hullMax: C.hull, alive: true,
    parts: { nose: 1, wingL: 1, wingR: 1, engine: 1, tail: 1 },
    stab: S.stab, input: makeInput(), radius: 5, gear: 1.6,
    cool: {}, lastImpact: null, impacts: [], pax: 0, mission: null, delivered: 0, coins: 0, stars: 0,
    fireCd: 0, mslCd: 0, shield: 0, shieldCd: 0, kills: 0, respawnT: 0, crashInfo: null, airT: 0, wasAir: false, landMsgT: 0,
    mesh: null, tilt: new THREE.Group(), smokeT: 0, ceilWarn: 0, wallWarn: 0,
  };
  p.mesh = new THREE.Group(); p.mesh.add(p.tilt); scene.add(p.mesh);
  setCraftModel(p, craftIdx);
  return p;
}
function setCraftModel(p, craftIdx) {
  p.craftIdx = craftIdx; p.C = CRAFTS[craftIdx];
  while (p.tilt.children.length) p.tilt.remove(p.tilt.children[0]);
  const m = buildCraft(craftIdx, G_.online || G_.split ? PCOLS[p.slot] : null);
  p.tilt.add(m); p.model = m; p.radius = m.userData.radius; p.gear = m.userData.gear;
  p.mass = p.C.mass;
}
function spawnPos(slot) {
  // start on the central apron, facing north (-Z) toward the far wall... actually facing Alpha pad (-Z)
  const xs = [-18, 18, -54, 54];
  return { x: xs[slot % 4], z: 40 };
}
function resetPlayer(p, full) {
  const s = spawnPos(p.slot);
  p.pos.set(s.x, 0, s.z); p.vel.set(0, 0, 0); p.yaw = 0; p.pitch = 0; p.roll = 0; p.angVel = { yaw: 0, pitch: 0, roll: 0 };
  p.onGround = true; p.alive = true; p.crashInfo = null;
  if (full !== false) { p.hull = p.hullMax = p.C.hull; p.parts = { nose: 1, wingL: 1, wingR: 1, engine: 1, tail: 1 }; }
  p.cool = {}; p.mesh.visible = true; p.tilt.rotation.set(0, 0, 0);
  restorePartsVisual(p);
  if (p.ui) p.ui.q('crash').style.display = 'none';
}
function restorePartsVisual(p) {
  const P = p.model.userData.parts; for (const k in P) { P[k].visible = true; P[k].rotation.set(0, 0, 0); P[k].position.set(0, 0, 0); }
}

const fwdOf = (yaw) => new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));

function stepPlayer(p, dt) {
  if (!p.alive) return;
  const C = p.C, I = p.input;
  const fwd = fwdOf(p.yaw);
  const right = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
  let hs = Math.hypot(p.vel.x, p.vel.z);
  const turnIn = (I.right ? 1 : 0) - (I.left ? 1 : 0) + clamp(I.sx, -1, 1);

  // ---- yaw control: torque -> angular velocity (inertia), limited by craft agility
  const grip = p.onGround ? 1.0 : 0.8;
  const maxYaw = C.turn * grip * (p.onGround ? clamp(0.35 + hs / 12, 0.35, 1) : 1);
  const targetYawRate = clamp(turnIn, -1, 1) * maxYaw;
  p.angVel.yaw += (targetYawRate - p.angVel.yaw) * Math.min(1, dt * (p.stab ? 7 : 3.2));
  // damaged wing -> asymmetric pull
  const asym = (p.parts.wingL - p.parts.wingR) * 0.35;
  p.yaw = wrapPi(p.yaw + (p.angVel.yaw + asym * Math.min(1, hs / 20)) * dt);

  // ---- forward / reverse thrust ONLY when pressed (no auto-drive)
  const fwdSpeed = p.vel.x * fwd.x + p.vel.z * fwd.z;
  let thrustAcc = 0;
  const engPow = 0.45 + 0.55 * p.parts.engine;
  if (I.thr) thrustAcc += C.acc * engPow;
  if (I.brk) {
    if (p.onGround && fwdSpeed > 0.5) thrustAcc -= C.acc * 1.6;        // wheel brakes
    else if (fwdSpeed > 0.5) thrustAcc -= C.acc * 1.1;                  // airbrake / reverse thrust
    else thrustAcc -= C.acc * 0.45;                                     // reverse
  }
  if (thrustAcc !== 0) {
    // thrust acts along the craft heading
    const a = thrustAcc / 1; // accel already in m/s^2 (thrust/mass baked into craft spec)
    p.vel.x += fwd.x * a * dt; p.vel.z += fwd.z * a * dt;
  }
  // engine sputter when damaged
  if (p.parts.engine < 0.5 && I.thr && Math.random() < dt * 3) { p.vel.x -= fwd.x * 4 * dt * 10; spawnSmoke(p.pos, 0x333333, 1); }

  // ---- drag & friction
  hs = Math.hypot(p.vel.x, p.vel.z);
  if (p.onGround) {
    // rolling resistance + ground friction (stops the craft when nothing is pressed)
    const roll = I.thr ? 0.12 : (I.brk ? 0.6 : 1.6);
    const dec = roll * G * dt + (I.thr ? 0 : 0.0);
    if (hs > 0) { const ns = Math.max(0, hs - dec); p.vel.x *= ns / hs; p.vel.z *= ns / hs; }
    if (!I.thr && !I.brk && hs < 0.25) { p.vel.x = 0; p.vel.z = 0; }
    // tyre lateral grip: reduces sideways slip but fast turns still drift
    const lat = p.vel.x * right.x + p.vel.z * right.z;
    const latKeep = Math.exp(-dt * (Math.abs(turnIn) > 0.1 && hs > 18 ? 1.2 : 4.5));
    const dl = lat * (1 - latKeep);
    p.vel.x -= right.x * dl; p.vel.z -= right.z * dl;
    // forward aero drag
    const f2 = p.vel.x * fwd.x + p.vel.z * fwd.z; const drag = f2 * Math.abs(f2) * 0.0016 * dt + f2 * 0.05 * dt;
    p.vel.x -= fwd.x * drag; p.vel.z -= fwd.z * drag;
  } else {
    // air drag (quadratic + linear), damaged parts add drag
    const dmgDrag = 1 + (1 - p.parts.wingL) * 0.5 + (1 - p.parts.wingR) * 0.5 + (1 - p.parts.nose) * 0.3;
    const k = (0.0022 + (I.brk ? 0.004 : 0)) * dmgDrag;
    const sp = p.vel.length();
    const f = Math.exp(-(k * sp + 0.06) * dt);
    p.vel.multiplyScalar(f);
    // aerodynamic alignment: air slowly pushes velocity toward heading (lift surfaces), weaker with stabilizer off
    const hv = Math.hypot(p.vel.x, p.vel.z);
    if (hv > 1) {
      const dir = fwdSpeed >= 0 ? 1 : -1;
      const align = (p.stab ? 0.55 : 0.25) * dt;
      const tx = fwd.x * hv * dir, tz = fwd.z * hv * dir;
      p.vel.x += (tx - p.vel.x) * align; p.vel.z += (tz - p.vel.z) * align;
    }
  }
  // top speed clamp (soft)
  hs = Math.hypot(p.vel.x, p.vel.z);
  const vmax = C.vmax * (0.6 + 0.4 * p.parts.engine);
  if (hs > vmax) { const s = vmax / hs; p.vel.x *= s; p.vel.z *= s; }

  // ---- vertical: gravity, lift, stabilizer
  if (p.onGround) {
    if (I.up) { p.vel.y = 7.5 * C.lift; p.onGround = false; p.wasAir = true; toast(p, '🛫 ขึ้นบิน! Takeoff'); }
    else p.vel.y = 0;
    p.pos.y = 0;
  }
  if (!p.onGround) {
    p.vel.y -= G * dt;
    const liftPow = 15 * C.lift * (0.5 + 0.5 * p.parts.engine);
    if (I.up) p.vel.y += liftPow * dt;
    if (I.down) p.vel.y -= 11 * dt;
    if (p.stab && !I.up && !I.down) {
      // hover assist: gently counters gravity and damps vertical speed
      p.vel.y += G * dt;
      p.vel.y += (0 - p.vel.y) * Math.min(1, dt * 1.8);
    }
    p.vel.y = clamp(p.vel.y, -60, 28);
    p.pos.y += p.vel.y * dt;
    // soft altitude ceiling
    if (p.pos.y > CEIL_Y) {
      if (p.vel.y > 0) { const vi = p.vel.y; p.vel.y = -vi * 0.25; if (vi > 4 && p.ceilWarn <= 0) { toast(p, '🚧 เพดานบินสูงสุด ' + CEIL_Y + ' m! Altitude ceiling'); SND.bump(); p.ceilWarn = 1.5; addShake(p, 0.3); } }
      p.pos.y = CEIL_Y;
    }
  }
  p.ceilWarn -= dt;
  p.pos.x += p.vel.x * dt; p.pos.z += p.vel.z * dt;

  // ---- visual attitude: pitch from vertical speed, bank into turns, drift
  const tgtPitch = p.onGround ? 0 : clamp(-p.vel.y * 0.025, -0.35, 0.35);
  const tgtRoll = clamp(-p.angVel.yaw * Math.min(1, hs / 25) * 0.55, -0.7, 0.7);
  p.pitch += (tgtPitch - p.pitch) * Math.min(1, dt * 3);
  p.roll += (tgtRoll - p.roll) * Math.min(1, dt * 4);
  if (!p.stab && !p.onGround) { p.roll += Math.sin(G_.time * 2.3 + p.slot) * 0.002; }

  // ---- collisions
  collideWalls(p);
  if (!p.alive) return;
  groundContact(p);
  collideCrafts(p);

  // ---- damage smoke
  p.smokeT -= dt;
  if (p.smokeT <= 0) {
    p.smokeT = 0.08;
    const P = p.model.userData.parts;
    if (p.parts.engine < 0.7) spawnSmoke(worldOf(p, P.engine, 0, 2.5, 5), p.parts.engine < 0.35 ? 0x222222 : 0x666666, 1, p.parts.engine < 0.35);
    if (p.parts.wingL < 0.6) spawnSmoke(worldOf(p, null, -p.radius * 0.8, 2, 1), 0x555555, 1);
    if (p.parts.wingR < 0.6) spawnSmoke(worldOf(p, null, p.radius * 0.8, 2, 1), 0x555555, 1);
    if (p.hull < p.hullMax * 0.35) spawnSmoke(worldOf(p, null, 0, 3, 0), 0x333333, 1, true);
  }
  updateCraftVisual(p, dt);
}
function worldOf(p, obj, x, y, z) {
  const v = new THREE.Vector3(x, y, z); v.applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw); return v.add(p.pos);
}
function updateCraftVisual(p, dt) {
  p.mesh.position.copy(p.pos);
  p.mesh.rotation.set(0, p.yaw, 0);
  p.tilt.rotation.set(p.pitch, 0, p.roll);
  const ud = p.model.userData;
  const thr = p.input.thr ? 1 : 0.25;
  for (const f of ud.flames) { f.scale.set(0.8 + thr * 0.4, (0.4 + thr * 1.1 + Math.random() * 0.2) * (p.parts.engine < 0.5 ? 0.5 : 1), 0.8 + thr * 0.4); f.visible = p.alive; }
  if (ud.rotors) for (const r of ud.rotors) r.rotation.y += dt * (p.onGround ? 8 : 30);
  // damaged wing visibly tilts / droops
  const P = ud.parts;
  P.wingL.rotation.z = (1 - p.parts.wingL) * 0.5; P.wingR.rotation.z = -(1 - p.parts.wingR) * 0.5;
  P.nose.rotation.x = (1 - p.parts.nose) * 0.3;
}
