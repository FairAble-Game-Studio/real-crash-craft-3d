
// ===================== ONLINE (Supabase Realtime Broadcast) =====================
const SB_HOST = 'gnekmucmrbhgroogcask.supabase.co', SB_KEY = 'sb_publishable_rz5UJIdh7vr_IALCYRppHQ_Bpcrj27j';
const NET = { ws: null, code: null, id: 'c' + Math.random().toString(36).slice(2, 10), isHost: false, joined: false, ref: 0, joinRef: null, hb: null, ros: [], want: false, retry: 0, slot: -1, cb: null, started: false, cfg: null, lastRx: 0, helloT: null, wd: null };
const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function genCode() { let s = ''; for (let i = 0; i < 4; i++) s += CHARS[Math.floor(Math.random() * CHARS.length)]; return s; }
const topic = () => 'realtime:realcraft-' + NET.code;
const r2 = (v) => Math.round(v * 100) / 100;
function dot(s) { $('netDot').className = 'dot ' + (s === 'ok' ? 'ok' : s === 'bad' ? 'bad' : ''); }
function netConnect(cb) {
  NET.want = true; try { if (NET.ws) { NET.ws.onclose = null; NET.ws.close(); } } catch (e) {} clearInterval(NET.hb); NET.joined = false; dot('wait'); let ws;
  try { ws = new WebSocket('wss://' + SB_HOST + '/realtime/v1/websocket?apikey=' + SB_KEY + '&vsn=1.0.0'); } catch (e) { dot('bad'); return; } NET.ws = ws;
  if (cb) NET.cb = cb;
  ws.onopen = () => { NET.retry = 0; NET.lastRx = Date.now(); NET.hb = setInterval(() => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++NET.ref) })); }, 8000); netJoin(); };
  ws.onmessage = (ev) => {
    NET.lastRx = Date.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
    if (m.event === 'phx_reply' && m.ref === NET.joinRef) { if (m.payload && m.payload.status === 'ok') { NET.joined = true; dot('ok'); const c = NET.cb; NET.cb = null; if (c) c(); } else { dot('bad'); setTimeout(() => { if (NET.want && !NET.joined) netJoin(); }, 1500); } return; }
    if (m.event === 'broadcast' && m.payload && m.payload.payload) { const d = m.payload.payload; if (d.from !== NET.id && (!d.to || d.to === NET.id)) handleNet(d); }
  };
  ws.onclose = () => { if (NET.ws !== ws) return; clearInterval(NET.hb); NET.joined = false; if (!NET.want) return; dot('bad'); NET.retry++; setTimeout(() => { if (NET.want && NET.ws === ws) netConnect(null); }, Math.min(4000, 600 * NET.retry)); };
  ws.onerror = () => {};
  if (!NET.wd) NET.wd = setInterval(() => { if (!NET.want) return; const w = NET.ws; if (!w || w.readyState === 3) { netConnect(null); return; } if (w.readyState === 1 && Date.now() - NET.lastRx > 25000) { try { w.close(); } catch (e) {} } if (w.readyState === 1 && !NET.joined && Date.now() - (NET.joinAt || 0) > 8000) netJoin(); }, 3000);
}
function netJoin() { const ws = NET.ws; if (!ws || ws.readyState !== 1) return; NET.joinRef = String(++NET.ref); NET.joinAt = Date.now(); ws.send(JSON.stringify({ topic: topic(), event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: NET.id } } }, ref: NET.joinRef, join_ref: NET.joinRef })); }
function netSend(m) { const ws = NET.ws; if (!ws || ws.readyState !== 1 || !NET.joined) return false; m.from = NET.id; ws.send(JSON.stringify({ topic: topic(), event: 'broadcast', payload: { type: 'broadcast', event: 'msg', payload: m }, ref: String(++NET.ref) })); return true; }
function netLeave() { NET.want = false; clearInterval(NET.hb); clearInterval(NET.helloT); try { if (NET.ws) { NET.ws.onclose = null; NET.ws.close(); } } catch (e) {} NET.ws = null; NET.joined = false; NET.code = null; NET.ros = []; NET.isHost = false; NET.started = false; NET.slot = -1; G_.online = false; clearRemotes(); }
const wake = () => { if (!NET.want || !NET.code) return; const w = NET.ws; if (!w || w.readyState > 1) netConnect(null); else if (NET.joined && !NET.isHost) netSend({ t: 'hello', craft: S.craft }); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
window.addEventListener('online', wake);

function cfgNow() { return { mode: S.mode }; }
function sendLobby() { netSend({ t: 'lobby', ros: NET.ros, cfg: cfgNow(), st: NET.started }); }
function openLobby(msg) { G_.online = true; $('lbCode').textContent = NET.code; $('lbMsg').textContent = msg || ''; renderLobby(); show('lobby'); }
function renderLobby() {
  $('lbRos').innerHTML = NET.ros.map((r) => { const c = CRAFTS[clamp(r.craft | 0, 0, CRAFTS.length - 1)]; return '<div>' + ['', '', '', ''][r.slot % 4] + ' P' + (r.slot + 1) + ' · ' + c.em + ' ' + c.en + (r.id === NET.id ? ' (YOU)' : '') + '</div>'; }).join('') || '<div>CONNECTING...</div>';
  const c = NET.isHost ? cfgNow() : (NET.cfg || cfgNow());
  const md = MODES.find((m) => m.id === c.mode) || MODES[0];
  $('lbInfo').textContent = md.em + ' ' + md.en.toUpperCase();
  $('lbGo').style.display = NET.isHost ? '' : 'none'; if (!NET.isHost && !$('lbMsg').textContent) $('lbMsg').textContent = 'WAITING FOR HOST TO LAUNCH...';
}
function makeRoom() { audioInit(); netLeave(); G_.online = true; NET.isHost = true; NET.code = genCode(); NET.slot = 0; NET.started = false; NET.ros = [{ id: NET.id, slot: 0, craft: S.craft }]; openLobby(''); netConnect(sendLobby); }
function joinRoom(code) {
  code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); if (code.length !== 4) { $('joinErr').textContent = 'Please enter the full 4-character code'; return; }
  audioInit(); netLeave(); G_.online = true; NET.isHost = false; NET.code = code; NET.slot = -1; NET.ros = [];
  hide('joinOv'); openLobby('JOINING ROOM...'); let n = 0; netConnect(() => netSend({ t: 'hello', craft: S.craft }));
  clearInterval(NET.helloT); NET.helloT = setInterval(() => { if (NET.slot >= 0 || !NET.code) { clearInterval(NET.helloT); return; } n++; if (NET.joined) netSend({ t: 'hello', craft: S.craft }); if (n === 6) $('lbMsg').textContent = 'ROOM NOT FOUND — CHECK THE CODE AND TRY AGAIN'; }, 1500);
}
function handleNet(m) {
  if (m.t === 'hello') {
    if (!NET.isHost) return;
    let r = NET.ros.find((x) => x.id === m.from);
    if (!r) { if (NET.ros.length >= 4) { netSend({ t: 'full', to: m.from }); return; } const used = NET.ros.map((x) => x.slot); let slot = 0; while (used.includes(slot)) slot++; r = { id: m.from, slot, craft: clamp(m.craft | 0, 0, CRAFTS.length - 1) }; NET.ros.push(r); }
    else if (m.craft != null) r.craft = clamp(m.craft | 0, 0, CRAFTS.length - 1);
    sendLobby(); if (NET.started && NET.cfg) netSend({ t: 'start', cfg: NET.cfg, ros: NET.ros, to: m.from }); renderLobby();
  } else if (m.t === 'lobby') {
    if (NET.isHost) return; NET.ros = m.ros || []; NET.cfg = m.cfg; const me = NET.ros.find((x) => x.id === NET.id); NET.slot = me ? me.slot : -1; renderLobby();
  } else if (m.t === 'full') {
    $('lbMsg').textContent = 'ROOM IS FULL (4 PLAYERS)';
  } else if (m.t === 'start') {
    if (NET.isHost) return; NET.started = true; NET.ros = m.ros || NET.ros; NET.cfg = m.cfg; hide('lobby');
    startGame({ online: true, mode: m.cfg.mode });
  } else if (m.t === 'st') {
    updateRemote(m);
  } else if (m.t === 'crash') {
    const r = G_.remotes[m.from]; if (r) { r.alive = false; r.mesh.visible = false; fireball(new THREE.Vector3(m.x, m.y + 2, m.z)); }
  } else if (m.t === 'bye') {
    removeRemote(m.from);
  }
}
function clearRemotes() { for (const id in G_.remotes) scene.remove(G_.remotes[id].mesh); G_.remotes = {}; }
function removeRemote(id) { const r = G_.remotes[id]; if (r) { scene.remove(r.mesh); delete G_.remotes[id]; } }
function updateRemote(m) {
  if (!G_.online || !G_.running) return;
  let r = G_.remotes[m.from];
  if (!r) {
    const mesh = new THREE.Group(); const tilt = new THREE.Group(); mesh.add(tilt); const model = buildCraft(clamp(m.c | 0, 0, CRAFTS.length - 1), PCOLS[(m.slot | 0) % 4]); tilt.add(model); scene.add(mesh);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 64, (g) => { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText('P' + ((m.slot | 0) + 1), 64, 46); }), depthTest: false }));
    tag.scale.set(8, 4, 1); tag.position.y = 9; mesh.add(tag);
    r = G_.remotes[m.from] = { mesh, tilt, model, craft: m.c | 0, pos: new THREE.Vector3(m.x, m.y, m.z), tp: new THREE.Vector3(m.x, m.y, m.z), vel: new THREE.Vector3(), yaw: m.yaw, tyaw: m.yaw, radius: model.userData.radius, alive: true, slot: m.slot, last: Date.now() };
  }
  r.tp.set(m.x, m.y, m.z); r.vel.set(m.vx, m.vy, m.vz); r.tyaw = m.yaw; r.pitch = m.pitch; r.roll = m.roll; r.alive = !!m.a; r.mesh.visible = !!m.a; r.last = Date.now();
  if ((m.c | 0) !== r.craft) { r.tilt.remove(r.model); r.model = buildCraft(clamp(m.c | 0, 0, CRAFTS.length - 1), PCOLS[(m.slot | 0) % 4]); r.tilt.add(r.model); r.craft = m.c | 0; }
}
function stepRemotes(dt) {
  for (const id in G_.remotes) {
    const r = G_.remotes[id];
    r.pos.lerp(r.tp, Math.min(1, dt * 8)); r.pos.addScaledVector(r.vel, dt * 0.5 * Math.min(1, dt * 8));
    r.yaw += wrapPi(r.tyaw - r.yaw) * Math.min(1, dt * 8);
    r.mesh.position.copy(r.pos); r.mesh.rotation.set(0, r.yaw, 0); r.tilt.rotation.set(r.pitch || 0, 0, r.roll || 0);
    if (Date.now() - r.last > 15000) removeRemote(id);
  }
}
let netAcc = 0;
function netBroadcastState(dt) {
  if (!G_.online || !G_.running) return;
  netAcc += dt; if (netAcc < 0.066) return; netAcc = 0;
  const p = G_.players[0]; if (!p) return;
  netSend({ t: 'st', slot: p.slot, c: p.craftIdx, x: r2(p.pos.x), y: r2(p.pos.y), z: r2(p.pos.z), vx: r2(p.vel.x), vy: r2(p.vel.y), vz: r2(p.vel.z), yaw: r2(p.yaw), pitch: r2(p.pitch), roll: r2(p.roll), a: p.alive ? 1 : 0 });
}

// ===================== MENU =====================
const STARTS = [{ id: 'ready', em: '', en: 'START: READY', d: 'Power & engines ON · throttle 0% · park brake SET' }, { id: 'cold', em: '', en: 'START: COLD & DARK', d: 'Everything OFF — start up like a real pilot' }];
function renderMenu() {
  $('startGrid').innerHTML = STARTS.map((m) => '<div class="card' + (S.start === m.id ? ' on' : '') + '" data-s="' + m.id + '"><span class="em">' + m.em + '</span>' + m.en + '<span class="en">' + m.d + '</span></div>').join('');
  $('modeGrid').innerHTML = MODES.map((m) => '<div class="card' + (S.mode === m.id ? ' on' : '') + '" data-m="' + m.id + '"><span class="em">' + m.em + '</span>' + m.en.toUpperCase() + '<span class="en">' + m.en + '</span></div>').join('');
  if (!S.cat) S.cat = 'all';
  $('mapGrid').innerHTML = MAPS.map((m, i) => '<div class="card' + (S.map === i ? ' on' : '') + '" data-map="' + i + '">' + m.en + '<span class="en">' + m.desc + '</span></div>').join('');
  $('catTabs').innerHTML = FLEET_CATS.map((c) => '<button class="tab' + (S.cat === c.id ? ' on' : '') + '" data-cat="' + c.id + '">' + c.en + ' (' + (c.id === 'all' ? CRAFTS.length : CRAFTS.filter((x) => x.cat === c.id).length) + ')</button>').join('');
  $('craftGrid').innerHTML = CRAFTS.map((c, i) => ({ c, i })).filter((o) => S.cat === 'all' || o.c.cat === S.cat).map(({ c, i }) => '<div class="card' + (S.craft === i ? ' on' : '') + '" data-c="' + i + '">' + c.en.toUpperCase() + '<span class="en">' + c.en + '</span><span class="st">' + c.hull + ' · ' + c.pax + ' · ' + Math.round(c.vmax * 3.6) + 'km/h</span></div>').join('');
  const c = CRAFTS[S.craft], m = MODES.find((x) => x.id === S.mode);
  $('selInfo').textContent = m.em + ' ' + m.en.toUpperCase() + ' · ' + c.em + ' ' + c.en + ' — ' + c.desc + ' · START: ' + (S.start === 'cold' ? 'COLD & DARK' : 'READY');
}
$('modeGrid').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (!c) return; S.mode = c.dataset.m; saveS(); renderMenu(); if (NET.isHost && NET.code) sendLobby(); });
$('mapGrid').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (!c) return; S.map = +c.dataset.map; saveS(); applyMap(S.map); renderMenu(); });
$('catTabs').addEventListener('click', (e) => { const c = e.target.closest('.tab'); if (!c) return; S.cat = c.dataset.cat; renderMenu(); });
$('startGrid').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (!c) return; S.start = c.dataset.s; saveS(); renderMenu(); });
$('craftGrid').addEventListener('click', (e) => { const c = e.target.closest('.card'); if (!c) return; S.craft = +c.dataset.c; saveS(); renderMenu(); if (NET.code && !NET.isHost) netSend({ t: 'hello', craft: S.craft }); if (NET.isHost) { const r = NET.ros.find((x) => x.id === NET.id); if (r) r.craft = S.craft; sendLobby(); } });
$('b1p').onclick = () => { audioInit(); startGame({ split: false, mode: S.mode }); };
$('b2p').onclick = () => { audioInit(); startGame({ split: true, mode: S.mode }); };
$('bTut').onclick = () => { audioInit(); startGame({ split: false, mode: 'all', tutorial: true }); };
$('bMake').onclick = () => makeRoom();
$('bJoin').onclick = () => { $('joinErr').textContent = ''; $('codeIn').value = ''; show('joinOv'); setTimeout(() => $('codeIn').focus(), 50); };
$('joinX').onclick = () => hide('joinOv');
$('joinGo').onclick = () => joinRoom($('codeIn').value);
$('codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinRoom($('codeIn').value); });
$('lbLeave').onclick = () => { if (G_.online) netSend({ t: 'bye' }); netLeave(); hide('lobby'); };
$('lbGo').onclick = () => { if (!NET.isHost) return; NET.started = true; NET.cfg = cfgNow(); netSend({ t: 'start', cfg: NET.cfg, ros: NET.ros }); hide('lobby'); startGame({ online: true, mode: S.mode }); };
$('lbCopy').onclick = () => { try { navigator.clipboard.writeText(NET.code); $('lbMsg').textContent = 'CODE COPIED: ' + NET.code; } catch (e) {} };
$('lbLink').onclick = () => { const u = location.origin + location.pathname + '?room=' + NET.code; try { if (navigator.share) navigator.share({ title: 'Real Crash Craft 3D', url: u }); else navigator.clipboard.writeText(u); $('lbMsg').textContent = 'LINK: ' + u; } catch (e) {} };
$('pauseBtn').onclick = () => togglePause();
$('pGo').onclick = () => togglePause();
$('pMenu').onclick = () => { hide('pauseOv'); G_.paused = false; toMenu(); };

function togglePause() { if (!G_.running) return; G_.paused = !G_.paused; if (G_.paused) { $('pInfo').textContent = MODES.find((m) => m.id === G_.mode).en.toUpperCase(); show('pauseOv'); } else hide('pauseOv'); }
function toMenu() {
  G_.running = false; G_.paused = false; G_.tutorial = false; $('tutBox').style.display = 'none';
  if (G_.online) { netSend({ t: 'bye' }); netLeave(); }
  hide('pauseBtn'); show('menu');
  for (const p of G_.players) { scene.remove(p.mesh); }
  G_.players = []; clearEnemies(); clearRemotes();
  layoutPanes(); engineSound(0, 0, 0); engineSound(1, 0, 0);
}
