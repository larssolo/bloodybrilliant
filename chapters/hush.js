/*
 * Bloody Brilliant · chapter module: THE HUSH
 * ---------------------------------------------------------------------------
 * A walk through a winter wood that is shy. Scrolling carries you sideways through it, from dusk
 * through the night to dawn: far peaks, a long breathing ridge, the trees and the snowdrifts all
 * pass at their own speed. But while you move, sweep the cursor, tap or tilt the phone, the wood
 * looks empty: only ear tips above a snowdrift. Stop anywhere and hold still, and whoever lives
 * there dares to come out: the snow stops in mid-air, lights rise, an owl wakes and a hare; further
 * in a fox and a deer at a pond; at the end the troll with a lantern, a moose with flowers in its
 * antlers, the northern lights, and the ridge opens its eyes, because it was a sleeping giant.
 * Move, and everything bolts. Move slowly, and you can walk right up to them.
 *
 * No text is ever drawn (see CLAUDE.md).
 *
 * This file is self-contained on purpose: it does not touch index.html, so it can be built
 * alongside other work on the engine. chapters/lab.html runs it on its own.
 *
 * Contract
 *   BB_CHAPTERS.hush.create(env) -> { draw(g, st), down(x, y), dispose() }
 *   env  { seed, reduce, audio() -> { ac, out } | null, troll(g, x, y, r, t, o) | null }
 *        troll takes the same options as trollFig in index.html (lx, ly, bl, jump, rot, wave).
 *   st   { W, H, t, dt, q, A, px, py, sv, tx, ty }
 *        W, H    stage size in CSS px (g is already scaled for the device pixel ratio)
 *        t, dt   seconds
 *        q       0..1 progress through the chapter (scroll-driven)
 *        A       0..1 opacity of the chapter (cross-fade)
 *        px, py  pointer in CSS px; px < -999 when there is none (touch)
 *        sv      scroll speed in chapters per second (pass 0 while PLAY runs, so autoplay is calm)
 *        tx, ty  device tilt, -1..1 (0 on desktop)
 *        calm    optional: force the seconds of stillness (lab and tests only)
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const css = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : clamp(a, 0, 1)).toFixed(3) + ')';
  const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // the site palette, plus three-key colours: dusk -> night -> first light
  const CREAM = hex('#f4eedd'), INK = hex('#1c2333'), ORANGE = hex('#ee5a2c'), PINK = hex('#f2a6b8'), PINKD = hex('#e0708c');
  const YEL = hex('#f6c333'), TEAL = hex('#47c2b1'), LAV = hex('#a99be0'), WHITE = hex('#fdfaff'), SHADE = hex('#d9d6f2');
  const FOXW = hex('#fff6ea'), FOXD = hex('#4a2a33'), FAWN = hex('#dba77f'), FAWND = hex('#8a5a3c');
  const OWL = hex('#8d86c9'), OWLL = hex('#dcd6f4'), MOOSE = hex('#8a5a3c'), MOOSED = hex('#4d2f28');
  const K = (a, b, c) => [hex(a), hex(b), hex(c)];
  const SKY_T = K('#453c8c', '#0a0e30', '#86aee6'), SKY_B = K('#f2a593', '#283079', '#fcd6b4');
  const GIANT = K('#9388d2', '#3a4398', '#d6b3de'), GIANT_S = K('#c4bcec', '#6772c4', '#f4dcea');
  const MID = K('#cbc4ef', '#6c77c8', '#f6dfe9'), SHORE = K('#dcd7f6', '#8b97dc', '#fbeef0'), NEAR = K('#eeeafc', '#a9b4ec', '#fffaf5');
  const BIRCH = K('#fbf3ee', '#d3d9fb', '#ffffff'), PINE = K('#3f6f73', '#183a5e', '#5d9a8a');
  const PEAKS = [K('#a99be0', '#4a4fa6', '#c9b3e8'), K('#6fb6b6', '#2c5a8c', '#a8d8cf'), K('#e59aa9', '#5a4a9a', '#f3b9b2'), K('#e8c170', '#4a59a8', '#f6d99a')];
  const POND = K('#8f8fd6', '#141a52', '#a9c8ee');

  function glowSprite(c) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, css(c, 0.95)); gr.addColorStop(0.25, css(c, 0.4)); gr.addColorStop(1, css(c, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return cv;
  }

  function create(env) {
    env = env || {};
    const R = rng(((env.seed | 0) || 1234) ^ 0x51ed270b);
    const reduce = !!env.reduce;
    let g = null, GA = 1;
    const al = (a) => { g.globalAlpha = clamp(a * GA, 0, 1); };
    const ell = (x, y, rx, ry, rot, fill) => { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); };
    const circ = (x, y, r, fill) => ell(x, y, r, r, 0, fill);
    const GLOW = { warm: glowSprite(hex('#ffd98a')), cool: glowSprite(hex('#bff4ff')), pink: glowSprite(hex('#ffc4e6')) };
    const glow = (k, x, y, r, a) => { if (a <= 0.003) return; g.globalCompositeOperation = 'lighter'; al(a); g.drawImage(GLOW[k], x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; al(1); };

    // ---------------------------------------------------------------- state
    const S = { calm: 0, hush: 0, deep: 0, noise: 0, lx: -9999, ly: -9999, pv: 0, pn: 0, ltx: 0, lty: 0, bang: 0, duck: 0, eye: 0, gbl: 0, br: 0, puffT: 0, shootT: 2, chimeT: 0, snd: null, on: false, cam: null, cq: 0 };
    const stars = [];
    for (let i = 0; i < 520; i++) {
      const band = i >= 300, x = R(), y = band ? clamp(0.6 - x * 0.52 + (R() - 0.5) * 0.17, 0, 0.66) : R() * 0.66;
      stars.push({ x, y, r: band ? 0.4 + R() * 0.7 : 0.6 + R() * 1.3, th: band ? 0.4 + R() * 0.6 : i < 44 ? 0 : 0.04 + R() * 0.8, ph: R() * TAU, sp: 0.6 + R() * 2.2, c: R() });
    }
    const flakes = []; for (let i = 0; i < 150; i++) flakes.push({ x: R(), y: R(), z: R(), ph: R() * TAU });
    const motes = []; for (let i = 0; i < 34; i++) motes.push({ ax: R(), ay: 0.6 + R() * 0.3, ph: R() * TAU, sp: 0.3 + R() * 0.7, th: 0.4 + R() * 2.2, x: -1, y: 0, k: i % 3 === 0 ? 'pink' : i % 3 === 1 ? 'cool' : 'warm', pet: i % 3 === 0 });
    const poofs = [], rings = [], ripples = [], shoots = [], sparks = [];
    const mk = (th, tin, tout) => ({ th, tin, tout, out: 0, want: 0, hx: 0, mv: 0, joy: 0, joyT: 0, trust: 0, bl: 0, open: 1, x: 0, y: 0, r: 1, dir: 1, walk: 0, tw: 0, spin: 0, said: false, pt: 0 });
    const C = { owl: mk(0.8, 0.9, 0.25), hare: mk(1.5, 0.7, 0.22), fox: mk(1.0, 2.0, 0.5), deer: mk(2.4, 2.8, 0.7), troll: mk(1.0, 1.1, 0.25), moose: mk(2.6, 3.8, 1.5) };
    const ORDER = ['owl', 'hare', 'fox', 'deer', 'troll', 'moose'];

    // ---------------------------------------------------------------- sound (optional)
    function sound() {
      if (S.snd) return S.snd; const a = env.audio && env.audio(); if (!a) return null;
      const ac = a.ac, out = ac.createGain(); out.gain.value = 1; out.connect(a.out);
      const pad = ac.createGain(); pad.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; pad.connect(lp); lp.connect(out);
      const osc = [220, 329.63, 493.88, 659.25].map((f, i) => { const o = ac.createOscillator(); o.type = i > 1 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4; const og = ac.createGain(); og.gain.value = i > 1 ? 0.3 : 0.6; o.connect(og); og.connect(pad); o.start(); return o; });
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ns = ac.createBufferSource(); ns.buffer = nb; ns.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6; const wind = ac.createGain(); wind.gain.value = 0; ns.connect(bp); bp.connect(wind); wind.connect(out); ns.start();
      const low = ac.createOscillator(); low.type = 'sine'; low.frequency.value = 55; const lowG = ac.createGain(); lowG.gain.value = 0; low.connect(lowG); lowG.connect(out); low.start();
      S.snd = { ac, out, pad, wind, bp, lowG, nb, stop() { try { osc.forEach((o) => o.stop()); ns.stop(); low.stop(); out.disconnect(); } catch (e) {} } };
      return S.snd;
    }
    function blip(f, dur, vol, type, to, delay) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), og = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(vol, t0 + 0.012); og.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      o.connect(og); og.connect(s.out); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function hiss(dur, vol, f0, f1) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
      n.buffer = s.nb; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      ng.gain.setValueAtTime(vol, t0); ng.gain.exponentialRampToValueAtTime(0.0008, t0 + dur); n.connect(f); f.connect(ng); ng.connect(s.out); n.start(t0, Math.random()); n.stop(t0 + dur + 0.05);
    }
    const VOICE = {
      owl() { blip(392, 0.32, 0.09, 'sine', 370); blip(330, 0.5, 0.09, 'sine', 300, 0.38); },
      hare() { blip(880, 0.07, 0.05, 'triangle', 1320); blip(1100, 0.07, 0.05, 'triangle', 1500, 0.1); },
      fox() { blip(620, 0.16, 0.06, 'triangle', 980); },
      deer() { blip(880, 0.9, 0.05, 'sine'); blip(1318.5, 1.1, 0.035, 'sine', 0, 0.06); },
      troll() { blip(523, 0.12, 0.05, 'triangle', 660); blip(660, 0.12, 0.05, 'triangle', 784, 0.13); blip(784, 0.3, 0.05, 'triangle', 0, 0.26); },
      moose() { blip(147, 1.1, 0.09, 'sawtooth', 131); },
      giant() { blip(73.4, 2.4, 0.12, 'sine', 65.4); },
    };

    // ---------------------------------------------------------------- the ground
    const midY = (x, W, H) => H * 0.64 + Math.sin((x / W) * 5 + 1) * H * 0.016 + Math.sin((x / W) * 11 + 0.5) * H * 0.007;
    const nearY = (x, W, H) => H * 0.868 + Math.sin((x / W) * 4 + 2) * H * 0.018 + Math.sin((x / W) * 9 + 1) * H * 0.008;
    const giantY = (nx, H, gu, br) => {
      const G = (c, w, h) => h * Math.exp(-((nx - c) / w) * ((nx - c) / w));
      const ridge = clamp((0.05 - nx) / 0.35, 0, 1) * (0.07 * (0.5 + 0.5 * Math.sin(nx * 5.3 + 1)) + 0.035 * (0.5 + 0.5 * Math.sin(nx * 11.7)));
      return H * 0.585 - gu * (0.025 + ridge + G(0.15, 0.072, 0.175) + G(0.31, 0.075, 0.2 * (1 + 0.1 * br)) + G(0.52, 0.09, 0.185 * (1 - 0.03 * br)) + G(0.72, 0.12, 0.1) + G(0.9, 0.04, 0.125));
    };
    function layout(W, H) {
      const P = W < H * 0.8, u = Math.min(W, H), cu = P ? W * 1.3 : u, gu = P ? W * 0.95 : Math.min(u, W * 0.62), gz = P ? 0.56 : 1;
      const pond = P ? { x: W * 0.52, y: H * 0.735, rx: W * 0.44, ry: H * 0.036 } : { x: W * 0.56, y: H * 0.752, rx: W * 0.27, ry: H * 0.055 };
      return { P, u, cu, gu, gz, pond, shore: H * (P ? 0.812 : 0.822),
        owlX: W * (P ? 0.27 : 0.385), owlBranch: H * (P ? 0.4 : 0.37),
        hareX: W * (P ? 0.4 : 0.345), trollX: W * (P ? 0.68 : 0.7),
        foxA: W * (P ? 0.1 : 0.075), foxB: W * (P ? 0.3 : 0.235),
        deerA: W * (P ? 0.9 : 0.925), deerB: pond.x + pond.rx * (P ? 0.6 : 0.86),
        mooseA: W * 1.2, mooseB: W * (P ? 0.7 : 0.6),
        flowers: P ? [0.1, 0.57, 0.92] : [0.06, 0.2, 0.5, 0.58, 0.88, 0.96] };
    }

    // ---------------------------------------------------------------- listening
    function scare(st, L) {
      for (const k of ORDER) { const c = C[k]; if (c.out > 0.25) puff(c.x, c.y - c.r * 0.5, c.r * 1.1, 7); c.trust = 0; c.said = false; }
      S.duck = 1; hiss(0.5, 0.11, 2600, 500); blip(900, 0.3, 0.04, 'triangle', 300);
    }
    function puff(x, y, r, n) { n = Math.ceil(n * 1.6); for (let i = 0; i < n; i++) { const a = R() * TAU, v = (0.4 + R()) * r * 2.4; poofs.push({ x: x + Math.cos(a) * r * 0.3, y: y + Math.sin(a) * r * 0.2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - r * 1.3, l: 0, m: 0.35 + R() * 0.4, r: r * (0.1 + R() * 0.17) }); } }
    function update(st, dt, L, dawn) {
      const u = L.u, has = st.px > -999;
      let pn = 0;
      if (has && S.lx > -999) { const v = Math.hypot(st.px - S.lx, st.py - S.ly) / dt; S.pv += (v - S.pv) * Math.min(1, dt * 12); pn = clamp((S.pv / (u * 1.5) - 0.22) / 0.5, 0, 1.2); } else S.pv *= 0.8;
      S.lx = has ? st.px : -9999; S.ly = st.py; S.pn = pn;
      const sn = clamp((Math.abs(st.sv || 0) - 0.035) / 0.16, 0, 1.2);
      const tv = Math.hypot((st.tx || 0) - S.ltx, (st.ty || 0) - S.lty) / dt; S.ltx = st.tx || 0; S.lty = st.ty || 0;
      const tn = clamp((tv - 0.3) / 1.4, 0, 1.2);
      const raw = Math.max(pn, sn, tn, S.bang);
      S.bang = Math.max(0, S.bang - dt * 3);
      S.noise += (raw - S.noise) * Math.min(1, dt * (raw > S.noise ? 18 : 2.4));
      if (S.noise > 0.55) { if (S.calm > 0.4) scare(st, L); S.calm = 0; }
      else if (S.noise > 0.12) S.calm = Math.max(0, S.calm - dt * 6 * S.noise);
      else S.calm += dt;
      if (st.calm != null) S.calm = st.calm;
      S.duck = Math.max(clamp(S.noise * 2.2, 0, 1), S.duck - dt * 1.6);
      const hT = Math.max(sstep(0.25, 4.5, S.calm), dawn), dT = Math.max(sstep(4, 10, S.calm), dawn * 0.7);
      S.hush += (hT - S.hush) * Math.min(1, dt * (hT > S.hush ? 1.5 : 7));
      S.deep += (dT - S.deep) * Math.min(1, dt * (dT > S.deep ? 0.9 : 6));
      // the giant: breathes, and opens its eye last of all
      S.br += dt * (0.75 + S.deep * 0.2);
      const eT = (S.calm > 5 && S.cq > 0.9) || dawn > 0.5 ? 1 : 0; if (eT && S.eye < 0.02 && !S.giantSaid) { VOICE.giant(); S.giantSaid = true; } if (!eT) S.giantSaid = false;
      S.eye += (eT - S.eye) * Math.min(1, dt * (eT ? 1.1 : 12));
      if (S.gbl > 0) S.gbl = Math.max(0, S.gbl - dt * 5); else if (R() < dt * 0.25) S.gbl = 1;

      // each creature has its own patience
      const tap = S.bang > 0.5;
      for (let i = 0; i < ORDER.length; i++) {
        const k = ORDER[i], c = C[k], seen = c.hx > st.W * 0.03 && c.hx < st.W * 0.97, want = (S.calm > c.th || dawn > 0.35) && seen && !tap ? 1 : 0, prev = c.out;
        if (want !== c.want) { c.want = want; if (want) c.pt = 0; }
        c.out = clamp(c.out + (want ? dt / c.tin : -dt / c.tout), 0, 1);
        c.mv += (clamp(Math.abs(c.out - prev) / dt * c.tin * 1.2, 0, 1) - c.mv) * Math.min(1, dt * 8);
        c.walk += dt * (want ? 7 : 15) * c.mv;
        if (want && prev < 0.55 && c.out >= 0.55 && !c.said) { c.said = true; VOICE[k](); }
        if (!want && c.out > 0.05 && c.out < 0.95) { c.pt -= dt; if (c.pt <= 0) { c.pt = 0.07; puff(c.x, c.y, c.r * 0.5, 1); } }
        if (c.bl > 0) c.bl = Math.max(0, c.bl - dt * 6); else if (R() < dt * 0.35) c.bl = 1;
        c.open = S.noise > 0.15 ? 1 : 1 - Math.sin(c.bl * Math.PI);
        // trust: creep up slowly and stay close, or simply wait, and it shows off
        const near = has && pn < 0.05 && Math.hypot(st.px - c.x, st.py - (c.y - c.r)) < c.r * 3.4;
        const wait = S.calm - c.th - 4 - i * 1.4, auto = wait > 0 && wait % 10 < 3.4;
        c.trust = c.out > 0.95 && (near || auto) ? Math.min(1.6, c.trust + dt) : Math.max(0, c.trust - dt * 2);
        const jT = c.trust > 0.7 ? 1 : 0;
        if (jT && c.joy < 0.04 && c.joyT > 0.6) { c.joyT = 0; for (let n = 0; n < 6; n++) sparks.push({ x: c.x + (R() - 0.5) * c.r * 2, y: c.y - c.r * (1 + R() * 1.4), l: 0, m: 0.7 + R() * 0.6, ph: R() * TAU }); blip(1046 + i * 110, 0.5, 0.035, 'sine'); }
        c.joy += (jT - c.joy) * Math.min(1, dt * 5); c.joyT += dt;
        c.tw = Math.max(0, c.tw - dt * 3); if (R() < dt * 0.5) c.tw = 1;
        if (k === 'owl') c.spin = c.joy > 0.5 ? Math.min(TAU, c.spin + dt * 7) : 0;
      }
      // particles
      for (let i = poofs.length - 1; i >= 0; i--) { const p = poofs[i]; p.l += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.soft ? -u * 0.03 : u * 0.5) * dt; p.vx *= 1 - dt * 2; if (p.l > p.m) { poofs[i] = poofs[poofs.length - 1]; poofs.pop(); } }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].l += dt; if (rings[i].l > 0.9) { rings[i] = rings[rings.length - 1]; rings.pop(); } }
      for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].l += dt; if (ripples[i].l > 2.2) { ripples[i] = ripples[ripples.length - 1]; ripples.pop(); } }
      for (let i = sparks.length - 1; i >= 0; i--) { sparks[i].l += dt; sparks[i].y -= u * 0.03 * dt; if (sparks[i].l > sparks[i].m) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); } }
      for (let i = shoots.length - 1; i >= 0; i--) { const s = shoots[i]; s.l += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.l > 0.9) { shoots[i] = shoots[shoots.length - 1]; shoots.pop(); } }
      S.shootT -= dt * S.deep; if (S.shootT <= 0 && S.deep > 0.5) { S.shootT = 1.6 + R() * 3; const a = 0.5 + R() * 0.5; shoots.push({ x: st.W * (0.1 + R() * 0.7), y: st.H * (0.04 + R() * 0.22), vx: Math.cos(a) * u * 1.3, vy: Math.sin(a) * u * 0.6, l: 0 }); blip(1760 + R() * 600, 0.7, 0.018, 'sine', 880); }
      // sound follows the hush
      const s = S.on ? sound() : null;
      if (s) {
        const now = s.ac.currentTime;
        s.pad.gain.setTargetAtTime(0.012 + S.hush * 0.05 + S.deep * 0.03, now, 0.5);
        s.wind.gain.setTargetAtTime(0.02 + S.noise * 0.13 + (1 - S.hush) * 0.03, now, 0.12); s.bp.frequency.setTargetAtTime(420 + S.noise * 900, now, 0.2);
        s.lowG.gain.setTargetAtTime(S.deep * 0.05 * (0.5 + 0.5 * Math.sin(S.br)), now, 0.3);
        S.chimeT -= dt * S.hush; if (S.chimeT <= 0) { S.chimeT = 0.5 + R() * 1.6; const n = [1318.5, 1568, 1760, 2093, 2349.3][(R() * 5) | 0]; blip(n, 1.2, 0.012 + S.deep * 0.012, 'sine'); }
      }
    }

    // ---------------------------------------------------------------- drawing: small things
    function eye(x, y, r, lx, ly, open) {
      if (open < 0.25) { g.strokeStyle = css(INK); g.lineWidth = Math.max(1, r * 0.3); g.lineCap = 'round'; g.beginPath(); g.arc(x, y - r * 0.25, r * 0.8, 0.3, Math.PI - 0.3); g.stroke(); return; }
      ell(x, y, r, r * 1.1 * open, 0, css(CREAM)); circ(x + lx * r * 0.38, y + ly * r * 0.38, r * 0.55, css(INK)); circ(x + lx * r * 0.38 - r * 0.2, y + ly * r * 0.38 - r * 0.22, r * 0.18, '#fff');
    }
    function birch(x, baseY, w, topY, lean, sd, col, branches) {
      const tx = x + lean * (baseY - topY);
      g.beginPath(); g.moveTo(x - w * 0.5, baseY); g.lineTo(tx - w * 0.32, topY); g.lineTo(tx + w * 0.32, topY); g.lineTo(x + w * 0.5, baseY); g.closePath(); g.fillStyle = css(col); g.fill();
      g.fillStyle = css(INK, 0.72); const n = Math.max(4, ((baseY - topY) / (w * 1.5)) | 0);
      for (let i = 0; i < n; i++) { const f = (i + 0.3 + hash(sd + i) * 0.5) / n, yy = mix(baseY, topY, f), xx = mix(x, tx, f), ww = w * mix(1, 0.64, f), right = hash(sd + i * 7.3) > 0.5, len = ww * (0.22 + hash(sd + i * 3.1) * 0.42); g.fillRect(right ? xx + ww * 0.5 - len : xx - ww * 0.5, yy, len, Math.max(1.2, w * 0.09)); }
      if (branches) { g.strokeStyle = css(col); g.lineCap = 'round'; for (let i = 0; i < branches; i++) { const f = 0.45 + i * 0.16 + hash(sd + i * 11) * 0.06, yy = mix(baseY, topY, f), xx = mix(x, tx, f), d = i % 2 ? 1 : -1, len = w * (3 + hash(sd + i * 5) * 2.5); g.lineWidth = w * 0.2; g.beginPath(); g.moveTo(xx, yy); g.quadraticCurveTo(xx + d * len * 0.5, yy - len * 0.15, xx + d * len, yy - len * 0.55); g.stroke(); } }
    }
    function pine(x, baseY, s, col, snow) {
      g.fillStyle = css(INK, 0.35); g.fillRect(x - s * 0.04, baseY - s * 0.12, s * 0.08, s * 0.14);
      for (let k = 0; k < 3; k++) {
        const w = s * (0.36 - k * 0.08), y0 = baseY - s * (0.06 + k * 0.27), y1 = y0 - s * 0.44;
        g.beginPath(); g.moveTo(x - w, y0); g.lineTo(x, y1); g.lineTo(x + w, y0); g.closePath(); g.fillStyle = css(col); g.fill();
        g.beginPath(); g.moveTo(x - w * 0.42, mix(y1, y0, 0.42)); g.lineTo(x, y1); g.lineTo(x + w * 0.42, mix(y1, y0, 0.42)); g.quadraticCurveTo(x + w * 0.2, mix(y1, y0, 0.55), x, mix(y1, y0, 0.44)); g.quadraticCurveTo(x - w * 0.2, mix(y1, y0, 0.58), x - w * 0.42, mix(y1, y0, 0.42)); g.fillStyle = css(snow); g.fill();
      }
    }
    function tinyFlower(x, y, s, open, col, rot) {
      if (open < 0.03) { circ(x, y, s * 0.25, css(col)); return; }
      g.save(); g.translate(x, y); g.rotate(rot);
      for (let i = 0; i < 5; i++) { g.rotate(TAU / 5); ell(0, -s * 0.5 * open, s * 0.28 * open, s * 0.5 * open, 0, css(col)); }
      circ(0, 0, s * 0.24, css(YEL)); g.restore();
    }
    function flower(x, baseY, s, open, cols, t, ph, night) {
      const sway = Math.sin(t * 0.8 + ph) * s * 0.07, top = baseY - s * 1.55;
      g.strokeStyle = css(hex('#5d8f8a')); g.lineWidth = s * 0.09; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, baseY + s * 0.3); g.quadraticCurveTo(x + sway * 0.4, baseY - s * 0.7, x + sway, top); g.stroke();
      ell(x + s * 0.22, baseY - s * 0.5, s * 0.3, s * 0.11, -0.6, css(hex('#6fa89c')));
      if (open > 0.05) glow('pink', x + sway, top, s * 1.9, open * night * 0.4);
      g.save(); g.translate(x + sway, top); g.rotate((sway / s) * 0.6);
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = mix(-Math.PI / 2 + (i - (n - 1) / 2) * 0.07, -Math.PI / 2 + (i - (n - 1) / 2) * (TAU / n), open), len = s * mix(0.34, 0.6, open);
        g.save(); g.rotate(a); ell(len * 0.55, 0, len * 0.55, s * mix(0.11, 0.19, open), 0, css(cols[i % 2])); g.restore();
      }
      circ(0, 0, s * (0.1 + 0.12 * open), css(cols[2]));
      if (open > 0.5) { g.fillStyle = css(CREAM, open); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(Math.cos(i * 1.7) * s * 0.09, Math.sin(i * 1.7) * s * 0.09, s * 0.025, 0, TAU); g.fill(); } }
      g.restore();
    }

    // ---------------------------------------------------------------- drawing: the creatures
    function drawHare(c, t, lx, ly) {
      const r = c.r, j = c.joy, hop = j * Math.abs(Math.sin(c.joyT * 7)) * r * 0.5;
      g.save(); g.translate(c.x, c.y - hop);
      const w = css(WHITE), sh = css(SHADE);
      circ(-r * 1.0, r * 0.05, r * 0.24, w);
      ell(-r * 0.35, r * 0.1, r * 0.72, r * 0.66, 0, w);
      ell(r * 0.1, -j * r * 0.25, r * 0.78, r * (0.62 + j * 0.2), -0.25 - j * 0.45, w);
      ell(-r * 0.3, r * 0.7, r * 0.5, r * 0.14, 0, sh); ell(r * 0.55, r * 0.66 - j * r * 0.5, r * 0.2, r * 0.11, 0, sh);
      const hx = r * 0.72 - j * r * 0.12, hy = -r * 0.62 - j * r * 0.5;
      for (const k of [0, 1]) {
        const a = -0.3 + k * 0.42 + Math.sin(t * (j > 0.3 ? 15 : 2.1) + k * 2) * (0.04 + j * 0.22) + c.tw * Math.sin(c.tw * 9) * (k ? 0.3 : -0.2);
        g.save(); g.translate(hx - r * 0.12 + k * r * 0.2, hy - r * 0.35); g.rotate(a); ell(0, -r * 0.62, r * 0.17, r * 0.68, 0, w); ell(0, -r * 0.6, r * 0.08, r * 0.46, 0, css(PINK)); g.restore();
      }
      circ(hx, hy, r * 0.5, w); ell(hx + r * 0.3, hy + r * 0.14, r * 0.26, r * 0.2, 0, w);
      circ(hx + r * 0.52, hy + r * 0.06, r * 0.07, css(PINKD));
      ell(hx - r * 0.02, hy + r * 0.2, r * 0.13, r * 0.08, 0, css(PINK, 0.75));
      eye(hx + r * 0.14, hy - r * 0.1, r * 0.14, lx, ly, c.open);
      g.restore();
    }
    function drawFox(c, t, lx, ly) {
      const r = c.r, dir = c.dir;
      let rot = 0, lift = 0, dig = 0;
      if (c.joy > 0.02) { const p = (c.joyT % 2.6) / 2.6; lift = sstep(0.18, 0.38, p) * (1 - sstep(0.4, 0.56, p)) * r * 1.7 * c.joy; dig = sstep(0.5, 0.6, p) * (1 - sstep(0.86, 0.97, p)) * c.joy; rot = -0.45 * sstep(0.08, 0.26, p) * (1 - sstep(0.3, 0.45, p)) * c.joy + 0.85 * dig; if (dig > 0.6 && !c.dug) { c.dug = true; puff(c.x + dir * r * 1.3, c.y + r * 0.6, r * 0.6, 5); } if (dig < 0.2) c.dug = false; }
      g.save(); g.translate(c.x, c.y - lift); g.scale(dir, 1); g.rotate(rot);
      const O = css(ORANGE), Wt = css(FOXW), D = css(FOXD), bob = Math.sin(c.walk * 2) * r * 0.05 * c.mv;
      const wag = Math.sin(t * (2 + c.joy * 9 + dig * 14)) * (0.1 + c.joy * 0.22);
      g.save(); g.translate(-r * 0.8, -r * 0.05 + bob); g.rotate(0.45 + wag + dig * 0.9); ell(-r * 0.7, 0, r * 0.85, r * 0.3, 0, O); ell(-r * 1.3, 0, r * 0.32, r * 0.21, 0, Wt); g.restore();
      g.strokeStyle = D; g.lineWidth = r * 0.16; g.lineCap = 'round';
      for (let k = 0; k < 4; k++) { const fx = (k < 2 ? -r * 0.55 : r * 0.5) + (k % 2) * r * 0.16, sw = Math.sin(c.walk + k * 1.7) * r * 0.28 * c.mv; g.beginPath(); g.moveTo(fx, r * 0.2 + bob); g.lineTo(fx + sw, r * 0.92); g.stroke(); }
      ell(0, bob, r * 0.95, r * 0.45, 0, O); ell(r * 0.5, r * 0.14 + bob, r * 0.42, r * 0.28, 0, Wt);
      const hx = r * 1.0, hy = -r * 0.5 + bob;
      g.fillStyle = O; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(hx - r * 0.24 + k * r * 0.22, hy - r * 0.28); g.lineTo(hx - r * 0.1 + k * r * 0.27, hy - r * 0.88); g.lineTo(hx + r * 0.08 + k * r * 0.22, hy - r * 0.28); g.closePath(); g.fill(); }
      circ(hx, hy, r * 0.44, O);
      g.beginPath(); g.moveTo(hx + r * 0.15, hy - r * 0.22); g.lineTo(hx + r * 0.88, hy + r * 0.12); g.lineTo(hx + r * 0.1, hy + r * 0.4); g.closePath(); g.fillStyle = O; g.fill();
      g.beginPath(); g.moveTo(hx - r * 0.32, hy + r * 0.08); g.quadraticCurveTo(hx + r * 0.3, hy + r * 0.06, hx + r * 0.88, hy + r * 0.12); g.lineTo(hx + r * 0.1, hy + r * 0.43); g.quadraticCurveTo(hx - r * 0.28, hy + r * 0.46, hx - r * 0.32, hy + r * 0.08); g.fillStyle = Wt; g.fill();
      circ(hx + r * 0.86, hy + r * 0.1, r * 0.09, css(INK));
      eye(hx + r * 0.12, hy - r * 0.1, r * 0.12, lx * dir, ly, c.open);
      g.restore();
    }
    function drawDeer(c, t, lx, ly, drink) {
      const r = c.r, dir = c.dir;
      g.save(); g.translate(c.x, c.y); g.scale(dir, 1);
      const F = css(FAWN), Fd = css(FAWND), Wt = css(FOXW), bob = Math.sin(c.walk * 2) * r * 0.04 * c.mv;
      g.strokeStyle = Fd; g.lineWidth = r * 0.13; g.lineCap = 'round';
      for (let k = 0; k < 4; k++) { const fx = (k < 2 ? -r * 0.6 : r * 0.55) + (k % 2) * r * 0.18, sw = Math.sin(c.walk + k * 1.7) * r * 0.3 * c.mv; g.beginPath(); g.moveTo(fx, r * 0.25); g.lineTo(fx + sw, r * 1.35); g.stroke(); circ(fx + sw, r * 1.38, r * 0.08, css(INK)); }
      circ(-r * 1.0, -r * 0.15 + bob, r * 0.16, Wt);
      ell(0, bob, r * 1.0, r * 0.5, 0, F);
      g.fillStyle = Wt; for (const d of [[-0.5, -0.2], [-0.15, -0.3], [0.2, -0.22], [-0.3, 0.02], [0.05, -0.02]]) { g.beginPath(); g.arc(d[0] * r, d[1] * r + bob, r * 0.07, 0, TAU); g.fill(); }
      const hx = mix(r * 1.25, r * 1.62, drink), hy = mix(-r * 1.25, r * 0.98, drink) + bob - c.joy * r * 0.12;
      g.strokeStyle = F; g.lineWidth = r * 0.36; g.beginPath(); g.moveTo(r * 0.75, -r * 0.1 + bob); g.quadraticCurveTo(mix(r * 0.95, r * 1.5, drink), mix(-r * 0.8, r * 0.1, drink), hx - r * 0.1, hy); g.stroke();
      g.strokeStyle = css(CREAM); g.lineWidth = r * 0.07;
      for (const k of [0, 1]) { const ax = hx - r * 0.12 + k * r * 0.16, ay = hy - r * 0.2; g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(ax - r * 0.25 + k * r * 0.3, ay - r * 0.45, ax - r * 0.1 + k * r * 0.35, ay - r * 0.85); g.moveTo(ax - r * 0.12 + k * r * 0.2, ay - r * 0.42); g.lineTo(ax - r * 0.38 + k * r * 0.55, ay - r * 0.62); g.stroke(); if (c.joy > 0.05) { g.restore(); glow('warm', c.x + dir * (ax - r * 0.1 + k * r * 0.35), c.y + ay - r * 0.85, r * 0.5, c.joy * (0.6 + 0.4 * Math.sin(t * 9 + k))); g.save(); g.translate(c.x, c.y); g.scale(dir, 1); g.strokeStyle = css(CREAM); g.lineWidth = r * 0.07; g.lineCap = 'round'; } }
      ell(hx - r * 0.3, hy - r * 0.12, r * 0.2, r * 0.09, -0.6 + Math.sin(t * 3) * 0.1 + c.joy * Math.sin(t * 20) * 0.3, F);
      ell(hx + r * 0.05, hy, r * 0.34, r * 0.24, 0.25 + drink * 0.5, F);
      circ(hx + r * 0.37, hy + r * 0.09 + drink * r * 0.12, r * 0.08, css(INK));
      eye(hx, hy - r * 0.06, r * 0.1, lx * dir, ly, c.open);
      g.restore();
    }
    function drawOwl(c, t, lx, ly) {
      const r = c.r, up = sstep(0, 1, c.out), s = 0.76 + up * 0.24, open = Math.min(c.open, sstep(0.25, 0.7, c.out) > 0.5 ? 1 : 0);
      g.save(); g.translate(c.x, c.y);
      const B = css(OWL), Bl = css(OWLL);
      ell(0, -r * s, r * 0.78, r * s, 0, B); ell(0, -r * s * 0.78, r * 0.5, r * s * 0.62, 0, Bl);
      g.strokeStyle = B; g.lineWidth = r * 0.06; g.lineCap = 'round';
      for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(-r * 0.18, -r * (0.3 + k * 0.24) * s); g.lineTo(0, -r * (0.2 + k * 0.24) * s); g.lineTo(r * 0.18, -r * (0.3 + k * 0.24) * s); g.stroke(); }
      g.fillStyle = css(ORANGE); g.fillRect(-r * 0.3, -r * 0.06, r * 0.2, r * 0.1); g.fillRect(r * 0.1, -r * 0.06, r * 0.2, r * 0.1);
      g.save(); g.translate(0, -r * s * 1.5); g.rotate(c.spin);
      g.fillStyle = B; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * r * 0.22, -r * 0.3); g.lineTo(k * r * 0.64, -r * 0.6 - up * r * 0.12); g.lineTo(k * r * 0.62, -r * 0.02); g.closePath(); g.fill(); }
      ell(0, 0, r * 0.72, r * 0.52, 0, B);
      for (const k of [-1, 1]) {
        if (open > 0.5) { circ(k * r * 0.3, 0, r * 0.27, css(CREAM)); circ(k * r * 0.3 + lx * r * 0.09, ly * r * 0.09, r * 0.14, css(INK)); circ(k * r * 0.3 + lx * r * 0.09 - r * 0.05, ly * r * 0.09 - r * 0.05, r * 0.045, '#fff'); }
        else { g.strokeStyle = css(INK); g.lineWidth = r * 0.06; g.beginPath(); g.arc(k * r * 0.3, -r * 0.04, r * 0.17, 0.3, Math.PI - 0.3); g.stroke(); }
      }
      g.beginPath(); g.moveTo(-r * 0.09, r * 0.12); g.lineTo(0, r * 0.32); g.lineTo(r * 0.09, r * 0.12); g.closePath(); g.fillStyle = css(ORANGE); g.fill();
      g.restore(); g.restore();
    }
    function drawMoose(c, t, lx, ly, bloom) {
      const r = c.r, dir = c.dir;
      g.save(); g.translate(c.x, c.y); g.scale(dir, 1);
      const M = css(MOOSE), Md = css(MOOSED), bob = Math.sin(c.walk * 2) * r * 0.03 * c.mv;
      g.strokeStyle = Md; g.lineWidth = r * 0.15; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let k = 0; k < 4; k++) { const fx = (k < 2 ? -r * 0.75 : r * 0.6) + (k % 2) * r * 0.2, sw = Math.sin(c.walk * 0.6 + k * 1.7) * r * 0.32 * c.mv; g.beginPath(); g.moveTo(fx, 0); g.lineTo(fx + sw * 0.4, r * 0.75); g.lineTo(fx + sw, r * 1.5); g.stroke(); }
      ell(0, -r * 0.1 + bob, r * 1.2, r * 0.58, 0, M); ell(r * 0.7, -r * 0.5 + bob, r * 0.55, r * 0.5, 0, M);
      g.strokeStyle = M; g.lineWidth = r * 0.5; g.beginPath(); g.moveTo(r * 0.9, -r * 0.4 + bob); g.lineTo(r * 1.55, -r * 0.75 + bob); g.stroke();
      const hx = r * 1.75, hy = -r * 0.7 + bob - c.joy * r * 0.1;
      ell(hx - r * 0.05, hy + r * 0.38, r * 0.07, r * 0.2, 0.2, M);
      g.fillStyle = css(mixc(CREAM, hex('#c9a878'), S.day));
      const tips = [];
      for (const k of [0, 1]) {
        const ox = hx - r * 0.36 + k * r * 0.2, oy = hy - r * 0.2, a = -0.75 + k * 1.05, ca = Math.cos(a) * 1.3, sa = Math.sin(a) * 1.3;
        g.save(); g.translate(ox, oy); g.rotate(a); g.scale(1.3, 1.3);
        g.beginPath(); g.moveTo(-r * 0.06, 0); g.quadraticCurveTo(-r * 0.2, -r * 0.5, -r * 0.5, -r * 0.6); g.lineTo(-r * 0.35, -r * 0.95); g.lineTo(-r * 0.1, -r * 0.7); g.lineTo(r * 0.05, -r * 1.05); g.lineTo(r * 0.25, -r * 0.72); g.lineTo(r * 0.45, -r * 0.9); g.quadraticCurveTo(r * 0.35, -r * 0.3, r * 0.08, 0); g.closePath(); g.fill(); g.restore();
        for (const p of [[-0.5, -0.6], [-0.35, -0.95], [0.05, -1.05], [0.45, -0.9]]) tips.push([ox + (p[0] * ca - p[1] * sa) * r, oy + (p[0] * sa + p[1] * ca) * r]);
      }
      ell(hx, hy, r * 0.5, r * 0.26, 0.35, M); ell(hx + r * 0.36, hy + r * 0.2, r * 0.26, r * 0.2, 0.2, Md);
      ell(hx - r * 0.42, hy - r * 0.1, r * 0.2, r * 0.09, -0.5 + Math.sin(t * 2.5) * 0.12, M);
      eye(hx + r * 0.02, hy - r * 0.06, r * 0.085, lx * dir, ly, c.open);
      const cols = [PINK, YEL, ORANGE, LAV, hex('#8fdcc0'), PINK, YEL, ORANGE];
      tips.forEach((p, i) => tinyFlower(p[0], p[1], r * 0.23, sstep(i * 0.08, 0.5 + i * 0.06, bloom), cols[i], t * 0.3 + i));
      g.restore();
    }

    // ---------------------------------------------------------------- the frame
    function draw(g_, st) {
      g = g_; const W = st.W, H = st.H, t = st.t, q = clamp(st.q, 0, 1), dt = clamp(st.dt || 0.016, 0.001, 0.05);
      GA = st.A == null ? 1 : clamp(st.A, 0, 1);
      if (GA <= 0.003) { S.lx = -9999; S.calm = 0; return; }
      S.on = GA > 0.3;
      const L = layout(W, H), u = L.u, cu = L.cu, gu = L.gu, gz = L.gz, P = L.P;
      // the walk: scroll carries you sideways through the wood, and eases to a stop where the night ends
      const KQ = 1 / 0.72, qe = Math.min(q, 0.84) - 0.6, cq = q < 0.6 ? q * KQ : KQ * (0.6 + qe) - (KQ / 0.48) * qe * qe;
      const D = W * (P ? 3.4 : 2.8), cam = cq * D, oP = cam * 0.2, oM = cam * 0.7, oN = cam, oF = cam * 0.9, gsh = (cam - D) * 0.55;
      let dc = S.cam == null ? 0 : cam - S.cam; S.cam = cam; S.cq = cq; if (Math.abs(dc) > W * 0.5) dc = 0;
      const mY = (x) => midY(x + oM, W, H), nY = (x) => nearY(x + oN, W, H), gY = (x, b) => giantY(((x + gsh) / W) * gz, H, gu, b);
      { // three places along the way: the owl and the hare, the pond, and the end of the night
        const s1 = 0.7 * D * 0.04 - oM, s2 = 0.7 * D * 0.47 - oM, s3 = 0.7 * D - oM;
        L.owlX += s1; L.hareX = W * (P ? 0.5 : 0.4) + D * 0.07 - oN; L.foxA += s2; L.foxB += s2; L.deerA += s2; L.deerB += s2; L.pond.x += s2; L.pines = s2; L.mooseA += s3; L.mooseB += s3; L.trollX += D - oN;
        C.owl.hx = L.owlX; C.hare.hx = L.hareX; C.fox.hx = L.foxB; C.deer.hx = L.deerB; C.troll.hx = L.trollX; C.moose.hx = L.mooseB;
        for (const p of poofs) p.x -= dc * 0.9; for (const p of sparks) p.x -= dc * 0.9; for (const p of ripples) p.x -= dc * 0.7;
      }
      const dawn = sstep(0.87, 0.96, q), dusk = 1 - sstep(0.04, 0.24, q), night = (1 - dusk) * (1 - sstep(0.8, 0.95, q)); S.day = sstep(0.8, 0.95, q);
      update(st, dt, L, dawn);
      const kc = (k) => mixc(mixc(k[0], k[1], 1 - dusk), k[2], sstep(0.8, 0.96, q));
      const has = st.px > -999, hush = S.hush, deep = S.deep;
      const look = (c) => (has ? [clamp((st.px - c.x) / (W * 0.25), -1, 1), clamp((st.py - (c.y - c.r)) / (W * 0.25), -1, 1)] : [Math.sin(t * 0.5 + c.th), Math.sin(t * 0.37 + c.th) * 0.3]);
      g.save(); al(1); g.lineJoin = 'round';

      // sky
      const sg = g.createLinearGradient(0, 0, 0, H * 0.66); sg.addColorStop(0, css(kc(SKY_T))); sg.addColorStop(1, css(mixc(kc(SKY_B), TEAL, deep * night * 0.22)));
      g.fillStyle = sg; g.fillRect(0, 0, W, H);
      // stars come out when it is quiet: a handful always, the Milky Way only for the patient
      const sv = night * 0.9 + dusk * 0.25;
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i], a = sv * sstep(s.th - 0.12, s.th + 0.12, hush * 0.6 + deep * 0.5) * (0.55 + 0.45 * Math.sin(t * s.sp + s.ph));
        if (a < 0.02) continue; g.fillStyle = css(s.c < 0.15 ? hex('#ffd9c2') : s.c < 0.3 ? hex('#c9e6ff') : CREAM, a);
        const r = s.r * (u / 760) * (1 + hush * 0.3); g.fillRect(s.x * W * 1.12 - cam * 0.04 - r, s.y * H - r, r * 2, r * 2);
      }
      // moon, and the sun that ends the night
      const mx = W * ((P ? 0.9 : 0.92) - cq * 0.14), my = H * (P ? 0.13 : 0.17), mr = cu * 0.055;
      glow('cool', mx, my, mr * 4.2, (0.35 + hush * 0.35) * (1 - dawn));
      al(1 - dawn * 0.85); circ(mx, my, mr, css(mixc(hex('#fff3d6'), hex('#fffdf0'), hush))); circ(mx - mr * 0.3, my - mr * 0.2, mr * 0.2, css(hex('#e9dcc0'), 0.5)); circ(mx + mr * 0.25, my + mr * 0.3, mr * 0.13, css(hex('#e9dcc0'), 0.5)); circ(mx + mr * 0.3, my - mr * 0.4, mr * 0.08, css(hex('#e9dcc0'), 0.5)); al(1);
      if (dawn > 0.01) { const sx = W * 0.6, sy = H * (0.62 - dawn * 0.2); glow('warm', sx, sy, cu * 0.7, dawn * 0.9); circ(sx, sy, cu * 0.085, css(hex('#ffe08a'), dawn)); }
      // northern lights unfurl from the left, slowly, for those who wait
      if (deep > 0.02 && night > 0.02) {
        g.globalCompositeOperation = 'lighter';
        const bands = [[hex('#55f0c4'), 0.2, 0.3, 0], [hex('#ff8fd6'), 0.11, 0.24, 2.1], [hex('#9d8cff'), 0.3, 0.22, 4.2]];
        const step = Math.max(4, W / 220);
        for (const b of bands) {
          const gr = g.createLinearGradient(0, 0, 0, 1); gr.addColorStop(0, css(b[0], 0)); gr.addColorStop(0.7, css(b[0], 0.5)); gr.addColorStop(1, css(b[0], 0.95)); g.fillStyle = gr;
          for (let x = 0; x < W; x += step) {
            const nx = x / W, un = sstep(nx * 0.8 - 0.1, nx * 0.8 + 0.15, deep), w1 = Math.sin(nx * 5 + t * 0.22 + b[3]), w2 = Math.sin(nx * 13 - t * 0.31 + b[3] * 2);
            const a = un * night * (0.1 + 0.16 * (0.5 + 0.5 * Math.sin(nx * 31 + t * 0.9 + b[3])) + 0.1 * (0.5 + 0.5 * w2)); if (a < 0.01) continue;
            const yb = H * (b[1] + 0.06 * w1 + 0.025 * w2), hh = H * b[2] * (0.55 + 0.45 * Math.sin(nx * 7 + t * 0.4 + b[3])) * un;
            g.save(); al(a); g.translate(x, yb - hh * 0.2); g.scale(step * 0.72, hh); g.fillRect(0, 0, 1, 1); g.restore();
          }
        }
        g.globalCompositeOperation = 'source-over'; al(1);
      }
      for (const s of shoots) { const a = Math.sin((s.l / 0.9) * Math.PI) * night; g.strokeStyle = css(CREAM, a); g.lineWidth = u * 0.003; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.09, s.y - s.vy * 0.09); g.stroke(); }

      // far peaks, in the colours of chapter I gone to sleep
      const pw = W * (P ? 0.36 : 0.165);
      for (let i = Math.floor(oP / pw) - 1; i <= Math.floor((oP + W) / pw) + 1; i++) { const p = [0, 0.24 + hash(i * 1.7 + 3) * 0.15, (P ? 0.2 : 0.12) + hash(i * 2.9) * 0.02, ((i % 4) + 4) % 4], x = (i + 0.5 + (hash(i * 5.3) - 0.5) * 0.4) * pw - oP, base = H * 0.6, top = base - p[1] * gu * 1.5, w = p[2] * W * (P ? 1.2 : 1), c = kc(PEAKS[p[3]]); g.beginPath(); g.moveTo(x - w, base); g.lineTo(x, top); g.lineTo(x + w, base); g.closePath(); g.fillStyle = css(c); g.fill(); g.beginPath(); g.moveTo(x - w, base); g.lineTo(x, top); g.lineTo(x - w * 0.12, base); g.closePath(); g.fillStyle = css(mixc(c, WHITE, 0.2)); g.fill(); g.beginPath(); g.moveTo(x - w * 0.24, mix(top, base, 0.24)); g.lineTo(x, top); g.lineTo(x + w * 0.24, mix(top, base, 0.24)); g.lineTo(x + w * 0.08, mix(top, base, 0.19)); g.lineTo(x - w * 0.05, mix(top, base, 0.27)); g.closePath(); g.fillStyle = css(kc(NEAR), 0.9); g.fill(); }

      // the giant: a mountain that breathes
      const br = Math.sin(S.br) * (0.12 + 0.88 * hush) * (reduce ? 0.4 : 1), gc = kc(GIANT), gs = kc(GIANT_S);
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, gY(x, br));
      g.lineTo(W, H); g.closePath(); g.fillStyle = css(gc); g.fill();
      g.strokeStyle = css(gs); g.lineWidth = gu * 0.022; g.lineCap = 'round'; g.beginPath();
      for (let x = 0; x <= W + 8; x += 8) { const y = gY(x, br) + gu * 0.011; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      for (const nx of [-0.62, -0.5, -0.31, -0.12, 0.44, 0.5, 0.57, 0.66, 0.77]) if ((nx / gz) * W - gsh > -gu * 0.1 && (nx / gz) * W - gsh < W + gu * 0.1) pine((nx / gz) * W - gsh, giantY(nx, H, gu, br) + gu * 0.012, gu * (0.06 + hash(nx * 9) * 0.03), mixc(kc(PINE), gc, 0.35), gs);
      { // its face, on the hill that is its head
        const fx = (W * 0.15) / gz - gsh, fy = giantY(0.15, H, gu, br) + gu * 0.085, er = gu * 0.024, open = S.eye * (1 - Math.sin(S.gbl * Math.PI) * S.eye), gl = has ? [clamp((st.px - fx) / (W * 0.4), -1, 1), clamp((st.py - fy) / (H * 0.4), -1, 1)] : [Math.sin(t * 0.3), 0.2];
        for (const k of [-1, 1]) { ell(fx + k * gu * 0.062, fy + gu * 0.04, gu * 0.02, gu * 0.012, 0, css(PINK, 0.55 + S.eye * 0.3)); eye(fx + k * gu * 0.042, fy, er, gl[0], gl[1], open); }
        const ex = Math.max(0, Math.sin(S.br + 1.2));
        if (S.eye > 0.5) { g.strokeStyle = css(INK); g.lineWidth = gu * 0.006; g.lineCap = 'round'; g.beginPath(); g.arc(fx, fy + gu * 0.03, gu * 0.022, 0.25, Math.PI - 0.25); g.stroke(); }
        else ell(fx, fy + gu * 0.046, gu * 0.008 + ex * gu * 0.004, gu * 0.006 + ex * gu * 0.007 * hush, 0, css(INK, 0.8));
        S.puffT -= dt; if (ex > 0.7 && S.puffT <= 0 && hush > 0.4 && night > 0.3) { S.puffT = 0.25; poofs.push({ x: fx + gu * 0.02, y: fy + gu * 0.03, vx: gu * 0.12 + R() * gu * 0.05, vy: -gu * 0.1, l: 0, m: 1.4, r: gu * 0.016, soft: true }); }
      }

      // mid hill, the moose on its crest
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, mY(x)); g.lineTo(W, H); g.closePath();
      const mg = g.createLinearGradient(0, H * 0.62, 0, H * 0.87); mg.addColorStop(0, css(kc(MID))); mg.addColorStop(1, css(mixc(kc(SHORE), hex('#c9f2ff'), deep * night * 0.25))); g.fillStyle = mg; g.fill();
      {
        const c = C.moose, e = sstep(0, 1, c.out); c.r = cu * 0.092; c.x = mix(L.mooseA, L.mooseB, e); c.y = mY(c.x) - c.r * 1.3; c.dir = c.want ? -1 : 1;
        if (c.out > 0.001) { const lk = look(c); ell(c.x, c.y + c.r * 1.52, c.r * 1.4, c.r * 0.12, 0, css(INK, 0.16)); drawMoose(c, t, lk[0], lk[1], hush * sstep(0.7, 1, c.out)); }
      }
      // trees of the middle distance
      const pc = kc(PINE), sn = kc(NEAR), bc = kc(BIRCH);
      const deer = C.deer; { const e = sstep(0, 1, deer.out); deer.r = cu * 0.07; deer.x = mix(L.deerA, L.deerB, e); deer.y = mix(mY(L.deerA) - deer.r * 0.42 + S.duck * deer.r * 0.8, L.pond.y + L.pond.ry * 0.2 - deer.r * 1.35, e); deer.dir = deer.want ? -1 : 1; }
      const drink = deer.out > 0.98 && deer.joy < 0.3 && S.noise < 0.1 ? 0.5 - 0.5 * Math.cos(t * 0.9) : 0;
      if (drink > 0.95 && R() < dt * 3) ripples.push({ x: deer.x - deer.r * 1.62, y: L.pond.y + L.pond.ry * 0.2, l: 0 });
      const deerLook = look(deer);
      { // the wood: pines and birches all along the way, with room left where someone lives
        const tw = W * (P ? 0.3 : 0.14);
        for (let i = Math.floor(oM / tw) - 1; i <= Math.floor((oM + W) / tw) + 1; i++) {
          const h = hash(i * 3.71 + 0.5), x = (i + 0.5 + (hash(i * 1.3) - 0.5) * 0.6) * tw - oM;
          if (h < 0.22 || Math.abs(x - L.owlX) < cu * 0.13 || (x > L.deerA - cu * 0.12 && x < L.deerA + cu * 0.17) || Math.abs(x - L.mooseB) < cu * 0.13) continue;
          if (h < 0.7) pine(x, mY(x) + 4, cu * (0.1 + hash(i * 7.7) * 0.08), pc, sn);
          else birch(x, mY(x) + 6, cu * (0.022 + hash(i * 2.2) * 0.008), H * (0.14 + hash(i * 4.1) * 0.14), (hash(i * 6.3) - 0.5) * 0.04, i * 17, bc, 3);
        }
      }
      if (deer.out < 0.5) { g.save(); g.beginPath(); g.rect(0, 0, W, mix(mY(L.deerA) - cu * 0.004, H, sstep(0.12, 0.45, deer.out))); g.clip(); drawDeer(deer, t, deerLook[0], deerLook[1], 0); g.restore(); }
      for (const p of (P ? [[0.86, 0.2], [0.98, 0.24]] : [[0.895, 0.2], [0.945, 0.25], [0.99, 0.2]])) pine(p[0] * W + L.pines, mY(p[0] * W + L.pines) + cu * 0.02, cu * p[1], pc, sn);
      { // the owl's birch, with one good branch
        const x = L.owlX, w = cu * 0.034, by = L.owlBranch, dirb = P ? 1 : -1;
        birch(x, mY(x) + 8, w, H * 0.04, 0.012, 91, bc, 0);
        g.strokeStyle = css(bc); g.lineWidth = w * 0.3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + w * 0.1, by + w * 0.5); g.quadraticCurveTo(x + dirb * w * 2.4, by + w * 0.2, x + dirb * w * 4.6, by - w * 0.5); g.stroke();
        g.strokeStyle = css(sn); g.lineWidth = w * 0.16; g.beginPath(); g.moveTo(x + dirb * w * 0.9, by + w * 0.18); g.quadraticCurveTo(x + dirb * w * 2.4, by + w * 0.02, x + dirb * w * 4.2, by - w * 0.52); g.stroke();
        const c = C.owl; c.r = cu * 0.036; c.x = x + dirb * w * 2.5; c.y = by + w * 0.08; const lk = look(c); drawOwl(c, t, lk[0], lk[1]);
      }

      // the pond keeps the sky
      {
        const p = L.pond; g.save(); g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, TAU); g.clip();
        const pg = g.createLinearGradient(0, p.y - p.ry, 0, p.y + p.ry); pg.addColorStop(0, css(mixc(kc(POND), kc(SKY_B), 0.45))); pg.addColorStop(1, css(kc(POND))); g.fillStyle = pg; g.fillRect(p.x - p.rx, p.y - p.ry, p.rx * 2, p.ry * 2);
        if (deep > 0.02) { g.globalCompositeOperation = 'lighter'; const cols = [hex('#55f0c4'), hex('#ff8fd6'), hex('#9d8cff')]; for (let i = 0; i < 3; i++) { al(deep * night * 0.3); ell(p.x + Math.sin(t * 0.2 + i * 2) * p.rx * 0.4 + (i - 1) * p.rx * 0.45, p.y + (i - 1) * p.ry * 0.3, p.rx * 0.45, p.ry * 0.3, 0, css(cols[i])); } g.globalCompositeOperation = 'source-over'; al(1); }
        for (let i = 0; i < 16; i++) { const a = night * hush * (0.4 + 0.6 * Math.sin(t * (1 + hash(i) * 2) + i)); if (a > 0.03) { g.fillStyle = css(CREAM, a); g.fillRect(p.x + (hash(i * 3.3) * 2 - 1) * p.rx * 0.85, p.y + (hash(i * 5.1) * 2 - 1) * p.ry * 0.7, u * 0.003, u * 0.0022); } }
        if (Math.abs(mx - p.x) < p.rx) { g.globalCompositeOperation = 'lighter'; al((1 - dawn) * (0.35 + hush * 0.3)); g.drawImage(GLOW.cool, mx - mr * 1.1, p.y - p.ry * 1.1, mr * 2.2, p.ry * 2.2); g.globalCompositeOperation = 'source-over'; al(1); }
        g.lineWidth = Math.max(1, u * 0.002);
        for (const r of ripples) { const f = r.l / 2.2; g.strokeStyle = css(CREAM, (1 - f) * 0.7); g.beginPath(); g.ellipse(r.x, r.y, p.rx * 0.25 * f + 2, p.ry * 0.5 * f + 1, 0, 0, TAU); g.stroke(); }
        g.restore(); g.strokeStyle = css(kc(NEAR), 0.75); g.lineWidth = u * 0.005; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, Math.PI * 1.02, TAU * 0.99); g.stroke();
      }
      if (deer.out >= 0.5) { ell(deer.x, deer.y + deer.r * 1.4, deer.r * 1.1, deer.r * 0.1, 0, css(INK, 0.14)); drawDeer(deer, t, deerLook[0], deerLook[1], drink); }

      // the shore: a fox behind a snowy boulder
      {
        const c = C.fox, e = c.out, rise = sstep(0, 0.28, e), go = sstep(0.22, 1, e); c.r = cu * 0.058; c.dir = c.want || e < 0.02 ? 1 : -1;
        c.x = mix(L.foxA, L.foxB, go); c.y = L.shore - c.r * 0.9 + (1 - rise) * c.r * (0.62 + S.duck * 0.9);
        const lk = look(c); if (e > 0.3) ell(c.x, L.shore + c.r * 0.03, c.r * 1.1, c.r * 0.1, 0, css(INK, 0.14 * go));
        const bx = L.foxA - cu * 0.01, bw = cu * 0.14, bh = cu * 0.1, by = L.shore + cu * 0.02;
        g.save(); g.beginPath(); g.rect(0, -H, W, H + by); g.clip(); drawFox(c, t, lk[0], lk[1]); g.restore();
        g.beginPath(); g.moveTo(bx - bw, by); g.bezierCurveTo(bx - bw * 0.9, by - bh * 1.3, bx + bw * 0.7, by - bh * 1.35, bx + bw, by); g.closePath(); g.fillStyle = css(mixc(kc(MID), INK, 0.25)); g.fill();
        g.beginPath(); g.moveTo(bx - bw * 0.86, by - bh * 0.5); g.bezierCurveTo(bx - bw * 0.7, by - bh * 1.32, bx + bw * 0.6, by - bh * 1.36, bx + bw * 0.86, by - bh * 0.5); g.bezierCurveTo(bx + bw * 0.4, by - bh * 0.78, bx - bw * 0.4, by - bh * 0.6, bx - bw * 0.86, by - bh * 0.5); g.fillStyle = css(kc(NEAR)); g.fill();
      }
      // two near birches frame the stage
      for (const b of [[0.05, 0.04, 0.02, 33], [0.92, 0.04, -0.02, 57], [0.02, 0.47, 0.015, 71], [0.96, 0.47, -0.025, 13], [P ? 0.04 : 0.045, 1, 0.02, 33], [P ? 0.955 : 0.86, 1, -0.025, 57]]) { const x = b[0] * W + 0.9 * D * b[1] - oF; if (x > -cu * 0.2 && x < W + cu * 0.2) birch(x, H * 0.91, cu * 0.052, -H * 0.05, b[2], b[3], bc, 0); }

      // lights rise out of the snow; a few of them take a liking to you
      const slow = has && S.pn < 0.08;
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i]; m.ax -= (dc * 0.9) / W; if (m.ax < -0.05) { m.ax += 1.1; m.x = -1; } else if (m.ax > 1.05) { m.ax -= 1.1; m.x = -1; } else if (m.x >= 0) m.x -= dc * 0.9;
        const a = sstep(m.th, m.th + 0.9, S.calm) * (1 - dawn) * (0.5 + 0.5 * Math.sin(t * 2.2 * m.sp + m.ph));
        let tx = (m.ax + Math.sin(t * 0.21 * m.sp + m.ph) * 0.05) * W, ty = (m.ay - sstep(m.th, m.th + 6, S.calm) * 0.22 + Math.cos(t * 0.33 * m.sp + m.ph) * 0.04) * H;
        if (m.pet && slow && a > 0.05) { tx = st.px + Math.cos(t * 1.2 * m.sp + m.ph) * cu * 0.07; ty = st.py + Math.sin(t * 1.5 * m.sp + m.ph) * cu * 0.05; }
        if (m.x < 0) { m.x = tx; m.y = ty; } m.x += (tx - m.x) * Math.min(1, dt * 1.6); m.y += (ty - m.y) * Math.min(1, dt * 1.6);
        if (a > 0.02) { glow(m.k, m.x, m.y, cu * 0.022, a * 0.9); g.fillStyle = css(CREAM, a); g.fillRect(m.x - 1, m.y - 1, 2, 2); }
      }

      // behind the near drift: the hare, and the troll with its lantern
      {
        const c = C.hare, e = sstep(0, 1, c.out); c.r = cu * 0.043; c.x = L.hareX; const crest = nY(c.x);
        c.y = mix(crest + c.r * (1.55 + S.duck * 0.85), crest - c.r * 0.55, e); const lk = look(c); drawHare(c, t, lk[0], lk[1]);
      }
      const tr = C.troll;
      {
        const c = tr, e = sstep(0, 1, c.out); c.r = cu * 0.05; c.x = L.trollX; const crest = nY(c.x);
        c.y = mix(crest + c.r * (0.72 + S.duck * 1.2), crest - c.r * 0.7, e);
        const lxp = c.x + c.r * 1.5, lyp = c.y - c.r * (0.1 + e * 1.0 + c.joy * 0.35), fl = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.3), gl = (0.25 + e * 0.75) * (1 - S.duck * 0.6) * (1 - dawn * 0.7);
        glow('warm', lxp, lyp, c.r * (2.4 + e * 3 + c.joy * 1.5) * fl, gl * (0.26 + 0.2 * night));
        if (env.troll) {
          const lk = look(c);
          if (e > 0.3) { g.strokeStyle = css(hex('#5f7a3c')); g.lineWidth = c.r * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(c.x + c.r * 0.7, c.y + c.r * 0.3); g.lineTo(lxp - c.r * 0.1, lyp + c.r * 0.5); g.stroke(); }
          env.troll(g, c.x, c.y, c.r, t, { lx: lk[0], ly: lk[1], bl: c.bl, jump: c.joy * 0.6, rot: Math.sin(t * 1.3) * 0.05 + c.joy * Math.sin(t * 9) * 0.06 });
          al(1);
        }
        if (e > 0.3 || !env.troll) { g.strokeStyle = css(INK); g.lineWidth = c.r * 0.06; g.beginPath(); g.moveTo(lxp, lyp - c.r * 0.42); g.lineTo(lxp, lyp - c.r * 0.28); g.stroke(); ell(lxp, lyp, c.r * 0.22, c.r * 0.3, 0, css(mixc(ORANGE, YEL, 0.4 + 0.3 * fl))); ell(lxp, lyp, c.r * 0.1, c.r * 0.17, 0, css(hex('#fff3c4'))); g.fillStyle = css(INK); g.fillRect(lxp - c.r * 0.2, lyp - c.r * 0.33, c.r * 0.4, c.r * 0.07); g.fillRect(lxp - c.r * 0.2, lyp + c.r * 0.27, c.r * 0.4, c.r * 0.07); }
      }
      // the near drift, and frost flowers that open in the quiet
      const nc = mixc(kc(NEAR), hex('#e6fbff'), deep * night * 0.3);
      g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, nY(x)); g.lineTo(W, H); g.closePath();
      const ng = g.createLinearGradient(0, H * 0.85, 0, H); ng.addColorStop(0, css(nc)); ng.addColorStop(1, css(mixc(nc, kc(MID), 0.5))); g.fillStyle = ng; g.fill();
      glow('warm', tr.x + tr.r * 1.2, nY(tr.x) + tr.r * 0.4, tr.r * 3.2, sstep(0, 1, tr.out) * 0.14 * night);
      const FC = [[PINK, hex('#fbd3dc'), YEL], [LAV, hex('#d9d2f6'), ORANGE], [hex('#8fdcc0'), hex('#d2f3e6'), PINK]];
      { const fw = W * (P ? 0.4 : 0.17);
        for (let i = Math.floor(oN / fw) - 1; i <= Math.floor((oN + W) / fw) + 1; i++) {
          const x = (i + 0.5 + (hash(i * 9.1) - 0.5) * 0.7) * fw - oN, k = ((i % 3) + 3) % 3, th = 0.25 + k * 0.2;
          if (hash(i * 2.7) < 0.2 || Math.abs(x - L.hareX) < cu * 0.09 || Math.abs(x - L.trollX) < cu * 0.13) continue;
          flower(x, nY(x) + cu * 0.02, cu * (0.06 + hash(i * 3.7) * 0.03), sstep(th, th + 0.3, hush) * (1 - S.duck * 0.85), FC[k], t, i * 1.9, night);
        } }

      // snow that stops in mid-air when you do
      const fall = Math.pow(1 - hush, 1.5) * (1 + S.noise * 2.5) + dawn * 0.3, wind = clamp(st.sv || 0, -1, 1) * 0.3 + (st.tx || 0) * 0.1;
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]; f.y += (0.035 + 0.1 * f.z) * fall * dt; f.x += (Math.sin(t * 0.6 + f.ph) * 0.012 + wind) * (fall + 0.03) * dt - (dc / W) * (0.35 + f.z * 0.8);
        if (f.y > 1.02) { f.y = -0.02; f.x = R(); } if (f.x > 1.02) f.x -= 1.04; if (f.x < -0.02) f.x += 1.04;
        const r = u * (0.0016 + f.z * 0.0032), tw = hush > 0.5 ? 0.55 + 0.45 * Math.sin(t * (2 + f.z * 3) + f.ph * 3) : 1;
        g.fillStyle = css(WHITE, (0.35 + f.z * 0.55) * tw); g.beginPath(); g.arc(f.x * W, f.y * H, r, 0, TAU); g.fill();
        if (hush > 0.6 && tw > 0.96 && f.z > 0.5) { g.fillRect(f.x * W - r * 3, f.y * H - 0.5, r * 6, 1); g.fillRect(f.x * W - 0.5, f.y * H - r * 3, 1, r * 6); }
      }
      for (const p of poofs) { const f = p.l / p.m; g.fillStyle = css(WHITE, (1 - f) * (p.soft ? 0.35 : 0.8)); g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + f * (p.soft ? 2.4 : 1)), 0, TAU); g.fill(); }
      for (const s of sparks) { const f = s.l / s.m, a = Math.sin(f * Math.PI), r = cu * 0.012 * a; g.fillStyle = css(hex('#fff3c4'), a); g.fillRect(s.x - r * 2, s.y - r * 0.25, r * 4, r * 0.5); g.fillRect(s.x - r * 0.25, s.y - r * 2, r * 0.5, r * 4); }
      for (const r of rings) { const f = r.l / 0.9; g.strokeStyle = css(WHITE, (1 - f) * 0.8); g.lineWidth = u * 0.006 * (1 - f) + 1; g.beginPath(); g.arc(r.x, r.y, u * 0.03 + f * u * 0.3, 0, TAU); g.stroke(); }
      if (dawn > 0.01) { g.fillStyle = css(hex('#ffe9c9'), dawn * 0.22); g.fillRect(0, 0, W, H); }
      g.restore();
    }

    // a tap is a clap in a quiet room
    function down(x, y) {
      S.bang = 1; rings.push({ x, y, l: 0 });
      if (!reduce) for (let i = 0; i < 10; i++) poofs.push({ x: x + (R() - 0.5) * 30, y: y + (R() - 0.5) * 20, vx: (R() - 0.5) * 260, vy: -R() * 200, l: 0, m: 0.5 + R() * 0.4, r: 3 + R() * 5 });
      S.on = true; hiss(0.25, 0.14, 1800, 300); blip(180, 0.18, 0.08, 'sine', 70);
    }
    function dispose() { if (S.snd) { S.snd.stop(); S.snd = null; } }
    return { draw, down, dispose };
  }

  (window.BB_CHAPTERS = window.BB_CHAPTERS || {}).hush = { name: 'The Hush', create };
})();
