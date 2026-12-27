
// ===================== CRAFT MODELS (nose points to -Z) =====================
function mat(color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color, metalness: 0.45, roughness: 0.45 }, o || {})); }
const dark0 = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.5, roughness: 0.5 });
const GLASS = new THREE.MeshStandardMaterial({ color: 0x7fd4ff, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.8 });
function addMesh(parent, geo, m, x, y, z, rx, ry, rz) { const me = new THREE.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); if (rx) me.rotation.x = rx; if (ry) me.rotation.y = ry; if (rz) me.rotation.z = rz; parent.add(me); return me; }

// returns { group, parts: {nose, body, wingL, wingR, tail, engine}, radius, gear }
function buildCraft(idx, tint) {
  const C = CRAFTS[idx]; const g = new THREE.Group();
  const parts = {};
  const body = new THREE.Group(); g.add(body); parts.body = body;
  const accent = tint != null ? tint : null;
  const mk = (geo, m, x, y, z, rx, ry, rz) => addMesh(body, geo, m, x, y, z, rx, ry, rz);
  let radius = 5, gear = 1.6;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [];
  const engine = new THREE.Group(); body.add(engine); parts.engine = engine;
  const addFlame = (x, y, z, s) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.55 * s, 3.2 * s, 8), flameMat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z + 1.6 * s); engine.add(f); flames.push(f); };
  const wingL = new THREE.Group(), wingR = new THREE.Group(); body.add(wingL, wingR); parts.wingL = wingL; parts.wingR = wingR;
  const nose = new THREE.Group(); body.add(nose); parts.nose = nose;
  const tail = new THREE.Group(); body.add(tail); parts.tail = tail;

  if (C.id === 'shuttle') {
    const hull = mat(0xe8eef5), blue = mat(accent || 0x1e78d6);
    mk(new THREE.CapsuleGeometry(2.2, 7, 6, 14), hull, 0, 2.6, 0, Math.PI / 2);
    addMesh(nose, new THREE.SphereGeometry(2.0, 14, 10), GLASS, 0, 2.9, -4.6).scale.set(1, 0.8, 1.2);
    mk(new THREE.BoxGeometry(4.6, 0.5, 8), blue, 0, 1.6, 0.5);
    for (let k = 0; k < 4; k++) { mk(new THREE.BoxGeometry(0.1, 0.9, 1.1), GLASS, 2.15, 3.1, -2.5 + k * 1.7); mk(new THREE.BoxGeometry(0.1, 0.9, 1.1), GLASS, -2.15, 3.1, -2.5 + k * 1.7); }
    addMesh(wingL, new THREE.BoxGeometry(6, 0.35, 3.2), blue, -4.6, 2.0, 1.2);
    addMesh(wingR, new THREE.BoxGeometry(6, 0.35, 3.2), blue, 4.6, 2.0, 1.2);
    addMesh(tail, new THREE.BoxGeometry(0.4, 3.6, 2.6), blue, 0, 5.4, 4.2);
    addMesh(tail, new THREE.BoxGeometry(7, 0.3, 1.8), hull, 0, 6.9, 4.6);
    for (const s of [-1, 1]) { addMesh(engine, new THREE.CylinderGeometry(0.9, 1.1, 3, 12), mat(0x555f6b), s * 2.6, 2.4, 4.6, Math.PI / 2); addFlame(s * 2.6, 2.4, 6.1, 1); }
    radius = 5.5;
  } else if (C.id === 'viper') {
    const hull = mat(0x30343c, { metalness: 0.7 }), red = mat(accent || 0xe53935);
    mk(new THREE.ConeGeometry(1.3, 9, 10), hull, 0, 1.8, -1.5, -Math.PI / 2);
    addMesh(nose, new THREE.ConeGeometry(0.7, 3, 8), red, 0, 1.8, -7, -Math.PI / 2);
    mk(new THREE.SphereGeometry(1.0, 12, 8), GLASS, 0, 2.6, -1.8).scale.set(0.9, 0.7, 1.8);
    const wl = addMesh(wingL, new THREE.BoxGeometry(6.5, 0.22, 4.2), red, -3.4, 1.7, 1.8); wl.rotation.y = 0.45;
    const wr = addMesh(wingR, new THREE.BoxGeometry(6.5, 0.22, 4.2), red, 3.4, 1.7, 1.8); wr.rotation.y = -0.45;
    addMesh(tail, new THREE.BoxGeometry(0.25, 2.6, 2.2), red, -1.2, 3.2, 3.4, 0, 0, 0.35);
    addMesh(tail, new THREE.BoxGeometry(0.25, 2.6, 2.2), red, 1.2, 3.2, 3.4, 0, 0, -0.35);
    for (const s of [-1, 1]) { addMesh(engine, new THREE.CylinderGeometry(0.7, 0.85, 2.4, 10), mat(0x222), s * 1.0, 1.8, 3.8, Math.PI / 2); addFlame(s * 1.0, 1.8, 5.0, 1.1); }
    radius = 5; gear = 1.3;
  } else if (C.id === 'titan') {
    const hull = mat(0xd9a520, { metalness: 0.5 }), dark = mat(accent || 0x4e4436);
    mk(new THREE.BoxGeometry(6.5, 4.6, 15), hull, 0, 3.4, 0);
    addMesh(nose, new THREE.BoxGeometry(6.0, 3.6, 3), hull, 0, 3.2, -8.6);
    addMesh(nose, new THREE.BoxGeometry(5.2, 1.4, 0.3), GLASS, 0, 4.2, -10.1);
    mk(new THREE.BoxGeometry(6.7, 0.8, 15.2), dark, 0, 1.4, 0);
    for (let k = 0; k < 5; k++) { mk(new THREE.BoxGeometry(0.1, 0.8, 1.2), GLASS, 3.27, 4.2, -5 + k * 2.4); mk(new THREE.BoxGeometry(0.1, 0.8, 1.2), GLASS, -3.27, 4.2, -5 + k * 2.4); }
    addMesh(wingL, new THREE.BoxGeometry(8, 0.5, 5), dark, -7, 4.6, 1);
    addMesh(wingR, new THREE.BoxGeometry(8, 0.5, 5), dark, 7, 4.6, 1);
    addMesh(tail, new THREE.BoxGeometry(0.6, 4.5, 3.5), dark, 0, 7.5, 6.5);
    for (const s of [-1, 1]) { addMesh(engine, new THREE.CylinderGeometry(1.4, 1.6, 4, 12), mat(0x555), s * 4.2, 3.2, 8.2, Math.PI / 2); addFlame(s * 4.2, 3.2, 10.2, 1.4); }
    radius = 8; gear = 1.6;
  } else if (C.id === 'valkyrie') {
    const hull = mat(0x4b5d3a, { metalness: 0.5 }), dk = mat(accent || 0x2c3824);
    mk(new THREE.CapsuleGeometry(1.9, 8, 6, 12), hull, 0, 2.6, 0, Math.PI / 2);
    addMesh(nose, new THREE.SphereGeometry(1.6, 12, 8), GLASS, 0, 2.4, -5).scale.set(1, 0.8, 1.3);
    mk(new THREE.CylinderGeometry(0.25, 0.25, 3.5, 8), dk, 0, 1.6, -6.5, Math.PI / 2);
    addMesh(wingL, new THREE.BoxGeometry(7, 0.4, 2.6), dk, -4.8, 2.8, 0.5);
    addMesh(wingR, new THREE.BoxGeometry(7, 0.4, 2.6), dk, 4.8, 2.8, 0.5);
    for (const s of [-1, 1]) { addMesh(s < 0 ? wingL : wingR, new THREE.BoxGeometry(0.8, 0.8, 3.4), mat(0x222), s * 7.2, 2.3, 0.2); }
    addMesh(tail, new THREE.BoxGeometry(0.4, 3, 2.4), dk, 0, 5, 4.8);
    addMesh(tail, new THREE.BoxGeometry(6, 0.3, 1.6), hull, 0, 6.3, 5.2);
    for (const s of [-1, 1]) { addMesh(engine, new THREE.CylinderGeometry(1.0, 1.2, 3, 12), mat(0x444), s * 2.3, 2.8, 5.2, Math.PI / 2); addFlame(s * 2.3, 2.8, 6.7, 1.1); }
    radius = 6;
  } else if (C.id === 'rescue') {
    const hull = mat(0xf5f5f5), red = mat(accent || 0xe53935);
    mk(new THREE.CapsuleGeometry(2.3, 6, 6, 14), hull, 0, 2.8, 0, Math.PI / 2);
    mk(new THREE.BoxGeometry(4.7, 0.9, 6), red, 0, 2.8, 0.5);
    addMesh(nose, new THREE.SphereGeometry(2.0, 12, 8), GLASS, 0, 3.0, -4.2).scale.set(1, 0.8, 1.1);
    mk(new THREE.BoxGeometry(1.4, 0.3, 0.4), red, 0, 5.15, 0); mk(new THREE.BoxGeometry(0.4, 0.3, 1.4), red, 0, 5.15, 0);
    const rotors = [];
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      addMesh(w, new THREE.BoxGeometry(4.5, 0.4, 1.6), red, s * 4, 3.2, 0);
      const nac = addMesh(w, new THREE.CylinderGeometry(1.5, 1.5, 1.4, 14), hull, s * 6.2, 3.4, 0);
      const rot = new THREE.Group(); rot.position.set(s * 6.2, 4.2, 0); w.add(rot);
      addMesh(rot, new THREE.BoxGeometry(6.4, 0.08, 0.4), mat(0x222), 0, 0, 0); addMesh(rot, new THREE.BoxGeometry(0.4, 0.08, 6.4), mat(0x222), 0, 0, 0);
      rotors.push(rot);
    }
    g.userData.rotors = rotors;
    addMesh(tail, new THREE.BoxGeometry(0.4, 2.6, 2.2), red, 0, 4.8, 4.4);
    addMesh(engine, new THREE.CylinderGeometry(0.8, 0.9, 2, 10), mat(0x555), 0, 2.6, 5.2, Math.PI / 2); addFlame(0, 2.6, 6.2, 0.9);
    radius = 6.5;
  } else if (C.id === 'b737' || C.id === 'a380') {
    const big = C.id === 'a380';
    const L = big ? 30 : 22, R = big ? 3.4 : 2.0, span = big ? 34 : 17;
    const hull = mat(0xf4f6f8, { metalness: 0.35, roughness: 0.4 }), liv = mat(accent || (big ? 0xb08d2a : 0x1f4fa3), { metalness: 0.3, roughness: 0.5 });
    const fy = R + 1.6;
    mk(new THREE.CylinderGeometry(R, R, L, 20), hull, 0, fy, 0, Math.PI / 2);
    addMesh(nose, new THREE.SphereGeometry(R, 18, 12), hull, 0, fy, -L / 2).scale.set(1, 0.95, big ? 1.3 : 1.5);
    addMesh(nose, new THREE.BoxGeometry(R * 1.1, R * 0.32, 0.2), GLASS, 0, fy + R * 0.35, -L / 2 - R * (big ? 1.0 : 1.15));
    mk(new THREE.ConeGeometry(R, L * 0.28, 20), hull, 0, fy + R * 0.25, L / 2 + L * 0.12, Math.PI / 2 + 0.12);
    // cheatline / livery stripe and windows
    mk(new THREE.BoxGeometry(R * 2.02, R * 0.28, L * 0.98), liv, 0, fy - R * 0.15, 0);
    const winM = new THREE.MeshBasicMaterial({ color: 0x1b2a3a });
    for (let k = 0; k < (big ? 22 : 16); k++) { const z = -L / 2 + 2 + k * (L - 4) / (big ? 21 : 15); mk(new THREE.BoxGeometry(0.08, 0.32, 0.26), winM, R + 0.01, fy + R * 0.3, z); mk(new THREE.BoxGeometry(0.08, 0.32, 0.26), winM, -R - 0.01, fy + R * 0.3, z); if (big) { mk(new THREE.BoxGeometry(0.08, 0.3, 0.26), winM, R * 0.93, fy + R * 0.85, z); mk(new THREE.BoxGeometry(0.08, 0.3, 0.26), winM, -R * 0.93, fy + R * 0.85, z); } }
    // swept wings
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      const wing = addMesh(w, new THREE.BoxGeometry(span, 0.35, big ? 7 : 4.6), hull, s * (span / 2 + R * 0.6), fy - R * 0.55, 1.5);
      wing.rotation.y = s * 0.42; wing.rotation.z = s * 0.06;
      addMesh(w, new THREE.BoxGeometry(0.25, big ? 2.2 : 1.4, 1.6), liv, s * (span + R * 0.4), fy + (big ? 0.2 : 0.0), 1.5 + span * 0.42);
      // under-wing nacelles
      const nac = (x, z) => { addMesh(w, new THREE.CylinderGeometry(big ? 1.35 : 1.05, big ? 1.25 : 0.95, big ? 5 : 4, 14), mat(0xd0d6dc, { metalness: 0.6 }), x, fy - R * 0.55 - (big ? 1.9 : 1.5), z, Math.PI / 2); addMesh(w, new THREE.CylinderGeometry(big ? 1.2 : 0.9, big ? 1.2 : 0.9, 0.3, 14), dark0, x, fy - R * 0.55 - (big ? 1.9 : 1.5), z - (big ? 2.5 : 2), Math.PI / 2); addMesh(w, new THREE.BoxGeometry(0.4, 1.2, 2.2), hull, x, fy - R * 0.55 - 0.8, z + 0.5); addFlame(x, fy - R * 0.55 - (big ? 1.9 : 1.5), z + (big ? 2.6 : 2.1), big ? 0.9 : 0.7); };
      nac(s * (R + span * 0.32), 0.2);
      if (big) nac(s * (R + span * 0.62), 2.6);
    }
    // tail fin + horizontal stabilizers
    const fin = addMesh(tail, new THREE.BoxGeometry(0.4, big ? 9 : 6.5, big ? 7 : 5), liv, 0, fy + R + (big ? 4 : 2.8), L / 2 + L * 0.12); fin.rotation.x = -0.45;
    addMesh(tail, new THREE.BoxGeometry(big ? 18 : 11, 0.3, big ? 4 : 2.8), hull, 0, fy + R * 0.6, L / 2 + L * 0.16);
    radius = big ? 17 : 11; gear = 1.6;
  } else { // phantom
    const hull = mat(0x23203a, { metalness: 0.8, roughness: 0.3 }), pu = mat(accent || 0x7e57c2, { emissive: 0x311b92, emissiveIntensity: 0.4 });
    mk(new THREE.SphereGeometry(2.2, 16, 10), hull, 0, 1.8, 0).scale.set(1.4, 0.45, 3.2);
    addMesh(nose, new THREE.SphereGeometry(1.0, 12, 8), GLASS, 0, 2.3, -2.6).scale.set(1, 0.6, 1.6);
    const wl = addMesh(wingL, new THREE.BoxGeometry(7, 0.25, 5), pu, -4.2, 1.7, 1.5); wl.rotation.y = 0.6;
    const wr = addMesh(wingR, new THREE.BoxGeometry(7, 0.25, 5), pu, 4.2, 1.7, 1.5); wr.rotation.y = -0.6;
    addMesh(tail, new THREE.BoxGeometry(0.2, 1.8, 2), pu, 0, 2.8, 3.5);
    for (const s of [-1, 1]) { addMesh(engine, new THREE.CylinderGeometry(0.6, 0.8, 2, 10), mat(0x111), s * 1.6, 1.7, 5.2, Math.PI / 2); addFlame(s * 1.6, 1.7, 6.2, 1.2); }
    radius = 5.5; gear = 1.3;
  }
  // landing gear
  const gearG = new THREE.Group(); body.add(gearG);
  for (const [x, z] of [[-radius * 0.35, -radius * 0.4], [radius * 0.35, -radius * 0.4], [0, radius * 0.45]]) {
    addMesh(gearG, new THREE.CylinderGeometry(0.15, 0.15, gear, 6), mat(0x777), x, gear / 2 + 0.3, z);
    addMesh(gearG, new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10), mat(0x111), x, 0.45, z, 0, 0, Math.PI / 2);
  }
  // smoke emitter anchors
  g.userData = Object.assign(g.userData, { parts, flames, radius, gear, flameMat });
  return g;
}

function buildEnemy(kind) {
  const g = new THREE.Group();
  if (kind === 'drone') {
    addMesh(g, new THREE.SphereGeometry(1.8, 12, 8), mat(0x8b1a1a, { metalness: 0.6 }), 0, 0, 0).scale.set(1, 0.6, 1);
    addMesh(g, new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 }), 0, 0.2, -1.3);
    for (const [x, z] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) { addMesh(g, new THREE.CylinderGeometry(0.15, 0.15, 2.6, 5), mat(0x333), x * 0.6, 0, z * 0.6, 0, Math.atan2(x, z), Math.PI / 2); const r = addMesh(g, new THREE.CylinderGeometry(1.2, 1.2, 0.08, 12), new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.6 }), x, 0.4, z); }
    g.userData.radius = 3;
  } else {
    addMesh(g, new THREE.ConeGeometry(1.4, 8, 8), mat(0x5a2a2a, { metalness: 0.6 }), 0, 0, 0, -Math.PI / 2);
    const wl = addMesh(g, new THREE.BoxGeometry(7, 0.25, 3.4), mat(0xb71c1c), -3.2, 0, 1.5); wl.rotation.y = 0.5;
    const wr = addMesh(g, new THREE.BoxGeometry(7, 0.25, 3.4), mat(0xb71c1c), 3.2, 0, 1.5); wr.rotation.y = -0.5;
    addMesh(g, new THREE.BoxGeometry(0.25, 2, 1.8), mat(0xb71c1c), 0, 1.2, 3);
    addMesh(g, new THREE.ConeGeometry(0.6, 2.5, 8), new THREE.MeshBasicMaterial({ color: 0xff8a3c }), 0, 0, 5, Math.PI / 2);
    g.userData.radius = 4.5;
  }
  return g;
}
