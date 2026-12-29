
// ===================== LIVE COCKPIT EXT CAM MONITOR (PiP, same WebGL context) =====================
const EXT_MODES = ['tail', 'wing', 'gear', 'off'];
G_.extCam = 'tail';
const extCamera = new THREE.PerspectiveCamera(62, 1.5, 0.3, 14000);
const EXT_LABEL = { tail: 'TAIL CAM', wing: 'WING CAM', gear: 'GEAR CAM', off: 'EXT CAM OFF' };
function cycleExtCam() { G_.extCam = EXT_MODES[(EXT_MODES.indexOf(G_.extCam) + 1) % EXT_MODES.length]; }
function extCamRect(i) {
  const ui = UIS[i]; const r = ui && ui.rect ? ui.rect : { x: 0, y: 0, w: window.innerWidth, h: window.innerHeight };
  const W = window.innerWidth, H = window.innerHeight;
  const dash = ui && ui.pane ? ui.pane.querySelector('.dash') : null;
  const dashTop = dash ? dash.getBoundingClientRect().top : H * 0.6;
  const w = Math.round(Math.min(300, Math.max(120, r.w * 0.26)));
  const h = Math.round(w / 1.5);
  const x = Math.round((r.x || 0) + r.w - w - 10);
  const yTop = Math.round(dashTop - h - 8);
  return { x, y: H - yTop - h, yTop, w, h };
}
function placeExtCam(p, mode) {
  const d = p.model.userData.dims || { L: 12, R: 2, span: 7, fy: 3 };
  const L = d.L, span = d.span, fy = d.fy;
  let pos, look;
  if (mode === 'tail') { pos = new THREE.Vector3(d.span * 0.22, fy + d.R * 2.2 + 3 + L * 0.30, L * 0.5 + Math.max(L * 0.72, d.span * 0.65) + 5); look = new THREE.Vector3(0, fy, L * 0.02); }
  else if (mode === 'wing') { pos = new THREE.Vector3(d.R + span * 0.85, fy + d.R * 1.8 + 3, -L * 0.32 - 4); look = new THREE.Vector3(d.R * 0.6 + span * 0.42, fy - d.R * 0.3, L * 0.08 + span * 0.12); }
  else { pos = new THREE.Vector3(d.R + 3, 1.2, -L * 0.45 - 4); look = new THREE.Vector3(0, 0.6, 0); }
  p.mesh.updateMatrixWorld(true);
  pos.applyMatrix4(p.mesh.matrixWorld); look.applyMatrix4(p.mesh.matrixWorld);
  extCamera.position.copy(pos); extCamera.up.set(0, 1, 0); extCamera.lookAt(look);
}
function renderExtCam(i) {
  const el = $('extcam');
  const p = G_.players[i];
  if (!G_.running || !p || G_.split) { if (el) el.style.display = 'none'; return; }
  if (G_.extCam === 'off') { const rc0 = extCamRect(i); if (el) { el.style.display = 'block'; el.style.left = rc0.x + 'px'; el.style.top = rc0.yTop + 'px'; el.style.width = rc0.w + 'px'; el.style.height = '26px'; $('extcamLbl').textContent = 'EXT CAM OFF'; $('extcamBtn').textContent = 'EXT CAM: OFF'; } return; }
  $('extcamBtn').textContent = 'EXT CAM: ' + G_.extCam.toUpperCase();
  const rc = extCamRect(i);
  if (el) { el.style.display = 'block'; el.style.left = rc.x + 'px'; el.style.top = rc.yTop + 'px'; el.style.width = rc.w + 'px'; el.style.height = rc.h + 'px'; const lb = $('extcamLbl'); if (lb) lb.textContent = EXT_LABEL[G_.extCam]; }
  const wasVisible = p.mesh.visible;
  p.mesh.visible = true;
  const ckVis = COCKPITS.map((c) => c.group.visible); COCKPITS.forEach((c) => c.group.visible = false);
  placeExtCam(p, G_.extCam);
  extCamera.aspect = rc.w / rc.h; extCamera.updateProjectionMatrix();
  // floating origin shift for this camera
  beginRenderOrigin(extCamera.position);
  const sx = extCamera.position.x, sz = extCamera.position.z;
  extCamera.position.x -= ORIGIN.x; extCamera.position.z -= ORIGIN.z;
  renderer.setScissorTest(true);
  renderer.setViewport(rc.x, rc.y, rc.w, rc.h); renderer.setScissor(rc.x, rc.y, rc.w, rc.h);
  renderer.render(scene, extCamera);
  extCamera.position.x = sx; extCamera.position.z = sz;
  endRenderOrigin();
  renderer.setScissorTest(false);
  COCKPITS.forEach((c, k) => c.group.visible = ckVis[k]);
  p.mesh.visible = wasVisible;
}

$('extcamBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); cycleExtCam(); $('extcamBtn').textContent = 'EXT CAM: ' + G_.extCam.toUpperCase(); });
