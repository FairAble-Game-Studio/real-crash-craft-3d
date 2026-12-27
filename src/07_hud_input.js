
// ===================== HUD, TOUCH CONTROLS, KEYBOARD =====================
const UIS = [];
function buildPaneUI(i) {
  const pane = document.createElement('div'); pane.className = 'pane'; pane.id = 'pane' + i;
  pane.innerHTML = '<div class="hudTop">'
    + '<div class="hb" data-k="spd">0 <small>km/h</small></div>'
    + '<div class="hb" data-k="alt">0 <small>m</small></div>'
    + '<div class="hb hull"><span data-k="hull">❤️ ตัวถัง 100%</span><div class="hullbar"><i></i></div><div class="parts"><span data-p="nose">หัว</span><span data-p="wingL">ปีกซ้าย</span><span data-p="wingR">ปีกขวา</span><span data-p="engine">เครื่องยนต์</span></div></div>'
    + '</div>'
    + '<div class="obj"><div class="hb" data-k="obj"></div></div>'
    + '<div class="compass" data-k="compass" style="display:none"><span class="ar">⬆</span> <span data-k="ctxt"></span></div>'
    + '<div class="warn" data-k="warn">⚠️ ระวังกำแพง! WALL AHEAD</div>'
    + '<div class="toast" data-k="toast"></div>'
    + '<div class="crashRep" data-k="crash"><h3>💥 ยานพัง!</h3><div class="d" data-k="crashd"></div><button data-k="respawn">🔄 ซ่อมยาน / เกิดใหม่</button></div>'
    + '<div class="topBtns">'
    + '<button data-k="stab">⚖️ ทรงตัว: เปิด</button>'
    + '<button data-k="cam">🎥 มุมมอง: ตามหลัง</button>'
    + '<button data-k="repair">🔄 เกิดใหม่</button>'
    + '<button data-k="shield" class="wpn">🛡️ โล่</button>'
    + '</div>'
    + '<div class="pname" data-k="pname"></div>';
  $('hud').appendChild(pane);
  const ui = { pane, q: (k) => pane.querySelector('[data-k="' + k + '"]'), toasts: [], btns: {} };
  ui.q('respawn').addEventListener('click', () => { const p = G_.players[i]; if (p) respawnPlayer(p); });
  ui.q('repair').addEventListener('click', () => { const p = G_.players[i]; if (p) respawnPlayer(p); });
  ui.q('stab').addEventListener('click', () => { const p = G_.players[i]; if (p) { p.stab = !p.stab; toast(p, p.stab ? '⚖️ ตัวช่วยทรงตัว: เปิด' : '⚖️ ตัวช่วยทรงตัว: ปิด (นิวตันดิบ!)'); } });
  ui.q('cam').addEventListener('click', () => cycleCam(i));
  ui.q('shield').addEventListener('click', () => { const p = G_.players[i]; if (p) useShield(p); });
  // touch controls
  const mk = (cls, label, key) => { const b = document.createElement('div'); b.className = 'bt ' + cls; b.innerHTML = label; b.dataset.key = key; pane.appendChild(b); ui.btns[key] = b; bindHold(b, i, key); return b; };
  mk('thr', '↑<br>เร่ง', 'thr');
  mk('brk', '↓<br>ถอย/เบรก', 'brk');
  mk('', '⬆️<br>ยกตัว', 'up');
  mk('', '⬇️<br>ลง', 'down');
  mk('fire wpn', '🔫<br>ยิง', 'fire');
  mk('msl wpn', '🚀<br>จรวด', 'missile');
  const stick = document.createElement('div'); stick.className = 'stick'; pane.appendChild(stick);
  const knob = document.createElement('div'); knob.className = 'knob'; stick.appendChild(knob);
  ui.stick = stick; ui.knob = knob; bindStick(stick, knob, i);
  UIS.push(ui);
  return ui;
}
function useShield(p) {
  if (!isCombat() || p.shieldCd > 0) return;
  p.shield = 5; p.shieldCd = 15; toast(p, '🛡️ โล่ป้องกัน 5 วินาที!');
}
const CAMS = ['chase', 'cockpit', 'orbit'];
const CAM_TH = { chase: 'ตามหลัง', cockpit: 'ห้องนักบิน', orbit: 'รอบยาน' };
function cycleCam(i) { G_.camMode[i] = CAMS[(CAMS.indexOf(G_.camMode[i]) + 1) % 3]; }

// pointerId isolation: each control tracks its own pointer
function bindHold(el, i, key) {
  const set = (v) => { const p = G_.players[i]; if (!p) return; p.input[key] = v; el.classList.toggle('on', v); if (v && key === 'missile') fireMissile(p); };
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} el._pid = e.pointerId; audioInit(); set(true); });
  const off = (e) => { if (el._pid !== undefined && e.pointerId !== el._pid) return; el._pid = undefined; set(false); };
  el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
function bindStick(stick, knob, i) {
  let pid = null;
  const upd = (e) => {
    const r = stick.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const R = r.width * 0.38;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    knob.style.transform = 'translate(' + (dx * R) + 'px,' + (dy * R) + 'px)';
    const p = G_.players[i]; if (p) { p.input.sx = Math.abs(dx) < 0.12 ? 0 : dx; }
  };
  const end = (e) => { if (pid === null || e.pointerId !== pid) return; pid = null; knob.style.transform = ''; const p = G_.players[i]; if (p) p.input.sx = 0; };
  stick.addEventListener('pointerdown', (e) => { e.preventDefault(); if (pid !== null) return; pid = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (x) {} audioInit(); upd(e); });
  stick.addEventListener('pointermove', (e) => { if (pid !== null && e.pointerId === pid) upd(e); });
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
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
    // control sizes
    const u = Math.max(46, Math.min(78, Math.min(w, h) * 0.13));
    const small = n === 2 && !portrait;
    const bs = small ? u * 0.85 : u;
    const place = (el, css) => Object.assign(el.style, css);
    const B = ui.btns;
    place(B.thr, { right: '10px', bottom: (bs * 1.15 + 18) + 'px', width: bs * 1.15 + 'px', height: bs * 1.15 + 'px', borderRadius: '50%' });
    place(B.brk, { right: (bs * 1.15 + 18) + 'px', bottom: '12px', width: bs * 0.95 + 'px', height: bs * 0.95 + 'px', borderRadius: '50%' });
    place(B.up, { right: (bs * 2.35 + 24) + 'px', bottom: (bs * 1.15 + 18) + 'px', width: bs * 0.9 + 'px', height: bs * 0.9 + 'px' });
    place(B.down, { right: (bs * 2.35 + 24) + 'px', bottom: '12px', width: bs * 0.9 + 'px', height: bs * 0.9 + 'px' });
    place(B.fire, { right: '10px', bottom: (bs * 2.45 + 26) + 'px', width: bs * 0.95 + 'px', height: bs * 0.8 + 'px' });
    place(B.missile, { right: (bs * 1.05 + 16) + 'px', bottom: (bs * 2.45 + 26) + 'px', width: bs * 0.95 + 'px', height: bs * 0.8 + 'px' });
    const ss = bs * 2.0;
    place(ui.stick, { left: '14px', bottom: '14px', width: ss + 'px', height: ss + 'px' });
    place(ui.knob, { left: (ss / 2 - ss * 0.2) + 'px', top: (ss / 2 - ss * 0.2) + 'px', width: ss * 0.4 + 'px', height: ss * 0.4 + 'px' });
    const wpn = isCombat();
    B.fire.style.display = wpn ? '' : 'none'; B.missile.style.display = wpn ? '' : 'none'; ui.q('shield').style.display = wpn ? '' : 'none';
    ui.pane.style.setProperty('--compassTop', ((n === 2 && portrait ? 118 : 124)) + 'px');
    
    ui.pane.querySelector('.obj').style.maxWidth = '96%';
    ui.pane.querySelector('.hudTop').style.maxWidth = (n === 2 ? 62 : 70) + '%';
  }
  let line = $('splitLine');
  if (n === 2 && G_.running) {
    if (!line) { line = document.createElement('div'); line.id = 'splitLine'; line.className = 'splitLine'; $('hud').appendChild(line); }
    line.style.display = 'block';
    if (portrait) Object.assign(line.style, { left: '0', top: (H / 2 - 2) + 'px', width: W + 'px', height: '4px' });
    else Object.assign(line.style, { left: (W / 2 - 2) + 'px', top: '0', width: '4px', height: H + 'px' });
  } else if (line) line.style.display = 'none';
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
function showCrashReport(p, rec) {
  const ui = UIS[p.slot]; if (!ui) return;
  const what = rec.what === 'wall' ? 'ชนกำแพง' : rec.what === 'ground' ? 'กระแทกพื้น' : rec.what === 'craft' ? 'ชนยานลำอื่น' : 'ถูกยิง';
  ui.q('crashd').innerHTML = 'แรงกระแทก ' + rec.kmh + ' km/h (' + rec.g + ' G)<br><small>' + what + ' · Impact ' + (rec.v).toFixed(1) + ' m/s</small>';
  ui.q('crash').style.display = 'block';
}

function updateHUD() {
  for (let i = 0; i < G_.players.length; i++) {
    const p = G_.players[i], ui = UIS[i]; if (!ui) continue;
    const sp = p.vel.length() * 3.6;
    ui.q('spd').innerHTML = Math.round(sp) + ' <small>km/h</small>';
    ui.q('alt').innerHTML = Math.round(p.pos.y) + ' <small>m</small>';
    const pct = Math.max(0, Math.round(p.hull / p.hullMax * 100));
    ui.q('hull').textContent = '❤️ ตัวถัง ' + pct + '%';
    const bar = ui.pane.querySelector('.hullbar i'); bar.style.width = pct + '%'; bar.style.background = pct > 50 ? 'linear-gradient(90deg,#3ccf6a,#9be15d)' : pct > 25 ? '#f9a825' : '#e53935';
    for (const k of ['nose', 'wingL', 'wingR', 'engine']) { const s = ui.pane.querySelector('[data-p="' + k + '"]'); const v = p.parts[k]; s.className = v >= 0.99 ? '' : v > 0.6 ? 'd1' : v > 0.3 ? 'd2' : 'd3'; }
    ui.q('stab').textContent = '⚖️ ทรงตัว: ' + (p.stab ? 'เปิด' : 'ปิด');
    ui.q('cam').textContent = '🎥 มุมมอง: ' + CAM_TH[G_.camMode[i]];
    ui.q('pname').textContent = (G_.split || G_.online ? p.name + ' · ' : '') + p.C.em + ' ' + p.C.th + (G_.split && i === 1 ? ' · คีย์บอร์ด ↑↓←→ / Enter / RShift' : '');
    // objective
    let obj = '';
    if (isPax() && p.mission) {
      const m = p.mission;
      obj += m.state === 'pickup' ? '🧑‍🚀 ไปรับผู้โดยสารที่ <b>' + padById(m.src).th + '</b><br><small>ลงจอดนิ่ม ๆ ในวงแหวน</small>' : '🧑‍🚀 ส่ง ' + p.pax + ' คนที่ <b>' + padById(m.dst).th + '</b><br><small>ลงจอดนิ่ม ๆ ในวงแหวน</small>';
      obj += '<br>✅ ส่งแล้ว ' + p.delivered + ' คน · ⭐ ' + p.stars + ' · 🪙 ' + p.coins;
    }
    if (isCombat()) obj += (obj ? '<br>' : '') + '⚔️ ศัตรูที่กำจัด: ' + p.kills + ' · เหลือ ' + G_.enemies.filter((e) => e.alive).length + (p.shield > 0 ? ' · 🛡️' + p.shield.toFixed(0) : '');
    if (G_.online) { obj += '<br><small>🌐 ห้อง ' + NET.code + ' · ' + (Object.keys(G_.remotes).length + 1) + ' คน</small>'; }
    ui.q('obj').innerHTML = obj;
    // compass
    const cp = ui.q('compass');
    if (isPax() && p.mission && p.alive) {
      const t = padById(p.mission.state === 'pickup' ? p.mission.src : p.mission.dst);
      const dx = t.x - p.pos.x, dz = t.z - p.pos.z; const dist = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, -dz); const rel = wrapPi(ang - p.yaw);
      cp.style.display = 'block';
      cp.querySelector('.ar').style.transform = 'rotate(' + (-rel) + 'rad)';
      cp.querySelector('[data-k="ctxt"]').textContent = (p.mission.state === 'pickup' ? '🟢 รับที่ ' : '🟡 ส่งที่ ') + t.th + ' · ' + Math.round(dist) + ' m';
    } else cp.style.display = 'none';
    // wall warning
    const w = ui.q('warn');
    const fwd = fwdOf(p.yaw); const closing = p.vel.x * fwd.x + p.vel.z * fwd.z;
    const wd = p.wallDist == null ? 999 : p.wallDist;
    if (p.alive && wd < 160 && closing > 12) { w.style.display = 'block'; w.textContent = '⚠️ ระวังกำแพง! ' + Math.round(wd) + ' m · ' + Math.round(closing * 3.6) + ' km/h'; }
    else if (p.alive && !p.onGround && p.vel.y < -11 && p.pos.y < 40) { w.style.display = 'block'; w.textContent = '⚠️ ลงเร็วเกินไป! ดึงขึ้น ⬆️'; }
    else w.style.display = 'none';
    if (!p.alive) ui.q('crash').style.display = 'block';
  }
}

// ---------------- keyboard ----------------
const KEYS = {};
const KMAP1 = { thr: ['KeyW'], brk: ['KeyS'], left: ['KeyA'], right: ['KeyD'], up: ['Space'], down: ['ShiftLeft'], fire: ['KeyF'], missile: ['KeyE'] };
const KMAP2 = { thr: ['ArrowUp'], brk: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], up: ['Enter', 'Numpad0', 'ControlRight'], down: ['ShiftRight', 'NumpadDecimal'], fire: ['Slash', 'Numpad1'], missile: ['Period', 'Numpad2'] };
const KMAP1_SOLO_EXTRA = { thr: ['ArrowUp'], brk: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
function keyPlayer(code) {
  if (!G_.split) { for (const k in KMAP1) if (KMAP1[k].includes(code)) return [0, k]; for (const k in KMAP1_SOLO_EXTRA) if (KMAP1_SOLO_EXTRA[k].includes(code)) return [0, k]; return null; }
  for (const k in KMAP1) if (KMAP1[k].includes(code)) return [0, k];
  for (const k in KMAP2) if (KMAP2[k].includes(code)) return [1, k];
  return null;
}
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  audioInit();
  if (!G_.running) return;
  if (e.code === 'KeyR') { for (const p of G_.players) if (!G_.split || true) respawnPlayer(p); return; }
  if (e.code === 'KeyC') { cycleCam(0); return; }
  if (e.code === 'KeyQ') { const p = G_.players[0]; if (p) useShield(p); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { togglePause(); return; }
  const kp = keyPlayer(e.code); if (!kp) return;
  const p = G_.players[kp[0]]; if (!p) return;
  p.input[kp[1]] = true;
  if (kp[1] === 'missile') fireMissile(p);
});
window.addEventListener('keyup', (e) => {
  const kp = keyPlayer(e.code); if (!kp) return;
  const p = G_.players[kp[0]]; if (!p) return;
  p.input[kp[1]] = false;
});
window.addEventListener('blur', () => { for (const p of G_.players) p.input = makeInput(); });
// anti-zoom lock
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
