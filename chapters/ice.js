/*
 * Bloody Brilliant · chapter module: UNDER THE ICE
 * ---------------------------------------------------------------------------
 * The only chapter seen from straight above. You stand on a frozen lake and the screen is
 * the ice, white with rime. Dark shapes move underneath. Rub the rime away with the cursor
 * or a finger and you get a window into the water: fish gather under it to look back at you,
 * jellyfish glow, a Viking ship lies on the bottom with an octopus in a helmet on its deck,
 * the child swims up in its diving mask and wipes a window from below, and something very
 * long takes a very long time to pass. The rime grows back. Knock and the fish scatter.
 * Press and hold and the ice cracks, then breaks: a seal comes up for air, or a fish jumps.
 * At the end the whole lake breaks up into light.
 *
 * No text is ever drawn (see CLAUDE.md). No pixels are ever read back from a canvas.
 *
 * Self-contained like chapters/hush.js: it does not touch index.html. chapters/lab.html?c=ice runs it.
 *
 * Contract
 *   BB_CHAPTERS.ice.create(env) -> { draw(g, st), down(x, y), up(x, y), dispose() }
 *   env  { seed, reduce, audio() -> { ac, out } | null, pal(g, x, y, r, t, o) | null }
 *   The companion is the child, drawn by chapters/pal.js (BB_PAL) when it is loaded: here as a diver with a mask, and an air tank.
 *   Music and recorded effects come from chapters/sound.js (BB_SOUND) and assets/audio/ice/: they play backwards while
 *   you scroll back. A host with its own music passes env.bed = false; env.samples = false leaves only the synth.
 *        pal takes the options listed in chapters/pal.js (lx, ly, bl, wave, swim, reach).
 *   st   { W, H, t, dt, q, A, px, py }
 *        px, py  the cursor, or the finger while it touches; px < -999 when there is neither
 *        the rest as in chapters/hush.js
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

  const CREAM = hex('#f4eedd'), INK = hex('#1c2333'), ORANGE = hex('#ee5a2c'), PINK = hex('#f2a6b8'), YEL = hex('#f6c333');
  const TEAL = hex('#47c2b1'), MINT = hex('#8fdcc0'), LAV = hex('#a99be0'), BLUE = hex('#2f4db8'), BROWN = hex('#8a5a3c');
  const WATER = hex('#12406f'), DEEP = hex('#06153a'), ICE = hex('#dcefff'), WHITE = hex('#fbfdff');
  const SPAN = 3.2; // screens of lake that pass under you during the chapter
  const PF = 0.9, PB = 0.85, PJ = 0.6; // how fast the fish, the bottom and the deep follow the ice: that difference is the depth

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function sprite(c, hard) {
    const cv = canvas(64, 64), x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, css(c, 1)); gr.addColorStop(hard ? 0.55 : 0.25, css(c, hard ? 0.85 : 0.4)); gr.addColorStop(1, css(c, 0));
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return cv;
  }

  function create(env) {
    env = env || {};
    const seed = ((env.seed | 0) || 1234) ^ 0x2c1b3c6d, R = rng(seed), reduce = !!env.reduce;
    let g = null, GA = 1;
    const al = (a) => { g.globalAlpha = clamp(a * GA, 0, 1); };
    const TROLL = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.draw) || env.pal || null, LAN = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.LANTERN) || [-0.36, 1.37]; // the companion is the child now (the troll was too scary for the smallest)
    const ell = (x, y, rx, ry, rot, fill) => { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); g.fillStyle = fill; g.fill(); };
    const circ = (x, y, r, fill) => ell(x, y, r, r, 0, fill);
    const GLOW = { cool: sprite(hex('#bff4ff')), pink: sprite(hex('#ffb8e6')), warm: sprite(hex('#ffe08a')), white: sprite(hex('#ffffff')), sand: sprite(hex('#d8c79a')) }, BRUSH = sprite(hex('#ffffff'), true);
    const glow = (k, x, y, r, a) => { if (a <= 0.003) return; g.globalCompositeOperation = 'lighter'; al(a); g.drawImage(GLOW[k], x - r, y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; al(1); };

    // ---------------------------------------------------------------- state
    const S = { W: 0, H: 0, u: 1, M: null, Mx: null, M2: null, M2x: null, T: null, Tx: null, tex: null, surf: null, frac: 0, regrow: 0, ts: 0.5, lx: -9999, ly: -9999, rub: 0, win: { x: 0, y: 0, s: 0 }, press: null, holes: [], scars: [], knocks: [], dust: [], drops: [], peek: 0, nHoles: 0, trBl: 0, snd: null, on: false, pv: 0 };
    const FCOL = [[ORANGE, YEL], [YEL, ORANGE], [PINK, LAV], [MINT, TEAL], [CREAM, ORANGE], [LAV, BLUE]];
    const fishes = []; for (let i = 0; i < 34; i++) fishes.push({ lx: R(), wy: 0.1 + R() * (0.8 + SPAN * PF), sp: (0.03 + R() * 0.05) * (R() < 0.5 ? -1 : 1), s: 0.016 + R() * 0.016, ph: R() * TAU, c: FCOL[i % FCOL.length], x: null, y: 0, a: 0, sc: 0, sx: 0, sy: 0, ring: R() * TAU, rr: 0.05 + R() * 0.08 });
    const jellies = []; for (let i = 0; i < 9; i++) jellies.push({ x: 0.08 + R() * 0.84, wy: 0.3 + R() * (0.6 + SPAN * PJ), r: 0.035 + R() * 0.04, ph: R() * TAU, k: ['pink', 'cool', 'warm'][i % 3] });
    const marks = []; for (let i = 0; i < 46; i++) marks.push({ x: R(), wy: R() * (1 + SPAN), k: R() < 0.4 ? 1 : 0, a: R() * TAU, s: 0.4 + R(), n: 3 + ((R() * 5) | 0), sd: R() * 99 });
    const props = []; for (let i = 0; i < 30; i++) props.push({ x: 0.05 + R() * 0.9, wy: 0.25 + R() * (0.7 + SPAN * PB), k: i % 3, s: 0.7 + R() * 0.6, sd: R() * 99, a: R() * TAU });
    const finale = makeCracks(15, 8, 0.8);

    function makeCracks(n, segs, jit) {
      const rays = [];
      for (let i = 0; i < n; i++) {
        let a = (i / n) * TAU + (R() - 0.5) * 0.5; const pts = [[0, 0]], br = [];
        for (let k = 1; k <= segs; k++) { a += (R() - 0.5) * jit; const r = (k / segs) * (0.85 + R() * 0.3), p = [Math.cos(a) * r, Math.sin(a) * r]; pts.push(p); if (k > 1 && k < segs && R() < 0.5) { const b = a + (R() < 0.5 ? 1 : -1) * (0.5 + R() * 0.6), l = 0.12 + R() * 0.2; br.push([k, p[0] + Math.cos(b) * l, p[1] + Math.sin(b) * l]); } }
        rays.push({ pts, br });
      }
      return rays;
    }

    // ---------------------------------------------------------------- sound (optional)
    const FAYC = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.fay) || null; // the little one who brings the reader's doodle along (see pal.js)
    const nextCoat = () => { const P = typeof window !== 'undefined' && window.BB_PAL; if (P && P.nextCoat) P.nextCoat(); return true; }; // a tap on the child changes its raincoat
    function sound() {
      if (S.snd) return S.snd; const a = env.audio && env.audio(); if (!a) return null;
      const ac = a.ac, out = ac.createGain(); out.connect(a.out);
      const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const band = (f, q) => { const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const gn = ac.createGain(); gn.gain.value = 0; n.connect(bp); bp.connect(gn); gn.connect(out); n.start(0, Math.random()); return { n, bp, gn }; };
      const wind = band(380, 0.5), rub = band(2400, 2.2);
      const deep = ac.createGain(); deep.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; deep.connect(lp); lp.connect(out);
      const osc = [98, 146.83, 220].map((f, i) => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.detune.value = (i - 1) * 5; o.connect(deep); o.start(); return o; });
      const tape = (typeof window !== 'undefined' && window.BB_SOUND && env.samples !== false) ? window.BB_SOUND.create(ac, out, { dir: 'ice', bed: env.bed !== false, sfx: ['knock', 'crack', 'break', 'seal', 'serpent', 'bubbles', 'fish', 'finale', 'kid/hum', 'kid/giggle'] }) : null;
      S.snd = { ac, out, nb, wind, rub, deep, tape, stop() { try { if (tape) tape.stop(); osc.forEach((o) => o.stop()); wind.n.stop(); rub.n.stop(); out.disconnect(); } catch (e) {} } };
      return S.snd;
    }
    // a recorded effect (chapters/sound.js); false while it is not there, so a synth can stand in
    const smp = (name, vol, o) => { const s = sound(); return !!(s && s.tape && s.tape.play(name, vol, o)); };
    function blip(f, dur, vol, type, to, delay) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), og = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
      og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(vol, t0 + 0.008); og.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
      o.connect(og); og.connect(s.out); o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function hiss(dur, vol, f0, f1) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime, n = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain();
      n.buffer = s.nb; f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
      ng.gain.setValueAtTime(vol, t0); ng.gain.exponentialRampToValueAtTime(0.0008, t0 + dur); n.connect(f); f.connect(ng); ng.connect(s.out); n.start(t0, Math.random()); n.stop(t0 + dur + 0.05);
    }
    // lake ice sings when it cracks: a quick falling chirp
    const pew = (v) => { smp('crack', 0.3 * v, { rate: 0.85 + R() * 0.4, gap: 700 }); blip(2600 + R() * 1200, 0.22, 0.05 * v, 'sine', 240); hiss(0.08, 0.1 * v, 5000, 1500); };

    // ---------------------------------------------------------------- the rime on the ice
    function setup(W, H) {
      S.W = W; S.H = H; S.u = Math.min(W, H);
      // the rime is drawn at half the device's resolution: sharp enough for frost, cheap enough for a phone
      const d = +(g.getTransform && g.getTransform().a) || 1, ts = S.ts = clamp(d / 2, 0.5, 1);
      const mw = Math.ceil(W / 4), mh = Math.ceil(H / 4), tw = Math.ceil(W * ts), th = Math.ceil(H * ts);
      S.M = canvas(mw, mh); S.Mx = S.M.getContext('2d'); S.M2 = canvas(mw, mh); S.M2x = S.M2.getContext('2d');
      S.Mx.fillStyle = '#fff'; S.Mx.fillRect(0, 0, mw, mh);
      S.T = canvas(tw, th); S.Tx = S.T.getContext('2d');
      // the rime itself: milky, thin in places, with feathers of frost. It tiles top to bottom, so it can scroll for ever.
      const tex = canvas(tw, th), x = tex.getContext('2d'), r2 = rng(seed ^ 0x77), sc = (S.u * ts) / 380;
      const tile = (y, ext, fn) => { fn(y); if (y < ext) fn(y + th); if (y > th - ext) fn(y - th); };
      const blot = (px, py, r, c0, c1) => { const gr = x.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, c0); gr.addColorStop(1, c1); x.fillStyle = gr; x.fillRect(px - r, py - r, r * 2, r * 2); };
      x.fillStyle = 'rgb(232,242,253)'; x.fillRect(0, 0, tw, th);
      for (let i = 0; i < 46; i++) { const px = r2() * tw, r = (40 + r2() * 110) * sc, w = r2() < 0.55; tile(r2() * th, r, (y) => blot(px, y, r, w ? 'rgba(255,255,255,0.5)' : 'rgba(150,186,230,0.3)', w ? 'rgba(255,255,255,0)' : 'rgba(150,186,230,0)')); }
      x.globalCompositeOperation = 'destination-out'; // thin patches: what is underneath looms through
      for (let i = 0; i < 16; i++) { const px = r2() * tw, r = (50 + r2() * 120) * sc, k = 0.05 + r2() * 0.13; tile(r2() * th, r, (y) => blot(px, y, r, 'rgba(0,0,0,' + k.toFixed(2) + ')', 'rgba(0,0,0,0)')); }
      x.globalCompositeOperation = 'source-over'; x.lineCap = 'round';
      // a feather: a bent quill with barbs that get shorter towards the tip
      const feather = (px, py, a, len, w, bend) => {
        const n = Math.max(6, (len / (5 * sc)) | 0); let cx = px, cy = py;
        x.moveTo(cx, cy);
        for (let k = 1; k <= n; k++) {
          const f = k / n, aa = a + bend * f * f; cx += Math.cos(aa) * len / n; cy += Math.sin(aa) * len / n; x.lineTo(cx, cy);
          const bl = len * 0.3 * (1 - f) * (0.6 + 0.4 * Math.sin(k * 2.1 + w)) + sc;
          for (const sd of [-1, 1]) { const ba = aa + sd * (0.75 + 0.2 * f), ex = cx + Math.cos(ba) * bl, ey = cy + Math.sin(ba) * bl; x.moveTo(cx, cy); x.lineTo(ex, ey); if (bl > 9 * sc) for (const s2 of [-1, 1]) { const mx = mix(cx, ex, 0.55), my = mix(cy, ey, 0.55); x.moveTo(mx, my); x.lineTo(mx + Math.cos(ba + s2 * 0.8) * bl * 0.35, my + Math.sin(ba + s2 * 0.8) * bl * 0.35); } }
          x.moveTo(cx, cy);
        }
      };
      for (let i = 0; i < 26; i++) {
        const px = r2() * tw, a0 = r2() * TAU, len = (26 + r2() * r2() * 110) * sc, n = 2 + ((r2() * 4) | 0), sp = 0.5 + r2() * 0.5, fs = []; for (let k = 0; k < n; k++) fs.push([a0 + (k - (n - 1) / 2) * sp, len * (0.6 + r2() * 0.4), r2() * 9, (r2() - 0.5) * 1.3]);
        tile(r2() * th, len * 1.2, (y) => { for (const pass of [0, 1]) { x.beginPath(); for (const f of fs) feather(px + (pass ? 0 : sc * 1.2), y + (pass ? 0 : sc * 1.2), f[0], f[1], f[2], f[3]); x.strokeStyle = pass ? 'rgba(255,255,255,0.95)' : 'rgba(104,150,212,0.34)'; x.lineWidth = (pass ? 1.1 : 2.4) * sc; x.stroke(); } });
      }
      for (let i = 0; i < 1400; i++) { x.fillStyle = r2() < 0.6 ? 'rgba(255,255,255,0.75)' : 'rgba(130,172,226,0.35)'; x.fillRect(r2() * tw, r2() * th, sc * 1.2, sc * 1.2); }
      for (let i = 0; i < 60; i++) { const px = r2() * tw, py = r2() * th, r = (2 + r2() * 4) * sc; x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = sc * 0.8; x.beginPath(); for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI + px; x.moveTo(px - Math.cos(a) * r, py - Math.sin(a) * r); x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.stroke(); }
      S.tex = tex; S.surf = null; S.frac = 0;
    }
    function wipe(x0, y0, x1, y1, rad, k) {
      const m = S.Mx, d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (rad * 0.4))), r = rad / 4;
      m.globalCompositeOperation = 'destination-out'; m.globalAlpha = k;
      for (let i = 1; i <= n; i++) { const f = i / n; m.drawImage(BRUSH, mix(x0, x1, f) / 4 - r, mix(y0, y1, f) / 4 - r, r * 2, r * 2); }
      m.globalCompositeOperation = 'source-over'; m.globalAlpha = 1;
    }
    function scrollMask(surf, dt) {
      if (S.surf == null) S.surf = surf;
      S.frac += (surf - S.surf) / 4; S.surf = surf;
      const dy = S.frac > 0 ? Math.floor(S.frac) : Math.ceil(S.frac);
      if (dy) { // the rime belongs to the lake, so it scrolls with it; what comes into view is untouched
        S.frac -= dy; const mw = S.M.width, mh = S.M.height, b = S.M2x;
        b.clearRect(0, 0, mw, mh); b.drawImage(S.M, 0, -dy); b.fillStyle = '#fff'; if (dy > 0) b.fillRect(0, mh - dy, mw, dy); else b.fillRect(0, 0, mw, -dy);
        const c = S.M, cx = S.Mx; S.M = S.M2; S.Mx = S.M2x; S.M2 = c; S.M2x = cx;
      }
      S.regrow += dt; if (S.regrow > 0.25) { S.regrow = 0; S.Mx.globalAlpha = 0.017; S.Mx.fillStyle = '#fff'; S.Mx.fillRect(0, 0, S.M.width, S.M.height); S.Mx.globalAlpha = 1; }
    }

    // ---------------------------------------------------------------- hands on the ice
    function knock(x, y) {
      S.knocks.push({ x, y, l: 0 });
      for (const f of fishes) if (f.x != null) { const d = Math.hypot(f.x - x, f.sy - y); if (d < S.u * 0.45) { f.sc = 1; f.kx = (f.x - x) / (d + 1); f.ky = (f.sy - y) / (d + 1); } }
      if (!smp('knock', 0.6, { rate: 0.9 + R() * 0.25 })) { blip(210, 0.12, 0.1, 'sine', 120); hiss(0.05, 0.08, 1800, 700); }
    }
    function breakIce(p) {
      const u = S.u; S.nHoles++;
      S.holes.push({ x: p.x, wy: p.wy, cr: p.cr, age: 0, kind: S.nHoles % 2 ? 'seal' : 'fish', bl: 0, done: false, leap: R() * TAU });
      wipe(p.x, p.wy - S.surf, p.x, p.wy - S.surf, u * 0.27, 1);
      for (let i = 0; i < (reduce ? 6 : 16); i++) { const a = R() * TAU, v = u * (0.15 + R() * 0.5); S.drops.push({ x: p.x, y: p.wy - S.surf, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, m: 0.5 + R() * 0.5 }); }
      if (!smp('break', 0.65)) { hiss(0.6, 0.2, 900, 220); pew(1.4); } blip(140, 0.4, 0.12, 'sine', 60);
    }
    function down(x, y) { S.on = true; if (S.surf == null) return; if (FAYC && FAYC.down(x, y)) return; if (S.palAt && Math.hypot(x - S.palAt[0], y - S.palAt[1]) < S.palAt[2] && nextCoat()) smp('kid/hum', 0.3, { rate: 0.8, gap: 500 }); // a curious hum from under the ice
      S.press = { x, y, wy: y + S.surf, t: 0, cr: makeCracks(9, 5, 0.42), said: 0 }; }
    function up() {
      const p = S.press; if (!p) return; S.press = null;
      if (p.t < 0.25) knock(p.x, p.y);
      if (p.t > 0.3) S.scars.push({ x: p.x, wy: p.wy, cr: p.cr, gr: sstep(0.25, 1.25, p.t), age: 0 });
    }

    // ---------------------------------------------------------------- drawing: creatures seen from above
    function eye(x, y, r, lx, ly, open) {
      if (open < 0.25) { g.strokeStyle = css(INK); g.lineWidth = Math.max(1, r * 0.3); g.lineCap = 'round'; g.beginPath(); g.arc(x, y - r * 0.2, r * 0.8, 0.3, Math.PI - 0.3); g.stroke(); return; }
      ell(x, y, r, r * open, 0, css(CREAM)); circ(x + lx * r * 0.36, y + ly * r * 0.36, r * 0.55, css(INK)); circ(x + lx * r * 0.36 - r * 0.2, y + ly * r * 0.36 - r * 0.22, r * 0.18, '#fff');
    }
    function fish(x, y, s, ang, wag, c) {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.save(); g.translate(-s * 0.85, 0); g.rotate(wag * 0.55); g.beginPath(); g.moveTo(s * 0.1, 0); g.lineTo(-s * 0.7, -s * 0.45); g.lineTo(-s * 0.45, 0); g.lineTo(-s * 0.7, s * 0.45); g.closePath(); g.fillStyle = css(c[1]); g.fill(); g.restore();
      ell(s * 0.1, -s * 0.42, s * 0.3, s * 0.13, -0.55 - wag * 0.2, css(c[1])); ell(s * 0.1, s * 0.42, s * 0.3, s * 0.13, 0.55 - wag * 0.2, css(c[1]));
      ell(0, 0, s, s * 0.42, 0, css(c[0])); ell(-s * 0.2, 0, s * 0.13, s * 0.36, 0, css(c[1])); ell(-s * 0.55, 0, s * 0.08, s * 0.24, 0, css(c[1]));
      for (const k of [-1, 1]) { circ(s * 0.62, k * s * 0.24, s * 0.11, css(CREAM)); circ(s * 0.66, k * s * 0.25, s * 0.055, css(INK)); }
      g.restore();
    }
    function jelly(x, y, r, t, j) {
      const pul = 0.5 + 0.5 * Math.sin(t * 1.6 + j.ph), rr = r * (0.86 + 0.14 * pul), c = j.k === 'pink' ? hex('#ffb8e6') : j.k === 'cool' ? hex('#bff4ff') : hex('#ffe9a8');
      glow(j.k, x, y, rr * 3.2, 0.5 + 0.25 * pul);
      g.strokeStyle = css(c, 0.55); g.lineWidth = Math.max(1, r * 0.06); g.lineCap = 'round';
      for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + j.ph, l = rr * (1.5 + 0.35 * Math.sin(t * 2 + k)); g.beginPath(); g.moveTo(x + Math.cos(a) * rr * 0.8, y + Math.sin(a) * rr * 0.8); g.quadraticCurveTo(x + Math.cos(a + 0.3) * l, y + Math.sin(a + 0.3) * l, x + Math.cos(a + 0.15 * Math.sin(t + k)) * l * 1.25, y + Math.sin(a + 0.15 * Math.sin(t + k)) * l * 1.25); g.stroke(); }
      circ(x, y, rr, css(c, 0.5)); circ(x, y, rr * 0.62, css(WHITE, 0.45));
      g.strokeStyle = css(WHITE, 0.7); g.lineWidth = Math.max(1, r * 0.05); for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + j.ph; g.beginPath(); g.ellipse(x + Math.cos(a) * rr * 0.26, y + Math.sin(a) * rr * 0.26, rr * 0.2, rr * 0.12, a, 0, TAU); g.stroke(); }
    }
    function ship(cx, cy, L, t, look) {
      const w = L * 0.15;
      g.save(); g.translate(cx, cy); g.rotate(-0.32);
      g.globalAlpha *= 0.55; g.drawImage(GLOW.sand, -L * 0.8, -w * 3.2, L * 1.7, w * 7.2); g.globalAlpha /= 0.55;
      g.strokeStyle = css(hex('#3f9a7c'), 0.8); g.lineWidth = L * 0.012; g.lineCap = 'round';
      for (let k = 0; k < 9; k++) { const kx = (hash(k * 3.1) - 0.5) * L * 1.3, ky = (hash(k * 5.7) < 0.5 ? -1 : 1) * w * (1.5 + hash(k) * 1.2), sw = Math.sin(t * 0.9 + k) * L * 0.02; g.beginPath(); g.moveTo(kx, ky); g.bezierCurveTo(kx + L * 0.03 + sw, ky - L * 0.04, kx - L * 0.03 + sw, ky - L * 0.09, kx + sw * 2.5, ky - L * 0.14); g.stroke(); }
      const hull = (s) => { g.beginPath(); g.moveTo(-L * 0.5 * s, 0); g.bezierCurveTo(-L * 0.3 * s, -w * 1.25 * s, L * 0.3 * s, -w * 1.25 * s, L * 0.5 * s, 0); g.bezierCurveTo(L * 0.3 * s, w * 1.25 * s, -L * 0.3 * s, w * 1.25 * s, -L * 0.5 * s, 0); g.closePath(); };
      hull(1); g.fillStyle = css(mixc(BROWN, INK, 0.25)); g.fill(); hull(0.9); g.fillStyle = css(hex('#b07a4f')); g.fill();
      g.strokeStyle = css(mixc(BROWN, INK, 0.25), 0.8); g.lineWidth = L * 0.008; for (let k = -4; k <= 4; k++) { const x = k * L * 0.085, hw = w * 0.8 * Math.sqrt(1 - (k / 5.4) * (k / 5.4)); g.beginPath(); g.moveTo(x, -hw); g.lineTo(x, hw); g.stroke(); }
      // the sail, fallen across the deck
      g.save(); g.translate(L * 0.06, -w * 0.2); g.rotate(0.5); g.strokeStyle = css(mixc(BROWN, INK, 0.4)); g.lineWidth = L * 0.018; g.beginPath(); g.moveTo(-L * 0.02, w * 0.9); g.lineTo(L * 0.05, -w * 2.3); g.stroke();
      for (let k = 0; k < 6; k++) { g.fillStyle = css(k % 2 ? CREAM : hex('#d6312b'), 0.92); g.beginPath(); g.moveTo(-L * 0.17 + k * L * 0.055, -w * 2.1); g.lineTo(-L * 0.115 + k * L * 0.055, -w * 2.1); g.lineTo(-L * 0.12 + k * L * 0.055 + Math.sin(t * 0.7 + k) * L * 0.006, -w * (0.75 + 0.2 * hash(k * 2.3))); g.lineTo(-L * 0.172 + k * L * 0.055, -w * (0.7 + 0.2 * hash(k * 2.3 + 1))); g.closePath(); g.fill(); }
      g.restore();
      circ(0, 0, L * 0.02, css(mixc(BROWN, INK, 0.4)));
      const SH = [ORANGE, YEL, BLUE, CREAM, TEAL];
      for (let k = -3; k <= 3; k++) for (const sd of [-1, 1]) { const x = k * L * 0.1, y = sd * w * 1.0 * Math.sqrt(1 - (k / 5) * (k / 5)); circ(x, y, L * 0.034, css(SH[(k + 3 + (sd > 0 ? 2 : 0)) % 5])); circ(x, y, L * 0.012, css(CREAM)); }
      g.strokeStyle = css(mixc(BROWN, INK, 0.25)); g.lineWidth = L * 0.022; g.beginPath(); g.moveTo(L * 0.49, 0); g.quadraticCurveTo(L * 0.6, -w * 0.1, L * 0.6, w * 0.5); g.quadraticCurveTo(L * 0.59, w * 0.85, L * 0.54, w * 0.7); g.stroke(); circ(L * 0.54, w * 0.7, L * 0.02, css(ORANGE));
      // a chest that spilled
      g.fillStyle = css(mixc(BROWN, INK, 0.35)); g.fillRect(-L * 0.42, w * 1.7, L * 0.1, L * 0.065); g.fillStyle = css(YEL); g.fillRect(-L * 0.42, w * 1.7 + L * 0.026, L * 0.1, L * 0.01);
      for (let k = 0; k < 9; k++) { const x = -L * 0.37 + (hash(k * 1.9) - 0.5) * L * 0.2, y = w * 1.7 + L * 0.09 + hash(k * 4.3) * L * 0.06, tw = 0.5 + 0.5 * Math.sin(t * 3 + k * 2); circ(x, y, L * 0.009, css(YEL)); if (tw > 0.9) { g.fillStyle = css(WHITE, 0.9); g.fillRect(x - L * 0.012, y - 0.5, L * 0.024, 1); g.fillRect(x - 0.5, y - L * 0.012, 1, L * 0.024); } }
      // an octopus in a helmet has moved in
      const ox = -L * 0.27, oy = 0, r = L * 0.06;
      g.strokeStyle = css(PINK); g.lineWidth = r * 0.34; g.lineCap = 'round';
      for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2, l = r * (2.1 + 0.3 * Math.sin(t * 1.3 + k * 1.7)), c = Math.sin(t * 1.1 + k) * 0.5; g.beginPath(); g.moveTo(ox + Math.cos(a) * r * 0.7, oy + Math.sin(a) * r * 0.7); g.quadraticCurveTo(ox + Math.cos(a + c * 0.4) * l * 0.7, oy + Math.sin(a + c * 0.4) * l * 0.7, ox + Math.cos(a + c) * l, oy + Math.sin(a + c) * l); g.stroke(); }
      circ(ox, oy, r, css(PINK)); circ(ox, oy - r * 0.12, r * 0.72, css(hex('#9aa3b5')));
      g.strokeStyle = css(CREAM); g.lineWidth = r * 0.2; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(ox + sd * r * 0.62, oy - r * 0.2); g.quadraticCurveTo(ox + sd * r * 1.2, oy - r * 0.3, ox + sd * r * 1.15, oy - r * 1.0); g.stroke(); }
      g.rotate(0.32); const p = [ox * Math.cos(-0.32) - oy * Math.sin(-0.32), ox * Math.sin(-0.32) + oy * Math.cos(-0.32)];
      for (const sd of [-1, 1]) eye(p[0] + sd * r * 0.36, p[1] + r * 0.5, r * 0.2, look[0], look[1], 1);
      g.restore();
    }
    // small things on the bottom, so there is something to find wherever you rub
    function prop(o, x, y, r, t) {
      if (o.k === 0) { // stones with weed
        for (let k = 0; k < 4; k++) { const sx = x + (hash(o.sd + k) - 0.5) * r * 3, sy2 = y + (hash(o.sd + k * 2.3) - 0.5) * r * 2, rr = r * (0.6 + hash(o.sd + k * 3.1) * 0.7); ell(sx, sy2, rr, rr * 0.8, o.a, css(mixc(WATER, CREAM, 0.28))); ell(sx - rr * 0.2, sy2 - rr * 0.2, rr * 0.5, rr * 0.35, o.a, css(mixc(WATER, CREAM, 0.42))); }
        g.strokeStyle = css(hex('#3f9a7c'), 0.9); g.lineWidth = r * 0.22; g.lineCap = 'round';
        for (let k = 0; k < 3; k++) { const kx = x + (k - 1) * r * 0.9, sw = Math.sin(t * 0.9 + k + o.sd) * r * 0.5; g.beginPath(); g.moveTo(kx, y); g.bezierCurveTo(kx + r + sw, y - r * 1.2, kx - r + sw, y - r * 2.4, kx + sw * 2, y - r * 3.4); g.stroke(); }
      } else if (o.k === 1) { // a starfish
        g.save(); g.translate(x, y); g.rotate(o.a + Math.sin(t * 0.3 + o.sd) * 0.15); g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, rr = k % 2 ? r * 0.45 : r * 1.25; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); g.lineJoin = 'round'; g.fillStyle = css(o.sd % 2 < 1 ? ORANGE : PINK); g.strokeStyle = g.fillStyle; g.lineWidth = r * 0.3; g.stroke(); g.fill();
        for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; circ(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.09, css(CREAM, 0.8)); } circ(0, 0, r * 0.12, css(CREAM, 0.8)); g.restore();
      } else { // a crab that walks sideways, of course
        const cx = x + Math.sin(t * 0.5 + o.sd) * r * 2.5, st = Math.sin(t * 9 + o.sd) * (Math.abs(Math.cos(t * 0.5 + o.sd)) > 0.2 ? 1 : 0);
        g.strokeStyle = css(hex('#d6312b')); g.lineWidth = r * 0.16; g.lineCap = 'round';
        for (const sd of [-1, 1]) { for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx + sd * r * 0.6, y + (k - 1) * r * 0.3); g.lineTo(cx + sd * r * (1.3 + 0.12 * st * (k % 2 ? 1 : -1)), y + (k - 1) * r * 0.55 + r * 0.2); g.stroke(); } g.beginPath(); g.moveTo(cx + sd * r * 0.55, y - r * 0.4); g.lineTo(cx + sd * r * 1.0, y - r * 0.95); g.stroke(); circ(cx + sd * r * 1.05, y - r * 1.05, r * 0.3, css(hex('#d6312b'))); }
        ell(cx, y, r * 0.85, r * 0.62, 0, css(ORANGE)); for (const sd of [-1, 1]) { circ(cx + sd * r * 0.3, y - r * 0.5, r * 0.17, css(CREAM)); circ(cx + sd * r * 0.3, y - r * 0.54, r * 0.08, css(INK)); }
      }
    }
    function serpent(q, t, W, H, u, px, py) {
      const s = (q - 0.6) / 0.31 + Math.sin(t * 0.3) * 0.006; if (s < -0.05 || s > 2.2) return;
      const ax = -W * 0.25, ay = H * 1.2, bx = W * 1.25, by = -H * 0.2, len = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / len, ny = (bx - ax) / len, N = 44, ru = u * 0.07;
      const at = (f) => { const w = Math.sin(f * 9 - t * 1.4) * u * 0.11 * (0.4 + 0.6 * sstep(0, 0.2, 1 - Math.abs(f * 2 - 1))); return [mix(ax, bx, f) + nx * w, mix(ay, by, f) + ny * w]; };
      for (let i = N; i >= 1; i--) {
        const f = s - (i / N) * 0.95, p = at(f), k = i / N, r = ru * (1 - k * k * 0.85);
        if (i % 4 === 0) { const p2 = at(f + 0.01), a = Math.atan2(p2[1] - p[1], p2[0] - p[0]); g.save(); g.translate(p[0], p[1]); g.rotate(a); g.fillStyle = css(YEL); for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(r * 0.3, sd * r * 0.7); g.lineTo(-r * 0.9, sd * r * 1.7); g.lineTo(-r * 0.5, sd * r * 0.7); g.closePath(); g.fill(); } g.restore(); }
        circ(p[0], p[1], r, css(TEAL)); if (i % 2) circ(p[0], p[1], r * 0.42, css(MINT));
      }
      const h = at(s), h2 = at(s + 0.01), a = Math.atan2(h2[1] - h[1], h2[0] - h[0]), hr = ru * 1.45;
      g.save(); g.translate(h[0], h[1]); g.rotate(a);
      ell(hr * 0.2, 0, hr * 1.25, hr, 0, css(TEAL)); ell(hr * 1.0, 0, hr * 0.62, hr * 0.7, 0, css(mixc(TEAL, MINT, 0.5)));
      g.beginPath(); g.moveTo(-hr * 0.2, -hr * 0.2); g.lineTo(-hr * 1.1, 0); g.lineTo(-hr * 0.2, hr * 0.2); g.closePath(); g.fillStyle = css(ORANGE); g.fill();
      for (const sd of [-1, 1]) { circ(hr * 1.3, sd * hr * 0.25, hr * 0.07, css(INK)); ell(hr * 0.75, sd * hr * 0.62, hr * 0.2, hr * 0.13, 0, css(PINK, 0.8)); }
      const ca = Math.cos(-a), sa = Math.sin(-a), dx = px > -999 ? clamp((px - h[0]) / (W * 0.3), -1, 1) : 0.3, dy = px > -999 ? clamp((py - h[1]) / (W * 0.3), -1, 1) : 0, lx = dx * ca - dy * sa, ly = dx * sa + dy * ca, bl = Math.sin(t * 0.7) > 0.985 ? 0.1 : 1;
      for (const sd of [-1, 1]) eye(hr * 0.35, sd * hr * 0.42, hr * 0.26, lx, ly, bl);
      g.restore();
    }
    function seal(x, y, r, t, k, look, bl) {
      g.save(); g.translate(x, y); g.scale(k, k);
      circ(0, 0, r, css(hex('#8f9bb5'))); ell(0, r * 0.3, r * 0.62, r * 0.48, 0, css(hex('#c3cbdc')));
      g.strokeStyle = css(CREAM, 0.9); g.lineWidth = Math.max(1, r * 0.035); g.lineCap = 'round';
      for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(sd * r * 0.3, r * 0.32); g.lineTo(sd * r * (0.95 + i * 0.06), r * (0.12 + i * 0.2) + Math.sin(t * 6 + i) * r * 0.02); g.stroke(); }
      ell(0, r * 0.14, r * 0.14, r * 0.1, 0, css(INK));
      for (const sd of [-1, 1]) eye(sd * r * 0.36, -r * 0.2, r * 0.2, look[0], look[1], bl);
      g.restore();
    }
    function cracks(cr, x, y, sc, gr, a, lw, k0) {
      const segs = cr[0].pts.length - 1, n = gr * segs; k0 = k0 || 0;
      for (const pass of [0, 1]) {
        g.strokeStyle = pass ? css(WHITE, a) : css(BLUE, a * 0.35); g.lineWidth = pass ? lw : lw * 2.4; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
        for (const r of cr) {
          g.moveTo(x + r.pts[k0][0] * sc, y + r.pts[k0][1] * sc);
          for (let k = k0 + 1; k <= segs; k++) { if (k - 1 >= n) break; const f = Math.min(1, n - (k - 1)), p0 = r.pts[k - 1], p1 = r.pts[k]; g.lineTo(x + mix(p0[0], p1[0], f) * sc, y + mix(p0[1], p1[1], f) * sc); }
          for (const b of r.br) if (b[0] < n && b[0] >= k0) { g.moveTo(x + r.pts[b[0]][0] * sc, y + r.pts[b[0]][1] * sc); g.lineTo(x + b[1] * sc, y + b[2] * sc); }
        }
        g.stroke();
      }
    }

    // ---------------------------------------------------------------- the frame
    function draw(g_, st) {
      g = g_; const W = st.W, H = st.H, t = st.t, q = clamp(st.q, 0, 1), dt = clamp(st.dt || 0.016, 0.001, 0.05);
      GA = st.A == null ? 1 : clamp(st.A, 0, 1);
      if (GA <= 0.003) { S.lx = -9999; S.press = null; return; }
      if (W !== S.W || H !== S.H) setup(W, H);
      S.on = S.on || GA > 0.3;
      const u = S.u, P = W < H * 0.8, cam = q * SPAN, surf = cam * H, has = st.px > -999, end = sstep(0.9, 0.985, q), burst = sstep(0.94, 1, q);
      const sy = (wy, p) => (wy - cam * p) * H, at = (q0, p) => 0.5 + q0 * SPAN * p;
      if (S.surf != null) S.win.y -= surf - S.surf;
      scrollMask(surf, dt);

      // rubbing: a pass leaves a streak, a few passes make a window
      let sp = 0;
      if (has && S.lx > -999) { const d = Math.hypot(st.px - S.lx, st.py - S.ly); sp = d / dt; if (d > 0.5) { wipe(S.lx, S.ly, st.px, st.py, u * 0.085, 0.24); if (!reduce && R() < d / (u * 0.03)) S.dust.push({ x: st.px, y: st.py, vx: (st.px - S.lx) / dt * 0.25 + (R() - 0.5) * u * 0.3, vy: (st.py - S.ly) / dt * 0.25 + (R() - 0.5) * u * 0.3, l: 0, m: 0.3 + R() * 0.4 }); } }
      S.pv += (sp - S.pv) * Math.min(1, dt * 10); S.rub += (clamp(S.pv / (u * 1.2), 0, 1) - S.rub) * Math.min(1, dt * 8);
      if (has && sp > u * 0.05) { S.win.x += (st.px - S.win.x) * Math.min(1, dt * 5); S.win.y += (st.py - S.win.y) * Math.min(1, dt * 5); S.win.s = Math.min(1, S.win.s + dt * 1.2); } else S.win.s = Math.max(0, S.win.s - dt * 0.09);
      S.lx = has ? st.px : -9999; S.ly = st.py;
      // pressing: hold still and the ice gives
      if (S.press) {
        const p = S.press; if (has && Math.hypot(st.px - p.x, st.py - (p.wy - surf)) > u * 0.035) up(); else {
          p.t += dt; const gr = sstep(0.25, 1.25, p.t); if (gr > [0.05, 0.4, 0.75][p.said]) { p.said++; pew(0.7 + p.said * 0.2); }
          if (p.t > 1.35) { S.press = null; if (S.holes.length < 4) breakIce(p); else S.scars.push({ x: p.x, wy: p.wy, cr: p.cr, gr: 1, age: 0 }); }
        }
      }

      g.save(); al(1); g.lineJoin = 'round';
      // ---- water
      const wc = mixc(WATER, DEEP, sstep(0.45, 0.8, q) * 0.6), bg = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75); bg.addColorStop(0, css(mixc(wc, TEAL, 0.18))); bg.addColorStop(1, css(mixc(wc, DEEP, 0.75)));
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      if (S.win.s > 0.02) glow('cool', S.win.x, S.win.y, u * 0.42, S.win.s * 0.22); // daylight falls in through your window
      // ---- the deep
      for (const j of jellies) { const y = sy(j.wy, PJ); if (y > -u * 0.3 && y < H + u * 0.3) jelly(j.x * W + Math.sin(t * 0.2 + j.ph) * u * 0.03, y, j.r * u, t, j); }
      g.fillStyle = css(wc, 0.2); g.fillRect(0, 0, W, H);
      for (const o of props) { const y = sy(o.wy, PB); if (y > -u * 0.15 && y < H + u * 0.15) prop(o, o.x * W, y, u * 0.03 * o.s, t); }
      // ---- the bottom: a ship, and the child who came to look
      { const y = sy(at(0.46, PB), PB); if (y > -u && y < H + u) ship(W * (P ? 0.5 : 0.56), y, u * (P ? 0.7 : 0.78), t, has ? [clamp((st.px - W * 0.4) / (W * 0.3), -1, 1), clamp((st.py - y) / (H * 0.3), -1, 1)] : [0, -0.4]); }
      let trollAt = null;
      { const y = sy(at(0.2, 0.93), 0.93), x = W * (P ? 0.36 : 0.3), on = sstep(0.07, 0.13, q) * (1 - sstep(0.33, 0.4, q));
        if (on > 0.01 && y > -u * 0.3 && y < H + u * 0.3) {
          const r = u * 0.07 * (0.75 + 0.25 * on), bob = Math.sin(t * 1.4) * u * 0.008; trollAt = [x, y + bob, r, on];
          if (S.trBl > 0) S.trBl = Math.max(0, S.trBl - dt * 6); else if (R() < dt * 0.35) S.trBl = 1;
          // a diver: mask, an air tank on its back; one hand rubs the ice from below
          const hx = x + r * 1.5 + Math.cos(t * 5) * r * 0.5, hy = y + bob - r * 0.9 + Math.sin(t * 5) * r * 0.5;
          if (TROLL) { S.palAt = on > 0.5 ? [x, y + bob + r, r * 1.9] : null; al(on); TROLL(g, x, y + bob, r, t, { lx: has ? clamp((st.px - x) / (W * 0.25), -1, 1) : 0, ly: has ? clamp((st.py - y) / (W * 0.25), -1, 1) : -0.5, bl: S.trBl, swim: 0, suit: 'diver', noHair: false, reach: [(hx - x) / r, (hy - y - bob) / r] }); al(1); }
          // it wipes a window from underneath, so even a reader who only scrolls sees how it is done
          if (on > 0.6) { wipe(hx, hy, hx + 1, hy + 1, u * 0.07, 0.1 * (dt * 60)); wipe(x, y - r * 0.2, x + 1, y - r * 0.2, u * 0.15, 0.07 * (dt * 60)); wipe(x, y + r * 1.7, x + 1, y + r * 1.7, u * 0.15, 0.07 * (dt * 60)); }
          S.peek -= dt; if (S.peek <= 0) { S.peek = 0.7; if (S.on) { smp('bubbles', 0.18, { rate: 0.9 + R() * 0.3, gap: 2600 }); blip(1500 + R() * 500, 0.09, 0.02, 'sine', 900); } }
        } }
      serpent(q, t, W, H, u, st.px, st.py);
      g.fillStyle = css(wc, 0.1); g.fillRect(0, 0, W, H);
      // ---- fish: curious about windows, shy of knocking
      for (let i = 0; i < fishes.length; i++) {
        const f = fishes[i], off = cam * PF * H, lx = ((((f.lx + t * f.sp) % 1.3) + 1.3) % 1.3 - 0.15) * W, ly = f.wy * H + Math.sin(t * 0.7 + f.ph) * u * 0.02;
        let tx = lx, ty = ly, curious = false;
        if (S.win.s > 0.25 && Math.hypot(lx - S.win.x, ly - off - S.win.y) < u * 0.5) { const a = f.ring + t * 0.35 * (i % 2 ? 1 : -1); tx = S.win.x + Math.cos(a) * f.rr * u; ty = S.win.y + off + Math.sin(a) * f.rr * u; curious = true; }
        if (f.x == null) { f.x = tx; f.y = ty; }
        const ox = f.x, oy = f.y; f.x += (tx - f.x) * Math.min(1, dt * (curious ? 1.6 : 4)); f.y += (ty - f.y) * Math.min(1, dt * (curious ? 1.6 : 4));
        if (f.sc > 0) { f.x += f.kx * u * 1.1 * f.sc * dt; f.y += f.ky * u * 1.1 * f.sc * dt; f.sc = Math.max(0, f.sc - dt * 1.2); }
        f.sy = f.y - off; if (f.sy < -u * 0.1 || f.sy > H + u * 0.1) continue;
        const vx = f.x - ox, vy = f.y - oy, v = Math.hypot(vx, vy) / dt; let ta = v > u * 0.012 ? Math.atan2(vy, vx) : curious ? Math.atan2(S.win.y + off - f.y, S.win.x - f.x) : f.sp > 0 ? 0 : Math.PI;
        let da = ta - f.a; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; f.a += da * Math.min(1, dt * 6);
        fish(f.x, f.sy, f.s * u, f.a, Math.sin(t * (5 + clamp(v / u, 0, 2) * 8) + f.ph), f.c);
      }
      if (S.on && R() < dt * 0.4) { const f = fishes[(R() * fishes.length) | 0]; if (f.x != null && f.sy > 0 && f.sy < H) wipe(f.x, f.sy, f.x + 1, f.sy + 1, u * 0.05, 0.75); } // a bubble pops under the ice

      // ---- the ice itself: clear where you rubbed, with what is frozen into it
      g.fillStyle = css(ICE, 0.09); g.fillRect(0, 0, W, H);
      for (const m of marks) {
        const y = sy(m.wy, 1), x = m.x * W; if (y < -u * 0.2 || y > H + u * 0.2) continue;
        if (m.k) { g.strokeStyle = css(WHITE, 0.32); g.lineWidth = Math.max(1, u * 0.0016); g.beginPath(); g.moveTo(x, y); let a = m.a, cx = x, cy = y; for (let k = 0; k < m.n + 2; k++) { a += (hash(m.sd + k) - 0.5) * 0.9; cx += Math.cos(a) * u * 0.05 * m.s; cy += Math.sin(a) * u * 0.05 * m.s; g.lineTo(cx, cy); } g.stroke(); }
        else for (let k = 0; k < m.n; k++) { const r = u * (0.003 + hash(m.sd + k) * 0.008); g.strokeStyle = css(WHITE, 0.5); g.lineWidth = 1; g.beginPath(); g.arc(x + (hash(m.sd + k * 2.1) - 0.5) * u * 0.07, y + (hash(m.sd + k * 3.3) - 0.5) * u * 0.07, r, 0, TAU); g.stroke(); }
      }
      // ---- holes: open water, floes, a visitor
      for (let i = S.holes.length - 1; i >= 0; i--) {
        const h = S.holes[i]; h.age += dt; const y = h.wy - surf, x = h.x, cs = u * 0.2, Rh = cs * 0.6, open = sstep(0, 0.35, h.age) * (1 - sstep(10.5, 13, h.age));
        if (h.age > 13.2 || y < -u * 0.5 || y > H + u * 0.5) { S.scars.push({ x: h.x, wy: h.wy, cr: h.cr, gr: 1, age: 2 }); S.holes.splice(i, 1); continue; }
        const n = h.cr.length, A = h.cr.map((r) => [x + r.pts[3][0] * cs, y + r.pts[3][1] * cs]);
        const poly = () => { g.beginPath(); A.forEach((p, k) => (k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); };
        poly(); g.fillStyle = css(mixc(DEEP, WATER, 0.45), open); g.fill();
        g.save(); g.clip(); g.strokeStyle = css(ICE, 0.4 * open); g.lineWidth = Math.max(1, u * 0.002); for (let k = 0; k < 3; k++) { const f = ((t * 0.45 + k / 3) % 1); g.beginPath(); g.arc(x, y, Rh * f * 1.2, 0, TAU); g.stroke(); }
        poly(); g.strokeStyle = css(mixc(ICE, BLUE, 0.45), 0.9 * open); g.lineWidth = u * 0.03; g.stroke(); g.restore(); // the thickness of the ice, seen at the edge
        poly(); g.strokeStyle = css(WHITE, 0.9 * open); g.lineWidth = Math.max(1, u * 0.003); g.stroke();
        for (let k = 0; k < n; k++) { // the floes drift apart, and close up again when it freezes over
          const p0 = A[k], p1 = A[(k + 1) % n], mx = (p0[0] + p1[0] + x) / 3, my = (p0[1] + p1[1] + y) / 3, o = open * (0.85 + 0.3 * hash(k * 3.3 + h.leap)), bob = Math.sin(t * 1.5 + k) * 0.06, sk = 1 - o * (0.42 + 0.2 * hash(k * 1.7 + h.leap));
          g.save(); g.translate(mx + (mx - x) * o * 0.34, my + (my - y) * o * 0.34); g.rotate(o * (hash(k * 7.1 + h.leap) - 0.5) * 1.3 + bob * o); g.scale(sk, sk);
          g.beginPath(); g.moveTo(x - mx, y - my); g.lineTo(p0[0] - mx, p0[1] - my); g.lineTo(p1[0] - mx, p1[1] - my); g.closePath(); g.fillStyle = css(mixc(ICE, BLUE, 0.3), 0.95); g.fill();
          g.translate(-u * 0.003, -u * 0.004); g.fillStyle = css(mixc(ICE, WHITE, 0.6)); g.fill(); g.restore();
        }
        const look = has ? [clamp((st.px - x) / (W * 0.2), -1, 1), clamp((st.py - y) / (W * 0.2), -1, 1)] : [Math.sin(t * 0.6), -0.2];
        if (h.kind === 'seal') {
          const k = sstep(0.5, 1.1, h.age) * (1 - sstep(8, 9, h.age)); if (k > 0.01) { if (h.bl > 0) h.bl = Math.max(0, h.bl - dt * 6); else if (R() < dt * 0.5) h.bl = 1; if (!h.done && k > 0.6) { h.done = true; if (!smp('seal', 0.5)) { blip(330, 0.14, 0.07, 'sawtooth', 240); blip(300, 0.16, 0.07, 'sawtooth', 220, 0.2); } } seal(x, y + Math.sin(t * 2) * Rh * 0.04, Rh * 0.52, t, k, look, 1 - Math.sin(h.bl * Math.PI)); }
        } else { // a fish jumps: seen from above it comes towards you and falls back
          const f = clamp((h.age - 0.5) / 1.1, 0, 1), f2 = clamp((h.age - 4.5) / 1.1, 0, 1), ff = f > 0 && f < 1 ? f : f2 > 0 && f2 < 1 ? f2 : -1;
          if (ff >= 0) { const a = h.leap + (f2 > 0 ? 2 : 0), d = (ff - 0.5) * Rh * 1.5, sc = 1 + Math.sin(ff * Math.PI) * 1.5; fish(x + Math.cos(a) * d, y + Math.sin(a) * d, u * 0.028 * sc, a, Math.sin(t * 22), FCOL[i % FCOL.length]); if (!h.done && ff > 0.05) { h.done = true; if (!smp('fish', 0.5, { rate: 0.9 + R() * 0.25 })) hiss(0.3, 0.1, 1400, 500); } if (ff > 0.9) h.done = false; }
        }
      }
      // ---- the rime, cut out by the mask; shapes still loom through it
      { const T = S.Tx, tw = S.T.width, th = S.T.height, off = (((surf * S.ts) % th) + th) % th;
        T.globalCompositeOperation = 'source-over'; T.clearRect(0, 0, tw, th); T.drawImage(S.tex, 0, -off); T.drawImage(S.tex, 0, th - off);
        T.globalCompositeOperation = 'destination-in'; T.drawImage(S.M, 0, 0, tw, th); T.globalCompositeOperation = 'source-over';
        al(0.93 * (1 - burst * 0.8)); g.drawImage(S.T, 0, 0, W, H); al(1); }
      // ---- cracks, old and new
      for (let i = S.scars.length - 1; i >= 0; i--) { const s = S.scars[i]; s.age += dt; const y = s.wy - surf; if (s.age > 9 || y < -u || y > H + u) { S.scars.splice(i, 1); continue; } cracks(s.cr, s.x, y, u * 0.2, s.gr, 1 - s.age / 9, Math.max(1, u * 0.003)); }
      for (const h of S.holes) cracks(h.cr, h.x, h.wy - surf, u * 0.2, 1, 0.9 * (1 - sstep(11, 13, h.age)), Math.max(1, u * 0.003), 3);
      if (S.press) { const p = S.press, gr = sstep(0.25, 1.25, p.t), y = p.wy - surf; cracks(p.cr, p.x, y, u * 0.2, gr, 1, Math.max(1, u * 0.0035)); glow('white', p.x, y, u * (0.03 + gr * 0.06), 0.5 * sstep(0.1, 0.4, p.t)); }
      for (let i = S.knocks.length - 1; i >= 0; i--) { const k = S.knocks[i]; k.l += dt; const f = k.l / 0.7; if (f >= 1) { S.knocks.splice(i, 1); continue; } g.strokeStyle = css(WHITE, (1 - f) * 0.9); g.lineWidth = u * 0.005 * (1 - f) + 1; g.beginPath(); g.arc(k.x, k.y, u * 0.02 + f * u * 0.16, 0, TAU); g.stroke(); }
      for (let i = S.dust.length - 1; i >= 0; i--) { const d = S.dust[i]; d.l += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - dt * 4; d.vy *= 1 - dt * 4; if (d.l > d.m) { S.dust.splice(i, 1); continue; } g.fillStyle = css(WHITE, 1 - d.l / d.m); g.fillRect(d.x, d.y, u * 0.004, u * 0.004); }
      for (let i = S.drops.length - 1; i >= 0; i--) { const d = S.drops[i]; d.l += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - dt * 3; d.vy *= 1 - dt * 3; if (d.l > d.m) { S.drops.splice(i, 1); continue; } circ(d.x, d.y, u * 0.006 * (1 - d.l / d.m) + 1, css(ICE, 0.9)); }
      // ---- the end: the whole lake breaks up into light
      if (end > 0.005) {
        const cx = W * 0.5, cy = H * 0.5, sc = Math.max(W, H) * 0.75;
        if (end > 0.3 && !S.endSaid) { S.endSaid = true; if (!(S.snd && S.snd.tape)) { pew(1.6); hiss(0.9, 0.16, 700, 160); } } if (end < 0.05) S.endSaid = false;
        glow('white', cx, cy, sc * (0.3 + burst * 1.6), end * 0.5 + burst * 0.5);
        g.globalCompositeOperation = 'lighter'; cracks(finale, cx, cy, sc, end, 0.2, u * 0.012 + burst * u * 0.035); cracks(finale, cx, cy, sc, end, 1, u * 0.0028 + burst * burst * u * 0.03); g.globalCompositeOperation = 'source-over';
        g.fillStyle = css(WHITE, sstep(0.5, 1, burst)); g.fillRect(0, 0, W, H);
      }
      g.restore();
      if (FAYC) { FAYC.draw(g, W, H, t, dt, 'mermaid', GA); const e = FAYC.event(); if (e) { if (e === 'give') smp('kid/giggle', 0.3, { rate: 0.9 }); else if (e === 'hop') smp('fish', 0.3, { rate: 1.4 }); else smp('bubbles', 0.35, { rate: e === 'bye' ? 0.8 : e === 'pick' ? 1.4 : 1.1 }); } }
      // sound follows the hands
      const s = S.on ? sound() : null;
      if (s && s.tape) { // the music is muffled by the rime and clears where you have rubbed a window; beats play backwards on the way back
        s.tape.step(st.sv, dt, GA, 0.45 + S.win.s * 0.55);
        let k = s.tape.cross('serpent', q, 0.64); if (k) s.tape.play('serpent', 0.6, { rev: k < 0, gap: 3000 });
        k = s.tape.cross('finale', q, 0.93); if (k) s.tape.play('finale', 0.7, { rev: k < 0, gap: 3000 });
      }
      if (s) { const now = s.ac.currentTime; s.wind.gn.gain.setTargetAtTime(0.03 * (1 - S.win.s * 0.6), now, 0.4); s.rub.gn.gain.setTargetAtTime(S.rub * 0.09, now, 0.04); s.rub.bp.frequency.setTargetAtTime(1800 + S.rub * 2200, now, 0.05); s.deep.gain.setTargetAtTime((0.02 + S.win.s * 0.06) * (s.tape ? 0.35 : 1), now, 0.5); }
    }
    function dispose() { if (S.snd) { S.snd.stop(); S.snd = null; } }
    return { draw, down, up, dispose };
  }

  (window.BB_CHAPTERS = window.BB_CHAPTERS || {}).ice = { name: 'Under the Ice', create };
})();
