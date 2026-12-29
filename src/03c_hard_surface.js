// ===================== PROCEDURAL HARD-SURFACE AIRCRAFT =====================
// All geometry and liveries are generated here. Nose = -Z; wheels rest on Y = 0.
const HS_CACHE = new Map(), HS_SKINS = new Map(), HS_COLORS = new Map();
const HS_LEGACY = {
  shuttle:  { L: 16, R: 1.9, span: 17, sweep: .32, eng: 'rear2', col: 0x1e78d6 },
  viper:    { L: 15, R: 1.05, span: 13, sweep: .68, eng: 'tail2', col: 0x4b5663 },
  titan:    { L: 23, R: 2.8, span: 25, sweep: .03, eng: 'quadtilt', col: 0xd9a520 },
  valkyrie: { L: 17, R: 1.45, span: 14, sweep: .05, eng: 'gunship', col: 0x4b5d3a },
  rescue:   { L: 16, R: 1.8, span: 16, sweep: .02, eng: 'rescueduct', col: 0xd73535 },
  phantom:  { L: 15.5, R: 1.25, span: 17, sweep: .88, eng: 'tail2', col: 0x343047 },
  b737:     { L: 22, R: 2.0, span: 34, sweep: .45, eng: 'wing2', col: 0x1f4fa3 },
  a380:     { L: 32, R: 3.4, span: 56, sweep: .55, eng: 'wing4', col: 0xb08d2a },
};
let HS_MAT = null;
const hsSm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hsHex = (c) => '#' + (c >>> 0).toString(16).padStart(6, '0');
function hsColor(c) { if (!HS_COLORS.has(c)) HS_COLORS.set(c, new THREE.Color(c)); return HS_COLORS.get(c); }
function hsMaterials() {
  if (HS_MAT) return HS_MAT;
  // Shared sky/ground reflection for painted metal; independent of the world's lighting.
  const faces = [];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 64);
    if (f === 2) { gr.addColorStop(0, '#dceeff'); gr.addColorStop(1, '#a9cce9'); }
    else if (f === 3) { gr.addColorStop(0, '#656b68'); gr.addColorStop(1, '#444b4b'); }
    else {
      gr.addColorStop(0, '#8dbce4'); gr.addColorStop(.42, '#f4f8fc');
      gr.addColorStop(.52, '#ffffff'); gr.addColorStop(.58, '#8d989e'); gr.addColorStop(1, '#59615d');
    }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    faces.push(c);
  }
  const env = new THREE.CubeTexture(faces);
  env.colorSpace = THREE.SRGBColorSpace; env.needsUpdate = true;
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ color: 0xffffff, metalness: .36, roughness: .36, envMap: env, envMapIntensity: .65 }, o));
  HS_MAT = {
    env,
    detail: std({ vertexColors: true }),
    glass: std({ vertexColors: true, metalness: .55, roughness: .12, envMapIntensity: 1.25, side: THREE.DoubleSide }),
    light: new THREE.MeshBasicMaterial({ vertexColors: true }),
    flame: new THREE.MeshBasicMaterial({ color: 0x66cfff, transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false }),
    flameGeo: new THREE.ConeGeometry(.42, 2.4, 10, 1, true),
  };
  return HS_MAT;
}
class HSComponent {
  constructor() { this.p = []; this.uv = []; this.i = []; }
  v(p, u = 0, v = 0) { this.p.push(p[0], p[1], p[2]); this.uv.push(u, v); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
}
function hsGrid(nu, nv, fn, uvFn) {
  const m = new HSComponent();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const u = i / nu, v = j / nv;
    const uv = uvFn ? uvFn(u, v) : [u, v];
    m.v(fn(u, v), uv[0], uv[1]);
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
    m.tri(a, b, d); m.tri(a, d, c);
  }
  return m;
}
// Loft of closed rings. All rings must contain the same number of points.
function hsLoft(rings, capStart = true, capEnd = true) {
  const m = new HSComponent(), n = rings[0].length;
  for (let i = 0; i < rings.length; i++) for (let j = 0; j < n; j++) m.v(rings[i][j], i / Math.max(1, rings.length - 1), j / n);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = (i + 1) * n + j, d = (i + 1) * n + (j + 1) % n;
    m.tri(a, b, d); m.tri(a, d, c);
  }
  const cap = (ri, reverse) => {
    const r = rings[ri], center = [0, 0, 0];
    for (const p of r) { center[0] += p[0] / n; center[1] += p[1] / n; center[2] += p[2] / n; }
    const ci = m.v(center), base = m.p.length / 3;
    for (const p of r) m.v(p);
    for (let j = 0; j < n; j++) {
      if (reverse) m.tri(ci, base + (j + 1) % n, base + j);
      else m.tri(ci, base + j, base + (j + 1) % n);
    }
  };
  if (capStart) cap(0, true);
  if (capEnd) cap(rings.length - 1, false);
  return m;
}
function hsAirfoil(c) {
  c = clamp(c, 0, 1);
  return Math.max(0, 5 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c * c * c - .1036 * c * c * c * c));
}

function hsSpec(C) {
  const base = HS_LEGACY[C.id];
  return base ? Object.assign({}, C, base) : C;
}
function hsAccent(C, tint) {
  if (tint != null) return tint;
  const special = { concorde: 0x1d3f72, citationx: 0x315b70, g650: 0x183b5b, global7500: 0x263b62, lear75: 0x8b2338, phenom300: 0x345b85, ambulance: 0xd52c32 };
  return special[C.id] != null ? special[C.id] : (C.col != null ? C.col : 0x1f4fa3);
}

function hsSkin(C, tint, F) {
  const key = C.id + ':' + (tint == null ? 'default' : tint);
  if (HS_SKINS.has(key)) return HS_SKINS.get(key);
  const W = 1024, H = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const accent = hsAccent(C, tint), ac = hsHex(accent);
  const military = ['c17', 'c5', 'osprey', 'chinook', 'valkyrie'].includes(C.id);
  const fighter = C.cat === 'fighter' && C.eng !== 'gunship';
  const cargo = C.cat === 'jumbo' && C.pax === 0;
  let seed = 0; for (const ch of C.id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const variant = seed % 4;
  let base = '#f1f3f2';
  if (fighter || military) base = hsHex(C.col);
  if (C.id === 'titan') base = '#d9a520';
  if (C.id === 'coastguard') base = '#f3f4f1';
  g.fillStyle = base; g.fillRect(0, 0, W, H);

  const sideDraw = (s, fn) => {
    g.save();
    g.translate(0, s > 0 ? H * .75 : H * .25);
    if (s < 0) g.scale(1, -1);
    g.beginPath(); g.rect(0, -H * .25, W, H * .5); g.clip();
    fn();
    g.restore();
  };
  // local vertical coordinate; upward physical direction is negative
  const Y = (h) => -Math.asin(clamp(h, -1, 1)) / (Math.PI * 2) * H;
  const X = (t) => t * W;
  const rounded = (x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  };

  if (fighter || military) {
    let q = seed || 1;
    const rnd = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
    for (let k = 0; k < (C.id === 'sr71' ? 8 : 32); k++) {
      const x = rnd() * W, y = rnd() * H;
      g.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.13)';
      g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + 40 + rnd() * 100, y + rnd() * 12);
      g.lineTo(x + 30 + rnd() * 90, y + 18 + rnd() * 30);
      g.lineTo(x - 20, y + 12 + rnd() * 25); g.closePath(); g.fill();
    }
  }

  for (const s of [-1, 1]) sideDraw(s, () => {
    if (!fighter && !military) {
      // lower fuselage
      g.fillStyle = C.id === 'concorde' ? '#e1e3e3' : '#c4cbd0';
      g.fillRect(0, Y(-.58), W, H * .25 - Y(-.58));
      g.fillStyle = ac;
      if (C.id === 'concorde') {
        g.fillRect(X(.06), Y(.19), W, 1.6);
      } else if (variant === 0) {
        g.beginPath();
        g.moveTo(X(.03), Y(-.12)); g.lineTo(X(.65), Y(-.12));
        g.quadraticCurveTo(X(.82), Y(-.12), X(1), Y(.65));
        g.lineTo(X(1), Y(-.48)); g.lineTo(X(.65), Y(-.32));
        g.lineTo(X(.03), Y(-.25)); g.closePath(); g.fill();
      } else if (variant === 1) {
        g.fillRect(X(.025), Y(-.10), W, Y(-.23) - Y(-.10));
        g.beginPath(); g.moveTo(X(.60), Y(-.32)); g.lineTo(X(1), Y(.83));
        g.lineTo(X(1), Y(-.48)); g.closePath(); g.fill();
      } else if (variant === 2) {
        g.beginPath(); g.moveTo(X(.02), Y(-.05));
        g.lineTo(X(.72), Y(-.05)); g.lineTo(X(1), Y(.4));
        g.lineTo(X(1), Y(.05)); g.lineTo(X(.74), Y(-.38));
        g.lineTo(X(.02), Y(-.16)); g.closePath(); g.fill();
      } else {
        g.fillRect(X(.04), Y(-.14), W, 5);
        g.beginPath(); g.moveTo(X(.48), Y(-.55));
        g.lineTo(X(.88), Y(-.12)); g.lineTo(X(1), Y(.72));
        g.lineTo(X(1), Y(-.65)); g.closePath(); g.fill();
      }
      g.fillStyle = C.id === 'a380' ? '#263b52' : ac;
      g.globalAlpha = .8; g.fillRect(X(.08), Y(-.015), X(.78), 1.25); g.globalAlpha = 1;
      if (C.id === 'coastguard') { g.fillStyle = '#ff7b00'; g.fillRect(X(.35), -H * .25, X(.10), H * .5); }
      if (C.id === 'ambulance' || C.id === 'rescue') {
        g.fillStyle = '#d92d32'; g.fillRect(X(.03), Y(-.3), W, 10);
        const cx = X(.43), cy = Y(.15);
        g.fillRect(cx - 8, cy - 3, 16, 6); g.fillRect(cx - 3, cy - 8, 6, 16);
      }
    } else {
      g.fillStyle = C.id === 'viper' ? '#c83232' : (tint != null ? ac : 'rgba(20,25,30,.45)');
      g.fillRect(X(.08), Y(-.25), X(.85), 3);
    }

    // skin panel joints and rivet rows
    g.lineWidth = .65;
    g.strokeStyle = fighter || military ? 'rgba(10,15,20,.24)' : 'rgba(55,65,75,.16)';
    const panels = Math.max(8, Math.round(C.L / 2.7));
    for (let k = 1; k < panels; k++) {
      const x = X(k / panels);
      g.beginPath(); g.moveTo(x, -H * .25); g.lineTo(x, H * .25); g.stroke();
      g.fillStyle = 'rgba(50,60,70,.16)';
      for (let y = -H * .23; y < H * .25; y += 12) g.fillRect(x + 2, y, .8, .8);
    }
    for (const h of [-.48, .52, .82]) {
      g.beginPath(); g.moveTo(X(.04), Y(h)); g.lineTo(X(.94), Y(h)); g.stroke();
    }

    if (!fighter) {
      const heli = F.heli;
      const start = Math.max(F.noseEnd + .025, .16);
      const end = heli ? (C.id === 'chinook' ? .83 : .49) : .73;
      const doorPositions = cargo ? [.15, .78] :
        (C.id === 'a380' || C.L >= 36) ? [start, .35, .53, end] :
        C.cat === 'private' || heli ? [start, end] : [start, (start + end) / 2, end];
      const a380 = C.id === 'a380';
      const winRows = a380 ? [-.02, .49] : [.23];
      if (!cargo) {
        for (let row = 0; row < winRows.length; row++) {
          const h = winRows[row];
          const count = C.cat === 'private' ? Math.max(5, Math.round(C.L / 2.2)) :
            heli ? 4 : Math.max(10, Math.round(C.L * .95));
          for (let k = 0; k < count; k++) {
            const t = lerp(start + .025, end - .025, (k + .5) / count);
            if (doorPositions.some((d) => Math.abs(d - t) < .018)) continue;
            const ww = C.cat === 'private' ? (C.id === 'g650' || C.id === 'global7500' ? 15 : 11) : heli ? 23 : Math.max(5, 300 / count);
            const wh = C.cat === 'private' ? 9 : heli ? 15 : 6.5;
            const x = X(t) - ww / 2, y = Y(h) - wh / 2;
            rounded(x - 1, y - 1, ww + 2, wh + 2, 2); g.fillStyle = '#9ba4aa'; g.fill();
            rounded(x, y, ww, wh, Math.min(2.5, ww / 3));
            const wg = g.createLinearGradient(0, y, 0, y + wh);
            wg.addColorStop(0, '#29465b'); wg.addColorStop(.5, '#101f2c'); wg.addColorStop(1, '#1b2d3a');
            g.fillStyle = wg; g.fill();
          }
        }
        if (C.hump) {
          const endH = C.id === 'b747f' ? .28 : .39;
          for (let t = .105; t < endH; t += .025) {
            rounded(X(t), Y(.72) - 2.5, 7, 5, 1.5); g.fillStyle = '#172838'; g.fill();
          }
        }
      }
      // passenger doors, emergency exits, handles
      for (let k = 0; k < doorPositions.length; k++) {
        const t = doorPositions[k];
        const drawDoor = (top, bottom, width) => {
          const x = X(t) - width / 2, y = Y(top), h = Y(bottom) - y;
          rounded(x, y, width, h, 3);
          g.fillStyle = military ? 'rgba(0,0,0,.04)' : 'rgba(255,255,255,.16)'; g.fill();
          g.strokeStyle = military ? 'rgba(15,20,20,.55)' : 'rgba(45,55,65,.65)'; g.lineWidth = 1.1; g.stroke();
          if (!cargo) {
            rounded(X(t) - 2.5, y + 4, 5, 5, 1.5); g.fillStyle = '#1c2c39'; g.fill();
          }
          g.fillStyle = '#59636a'; g.fillRect(x + width - 5, y + h * .48, 3, 1.5);
          g.beginPath(); g.moveTo(x, y + h - 2); g.lineTo(x + width, y + h - 2); g.stroke();
        };
        drawDoor(a380 ? .25 : .43, a380 ? -.48 : -.40, C.cat === 'private' ? 23 : 17);
        if (a380) drawDoor(.76, .34, 17);
      }
      if (cargo || C.id === 'titan') {
        const x = X(.25), y = Y(.72), w = X(.15), h = Y(-.22) - y;
        rounded(x, y, w, h, 4); g.strokeStyle = 'rgba(20,30,35,.65)'; g.lineWidth = 1.5; g.stroke();
        for (let k = 1; k < 5; k++) { g.fillStyle = '#555d60'; g.fillRect(x + w * k / 5, y, 2, 4); }
      }
      // belly cargo hatches
      if (!heli && C.cat !== 'private') {
        g.strokeStyle = 'rgba(50,60,68,.4)'; g.lineWidth = .8;
        for (const t of [.27, .60]) g.strokeRect(X(t), Y(-.43), 38, 14);
      }
    } else {
      g.strokeStyle = 'rgba(15,20,25,.4)'; g.lineWidth = 1;
      for (const [t, h, w, hh] of [[.30, .35, .09, .3], [.48, .1, .12, .4], [.70, .4, .08, .5], [.15, -.2, .06, .25]]) {
        g.strokeRect(X(t), Y(h), X(w), Math.abs(Y(h - hh) - Y(h)));
      }
    }

    // airline / aircraft lettering, correctly oriented on each side
    let label = C.en.toUpperCase();
    if (cargo) label = C.id === 'c17' || C.id === 'c5' || C.id === 'an124' ? label : 'CARGO  ' + label;
    const fs = C.cat === 'private' ? 10 : 13;
    g.font = 'bold ' + fs + 'px Arial, sans-serif';
    const tx = X(fighter ? .52 : .22), ty = Y(C.id === 'a380' ? .24 : .49);
    g.save(); g.translate(tx, ty);
    if (s > 0) g.scale(-1, 1);
    g.textAlign = s > 0 ? 'right' : 'left';
    // Keep the lettering between the same longitudinal limits on both sides.
    g.fillStyle = fighter || military ? (C.id === 'sr71' ? '#b8b8b2' : '#e5e6df') : ac;
    g.fillText(label, 0, 0, W * .30);
    g.restore();

    const reg = 'FA-' + String.fromCharCode(65 + seed % 26) + String.fromCharCode(65 + (seed >>> 5) % 26) + String.fromCharCode(65 + (seed >>> 10) % 26);
    g.save(); g.translate(X(.82), Y(.35));
    if (s > 0) g.scale(-1, 1);
    g.font = 'bold 9px Arial, sans-serif'; g.textAlign = 'center';
    g.fillStyle = '#f4f5f5';
    if (C.id !== 'concorde') g.fillText(reg, 0, 0);
    else { g.fillStyle = ac; g.fillText(reg, 0, 0); }
    g.restore();
  });

  // radome joint around the nose
  g.strokeStyle = 'rgba(40,48,55,.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(X(fighter ? .09 : .045), 0); g.lineTo(X(fighter ? .09 : .045), H); g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const M = hsMaterials();
  const m = new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, metalness: fighter ? .43 : .30, roughness: fighter ? .43 : .34, envMap: hsMaterials().env, envMapIntensity: .65 });
  HS_SKINS.set(key, m);
  return m;
}

function hsBuild(C0, tint, low) {
  const C = hsSpec(C0), M = hsMaterials(), id = C.id;
  const g = new THREE.Group(); g.name = 'aircraft-' + id;
  const parts = {};
  const group = (parent, name) => { const o = new THREE.Group(); o.name = name; parent.add(o); return o; };
  const body = parts.body = group(g, 'body');
  for (const k of ['engine', 'wingL', 'wingR', 'nose', 'tail']) parts[k] = group(body, k);
  const { nose, tail, engine, wingL, wingR } = parts;
  const L = C.L, R = C.R, half = C.span / 2, fy = R + 1.6;
  const fighter = C.cat === 'fighter' && C.eng !== 'gunship';
  const heli = ['rotor', 'tandem', 'gunship'].includes(C.eng);
  const tandem = C.eng === 'tandem';
  const concorde = id === 'concorde', sr = id === 'sr71', a380 = id === 'a380';
  const military = ['c17', 'c5', 'osprey', 'chinook', 'valkyrie'].includes(id);
  const highWing = ['atr72', 'q400', 'an124', 'c17', 'c5', 'osprey', 'titan'].includes(id);
  const accent = hsAccent(C, tint);
  const paint = fighter ? C.col : military ? C.col : id === 'titan' ? 0xd9a520 : 0xe9edef;
  const wingPaint = fighter || military ? C.col : id === 'titan' ? 0xb8b8ad : 0xd5dce1;
  const metal = 0xaeb7bf, dark = 0x171d23, rubber = 0x202326;
  const buckets = new Map();
  const flames = [], nacelles = [], rotors = [], fans = [], wheels = [];
  const cs = { flaps: [], spoilers: [], ailerons: [], elevators: [], rudder: null, rudders: [], reversers: [], gear: null, wheels, gearLegs: [], gearDoors: [], tilts: [], hs: true };
  const seg = (n, min = 4) => low ? Math.max(min, Math.ceil(n * .35)) : Math.max(min, Math.ceil(n * .7));

  function put(parent, comp, color = paint, opt = {}) {
    let kind = opt.kind === 'dark' ? 'detail' : (opt.kind || 'detail');
    // Small assemblies share one material to keep mobile draw calls down.
    if (kind === 'metal') kind = 'detail';
    let pb = buckets.get(parent); if (!pb) { pb = {}; buckets.set(parent, pb); }
    const b = pb[kind] || (pb[kind] = { p: [], n: [], c: [], uv: [], i: [] });
    const p = comp.p.slice(), ix = comp.i.slice();
    if (opt.matrix) {
      const v = new THREE.Vector3();
      for (let k = 0; k < p.length; k += 3) { v.set(p[k], p[k + 1], p[k + 2]).applyMatrix4(opt.matrix); p[k] = v.x; p[k + 1] = v.y; p[k + 2] = v.z; }
      if (opt.matrix.determinant() < 0) for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
    }
    let flip = !!opt.flip;
    if (opt.closed) {
      let vol = 0;
      // translate to first point for numerical stability
      const ox = p[0] || 0, oy = p[1] || 0, oz = p[2] || 0;
      for (let k = 0; k < ix.length; k += 3) {
        const a = ix[k] * 3, c = ix[k + 1] * 3, d = ix[k + 2] * 3;
        const ax = p[a] - ox, ay = p[a + 1] - oy, az = p[a + 2] - oz;
        const bx = p[c] - ox, by = p[c + 1] - oy, bz = p[c + 2] - oz;
        const cx = p[d] - ox, cy = p[d + 1] - oy, cz = p[d + 2] - oz;
        vol += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
      }
      if (vol < 0) flip = !flip;
    }
    if (flip) for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }

    let matrix = null;
    if (!opt.local) {
      g.updateMatrixWorld(true);
      const rel = new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(parent.matrixWorld);
      matrix = rel.invert();
    }
    const v = new THREE.Vector3(), nrm = new THREE.Vector3();
    const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
    const col = hsColor(color);

    if (opt.flat) {
      for (let k = 0; k < ix.length; k += 3) {
        const aa = ix[k] * 3, bb = ix[k + 1] * 3, cc = ix[k + 2] * 3;
        const e1 = new THREE.Vector3(p[bb] - p[aa], p[bb + 1] - p[aa + 1], p[bb + 2] - p[aa + 2]);
        const e2 = new THREE.Vector3(p[cc] - p[aa], p[cc + 1] - p[aa + 1], p[cc + 2] - p[aa + 2]);
        nrm.crossVectors(e1, e2).normalize();
        if (nm) nrm.applyMatrix3(nm).normalize();
        for (let j = 0; j < 3; j++) {
          const q = ix[k + j], at = b.p.length / 3;
          v.set(p[q * 3], p[q * 3 + 1], p[q * 3 + 2]); if (matrix) v.applyMatrix4(matrix);
          b.p.push(v.x, v.y, v.z); b.n.push(nrm.x, nrm.y, nrm.z);
          b.c.push(col.r, col.g, col.b); b.uv.push(comp.uv[q * 2], comp.uv[q * 2 + 1]); b.i.push(at);
        }
      }
      return;
    }
    const normals = new Float32Array(p.length);
    for (let k = 0; k < ix.length; k += 3) {
      const a = ix[k] * 3, c = ix[k + 1] * 3, d = ix[k + 2] * 3;
      const ax = p[c] - p[a], ay = p[c + 1] - p[a + 1], az = p[c + 2] - p[a + 2];
      const bx = p[d] - p[a], by = p[d + 1] - p[a + 1], bz = p[d + 2] - p[a + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      for (const q of [a, c, d]) { normals[q] += nx; normals[q + 1] += ny; normals[q + 2] += nz; }
    }
    if (opt.weld) {
      const sums = new Map();
      const keys = [];
      for (let k = 0; k < p.length; k += 3) {
        const key = p[k].toFixed(4) + ',' + p[k + 1].toFixed(4) + ',' + p[k + 2].toFixed(4);
        keys.push(key);
        let sum = sums.get(key);
        if (!sum) { sum = [0, 0, 0]; sums.set(key, sum); }
        sum[0] += normals[k]; sum[1] += normals[k + 1]; sum[2] += normals[k + 2];
      }
      for (let k = 0; k < p.length; k += 3) { const sum = sums.get(keys[k / 3]); normals[k] = sum[0]; normals[k + 1] = sum[1]; normals[k + 2] = sum[2]; }
    }
    const base = b.p.length / 3;
    for (let k = 0; k < p.length; k += 3) {
      v.set(p[k], p[k + 1], p[k + 2]); if (matrix) v.applyMatrix4(matrix);
      nrm.set(normals[k], normals[k + 1], normals[k + 2]).normalize();
      if (nm) nrm.applyMatrix3(nm).normalize();
      b.p.push(v.x, v.y, v.z); b.n.push(nrm.x, nrm.y, nrm.z);
      b.c.push(col.r, col.g, col.b); b.uv.push(comp.uv[k / 3 * 2], comp.uv[k / 3 * 2 + 1]);
    }
    for (const q of ix) b.i.push(base + q);
  }

  // Open surface with an explicit outward-direction function.
  function orientedGrid(parent, nu, nv, fn, outward, color, opt = {}) {
    const comp = hsGrid(nu, nv, fn, opt.uvFn);
    let score = 0;
    const p = comp.p;
    for (let k = 0; k < comp.i.length; k += 3) {
      const a = new THREE.Vector3().fromArray(p, comp.i[k] * 3);
      const b = new THREE.Vector3().fromArray(p, comp.i[k + 1] * 3);
      const c = new THREE.Vector3().fromArray(p, comp.i[k + 2] * 3);
      const n = b.clone().sub(a).cross(c.clone().sub(a));
      const mid = a.clone().add(b).add(c).multiplyScalar(1 / 3);
      score += n.dot(new THREE.Vector3(...outward(mid)));
    }
    put(parent, comp, color, Object.assign({}, opt, { flip: score < 0 }));
  }

  function frame(origin, ex, ey, ez) {
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez));
    m.setPosition(new THREE.Vector3(...origin)); return m;
  }
  function tr(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const o = new THREE.Object3D(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); return o.matrix.clone();
  }
  function transformComp(comp, matrix) {
    const v = new THREE.Vector3();
    for (let k = 0; k < comp.p.length; k += 3) {
      v.fromArray(comp.p, k).applyMatrix4(matrix); comp.p[k] = v.x; comp.p[k + 1] = v.y; comp.p[k + 2] = v.z;
    }
    if (matrix.determinant() < 0) for (let k = 0; k < comp.i.length; k += 3) {
      const t = comp.i[k + 1]; comp.i[k + 1] = comp.i[k + 2]; comp.i[k + 2] = t;
    }
    return comp;
  }
  // Revolution around Z. profile entries are [axial z, radius].
  function turned(parent, profile, color, matrix, opt = {}) {
    const n = opt.n || seg(16, 6);
    const comp = hsGrid(profile.length - 1, n, (u, v) => {
      const q = profile[Math.round(u * (profile.length - 1))];
      const a = v * Math.PI * 2;
      return [Math.sin(a) * q[1], -Math.cos(a) * q[1], q[0]];
    });
    transformComp(comp, matrix);
    put(parent, comp, color, opt);
    return comp;
  }
  function closedTurn(parent, profile, color, matrix, opt = {}) {
    // profile is an axial solid; close its two ends.
    const first = profile[0], last = profile[profile.length - 1];
    const pp = [[first[0], 0], ...profile, [last[0], 0]];
    return turned(parent, pp, color, matrix, Object.assign({ closed: true, weld: false }, opt));
  }
  function ellipsoid(parent, x, y, z, rx, ry, rz, color, opt = {}) {
    const n = low ? 3 : Math.max(4, (opt.steps || 8) - 2), profile = [];
    for (let k = 0; k <= n; k++) {
      const a = -Math.PI / 2 + k / n * Math.PI;
      profile.push([Math.sin(a), Math.cos(a)]);
    }
    const m = tr(x, y, z, opt.rx || 0, opt.ry || 0, opt.rz || 0, rx, ry, rz);
    return turned(parent, profile, color, m, Object.assign({ closed: true, weld: true, n: seg(12, 6) }, opt));
  }
  function rod(parent, a, b, r1, r2, color, opt = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const dir = B.clone().sub(A), len = dir.length();
    if (len < 1e-6) return;
    dir.normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    const m = new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1));
    const bevel = Math.min(r1, r2, len * .18) * .22;
    const profile = low || Math.max(r1, r2) < .16 ? [[0, r1], [len, r2]] : [[0, r1 - bevel], [bevel, r1], [len - bevel, r2], [len, r2 - bevel]];
    closedTurn(parent, profile, color, m, Object.assign({ n: seg(10, 5) }, opt));
  }
  function bevelBox(parent, x, y, z, w, h, d, color, opt = {}) {
    const b = Math.min(w, h, d) * (opt.bevel || .18);
    const ring = (zz, inset) => {
      const xx = Math.max(.001, w / 2 - inset), yy = Math.max(.001, h / 2 - inset);
      const c = Math.max(.001, Math.min(b, xx * .7, yy * .7));
      return [[-xx + c, -yy, zz], [xx - c, -yy, zz], [xx, -yy + c, zz], [xx, yy - c, zz],
        [xx - c, yy, zz], [-xx + c, yy, zz], [-xx, yy - c, zz], [-xx, -yy + c, zz]];
    };
    const rings = low ? [ring(-d / 2, 0), ring(d / 2, 0)] :
      [ring(-d / 2, b), ring(-d / 2 + b, 0), ring(d / 2 - b, 0), ring(d / 2, b)];
    if (low && opt.simple) {
      // retain chamfers only where they are visible
    }
    const comp = hsLoft(rings);
    transformComp(comp, tr(x, y, z, opt.rx || 0, opt.ry || 0, opt.rz || 0, 1, 1, 1));
    put(parent, comp, color, Object.assign({ closed: true, flat: true }, opt));
  }

  // ---------- fuselage ----------
  const zN = -L * .55, zT = L * (heli ? (tandem ? .52 : .88) : .60);
  if (heli && !tandem) { /* helicopter tail boom is included in the fuselage */ }
  const noseEnd = concorde ? .29 : sr ? .25 : fighter ? .28 : heli ? .13 : clamp(R * 3.3 / L, .13, .25);
  const tailStart = tandem ? .84 : heli ? .47 : fighter ? .70 : .69;
  const F = { heli, noseEnd, tailStart };
  const skin = hsSkin(C, tint, F);

  function sec(t) {
    t = clamp(t, 0, 1);
    let k = 1, cy = fy;
    if (t < noseEnd) {
      const u = t / noseEnd;
      const power = concorde || sr ? 1.32 : fighter ? 1.05 : heli ? .62 : id === 'b787' || id === 'a350' ? .88 : .72;
      k = Math.pow(Math.sin(u * Math.PI / 2), power);
      cy -= R * (concorde ? 1.05 : fighter ? .22 : .16) * Math.pow(1 - u, concorde ? 1.5 : 2);
      if (heli) cy -= R * .05 * (1 - u);
    } else if (t > tailStart) {
      const u = (t - tailStart) / (1 - tailStart);
      const e = .5 - .5 * Math.cos(Math.PI * u);
      k = lerp(1, fighter ? .30 : heli && !tandem ? .13 : .055, Math.pow(e, fighter ? 1.1 : .85));
      if (heli && !tandem) {
        k = u < .45 ? lerp(1, .23, hsSm(0, .45, u)) : lerp(.23, .12, (u - .45) / .55);
      }
      cy += R * (fighter ? 0 : heli && !tandem ? .48 : .43) * hsSm(0, 1, u);
    }
    k = Math.max(.004, k);
    let rx = R * k, up = R * k * (fighter ? .68 : 1.0), down = R * k * (fighter ? .55 : .96);
    if (a380) { rx *= 1.02; up *= 1.34; down *= 1.03; }
    if (C.hump) {
      const end = id === 'b747f' ? .34 : .47;
      const hump = hsSm(.015, .10, t) * (1 - hsSm(end - .12, end + .025, t));
      up += R * .66 * hump;
    }
    if (id === 'sr71') { rx *= 1.65; up *= .72; }
    if (heli) { rx *= tandem ? 1.05 : 1.08; if (id === 'valkyrie') rx *= .83; }
    if (id === 'titan') { rx *= 1.12; }
    const z = lerp(zN, zT, t);
    // Shift helicopter fuselage forward so its long tail remains balanced.
    return { z: heli && !tandem ? z - L * .12 : z, rx, up, down, cy };
  }
  function fp(t, beta, off = 0) {
    const q = sec(t);
    let sn = Math.sin(beta), co = Math.cos(beta);
    if (fighter || id === 'titan' || tandem || id === 'osprey') {
      const e = fighter ? .78 : .72;
      sn = Math.sign(sn) * Math.pow(Math.abs(sn), e);
      co = Math.sign(co) * Math.pow(Math.abs(co), e);
    }
    const yy = co >= 0 ? q.up : q.down;
    return [(q.rx + off) * sn, q.cy + (yy + off) * co, q.z];
  }
  // beta=0 top; positive beta = right. Texture v: .25 right, .5 top, .75 left.
  const tOfZ = (z) => clamp((z + (heli && !tandem ? L * .12 : 0) - zN) / (zT - zN), 0, 1);
  const radial = low ? 8 : fighter ? 12 : 20;
  const fuselageSection = (parent, a, b, count) => {
    const ts = [];
    for (let i = 0; i <= count; i++) {
      let u = i / count;
      if (parent === nose) u = 1 - Math.pow(1 - u, 1.35);
      ts.push(lerp(a, b, u));
    }
    const comp = new HSComponent();
    for (let i = 0; i <= count; i++) for (let j = 0; j <= radial; j++) {
      const v = j / radial, phi = v * Math.PI * 2;
      comp.v(fp(ts[i], Math.PI - phi), ts[i], v);
    }
    for (let i = 0; i < count; i++) for (let j = 0; j < radial; j++) {
      const aa = i * (radial + 1) + j, bb = aa + 1, cc = aa + radial + 1, dd = cc + 1;
      comp.tri(aa, bb, dd); comp.tri(aa, dd, cc);
    }
    // Close the section boundaries underneath adjoining sections.
    for (const [ii, reverse] of [[0, true], [count, false]]) {
      const q = sec(ts[ii]), ci = comp.v([0, q.cy, q.z], ts[ii], .5);
      for (let j = 0; j < radial; j++) {
        const aa = ii * (radial + 1) + j, bb = aa + 1;
        if (reverse) comp.tri(ci, bb, aa); else comp.tri(ci, aa, bb);
      }
    }
    put(parent, comp, 0xffffff, { kind: 'skin', closed: true, weld: true, flat: fighter && !sr });
  };
  fuselageSection(nose, 0, noseEnd, low ? 3 : 9);
  fuselageSection(body, noseEnd, tailStart, low ? 3 : 8);
  fuselageSection(tail, tailStart, 1, low ? 3 : 8);

  // curved decal patch on the fuselage
  function fusPatch(parent, corners, color, kind = 'detail', off = .018) {
    // corners: front-inner, front-outer, rear-outer, rear-inner, in [t,beta]
    const fn = (u, v) => {
      const front = [lerp(corners[0][0], corners[1][0], v), lerp(corners[0][1], corners[1][1], v)];
      const back = [lerp(corners[3][0], corners[2][0], v), lerp(corners[3][1], corners[2][1], v)];
      return fp(lerp(front[0], back[0], u), lerp(front[1], back[1], u), off);
    };
    orientedGrid(parent, low ? 1 : 2, low ? 1 : 2, fn, (p) => {
      const q = sec(tOfZ(p.z)); return [p.x, p.y - q.cy, 0];
    }, color, { kind });
  }
  function sidePatch(parent, s, corners, color, kind, off) {
    fusPatch(parent, corners.map(([t, b]) => [t, b * s]), color, kind, off);
  }

  if (fighter) {
    // elongated bubble canopy with bow frames
    const cz = sec(.31).z, ctop = sec(.31).cy + sec(.31).up;
    const canopyLen = L * (sr || id === 'viper' ? .23 : .20);
    const canopy = (parent, color, scale, kind) => {
      ellipsoid(parent, 0, ctop - R * .02, cz, R * .48 * scale, R * .62 * scale, canopyLen * .5 * scale, color, { kind, steps: 10, n: seg(16, 8) });
    };
    canopy(nose, 0x20272d, 1.06, 'detail');
    canopy(nose, id === 'f22' || id === 'f35' ? 0x9b8245 : 0x15364c, 1.075, 'glass');
    // canopy glass slightly larger; add frames as curved tubes
    const frameArc = (zz, scale = 1) => {
      const dz = (zz - cz) / (canopyLen * .5);
      const f = Math.sqrt(Math.max(0, 1 - dz * dz));
      let prev = null;
      for (let k = 0; k <= 6; k++) {
        const a = -Math.PI / 2 + k / 6 * Math.PI;
        const p = [Math.sin(a) * R * .49 * f * 1.09, ctop - R * .02 + Math.cos(a) * R * .63 * f * 1.09, zz];
        if (prev) rod(nose, prev, p, R * .035, R * .035, 0x343b42, { n: 5 });
        prev = p;
      }
    };
    if (!low) {
      frameArc(cz - canopyLen * .18);
      frameArc(cz + canopyLen * .25);
      for (const s of [-1, 1]) rod(nose, [s * R * .46, ctop, cz - canopyLen * .25], [s * R * .46, ctop, cz + canopyLen * .30], R * .045, R * .045, 0x343b42);
    }
    // dorsal spine behind cockpit
    ellipsoid(body, 0, fy + R * .48, L * .02, R * .38, R * .40, L * .25, paint);
  } else {
    const panes = heli ? 3 : C.cat === 'private' ? 2 : 3;
    const front = C.hump ? noseEnd * .65 : noseEnd * (concorde ? .53 : heli ? .30 : .43);
    const back = C.hump ? noseEnd * 1.16 : noseEnd * (heli ? 1.35 : .91);
    for (const s of [-1, 1]) {
      for (let k = 0; k < panes; k++) {
        const extent = heli ? 1.70 : C.hump ? 1.05 : 1.43;
        const b0 = .035 + k / panes * extent;
        const b1 = .035 + (k + 1) / panes * extent - .065;
        const f0 = front + (k / panes) * noseEnd * .19;
        const f1 = front + ((k + 1) / panes) * noseEnd * .19;
        const r0 = back - (k / panes) * noseEnd * .03;
        const r1 = back - ((k + 1) / panes) * noseEnd * .10;
        const cs0 = [[f0, b0], [f1, b1], [r1, b1], [r0, b0]];
        sidePatch(nose, s, cs0, id === 'a350' || id === 'b787' ? 0x111820 : 0x303941, 'detail', R * .009 + .008);
        const inset = cs0.map((p, j) => {
          const ct = cs0.reduce((a, q) => a + q[0], 0) / 4, cb = cs0.reduce((a, q) => a + q[1], 0) / 4;
          return [lerp(p[0], ct, .16), lerp(p[1], cb, .12)];
        });
        sidePatch(nose, s, inset, 0x153044, 'glass', R * .014 + .014);
      }
      if (heli) {
        // large side cabin glazing
        for (let k = 0; k < 2; k++) {
          const a = .16 + k * .145, b = a + .125;
          sidePatch(body, s, [[a, .95], [a, 1.65], [b, 1.65], [b, .95]], 0x172f40, 'glass', .025);
        }
      }
    }
    if (C.hump) {
      // The 747 flight deck sits above the nose; lower nose remains rounded.
      // Move visual attention upward by covering lower cockpit glazing with skin-colored panels.
      // Upper flight-deck windows:
    }
  }

  // ---------- lifting surfaces ----------
  function surfacePoint(S, u, c, side = 0, extra = 0) {
    const p = S.at(u, c), n = S.normal(u);
    const thick = S.thick(u);
    const cam = S.camber == null ? .018 : S.camber;
    const chord = S.chord(u);
    const h = side * hsAirfoil(c) * thick + Math.sin(Math.PI * c) * cam * chord + extra * side;
    return [p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h];
  }
  function foil(parent, S, u0, u1, c0, c1, color, opt = {}) {
    const nu = opt.nu || seg(4, 1);
    const nc = opt.nc || (low ? 2 : 4);
    const csamp = [];
    for (let j = 0; j <= nc; j++) {
      const q = j / nc;
      csamp.push(lerp(c0, c1, c0 === 0 ? q * q * .35 + q * .65 : q));
    }
    const rings = [];
    for (let i = 0; i <= nu; i++) {
      const u = lerp(u0, u1, i / nu), ring = [];
      for (let j = 0; j <= nc; j++) ring.push(surfacePoint(S, u, csamp[j], 1, opt.extra || 0));
      for (let j = nc - (csamp[nc] >= .999 ? 1 : 0); j >= (c0 === 0 ? 1 : 0); j--) {
        ring.push(surfacePoint(S, u, csamp[j], -1, opt.extra || 0));
      }
      // avoid inconsistent ring lengths
      rings.push(ring);
    }
    put(parent, hsLoft(rings), color, Object.assign({ closed: true, flat: !!opt.flat }, opt.local ? { local: true } : {}));
  }

  function setFrame(obj, parent, pos, X, Y, Z) {
    g.updateMatrixWorld(true);
    const desired = new THREE.Matrix4().makeBasis(X, Y, Z);
    desired.setPosition(pos);
    const rel = new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(parent.matrixWorld);
    const local = rel.invert().multiply(desired);
    local.decompose(obj.position, obj.quaternion, obj.scale);
    g.updateMatrixWorld(true);
  }
  function horizontalHinge(parent, S, u0, u1, c, name) {
    let a = new THREE.Vector3(...S.at(u0, c)), b = new THREE.Vector3(...S.at(u1, c));
    if (a.x > b.x) { const t = a; a = b; b = t; }
    const X = b.clone().sub(a).normalize();
    const Z = new THREE.Vector3(0, 0, 1).addScaledVector(X, -X.z).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, X).normalize();
    const mount = group(parent, name + '-mount');
    setFrame(mount, parent, a.clone().add(b).multiplyScalar(.5), X, Y, Z);
    return group(mount, name);
  }
  function verticalHinge(parent, S, u0, u1, c, name) {
    const a = new THREE.Vector3(...S.at(u0, c)), b = new THREE.Vector3(...S.at(u1, c));
    const Y = b.clone().sub(a).normalize();
    const Z = new THREE.Vector3(0, 0, 1).addScaledVector(Y, -Y.z).normalize();
    const X = new THREE.Vector3().crossVectors(Y, Z).normalize();
    const mount = group(parent, name + '-mount');
    setFrame(mount, parent, a.clone().add(b).multiplyScalar(.5), X, Y, Z);
    return group(mount, name);
  }

  const delta = concorde || id === 'eurofighter' || id === 'phantom' || sr;
  const rootX = R * (fighter ? .55 : .60);
  const tipX = half;
  const rootChord = concorde ? L * .49 : sr ? L * .40 : fighter ? L * (delta ? .43 : .34) :
    C.eng === 'tilt' || C.eng === 'quadtilt' ? L * .20 : Math.min(L * .25, Math.max(2.0, half * .34));
  const tipRatio = concorde ? .10 : sr ? .13 : fighter ? (id === 'f22' ? .30 : id === 'eurofighter' ? .12 : .25) :
    highWing && C.sweep < .1 ? .72 : .23;
  const wy = fy + (highWing ? R * .72 : fighter ? -R * .05 : -R * .43);
  const rootLE = concorde ? -L * .20 : sr ? -L * .15 : fighter ? -L * .12 : -rootChord * .43;
  const dihedral = highWing ? -.025 : fighter ? 0 : .075;

  function wingSurface(s) {
    const chord = (u) => {
      if (concorde) {
        const le = -L * .20 + L * .43 * Math.pow(u, .72);
        const te = L * .29 - L * .055 * u + Math.sin(u * Math.PI) * L * .015;
        return te - le;
      }
      if (sr) return lerp(rootChord, rootChord * .12, Math.pow(u, .85));
      if (!fighter && !highWing && u < .38) {
        // inner trailing-edge crank typical of transport wings
        return rootChord * (1 - u * (1 - tipRatio) * 1.35);
      }
      if (!fighter && !highWing) {
        const mid = rootChord * (1 - .38 * (1 - tipRatio) * 1.35);
        return lerp(mid, rootChord * tipRatio, (u - .38) / .62);
      }
      return lerp(rootChord, rootChord * tipRatio, u);
    };
    return {
      chord,
      at(u, c) {
        const x = lerp(rootX, tipX, u);
        let le;
        if (concorde) le = -L * .20 + L * .43 * Math.pow(u, .72);
        else if (sr) le = -L * .20 + L * .43 * u;
        else le = rootLE + (tipX - rootX) * u * (C.sweep || 0) * (fighter ? .8 : .62);
        let y = wy + (tipX - rootX) * u * dihedral;
        if (id === 'b787' || id === 'a350') y += Math.pow(u, 2) * half * .035;
        return [s * x, y, le + c * chord(u)];
      },
      normal() { return [-s * Math.sin(dihedral), Math.cos(dihedral), 0]; },
      thick(u) { return chord(u) * (concorde || sr ? .045 : fighter ? .065 : .12); },
      camber: fighter ? 0 : .015,
    };
  }

  // surface strip following a lifting surface
  function strip(parent, S, u0, c0, u1, c1, width, color, side = 1) {
    const steps = 3;
    orientedGrid(parent, steps, 1, (a, b) => {
      const u = lerp(u0, u1, a), c = lerp(c0, c1, a);
      return surfacePoint(S, u, c + (b - .5) * width / Math.max(.2, S.chord(u)), side, .012);
    }, () => S.normal(0).map((v) => v * side), color);
  }

  function addFlame(parent, x, y, z, size) {
    const f = new THREE.Mesh(M.flameGeo, M.flame);
    f.rotation.x = Math.PI / 2;
    // Store flame in model coordinates; all main part groups are identity.
    f.position.set(x, y, z + 1.2 * size);
    f.scale.setScalar(size);
    f.visible = false;
    // Scale is driven by physics, so put the flame under an unscaled anchor.
    const anchor = group(parent, 'exhaust'); anchor.position.set(x, y, z);
    f.position.set(0, 0, 0);
    anchor.scale.setScalar(size);
    f.position.z = 1.2;
    anchor.add(f); flames.push(f);
  }

  // Jet engine with hollow intake, lip, fan, spinner and exhaust cone.
  function jet(parent, x, y, z, r, len, opt = {}) {
    const n = seg(20, 8);
    const m = tr(x, y, z, 0, 0, 0, r, r * (opt.flat || 1), 1);
    const P = (a, b) => [a * len, b];
    const outer = opt.color != null ? opt.color : (military || fighter ? C.col : 0xe4e8ea);
    // front outer cowling
    turned(parent, [P(-.50, .84), P(-.49, .96), P(-.43, 1.04), P(-.28, 1.08), P(-.02, 1.04), P(.12, 1.00)], outer, m, { n, flip: false });
    // metallic intake lip wraps into the duct
    turned(parent, [P(-.30, .79), P(-.47, .81), P(-.51, .84), P(-.525, .90), P(-.50, .98)], metal, m, { n, kind: 'metal' });
    // The inner duct faces inward: reverse the winding.
    turned(parent, [P(-.50, .83), P(-.39, .84), P(-.25, .80)], 0x555e66, m, { n, flip: true, kind: 'metal' });
    // dark fan backing
    turned(parent, [P(-.245, 0), P(-.245, .81)], dark, m, { n, kind: 'dark', flip: true });

    // fan blades; front of engine looks toward -Z
    const fanMount = group(parent, 'fan-mount');
    fanMount.position.set(x, y, z - len * .27);
    fanMount.rotation.x = Math.PI / 2;
    const fan = group(fanMount, 'fan');
    const blades = low ? 6 : fighter ? 12 : 16;
    for (let k = 0; k < blades; k++) {
      const a = k / blades * Math.PI * 2;
      const blade = hsLoft([
        [[-.035, -.025, .22], [.035, -.025, .22], [.035, .025, .22], [-.035, .025, .22]],
        [[-.06, -.015, .79], [.10, -.015, .79], [.10, .015, .79], [-.06, .015, .79]],
      ].map((ring) => ring.map(([tx, tz, rr]) => {
        // fan mount maps local coordinates: build directly in fan local space below
        return [tx, tz, rr];
      })));
      // Convert [tangential, axial, radial] into local fan coordinates.
      for (let q = 0; q < blade.p.length; q += 3) {
        const tx = blade.p[q], ax = blade.p[q + 1], rr = blade.p[q + 2];
        const sweep = a + (rr - .22) * .28;
        blade.p[q] = (Math.cos(sweep) * rr + -Math.sin(sweep) * tx) * r;
        blade.p[q + 1] = ax * r;
        blade.p[q + 2] = (Math.sin(sweep) * rr + Math.cos(sweep) * tx) * r;
      }
      put(fan, blade, k % 2 ? 0x929da6 : 0xb1bac1, { local: true, closed: true, flat: true, kind: 'metal' });
    }
    // spinner in parent coordinates; static spinner is visually identical while rotating
    closedTurn(parent, [[z - len * .43, .015], [z - len * .39, r * .13], [z - len * .31, r * .27], [z - len * .25, r * .29]], fighter ? 0x555b60 : 0xdde1e3, tr(x, y, 0), { n: seg(12, 6), kind: 'metal' });
    if (!low) {
      // small spinner marking
      ellipsoid(parent, x, y, z - len * .425, r * .045, r * .045, r * .025, dark);
    }
    fans.push(fan);

    // inner exhaust core
    turned(parent, [P(.10, .97), P(.30, .78), P(.43, .62), P(.50, .57)], 0x777f86, m, { n, kind: 'metal' });
    turned(parent, [P(.50, .57), P(.40, .51), P(.30, .20)], dark, m, { n, kind: 'dark', flip: true });
    closedTurn(parent, [P(.34, r * 0 + .30), P(.43, .32), P(.57, .18), P(.69, .015)], 0x77736e, m, { n: seg(12, 6), kind: 'metal' });

    // translating reverser sleeve
    const cowl = group(parent, 'reverser');
    cowl.position.set(x, y, z);
    const revColor = opt.reverseColor != null ? opt.reverseColor : outer;
    turned(cowl, [P(.12, 1.015), P(.20, 1.01), P(.34, .91), P(.46, .76), P(.48, .70), P(.46, .66), P(.12, .94), P(.12, 1.015)], revColor, tr(0, 0, 0, 0, 0, 0, r, r * (opt.flat || 1), 1), { local: true, n, kind: opt.fighterNozzle ? 'metal' : 'detail' });

    const vent = group(parent, 'reverser-cascade');
    vent.position.set(x, y, z);
    turned(vent, [P(.115, 1.005), P(.29, .99)], 0x252a2e, tr(0, 0, 0, 0, 0, 0, r, r * (opt.flat || 1), 1), { local: true, n });
    if (!low) {
      for (let k = 0; k < 2; k++) {
        const zz = (.15 + k * .07) * len;
        turned(vent, [[zz, 1.018], [zz + .018 * len, 1.018]], 0x777f85, tr(0, 0, 0, 0, 0, 0, r, r * (opt.flat || 1), 1), { local: true, n, kind: 'metal' });
      }
    }
    vent.visible = false;
    cs.reversers.push({ cowl, vent, z0: z, slide: len * .19 });
    nacelles.push({ x, y, z, r, parent });

    // accent band around the cowling
    if (!fighter && !sr) {
      turned(parent, [P(-.35, 1.077), P(-.25, 1.084)], accent, m, { n });
    }
    if ((id === 'b787' || id === 'b737max9' || id === 'a350') && !low) {
      // serrated exhaust chevrons
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * Math.PI * 2;
        const point = (aa, rr, zz) => [x + Math.sin(aa) * rr * r, y - Math.cos(aa) * rr * r, z + zz * len];
        const comp = new HSComponent();
        comp.v(point(a, .73, .45)); comp.v(point(a + Math.PI / 6, .73, .45)); comp.v(point(a + Math.PI / 12, .68, .51));
        comp.tri(0, 1, 2);
        put(parent, comp, outer, { kind: 'detail' });
        const back = new HSComponent();
        back.p = comp.p.slice(); back.uv = comp.uv.slice(); back.i = [0, 2, 1];
        put(parent, back, outer);
      }
    }
    addFlame(parent, x, y, z + len * .62, r * (fighter || sr ? .85 : .45));
  }

  // Twisted propeller / rotor blade. Local rotor rotates in XZ around Y.
  function rotor(parent, pos, radius, count, chord, opt = {}) {
    const mount = group(parent, opt.name || 'rotor-mount');
    if (opt.local) mount.position.set(...pos); else {
      g.updateMatrixWorld(true);
      const rel = new THREE.Matrix4().copy(g.matrixWorld).invert().multiply(parent.matrixWorld);
      mount.position.set(...pos).applyMatrix4(rel.invert());
    }
    if (opt.prop) mount.rotation.x = Math.PI / 2;
    const spin = group(mount, 'rotor');
    for (let k = 0; k < count; k++) {
      const a = k / count * Math.PI * 2 + (opt.phase || 0);
      const stations = low ? [0, .5, 1] : [0, .18, .4, .65, .88, 1];
      const rings = stations.map((q) => {
        const rr = lerp(radius * .10, radius, q);
        const ch = chord * (q === 0 ? .45 : q === 1 ? .45 : q > .8 ? .82 : 1);
        const sweep = (opt.swept ? .16 : .05) * radius * q * q;
        const pitch = opt.prop ? lerp(.65, .22, q) : .10;
        const ring = [];
        for (let j = 0; j < 6; j++) {
          const ang = j / 6 * Math.PI * 2;
          const along = Math.cos(ang) * ch * .5;
          const thick = Math.sin(ang) * ch * .10;
          const tang = along * Math.cos(pitch) - thick * Math.sin(pitch);
          const yy = along * Math.sin(pitch) + thick * Math.cos(pitch);
          ring.push([Math.cos(a) * rr - Math.sin(a) * (tang + sweep), yy, Math.sin(a) * rr + Math.cos(a) * (tang + sweep)]);
        }
        return ring;
      });
      put(spin, hsLoft(rings), 0x30363b, { local: true, closed: true });
      if (!low) {
        const rr = radius * .93;
        const tip = [];
        for (const dr of [-.035, .055]) {
          const r0 = radius * ( .93 + dr);
          tip.push([
            [Math.cos(a) * r0 - Math.sin(a) * (-chord * .25), .035, Math.sin(a) * r0 + Math.cos(a) * (-chord * .25)],
          ]);
        }
        // colored tip marking as a thin box
        bevelBox(spin, Math.cos(a) * rr, .025, Math.sin(a) * rr, radius * .10, .055, chord * .55,
          opt.tipColor || 0xe8c84a, { local: true, ry: -a });
      }
    }
    rod(spin, [0, -.12 * Math.max(1, chord), 0], [0, .15 * Math.max(1, chord), 0], chord * .52, chord * .40, 0x69727a, { local: true, kind: 'metal' });
    if (opt.prop) {
      // spinner points forward; local +Y of mount maps to +Z, so forward is local -Y
      const sp = hsLoft([
        [.05, .48], [-.25, .43], [-.65, .25], [-.95, .015],
      ].map(([yy, rr]) => Array.from({ length: seg(12, 6) }, (_, j) => {
        const a = j / seg(12, 6) * Math.PI * 2;
        return [Math.cos(a) * rr * chord * 1.25, yy * chord * 1.25, Math.sin(a) * rr * chord * 1.25];
      })));
      put(spin, sp, opt.spinner || paint, { local: true, closed: true });
    }
    if (opt.fanOnly) fans.push(spin); else rotors.push(spin);
    return spin;
  }

  // ---------- wings and articulated surfaces ----------
  const wings = {};
  if (!heli) {
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR, S = wingSurface(s); wings[s] = S;
      const hinge = concorde ? .82 : .73;
      const flat = fighter && !sr;
      foil(w, S, 0, 1, 0, hinge, wingPaint, { nu: seg(concorde ? 8 : 6, 2), flat });
      // leading-edge slat line
      if (!low) {
        for (let k = 0; k < 4; k++) {
          const a = .08 + k * .22, b = a + .21;
          strip(w, S, a, .12, b, .12, Math.max(.018, R * .012), fighter ? 0x303840 : 0x8c969e);
        }
        for (const u of [.18, .36, .55, .72, .88]) strip(w, S, u, .15, u, .70, Math.max(.015, R * .009), fighter ? 0x343d44 : 0xa0aab1);
      }

      const flapA = .08, flapB = .55, ailA = .59, ailB = .91;
      foil(w, S, 0, flapA, hinge, 1, wingPaint, { nu: 1 });
      foil(w, S, ailB, 1, hinge, 1, wingPaint, { nu: 1 });
      const flap = horizontalHinge(w, S, flapA, flapB, hinge, 'flap');
      foil(flap, S, flapA + .004, flapB - .004, hinge + .012, 1, fighter || military ? C.col : 0xc4ced5, { nu: seg(3, 1) });
      cs.flaps.push(flap);
      foil(w, S, flapB, ailA, hinge, 1, wingPaint, { nu: 1 });
      const ail = horizontalHinge(w, S, ailA, ailB, hinge, 'aileron');
      foil(ail, S, ailA + .004, ailB - .004, hinge + .012, 1, fighter || military ? C.col : 0xc8d0d6, { nu: seg(2, 1) });
      cs.ailerons.push({ p: ail, s });

      // spoilers sit on the upper skin and lift around their forward edge
      const spA = .13, spB = .53;
      const spoilerSurface = {
        at(u, c) { return surfacePoint(S, u, c, 1, .025); },
        normal: S.normal,
        chord: S.chord,
        thick() { return Math.max(.035, R * .025); },
        camber: 0,
      };
      // Build a thin spoiler directly from the wing's upper surface.
      const spMount = horizontalHinge(w, S, spA, spB, .43, 'spoiler');
      {
        const pa = surfacePoint(S, (spA + spB) / 2, .43, 1, .035);
        const pm = S.at((spA + spB) / 2, .43);
        spMount.parent.position.y += pa[1] - pm[1];
      }
      const spoilerRings = [];
      for (const u of [spA, (spA + spB) / 2, spB]) {
        spoilerRings.push([
          surfacePoint(S, u, .43, 1, .018),
          surfacePoint(S, u, .69, 1, .018),
          surfacePoint(S, u, .69, 1, .055),
          surfacePoint(S, u, .43, 1, .065),
        ]);
      }
      put(spMount, hsLoft(spoilerRings), fighter || military ? C.col : 0xb9c3ca, { closed: true, flat: true });
      cs.spoilers.push(spMount);

      // flap track fairings
      if (!fighter && !low) for (const u of [.20, .36, .51]) {
        const p = S.at(u, .65), ch = S.chord(u);
        ellipsoid(w, p[0], p[1] - S.thick(u) * .28, p[2] + ch * .10, R * .065, R * .09, ch * .25, wingPaint, { steps: 5, n: 8 });
      }

      // wing-to-body fairing
      const root = S.at(0, .45);
      ellipsoid(body, s * R * .48, wy, root[2] + rootChord * .03, R * .72, R * (fighter ? .35 : .48), Math.max(rootChord * .85, L * .13), paint, { steps: 7 });

      // wingtip devices
      const tip = S.at(1, .5), tc = S.chord(1);
      let tipType = 'winglet';
      if (concorde || sr || fighter || ['atr72', 'q400', 'kingair', 'b717'].includes(id)) tipType = 'plain';
      if (['b777', 'b777f', 'b787', 'b7478i', 'e195e2'].includes(id)) tipType = 'raked';
      if (['a380', 'a319', 'an124'].includes(id)) tipType = 'fence';
      if (delta && fighter) tipType = 'plain';
      if (C.eng === 'tilt' || C.eng === 'quadtilt' || C.eng === 'rescueduct') tipType = 'plain';

      if (tipType === 'winglet' || tipType === 'fence') {
        const fence = tipType === 'fence';
        const height = fence ? R * .48 : Math.max(.65, R * (id === 'a350' ? .95 : .85));
        const down = id === 'md11' || id === 'b737max9';
        const Wl = {
          at(u, c) {
            const curve = id === 'a350' || id === 'b787' ? Math.sin(u * Math.PI / 2) : u;
            const outward = fence ? .03 * u : height * (.35 * Math.sin(u * Math.PI / 2));
            return [s * (tipX + outward), tip[1] + height * curve, S.at(1, 0)[2] + tc * (.72 * u) + c * tc * lerp(1, .32, u)];
          },
          normal(u) { return [-s, .15, 0]; },
          chord(u) { return tc * lerp(1, .32, u); },
          thick(u) { return tc * lerp(.10, .045, u); },
          camber: 0,
        };
        foil(w, Wl, 0, 1, 0, 1, fighter ? C.col : accent, { nu: seg(4, 1), nc: low ? 2 : 3 });
        if (fence || down) {
          const lower = {
            at(u, c) { const p = S.at(1, c); return [p[0], p[1] - height * .42 * u, p[2] + tc * .35 * u]; },
            normal() { return [-s, 0, 0]; }, chord() { return tc; }, thick() { return tc * .08; }, camber: 0,
          };
          foil(w, lower, 0, 1, .35, 1, accent, { nu: 1, nc: 2 });
        }
      } else if (tipType === 'raked') {
        const ext = {
          at(u, c) { const p = S.at(1, c); return [p[0] + s * half * .055 * u, p[1] + half * .006 * u, p[2] + tc * (1.05 * u) - c * tc * .65 * u]; },
          normal() { return [0, 1, 0]; }, chord(u) { return tc * lerp(1, .3, u); }, thick(u) { return tc * lerp(.1, .025, u); }, camber: 0,
        };
        foil(w, ext, 0, 1, 0, 1, wingPaint, { nu: seg(2, 1), nc: 3 });
      }

      // navigation lights: red left, green right, white rear light
      const nav = S.at(.985, .12);
      const navPos = [nav[0] + s * .04, nav[1] + .03, nav[2]];
      ellipsoid(w, navPos[0], navPos[1], navPos[2], Math.max(.08, R * .065), Math.max(.06, R * .045), Math.max(.13, R * .11), s < 0 ? 0xff2020 : 0x20ff60, { kind: 'light', steps: 4, n: 6 });
      if (!cs.navAnchors) cs.navAnchors = [];
      cs.navAnchors[s < 0 ? 0 : 1] = { pos: navPos, parent: s < 0 ? 'wingL' : 'wingR' };
    }
  }

  // ---------- propulsion ----------
  function pylon(parent, x, topY, bottomY, z, len, width, color = wingPaint) {
    const S = {
      at(u, c) { return [x, lerp(bottomY, topY, u), z - len * .5 + c * len * lerp(.8, 1, u) + len * .12 * u]; },
      normal() { return [1, 0, 0]; },
      chord() { return len; }, thick() { return width; }, camber: 0,
    };
    foil(parent, S, 0, 1, 0, 1, color, { nu: 1, nc: low ? 2 : 3 });
  }

  if (!heli && !fighter || sr) {
    if (!heli) {
      for (const s of [-1, 1]) {
        const w = s < 0 ? wingL : wingR, S = wings[s];
        if (C.eng === 'wing2' || C.eng === 'wing4' || C.eng === 'rear3') {
          const positions = sr ? [.40] : concorde ? [.34, .47] : (C.eng === 'wing4' ? [.29, .62] : [.34]);
          for (const u of positions) {
            let r = Math.max(.42, R * (C.eng === 'wing4' ? .39 : .48));
            if (id === 'b777' || id === 'b777f') r = R * .57;
            if (C.cat === 'private') r *= .85;
            if (concorde) r = R * .36;
            if (sr) r = R * .63;
            if (id === 'b737' || id === 'b737c') r *= .94;
            const len = r * (concorde || sr ? 5.6 : id === 'b787' || id === 'a350' ? 3.65 : 3.8);
            const wp = S.at(u, .22);
            const y = sr ? wp[1] : Math.max(r * 1.08 + .18, wp[1] - r * 1.40 - S.thick(u) * .20);
            const z = sr ? L * .02 : S.at(u, 0)[2] - len * .12;
            jet(w, wp[0], y, z, r, len, { flat: id === 'b737' || id === 'b737c' ? .91 : 1, color: sr ? 0x202226 : concorde ? 0xe5e7e6 : undefined });
            if (!sr) pylon(w, wp[0], wp[1], y + r * .65, z + len * .25, len * .85, r * .34);
            if (sr) {
              // inlet shock cone
              closedTurn(w, [[z - len * .90, .01], [z - len * .65, r * .30], [z - len * .48, r * .58], [z - len * .35, r * .60]], 0x292b2d, tr(wp[0], y, 0), { n: seg(14, 6) });
            }
          }
        }
        if (C.eng === 'prop2') {
          const u = .34, wp = S.at(u, .15), r = R * .40;
          const y = wp[1] - (highWing ? r * .20 : -r * .05);
          const z = wp[2] - R * .30;
          const len = R * 3.5;
          closedTurn(w, [[z - len * .48, r * .45], [z - len * .38, r * .80], [z - len * .15, r], [z + len * .20, r * .88], [z + len * .52, r * .30]], paint, tr(wp[0], y, 0), { n: seg(16, 6) });
          turned(w, [[z - len * .30, r * .91], [z - len * .20, r * .99]], accent, tr(wp[0], y, 0), { n: seg(16, 6) });
          bevelBox(w, wp[0], y - r * .65, z - len * .32, r * .8, r * .30, r * .25, dark, { kind: 'dark' });
          rod(w, [wp[0] + s * r * .7, y + r * .15, z], [wp[0] + s * r * 1.15, y + r * .10, z + r * .8], r * .20, r * .17, 0x555b60, { kind: 'metal' });
          rotor(w, [wp[0], y, z - len * .51], R * (id === 'atr72' || id === 'q400' ? 1.65 : 1.45), id === 'kingair' ? 4 : 6, R * .30, { prop: true, spinner: accent });
          if (id === 'q400') {
            // turboprop main-gear housings extend behind the engines
            ellipsoid(w, wp[0], y - r * .15, z + len * .45, r * .72, r * .65, len * .32, paint);
          }
        }
        if (C.eng === 'rear2') {
          const r = R * (C.cat === 'private' ? .43 : .43);
          const x = s * (R + r * 1.18), y = fy + R * .37, z = L * .29;
          jet(engine, x, y, z, r, r * 3.65);
          const mount = {
            at(u, c) { return [s * lerp(R * .65, Math.abs(x), u), y - R * .05, z - r * 1.1 + c * r * 2.3 + u * r * .4]; },
            normal() { return [0, 1, 0]; }, chord() { return r * 2.3; }, thick() { return r * .42; }, camber: 0,
          };
          foil(engine, mount, 0, 1, 0, 1, paint, { nu: 1, nc: 3 });
        }
      }
      if (C.eng === 'rear3') {
        // MD-11 center engine mounted at the base of the vertical stabilizer.
        const r = R * .43, y = fy + R * 1.45, z = L * .43;
        jet(engine, 0, y, z, r, r * 3.7, { color: paint });
      }
      if (C.eng === 'prop1') {
        const p = fp(0, 0);
        rotor(nose, [0, p[1], zN - .08], R * 1.55, 5, R * .34, { prop: true, spinner: accent });
        for (const s of [-1, 1]) rod(nose, [s * R * .45, fy - R * .1, zN + L * .06], [s * R * .78, fy - R * .18, zN + L * .10], R * .12, R * .10, 0x555b60, { kind: 'metal' });
      }
    }
  }

  // ---------- tiltrotors and ducted VTOL ----------
  function tiltUnit(w, x, y, z, r, rotorR, ducted = false) {
    const tilt = group(w, 'tiltrotor');
    tilt.position.set(x, y, z);
    // Local +Y is the rotor shaft in hover configuration.
    const profile = [[-r * 2.3, r * .35], [-r * 1.9, r * .75], [-r * .6, r], [r * .65, r * .88], [r * 1.0, r * .48]];
    const m = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    // rotation -90 around X maps +Z to +Y
    closedTurn(tilt, profile, paint, m, { local: true, n: seg(16, 6) });
    rod(tilt, [0, r * .8, 0], [0, r * 1.35, 0], r * .25, r * .20, metal, { local: true, kind: 'metal' });
    bevelBox(tilt, 0, -r * .6, r * .85, r * .85, r * .65, r * .65, 0x555b58, { local: true });
    const rr = rotor(tilt, [0, r * 1.4, 0], rotorR, 3, r * .62, { local: true, spinner: accent });
    if (ducted) {
      // duct axis must be vertical: reuse a lathe and rotate it
      const dm = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
      turned(tilt, [[r * .65, rotorR * 1.02], [r * .8, rotorR * 1.18], [r * 1.45, rotorR * 1.20], [r * 1.65, rotorR * 1.10], [r * 1.60, rotorR * 1.00], [r * .65, rotorR * 1.00], [r * .65, rotorR * 1.02]], accent,
        dm, { local: true, n: seg(24, 10), closed: true });
    }
    cs.tilts.push(tilt);
    return rr;
  }
  if (C.eng === 'tilt' || C.eng === 'quadtilt' || C.eng === 'rescueduct') {
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR, S = wings[s];
      const u = C.eng === 'rescueduct' ? .78 : 1;
      const p = S.at(u, .40);
      tiltUnit(w, p[0], p[1], p[2], R * .43, C.eng === 'rescueduct' ? R * 1.65 : half * .40, C.eng === 'rescueduct');
      if (C.eng === 'quadtilt') {
        // rear lifting units on a second pair of stub wings
        const qz = L * .32, qx = s * half * .67;
        bevelBox(body, qx * .55, fy + R * .35, qz, Math.abs(qx), R * .22, R * 1.3, paint);
        tiltUnit(body, qx, fy + R * .45, qz, R * .36, half * .28, false);
      }
    }
    for (const s of [-1, 1]) ellipsoid(body, s * R * .88, fy - R * .48, L * .03, R * .38, R * .43, L * .25, paint);
  }

  // ---------- fighters ----------
  if (fighter && !sr) {
    const twin = C.eng === 'tail2';
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      // leading-edge root extensions
      const lerx = {
        at(u, c) {
          const x = lerp(R * .45, half * .43, u);
          const le = lerp(-L * .30, rootLE + half * .18, Math.pow(u, .8));
          const te = L * .05;
          return [s * x, fy + R * .02, lerp(le, te, c)];
        },
        normal() { return [0, 1, 0]; }, chord() { return L * .18; }, thick() { return R * .10; }, camber: 0,
      };
      foil(w, lerx, 0, 1, 0, 1, paint, { nu: 2, nc: 2, flat: true });

      if (id !== 'eurofighter' || s === 1) {
        if (id === 'eurofighter') {
          // central under-fuselage intake
        } else {
          const x = s * R * (id === 'su57' ? 1.02 : .95);
          const y = fy - R * .20, z = -L * .025;
          const width = R * (twin ? .72 : .62), height = R * .78;
          // angular intake duct
          const rings = [
            [-L * .15, .82], [-L * .12, 1], [L * .12, 1.05], [L * .34, .65],
          ].map(([zz, sc]) => {
            const cx = x * (zz > L * .1 ? .82 : 1);
            return [[cx - width * .5 * sc, y - height * .5 * sc, zz], [cx + width * .5 * sc, y - height * .35 * sc, zz],
              [cx + width * .44 * sc, y + height * .5 * sc, zz], [cx - width * .5 * sc, y + height * .4 * sc, zz]];
          });
          put(engine, hsLoft(rings), paint, { closed: true, flat: true });
          const mouth = new HSComponent();
          for (const p of [
            [x - width * .38, y - height * .36, -L * .15 - .012],
            [x + width * .38, y - height * .27, -L * .15 - .012],
            [x + width * .34, y + height * .36, -L * .15 - .012],
            [x - width * .38, y + height * .30, -L * .15 - .012]]) mouth.v(p);
          mouth.tri(0, 2, 1); mouth.tri(0, 3, 2);
          put(engine, mouth, 0x10151a, { kind: 'dark' });
          const back = new HSComponent(); back.p = mouth.p.slice(); back.uv = mouth.uv.slice(); back.i = [0, 1, 2, 0, 2, 3];
          put(engine, back, 0x10151a, { kind: 'dark' });
        }
      }

      // canards
      if (id === 'eurofighter' || id === 'viper') {
        const can = {
          at(u, c) { return [s * lerp(R * .65, R * 2.35, u), fy + R * .15, -L * .20 + u * R * 1.1 + c * R * lerp(1.35, .55, u)]; },
          normal() { return [0, 1, 0]; }, chord(u) { return R * lerp(1.35, .55, u); }, thick() { return R * .12; }, camber: 0,
        };
        foil(body, can, 0, 1, 0, 1, paint, { nu: 1, nc: 3, flat: true });
      }

      // missiles, pylons and cruciform fins
      const S = wings[s];
      for (const u of (id === 'f35' ? [.60] : [.48, .91])) {
        const p = S.at(u, .40), mr = Math.max(.09, R * .105), ml = L * .16;
        const y = p[1] - R * .43, z = p[2];
        bevelBox(w, p[0], p[1] - R * .20, z, R * .10, R * .40, ml * .65, 0x858d94);
        closedTurn(w, [[z - ml * .58, .005], [z - ml * .43, mr * .65], [z - ml * .32, mr], [z + ml * .45, mr], [z + ml * .48, mr * .75]], 0xe4e6e2, tr(p[0], y, 0), { n: seg(10, 5) });
        if (!low) {
          turned(w, [[z - ml * .25, mr * 1.02], [z - ml * .21, mr * 1.02]], 0xd3a72e, tr(p[0], y, 0), { n: 10 });
          for (let k = 0; k < 4; k++) {
            const a = k * Math.PI / 2 + Math.PI / 4;
            const fin = hsLoft([0, 1].map((q) => {
              const rr = mr * .8 + q * mr * 1.8;
              return [[0, 0], [0, 1], [1, 1], [1, 0]].map(([e, f]) => {
                const tang = (e - .5) * .035;
                return [p[0] + Math.cos(a) * rr - Math.sin(a) * tang, y + Math.sin(a) * rr + Math.cos(a) * tang, z + ml * (.18 + .12 * q) + f * ml * (.29 - .12 * q)];
              });
            }));
            put(w, fin, 0xbfc5c8, { closed: true, flat: true });
          }
        }
      }
    }
    if (id === 'eurofighter') {
      bevelBox(engine, 0, fy - R * .65, -L * .04, R * 1.35, R * .62, L * .30, paint);
      bevelBox(engine, 0, fy - R * .65, -L * .192, R * 1.08, R * .43, .04, dark, { kind: 'dark' });
    }
    for (const s of twin ? [-1, 1] : [0]) {
      const x = s * R * (id === 'su57' ? .82 : .53);
      const r = R * (twin ? .43 : .55), y = fy - R * .05;
      const len = R * 3.3, z = L * .43;
      // embedded fighter engines
      jet(engine, x, y, z, r, len, { color: C.col, reverseColor: 0x65666a, fighterNozzle: true });
      ellipsoid(engine, x, y, z - len * .40, r * 1.12, r * 1.02, len * .80, paint, { steps: 6 });
      if (!low) {
        for (let k = 0; k < 12; k++) {
          const a = k / 12 * Math.PI * 2;
          const a1 = a + .10;
          rod(engine, [x + Math.sin(a) * r * .80, y - Math.cos(a) * r * .80, z + len * .30],
            [x + Math.sin(a1) * r * .62, y - Math.cos(a1) * r * .62, z + len * .51], r * .09, r * .06, 0x55565a, { kind: 'metal', n: 4 });
        }
      }
    }
    // nose probe
    rod(nose, [0, sec(0).cy, zN + .1], [0, sec(0).cy, zN - Math.min(.8, L * .04)], .035, .012, metal, { n: 5, kind: 'metal' });
  }

  // ---------- empennage ----------
  const Ttail = ['rear2', 'q400', 'c17', 'c5'].includes(id);
  const finH = fighter ? R * 2.15 : heli ? R * 1.65 : R * (a380 ? 3.25 : 2.85);
  const tailBaseT = tandem ? .85 : heli ? .91 : .84;
  const tailQ = sec(tailBaseT);
  let finBaseZ = heli ? tailQ.z - L * .10 : L * .25;
  let finChord = fighter ? L * .20 : heli ? L * .18 : Math.min(L * .23, Math.max(R * 2.8, L * .16));
  let finBaseY = tailQ.cy + tailQ.up * .65;
  if (C.eng === 'rear3') finBaseY = fy + R * 1.65;
  if (concorde) { finChord = L * .22; finBaseZ = L * .30; }

  const twinTail = (fighter && !['eurofighter', 'valkyrie'].includes(id)) || id === 'osprey';
  // All modern twin-engine fighters here have twin tails; F-35 also has twin tails.
  const tailSides = tandem ? [] : twinTail ? [-1, 1] : [1];
  const tailHeight = concorde ? finH * 1.15 : finH;

  if (id === 'valkyrie') {
    // attack helicopter retains a single tail fin
  }
  for (const s of tailSides) {
    const cant = sr ? -.30 : fighter && twinTail ? (id === 'phantom' ? .48 : .35) : 0;
    const baseX = twinTail ? s * (sr ? lerp(rootX, tipX, .40) : id === 'osprey' ? half * .35 : R * .85) : 0;
    const baseY = sr ? wy + R * .2 : id === 'osprey' ? fy + R * .7 : finBaseY;
    const hh = id === 'osprey' ? R * 1.5 : twinTail && fighter ? tailHeight * .88 : tailHeight;
    const rootZ = sr ? L * .20 : finBaseZ;
    const ch = sr ? L * .15 : id === 'osprey' ? L * .15 : finChord;
    const V = {
      at(u, c) {
        const sweep = ch * (concorde ? .95 : fighter ? .72 : .82);
        const y = baseY + Math.cos(cant) * hh * u;
        const x = baseX + (twinTail ? s * Math.sin(cant) * hh * u : 0);
        return [x, y, rootZ + sweep * u + c * ch * lerp(1, fighter ? .40 : .36, u)];
      },
      normal() { return [Math.cos(cant), twinTail ? -s * Math.sin(cant) : 0, 0]; },
      chord(u) { return ch * lerp(1, fighter ? .40 : .36, u); },
      thick(u) { return this.chord(u) * .10; }, camber: 0,
    };
    const finColor = fighter || military ? C.col : accent;
    if (!concorde || s === 1) {
      // dorsal fillet
      if (!fighter || !twinTail) {
        const dorsal = {
          at(u, c) {
            const p = V.at(u * .35, c);
            return p;
          },
          normal: V.normal, chord: V.chord, thick: V.thick, camber: 0,
        };
        const D = {
          at(u, c) {
            const a = [baseX, baseY - R * .12, rootZ - ch * .65];
            return [a[0], a[1] + u * hh * .40, lerp(a[2], rootZ + ch * .35, u) + c * ch * .65];
          },
          normal() { return [1, 0, 0]; }, chord() { return ch * .3; }, thick() { return ch * .035; }, camber: 0,
        };
        if (!heli) foil(tail, D, 0, 1, 0, 1, paint, { nu: 1, nc: 2 });
      }
      foil(tail, V, 0, 1, 0, .70, finColor, { nu: seg(3, 1), flat: fighter && !sr });
      const rud = verticalHinge(tail, V, .06, .96, .70, 'rudder');
      foil(rud, V, .06, .96, .715, 1, fighter || military ? C.col : accent, { nu: seg(2, 1) });
      cs.rudders.push(rud);
      if (!cs.rudder) cs.rudder = rud;

      // tail emblem: thin geometric stripes on both sides of the fin
      if (!low) {
        for (const side of [-1, 1]) {
          const emblem = (u0, u1, c0, c1, color) => {
            orientedGrid(tail, 1, 2, (a, b) => surfacePoint(V, lerp(u0, u1, a), lerp(c0, c1, b), side, .018),
              () => V.normal().map((v) => v * side), color);
          };
          emblem(.72, .80, .08, .66, fighter || military ? 0xd8dcdf : 0xf1f3f2);
          emblem(.60, .64, .08, .66, fighter || military ? accent : 0xf1f3f2);
        }
      }
    }

    // horizontal stabilizers
    if (!concorde && !sr && id !== 'eurofighter' && id !== 'phantom') {
      // generated once per side below
    }
  }

  if (tandem) {
    // Preserve rudder animation output without adding a fin to the tandem helicopter.
    const H = {
      at(u,c){return [0,fy+R*1.1+u*R*.8,L*.465+c*R*.3];},
      normal(){return [1,0,0];},chord(){return R*.3;},thick(){return R*.04;},camber:0
    };
    const rud=verticalHinge(tail,H,0,1,.1,'rudder');

    foil(rud,H,0,1,.1,1,paint,{nu:1,nc:1});
    rud.visible=false;
    cs.rudder=rud;cs.rudders.push(rud);
  }

  if (!concorde && !sr && id !== 'eurofighter' && id !== 'phantom') {
    for (const s of [-1, 1]) {
      const hs = tandem || id === 'osprey' ? half * (id === 'osprey' ? .36 : .30) :
        heli ? half * .30 : fighter ? half * .43 : half * .35;
      const root = heli ? R * .12 : R * .18;
      const y = Ttail ? finBaseY + tailHeight * .96 : heli ? sec(.88).cy : fy + R * (fighter ? .02 : .43);
      const z = Ttail ? finBaseZ + finChord * .65 : heli ? sec(.84).z : L * .40;
      const ch = heli ? L * .13 : fighter ? L * .20 : Math.max(R * 1.65, L * .14);
      const HS = {
        at(u, c) {
          const chord = ch * lerp(1, .36, u);
          return [s * lerp(root, hs, u), y + (Ttail ? 0 : u * hs * (fighter ? -.04 : .08)), z + u * hs * (C.sweep < .1 ? .12 : .48) + c * chord];
        },
        normal() { return [0, 1, 0]; }, chord(u) { return ch * lerp(1, .36, u); },
        thick(u) { return this.chord(u) * .09; }, camber: 0,
      };
      foil(tail, HS, 0, 1, 0, .68, wingPaint, { nu: seg(2, 1), flat: fighter });
      const el = horizontalHinge(tail, HS, .04, .98, .68, 'elevator');
      foil(el, HS, .04, .98, .695, 1, wingPaint, { nu: 1, nc: low ? 2 : 3 });
      cs.elevators.push(el);
    }
    if (id === 'md11') {
      // central engine is supported by a short pedestal
      bevelBox(tail, 0, fy + R * .88, L * .43, R * .65, R * .65, L * .15, paint);
    }
  }

  // ---------- helicopters ----------
  if (heli) {
    const mainR = half * (tandem ? .72 : 1.0);
    const mast = (z, extra = 0) => {
      const q = sec(tOfZ(z));
      const top = q.cy + q.up;
      ellipsoid(body, 0, top + R * .08, z + R * .25, R * .62, R * .43 + extra * .20, L * (tandem ? .13 : .20), paint);
      const y = top + R * .65 + extra;
      rod(body, [0, top, z], [0, y, z], R * .14, R * .10, 0x6b747b, { kind: 'metal' });
      rotor(body, [0, y, z], mainR, tandem ? 3 : id === 'ambulance' ? 5 : 4, R * .32, { swept: true, tipColor: 0xf0f0e8 });
      for (const s of [-1, 1]) {
        ellipsoid(body, s * R * .48, top + R * .20, z + R * .1, R * .30, R * .30, R * .85, 0x8b9293);
        rod(body, [s * R * .48, top + R * .20, z - R * .72], [s * R * .48, top + R * .20, z - R * .77], R * .22, R * .22, dark, { kind: 'dark' });
      }
    };
    if (tandem) {
      bevelBox(body, 0, fy + R * 1.05, -L * .30, R * .85, R * .85, L * .15, paint);
      bevelBox(body, 0, fy + R * 1.20, L * .36, R * .95, R * 1.25, L * .17, paint);
      mast(-L * .30, R * .35);
      mast(L * .36, R * .85);
      for (const s of [-1, 1]) ellipsoid(body, s * R * .98, fy - R * .55, 0, R * .38, R * .40, L * .34, paint);
    } else {
      mast(-L * .10);
      const end = sec(.94);
      const tx = R * .32, ty = end.cy + R * .65, tz = end.z;
      rod(tail, [0, ty, tz], [tx, ty, tz], R * .12, R * .10, metal, { kind: 'metal' });
      const trSpin = rotor(tail, [tx, ty, tz], R * 1.15, 4, R * .18, { prop: true });
      // propeller mount aligns shaft to Z; rotate outer mount to align shaft to X
      trSpin.parent.rotation.set(0, 0, -Math.PI / 2);
      // Ensure spinner doesn't dominate the tail rotor.
    }
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      const sw = id === 'valkyrie' ? half * .65 : R * 1.65;
      const stub = {
        at(u, c) { return [s * lerp(R * .7, sw, u), fy - R * .1 - u * R * .12, -L * .08 + c * L * lerp(.16, .10, u)]; },
        normal() { return [0, 1, 0]; }, chord(u) { return L * lerp(.16, .10, u); }, thick() { return R * .18; }, camber: 0,
      };
      foil(w, stub, 0, 1, 0, 1, id === 'ambulance' ? accent : paint, { nu: 1, nc: 3 });
      const navPos = [s * sw, fy - R * .20, -L * .06];
      ellipsoid(w, ...navPos, .12, .09, .16, s < 0 ? 0xff2020 : 0x20ff60, { kind: 'light', steps: 4, n: 6 });
      if (!cs.navAnchors) cs.navAnchors = [];
      cs.navAnchors[s < 0 ? 0 : 1] = { pos: navPos, parent: s < 0 ? 'wingL' : 'wingR' };
      if (id === 'valkyrie') {
        for (const u of [.55, .88]) {
          const x = s * sw * u, y = fy - R * .65, z = -L * .03;
          closedTurn(w, [[z - 1.3, .28], [z - 1.1, .38], [z + 1.1, .38], [z + 1.3, .25]], 0x3e4932, tr(x, y, 0), { n: seg(12, 6) });
          closedTurn(w, [[z - 1.32, .30], [z - 1.30, .30]], dark, tr(x, y, 0), { n: seg(12, 6), kind: 'dark' });
        }
      }
    }
    if (id === 'valkyrie') {
      ellipsoid(nose, 0, fy - R * .85, zN + L * .12 - L * .12, R * .40, R * .32, R * .45, 0x343c30);
      rod(nose, [0, fy - R * 1.05, -L * .48], [0, fy - R * 1.05, -L * .70], R * .09, R * .07, dark, { kind: 'metal' });
    }
    // rescue hoist / sensor turret
    if (id === 'ambulance' || id === 'coastguard') {
      ellipsoid(body, 0, fy - R * 1.02, -L * .31, R * .27, R * .25, R * .28, 0xdfe3e3);
      ellipsoid(body, 0, fy - R * 1.04, -L * .31 - R * .22, R * .13, R * .13, R * .08, 0x172c3a, { kind: 'glass' });
    }
  }

  // ---------- landing gear ----------
  const gearG = group(body, 'landing-gear'); cs.gear = gearG;
  const skids = id === 'ambulance' || id === 'coastguard';
  if (skids) {
    const leg = group(gearG, 'skids');
    for (const s of [-1, 1]) {
      const x = s * R * 1.05;
      rod(leg, [x, .16, -L * .40], [x, .16, L * .16], .09, .09, 0x59636b, { kind: 'metal' });
      rod(leg, [x, .16, -L * .40], [x, .40, -L * .47], .09, .07, 0x59636b, { kind: 'metal' });
      for (const z of [-L * .29, L * .05]) {
        rod(leg, [s * R * .55, fy - R * .70, z], [x, .16, z], .11, .09, 0x737d84, { kind: 'metal' });
      }
    }
    cs.gearLegs.push({ obj: leg, axis: 'x', angle: 0, fixed: true });
  } else {
    const wr = clamp(R * .19, .20, .62);
    const specs = [{ x: 0, z: -L * (fighter ? .32 : .35), main: false, s: 0, axles: 1 }];
    const mainZ = L * (heli ? .02 : .055);
    const mainX = Math.min(half * .30, Math.max(R * 1.05, R * (highWing ? 1.20 : 1.65)));
    for (const s of [-1, 1]) {
      specs.push({ x: s * mainX, z: mainZ, main: true, s, axles: R >= 2.7 ? 2 : 1 });
    }
    if (a380 || C.hump || id === 'an124' || id === 'c5') {
      for (const s of [-1, 1]) specs.push({ x: s * R * .48, z: mainZ + wr * 4.2, main: true, s, axles: 2 });
    } else if (id === 'md11' || id === 'b777' || id === 'b777f') {
      for (const q of specs) if (q.main && (id === 'b777' || id === 'b777f')) q.axles = 3;
    }
    for (const spec of specs) {
      const { x, z, main, s } = spec;
      const radius = main ? wr : wr * .76;
      let topY = fy - R * .65;
      if (main && !highWing && !heli && Math.abs(x) > rootX && wings[s || 1]) {
        const S = wings[s || 1], u = clamp((Math.abs(x) - rootX) / (tipX - rootX), 0, 1);
        topY = S.at(u, .45)[1] - .05;
      }
      if (main && highWing) topY = fy - R * .45;
      const leg = group(gearG, main ? 'main-gear' : 'nose-gear');
      leg.position.set(x, topY, z);
      rod(leg, [x, topY, z], [x, radius, z], radius * .25, radius * .20, 0xc3cbd1, { kind: 'metal' });
      rod(leg, [x, topY, z], [x, lerp(topY, radius, .48), z], radius * .34, radius * .29, paint, { kind: 'detail' });
      if (!low) {
        rod(leg, [x, topY - .05, z + radius * 1.25], [x, radius * 1.5, z], radius * .12, radius * .12, 0xa5afb6, { kind: 'metal' });
        rod(leg, [x, radius * 1.8, z - radius * .1], [x, radius * 1.15, z - radius * .65], radius * .10, radius * .10, metal, { kind: 'metal' });
        rod(leg, [x, radius * 1.15, z - radius * .65], [x, radius, z], radius * .10, radius * .10, metal, { kind: 'metal' });
      }
      const axles = spec.axles;
      if (axles > 1) bevelBox(leg, x, radius, z, radius * .40, radius * .40, radius * 2.3 * (axles - 1) + radius * .5, 0x7d878e, { kind: 'metal' });
      for (let ax = 0; ax < axles; ax++) {
        const zz = z + (ax - (axles - 1) / 2) * radius * 2.15;
        const wheel = group(leg, 'wheels');
        // wheel group is offset from leg origin
        wheel.position.set(0, radius - topY, zz - z);
        rod(leg, [x - radius * .95, radius, zz], [x + radius * .95, radius, zz], radius * .15, radius * .15, metal, { kind: 'metal', n: 6 });
        for (const side of [-1, 1]) {
          const cx = side * radius * .57;
          // tire profile around X; convert Z-axis lathe to X
          const basis = frame([cx, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0]);
          // Check basis determinant: X'=(0,0,-1), Y'=(0,1,0), Z'=(1,0,0).
          const tire = [[-.34, .48], [-.36, .76], [-.27, .94], [-.12, 1], [.12, 1], [.27, .94], [.36, .76], [.34, .48], [-.34, .48]]
            .map(([a, b]) => [a * radius, b * radius]);
          turned(wheel, low ? tire.filter((_, i) => [0, 2, 4, 6, 7, 8].includes(i)) : tire, rubber, basis, { local: true, closed: true, kind: 'dark', n: seg(16, 8) });
          const hub = frame([cx + side * radius * .35, 0, 0], [0, 0, -1], [0, 1, 0], [1, 0, 0]);
          closedTurn(wheel, [[-.025 * radius, radius * .50], [.025 * radius, radius * .50]], 0xb5bec5, hub, { local: true, kind: 'metal', n: seg(12, 6) });
          if (!low) {
            closedTurn(wheel, [[side * radius * .02 - .02, radius * .18], [side * radius * .02 + .02, radius * .18]], 0x65707a, hub, { local: true, kind: 'metal', n: 8 });
          }
        }
        wheels.push(wheel);
      }
      cs.gearLegs.push({ obj: leg, axis: main ? 'z' : 'x', angle: main ? -s * 1.48 : -1.48 });

      // gear doors, hinged along their outer edge
      const doorSide = main ? s : 1;
      const doorList = main ? [doorSide] : [-1, 1];
      for (const ds of doorList) {
        const door = group(body, 'gear-door');
        const dx = x + ds * radius * 1.35;
        const dy = topY + .02;
        door.position.set(dx, dy, z);
        const dh = Math.min(topY - radius * .65, R * (fighter ? .45 : .70));
        bevelBox(door, dx, dy - dh / 2, z, Math.max(.045, R * .035), dh, radius * (axles > 1 ? 4.6 : 3.0), paint);
        cs.gearDoors.push({ obj: door, angle: -ds * Math.PI / 2 });
      }
    }
  }
  if (highWing && !heli && !['titan', 'osprey'].includes(id)) {
    for (const s of [-1, 1]) ellipsoid(body, s * R * .92, fy - R * .58, L * .06, R * .30, R * .40, L * .16, paint);
  }

  // ---------- antennas, beacons and small fittings ----------
  if (!low || heli || fighter) {
    const antenna = (t, bottom = false) => {
      const q = sec(t), y = bottom ? q.cy - q.down : q.cy + q.up;
      const h = Math.max(.18, R * .25) * (bottom ? -.8 : 1);
      const A = {
        at(u, c) { return [0, y + h * u, q.z + u * R * .18 + c * R * lerp(.32, .12, u)]; },
        normal() { return [1, 0, 0]; }, chord() { return R * .25; }, thick() { return Math.max(.035, R * .045); }, camber: 0,
      };
      // ensure outward orientation through closed-volume correction
      foil(body, A, 0, 1, 0, 1, fighter ? C.col : 0xdfe3e5, { nu: 1, nc: 1 });
    };
    antenna(.34); antenna(.62); antenna(.30, true);
  }
  for (const bottom of [false, true]) {
    const q = sec(.48);
    ellipsoid(body, 0, bottom ? q.cy - q.down - .04 : q.cy + q.up + .04, q.z, .10 + R * .025, .09, .13 + R * .025, 0xff3020, { kind: 'light', steps: 4, n: 6 });
  }
  {
    const q = sec(.995);
    ellipsoid(tail, 0, q.cy, q.z, Math.max(.06, R * .06), Math.max(.06, R * .06), .12, 0xffffff, { kind: 'light', steps: 4, n: 6 });
    if (!fighter && !heli) {
      // APU exhaust
      closedTurn(tail, [[q.z - .08, R * .07], [q.z + .015, R * .07]], dark, tr(0, q.cy, 0), { kind: 'dark', n: 8 });
    }
  }
  if (!low && !fighter) {
    for (const s of [-1, 1]) {
      const p = fp(noseEnd * .72, s * 1.85);
      rod(nose, p, [p[0] + s * R * .20, p[1], p[2] - R * .35], .025, .018, metal, { n: 5, kind: 'metal' });
    }
  }

  // Helicopters and propeller aircraft still expose animated reverser/control groups.
  if (!cs.reversers.length) {
    for (const s of [-1, 1]) {
      const t = heli ? .40 : .40, q = sec(t);
      const cowl = group(body, 'reverse-panel');
      cowl.position.set(s * q.rx, q.cy, q.z);
      bevelBox(cowl, s * (q.rx + .015), q.cy, q.z, .07, R * .38, R * .85, fighter ? C.col : 0xaab3ba);
      const vent = group(body, 'reverse-panel-vent');
      bevelBox(vent, s * (q.rx + .025), q.cy, q.z - R * .55, .08, R * .30, R * .38, dark);
      vent.visible = false;
      cs.reversers.push({ cowl, vent, z0: 0, slide: R * .55 });
    }
  }
  if (heli) {
    // Keep compatible control arrays; helicopter cyclic surfaces are represented by its tail controls.
    for (const s of [-1, 1]) {
      const w = s < 0 ? wingL : wingR;
      const f = group(w, 'unused-flap'); f.visible = false; cs.flaps.push(f);
      const sp = group(w, 'unused-spoiler'); sp.visible = false; cs.spoilers.push(sp);
    }
  }

  // Finalize merged geometry: one draw call per moving assembly and material.
  for (const [parent, pb] of buckets) {
    for (const kind in pb) {
      const b = pb[kind]; if (!b.p.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      if (kind === 'skin') geo.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      else geo.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
      geo.setIndex(b.i);
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, kind === 'skin' ? skin : M[kind]);
      mesh.name = parent.name + '-' + kind;
      parent.add(mesh);
    }
  }

  let radius, gear = 1.6;
  if (C0.L != null) radius = heli ? Math.max(6, L * .55) : Math.max(5, Math.min(18, half * .75));
  else {
    radius = { shuttle: 5.5, viper: 5, titan: 8, valkyrie: 6, rescue: 6.5, phantom: 5.5, b737: 11, a380: 17 }[id] || 5;
    if (id === 'viper' || id === 'phantom') gear = 1.3;
  }
  cs.anim = { flap: 0, spoil: 0, rud: 0, ail: 0, ele: 0, rev: 0, gear: 1, wheel: 0 };
  g.userData = { parts, flames, radius, gear, flameMat: M.flame, gearG, wheels, nacelles,
    dims: { L, R, span: half, fy, chord: rootChord }, ctrl: cs, hardSurface: true, hsLow: !!low, hsId: id, fans };
  if (rotors.length) g.userData.rotors = rotors;
  if (cs.tilts.length && (id === 'osprey' || id === 'titan' || id === 'rescue')) {
    // Initial pose is vertical lift, as on the ground.
  }
  return g;
}

// Distant aircraft use a single merged mesh per material.
function hsCollapse(g) {
  g.updateMatrixWorld(true);
  const buckets = new Map();
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const cs = g.userData.ctrl;
  cs.gear.visible = false;
  g.traverse((o) => {
    if (!o.isMesh || g.userData.flames.includes(o)) return;
    let visible = true;
    for (let p = o; p; p = p.parent) { if (!p.visible) { visible = false; break; } if (p === g) break; }
    if (!visible) return;
    const mat = o.material;
    if (!buckets.has(mat)) buckets.set(mat, []);
    buckets.get(mat).push(o);
  });
  const merged = [];
  for (const [mat, meshes] of buckets) {
    const skin = mat.map != null;
    const p = [], n = [], c = [], uv = [], idx = [];
    for (const o of meshes) {
      const geo = o.geometry, base = p.length / 3;
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      const nm = new THREE.Matrix3().getNormalMatrix(m);
      const v = new THREE.Vector3();
      const pos = geo.attributes.position, nor = geo.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m); p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); n.push(v.x, v.y, v.z);
        if (skin) uv.push(geo.attributes.uv.getX(i), geo.attributes.uv.getY(i));
        else c.push(geo.attributes.color.getX(i), geo.attributes.color.getY(i), geo.attributes.color.getZ(i));
      }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) idx.push(base + geo.index.getX(i));
      else for (let i = 0; i < pos.count; i++) idx.push(base + i);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    if (skin) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    else geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    geo.setIndex(idx); geo.computeBoundingSphere(); geo.computeBoundingBox();
    merged.push(new THREE.Mesh(geo, mat));
  }
  const oldGeos = new Set();
  g.traverse((o) => { if (o.isMesh) oldGeos.add(o.geometry); });
  g.clear();
  for (const m of merged) g.add(m);
  const sharedFlame = hsMaterials().flameGeo;
  for (const geo of oldGeos) if (geo !== sharedFlame) geo.dispose();
  g.userData = { radius: g.userData.radius, gear: g.userData.gear, dims: g.userData.dims,
    hardSurface: true, hsLow: true, hsId: g.userData.hsId, flames: [], parts: { body: g } };
  return g;
}

function hsClone(src) {
  const map = new Map();
  function copy(o) {
    const n = o.isMesh ? new THREE.Mesh(o.geometry, o.material) : new THREE.Group();
    n.name = o.name;
    n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale);
    n.visible = o.visible;
    map.set(o, n);
    for (const c of o.children) n.add(copy(c));
    return n;
  }
  const root = copy(src);
  const seen = new Map();
  function data(v) {
    if (v === null || typeof v !== 'object') return v;
    if (map.has(v)) return map.get(v);
    if (v.isMaterial || v.isTexture || v.isBufferGeometry || v.isObject3D) return v;
    if (seen.has(v)) return seen.get(v);
    const out = Array.isArray(v) ? [] : {};
    seen.set(v, out);
    for (const k of Object.keys(v)) out[k] = data(v[k]);
    return out;
  }
  root.userData = data(src.userData);
  return root;
}

function hsGetCraft(idx, tint, low = false) {
  const C = CRAFTS[idx] || CRAFTS[0];
  const key = C.id + ':' + (tint == null ? 'default' : tint) + ':' + (low ? 'low' : 'high');
  let template = HS_CACHE.get(key);
  if (!template) {
    template = hsBuild(C, tint, low);
    if (low) template = hsCollapse(template);
    HS_CACHE.set(key, template);
  }
  return hsClone(template);
}
buildCraft = function (idx, tint) { return hsGetCraft(idx, tint, false); };

function hsAnimateControls(p, dt) {
  const ud = p.model.userData, cs = ud.ctrl, a = cs.anim;
  const retract = 1 - a.gear;
  cs.gear.scale.set(1, 1, 1);
  cs.gear.rotation.set(0, 0, 0);
  cs.gear.position.set(0, 0, 0);
  for (const leg of cs.gearLegs) {
    if (leg.fixed) continue;
    leg.obj.rotation.set(0, 0, 0);
    leg.obj.rotation[leg.axis] = leg.angle * retract;
    const shrink = 1 - .65 * hsSm(.55, 1, retract);
    leg.obj.scale.setScalar(shrink);
  }
  for (const d of cs.gearDoors) d.obj.rotation.z = d.angle * hsSm(.65, 1, retract);
  for (const r of cs.rudders) if (r !== cs.rudder) r.rotation.y = cs.rudder.rotation.y;
  const thr = ((p.n1 || 0) + (p.n1b || 0)) / 2;
  const running = p.alive && (p.sys.eng1 || p.sys.eng2);
  if (running) for (const f of ud.fans) f.rotation.y += dt * (4 + thr * 32);
  for (const tilt of cs.tilts) {
    const target = p.onGround ? 0 : -hsSm(15, 48, p.vel.length()) * Math.PI / 2;
    tilt.rotation.x += (target - tilt.rotation.x) * Math.min(1, dt * 1.5);
  }
  if (ud.nav) {
    // Player navigation lights are parented to the wing tips; retain their existing switch behavior.
  }
}

function hsSetAirlinerLOD(a) {
  const p = G_.players[0];
  if (!p) return;
  const dist = p.pos.distanceTo(a.pos);
  const low = a.model.userData.hsLow;
  let wantLow = low;
  if (low && dist < 240) wantLow = false;
  else if (!low && dist > 300) wantLow = true;
  if (wantLow !== low) {
    const next = hsGetCraft(CRAFTS.indexOf(a.C), a.tint, wantLow);
    if (!wantLow) { next.userData.gearG.visible = false; }
    a.mesh.remove(a.model); a.mesh.add(next); a.model = next;
  }
}

// Hidden diagnostic renderer used to inspect the generated fleet.
function hsShowcase(ids, width = 1600, height = 1000) {
  ids = ids || ['a380', 'b737', 'concorde', 'f22'];
  const rr = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
  rr.setPixelRatio(1); rr.setSize(width, height);
  rr.outputColorSpace = THREE.SRGBColorSpace;
  const cols = ids.length === 1 ? 1 : 2, rows = Math.ceil(ids.length / cols);
  const out = document.createElement('canvas'); out.width = width; out.height = height;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#172635'; ctx.fillRect(0, 0, width, height);
  const sc = new THREE.Scene();
  sc.background = new THREE.Color(0xb7d9ef);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x59616a, 1.25));
  const sunL = new THREE.DirectionalLight(0xfff4dc, 2.1); sunL.position.set(-5, 10, -7); sc.add(sunL);
  const fill = new THREE.DirectionalLight(0xdcecff, .8); fill.position.set(7, 4, 5); sc.add(fill);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: 0x8797a2, roughness: .9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.03;
  const cw = Math.floor(width / cols), ch = Math.floor(height / rows);
  rr.setScissorTest(true);
  ids.forEach((id, i) => {
    const idx = typeof id === 'number' ? id : CRAFTS.findIndex((c) => c.id === id);
    if (idx < 0) return;
    const m = buildCraft(idx); sc.add(m);
    const bb = new THREE.Box3().setFromObject(m), center = bb.getCenter(new THREE.Vector3());
    const size = bb.getSize(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(30, cw / ch, .1, 2000);
    const dir = new THREE.Vector3(1.0, .48, -1.15).normalize();
    let near = 1, far = 1000;
    const pts = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) pts.push(new THREE.Vector3(x, y, z));
    // Fit the actual geometry rather than leaving excessive empty space.
    const samples = [];
    m.updateMatrixWorld(true);
    m.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      const attr = o.geometry.attributes.position;
      const step = Math.max(1, Math.floor(attr.count / 250));
      for (let k = 0; k < attr.count; k += step) samples.push(new THREE.Vector3().fromBufferAttribute(attr, k).applyMatrix4(o.matrixWorld));
    });
    const fitPoints = samples.length ? samples : pts;
    for (let it = 0; it < 18; it++) {
      const dist = (near + far) / 2;
      cam.position.copy(center).addScaledVector(dir, dist); cam.lookAt(center);
      cam.updateMatrixWorld(true);
      let fits = true;
      for (const pt of fitPoints) {
        const q = pt.clone().project(cam);
        if (Math.abs(q.x) > .90 || q.y > .86 || q.y < -.70) { fits = false; break; }
      }
      if (fits) far = dist; else near = dist;
    }
    cam.position.copy(center).addScaledVector(dir, far); cam.lookAt(center);
    const x = (i % cols) * cw, y = (rows - 1 - Math.floor(i / cols)) * ch;
    rr.setViewport(x, y, cw, ch); rr.setScissor(x, y, cw, ch);
    rr.render(sc, cam);
    sc.remove(m);
  });
  ctx.drawImage(rr.domElement, 0, 0);
  ctx.font = 'bold 25px Arial, sans-serif'; ctx.textBaseline = 'middle';
  ids.forEach((id, i) => {
    const C = typeof id === 'number' ? CRAFTS[id] : CRAFTS.find((c) => c.id === id);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
    ctx.fillStyle = 'rgba(15,28,40,.78)'; ctx.fillRect(x, y + ch - 43, cw, 43);
    ctx.fillStyle = '#ffffff'; ctx.fillText(C ? C.en.toUpperCase() : String(id), x + 18, y + ch - 21);
  });
  floor.geometry.dispose(); floor.material.dispose();
  rr.dispose(); rr.forceContextLoss();
  return out.toDataURL('image/png');
}
