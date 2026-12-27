
'use strict';
// ===================== CORE: constants, crafts, state, audio =====================
const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove('hidden');
const hide = (id) => $(id).classList.add('hidden');
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

const HALF = 1e9;          // infinite open world (no perimeter walls)
const AIRSPACE = 1e7;
const WALL_H = 160;        // perimeter wall height
const CEIL_Y = 11000;        // soft altitude ceiling
const G = 9.81;
const PCOLS = [0x2f8fff, 0xff4b3e, 0x3ccf6a, 0xffa726];
const PNAMES = ['P1', 'P2', 'P3', 'P4'];

const CRAFTS = [
  { id: 'shuttle', em: '', en: 'Sky Shuttle', mass: 1.0, acc: 17, vmax: 62, turn: 1.5, hull: 100, armor: 1.0, pax: 12, lift: 1.0, desc: 'Balanced, great for passengers' },
  { id: 'viper', em: '', en: 'Viper Interceptor', mass: 0.7, acc: 26, vmax: 92, turn: 2.2, hull: 70, armor: 0.75, pax: 2, lift: 1.15, desc: 'Fast & agile, light hull' },
  { id: 'titan', em: '', en: 'Titan Heavy Transport', mass: 2.4, acc: 11, vmax: 46, turn: 0.95, hull: 190, armor: 1.7, pax: 24, lift: 0.85, desc: 'Heavy armor, 24 passengers, big inertia' },
  { id: 'valkyrie', em: '', en: 'Valkyrie Gunship', mass: 1.4, acc: 16, vmax: 66, turn: 1.4, hull: 150, armor: 1.35, pax: 6, lift: 1.0, desc: 'Strong weapons & armor' },
  { id: 'rescue', em: '', en: 'Rescue VTOL', mass: 0.95, acc: 15, vmax: 55, turn: 1.6, hull: 110, armor: 1.1, pax: 10, lift: 1.25, desc: 'Easy stable flight & soft landing' },
  { id: 'phantom', em: '', en: 'Phantom Stealth', mass: 0.8, acc: 28, vmax: 86, turn: 1.9, hull: 85, armor: 0.85, pax: 4, lift: 1.1, desc: 'Sleek, high thrust' },
  { id: 'b737', em: '', en: 'B737 Airliner', mass: 2.0, acc: 12, vmax: 78, turn: 1.0, hull: 170, armor: 1.4, pax: 160, lift: 1.0, desc: 'Twin-engine narrowbody passenger jet, 160 PAX' },
  { id: 'a380', em: '', en: 'A380 Jumbo', mass: 3.2, acc: 10, vmax: 74, turn: 0.8, hull: 240, armor: 1.9, pax: 320, lift: 0.95, desc: 'Four-engine widebody jumbo, 320 PAX, heavy inertia' },
];
const MODES = [
  { id: 'pax', em: '', en: 'Passenger Transport' },
  { id: 'combat', em: '', en: 'Combat' },
  { id: 'all', em: '', en: 'All-in-One' },
];
const PADS = [
  { id: 'alpha', en: 'Alpha', x: 760, z: 520, col: 0x2fe07a },
  { id: 'bravo', en: 'Bravo', x: 3600, z: 230, col: 0x33b5ff },
  { id: 'charlie', en: 'Charlie', x: 230, z: -3600, col: 0xffc23a },
  { id: 'delta', en: 'Delta', x: -3600, z: 230, col: 0xff6bd6 },
];
const PAD_R = 70;

const S = { craft: 0, mode: 'pax', stab: true, start: 'ready' };
try { const o = JSON.parse(localStorage.getItem('realcraft_s') || 'null'); if (o) { if (o.craft >= 0 && o.craft < CRAFTS.length) S.craft = o.craft; if (MODES.some((m) => m.id === o.mode)) S.mode = o.mode; if (typeof o.stab === 'boolean') S.stab = o.stab; if (o.start === 'cold' || o.start === 'ready') S.start = o.start; } } catch (e) {}
function saveS() { try { localStorage.setItem('realcraft_s', JSON.stringify(S)); } catch (e) {} }

const G_ = { running: false, paused: false, split: false, online: false, players: [], remotes: {}, enemies: [], debris: [], shots: [], missiles: [], parts: [], fx: [], time: 0, tutorial: false, shake: [0, 0], mode: 'pax', delivered: 0, coins: 0, stars: 0, kills: 0, crashes: 0 };

// ---------------- audio (WebAudio synth) ----------------
const AU = { ctx: null, master: null, eng: [] };
function audioInit() {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    AU.ctx = new C(); AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.5; AU.master.connect(AU.ctx.destination);
  } catch (e) { AU.ctx = null; }
}
function noiseBuf(dur) { const c = AU.ctx, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return b; }
function sndNoise(dur, f0, f1, vol, type) {
  if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime;
  const s = c.createBufferSource(); s.buffer = noiseBuf(dur);
  const fl = c.createBiquadFilter(); fl.type = type || 'bandpass'; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t); s.stop(t + dur + 0.02);
}
function sndTone(f0, f1, dur, vol, type, delay) {
  if (!AU.ctx) return; const c = AU.ctx, t = c.currentTime + (delay || 0);
  const o = c.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + 0.02);
}
const SND = {
  scrape() { sndNoise(0.35, 3200, 1400, 0.35); sndTone(900, 500, 0.2, 0.08, 'sawtooth'); },
  crunch() { sndNoise(0.6, 900, 120, 0.7, 'lowpass'); sndTone(140, 50, 0.45, 0.35, 'square'); },
  boom() { sndNoise(1.6, 500, 40, 1.0, 'lowpass'); sndTone(90, 25, 1.2, 0.6, 'sine'); sndNoise(0.5, 4000, 800, 0.3); },
  laser() { sndTone(1400, 300, 0.12, 0.12, 'sawtooth'); },
  elaser() { sndTone(700, 200, 0.12, 0.06, 'square'); },
  missile() { sndNoise(0.7, 600, 2500, 0.25); sndTone(200, 600, 0.5, 0.08, 'sawtooth'); },
  hit() { sndNoise(0.2, 2000, 500, 0.3); },
  ok() { sndTone(660, 660, 0.12, 0.15, 'triangle'); sndTone(880, 880, 0.12, 0.15, 'triangle', 0.12); sndTone(1320, 1320, 0.2, 0.15, 'triangle', 0.24); },
  bump() { sndTone(120, 60, 0.18, 0.25, 'sine'); },
  warn() { sndTone(1000, 1000, 0.08, 0.08, 'square'); },
};
function engineSound(i, level, speed) {
  if (!AU.ctx) return;
  if (!AU.eng[i]) {
    const c = AU.ctx; const o = c.createOscillator(); o.type = 'sawtooth'; const o2 = c.createOscillator(); o2.type = 'triangle';
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500;
    const g = c.createGain(); g.gain.value = 0;
    o.connect(fl); o2.connect(fl); fl.connect(g); g.connect(AU.master); o.start(); o2.start();
    AU.eng[i] = { o, o2, g, fl };
  }
  const e = AU.eng[i]; const t = AU.ctx.currentTime;
  const f = 55 + level * 70 + Math.min(speed, 100) * 0.9;
  e.o.frequency.setTargetAtTime(f, t, 0.08); e.o2.frequency.setTargetAtTime(f * 2.01, t, 0.08);
  e.g.gain.setTargetAtTime(G_.running && !G_.paused ? 0.035 + level * 0.06 + Math.min(speed, 80) * 0.0006 : 0, t, 0.1);
}
