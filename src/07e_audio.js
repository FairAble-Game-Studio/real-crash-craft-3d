
// ===================== COCKPIT AUDIO & WARNING SOUNDS (100% offline WebAudio synth) =====================
// Layered engine (turbine whine + exhaust roar), runway tire rumble + seam thumps, touchdown screech,
// thrust reverser roar, stall horn, GPWS "whoop whoop", overspeed clacker. No external files.
const CA = { ready: false, muted: false, noise: null, eng: null, roll: null, rev: null, warn: { stall: false, gpws: '', over: false }, t: {}, seam: 0, wasGround: true, lastLandT: -1, voice: {} };
try { CA.muted = localStorage.getItem('realcraft_mute') === '1'; } catch (e) {}
function caNoise() {
  const c = AU.ctx; if (CA.noise) return CA.noise;
  const n = Math.floor(c.sampleRate * 2), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = w * 0.6 + last * 2.2; }
  CA.noise = b; return b;
}
function caLoop(filterType, freq, q) {
  const c = AU.ctx, s = c.createBufferSource(); s.buffer = caNoise(); s.loop = true;
  const f = c.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; if (q) f.Q.value = q;
  const g = c.createGain(); g.gain.value = 0;
  s.connect(f); f.connect(g); g.connect(AU.master); s.start();
  return { s, f, g };
}
function cockpitAudioInit() {
  try {
    audioInit();
    if (!AU.ctx || CA.ready) return;
    const c = AU.ctx;
    // engine: turbine whine (two high tones) + exhaust roar (low-passed noise) + rumble
    const whine = c.createOscillator(); whine.type = 'sawtooth';
    const whine2 = c.createOscillator(); whine2.type = 'sine';
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 1800; wf.Q.value = 1.2;
    const wg = c.createGain(); wg.gain.value = 0;
    whine.connect(wf); whine2.connect(wf); wf.connect(wg); wg.connect(AU.master); whine.start(); whine2.start();
    const roar = caLoop('lowpass', 300);
    const rumble = c.createOscillator(); rumble.type = 'triangle'; const rg = c.createGain(); rg.gain.value = 0;
    rumble.connect(rg); rg.connect(AU.master); rumble.start();
    CA.eng = { whine, whine2, wf, wg, roar, rumble, rg };
    CA.roll = caLoop('lowpass', 220);
    CA.rev = caLoop('bandpass', 900, 0.7);
    CA.ready = true;
    cockpitAudioApplyMute();
  } catch (e) { CA.ready = false; }
}
function cockpitAudioApplyMute() {
  try { if (AU.master) AU.master.gain.setTargetAtTime(CA.muted ? 0 : 0.5, AU.ctx.currentTime, 0.02); } catch (e) {}
  document.querySelectorAll('[data-k="sndb"]').forEach((b) => { b.textContent = CA.muted ? 'SOUND: OFF' : 'SOUND: ON'; });
}
function cockpitAudioToggleMute() { CA.muted = !CA.muted; try { localStorage.setItem('realcraft_mute', CA.muted ? '1' : '0'); } catch (e) {} cockpitAudioInit(); cockpitAudioApplyMute(); }
function caBurst(dur, f0, f1, vol, type, delay) { try { if (AU.ctx && !CA.muted) sndNoise(dur, f0, f1, vol, type); } catch (e) {} }
function caTone(f0, f1, dur, vol, type, delay) { try { if (AU.ctx && !CA.muted) sndTone(f0, f1, dur, vol, type, delay); } catch (e) {} }
function caSpeak(text) {
  try {
    if (CA.muted || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const now = performance.now(); if (CA.voice[text] && now - CA.voice[text] < 4000) return; CA.voice[text] = now;
    const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 1.15; u.volume = 0.9;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}
function caTouchdown(vImpact) {
  // tire screech + heavy gear thump
  caBurst(0.55, 3800, 1600, 0.35, 'bandpass');
  caTone(95, 38, 0.35, 0.55, 'sine');
  caBurst(0.3, 500, 90, 0.45, 'lowpass');
  if (vImpact > 6) caTone(70, 30, 0.5, 0.5, 'triangle');
}
function cockpitAudioUpdate(dt) {
  try {
    if (!AU.ctx) return;
    if (!CA.ready) cockpitAudioInit();
    if (!CA.ready) return;
    const c = AU.ctx, t = c.currentTime;
    const p = G_.players[0];
    const active = !!(p && G_.running && !G_.paused);
    const s = p ? p.sys : null;
    // ---- engine
    const e = CA.eng;
    let n1 = 0, running = 0;
    if (active && p.alive) {
      const a = s.eng1 && s.batt ? p.n1 : 0, b = s.eng2 && s.batt ? p.n1b : 0;
      running = (s.eng1 && s.batt ? 1 : 0) + (s.eng2 && s.batt ? 1 : 0);
      n1 = running ? (a + b) / running : 0;
    }
    const prop = p && (p.C.eng === 'prop2' || p.C.eng === 'rotor' || p.C.eng === 'tandem');
    const ab = active && s.ab && n1 > 0.5 ? 1 : 0;
    const whineF = (prop ? 180 : 700) + n1 * (prop ? 420 : 2600) + ab * 300;
    e.whine.frequency.setTargetAtTime(whineF, t, 0.12); e.whine2.frequency.setTargetAtTime(whineF * 1.5, t, 0.12);
    e.wf.frequency.setTargetAtTime(whineF, t, 0.12);
    e.wg.gain.setTargetAtTime(running ? (prop ? 0.012 : 0.006 + n1 * 0.022) : 0, t, 0.15);
    e.roar.f.frequency.setTargetAtTime(160 + n1 * 520 + ab * 400, t, 0.15);
    e.roar.g.gain.setTargetAtTime(running ? 0.05 + Math.pow(n1, 1.6) * 0.42 + ab * 0.2 + running * 0.01 : 0, t, 0.15);
    e.rumble.frequency.setTargetAtTime(28 + n1 * 50, t, 0.15);
    e.rg.gain.setTargetAtTime(running ? 0.03 + n1 * 0.12 : 0, t, 0.15);
    // ---- runway roll rumble + seam thumps
    const gs = p ? Math.hypot(p.vel.x, p.vel.z) : 0;
    const rolling = active && p.alive && p.onGround && gs > 0.6;
    CA.roll.g.gain.setTargetAtTime(rolling ? Math.min(0.32, 0.03 + gs * 0.006) : 0, t, 0.08);
    CA.roll.f.frequency.setTargetAtTime(140 + Math.min(gs, 80) * 4, t, 0.1);
    if (rolling) {
      CA.seam += gs * dt;
      if (CA.seam > 30) { CA.seam -= 30; const v = Math.min(0.35, 0.06 + gs * 0.004); caBurst(0.09, 260, 70, v, 'lowpass'); caTone(80, 45, 0.08, v * 0.8, 'sine'); }
    }
    // ---- thrust reverser
    const revOn = active && p.alive && s.rev && p.onGround && (gs > 1 || p.throttle > 0.1);
    CA.rev.g.gain.setTargetAtTime(revOn ? 0.22 + n1 * 0.25 : 0, t, 0.12);
    CA.rev.f.frequency.setTargetAtTime(700 + n1 * 900, t, 0.12);
    // ---- touchdown
    if (p) {
      if (p.lastLand && p.lastLand.t !== CA.lastLandT) { CA.lastLandT = p.lastLand.t; if (active && p.wasAir === false) caTouchdown(p.lastLand.v || 0); }
      CA.wasGround = p.onGround;
    }
    // ---- warnings
    let stall = false, gpws = '', over = false;
    if (active && p.alive && !p.onGround && p.wasAir) {
      const C = p.C, spd = p.vel.length();
      const stallSpd = 19 / Math.sqrt(C.lift) * (1 - 0.12 * s.flaps);
      stall = !!p.stall || (spd < stallSpd * 1.02 && spd > 0.5);
      const vmax = C.vmax * (s.ab ? 1.25 : 1);
      over = spd > vmax * 0.92;
      const sink = -p.vel.y, alt = p.pos.y;
      if (alt < 300 && sink > 9) gpws = 'PULL UP';
      else if (alt < 150 && sink > 5) gpws = 'PULL UP';
      else if (!s.gear && alt < 120 && p.vel.y < 1 && spd > 10) gpws = 'TERRAIN';
      else if (alt < 60 && sink > 3) gpws = 'PULL UP';
    }
    if (p) { p.gpws = gpws; p.overspeed = over; if (stall && !p.onGround) p.stall = true; }
    const W = CA.warn;
    // stall horn: rapid pulsing horn + stick shaker buzz
    if (stall) {
      CA.t.stall = (CA.t.stall || 0) - dt;
      if (CA.t.stall <= 0) { CA.t.stall = 0.16; caTone(1250, 1250, 0.09, 0.16, 'square'); caTone(90, 70, 0.1, 0.25, 'sawtooth'); }
      if (!W.stall) caSpeak('STALL');
    }
    W.stall = stall;
    // GPWS whoop whoop
    if (gpws) {
      CA.t.gpws = (CA.t.gpws || 0) - dt;
      if (CA.t.gpws <= 0) {
        CA.t.gpws = 1.25;
        caTone(700, 1500, 0.32, 0.22, 'sine'); caTone(700, 1500, 0.32, 0.22, 'sine', 0.42);
        caSpeak(gpws);
      }
    } else CA.t.gpws = 0;
    W.gpws = gpws;
    // overspeed clacker
    if (over) {
      CA.t.over = (CA.t.over || 0) - dt;
      if (CA.t.over <= 0) { CA.t.over = 0.07; caBurst(0.035, 2500, 1800, 0.3, 'bandpass'); caTone(1800, 900, 0.03, 0.08, 'square'); }
    }
    W.over = over;
  } catch (e) { /* audio must never break the game */ }
}
