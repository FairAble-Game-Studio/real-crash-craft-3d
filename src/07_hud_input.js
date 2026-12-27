
// ===================== COCKPIT HUD, SWITCHES, INSTRUMENTS, CONTROLS =====================
const UIS = [];
const OVERHEAD = [
  ['batt', 'BATT'], ['avionics', 'AVIONICS'], ['eng1', 'ENG 1'], ['eng2', 'ENG 2'], ['parkBrk', 'PARK BRK', 'warn'],
  ['gear', 'GEAR'], ['flaps', 'FLAPS'], ['airbrake', 'AIRBRAKE', 'warn'], ['rev', 'REV', 'red'], ['ab', 'AB', 'warn'],
  ['navLt', 'NAV LT'], ['landLt', 'LAND LT'], ['door', 'DOOR', 'warn'], ['seatbelt', 'SEATBELT'],
  ['fireext', 'FIRE EXT', 'red'], ['masterArm', 'MASTER ARM', 'red'], ['repair', 'REPAIR'],
];
function buildPaneUI(i) {
  const pane = document.createElement('div'); pane.className = 'pane'; pane.id = 'pane' + i;
  let sw = OVERHEAD.map(([k, label, cls]) => '<button class="sw ' + (cls || '') + '" data-sw="' + k + '"><i></i><span>' + label + '</span><small data-st="' + k + '"></small></button>').join('');
  pane.innerHTML = '<canvas class="glass" data-k="glass"></canvas>' + '<div class="overhead">' + sw + '</div>' + '<div class="mission" data-k="mission"></div>' + '<div class="hint" data-k="hint"></div>' + '<div class="toast" data-k="toast"></div>' + '<div class="crashRep" data-k="crash"><h3> CRASH REPORT</h3><div class="d" data-k="crashd"></div><button data-k="respawn"> REPAIR / RESPAWN</button></div>' + '<div class="pname" data-k="pname"></div>' + '<div class="dash"><div class="dwrap">' + '<div class="pnl thrPnl"><div class="pnlT">THROTTLE</div><div class="thrBox"><div class="thr" data-k="thr"><div class="slot"></div><div class="lever" data-k="lever"></div></div>' + '<div class="thrSide"><button class="tb" data-k="thrUp">THROT +</button><button class="tb" data-k="idle">IDLE</button><button class="tb rev" data-k="revbtn">REV</button><button class="tb" data-k="thrDn">THROT −</button></div></div>' + '<div class="pnlT" data-k="thrTxt">THR 0%</div></div>' + '<div class="pnl scrPnl"><div class="annun" data-k="annun">' + ['STALL', 'PULL UP', 'TERRAIN', 'OVERSPEED', 'LIMIT', 'GEAR', 'FIRE', 'DOOR', 'BRK', 'HULL'].map((a) => '<div class="an" data-an="' + a + '">' + a + '</div>').join('') + '</div>' + '<div class="screens"><canvas data-k="pfd" width="220" height="170"></canvas><canvas data-k="radar" width="170" height="170"></canvas></div></div>' + '<div class="pnl stickPnl"><div class="pnlT">FLIGHT STICK</div><div class="stickWrap"><div class="stick" data-k="stick"><div class="knob" data-k="knob"></div></div>' + '<div class="yawRow"><button class="tb" data-k="yawL">YAW L</button><button class="tb" data-k="yawR">YAW R</button></div>' + '<div class="lookRow"><button class="tb" data-k="lookL"> LOOK L</button><button class="tb" data-k="lookR">LOOK R </button></div>' + '<div class="lookRow navRow"><button class="tb destb" data-k="destb">DEST DMK</button><button class="tb simr" data-k="simr">SIM RATE 1X</button></div>' + '<div class="lookRow navRow"><button class="tb extb" data-k="extb">EXT CAM: TAIL</button></div>' + '<div class="wpnRow"><button class="tb wpn" data-sw="cannon">CANNON</button><button class="tb wpn" data-sw="missile">MISSILE</button><button class="tb wpn" data-sw="flares">FLARES</button></div></div></div>' + '</div></div>';
  $('hud').appendChild(pane);
  {
    // clean layout: primary flight row + PANEL drawer for secondary switches
    const oh = pane.querySelector('.overhead');
    const row = document.createElement('div'); row.className = 'primaryRow';
    const drawer = document.createElement('div'); drawer.className = 'panelDrawer';
    const mk = (cls, txt, attr) => { const b = document.createElement('button'); b.className = 'sw pb ' + cls; b.innerHTML = '<span>' + txt + '</span><small></small>'; if (attr) for (const k in attr) b.dataset[k] = attr[k]; return b; };
    const engB = mk('cEng', 'ENG', { prim: 'eng' });
    const brkB = oh.querySelector('[data-sw="parkBrk"]'); brkB.querySelector('span').textContent = 'BRK';
    const flapsB = oh.querySelector('[data-sw="flaps"]'), gearB = oh.querySelector('[data-sw="gear"]'), revB = oh.querySelector('[data-sw="rev"]');
    const extB = pane.querySelector('[data-k="extb"]'); extB.classList.add('sw', 'pb', 'cExt');
    [brkB, flapsB, gearB, revB].forEach((b) => b.classList.add('pb'));
    const panelB = mk('cPanel', 'PANEL', { prim: 'panel' });
    [engB, brkB, flapsB, gearB, revB, extB, panelB].forEach((b) => row.appendChild(b));
    while (oh.firstChild) drawer.appendChild(oh.firstChild);
    drawer.appendChild(pane.querySelector('[data-k="destb"]')); drawer.appendChild(pane.querySelector('[data-k="simr"]'));
    { const sb = document.createElement('button'); sb.className = 'sw'; sb.dataset.k = 'sndb'; sb.innerHTML = '<span>' + (CA.muted ? 'SOUND: OFF' : 'SOUND: ON') + '</span><small></small>'; sb.addEventListener('pointerdown', (e) => { e.preventDefault(); cockpitAudioToggleMute(); }); drawer.appendChild(sb); }
    oh.appendChild(row); oh.appendChild(drawer);
    pane.classList.add('panelClosed');
    const setOpen = (open) => { pane.classList.toggle('panelClosed', !open); pane.dataset.panelManual = open ? '1' : '0'; layoutPanes(); };
    panelB.addEventListener('pointerdown', (e) => { e.preventDefault(); audioInit(); setOpen(pane.classList.contains('panelClosed')); });
    engB.addEventListener('pointerdown', (e) => {
      e.preventDefault(); audioInit(); const p = G_.players[i]; if (!p) return;
      const both = p.sys.eng1 && p.sys.eng2; p.sys.eng1 = !both; p.sys.eng2 = !both;
    });
  }
  const ui = { pane, q: (k) => pane.querySelector('[data-k="' + k + '"]'), glassDmg: 0, btns: {} };
  pane.querySelectorAll('[data-sw]').forEach((b) => {
    const k = b.dataset.sw;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); audioInit();
      const p = G_.players[i]; if (!p) return;
      if (k === 'cannon') { p.input.fire = true; b._pid = e.pointerId; fireCannon(p); }
      else toggleSwitch(p, k);
    });
    const off = () => { const p = G_.players[i]; if (k === 'cannon' && p) p.input.fire = false; };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  });
  ui.q('respawn').addEventListener('click', () => { const p = G_.players[i]; if (p) respawnPlayer(p); });
  // throttle lever drag
  const thr = ui.q('thr');
  let tpid = null;
  const setThr = (e) => {
    const r = thr.getBoundingClientRect(); const f = 1 - (e.clientY - r.top - 8) / Math.max(1, r.height - 16);
    const p = G_.players[i]; if (!p) return;
    p.thrCmd = clamp(f, 0, 1); if (p.throttle == null) p.throttle = p.thrCmd;
  };
  thr.addEventListener('pointerdown', (e) => { e.preventDefault(); tpid = e.pointerId; try { thr.setPointerCapture(e.pointerId); } catch (x) {} audioInit(); setThr(e); });
  thr.addEventListener('pointermove', (e) => { if (tpid !== null && e.pointerId === tpid) setThr(e); });
  const tend = (e) => { if (e.pointerId === tpid) tpid = null; };
  thr.addEventListener('pointerup', tend); thr.addEventListener('pointercancel', tend);
  const hold = (el, on, off) => {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el._pid = e.pointerId; audioInit(); on(); el.classList.add('on'); });
    const o = (e) => { if (el._pid !== undefined && e.pointerId !== el._pid) return; el._pid = undefined; if (off) off(); el.classList.remove('on'); };
    el.addEventListener('pointerup', o); el.addEventListener('pointercancel', o);
  };
  hold(ui.q('thrUp'), () => { const p = G_.players[i]; if (p) p.input.thrUp = true; }, () => { const p = G_.players[i]; if (p) p.input.thrUp = false; });
  hold(ui.q('thrDn'), () => { const p = G_.players[i]; if (p) p.input.thrDn = true; }, () => { const p = G_.players[i]; if (p) p.input.thrDn = false; });
  ui.q('idle').addEventListener('pointerdown', (e) => { e.preventDefault(); const p = G_.players[i]; if (p) { p.throttle = 0; p.thrCmd = 0; p.sys.rev = false; clickSnd(); } });
  ui.q('revbtn').addEventListener('pointerdown', (e) => { e.preventDefault(); const p = G_.players[i]; if (p) toggleSwitch(p, 'rev'); });
  hold(ui.q('yawL'), () => { const p = G_.players[i]; if (p) p.input.yawL = true; }, () => { const p = G_.players[i]; if (p) p.input.yawL = false; });
  hold(ui.q('yawR'), () => { const p = G_.players[i]; if (p) p.input.yawR = true; }, () => { const p = G_.players[i]; if (p) p.input.yawR = false; });
  hold(ui.q('lookL'), () => { const p = G_.players[i]; if (p) p.input.lookL = true; }, () => { const p = G_.players[i]; if (p) p.input.lookL = false; });
  hold(ui.q('lookR'), () => { const p = G_.players[i]; if (p) p.input.lookR = true; }, () => { const p = G_.players[i]; if (p) p.input.lookR = false; });
  ui.q('destb').addEventListener('pointerdown', (e) => { e.preventDefault(); const p = G_.players[i]; if (p) cycleDest(p); });
  ui.q('simr').addEventListener('pointerdown', (e) => { e.preventDefault(); const p = G_.players[i]; if (p) cycleSimRate(p); });
  ui.q('extb').addEventListener('pointerdown', (e) => { e.preventDefault(); cycleExtCam(); });
  // flight stick
  const stick = ui.q('stick'), knob = ui.q('knob'); let spid = null;
  const upd = (e) => {
    const r = stick.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const R = r.width * 0.36;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = 'translate(' + (dx * R) + 'px,' + (dy * R) + 'px)';
    const p = G_.players[i]; if (p) { p.input.sx = dx; p.input.sy = dy; p.input.stickActive = true; } /* deadzone and curve applied in physics (shapeAxis) */
  };
  const send = (e) => { if (spid === null || e.pointerId !== spid) return; spid = null; knob.style.transform = ''; const p = G_.players[i]; if (p) { p.input.sx = 0; p.input.sy = 0; } };
  stick.addEventListener('pointerdown', (e) => { e.preventDefault(); if (spid !== null) return; spid = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (x) {} audioInit(); upd(e); });
  stick.addEventListener('pointermove', (e) => { if (spid !== null && e.pointerId === spid) upd(e); });
  stick.addEventListener('pointerup', send); stick.addEventListener('pointercancel', send);
  ui.pfd = ui.q('pfd'); ui.radar = ui.q('radar'); ui.glass = ui.q('glass');
  UIS.push(ui);
  return ui;
}

function layoutPanes() {
  const W = window.innerWidth, H = window.innerHeight;
  const n = G_.split ? 2 : 1;
  const portrait = H > W;
  for (let i = 0; i < UIS.length; i++) {
    const ui = UIS[i];
    if (i >= n || !G_.running) { ui.pane.style.display = 'none'; continue; }
    ui.pane.style.display = 'block';
    let x = 0, y = 0, w = W, h = H;
    if (n === 2) { if (portrait) { h = H / 2; y = i * h; } else { w = W / 2; x = i * w; } }
    ui.pane.style.left = x + 'px'; ui.pane.style.top = y + 'px'; ui.pane.style.width = w + 'px'; ui.pane.style.height = h + 'px';
    ui.rect = { x, y, w, h };
    const compact = w < 560;
    const dashH = Math.round(clamp(h * (compact ? 0.27 : 0.28), 150, 250));
    ui.dashH = dashH;
    const dash = ui.pane.querySelector('.dash'); dash.style.height = dashH + 'px';
    const ss = Math.round(clamp(dashH * 0.5, 70, 120));
    Object.assign(ui.q('stick').style, { width: ss + 'px', height: ss + 'px' });
    Object.assign(ui.q('knob').style, { left: (ss / 2 - ss * 0.2) + 'px', top: (ss / 2 - ss * 0.2) + 'px', width: ss * 0.4 + 'px', height: ss * 0.4 + 'px' });
    const scrH = Math.round(dashH - 44);
    const pfdW = Math.round(scrH * 1.3), radW = scrH;
    ui.pfd.style.width = pfdW + 'px'; ui.pfd.style.height = scrH + 'px';
    ui.radar.style.width = radW + 'px'; ui.radar.style.height = scrH + 'px';
    ui.pane.querySelector('.thrPnl').style.width = (compact ? 92 : 120) + 'px';
    ui.pane.querySelector('.stickPnl').style.width = (ss + 14) + 'px';
    // overhead height
    const oh = ui.pane.querySelector('.overhead');
    const ohH = oh.offsetHeight || 60;
    ui.ohH = ohH;
    ui.q('mission').style.top = (ohH + 8) + 'px';
    ui.q('hint').style.top = (ohH + 36) + 'px';
    ui.q('toast').style.top = (ohH + 66) + 'px';
    Object.assign(ui.pane.querySelector('.pname').style, { left: '6px', bottom: (dashH + 4) + 'px' });
    const wpn = isCombat();
    ui.pane.querySelectorAll('.wpn, [data-sw="masterArm"]').forEach((b) => { b.style.display = wpn ? '' : 'none'; });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ui.glass.width = Math.round(w * dpr); ui.glass.height = Math.round(h * dpr); ui.glassDpr = dpr;
    ui.glassKey = '';
  }
  let line = $('splitLine');
  if (n === 2 && G_.running) {
    if (!line) { line = document.createElement('div'); line.id = 'splitLine'; line.className = 'splitLine'; $('hud').appendChild(line); }
    line.style.display = 'block';
    if (portrait) Object.assign(line.style, { left: '0', top: (H / 2 - 2) + 'px', width: W + 'px', height: '4px' });
    else Object.assign(line.style, { left: (W / 2 - 2) + 'px', top: '0', width: '4px', height: H + 'px' });
  } else if (line) line.style.display = 'none';
  $('pauseBtn').style.display = G_.running ? 'block' : 'none';
}
window.addEventListener('resize', () => { renderer.setSize(window.innerWidth, window.innerHeight); layoutPanes(); });
window.addEventListener('orientationchange', () => setTimeout(() => { renderer.setSize(window.innerWidth, window.innerHeight); layoutPanes(); }, 200));

function toast(p, msg, dur) {
  const ui = UIS[p.slot]; if (!ui || !p.local) return;
  const box = ui.q('toast');
  const d = document.createElement('div'); d.textContent = msg; box.appendChild(d);
  while (box.children.length > 3) box.removeChild(box.firstChild);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, (dur || 2) * 1000);
}
const CAUSE = { wall: 'AIRSPACE BOUNDARY', ground: 'GROUND IMPACT', craft: 'MID-AIR COLLISION', shot: 'ENEMY FIRE', fire: 'ENGINE FIRE', belly: 'GEAR-UP BELLY LANDING' };
function showCrashReport(p, rec) {
  const ui = UIS[p.slot]; if (!ui) return;
  ui.q('crashd').innerHTML = 'CRAFT DESTROYED<br>IMPACT SPEED: <b>' + rec.kmh + ' km/h</b> (' + rec.v.toFixed(1) + ' m/s)<br>G-FORCE: <b>' + rec.g + ' G</b><br>CAUSE: <b>' + (CAUSE[rec.what] || 'IMPACT') + '</b>';
  ui.q('crash').style.display = 'block';
  ui.glassDmg = 3;
}

// ---------------- instruments ----------------
function drawPFD(ui, p) {
  const cv = ui.pfd, g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#020806'; g.fillRect(0, 0, W, H);
  const on = p.sys.batt && p.sys.avionics;
  if (!on) { g.fillStyle = '#334'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(p.sys.batt ? 'AVIONICS OFF' : 'NO POWER', W / 2, H / 2); return; }
  // attitude indicator
  const cx = W * 0.36, cy = H * 0.42, R = Math.min(W * 0.3, H * 0.36);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
  g.translate(cx, cy); g.rotate(-p.roll);
  const ppd = R / 0.6; // px per radian
  const py = p.pitch * ppd;
  g.fillStyle = '#1f6fd1'; g.fillRect(-R * 2, -R * 3 + py, R * 4, R * 3);
  g.fillStyle = '#8a5a2b'; g.fillRect(-R * 2, py, R * 4, R * 3);
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-R * 2, py); g.lineTo(R * 2, py); g.stroke();
  g.lineWidth = 1.5; g.font = '9px sans-serif'; g.fillStyle = '#fff'; g.textAlign = 'center';
  for (let d = -30; d <= 30; d += 10) { if (!d) continue; const y = py - d * Math.PI / 180 * ppd; const w = d % 20 === 0 ? R * 0.45 : R * 0.25; g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); }
  g.restore();
  g.strokeStyle = '#cfd8e3'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
  // aircraft symbol
  g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - R * 0.55, cy); g.lineTo(cx - R * 0.15, cy); g.moveTo(cx + R * 0.15, cy); g.lineTo(cx + R * 0.55, cy); g.stroke();
  g.fillStyle = '#ffd23f'; g.fillRect(cx - 2, cy - 2, 4, 4);
  // tapes
  const spd = Math.round(p.spd * 3.6);
  g.fillStyle = '#7CFC9A'; g.font = 'bold 11px monospace'; g.textAlign = 'left';
  const hdg = Math.round(((-p.yaw * 180 / Math.PI) % 360 + 360) % 360); // right turn = heading increases
  const col = W * 0.68;
  const lines = [
    ['IAS', spd + ' km/h'], ['ALT', Math.round(p.pos.y) + ' m'], ['V/S', (p.onGround ? 0 : p.vel.y).toFixed(1) + ' m/s'], ['HDG', String(hdg).padStart(3, '0') + '°'],
    ['N1', Math.round((p.n1 + p.n1b) / 2 * 100) + '%'], ['THR', Math.round(p.throttle * 100) + '%'], ['FUEL', Math.round(p.fuel) + '%'],
    ['HULL', Math.round(Math.max(0, p.hull) / p.hullMax * 100) + '%'], ['G', (p.onGround ? 1 : p.gForce).toFixed(1)],
  ];
  const lh = (H - 8) / lines.length;
  lines.forEach((l, k) => { const y = 6 + lh * k + lh * 0.75; g.fillStyle = '#8fb8d8'; g.fillText(l[0], col, y); g.fillStyle = l[0] === 'HULL' && p.hull < p.hullMax * 0.35 ? '#ff5050' : '#7CFC9A'; g.fillText(l[1], col + 34, y); });
  // heading tape at bottom of ADI
  g.fillStyle = '#cfe'; g.textAlign = 'center'; g.font = 'bold 10px monospace';
}
function drawRadar(ui, p) {
  const cv = ui.radar, g = cv.getContext('2d'); const W = cv.width, H = cv.height;
  g.fillStyle = '#020a06'; g.fillRect(0, 0, W, H);
  if (!(p.sys.batt && p.sys.avionics)) { g.fillStyle = '#334'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText('RADAR OFF', W / 2, H / 2); return; }
  const cx = W / 2, cy = H / 2, RR = Math.min(W, H) * 0.44;
  const di = destInfo(p);
  // auto range: fit destination if within 60 km, else 20 km local
  let range = 20000;
  if (di.dist < 60000) range = Math.max(6000, di.dist * 1.2);
  const S = RR / range;
  g.save(); g.beginPath(); g.arc(cx, cy, RR + 2, 0, 7); g.clip();
  g.translate(cx, cy); g.rotate(-p.yaw); // heading up
  g.strokeStyle = '#1f7a4a'; g.lineWidth = 1;
  for (let k = 1; k <= 3; k++) { g.beginPath(); g.arc(0, 0, RR * k / 3, 0, Math.PI * 2); g.stroke(); }
  g.font = 'bold 9px sans-serif'; g.textAlign = 'center';
  const rel = (x, z) => [(x - p.pos.x), (z - p.pos.z)];
  for (const pad of PADS) {
    const [x, z] = rel(pad.x, pad.z);
    let col = '#9fe';
    if (isPax() && p.mission) { if (p.mission.state === 'pickup' && p.mission.src === pad.id) col = '#3cff8a'; if (p.mission.state === 'deliver' && p.mission.dst === pad.id) col = '#ffd23f'; }
    const d = Math.hypot(x, z);
    let sx = x * S, sz = z * S;
    if (d * S > RR) { sx *= RR / (d * S); sz *= RR / (d * S); }
    g.fillStyle = col; g.fillRect(sx - 3, sz - 3, 6, 6);
    if (d * S <= RR) g.fillText(pad.en.toUpperCase(), sx, sz - 6);
  }
  // city blocks near BKK
  if (Math.hypot(p.pos.x - 2300, p.pos.z) < range * 1.5) { g.strokeStyle = '#557'; g.strokeRect((1500 - p.pos.x) * S, (-1100 - p.pos.z) * S, 1600 * S, 2200 * S); }
  for (const a of AIRLINERS) { const [x, z] = rel(a.pos.x, a.pos.z); if (Math.hypot(x, z) * S > RR) continue; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x * S, z * S, 2.5, 0, 7); g.fill(); }
  if (isCombat()) for (const e of G_.enemies) { if (!e.alive) continue; const [x, z] = rel(e.pos.x, e.pos.z); if (Math.hypot(x, z) * S > RR) continue; g.fillStyle = e.falling ? '#ff9900' : '#ff3030'; g.fillRect(x * S - 3, z * S - 3, 6, 6); }
  for (const q of G_.players) { if (q === p) continue; const [x, z] = rel(q.pos.x, q.pos.z); g.fillStyle = '#66aaff'; g.beginPath(); g.arc(x * S, z * S, 3, 0, 7); g.fill(); }
  for (const id in G_.remotes) { const r = G_.remotes[id]; const [x, z] = rel(r.pos.x, r.pos.z); g.fillStyle = '#66aaff'; g.beginPath(); g.arc(r.pos.x * 0 + x * S, z * S, 3, 0, 7); g.fill(); }
  // destination bearing arrow
  g.save(); g.rotate(-di.rel * 0 + di.rel);
  g.strokeStyle = '#ff4fd8'; g.fillStyle = '#ff4fd8'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -RR * 0.8); g.stroke();
  g.beginPath(); g.moveTo(0, -RR * 0.92); g.lineTo(-6, -RR * 0.76); g.lineTo(6, -RR * 0.76); g.closePath(); g.fill();
  g.restore();
  g.restore();
  g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx - 4, cy + 4); g.lineTo(cx + 4, cy + 4); g.closePath(); g.fill();
  g.fillStyle = '#7CFC9A'; g.font = 'bold 9px sans-serif'; g.textAlign = 'left'; g.fillText('RADAR ' + fmtKm(range), 4, 11);
  g.fillStyle = '#ff4fd8'; g.textAlign = 'center'; g.font = 'bold 10px sans-serif';
  g.fillText('DEST ' + di.a.code + ' ' + fmtKm(di.dist), W / 2, H - 4);
}
function drawGlass(ui, p) {
  const cv = ui.glass, g = cv.getContext('2d'); const dpr = ui.glassDpr || 1;
  const dmg = !p.alive ? 3 : Math.max(ui.glassDmg || 0, p.hull < p.hullMax * 0.6 ? 1 : 0, p.hull < p.hullMax * 0.3 ? 2 : 0);
  const key = dmg + ':' + cv.width + 'x' + cv.height;
  if (ui.glassKey === key && dmg < 3) return;
  ui.glassKey = key;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = cv.width / dpr, H = cv.height / dpr;
  g.clearRect(0, 0, W, H);
  if (dmg <= 0) return;
  const cx = W * 0.5, cy = H * 0.32;
  let seed = 7 + p.slot;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const cracks = dmg === 1 ? 5 : dmg === 2 ? 11 : 22;
  g.lineCap = 'round';
  for (let k = 0; k < cracks; k++) {
    let x = cx + (rnd() - 0.5) * W * 0.2, y = cy + (rnd() - 0.5) * H * 0.15;
    let a = rnd() * Math.PI * 2;
    g.strokeStyle = dmg >= 3 ? 'rgba(255,255,255,0.85)' : 'rgba(230,245,255,0.7)'; g.lineWidth = dmg >= 3 ? 2 : 1.3;
    g.beginPath(); g.moveTo(x, y);
    const segs = 4 + Math.floor(rnd() * 5);
    for (let s = 0; s < segs; s++) { a += (rnd() - 0.5) * 0.9; const L = 12 + rnd() * (dmg >= 3 ? 60 : 35); x += Math.cos(a) * L; y += Math.sin(a) * L; g.lineTo(x, y); }
    g.stroke();
  }
  // rings
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.2;
  for (let r = 1; r <= dmg + 1; r++) { g.beginPath(); g.arc(cx, cy, r * 18, rnd() * 6, rnd() * 6 + 4); g.stroke(); }
  if (dmg >= 3) {
    g.fillStyle = 'rgba(10,10,14,0.35)';
    for (let k = 0; k < 6; k++) { g.beginPath(); const x = cx + (rnd() - 0.5) * W * 0.5, y = cy + (rnd() - 0.5) * H * 0.3; g.moveTo(x, y); g.lineTo(x + 30 + rnd() * 40, y + rnd() * 30); g.lineTo(x + rnd() * 30, y + 30 + rnd() * 40); g.closePath(); g.fill(); }
    // fire glow at edges
    const grd = g.createRadialGradient(cx, H * 0.45, H * 0.1, cx, H * 0.45, H * 0.6); grd.addColorStop(0, 'rgba(255,120,20,0)'); grd.addColorStop(1, 'rgba(255,80,10,0.35)');
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
  }
}

function updateHUD() {
  for (let i = 0; i < G_.players.length; i++) {
    const p = G_.players[i], ui = UIS[i]; if (!ui || !ui.rect) continue;
    const s = p.sys;
    // switches
    ui.pane.querySelectorAll('[data-sw]').forEach((b) => {
      const k = b.dataset.sw; let on = false, st = '';
      if (k === 'gear') { on = s.gear; st = s.gear ? 'DN' : 'UP'; }
      else if (k === 'flaps') { on = s.flaps > 0; st = String(s.flaps); }
      else if (k === 'door') { on = s.door; st = s.door ? 'OPEN' : 'SHUT'; }
      else if (k === 'parkBrk') { on = s.parkBrk; st = s.parkBrk ? 'SET' : 'OFF'; }
      else if (k === 'fireext' || k === 'repair' || k === 'cannon' || k === 'missile' || k === 'flares') { on = false; }
      else if (k in s) { on = !!s[k]; st = s[k] ? 'ON' : 'OFF'; }
      b.classList.toggle('on', on);
      const sm = b.querySelector('small'); if (sm) sm.textContent = st;
    });
    ui.q('revbtn').classList.toggle('on', s.rev);
    { const eb = ui.pane.querySelector('[data-prim="eng"]'); if (eb) { const on = s.eng1 && s.eng2; eb.classList.toggle('on', on); eb.querySelector('small').textContent = on ? 'ON' : (s.eng1 || s.eng2 ? '1 ENG' : 'OFF'); }
      const pb = ui.pane.querySelector('[data-prim="panel"]'); if (pb) { pb.classList.toggle('on', !ui.pane.classList.contains('panelClosed')); pb.querySelector('small').textContent = ui.pane.classList.contains('panelClosed') ? 'OPEN' : 'CLOSE'; } }
    { const di = destInfo(p); ui.q('destb').textContent = 'DEST ' + di.a.code; ui.q('simr').textContent = 'SIM RATE ' + (G_.simRate || 1) + 'X'; }
    ui.q('extb').textContent = 'EXT CAM: ' + G_.extCam.toUpperCase();
    // lever
    const thr = ui.q('thr'); const h = thr.clientHeight || 80;
    ui.q('lever').style.top = (8 + (1 - p.throttle) * (h - 16)) + 'px';
    ui.q('thrTxt').textContent = 'THR ' + Math.round(p.throttle * 100) + '%  N1 ' + Math.round((p.n1 + p.n1b) / 2 * 100) + '%';
    // annunciators
    const fwd = fwdOf(p.yaw); const closing = p.vel.x * fwd.x + p.vel.z * fwd.z;
    const wd = p.wallDist == null ? 999 : p.wallDist;
    const A = {
      STALL: p.stall && !p.onGround && p.wasAir ? 'r' : '',
      'PULL UP': p.gpws === 'PULL UP' ? 'r' : '',
      TERRAIN: p.gpws === 'TERRAIN' ? 'r' : '',
      OVERSPEED: p.overspeed ? 'r' : '',
      LIMIT: Math.hypot(p.pos.x, p.pos.z) > 16000000 ? 'r' : '',
      GEAR: !s.gear && (p.pos.y < 40) ? 'a' : (s.gear ? 'g' : ''),
      FIRE: s.fire ? 'r' : '',
      DOOR: s.door ? (!p.onGround ? 'r' : 'a') : '',
      BRK: s.parkBrk ? 'a' : '',
      HULL: p.hull < p.hullMax * 0.5 ? (p.hull < p.hullMax * 0.25 ? 'r' : 'a') : '',
    };
    let anyWarn = false;
    ui.pane.querySelectorAll('[data-an]').forEach((el) => { const v = A[el.dataset.an]; el.className = 'an' + (v ? ' ' + v : ''); if (v === 'r') anyWarn = true; });
    if (anyWarn && p.alive && G_.time - (p.warnT || -9) > 1.2) { p.warnT = G_.time; if (s.batt) SND.warn(); }
    // hint
    const hb = ui.q('hint');
    if (p.hint && p.alive) { hb.style.display = 'block'; hb.textContent = p.hint; } else hb.style.display = 'none';
    // mission
    const mb = ui.q('mission'); let obj = '';
    if (isPax() && p.mission) {
      const m = p.mission;
      obj = m.state === 'pickup' ? ' PICK UP PASSENGERS AT PAD ' + padById(m.src).en.toUpperCase() : ' DELIVER ' + p.pax + ' PASSENGERS TO PAD ' + padById(m.dst).en.toUpperCase();
      const t = padById(m.state === 'pickup' ? m.src : m.dst); const dist = Math.hypot(t.x - p.pos.x, t.z - p.pos.z);
      obj += '<br><small>' + Math.round(dist) + ' m · DELIVERED ' + p.delivered + ' ·  ' + p.stars + ' · COINS ' + p.coins + (m.state === 'pickup' || p.pax ? ' · OPEN DOOR ON PAD' : '') + '</small>';
    }
    if (isCombat()) obj += (obj ? '<br>' : '') + ' ENEMIES DOWN: ' + p.kills + ' · LEFT ' + G_.enemies.filter((e) => e.alive).length + (s.masterArm ? ' · ARMED' : ' · MASTER ARM OFF');
    if (G_.online) obj += '<br><small>ONLINE ROOM ' + NET.code + ' · ' + (Object.keys(G_.remotes).length + 1) + ' PLAYERS</small>';
    mb.innerHTML = obj; mb.style.display = obj ? 'block' : 'none';
    ui.q('pname').textContent = (G_.split || G_.online ? p.name + ' · ' : '') + p.C.en.toUpperCase() + (G_.split && i === 1 ? ' · ARROWS + Q/E' : '');
    if (!p.alive) ui.q('crash').style.display = 'block';
    drawPFD(ui, p); drawRadar(ui, p); drawGlass(ui, p);
  }
}

// ---------------- keyboard ----------------
// P1: W/S throttle, arrows stick, Q/E yaw. 2P: P1 uses WASD as stick? Spec says arrows/WASD for stick. In split, P1 = WASD stick + Shift/Ctrl throttle; P2 = arrows + ...
const KEYS1 = { pitchUp: ['ArrowUp'], pitchDn: ['ArrowDown'], rollL: ['ArrowLeft'], rollR: ['ArrowRight'], thrUp: ['KeyW'], thrDn: ['KeyS'], yawL: ['KeyQ'], yawR: ['KeyE'] };
const KEYS1_SPLIT = { pitchUp: ['KeyW'], pitchDn: ['KeyS'], rollL: ['KeyA'], rollR: ['KeyD'], thrUp: ['ShiftLeft'], thrDn: ['ControlLeft'], yawL: ['KeyQ'], yawR: ['KeyE'] };
const KEYS2 = { pitchUp: ['ArrowUp'], pitchDn: ['ArrowDown'], rollL: ['ArrowLeft'], rollR: ['ArrowRight'], thrUp: ['ShiftRight'], thrDn: ['ControlRight'], yawL: ['Comma'], yawR: ['Period'] };
function keyAction(code) {
  const res = [];
  const maps = G_.split ? [[0, KEYS1_SPLIT], [1, KEYS2]] : [[0, KEYS1]];
  if (!G_.split) { for (const k in KEYS1_SPLIT) if (['KeyA', 'KeyD'].includes(code) && KEYS1_SPLIT[k].includes(code)) res.push([0, k === 'rollL' ? 'rollL' : 'rollR']); }
  for (const [pi, m] of maps) for (const k in m) if (m[k].includes(code)) res.push([pi, k]);
  return res;
}
const TOGGLE_KEYS = { KeyB: 'parkBrk', KeyG: 'gear', KeyF: 'flaps', KeyX: 'airbrake', KeyL: 'landLt', KeyO: 'door' };
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  audioInit();
  if (!G_.running) return;
  const p0 = G_.players[0];
  if (e.code === 'KeyR') { for (const p of G_.players) respawnPlayer(p); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
  if (TOGGLE_KEYS[e.code] && p0) { toggleSwitch(p0, TOGGLE_KEYS[e.code]); return; }
  if (e.code === 'Space' && p0) { p0.input.fire = true; fireCannon(p0); return; }
  if (e.code === 'KeyM' && p0) { fireMissile(p0); return; }
  if (e.code === 'KeyZ') { const p = G_.players[G_.split ? 0 : 0]; if (p) p.input.lookL = true; return; }
  if (e.code === 'KeyC') { const p = G_.players[0]; if (p) p.input.lookR = true; return; }
  for (const [pi, k] of keyAction(e.code)) { const p = G_.players[pi]; if (p) p.input[k] = true; }
});
window.addEventListener('keyup', (e) => {
  const p0 = G_.players[0];
  if (e.code === 'Space' && p0) p0.input.fire = false;
  if (e.code === 'KeyZ' && p0) p0.input.lookL = false;
  if (e.code === 'KeyC' && p0) p0.input.lookR = false;
  for (const [pi, k] of keyAction(e.code)) { const p = G_.players[pi]; if (p) p.input[k] = false; }
});
window.addEventListener('blur', () => { for (const p of G_.players) p.input = makeInput(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
