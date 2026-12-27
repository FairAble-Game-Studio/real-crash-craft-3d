
// ===================== FLIGHT SCHOOL: 12-STEP INTERACTIVE INSTRUCTOR MODE =====================
const SCHOOL = { active: false, step: 0, done: false, flags: {}, t: 0 };
const SCHOOL_STEPS = [
  { title: 'COCKPIT POWER', text: 'Turn BATT ON, then AVIONICS ON to power the cockpit and flight displays.', hi: (p) => !p.sys.batt ? ['batt'] : ['avionics'], prog: (p) => 'BATT: ' + (p.sys.batt ? 'ON' : 'OFF') + '  AVIONICS: ' + (p.sys.avionics ? 'ON' : 'OFF'), ok: (p) => p.sys.batt && p.sys.avionics },
  { title: 'ENGINE START', text: 'Turn ENG 1 ON and ENG 2 ON, then wait for the engines to spool up (N1 above 15%).', hi: (p) => !p.sys.eng1 ? ['eng1'] : ['eng2'], prog: (p) => 'ENG 1: ' + (p.sys.eng1 ? 'ON' : 'OFF') + '  ENG 2: ' + (p.sys.eng2 ? 'ON' : 'OFF') + '  N1: ' + Math.round((p.n1 + p.n1b) / 2 * 100) + '% / 15%', ok: (p) => p.sys.eng1 && p.sys.eng2 && (p.n1 + p.n1b) / 2 > 0.15 },
  { title: 'TAKEOFF FLAPS', text: 'Press FLAPS to set FLAPS 1. Flaps add lift so you can take off at a lower speed. Watch them droop on the EXT CAM.', hi: () => ['flaps'], prog: (p) => 'FLAPS: ' + p.sys.flaps + ' / 1', ok: (p) => p.sys.flaps >= 1, cam: 'wing' },
  { title: 'RUDDER CHECK', text: 'Press YAW L or YAW R (or Q / E) to turn the tail rudder. Check the rudder movement on EXT CAM: TAIL.', hi: () => ['yawL', 'yawR'], prog: () => 'RUDDER: ' + (SCHOOL.flags.yaw ? 'CHECKED' : 'WAITING'), ok: (p) => !!SCHOOL.flags.yaw, cam: 'tail' },
  { title: 'RELEASE BRAKE', text: 'Turn PARK BRK OFF so the wheels can roll.', hi: () => ['parkBrk'], prog: (p) => 'PARK BRK: ' + (p.sys.parkBrk ? 'SET' : 'OFF'), ok: (p) => !p.sys.parkBrk },
  { title: 'TAKEOFF ROLL', text: 'Push the THROTTLE lever up to 70% or more and let the plane roll down RWY 01 on its wheels. Keep the stick centered: the plane stays on the runway until it reaches takeoff speed.', hi: () => ['thr'], prog: (p) => 'THROTTLE: ' + Math.round(p.throttle * 100) + '% / 70%', ok: (p) => p.throttle >= 0.7 && p.vel.length() > 8 },
  { title: 'ROTATE AND LIFTOFF', text: 'Keep rolling until the speed reaches about 150 km/h (V_R). Then pull the FLIGHT STICK BACK (pitch up): the nose rotates up, the wings lift the plane off the runway, and you climb smoothly past 20 m.', hi: () => ['stick'], prog: (p) => 'SPD: ' + Math.round(Math.hypot(p.vel.x, p.vel.z) * 3.6) + ' km/h  V_R: ' + Math.round(rotationSpeed(p.C, p.sys.flaps) * 3.6) + '  ALT: ' + Math.round(p.pos.y) + 'm / 20m', ok: (p) => !p.onGround && p.pos.y > 20 },
  { title: 'CLEAN UP GEAR AND FLAPS', text: 'In flight, retract the landing gear (GEAR UP) and set FLAPS 0 to reduce drag.', hi: (p) => p.sys.gear ? ['gear'] : ['flaps'], prog: (p) => 'GEAR: ' + (p.sys.gear ? 'DN' : 'UP') + '  FLAPS: ' + p.sys.flaps, ok: (p) => !p.sys.gear && p.sys.flaps === 0 && !p.onGround },
  { title: 'BANKED TURN', text: 'Roll the FLIGHT STICK LEFT or RIGHT until the bank is 10 degrees or more. The wings bank and the plane turns. Then roll back to level.', hi: () => ['stick'], prog: (p) => 'BANK: ' + Math.round(Math.abs(p.roll) * 180 / Math.PI) + ' deg / 10 deg' + (SCHOOL.flags.banked ? '  NOW LEVEL: ' + Math.round(Math.abs(p.roll) * 180 / Math.PI) + ' deg' : ''), ok: (p) => { if (Math.abs(p.roll) >= 10 * Math.PI / 180) SCHOOL.flags.banked = true; return SCHOOL.flags.banked && Math.abs(p.roll) < 14 * Math.PI / 180; } },
  { title: 'LANDING CONFIG', text: 'Reduce THROTTLE to 55% or less, lower GEAR DN, and set FLAPS 2 for the landing approach.', hi: (p) => p.throttle > 0.55 ? ['thr'] : p.sys.gear ? (p.sys.flaps < 2 ? ['flaps'] : []) : ['gear'], prog: (p) => 'THROTTLE: ' + Math.round(p.throttle * 100) + '%  GEAR: ' + (p.sys.gear ? 'DN' : 'UP') + '  FLAPS: ' + p.sys.flaps + ' / 2', ok: (p) => p.throttle <= 0.55 && p.sys.gear && p.sys.flaps >= 2 },
  { title: 'TOUCHDOWN AND BRAKE', text: 'Land gently on the runway, then deploy AIRBRAKE and REV (reverse thrust) to brake to a full stop. Reverse thrust never pushes you backwards.', hi: (p) => !SCHOOL.flags.landed ? [] : !p.sys.airbrake ? ['airbrake'] : ['rev'], prog: (p) => 'TOUCHDOWN: ' + (SCHOOL.flags.landed ? 'YES' : 'NO') + '  AIRBRAKE: ' + (p.sys.airbrake ? 'ON' : 'OFF') + '  REV: ' + (p.sys.rev ? 'ON' : 'OFF') + '  IAS: ' + Math.round(p.vel.length() * 3.6) + ' km/h', ok: (p) => { if (!p.onGround) SCHOOL.flags.airborne = true; if (SCHOOL.flags.airborne && p.onGround && p.alive) SCHOOL.flags.landed = true; return SCHOOL.flags.landed && p.onGround && p.sys.airbrake && p.sys.rev && p.vel.length() * 3.6 < 12; }, cam: 'gear' },
  { title: 'GATE SHUTDOWN', text: 'Set PARK BRK ON, pull THROTTLE to 0%, and open the DOOR.', hi: (p) => !p.sys.parkBrk ? ['parkBrk'] : p.throttle > 0.04 ? ['thr'] : ['door'], prog: (p) => 'PARK BRK: ' + (p.sys.parkBrk ? 'SET' : 'OFF') + '  THROTTLE: ' + Math.round(p.throttle * 100) + '%  DOOR: ' + (p.sys.door ? 'OPEN' : 'SHUT'), ok: (p) => p.sys.parkBrk && p.throttle <= 0.04 && p.sys.door },
];
function schoolChime() { try { audioInit(); const c = AU.ctx; if (!c) return; [660, 880, 1320].forEach((f, k) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, c.currentTime + k * 0.09); g.gain.exponentialRampToValueAtTime(0.25, c.currentTime + k * 0.09 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + k * 0.09 + 0.35); o.connect(g); g.connect(c.destination); o.start(c.currentTime + k * 0.09); o.stop(c.currentTime + k * 0.09 + 0.4); }); } catch (e) {} }
function schoolStart() {
  SCHOOL.active = true; SCHOOL.step = 0; SCHOOL.done = false; SCHOOL.flags = {};
  document.body.classList.add('schooling');
  G_.extCam = 'tail';
  $('schoolBar').style.display = 'block'; $('schoolGrad').style.display = 'none';
  schoolRender();
}
function schoolStop() { SCHOOL.active = false; document.body.classList.remove('schooling'); $('schoolBar').style.display = 'none'; $('schoolGrad').style.display = 'none'; schoolClearHi(); }
function schoolClearHi() { document.querySelectorAll('.school-hi').forEach((e) => e.classList.remove('school-hi')); document.querySelectorAll('.school-dim').forEach((e) => e.classList.remove('school-dim')); }
const SCHOOL_PANEL_KEYS = ['batt', 'avionics', 'eng1', 'eng2', 'airbrake', 'ab', 'navLt', 'landLt', 'door', 'seatbelt', 'fireext', 'masterArm', 'repair'];
function schoolRender() {
  const st = SCHOOL_STEPS[SCHOOL.step]; if (!st) return;
  $('schoolTitle').textContent = 'FLIGHT SCHOOL - STEP ' + (SCHOOL.step + 1) + ' / 12: ' + st.title;
  $('schoolText').textContent = st.text;
}
function schoolAdvance() {
  schoolChime();
  SCHOOL.step++;
  SCHOOL.flags.yaw = false;
  if (SCHOOL.step >= SCHOOL_STEPS.length) { SCHOOL.done = true; document.body.classList.remove('schooling'); $('schoolBar').style.display = 'none'; $('schoolGrad').style.display = 'flex'; schoolClearHi(); return; }
  const st = SCHOOL_STEPS[SCHOOL.step];
  if (st.cam) G_.extCam = st.cam;
  schoolRender();
}
function schoolTick(dt) {
  if (!SCHOOL.active || SCHOOL.done) return;
  const p = G_.players[0]; if (!p) return;
  if (p.input && (p.input.yawL || p.input.yawR)) SCHOOL.flags.yaw = true;
  if (!p.alive) { /* wait for repair */ }
  const st = SCHOOL_STEPS[SCHOOL.step];
  $('schoolProg').textContent = st.prog(p);
  if (p.alive && st.ok(p)) { schoolAdvance(); return; }
  // highlight
  schoolClearHi();
  const pane = UIS[0] && UIS[0].pane; if (!pane) return;
  const keys = st.hi(p);
  const targets = [];
  for (const k of keys) {
    let el = pane.querySelector('[data-sw="' + k + '"]') || pane.querySelector('[data-k="' + k + '"]');
    if (el) { el.classList.add('school-hi'); targets.push(el); }
  }
  // auto-open the PANEL drawer when the step needs a switch inside it
  const needPanel = keys.some((k) => SCHOOL_PANEL_KEYS.includes(k));
  const wantClosed = !needPanel && pane.dataset.panelManual !== '1';
  if (needPanel && pane.classList.contains('panelClosed')) { pane.classList.remove('panelClosed'); layoutPanes(); }
  else if (wantClosed && !pane.classList.contains('panelClosed')) { pane.classList.add('panelClosed'); layoutPanes(); }
  // dim every other cockpit button so the target stands out
  pane.querySelectorAll('.sw, .tb').forEach((b) => { if (!targets.includes(b) && !b.dataset.prim) b.classList.add('school-dim'); });
  const pb = pane.querySelector('[data-prim="panel"]'); if (pb && !needPanel) pb.classList.remove('school-dim');
}
function schoolSkip() { if (SCHOOL.active && !SCHOOL.done) schoolAdvance(); }
function schoolRestart() { audioInit(); startGame({ split: false, mode: 'pax', school: true }); }
$('schoolNext').addEventListener('pointerdown', (e) => { e.preventDefault(); schoolSkip(); });
$('schoolRestart').addEventListener('pointerdown', (e) => { e.preventDefault(); schoolRestart(); });
$('schoolReplay').addEventListener('pointerdown', (e) => { e.preventDefault(); schoolRestart(); });
$('schoolFree').addEventListener('pointerdown', (e) => { e.preventDefault(); $('schoolGrad').style.display = 'none'; SCHOOL.active = false; schoolClearHi(); document.body.classList.remove('schooling'); G_.school = false; });
