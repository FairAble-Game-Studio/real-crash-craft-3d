
// ===================== 3D COCKPIT INTERIOR (attached to each camera, first-person only) =====================
const COCKPITS = [];
function buildCockpit(i) {
  const cam = cams[i];
  scene.add(cam);
  const c = new THREE.Group(); cam.add(c);
  const shell = new THREE.MeshStandardMaterial({ color: 0x2b3038, metalness: 0.3, roughness: 0.7 });
  const shell2 = new THREE.MeshStandardMaterial({ color: 0x3d444e, metalness: 0.35, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.2, roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x6b7480, metalness: 0.6, roughness: 0.4 });
  const box = (w, h, d, m, x, y, z, rx, ry, rz) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); if (rx) me.rotation.x = rx; if (ry) me.rotation.y = ry; if (rz) me.rotation.z = rz; c.add(me); return me; };
  // dashboard + glareshield
  box(4.2, 1.1, 1.2, shell, 0, -1.25, -1.75, -0.25);
  box(4.4, 0.16, 0.9, dark, 0, -0.66, -1.95, -0.1);
  // instrument panel face (angled toward pilot)
  const panel = box(3.2, 0.8, 0.06, shell2, 0, -1.12, -1.25, -0.55);
  // small glowing screens on the 3D panel
  const scrMat = new THREE.MeshBasicMaterial({ color: 0x0a3d2a });
  box(0.62, 0.46, 0.02, scrMat, -0.45, -1.08, -1.2, -0.55);
  box(0.62, 0.46, 0.02, new THREE.MeshBasicMaterial({ color: 0x062a1a }), 0.45, -1.08, -1.2, -0.55);
  // warning light strip on glareshield
  const warnLamps = [];
  for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x3a1010 })); l.position.set(-0.6 + k * 0.24, -0.62, -1.55); c.add(l); warnLamps.push(l); }
  // side consoles
  box(0.7, 0.5, 2.4, shell, -1.55, -1.25, -0.6, 0, 0, 0.25);
  box(0.7, 0.5, 2.4, shell, 1.55, -1.25, -0.6, 0, 0, -0.25);
  // throttle quadrant on left console with moving lever
  box(0.36, 0.08, 0.7, dark, -1.35, -0.98, -0.9, 0, 0, 0.25);
  const thrLever = new THREE.Group(); thrLever.position.set(-1.35, -0.95, -0.9); c.add(thrLever);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.04), trim); tl.position.y = 0.17; thrLever.add(tl);
  const tk = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 })); tk.position.y = 0.35; thrLever.add(tk);
  // canopy frame: angled side struts (A-pillars), top bow, centre bow
  const strutL = box(0.12, 2.6, 0.12, shell, -1.25, 0.45, -1.9, 0.15, 0, -0.42);
  const strutR = box(0.12, 2.6, 0.12, shell, 1.25, 0.45, -1.9, 0.15, 0, 0.42);
  box(3.4, 0.14, 0.14, shell, 0, 1.35, -1.75);
  box(0.08, 2.0, 0.08, shell, 0, 0.45, -2.05);
  // side window frames
  box(0.1, 0.1, 2.2, shell, -1.75, 0.9, -0.7);
  box(0.1, 0.1, 2.2, shell, 1.75, 0.9, -0.7);
  box(0.1, 1.6, 0.1, shell, -1.8, 0.2, 0.35);
  box(0.1, 1.6, 0.1, shell, 1.8, 0.2, 0.35);
  // roof
  box(3.8, 0.1, 2.4, dark, 0, 1.5, -0.6);
  // yoke / flight stick in front of pilot
  const yoke = new THREE.Group(); yoke.position.set(0, -0.95, -0.95); c.add(yoke);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.55, 10), dark); col.position.y = 0.27; yoke.add(col);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20, Math.PI * 1.25), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 }));
  wheel.position.y = 0.55; wheel.rotation.z = Math.PI * 0.875; yoke.add(wheel);
  const hub = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.05), trim); hub.position.y = 0.55; yoke.add(hub);
  // cockpit light
  const lamp = new THREE.PointLight(0x88bbff, 0.6, 6); lamp.position.set(0, 1.0, -0.3); c.add(lamp);
  // landing spotlight from the nose
  const spot = new THREE.SpotLight(0xfff4d0, 0, 700, 0.42, 0.5, 1.0); spot.position.set(0, -0.3, -1); c.add(spot);
  const spotT = new THREE.Object3D(); spotT.position.set(0, -40, -400); c.add(spotT); spot.target = spotT;
  // glass tint
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.05, depthWrite: false }));
  glass.position.set(0, 0.35, -1.95); c.add(glass);
  const ck = { group: c, yoke, thrLever, warnLamps, spot, lamp, glass };
  COCKPITS.push(ck);
  return ck;
}
function updateCockpit(i, dt) {
  const p = G_.players[i]; const ck = COCKPITS[i]; if (!p || !ck) return;
  ck.group.visible = G_.running;
  // yoke follows stick
  ck.yoke.rotation.x = -p.stickP * 0.35;
  ck.yoke.rotation.z = -p.stickR * 0.6;
  ck.yoke.children[2].rotation.z = Math.PI * 0.875 - p.stickR * 0.9;
  // throttle lever moves forward as throttle increases
  ck.thrLever.rotation.x = 0.55 - p.throttle * 1.0 - (p.sys.rev ? 0.25 : 0);
  ck.spot.intensity = p.sys.landLt && p.sys.batt && p.alive ? 6 : 0;
  ck.lamp.intensity = p.sys.batt ? 0.6 : 0.05;
  const warn = !p.alive || p.sys.fire || p.stall || (p.wallDist != null && p.wallDist < 150);
  const blink = Math.sin(performance.now() * 0.012) > 0;
  ck.warnLamps.forEach((l, k) => { l.material.color.set(warn && blink ? (p.sys.fire || !p.alive ? 0xff2020 : 0xffb000) : 0x3a1010); });
  // crash tumble: cockpit shakes/tumbles violently
  if (!p.alive) { const t = performance.now() * 0.001; ck.group.rotation.set(Math.sin(t * 3) * 0.08, Math.sin(t * 2.3) * 0.08, Math.sin(t * 2.7) * 0.12); ck.group.position.set(Math.sin(t * 9) * 0.02, Math.cos(t * 8) * 0.02, 0); }
  else { ck.group.rotation.set(0, 0, 0); ck.group.position.set(0, 0, 0); }
}
