
// ===================== PLAYERS & REAL COCKPIT FLIGHT / DRIVING PHYSICS =====================
function makeInput() { return { pitchUp: false, pitchDn: false, rollL: false, rollR: false, yawL: false, yawR: false, thrUp: false, thrDn: false, fire: false, sx: 0, sy: 0, stickActive: false, lookL: false, lookR: false }; }

function defaultSys(cold) {
  const on = !cold;
  return { batt: on, avionics: on, eng1: on, eng2: on, parkBrk: true, gear: true, flaps: 0, airbrake: false, rev: false, ab: false, sas: false, navLt: on, landLt: false, door: false, seatbelt: false, masterArm: false, fire: false };
}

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
    fireCd: 0, mslCd: 0, flareCd: 0, flareT: 0, shield: 0, kills: 0, crashInfo: null, wasAir: false,
    mesh: null, tilt: new THREE.Group(), smokeT: 0, ceilWarn: 0, wallWarn: 0,
    sys: defaultSys(S.start === 'cold'), throttle: 0, n1: 0, n1b: 0, fuel: 100, stall: false, gForce: 1, vs: 0, hint: '', hintT: 0,
    stickP: 0, stickR: 0, lookYaw: 0, crashSpin: 0, warnT: 0, scrapeT: 0, bellyScrape: false, spd: 0,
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
  // nav lights + landing spotlight (visible to other players / in mirrors; logic state used by cockpit too)
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), new THREE.MeshBasicMaterial({ color: 0xff2020 })); navL.position.set(-p.radius * 0.9, 2.2, 1); m.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), new THREE.MeshBasicMaterial({ color: 0x20ff40 })); navR.position.set(p.radius * 0.9, 2.2, 1); m.add(navR);
  m.userData.nav = [navL, navR];
  if (m.userData.hardSurface && m.userData.ctrl && m.userData.ctrl.navAnchors) {
    // Navigation lights follow the wing tips, including when a wing is damaged.
    [navL, navR].forEach((nav, i) => {
      const anchor = m.userData.ctrl.navAnchors[i];
      if (!anchor) return;
      m.remove(nav); m.userData.parts[anchor.parent].add(nav);
      nav.position.set(anchor.pos[0], anchor.pos[1], anchor.pos[2]);
      nav.scale.setScalar(.45);
    });
  }
}
function spawnPos(slot) {
  const xs = [-18, 18, -54, 54];
  return { x: -630 + (slot % 4) * 14 - 21, z: 1000 };
}
function resetPlayer(p, full) {
  const s = spawnPos(p.spawnSlot != null ? p.spawnSlot : p.slot);
  p.pos.set(s.x, 0, s.z); p.vel.set(0, 0, 0); p.yaw = 0; p.pitch = 0; p.roll = 0; p.angVel = { yaw: 0, pitch: 0, roll: 0 };
  p.onGround = true; p.alive = true; p.crashInfo = null; p.wasAir = false;
  if (full !== false) { p.hull = p.hullMax = p.C.hull; p.parts = { nose: 1, wingL: 1, wingR: 1, engine: 1, tail: 1 }; }
  p.cool = {}; p.mesh.visible = false; p.tilt.rotation.set(0, 0, 0);
  p.sys = defaultSys(S.start === 'cold'); p.throttle = 0; p.n1 = p.sys.eng1 ? 0.22 : 0; p.n1b = p.sys.eng2 ? 0.22 : 0; p.fuel = 100;
  p.stall = false; p.lookYaw = 0; p.hint = ''; p.bellyScrape = false; p.input = makeInput();
  restorePartsVisual(p);
  if (p.ui) { p.ui.q('crash').style.display = 'none'; p.ui.glassDmg = 0; }
}
function restorePartsVisual(p) {
  const P = p.model.userData.parts; for (const k in P) { P[k].visible = true; P[k].rotation.set(0, 0, 0); P[k].position.set(0, 0, 0); }
}
// rotation speed V_R: about 68% of the craft top speed, kept in a realistic 140-200 km/h band; flaps lower it ~10%
function rotationSpeed(C, flaps) { let vr = clamp(C.vmax * 0.68, 39, 56); if (flaps > 0) vr *= 0.9; return vr; }
function hint(p, msg, t) { p.hint = msg; p.hintT = t || 2.2; }

// gentle manual control curve: 8% deadzone, then a soft quadratic response so small finger moves do not jerk the plane
function shapeAxis(x) {
  x = clamp(x, -1, 1); const a = Math.abs(x);
  if (a < 0.08) return 0;
  const t = (a - 0.08) / 0.92;
  return Math.sign(x) * (0.35 * t + 0.65 * t * t);
}
// visual nose & cockpit camera look along (-sin yaw, 0, -cos yaw): positive yaw turns the nose LEFT
const fwdOf = (yaw) => new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
const engCount = (p) => (p.sys.eng1 && p.n1 > 0.05 ? 1 : 0) + (p.sys.eng2 && p.n1b > 0.05 ? 1 : 0);

// ---------------- switches ----------------
function clickSnd() { sndTone(1800, 1200, 0.04, 0.08, 'square'); }
function toggleSwitch(p, k) {
  if (!p || !p.alive) return;
  const s = p.sys; audioInit(); clickSnd();
  if (k === 'repair') { respawnPlayer(p); return; }
  if (k === 'cannon') { fireCannon(p); return; }
  if (k === 'missile') { fireMissile(p); return; }
  if (k === 'flares') { dropFlares(p); return; }
  if (k === 'fireext') {
    if (s.fire) { s.fire = false; toast(p, ' FIRE EXTINGUISHED'); SND.ok(); } else toast(p, ' No engine fire');
    return;
  }
  if (k === 'flaps') { s.flaps = (s.flaps + 1) % 3; toast(p, 'FLAPS ' + s.flaps + (s.flaps ? ' — more lift at low speed' : ''), 1.2); return; }
  if (k === 'gear') {
    if (p.onGround && s.gear) { toast(p, 'GEAR DN — cannot retract on the ground', 1.5); return; }
    s.gear = !s.gear; toast(p, s.gear ? 'GEAR DN' : 'GEAR UP', 1.2); sndNoise(0.5, 300, 120, 0.15, 'lowpass'); return;
  }
  if (k === 'batt') { s.batt = !s.batt; if (!s.batt) { s.eng1 = false; s.eng2 = false; } return; }
  if (k !== 'batt' && !s.batt && ['avionics'].includes(k)) { hint(p, 'SWITCH BATT ON FIRST'); return; }
  if (k === 'eng1' || k === 'eng2') {
    if (!s[k]) { if (!s.batt) { hint(p, 'SWITCH BATT ON FIRST'); return; } if (p.fuel <= 0) { hint(p, 'NO FUEL'); return; } s[k] = true; sndNoise(1.6, 80, 600, 0.25, 'lowpass'); toast(p, (k === 'eng1' ? 'ENG 1' : 'ENG 2') + ' STARTING...', 1.4); }
    else { s[k] = false; toast(p, (k === 'eng1' ? 'ENG 1' : 'ENG 2') + ' OFF', 1.2); }
    return;
  }
  if (k === 'door') {
    if (!p.onGround && !s.door) { toast(p, ' Cannot open the door in flight!', 1.5); }
    s.door = !s.door; toast(p, s.door ? ' CABIN DOOR OPEN' : ' CABIN DOOR SHUT', 1.2);
    if (s.door && p.onGround) tryDoorService(p);
    return;
  }
  if (k === 'seatbelt') { s.seatbelt = !s.seatbelt; sndTone(880, 880, 0.25, 0.12, 'sine'); setTimeout(() => sndTone(660, 660, 0.3, 0.12, 'sine'), 260); return; }
  if (k === 'rev') { s.rev = !s.rev; if (s.rev) s.ab = false; return; }
  if (k === 'ab') { s.ab = !s.ab; if (s.ab) s.rev = false; return; }
  if (k in s) { s[k] = !s[k]; if (k === 'sas') { p.stab = s.sas; S.stab = s.sas; saveS(); } if (k === 'parkBrk' && !s.parkBrk) toast(p, ' PARK BRK OFF — push THROTTLE slowly', 2); }
}

function stepPlayer(p, dt) {
  if (!p.alive) return;
  const C = p.C, I = p.input, s = p.sys;
  const fwd = fwdOf(p.yaw);
  const right = new THREE.Vector3(Math.cos(p.yaw), 0, Math.sin(p.yaw));
  p.hintT -= dt; if (p.hintT <= 0) p.hint = '';

  // ---- throttle lever keys (gradual movement of the lever)
  if (p.thrCmd == null) p.thrCmd = p.throttle;
  if (I.thrUp) p.thrCmd = clamp(p.thrCmd + dt * 0.3, 0, 1);
  if (I.thrDn) p.thrCmd = clamp(p.thrCmd - dt * 0.3, 0, 1);
  // smooth throttle lever response: the lever glides toward the commanded position
  p.throttle += (p.thrCmd - p.throttle) * Math.min(1, dt * 4);
  if (Math.abs(p.thrCmd - p.throttle) < 0.002) p.throttle = p.thrCmd;

  // ---- engine spool: N1 follows throttle smoothly
  const fuelOk = p.fuel > 0;
  const idle = 0.22;
  const tEng = s.fire ? 0.0 : p.throttle;
  const tgt1 = s.eng1 && s.batt && fuelOk ? idle + (1 - idle) * tEng : 0;
  const tgt2 = s.eng2 && s.batt && fuelOk ? idle + (1 - idle) * tEng : 0;
  const spool = (cur, tgt) => cur + (tgt - cur) * Math.min(1, dt * (tgt > cur ? 0.55 : 0.8));
  p.n1 = spool(p.n1, tgt1); p.n1b = spool(p.n1b, tgt2);
  const n1avg = (p.n1 + p.n1b) / 2;
  const power = ((s.eng1 ? Math.max(0, p.n1 - idle * 0.9) : 0) + (s.eng2 ? Math.max(0, p.n1b - idle * 0.9) : 0)) / (2 * (1 - idle * 0.9));
  // fuel burn
  if (s.eng1 || s.eng2) p.fuel = Math.max(0, p.fuel - dt * (0.025 + n1avg * 0.05 + (s.ab ? 0.12 : 0)) * ((s.eng1 ? 1 : 0) + (s.eng2 ? 1 : 0)) / 2 * 2);
  if (s.fire) { p.hull -= dt * 1.2 * p.hullMax / 100; if (Math.random() < dt * 20) spawnSmoke(p.pos.clone().add(new THREE.Vector3(0, 2, 3)), 0xff5a1a, 1, true); if (p.hull <= 0) { p.hull = 0; destroyCraft(p, { v: 0, kmh: 0, g: 0, level: 'hard', what: 'fire', side: 'tail' }, p.pos); return; } }

  // ---- stick input
  let pitchIn = (I.pitchUp ? 1 : 0) - (I.pitchDn ? 1 : 0) - shapeAxis(I.sy); // stick up on screen = sy negative = pull = pitch up
  let rollIn = (I.rollR ? 1 : 0) - (I.rollL ? 1 : 0) + shapeAxis(I.sx);
  const yawIn = shapeAxis((I.yawL ? 1 : 0) - (I.yawR ? 1 : 0)); // +1 = turn LEFT (positive yaw swings the nose left)
  pitchIn = clamp(pitchIn, -1, 1); rollIn = clamp(rollIn, -1, 1);
  p.stickP += (pitchIn - p.stickP) * Math.min(1, dt * 5);
  p.stickR += (rollIn - p.stickR) * Math.min(1, dt * 5);
  pitchIn = p.stickP; rollIn = p.stickR; // smoothed stick drives the control surfaces

  let spd = p.vel.length();
  const fwdSpeed = p.vel.dot(fwd);
  const hs = Math.hypot(p.vel.x, p.vel.z);

  // ---- thrust along heading
  let thrustAcc = C.acc * power * (s.ab && power > 0.3 ? 1.55 : 1) * (0.5 + 0.5 * p.parts.engine);
  // REV = reverse thrust: a brake only. It decelerates forward speed down to 0 and NEVER pushes the aircraft backwards.
  if (s.rev) { const fs0 = p.vel.dot(fwd); thrustAcc = (p.onGround && fs0 > 0.05) ? -C.acc * 0.9 * Math.max(power, 0.35) : 0; }
  if (p.onGround && s.parkBrk) {
    if (p.throttle > 0.05 && power > 0.05 && !p.hint) hint(p, ' RELEASE PARK BRK', 0.3);
  }
  if (p.throttle > 0.05 && !s.eng1 && !s.eng2 && !p.hint) hint(p, 'START ENG 1 & 2', 0.3);
  if (thrustAcc !== 0 && !(p.onGround && s.parkBrk && thrustAcc > 0)) {
    p.vel.addScaledVector(fwd, thrustAcc * dt);
  }
  // asymmetric thrust if only one engine runs
  if (!p.onGround && s.eng1 !== s.eng2 && power > 0.1) p.yaw = wrapPi(p.yaw + (s.eng1 ? 0.05 : -0.05) * dt * 4);

  if (p.onGround) {
    // ---- ground handling
    if (s.parkBrk) { p.vel.x = 0; p.vel.z = 0; }
    else {
      let dec = 0.9;                                   // rolling resistance
      if (s.airbrake) dec += 3.5;
      if (s.rev) dec += 2.0;
      // authentic runway landing brake: FLAPS + AIRBRAKE + REV together brake much stronger (never reverse)
      if (s.rev && s.airbrake) dec += 2.5;
      if ((s.rev || s.airbrake) && s.flaps > 0) dec += 1.2 * s.flaps;
      const h = Math.hypot(p.vel.x, p.vel.z);
      if (h > 0) { const ns = Math.max(0, h - dec * dt); p.vel.x *= ns / h; p.vel.z *= ns / h; }
      if (power < 0.02 && !s.rev && h < 0.3) { p.vel.x = 0; p.vel.z = 0; }
    }
    // nose-wheel / rudder steering on the ground
    const steer = clamp(yawIn - rollIn * 0.45, -1, 1); // stick right (rollIn > 0) steers RIGHT
    const gh = Math.hypot(p.vel.x, p.vel.z);
    // gentle, predictable nose-wheel steering: slower at high speed so the plane does not spin out on the runway
    if (!s.parkBrk) p.yaw = wrapPi(p.yaw + steer * C.turn * 0.3 * clamp(gh / 8, 0, 1) * (1 - 0.45 * clamp(gh / 40, 0, 1)) * Math.sign(fwdSpeed || 1) * dt * 1.2);
    // tyres keep velocity along heading
    const f2 = fwdOf(p.yaw); const along = p.vel.x * f2.x + p.vel.z * f2.z;
    p.vel.x = f2.x * along; p.vel.z = f2.z * along;
    // belly scrape if gear up
    if (!s.gear && gh > 2) { p.bellyScrape = true; p.hull -= dt * 2.5 * p.hullMax / 100 / C.armor; p.scrapeT -= dt; if (p.scrapeT <= 0) { p.scrapeT = 0.12; burst(p.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xffc040, 4, 10, 0.5); SND.scrape(); } p.vel.x *= Math.exp(-1.5 * dt); p.vel.z *= Math.exp(-1.5 * dt); if (p.hull <= 0) { p.hull = 0; destroyCraft(p, { v: gh, kmh: Math.round(gh * 3.6), g: 3, level: 'hard', what: 'belly', side: 'bottom' }, p.pos); return; } }
    // rotation & lift-off: NO auto-lift. The aircraft stays on its wheels and rolls down the runway
    // until it reaches rotation speed (V_R); only then does pulling the stick back rotate the nose and let the wings lift it off.
    const vr = rotationSpeed(C, s.flaps);
    const vNat = vr * 1.22; // natural wing lift-off speed with flaps if the pilot never pulls
    const wantRotate = pitchIn > 0.18; // manual rotation only: the pilot pulls the stick back
    const pullAmt = clamp(pitchIn, 0, 1);
    let tgtPitch = 0;
    if (wantRotate && along > vr * 0.7) {
      // below V_R the nose can only lift a tiny bit (nose-wheel stays loaded); at/above V_R it rotates up smoothly
      const pre = clamp((along - vr * 0.7) / (vr * 0.3), 0, 1);
      tgtPitch = along < vr ? 0.03 * pre * pullAmt : (0.05 + 0.11 * pullAmt) * clamp(0.6 + 0.4 * (along - vr) / (vr * 0.2), 0, 1);
    } else if (!wantRotate && s.flaps > 0 && along > vr) {
      tgtPitch = 0.07 * clamp((along - vr) / (vNat - vr), 0, 1); // flaps: nose gently rises as wing lift builds
    }
    p.pitch += (tgtPitch - p.pitch) * Math.min(1, dt * 1.8);
    if (pitchIn < -0.1) p.pitch += (0 - p.pitch) * Math.min(1, dt * 3);
    p.pitch = clamp(p.pitch, -0.03, 0.18);
    const liftReady = s.gear && ((along >= vr && wantRotate && p.pitch > 0.045) || (s.flaps > 0 && along >= vNat && p.pitch > 0.03));
    if (liftReady) {
      // smooth lift-off: vertical speed starts from the flight-path angle only (no vertical pop)
      p.onGround = false; p.wasAir = true; p.vel.y = Math.max(0, along * Math.sin(Math.max(0, p.pitch)) * 0.35);
      toast(p, 'TAKEOFF! Speed ' + Math.round(along * 3.6) + ' km/h', 1.8);
      if (G_.tutorial) tutEvent('takeoff');
    } else if (along > vr * 0.8 && wantRotate && !s.gear && !p.hint) hint(p, 'GEAR UP - LOWER GEAR? (gear is up)', 0.3);
    else if (p.onGround && wantRotate && along > 5 && along < vr && !p.hint) hint(p, 'KEEP ROLLING - ROTATE AT ' + Math.round(vr * 3.6) + ' KM/H', 0.3);
    p.roll += (0 - p.roll) * Math.min(1, dt * 4);
    if (p.onGround) { p.vel.y = 0; p.pos.y = 0; }
  } else {
    // ---- airborne attitude dynamics
    const auth = clamp(spd / 26, 0.25, 1);
    // calm manual rates for young pilots (still 100% manual: the stick sets the rate)
    p.pitch += pitchIn * 0.30 * auth * dt;
    p.roll += rollIn * 0.60 * auth * dt;
    // natural aerodynamic stability (tail and wing dihedral), always on, not an assist toggle:
    // with the stick centered the nose and wings smoothly settle back toward level
    if (Math.abs(pitchIn) < 0.03) p.pitch += (0.02 - p.pitch) * Math.min(1, dt * 0.45);
    let rr = wrapPi(p.roll);
    if (Math.abs(rollIn) < 0.03) rr += (0 - rr) * Math.min(1, dt * 0.8);
    // attitude limits: no flipping upside down, no vertical dives or climbs
    p.pitch = clamp(p.pitch, -0.45, 0.40); p.roll = clamp(rr, -0.90, 0.90);
    // rudder yaw
    p.yaw = wrapPi(p.yaw + yawIn * 0.22 * auth * dt);
    // damaged wing pulls roll
    p.roll += (p.parts.wingR - p.parts.wingL) * 0.25 * dt;

    // ---- bank-to-turn: yaw rate from bank angle and speed
    const vTurn = Math.max(spd, 6);
    let yawRate = -G * Math.tan(clamp(p.roll, -1.25, 1.25)) / vTurn * Math.cos(p.pitch); // right bank (roll > 0) turns RIGHT (yaw decreases)
    yawRate = clamp(yawRate, -0.6, 0.6);
    p.yaw = wrapPi(p.yaw + yawRate * dt);
    p.angVel.yaw = yawRate;

    // ---- lift & gravity
    const stallSpd = 19 / Math.sqrt(C.lift) * (1 - 0.12 * s.flaps);
    const liftRatio = (spd * spd) / (stallSpd * stallSpd) * (1 + 0.35 * p.pitch) * (s.gear ? 1 : 1.03);
    p.stall = spd < stallSpd * 1.02 && spd > 0.5;
    const liftDir = new THREE.Vector3(-Math.sin(p.roll) * Math.cos(p.yaw) * 0 + 0, 1, 0);
    // lift acts along craft up vector
    const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(p.pitch, p.yaw, p.roll, 'YXZ'));
    const liftMag = G * clamp(liftRatio, 0, 1.15) * Math.cos(clamp(p.roll, -1.4, 1.4)); // lift balances weight; climb and descent follow the nose (manual pitch)
    p.vel.y -= G * dt;
    if (!p.stall || spd > stallSpd * 0.6) p.vel.addScaledVector(up, liftMag * dt);
    else { p.vel.y -= 0; p.pitch += (-0.35 - p.pitch) * Math.min(1, dt * 1.2); }
    // SAS vertical damping keeps it comfy for kids

    // ---- drag
    const dmgDrag = 1 + (1 - p.parts.wingL) * 0.5 + (1 - p.parts.wingR) * 0.5 + (1 - p.parts.nose) * 0.3;
    const k = (0.0016 + (s.airbrake ? 0.006 : 0) + 0.0009 * s.flaps + (s.gear ? 0.0006 : 0) + (s.door ? 0.001 : 0)) * dmgDrag;
    spd = p.vel.length();
    p.vel.multiplyScalar(Math.exp(-(k * spd + 0.03) * dt));
    // velocity aligns with nose direction (airframe weathervanes into the airflow)
    spd = p.vel.length();
    if (spd > 2) {
      const nose = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ'));
      const dir = 1; // aircraft always fly nose-first, never backwards
      const align = Math.min(1, dt * 3.0 * clamp(spd / 20, 0.2, 1.5));
      const tv = nose.multiplyScalar(spd * dir);
      p.vel.lerp(tv, align);
    }
    // ceiling
    if (p.pos.y > CEIL_Y) {
      if (p.vel.y > 0) { const vi = p.vel.y; p.vel.y = -vi * 0.25; if (vi > 4 && p.ceilWarn <= 0) { toast(p, 'ALTITUDE CEILING ' + CEIL_Y + ' m!'); SND.bump(); p.ceilWarn = 1.5; addShake(p, 0.3); } }
      p.pos.y = CEIL_Y;
    }
  }
  // top speed soft clamp
  const vmax = C.vmax * (0.6 + 0.4 * p.parts.engine) * (s.ab ? 1.25 : 1) * (G_.simRate || 1);
  const sp2 = p.vel.length(); if (sp2 > vmax) p.vel.multiplyScalar(vmax / sp2);

  // ---- NO BACKWARDS FLIGHT: forward speed along the nose can never be negative (air or ground)
  {
    const f3 = fwdOf(p.yaw); const fs = p.vel.x * f3.x + p.vel.z * f3.z;
    if (fs < 0) { p.vel.x -= f3.x * fs; p.vel.z -= f3.z * fs; }
    if (s.rev && p.onGround) { const fs2 = p.vel.x * f3.x + p.vel.z * f3.z; if (fs2 < 0.05) { p.vel.x = 0; p.vel.z = 0; } }
  }

  p.ceilWarn -= dt;
  const prevVy = p.vel.y;
  p.pos.addScaledVector(p.vel, dt);
  p.vs = p.vel.y;
  p.spd = p.vel.length();
  p.gForce = 1 + (p.vel.y - prevVy) / (G * Math.max(dt, 1e-3)) * 0 + (p.onGround ? 0 : Math.abs(p.angVel.yaw) * p.spd / G);

  // ---- collisions
  collideWalls(p);
  if (!p.alive) return;
  collideSolids(p);
  if (!p.alive) return;
  groundContact(p);
  collideCrafts(p);

  // ---- damage smoke
  p.smokeT -= dt;
  if (p.smokeT <= 0) {
    p.smokeT = 0.08;
    if (p.parts.engine < 0.7 || s.fire) spawnSmoke(worldOf(p, null, 0, 2.5, 5), p.parts.engine < 0.35 ? 0x222222 : 0x666666, 1, p.parts.engine < 0.35);
    if (p.hull < p.hullMax * 0.35) spawnSmoke(worldOf(p, null, 0, 3, 0), 0x333333, 1, true);
  }
  updateCraftVisual(p, dt);
  updateControlSurfaces(p, dt);
}
function worldOf(p, obj, x, y, z) {
  const v = new THREE.Vector3(x, y, z); v.applyAxisAngle(new THREE.Vector3(0, 1, 0), p.yaw); return v.add(p.pos);
}
function updateCraftVisual(p, dt) {
  p.mesh.position.copy(p.pos);
  p.mesh.rotation.set(0, p.yaw, 0);
  p.tilt.rotation.set(p.pitch, 0, p.roll);
  const ud = p.model.userData;
  const thr = (p.n1 + p.n1b) / 2;
  for (const f of ud.flames) { f.scale.set(0.8 + thr * 0.4, (0.3 + thr * 1.1 + (p.sys.ab ? 0.8 : 0)) * (p.parts.engine < 0.5 ? 0.5 : 1), 0.8 + thr * 0.4); f.visible = p.alive && (p.sys.eng1 || p.sys.eng2); }
  if (ud.rotors) for (const r of ud.rotors) r.rotation.y += dt * (p.onGround ? 8 : 30);
  if (ud.nav) { const bl = p.sys.navLt && p.sys.batt && (Math.sin(G_.time * 8) > 0); ud.nav[0].visible = ud.nav[1].visible = bl; }
  const P = ud.parts;
  P.wingL.rotation.z = (1 - p.parts.wingL) * 0.5; P.wingR.rotation.z = -(1 - p.parts.wingR) * 0.5;
  P.nose.rotation.x = (1 - p.parts.nose) * 0.3;
}
