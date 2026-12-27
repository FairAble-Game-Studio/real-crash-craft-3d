
// ===================== GAME FLOW, CAMERAS, TUTORIAL, MAIN LOOP =====================
function startGame(opt) {
  opt = opt || {};
  for (const p of G_.players) scene.remove(p.mesh);
  G_.players = []; clearRemotes(); clearEnemies();
  for (const d of G_.debris) scene.remove(d.mesh); G_.debris = [];
  G_.split = !!opt.split; G_.online = !!opt.online; G_.mode = opt.mode || S.mode; G_.tutorial = !!opt.tutorial;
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
    const s = spawnPos(slot); p.pos.set(s.x, 0, s.z);
    p.stab = S.stab; p.ui = UIS[i];
    if (p.ui.crash) p.ui.crash.style.display = 'none';
    G_.players.push(p);
    newMission(p);
    camState[i] = null;
  }
  if (G_.split) { // second mission different destination feel
    G_.players[1].pos.x = 18;
  }
  if (isCombat()) spawnEnemies(G_.mode === 'all' ? 4 : 6);
  updateBeams();
  G_.running = true;
  hide('menu'); hide('lobby'); hide('pauseOv'); show('pauseBtn');
  layoutPanes();
  if (G_.tutorial) tutStart(); else $('tutBox').style.display = 'none';
  const md = MODES.find((m) => m.id === G_.mode);
  for (const p of G_.players) toast(p, md.em + ' ' + md.th + ' · ' + md.en + ' — กด ↑ เร่ง เพื่อออกตัว', 3);
}

// ---------------- cameras ----------------
const camState = [null, null];
function updateCamera(i, dt) {
  const p = G_.players[i]; if (!p) return;
  const cam = cams[i]; const ui = UIS[i];
  const r = ui && ui.rect ? ui.rect : { w: window.innerWidth, h: window.innerHeight };
  cam.aspect = r.w / Math.max(1, r.h); cam.updateProjectionMatrix();
  const mode = G_.camMode[i];
  const fwd = fwdOf(p.yaw);
  const focus = p.pos.clone(); focus.y += 2.5;
  if (!p.alive) {
    // watch the wreck from inside the arena, above
    const toC = new THREE.Vector3(-p.pos.x, 0, -p.pos.z); if (toC.length() < 1) toC.set(0, 0, 1); toC.normalize();
    const side = new THREE.Vector3(-toC.z, 0, toC.x);
    const cp = p.pos.clone().addScaledVector(toC, 48).addScaledVector(side, 22); cp.y = Math.max(p.pos.y + 24, 24);
    cp.x = clamp(cp.x, -HALF + 8, HALF - 8); cp.z = clamp(cp.z, -HALF + 8, HALF - 8);
    if (!p.crashCamInit) { cam.position.copy(cp); p.crashCamInit = true; }
    cam.position.lerp(cp, Math.min(1, dt * 2.5)); cam.lookAt(focus.clone().add(new THREE.Vector3(0, 2, 0))); return;
  }
  p.crashCamInit = false;
  if (mode === 'cockpit') {
    const cp = p.pos.clone().addScaledVector(fwd, 1.5); cp.y += 4.2;
    cam.position.copy(cp);
    const look = cp.clone().addScaledVector(fwd, 60); look.y += p.pitch * 30 - 2;
    cam.lookAt(look); cam.rotation.z += -p.roll * 0.5;
  } else if (mode === 'orbit') {
    const a = G_.time * 0.25 + i;
    const cp = p.pos.clone().add(new THREE.Vector3(Math.sin(a) * 30, 14, Math.cos(a) * 30));
    cam.position.lerp(cp, Math.min(1, dt * 3)); cam.lookAt(focus);
  } else {
    const hs = Math.hypot(p.vel.x, p.vel.z);
    const dist = 20 + p.radius * 1.2 + hs * 0.08;
    // camera follows heading blended with velocity direction
    let hy = p.yaw;
    if (hs > 8) { const vy = Math.atan2(p.vel.x, -p.vel.z); hy = p.yaw + wrapPi(vy - p.yaw) * 0.35; }
    const st = camState[i] || (camState[i] = { hy });
    st.hy += wrapPi(hy - st.hy) * Math.min(1, dt * 3.5);
    const back = fwdOf(st.hy);
    const cp = p.pos.clone().addScaledVector(back, -dist); cp.y += 7 + p.radius * 0.4 + (p.onGround ? 0 : 1);
    if (!camState[i].init) { cam.position.copy(cp); camState[i].init = true; }
    cam.position.lerp(cp, Math.min(1, dt * 5));
    const look = focus.clone().addScaledVector(fwd, 14 + hs * 0.25);
    cam.lookAt(look);
  }
  const sh = G_.shake[i] || 0;
  if (sh > 0.01) { cam.position.x += rand(-1, 1) * sh; cam.position.y += rand(-1, 1) * sh; cam.position.z += rand(-1, 1) * sh; G_.shake[i] = sh * Math.exp(-dt * 4); }
}

// ---------------- tutorial ----------------
const TUT = [
  { t: '1️⃣ ยานจอดนิ่งอยู่ จะไม่วิ่งเอง 👉 กด <b>↑ เร่ง</b> ค้างไว้เพื่อออกตัว (บนพื้นดินขับได้เหมือนรถ)', ok: (p) => p.tut.thr && Math.hypot(p.vel.x, p.vel.z) > 8 },
  { t: '2️⃣ ปล่อยปุ่มเร่ง แล้วดูยาน<b>ไหลต่อตามแรงเฉื่อย</b> จากนั้นกด <b>↓ เบรก</b> ให้หยุด', ok: (p) => p.tut.coast && p.tut.brk && Math.hypot(p.vel.x, p.vel.z) < 2 },
  { t: '3️⃣ กด <b>⬆️ ยกตัว</b> เพื่อบินขึ้น แล้วลองเลี้ยว <b>⬅️ ➡️</b> ตอนบินเร็ว — ยานจะไถลตามแรงเฉื่อยจริง', ok: (p) => !p.onGround && p.pos.y > 8 },
  { t: '4️⃣ บินไปที่ <b>ฐานสีเขียว (ลำแสงเขียว)</b> แล้วลงจอดนิ่ม ๆ ในวงแหวนเพื่อรับผู้โดยสาร', ok: (p) => p.tut.board },
  { t: '5️⃣ บินไปส่งที่ฐานปลายทาง (ลำแสงเหลือง) ลงนิ่ม ๆ · ระวัง! พุ่งชนกำแพงแรง ๆ ยานจะ<b>พัง</b> 💥', ok: (p) => p.tut.deliver },
  { t: '🎉 เก่งมาก! ตอนนี้ลองโหมดส่งผู้โดยสารหรือสู้รบได้เลย', ok: () => false },
];
function tutStart() { G_.tutStep = 0; for (const p of G_.players) p.tut = { thr: false, coast: false, brk: false, board: false, deliver: false, coastT: 0 }; tutShow(); }
function tutShow() { const b = $('tutBox'); if (!G_.tutorial) { b.style.display = 'none'; return; } b.style.display = 'block'; b.innerHTML = '<div class="stp">🎓 คนเล่นมือใหม่ · ขั้น ' + Math.min(G_.tutStep + 1, TUT.length) + '/' + TUT.length + '</div>' + TUT[G_.tutStep].t + '<br><button id="tutSkip">ข้ามบทเรียน</button>'; $('tutSkip').onclick = () => { G_.tutorial = false; b.style.display = 'none'; }; }
function tutEvent(ev) { const p = G_.players[0]; if (p && p.tut) p.tut[ev] = true; }
function tutStep(dt) {
  if (!G_.tutorial) return;
  const p = G_.players[0]; if (!p || !p.tut) return;
  if (p.input.thr) p.tut.thr = true;
  if (p.tut.thr && !p.input.thr && Math.hypot(p.vel.x, p.vel.z) > 8) p.tut.coast = true;
  if (p.input.brk) p.tut.brk = true;
  if (G_.tutStep < TUT.length - 1 && TUT[G_.tutStep].ok(p)) { G_.tutStep++; SND.ok(); tutShow(); }
}

// ---------------- main loop ----------------
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  if (G_.running && !G_.paused) {
    G_.time += dt;
    for (const p of G_.players) {
      p.fireCd -= dt; p.mslCd -= dt; if (p.shield > 0) p.shield -= dt; if (p.shieldCd > 0) p.shieldCd -= dt;
      if (p.alive) {
        if (p.input.fire) fireCannon(p);
        stepPlayer(p, dt);
        checkBoarding(p, dt);
      }
    }
    stepEnemies(dt); stepShots(dt); stepDebris(dt); stepRemotes(dt);
    tutStep(dt);
    netBroadcastState(dt);
    for (let i = 0; i < G_.players.length; i++) engineSound(i, G_.players[i].alive && G_.players[i].input.thr ? 1 : 0, G_.players[i].vel.length());
  } else { for (let i = 0; i < 2; i++) engineSound(i, 0, 0); if (!G_.running) { clouds.rotation.y += dt * 0.003; } }
  stepFx(dt);
  // beacons blink
  const bl = (Math.sin(performance.now() * 0.006) > 0) ? 1 : 0.25;
  for (const b of beacons) { b.userData.halo.material.opacity = 0.75 * bl; }
  for (const pr of padRings) { pr.glow.material.opacity = 0.25 + 0.2 * Math.sin(performance.now() * 0.004); pr.ring.rotation.z += dt * 0.3; }
  for (const q of passengers) { q.position.y = Math.abs(Math.sin(performance.now() * 0.002 + q.userData.ph)) * 0.08; }
  if (G_.ceilMesh) { const near = G_.players.some((p) => p.pos.y > CEIL_Y - 25); G_.ceilMesh.material.opacity += ((near ? 0.35 : 0) - G_.ceilMesh.material.opacity) * Math.min(1, dt * 3); }
  updateBeams();

  const W = window.innerWidth, H = window.innerHeight;
  renderer.setScissorTest(false);
  if (!G_.running) {
    // menu background: slow orbit over the arena
    const cam = cams[0]; cam.aspect = W / H; cam.updateProjectionMatrix();
    const a = performance.now() * 0.00006;
    cam.position.set(Math.sin(a) * 420, 150, Math.cos(a) * 420 + 60); cam.lookAt(0, 10, -80);
    renderer.setViewport(0, 0, W, H); renderer.render(scene, cam);
  } else {
    const n = G_.split ? 2 : 1; const portrait = H > W;
    renderer.setScissorTest(n === 2);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, w = W, h = H;
      if (n === 2) { if (portrait) { h = H / 2; y = (1 - i) * h; } else { w = W / 2; x = i * w; } }
      updateCamera(i, dt);
      const p = G_.players[i];
      const hideSelf = G_.camMode[i] === 'cockpit' && p && p.alive;
      if (hideSelf) p.mesh.visible = false;
      renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h);
      renderer.render(scene, cams[i]);
      if (hideSelf) p.mesh.visible = true;
    }
    renderer.setScissorTest(false);
    updateHUD();
  }
}

// ---------------- boot ----------------
buildPaneUI(0); buildPaneUI(1);
renderMenu();
layoutPanes();
requestAnimationFrame(frame);
if (location.protocol !== 'file:') { $('mf').href = 'manifest.json'; if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {}); } else $('mf').remove();
{ const rm = new URLSearchParams(location.search).get('room'); if (rm) { $('codeIn').value = rm.toUpperCase().slice(0, 4); show('joinOv'); } }

window.__RC = {
  G: G_, S, NET, CRAFTS, MODES, PADS, HALF, CEIL_Y, startGame, toMenu, respawnPlayer, stepPlayer,
  get players() { return G_.players; }, scene, renderer, cams, fireCannon, fireMissile, newMission, boardPassengers,
  state() { return G_.players.map((p) => ({ x: p.pos.x, y: p.pos.y, z: p.pos.z, speed: p.vel.length(), hs: Math.hypot(p.vel.x, p.vel.z), vy: p.vel.y, hull: p.hull, hullMax: p.hullMax, alive: p.alive, onGround: p.onGround, yaw: p.yaw, stab: p.stab, mission: p.mission, pax: p.pax, parts: p.parts, lastImpact: p.lastImpact, delivered: p.delivered })); },
};
</script>
</body>
</html>
