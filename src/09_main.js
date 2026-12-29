
// ===================== GAME FLOW, COCKPIT CAMERA (LOCKED FIRST-PERSON), TUTORIAL, MAIN LOOP =====================
function startGame(opt) {
  opt = opt || {};
  for (const p of G_.players) scene.remove(p.mesh);
  G_.players = []; clearRemotes(); clearEnemies();
  for (const d of G_.debris) scene.remove(d.mesh); G_.debris = [];
  G_.split = !!opt.split; G_.online = !!opt.online; G_.mode = opt.mode || S.mode; G_.tutorial = false; G_.school = !!opt.school;
  G_.delivered = 0; G_.coins = 0; G_.stars = 0; G_.kills = 0; G_.paused = false;
  const n = G_.split ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const ci = i === 0 ? S.craft : (S.craft + 1) % CRAFTS.length;
    let slot = i;
    if (G_.online && NET.slot >= 0) slot = NET.slot;
    const p = createPlayer(i, ci, true);
    if (G_.online) { const r = NET.ros.find((x) => x.id === NET.id); if (r) { setCraftModel(p, clamp(r.craft | 0, 0, CRAFTS.length - 1)); } p.slot = i; }
    p.spawnSlot = slot;
    resetPlayer(p, true);
    p.stab = p.sys.sas; p.ui = UIS[i];
    if (p.ui) { p.ui.q('crash').style.display = 'none'; p.ui.glassDmg = 0; p.ui.glassKey = ''; }
    G_.players.push(p);
    newMission(p);
  }
  if (isCombat()) spawnEnemies(G_.mode === 'all' ? 4 : 6);
  updateBeams();
  G_.running = true;
  hide('menu'); hide('lobby'); hide('pauseOv');
  layoutPanes();
  $('tutBox').style.display = 'none';
  if (G_.school) { for (const p of G_.players) { p.sys = defaultSys(true); p.n1 = 0; p.n1b = 0; p.sys.parkBrk = true; } schoolStart(); } else schoolStop();
  const md = MODES.find((m) => m.id === G_.mode);
  for (const p of G_.players) {
    const cold = S.start === 'cold';
    toast(p, md.en.toUpperCase() + (cold ? ' — COLD & DARK: BATT > AVIONICS > ENG 1 > ENG 2 > PARK BRK OFF > THROTTLE' : ' — RELEASE PARK BRK, THEN PUSH THROTTLE SLOWLY'), 4);
  }
}

// ---------------- camera: ALWAYS inside the cockpit ----------------
const MENU_CAM = { pos: new THREE.Vector3(-18, 0, 40), yaw: 0 };
function cockpitPose(cam, pos, yaw, pitch, roll, lookYaw, eyeH) {
  const e = new THREE.Euler(pitch, yaw + lookYaw, roll, 'YXZ');
  const off = new THREE.Vector3(0, eyeH, -1.2).applyEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
  cam.position.copy(pos).add(off);
  cam.quaternion.setFromEuler(e);
}
function updateCamera(i, dt) {
  const p = G_.players[i]; if (!p) return;
  const cam = cams[i]; const ui = UIS[i];
  const r = ui && ui.rect ? ui.rect : { w: window.innerWidth, h: window.innerHeight };
  cam.aspect = r.w / Math.max(1, r.h);
  // portrait: wider vertical FOV so windshield view stays useful
  cam.fov = cam.aspect < 0.8 ? 82 : 72;
  cam.updateProjectionMatrix();
  // head glance (still inside the cockpit)
  const lookT = (p.input.lookL ? 1.05 : 0) - (p.input.lookR ? 1.05 : 0);
  p.lookYaw += (lookT - p.lookYaw) * Math.min(1, dt * 5);
  if (!p.alive) {
    // crash: remain in the pilot seat; cockpit tumbles with the wreck
    p.crashSpin = (p.crashSpin || 0) + dt;
    const t = p.crashSpin;
    cockpitPose(cam, p.pos, p.yaw + Math.sin(t * 1.7) * 0.25, p.pitch + Math.sin(t * 2.3) * 0.18 - 0.05, p.roll + Math.sin(t * 3.1) * 0.35, p.lookYaw, 3.6);
  } else {
    p.crashSpin = 0;
    // subtle head inertia from G / turns
    const bob = Math.sin(G_.time * 1.3 + i) * 0.0;
    cockpitPose(cam, p.pos, p.yaw, p.pitch * 0.9 + bob, p.roll * 0.9, p.lookYaw, 3.8);
  }
  const sh = G_.shake[i] || 0;
  if (sh > 0.01) { cam.position.x += rand(-0.15, 0.15) * sh; cam.position.y += rand(-0.15, 0.15) * sh; G_.shake[i] = sh * Math.exp(-dt * 4); }
  updateCockpit(i, dt);
}

// ---------------- tutorial (English) ----------------
const TUT = [
  { t: '1 Your craft is parked and will NOT move by itself. Tap <b>PARK BRK</b> to release the parking brake.', ok: (p) => !p.sys.parkBrk },
  { t: '2 Slowly push the <b>THROTTLE</b> lever up (or hold <b>THROT +</b> / W). Watch <b>N1 %</b> spool up and the craft roll forward.', ok: (p) => p.throttle > 0.4 && p.spd > 6 },
  { t: '3 <b>TAKEOFF:</b> keep throttle high. At takeoff speed pull the <b>FLIGHT STICK</b> back (or press ) to lift off.', ok: (p) => !p.onGround && p.pos.y > 6 },
  { t: '4 <b>TURN BY BANKING:</b> push the stick left/right to roll — the craft curves like a real aircraft. <b>YAW L / YAW R</b> are the rudder pedals.', ok: (p) => p.tut.banked },
  { t: '5 Fly to the pickup pad (green beam), land softly with <b>GEAR DN</b>, then press <b>DOOR</b> to board passengers.', ok: (p) => p.tut.board },
  { t: '6 Deliver them to the destination pad (yellow beam) with a soft landing and <b>DOOR</b> open. Watch the <b>WALL</b> warning — fast wall hits destroy the craft!', ok: (p) => p.tut.deliver },
  { t: ' Great flying, Captain! Try PASSENGER, COMBAT or ALL-IN-ONE.', ok: () => false },
];
function tutStart() { G_.tutStep = 0; for (const p of G_.players) p.tut = { board: false, deliver: false, banked: false }; tutShow(); }
function tutShow() { const b = $('tutBox'); if (!G_.tutorial) { b.style.display = 'none'; return; } b.style.display = 'block'; b.innerHTML = '<div class="stp"> TUTORIAL · STEP ' + Math.min(G_.tutStep + 1, TUT.length) + '/' + TUT.length + '</div>' + TUT[G_.tutStep].t + '<br><button id="tutNext">NEXT </button><button id="tutSkip">SKIP TUTORIAL</button>'; $('tutSkip').onclick = () => { G_.tutorial = false; b.style.display = 'none'; }; $('tutNext').onclick = () => { if (G_.tutStep < TUT.length - 1) { G_.tutStep++; tutShow(); } else { G_.tutorial = false; b.style.display = 'none'; } }; }
function tutEvent(ev) { const p = G_.players[0]; if (p && p.tut) p.tut[ev] = true; }
function tutStep(dt) {
  if (!G_.tutorial) return;
  const p = G_.players[0]; if (!p || !p.tut) return;
  if (!p.onGround && Math.abs(p.roll) > 0.3) p.tut.banked = true;
  if (G_.tutStep < TUT.length - 1 && TUT[G_.tutStep].ok(p)) { G_.tutStep++; SND.ok(); tutShow(); }
}

// ---------------- main loop ----------------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (G_.running && !G_.paused) {
    G_.time += dt;
    if (G_.players[0]) updateSimRate(G_.players[0]);
    const rate = G_.simRate || 1;
    const nsub = rate > 1 ? Math.min(40, Math.ceil(dt * rate / 0.05)) : 1;
    const sdt = dt * rate / nsub;
    for (let k = 0; k < nsub; k++) {
      for (const p of G_.players) {
        p.fireCd -= sdt; p.mslCd -= sdt; p.flareCd -= sdt; if (p.flareT > 0) p.flareT -= sdt;
        if (p.alive) {
          if (p.input.fire) fireCannon(p);
          stepPlayer(p, sdt);
          checkBoarding(p, sdt);
        }
      }
      stepEnemies(sdt); stepShots(sdt); stepDebris(sdt); stepRemotes(sdt);
    }
    stepTrain(dt); stepAirliners(dt * rate);
    { const q = G_.players[0]; if (q) updateMapFx(dt, q.pos.x, q.pos.z); }
    tutStep(dt); schoolTick(dt);
    netBroadcastState(dt);
    for (let i = 0; i < G_.players.length; i++) { const p = G_.players[i]; engineSound(i, p.alive && p.sys.batt ? (p.n1 + p.n1b) / 2 : 0, p.vel.length()); }
  } else { for (let i = 0; i < 2; i++) engineSound(i, 0, 0); }
    cockpitAudioUpdate(dt);
  stepFx(dt);
  const bl = (Math.sin(performance.now() * 0.006) > 0) ? 1 : 0.25;
  for (const b of beacons) { b.userData.halo.material.opacity = 0.75 * bl; }
  for (const pr of padRings) { pr.glow.material.opacity = 0.25 + 0.2 * Math.sin(performance.now() * 0.004); pr.ring.rotation.z += dt * 0.3; }
  for (const q of passengers) { q.position.y = Math.abs(Math.sin(performance.now() * 0.002 + q.userData.ph)) * 0.08; }
  if (G_.ceilMesh) { const near = G_.players.some((p) => p.pos.y > CEIL_Y - 25); G_.ceilMesh.material.opacity += ((near ? 0.35 : 0) - G_.ceilMesh.material.opacity) * Math.min(1, dt * 3); }
  updateBeams();

  const W = window.innerWidth, H = window.innerHeight;
  renderer.setScissorTest(false);
  if (!G_.running) {
    // menu background: also seen from inside a parked cockpit (never an outside view)
    const cam = cams[0]; cam.aspect = W / H; cam.updateProjectionMatrix();
    cam.fov = cam.aspect < 0.8 ? 82 : 72; cam.updateProjectionMatrix();
    MENU_CAM.yaw = Math.sin(performance.now() * 0.00008) * 0.5;
    cockpitPose(cam, MENU_CAM.pos, MENU_CAM.yaw, 0, 0, 0, 3.8);
    if (COCKPITS[0]) COCKPITS[0].group.visible = true;
    if (COCKPITS[1]) COCKPITS[1].group.visible = false;
    renderer.setViewport(0, 0, W, H); renderView(cam);
  } else {
    const n = G_.split ? 2 : 1; const portrait = H > W;
    renderer.setScissorTest(n === 2);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, w = W, h = H;
      if (n === 2) { if (portrait) { h = H / 2; y = (1 - i) * h; } else { w = W / 2; x = i * w; } }
      updateCamera(i, dt);
      const p = G_.players[i];
      if (p) p.mesh.visible = false; // own craft body hidden: we sit inside it
      for (let j = 0; j < COCKPITS.length; j++) COCKPITS[j].group.visible = j === i;
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
      renderView(cams[i]);
      if (i === 0) renderExtCam(0);
      if (p && !G_.split) p.mesh.visible = false;
    }
    // other local player craft visible from inside your cockpit
    if (G_.split) for (const p of G_.players) p.mesh.visible = p.alive;
    renderer.setScissorTest(false);
    updateHUD();
  }
}

// ---------------- boot ----------------
buildPaneUI(0); buildPaneUI(1);
buildCockpit(0); buildCockpit(1);
renderMenu();
layoutPanes();
requestAnimationFrame(frame);
if (location.protocol !== 'file:') { $('mf').href = 'manifest.json'; if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {}); } else $('mf').remove();
{ const rm = new URLSearchParams(location.search).get('room'); if (rm) { $('codeIn').value = rm.toUpperCase().slice(0, 4); show('joinOv'); } }

window.__RC = {
  hardSurface: { build: buildCraft, get: hsGetCraft, cache: HS_CACHE, showcase: hsShowcase, airliners: AIRLINERS, update: updateControlSurfaces },
  G: G_, S, NET, CRAFTS, MODES, PADS, HALF, CEIL_Y, startGame, toMenu, respawnPlayer, stepPlayer, toggleSwitch,
  get players() { return G_.players; }, scene, renderer, cams, fireCannon, fireMissile, newMission, boardPassengers, COCKPITS,
  state() { return G_.players.map((p) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, speed: p.vel.length(), hs: Math.hypot(p.vel.x, p.vel.z), vy: p.vel.y, hull: p.hull, hullMax: p.hullMax, alive: p.alive, onGround: p.onGround, yaw: p.yaw, pitch: p.pitch, roll: p.roll, mission: p.mission, pax: p.pax, parts: p.parts, lastImpact: p.lastImpact, delivered: p.delivered, throttle: p.throttle, n1: (p.n1 + p.n1b) / 2, sys: Object.assign({}, p.sys), fuel: p.fuel, stall: p.stall, hint: p.hint, door: p.sys.door })); },
};

renderCraftThumbs();
const _rm = renderMenu; renderMenu = function () { _rm(); applyThumbs(); };
applyThumbs();
applyMap(S.map || 0);
</script>
</body>
</html>
