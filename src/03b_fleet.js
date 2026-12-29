
// ===================== FLEET EXPANSION: 50 AIRCRAFT + ARTICULATED CONTROL SURFACES =====================
const FLEET_CATS = [
  { id: 'all', en: 'ALL' },
  { id: 'airliner', en: 'AIRLINERS' },
  { id: 'jumbo', en: 'JUMBO & CARGO' },
  { id: 'private', en: 'PRIVATE & REGIONAL' },
  { id: 'vtol', en: 'VTOL & RESCUE' },
  { id: 'fighter', en: 'FIGHTERS' },
];
// shape: L fuselage length, R radius, span wing span (half*2), sweep wing sweep, eng engines: 'wing2','wing4','rear2','rear3','tail1','prop2','rotor','fuse'
const NEW_FLEET = [
  // airliners (existing b737 counts as one of 20)
  ['b737max9', 'B737 MAX 9', 'airliner', 24, 2.0, 36, 0.45, 'wing2', 0x1f4fa3, 178, 2.05, 12, 80, 172],
  ['a320neo', 'A320NEO', 'airliner', 23, 2.0, 36, 0.42, 'wing2', 0x0b6e4f, 165, 2.0, 12.5, 79, 170],
  ['a321xlr', 'A321XLR', 'airliner', 27, 2.0, 36, 0.42, 'wing2', 0x006d77, 200, 2.15, 12, 80, 176],
  ['b757', 'B757-200', 'airliner', 29, 1.9, 38, 0.45, 'wing2', 0x8d1b3d, 200, 2.3, 12, 82, 180],
  ['b767', 'B767-300ER', 'airliner', 33, 2.5, 48, 0.5, 'wing2', 0x274690, 260, 2.7, 11, 82, 200],
  ['b777', 'B777-300ER', 'airliner', 42, 3.1, 65, 0.52, 'wing2', 0x3a506b, 396, 3.3, 10.5, 84, 230],
  ['b787', 'B787-9 Dreamliner', 'airliner', 38, 2.9, 60, 0.55, 'wing2', 0x1d6fa5, 290, 2.9, 11, 84, 215],
  ['a330neo', 'A330-900NEO', 'airliner', 38, 2.8, 64, 0.5, 'wing2', 0x5e548e, 300, 2.9, 10.5, 83, 215],
  ['a350', 'A350-1000', 'airliner', 42, 3.0, 65, 0.55, 'wing2', 0x264653, 369, 3.1, 10.5, 84, 225],
  ['concorde', 'Concorde SST', 'airliner', 36, 1.5, 26, 1.15, 'wing4', 0xf8f9fa, 100, 1.9, 20, 120, 120],
  ['crj900', 'CRJ-900', 'airliner', 22, 1.4, 25, 0.4, 'rear2', 0x457b9d, 90, 1.3, 13, 76, 130],
  ['e195e2', 'E195-E2', 'airliner', 25, 1.6, 35, 0.4, 'wing2', 0x2a9d8f, 146, 1.6, 13, 78, 150],
  ['atr72', 'ATR 72-600', 'airliner', 20, 1.4, 27, 0.05, 'prop2', 0xe76f51, 72, 1.1, 9, 48, 120],
  ['q400', 'Dash 8-Q400', 'airliner', 22, 1.4, 28, 0.05, 'prop2', 0xf4a261, 82, 1.2, 10, 55, 125],
  ['b717', 'B717-200', 'airliner', 22, 1.7, 28, 0.4, 'rear2', 0x6d597a, 117, 1.5, 12.5, 76, 140],
  ['md11', 'MD-11 Passenger', 'airliner', 37, 3.0, 52, 0.55, 'rear3', 0x9b2226, 293, 2.9, 11, 84, 210],
  ['a220', 'A220-300', 'airliner', 24, 1.8, 35, 0.4, 'wing2', 0x588157, 145, 1.6, 12.5, 78, 150],
  ['a319', 'A319', 'airliner', 21, 2.0, 34, 0.42, 'wing2', 0xbc6c25, 140, 1.9, 12.5, 79, 165],
  ['b737c', 'B737-700 Classic', 'airliner', 21, 2.0, 34, 0.45, 'wing2', 0x4361ee, 140, 1.9, 12, 78, 165],
  // jumbo & cargo (existing a380 counts)
  ['b7478i', 'B747-8I Queen', 'jumbo', 44, 3.2, 68, 0.6, 'wing4', 0x14213d, 467, 3.6, 10, 84, 240, true],
  ['b747f', 'B747-400F Cargo', 'jumbo', 42, 3.2, 64, 0.6, 'wing4', 0x6c757d, 0, 3.8, 9.5, 82, 250, true],
  ['an124', 'AN-124 Ruslan', 'jumbo', 40, 3.3, 73, 0.45, 'wing4', 0x7f8c8d, 0, 4.0, 9, 76, 260],
  ['c17', 'C-17 Globemaster', 'jumbo', 36, 3.2, 52, 0.45, 'wing4', 0x5c6770, 0, 3.6, 10, 76, 240],
  ['b777f', 'B777F Cargo', 'jumbo', 40, 3.1, 65, 0.52, 'wing2', 0x495057, 0, 3.4, 10, 82, 230],
  ['a330f', 'A330-200F Cargo', 'jumbo', 36, 2.8, 60, 0.5, 'wing2', 0x343a40, 0, 3.1, 10, 80, 215],
  ['c5', 'C-5 Galaxy', 'jumbo', 46, 3.6, 68, 0.45, 'wing4', 0x4f5d2f, 0, 4.2, 9, 78, 270],
  // private & regional (existing shuttle counts)
  ['citationx', 'Citation X', 'private', 14, 0.9, 20, 0.6, 'rear2', 0xf1faee, 12, 0.7, 22, 90, 70],
  ['g650', 'Gulfstream G650', 'private', 18, 1.1, 30, 0.55, 'rear2', 0xe9ecef, 19, 0.9, 20, 92, 80],
  ['lear75', 'Learjet 75', 'private', 13, 0.85, 16, 0.35, 'rear2', 0xfff3b0, 9, 0.6, 21, 84, 65],
  ['pc12', 'Pilatus PC-12', 'private', 11, 0.9, 16, 0.05, 'prop1', 0xa8dadc, 9, 0.55, 9, 48, 60],
  ['kingair', 'King Air 350', 'private', 12, 0.9, 17, 0.05, 'prop2', 0xcdb4db, 11, 0.6, 9, 50, 62],
  ['global7500', 'Global 7500', 'private', 20, 1.1, 32, 0.6, 'rear2', 0xfafafa, 19, 1.0, 20, 94, 82],
  ['phenom300', 'Phenom 300', 'private', 12, 0.85, 16, 0.3, 'rear2', 0xbde0fe, 10, 0.6, 20, 82, 62],
  // VTOL & rescue (existing titan, rescue count)
  ['osprey', 'Osprey Tiltrotor', 'vtol', 14, 1.3, 26, 0.0, 'tilt', 0x6b705c, 24, 1.4, 13, 60, 100],
  ['chinook', 'Chinook Rescue', 'vtol', 18, 1.5, 18, 0, 'tandem', 0x556b2f, 33, 1.8, 10, 50, 110],
  ['ambulance', 'Air Ambulance Heli', 'vtol', 12, 1.1, 13, 0, 'rotor', 0xfff0f0, 6, 0.9, 12, 52, 70],
  ['coastguard', 'Coast Guard VTOL', 'vtol', 15, 1.3, 17, 0, 'rotor', 0xff7b00, 12, 1.2, 13, 56, 85],
  // fighters (existing viper, valkyrie, phantom count)
  ['f22', 'F-22 Raptor', 'fighter', 16, 1.1, 14, 0.7, 'tail2', 0x8d99ae, 1, 0.8, 30, 110, 60],
  ['f35', 'F-35 Lightning', 'fighter', 14, 1.1, 11, 0.6, 'tail1', 0x6c757d, 1, 0.8, 28, 100, 58],
  ['su57', 'Su-57 Felon', 'fighter', 17, 1.2, 14, 0.7, 'tail2', 0x495867, 1, 0.85, 29, 108, 62],
  ['eurofighter', 'Eurofighter Typhoon', 'fighter', 14, 1.0, 11, 0.9, 'tail2', 0xa3b18a, 1, 0.75, 30, 112, 56],
  ['sr71', 'SR-71 Blackbird', 'fighter', 26, 1.2, 17, 1.0, 'wing2', 0x111111, 2, 1.2, 32, 130, 70],
];
for (const f of NEW_FLEET) {
  const [id, en, cat, L, R, span, sweep, eng, col, pax, mass, acc, vmax, hull, hump] = f;
  CRAFTS.push({ id, em: '', en, cat, L, R, span, sweep, eng, col, pax, mass, acc, vmax, hull, armor: Math.max(0.7, hull / 110), lift: cat === 'fighter' ? 1.15 : 1.0, turn: cat === 'fighter' ? 2.0 : cat === 'private' ? 1.6 : 1.0, hump: !!hump, desc: (cat === 'jumbo' && pax === 0 ? 'Heavy cargo lifter' : pax + ' PAX') + ' · ' + en });
}
const CAT_OF = { shuttle: 'private', viper: 'fighter', titan: 'vtol', valkyrie: 'fighter', rescue: 'vtol', phantom: 'fighter', b737: 'airliner', a380: 'jumbo' };
CRAFTS.forEach((c) => { if (!c.cat) c.cat = CAT_OF[c.id] || 'airliner'; if (c.id === 'b737') c.en = 'B737-800'; if (c.id === 'a380') c.en = 'A380-800 Jumbo'; });

// ---------- parametric aircraft builder ----------
function buildParametric(C, accent) {
  const g = new THREE.Group(); const parts = {};
  const body = new THREE.Group(); g.add(body); parts.body = body;
  const mk = (geo, m, x, y, z, rx, ry, rz) => addMesh(body, geo, m, x, y, z, rx, ry, rz);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = []; const engine = new THREE.Group(); body.add(engine); parts.engine = engine;
  const addFlame = (x, y, z, s) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.5 * s, 3 * s, 8), flameMat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z + 1.5 * s); engine.add(f); flames.push(f); };
  const wingL = new THREE.Group(), wingR = new THREE.Group(); body.add(wingL, wingR); parts.wingL = wingL; parts.wingR = wingR;
  const nose = new THREE.Group(); body.add(nose); parts.nose = nose;
  const tail = new THREE.Group(); body.add(tail); parts.tail = tail;
  const L = C.L, R = C.R, span = C.span / 2, fy = R + 1.6;
  const liv = mat(accent || C.col, { metalness: 0.3, roughness: 0.5 });
  const fighter = C.cat === 'fighter', heli = C.eng === 'rotor' || C.eng === 'tandem';
  const hull = mat(fighter ? C.col : (C.col === 0xf8f9fa || C.cat === 'private' ? 0xf6f7f9 : 0xf1f3f5), { metalness: 0.35, roughness: 0.4 });
  const nacelles = [];
  if (heli) {
    mk(new THREE.CapsuleGeometry(R, L * 0.6, 6, 14), hull, 0, fy, 0, Math.PI / 2);
    addMesh(nose, new THREE.SphereGeometry(R * 0.9, 14, 10), GLASS, 0, fy, -L * 0.42).scale.set(1, 0.85, 1.1);
    mk(new THREE.CylinderGeometry(R * 0.25, R * 0.35, L * 0.6, 8), hull, 0, fy + R * 0.2, L * 0.6, Math.PI / 2);
    addMesh(tail, new THREE.BoxGeometry(0.2, R * 1.4, R * 1.2), liv, 0, fy + R * 0.8, L * 0.85);
    const rotors = [];
    const rotor = (z, y) => { const rg = new THREE.Group(); rg.position.set(0, y, z); body.add(rg); for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(span * 0.9, 0.08, 0.5), dark0); bl.rotation.y = k * Math.PI / 2; bl.position.set(Math.cos(k * Math.PI / 2) * span * 0.45, 0, Math.sin(k * Math.PI / 2) * span * 0.45); rg.add(bl); } rotors.push(rg); };
    if (C.eng === 'tandem') { rotor(-L * 0.35, fy + R + 1.2); rotor(L * 0.55, fy + R + 2.2); } else rotor(0, fy + R + 1.2);
    g.userData.rotors = rotors;
    for (const s of [-1, 1]) addMesh(s < 0 ? wingL : wingR, new THREE.BoxGeometry(R * 1.6, 0.2, 1.2), liv, s * R * 1.5, fy, 0.5);
  } else {
    mk(new THREE.CylinderGeometry(R, R, L, 18), hull, 0, fy, 0, Math.PI / 2);
    addMesh(nose, new THREE.SphereGeometry(R, 16, 12), hull, 0, fy, -L / 2).scale.set(1, fighter ? 0.7 : 0.95, fighter ? 2.4 : 1.5);
    addMesh(nose, new THREE.BoxGeometry(R * 1.0, R * 0.32, 0.2), GLASS, 0, fy + R * 0.35, -L / 2 - R * 1.05);
    mk(new THREE.ConeGeometry(R, L * 0.26, 18), hull, 0, fy + R * 0.22, L / 2 + L * 0.11, Math.PI / 2 + 0.12);
    if (C.hump) mk(new THREE.SphereGeometry(R * 0.95, 16, 10), hull, 0, fy + R * 0.55, -L * 0.22).scale.set(1, 0.8, 2.6);
    if (C.id === 'beluga') mk(new THREE.SphereGeometry(R * 1.05, 16, 10), hull, 0, fy + R * 0.5, 0).scale.set(1, 0.9, L / (2 * R) * 0.9);
    mk(new THREE.BoxGeometry(R * 2.02, R * 0.26, L * 0.96), liv, 0, fy - R * 0.15, 0);
    if (!fighter) {
      const winM = new THREE.MeshBasicMaterial({ color: 0x1b2a3a });
      const n = Math.max(6, Math.round(L / 1.4));
      for (let k = 0; k < n; k++) { const z = -L / 2 + 2 + k * (L - 4) / Math.max(1, n - 1); mk(new THREE.BoxGeometry(0.08, 0.3, 0.24), winM, R + 0.01, fy + R * 0.3, z); mk(new THREE.BoxGeometry(0.08, 0.3, 0.24), winM, -R - 0.01, fy + R * 0.3, z); }
    }
    const chord = fighter ? span * 0.9 : Math.max(2.4, span * 0.28);
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      if (C.id === 'concorde' || C.sweep > 0.95) {
        const dw = addMesh(w, new THREE.BoxGeometry(span, 0.3, span * 1.3), hull, s * (span / 2 + R * 0.5), fy - R * 0.4, L * 0.12); dw.rotation.y = s * 0.0;
        dw.scale.set(1, 1, 1);
      } else {
        const wing = addMesh(w, new THREE.BoxGeometry(span, 0.32, chord), hull, s * (span / 2 + R * 0.6), fy - R * 0.5, L * 0.06 + span * C.sweep * 0.35);
        wing.rotation.y = s * C.sweep; wing.rotation.z = s * 0.05;
      }
      if (C.eng === 'wing2' || C.eng === 'wing4') {
        const nac = (x, z) => { const rr = Math.max(0.6, R * 0.5); addMesh(w, new THREE.CylinderGeometry(rr, rr * 0.92, rr * 3.8, 14), mat(0xd0d6dc, { metalness: 0.6 }), x, fy - R * 0.5 - rr * 1.4, z, Math.PI / 2); addMesh(w, new THREE.CylinderGeometry(rr * 0.85, rr * 0.85, 0.3, 14), dark0, x, fy - R * 0.5 - rr * 1.4, z - rr * 1.9, Math.PI / 2); addFlame(x, fy - R * 0.5 - rr * 1.4, z + rr * 2.0, rr * 0.8); nacelles.push({ x, y: fy - R * 0.5 - rr * 1.4, z, r: rr, parent: w }); };
        nac(s * (R + span * 0.34), L * 0.02);
        if (C.eng === 'wing4') nac(s * (R + span * 0.64), L * 0.02 + span * 0.12);
      }
      if (C.eng === 'prop2' || (C.eng === 'prop1' && s < 0)) {
        if (C.eng === 'prop2') {
          const x = s * (R + span * 0.35); addMesh(w, new THREE.CylinderGeometry(R * 0.35, R * 0.45, R * 3, 10), liv, x, fy + R * 0.2, -L * 0.02, Math.PI / 2);
          const pr = new THREE.Group(); pr.position.set(x, fy + R * 0.2, -L * 0.02 - R * 1.6); w.add(pr);
          for (let k = 0; k < 6; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.25, R * 2.2, 0.08), dark0); bl.rotation.z = k * Math.PI / 3; pr.add(bl); }
          (g.userData.rotors = g.userData.rotors || []).push(pr);
        }
      }
      if (C.eng === 'tilt') {
        const x = s * (span + R * 0.3); addMesh(w, new THREE.CylinderGeometry(R * 0.45, R * 0.5, R * 3, 10), liv, x, fy + R * 0.3, 0, Math.PI / 2);
        const pr = new THREE.Group(); pr.position.set(x, fy + R * 0.3, -R * 1.8); w.add(pr);
        for (let k = 0; k < 3; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.3, R * 4.5, 0.1), dark0); bl.rotation.z = k * Math.PI / 1.5; pr.add(bl); }
        (g.userData.rotors = g.userData.rotors || []).push(pr);
      }
    }
    if (C.eng === 'prop1') { const pr = new THREE.Group(); pr.position.set(0, fy, -L / 2 - R * 1.6); nose.add(pr); for (let k = 0; k < 4; k++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(0.22, R * 2.4, 0.08), dark0); bl.rotation.z = k * Math.PI / 2; pr.add(bl); } (g.userData.rotors = g.userData.rotors || []).push(pr); }
    if (C.eng === 'rear2' || C.eng === 'rear3') {
      for (const s of [-1, 1]) { const x = s * (R + R * 0.55); addMesh(engine, new THREE.CylinderGeometry(R * 0.45, R * 0.42, R * 3.2, 12), mat(0xd0d6dc, { metalness: 0.6 }), x, fy + R * 0.25, L * 0.36, Math.PI / 2); addFlame(x, fy + R * 0.25, L * 0.36 + R * 1.7, R * 0.4); nacelles.push({ x, y: fy + R * 0.25, z: L * 0.36, r: R * 0.45, parent: engine }); }
      if (C.eng === 'rear3') { addMesh(engine, new THREE.CylinderGeometry(R * 0.45, R * 0.42, R * 3, 12), mat(0xd0d6dc), 0, fy + R * 1.3, L * 0.42, Math.PI / 2); addFlame(0, fy + R * 1.3, L * 0.42 + R * 1.6, R * 0.4); }
    }
    if (C.eng === 'tail1' || C.eng === 'tail2') {
      for (const s of C.eng === 'tail2' ? [-1, 1] : [0]) { const x = s * R * 0.55; addMesh(engine, new THREE.CylinderGeometry(R * 0.5, R * 0.55, R * 3, 12), dark0, x, fy - R * 0.1, L / 2 + R, Math.PI / 2); addFlame(x, fy - R * 0.1, L / 2 + R * 2.6, R * 0.5); nacelles.push({ x, y: fy - R * 0.1, z: L / 2 + R, r: R * 0.55, parent: engine }); }
    }
    // tail fin(s) + stabilizers
    const finH = fighter ? R * 2.2 : R * 3.0;
    if (fighter && C.eng === 'tail2') { for (const s of [-1, 1]) { const fin = addMesh(tail, new THREE.BoxGeometry(0.25, finH, R * 2.4), liv, s * R * 0.9, fy + R + finH * 0.4, L / 2 + L * 0.05); fin.rotation.x = -0.4; fin.rotation.z = -s * 0.3; } }
    else { const fin = addMesh(tail, new THREE.BoxGeometry(0.35, finH, R * 2.6), liv, 0, fy + R + finH * 0.42, L / 2 + L * 0.1); fin.rotation.x = -0.45; }
    if (!fighter) addMesh(tail, new THREE.BoxGeometry(span * 0.8, 0.25, Math.max(1.6, R * 1.4)), hull, 0, C.eng === 'rear2' ? fy + R + finH * 0.85 : fy + R * 0.6, L / 2 + L * 0.15);
    else addMesh(tail, new THREE.BoxGeometry(span * 0.9, 0.2, R * 1.8), hull, 0, fy, L / 2 + R * 0.6);
  }
  const radius = heli ? Math.max(6, L * 0.55) : Math.max(5, Math.min(18, span * 0.75));
  const gear = 1.6;
  // landing gear
  const gearG = new THREE.Group(); body.add(gearG);
  const wheels = [];
  for (const [x, z] of [[-radius * 0.35, -radius * 0.4], [radius * 0.35, -radius * 0.4], [0, radius * 0.45]]) {
    addMesh(gearG, new THREE.CylinderGeometry(0.15, 0.15, gear, 6), mat(0x777), x, gear / 2 + 0.3, z);
    const wh = addMesh(gearG, new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10), mat(0x111), x, 0.45, z, 0, 0, Math.PI / 2); wheels.push(wh);
  }
  g.userData = Object.assign(g.userData, { parts, flames, radius, gear, flameMat, gearG, wheels, nacelles, dims: { L, R, span, fy, chord: Math.max(2.4, span * 0.28) } });
  return g;
}
const _buildCraftOrig = buildCraft;
buildCraft = function (idx, tint) {
  const C = CRAFTS[idx] || CRAFTS[0];
  let g;
  if (C.L != null) g = buildParametric(C, tint);
  else {
    g = _buildCraftOrig(idx, tint);
    // tag gear group (last group child of body) for animation
    const body = g.userData.parts.body;
    const groups = body.children.filter((c) => c.isGroup && !Object.values(g.userData.parts).includes(c));
    g.userData.gearG = groups[groups.length - 1];
    g.userData.wheels = g.userData.gearG ? g.userData.gearG.children.filter((c) => c.geometry && c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.radiusTop > 0.3) : [];
    const big = C.id === 'a380' || C.id === 'titan';
    g.userData.dims = { L: C.id === 'a380' ? 30 : C.id === 'b737' ? 22 : 12, R: C.id === 'a380' ? 3.4 : C.id === 'b737' ? 2.0 : 2.2, span: C.id === 'a380' ? 17 : C.id === 'b737' ? 8.5 : 7, fy: C.id === 'a380' ? 5 : C.id === 'b737' ? 3.6 : 2.6, chord: C.id === 'a380' ? 7 : 4 };
  }
  addControlSurfaces(g, C);
  return g;
};

// ---------- articulated control surfaces ----------
function addControlSurfaces(g, C) {
  const ud = g.userData; const body = ud.parts.body; const d = ud.dims;
  const surfM = new THREE.MeshStandardMaterial({ color: 0xd9dee3, metalness: 0.4, roughness: 0.5 });
  const spoilM = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, metalness: 0.5, roughness: 0.45 });
  const cs = { flaps: [], spoilers: [], ailerons: [], elevators: [], rudder: null, reversers: [], gear: ud.gearG, wheels: ud.wheels || [] };
  const heli = C.eng === 'rotor' || C.eng === 'tandem' || C.id === 'rescue';
  const wy = d.fy - d.R * 0.5;
  for (const s of [-1, 1]) {
    const w = s < 0 ? ud.parts.wingL : ud.parts.wingR;
    // flap: hinge at leading edge of flap, trailing part of inner wing
    const flapPivot = new THREE.Group();
    const fw = d.span * 0.42, fc = Math.max(0.8, d.chord * 0.32);
    flapPivot.position.set(s * (d.R + d.span * 0.28), wy, d.chord * 0.5 + d.span * 0.12);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.14, fc), surfM); flap.position.set(0, 0, fc / 2); flapPivot.add(flap);
    w.add(flapPivot); cs.flaps.push(flapPivot);
    // aileron: outer wing trailing edge
    const ailPivot = new THREE.Group();
    const aw = d.span * 0.3;
    ailPivot.position.set(s * (d.R + d.span * 0.8), wy, d.chord * 0.5 + d.span * (C.sweep || 0.3) * 0.5);
    const ail = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.12, fc * 0.9), surfM); ail.position.set(0, 0, fc * 0.45); ailPivot.add(ail);
    w.add(ailPivot); cs.ailerons.push({ p: ailPivot, s });
    // spoiler: on top of wing, hinge at front edge
    const spPivot = new THREE.Group();
    spPivot.position.set(s * (d.R + d.span * 0.32), wy + 0.2, d.chord * 0.1 + d.span * 0.1);
    const sp = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.9, 0.1, fc * 1.1), spoilM); sp.position.set(0, 0, fc * 0.55); spPivot.add(sp);
    w.add(spPivot); cs.spoilers.push(spPivot);
  }
  // elevators on horizontal stabilizer
  for (const s of [-1, 1]) {
    const ep = new THREE.Group();
    ep.position.set(s * d.span * 0.22, d.fy + d.R * 0.6, d.L / 2 + d.L * 0.15 + d.R * 0.7);
    const el = new THREE.Mesh(new THREE.BoxGeometry(d.span * 0.36, 0.12, Math.max(0.6, d.R * 0.6)), surfM); el.position.set(0, 0, Math.max(0.6, d.R * 0.6) / 2); ep.add(el);
    ud.parts.tail.add(ep); cs.elevators.push(ep);
  }
  // rudder: pivot at front edge of rudder on fin trailing edge
  const rp = new THREE.Group();
  const finH = d.R * 2.8;
  rp.position.set(0, d.fy + d.R + finH * 0.35, d.L / 2 + d.L * 0.1 + d.R * 1.3);
  const rd = new THREE.Mesh(new THREE.BoxGeometry(0.18, finH * 0.85, Math.max(0.6, d.R * 0.7)), new THREE.MeshStandardMaterial({ color: C.col || 0xc0c6cc, metalness: 0.3, roughness: 0.5 }));
  rd.position.set(0, 0, Math.max(0.6, d.R * 0.7) / 2); rp.add(rd);
  ud.parts.tail.add(rp); cs.rudder = rp;
  // thrust reverser cowls on nacelles (or rear fuselage sides)
  const nac = ud.nacelles && ud.nacelles.length ? ud.nacelles : [];
  const revM = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, metalness: 0.7, roughness: 0.35 });
  const ventM = new THREE.MeshBasicMaterial({ color: 0xff9a3c });
  if (nac.length) {
    for (const n of nac) {
      const cowl = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 1.08, n.r * 1.08, n.r * 1.4, 14, 1, true), revM);
      cowl.rotation.x = Math.PI / 2; cowl.position.set(n.x, n.y, n.z + n.r * 0.6); n.parent.add(cowl);
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(n.r * 1.02, n.r * 1.02, n.r * 0.8, 14, 1, true), ventM); vent.rotation.x = Math.PI / 2; vent.position.set(n.x, n.y, n.z + n.r * 1.2); vent.visible = false; n.parent.add(vent);
      cs.reversers.push({ cowl, vent, z0: n.z + n.r * 0.6, slide: n.r * 1.3 });
    }
  } else {
    for (const s of [-1, 1]) {
      const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.25, d.R * 0.8, d.R * 1.2), revM); cowl.position.set(s * (d.R + 0.1), d.fy, d.L * 0.38); body.add(cowl);
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.1, d.R * 0.6, d.R * 0.6), ventM); vent.position.set(s * (d.R + 0.05), d.fy, d.L * 0.38 - d.R * 0.8); vent.visible = false; body.add(vent);
      cs.reversers.push({ cowl, vent, z0: d.L * 0.38, slide: d.R * 1.0 });
    }
  }
  if (heli) { cs.flaps.forEach((f) => f.visible = false); cs.spoilers.forEach((f) => f.visible = false); }
  cs.anim = { flap: 0, spoil: 0, rud: 0, ail: 0, ele: 0, rev: 0, gear: 1, wheel: 0 };
  ud.ctrl = cs;
}

function updateControlSurfaces(p, dt) {
  const cs = p.model && p.model.userData.ctrl; if (!cs) return;
  const s = p.sys, I = p.input || {}, a = cs.anim;
  const k = Math.min(1, dt * 4);
  const flapT = [0, 20, 42][s.flaps || 0] * Math.PI / 180;
  const braking = s.airbrake || (p.onGround && (s.rev || s.parkBrk) && p.vel.length() > 1) || (!p.onGround && s.rev);
  const spoilT = braking ? 48 * Math.PI / 180 : 0;
  const yawIn = (I.yawR ? 1 : 0) - (I.yawL ? 1 : 0);
  const rudT = yawIn * 28 * Math.PI / 180; // YAW L deflects the rudder trailing edge LEFT
  const rollIn = clamp((I.rollR ? 1 : 0) - (I.rollL ? 1 : 0) + (I.sx || 0), -1, 1);
  const pitchIn = clamp((I.pitchUp ? 1 : 0) - (I.pitchDn ? 1 : 0) - (I.sy || 0), -1, 1);
  a.flap += (flapT - a.flap) * k; a.spoil += (spoilT - a.spoil) * Math.min(1, dt * 6);
  a.rud += (rudT - a.rud) * Math.min(1, dt * 8); a.ail += (rollIn - a.ail) * Math.min(1, dt * 8); a.ele += (pitchIn - a.ele) * Math.min(1, dt * 8);
  const revOn = s.rev && p.onGround ? 1 : 0;
  a.rev += (revOn - a.rev) * Math.min(1, dt * 5);
  a.gear += ((s.gear ? 1 : 0) - a.gear) * Math.min(1, dt * 2.2);
  for (const f of cs.flaps) f.rotation.x = a.flap;
  for (const f of cs.spoilers) f.rotation.x = -a.spoil;
  if (cs.rudder) cs.rudder.rotation.y = a.rud;
  for (const q of cs.ailerons) q.p.rotation.x = -a.ail * q.s * 22 * Math.PI / 180;
  for (const e of cs.elevators) e.rotation.x = -a.ele * 25 * Math.PI / 180;
  for (const r of cs.reversers) { r.cowl.position.z = r.z0 + a.rev * r.slide; r.vent.visible = a.rev > 0.3; }
  if (cs.gear) {
    cs.gear.visible = a.gear > 0.03;
    cs.gear.scale.y = Math.max(0.03, a.gear);
    cs.gear.rotation.x = (1 - a.gear) * 1.3;
  }
  if (p.onGround) a.wheel += p.vel.length() * dt / 0.45;
  for (const w of cs.wheels) w.rotation.x = a.wheel;
  if (cs.hs) hsAnimateControls(p, dt);
}
