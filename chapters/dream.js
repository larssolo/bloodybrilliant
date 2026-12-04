/*
 * Bloody Brilliant · chapter module: Infinitely In
 * ---------------------------------------------------------------------------
 * A dream. Scrolling does not move you sideways here: it carries you inwards, slowly, from one
 * world into the next, and every world lives inside something small in the one before it:
 *
 *   a meadow at dusk             -> into the heart of a flower
 *   the golden heart             -> into a patch of blue on a butterfly's wing
 *   a pond under the moon        -> into a dewdrop on the water lily
 *   a little planet of flowers   -> into the light of the child's lantern
 *   a wheel of flowers and wings -> into the glass ball at its centre
 *   and in the ball lies the meadow again, at dawn.
 *
 * Butterflies drift over to a finger or the cursor. Tap anywhere and a flower grows there; tap
 * a butterfly and it turns a loop. Tilt the phone and the worlds lean. Nothing is ever fast.
 * The way in is never an eye, and the companion is a small child in a raincoat: nothing here should frighten a small child.
 * No words are drawn (see CLAUDE.md).
 *
 * The flowers and butterflies are illustrations in assets/art/dream/ (f0..f10.svg, b0..b9.svg),
 * supplied by the site owner. They are fetched once and kept as small bitmaps; until they are
 * there (and in the tests) simple drawn stand-ins take their place.
 *
 * Contract (same as the other chapter modules):
 *   BB_CHAPTERS.dream = { name, create(env) -> { draw(g, st), down(x, y), dispose() } }
 *   env = { seed, reduce, audio() -> { ac, out } | null, pal(g, x, y, r, t, o) | null }
 *   st  = { W, H, t, dt, q (0..1), A (opacity), px, py (finger; < -999 if none), sv, tx, ty (tilt) }
 *   The companion is the child, drawn by chapters/pal.js (BB_PAL) when it is loaded: here in a nightcap.
 *   Music and recorded effects come from chapters/sound.js (BB_SOUND) and assets/audio/dream/: they play backwards
 *   while you scroll back. A host with its own music passes env.bed = false; env.samples = false leaves only the synth.
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + Math.round(mix(A[0], B[0], t)) + ',' + Math.round(mix(A[1], B[1], t)) + ',' + Math.round(mix(A[2], B[2], t)) + ')'; };
  const rgba = (h, a) => { const c = hex(h); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(a, 0, 1).toFixed(3) + ')'; };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, w | 0); c.height = Math.max(2, h | 0); return c; };

  let ART = 'assets/art/dream/';
  try { const s = document.currentScript && document.currentScript.src; if (s) ART = new URL('../assets/art/dream/', s).href; } catch (e) {}

  // the illustrations: file, size, and for flowers where the head sits (hx, hy), how wide its heart is (hr) and where the stem ends (bx, by), all as fractions
  const FL = [
    { f: 'f0', w: 692, h: 741, hx: 0.42, hy: 0.38, hr: 0.14, bx: 0.63, by: 0.96, c: '#f9b233' },  // sunflower
    { f: 'f1', w: 718, h: 764, hx: 0.5, hy: 0.28, hr: 0.1, bx: 0.32, by: 0.95, c: '#ffffff' },    // calla
    { f: 'f2', w: 732, h: 729, hx: 0.45, hy: 0.35, hr: 0.12, bx: 0.5, by: 0.95, c: '#efe19c' },   // daffodil
    { f: 'f3', w: 788, h: 712, hx: 0.5, hy: 0.38, hr: 0.1, bx: 0.5, by: 0.8, c: '#dd5a69' },      // water lily
    { f: 'f4', w: 690, h: 671, hx: 0.3, hy: 0.3, hr: 0.1, bx: 0.06, by: 0.93, c: '#cb4a14' },     // bird of paradise
    { f: 'f5', w: 648, h: 799, hx: 0.4, hy: 0.38, hr: 0.1, bx: 0.06, by: 0.9, c: '#915eb9' },     // aster
    { f: 'f6', w: 662, h: 696, hx: 0.5, hy: 0.45, hr: 0.1, bx: 0.16, by: 0.9, c: '#679af4' },     // blue flower
    { f: 'f7', w: 522, h: 753, hx: 0.5, hy: 0.33, hr: 0.13, bx: 0.48, by: 0.97, c: '#ffffff' },   // daisy
    { f: 'f8', w: 615, h: 764, hx: 0.5, hy: 0.41, hr: 0.115, bx: 0.32, by: 0.97, c: '#ea8f29' },  // marigold: the one you fall into
    { f: 'f9', w: 722, h: 763, hx: 0.5, hy: 0.45, hr: 0.1, bx: 0.5, by: 0.95, c: '#c83050' },     // peony
    { f: 'f10', w: 440, h: 486, hx: 0.5, hy: 0.42, hr: 0.13, bx: 0.35, by: 0.97, c: '#94c0ff' },  // small blue daisy
  ];
  const BF = [
    { f: 'b0', w: 505, h: 481, c: '#5f3150' }, { f: 'b1', w: 513, h: 479, c: '#75afdf' }, { f: 'b2', w: 730, h: 375, c: '#f8f3eb' }, { f: 'b3', w: 535, h: 407, c: '#fab047' }, { f: 'b4', w: 610, h: 391, c: '#ed6638' },
    { f: 'b5', w: 727, h: 353, c: '#f48734' }, { f: 'b6', w: 608, h: 385, c: '#75afdf' }, { f: 'b7', w: 563, h: 407, c: '#f48734' }, { f: 'b8', w: 736, h: 333, c: '#e02544' }, { f: 'b9', w: 600, h: 403, c: '#894c65' },
  ];
  const STEMMED = [0, 1, 2, 4, 5, 6, 7, 8, 10];
  // one set of pictures for every instance of the chapter: each is fetched once and rasterised at the sizes it is shown at
  const cache = {};
  function sprite(d) {
    let r = cache[d.f]; if (r) return r; r = cache[d.f] = { ok: false, img: null, mips: {} };
    if (typeof Image !== 'undefined') { const im = new Image(); im.decoding = 'async'; im.onload = () => { r.ok = true; }; im.onerror = () => {}; im.src = ART + d.f + '.svg'; r.img = im; }
    return r;
  }
  let budget = 0; // how many new bitmaps may be made this frame, so a zoom never stutters
  function tex(d, px) {
    const r = sprite(d); if (!r.ok) return null;
    const b = px <= 150 ? 150 : px <= 300 ? 300 : px <= 600 ? 600 : 1100; let m = r.mips[b];
    if (!m) { if (budget <= 0) { for (const k of [600, 300, 150, 1100]) if (r.mips[k]) return r.mips[k]; } budget--; const k = b / Math.max(d.w, d.h); m = canvas(d.w * k, d.h * k); try { m.getContext('2d').drawImage(r.img, 0, 0, m.width, m.height); } catch (e) {} r.mips[b] = m; }
    return m;
  }

  const N = 5; // how many times you fall inwards

  function create(env) {
    env = env || {};
    const seed = ((env.seed | 0) || 1234) ^ 0x5d2ea3b1, R = rng(seed), reduce = !!env.reduce;
    const TROLL = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.draw) || env.pal || null, LAN = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.LANTERN) || [-0.36, 1.37]; // the companion is the child now (the troll was too scary for the smallest)
    let g = null, GA = 1, K = 1; // the canvas, the chapter's opacity, pixels per unit right now
    const S = { W: 0, H: 0, u: 1, hw: 0.5, hh: 0.5, z: null, t: 0, on: false, snd: null, grown: [], sp: [], tx: 0, ty: 0, joy: {}, off: {}, ptr: null, vis: null, lev: 0, cam: null, seenQ: null };
    FL.forEach(sprite); BF.forEach(sprite);
    const al = (a) => { g.globalAlpha = clamp(a, 0, 1) * GA; };

    // ---------------------------------------------------------------- sound (optional)
    const FAYC = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.fay) || null; // the little one who brings the reader's doodle along (see pal.js)
    const nextCoat = () => { const P = typeof window !== 'undefined' && window.BB_PAL; if (P && P.nextCoat) P.nextCoat(); return true; }; // a tap on the child changes its raincoat
    function sound() {
      if (S.snd) return S.snd; const a = env.audio && env.audio(); if (!a) return null;
      const ac = a.ac, out = ac.createGain(); out.connect(a.out);
      const tape = (typeof window !== 'undefined' && window.BB_SOUND && env.samples !== false) ? window.BB_SOUND.create(ac, out, { dir: 'dream', bed: env.bed !== false, sfx: ['bloom', 'flutter', 'dive', 'chime', 'drop', 'dawn', 'kid/yawn', 'kid/giggle', 'kid/ooh'] }) : null;
      S.snd = { ac, out, tape, stop() { try { if (tape) tape.stop(); out.disconnect(); } catch (e) {} } };
      return S.snd;
    }
    const smp = (name, vol, o) => { const s = sound(); return !!(s && s.tape && s.tape.play(name, vol, o)); };
    // a soft bell, for when the recorded sound is not there
    function bell(f, vol, delay) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime + (delay || 0);
      for (const [m, v, d] of [[1, 1, 1.6], [2, 0.3, 0.9], [3.01, 0.12, 0.5]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(vol * v, t0 + 0.02); og.gain.exponentialRampToValueAtTime(0.0006, t0 + d); o.connect(og); og.connect(s.out); o.start(t0); o.stop(t0 + d + 0.05); }
    }
    const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

    // ---------------------------------------------------------------- drawing, in units of the short side, origin in the middle
    const E = (x, y, rx, ry, col, rot) => { g.beginPath(); g.ellipse(x, y, Math.max(0.0001, rx), Math.max(0.0001, ry == null ? rx : ry), rot || 0, 0, TAU); g.fillStyle = col; g.fill(); };
    function glow(x, y, r, col, a) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.4, rgba(col, a * 0.45)); gr.addColorStop(1, rgba(col, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    function sky(stops) { const gr = g.createLinearGradient(0, -S.hh, 0, S.hh); for (const [p, c] of stops) gr.addColorStop(p, c); g.fillStyle = gr; g.fillRect(-S.hw * 4, -S.hh * 4, S.hw * 8, S.hh * 8); }
    function round(stops, x, y, r) { const gr = g.createRadialGradient(x, y, 0, x, y, r); for (const [p, c] of stops) gr.addColorStop(p, c); g.fillStyle = gr; g.fillRect(-S.hw * 4, -S.hh * 4, S.hw * 8, S.hh * 8); }
    const seen = (x, y, r) => { const v = S.vis; return !v || (Math.abs(x - v.x) < v.w + r && Math.abs(y - v.y) < v.h + r); };

    // a flower standing on (x, y), h tall, leaning by rot
    function flower(i, x, y, h, rot, grow) {
      const d = FL[i], w = h * d.w / d.h; grow = grow == null ? 1 : grow; if (grow <= 0.01 || !seen(x, y, h * 1.3)) return;
      g.save(); g.translate(x, y); g.rotate(rot || 0); g.scale(grow, grow);
      const m = tex(d, h * grow * K);
      if (m) g.drawImage(m, -d.bx * w, -d.by * h, w, h);
      else { // the stand-in: a stem, petals and a heart
        const cx = (d.hx - d.bx) * w, cy = (d.hy - d.by) * h, pr = w * 0.3;
        g.strokeStyle = '#2e6d42'; g.lineWidth = h * 0.03; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(cx * 0.2, cy * 0.5, cx, cy); g.stroke();
        for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; E(cx + Math.cos(a) * pr * 0.6, cy + Math.sin(a) * pr * 0.6, pr * 0.5, pr * 0.24, d.c, a); }
        E(cx, cy, pr * 0.34, pr * 0.34, '#f9b233');
      }
      g.restore();
    }
    const head = (i, x, y, h, rot) => { const d = FL[i], w = h * d.w / d.h, dx = (d.hx - d.bx) * w, dy = (d.hy - d.by) * h, c = Math.cos(rot || 0), s = Math.sin(rot || 0); return [x + dx * c - dy * s, y + dx * s + dy * c, d.hr * w]; };
    // a butterfly seen from above: span wide, flying towards ang, wings at `flap`
    function bfly(i, x, y, span, ang, flap) {
      if (!seen(x, y, span)) return 1; const d = BF[i], h = span * d.h / d.w, k = 0.2 + 0.8 * Math.abs(Math.cos(flap));
      g.save(); g.translate(x, y); g.rotate(ang || 0); g.scale(k, 1);
      const m = tex(d, span * K);
      if (m) g.drawImage(m, -span / 2, -h / 2, span, h);
      else { for (const sx of [-1, 1]) { E(sx * span * 0.24, -h * 0.14, span * 0.24, h * 0.3, d.c, sx * 0.5); E(sx * span * 0.18, h * 0.22, span * 0.17, h * 0.22, d.c, -sx * 0.4); } E(0, 0, span * 0.025, h * 0.36, '#432339'); }
      g.restore(); return k;
    }
    // a small company of butterflies on slow, wandering paths; they come over to a finger and loop when tapped
    function flock(w, list, t, far) {
      for (let n = 0; n < list.length; n++) {
        const b = list[n], id = w * 100 + n, a = t * b.sp + b.ph, joy = S.joy[id] || 0, o = S.off[id] || (S.off[id] = [0, 0]);
        let x = b.x + Math.sin(a) * b.rx + Math.sin(a * 0.37 + n) * b.rx * 0.3, y = b.y + Math.sin(a * 1.31 + b.ph * 2) * b.ry + Math.sin(t * 1.4 + n * 2) * 0.012;
        const vx = Math.cos(a) * b.rx * b.sp, vy = Math.cos(a * 1.31 + b.ph * 2) * b.ry * b.sp * 1.31;
        const p = S.ptr && S.ptr.w === w ? S.ptr : null; let wx = 0, wy = 0;
        if (p) { const dx = p.x - x, dy = p.y - y, dd = Math.hypot(dx, dy), pull = sstep(0.55, 0.08, dd) * 0.75; wx = dx * pull + Math.cos(n * 2.4 + t * 0.5) * b.s * 0.7 * pull; wy = dy * pull + Math.sin(n * 2.4 + t * 0.5) * b.s * 0.7 * pull; }
        o[0] += (wx - o[0]) * Math.min(1, S.dt * 0.9); o[1] += (wy - o[1]) * Math.min(1, S.dt * 0.9); x += o[0]; y += o[1];
        if (joy > 0) { const la = (1 - joy) * TAU; x += Math.sin(la) * b.s * 0.8; y -= (1 - Math.cos(la)) * b.s * 0.8; S.joy[id] = Math.max(0, joy - S.dt * 0.55); }
        b.X = x; b.Y = y; if (far != null && (Math.sin(a) > 0) !== far) continue;
        if (seen(x, y, b.s)) glow(x, y, b.s * 0.9, '#fff6d8', 0.1);
        bfly(b.i, x, y, b.s, clamp(Math.atan2(vy, vx) * 0.18, -0.5, 0.5) + (joy > 0 ? (1 - joy) * TAU : 0) + Math.sin(t * 0.9 + n) * 0.12, t * (3.2 + (n % 3) * 0.5 + joy * 6) + b.ph);
      }
    }
    const motes = (n, t, col, a, rise, key) => { for (let i = 0; i < n; i++) { const x = (hash(i * 3.1 + key) * 2 - 1) * S.hw * 1.05 + Math.sin(t * 0.3 + i) * 0.03, y = ((((hash(i * 7.7 + key) * 2 - 1) - t * rise * (0.5 + hash(i))) % 2 + 3) % 2 - 1) * S.hh * 1.05, r = 0.006 + hash(i * 1.3) * 0.012, tw = 0.5 + 0.5 * Math.sin(t * (0.8 + hash(i) * 1.5) + i * 4); if (!seen(x, y, r * 6)) continue; glow(x, y, r * 6, col, a * (0.3 + tw * 0.7)); E(x, y, r * 0.55, r * 0.55, rgba('#ffffff', 0.5 + tw * 0.4)); } };
    const stars = (n, t, a, key) => { for (let i = 0; i < n; i++) { const x = (hash(i * 5.3 + key) * 2 - 1) * S.hw * 1.1, y = -S.hh + hash(i * 9.1 + key) * S.hh * 1.2, tw = 0.45 + 0.55 * Math.sin(t * (0.5 + hash(i) * 1.2) + i * 3); if (seen(x, y, 0.02)) E(x, y, 0.0028 + hash(i * 2.2) * 0.003, null, rgba('#fff8e6', a * tw)); } };
    function troll(x, y, r, t, o) { if (!S.nest) S.palAt = [x, y + r, r * 1.9, o && o.bl ? 0 : 1]; if (!TROLL || !seen(x, y, r * 4)) return; const a = g.globalAlpha; g.save(); g.translate(x, y); g.scale(0.001, 0.001); TROLL(g, 0, 0, r * 1000, t, o); g.restore(); g.globalAlpha = a; } // the child is drawn in its own pixels, whatever the zoom
    function grown(w, t) { for (const f of S.grown) if (f.w === w) { const age = S.rt - f.born, k = age < 0 ? 0 : 1 - Math.pow(1 - clamp(age / 2.6, 0, 1), 3) * Math.cos(clamp(age / 2.6, 0, 1) * 5); flower(f.i, f.x, f.y, f.h, f.rot + Math.sin(t * 0.8 + f.x * 9) * 0.05, k); } }

    // ---------------------------------------------------------------- the worlds. Each one draws itself and says where the way inwards is.
    // 0 and 5: the meadow, at dusk and at dawn
    function meadow(w, t, f, dawn) {
      const hw = S.hw, hh = S.hh, D = dawn ? 1 : 0;
      sky(D ? [[0, '#8ec9ee'], [0.45, '#ffe3cf'], [0.72, '#fff3cf'], [1, '#ffe9b0']] : [[0, '#251f5e'], [0.4, '#5a3f96'], [0.68, '#c97aa6'], [0.86, '#f6b596'], [1, '#f6c7a0']]);
      if (!D) stars(46, t, 0.9, 1);
      const mx = hw * 0.56, my = -hh * 0.62;
      if (D) { glow(0, hh * 0.3, 1.1, '#fff2b8', 0.75); E(0, hh * 0.3, 0.13, null, '#fff8dc'); } else { glow(mx, my, 0.3, '#fff1cf', 0.4); E(mx, my, 0.065, null, '#fff6dc'); E(mx + 0.022, my - 0.012, 0.055, null, '#5a3f96'); }
      // hills, soft as pillows
      const hill = (y0, amp, ph, c0, c1) => { const gr = g.createLinearGradient(0, y0 - amp, 0, hh); gr.addColorStop(0, c0); gr.addColorStop(1, c1); g.fillStyle = gr; g.beginPath(); g.moveTo(-hw * 4, hh * 4); for (let k = 0; k <= 40; k++) { const x = -hw * 4 + (k / 40) * hw * 8; g.lineTo(x, y0 + Math.sin(x * 2.2 + ph) * amp + Math.sin(x * 5.1 + ph * 2) * amp * 0.25); } g.lineTo(hw * 4, hh * 4); g.closePath(); g.fill(); };
      hill(hh * 0.22, 0.05, 1, D ? '#bfe3b0' : '#6c5aa6', D ? '#8fcf9a' : '#4b4a8e'); hill(hh * 0.42, 0.04, 3, D ? '#9ad58f' : '#4d5a9a', D ? '#5fb27a' : '#2f4a7c');
      // a far row of flowers on the hill, and the child among them
      const nb = S.P ? 5 : 9; for (let k = 0; k < nb; k++) { const x = -hw + (k + 0.5) / nb * hw * 2 + (hash(k * 3.3) - 0.5) * 0.08, i = STEMMED[(k * 5 + 2) % STEMMED.length]; al(0.92); flower(i, x, hh * 0.46 + hash(k) * 0.03, 0.17 + hash(k * 2.1) * 0.07, Math.sin(t * 0.7 + k * 1.7) * 0.05 + S.tx * 0.06); } al(1);
      const tr = 0.075, tX = -hw * (S.P ? 0.5 : 0.62), tY = hh * 0.4 - tr * 2.3;
      troll(tX, tY, tr, t, D ? { hat: 'night', walk: 0, wm: 0, wave: 1, jump: Math.abs(Math.sin(t * 2.2)) * 0.18, lx: 0.4, ly: -0.2 } : { hat: 'night', walk: 0, wm: 0, bl: 0.5, rot: Math.sin(t * 0.7) * 0.04, prop: 'lantern', glow: 0.6 });
      hill(hh * 0.7, 0.03, 5, D ? '#6fc27a' : '#2f4a7c', D ? '#3f9a66' : '#1f2f5c');
      motes(S.P ? 12 : 18, t, D ? '#fff6c0' : '#ffe9a0', 0.5, 0.012, 3);
      // the near row: tall flowers from the bottom edge, and the one whose heart is the way in
      const hx = hw * (S.P ? 0.12 : 0.2), hH = Math.min(0.95, hh * 1.5), hrot = Math.sin(t * 0.55) * 0.03 * (1 - f) + S.tx * 0.03 * (1 - f);
      const nf = S.P ? 4 : 7, order = [5, 0, 2, 6, 1, 4, 10]; for (let k = 0; k < nf; k++) { let x = -hw + (k + 0.5) / nf * hw * 2 + (hash(k * 4.4 + 2) - 0.5) * 0.06; if (Math.abs(x - hx) < 0.2) x += x < hx ? -0.16 : 0.16; flower(order[k % order.length], x, hh + 0.04, (0.42 + hash(k * 1.9) * 0.2) * Math.min(1, hh * 1.7), Math.sin(t * 0.6 + k * 2.1) * 0.045 + S.tx * 0.08); }
      flock(w, S.flocks[D ? 5 : 0], t);
      flower(8, hx, hh + 0.05, hH, hrot); grown(w, t);
      const p = head(8, hx, hh + 0.05, hH, hrot); return { x: p[0], y: p[1], r: p[2], col: '#ffd27a' };
    }
    // 1: inside the heart of the flower, everything is gold
    function heart(w, t, f) {
      const hw = S.hw, hh = S.hh;
      round([[0, '#fff6d2'], [0.35, '#ffd98c'], [0.75, '#f7a868'], [1, '#e9788a']], 0, 0, Math.hypot(hw, hh) * 1.1);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + t * 0.02; al(0.07 + 0.04 * Math.sin(t * 0.5 + k)); g.fillStyle = '#fffbe6'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 3, a - 0.07, a + 0.07); g.closePath(); g.fill(); } al(1);
      motes(S.P ? 16 : 26, t, '#fff3b0', 0.7, 0.02, 11);
      // a wreath of flowers leaning in from every side
      const nw = S.P ? 10 : 12; for (let k = 0; k < nw; k++) { const a = (k / nw) * TAU + 0.26, x = Math.cos(a) * hw * 1.08, y = Math.sin(a) * hh * 1.08; flower([0, 7, 2, 5, 10, 6, 1, 4][k % 8], x, y, 0.36 + hash(k * 2.7) * 0.12, a - Math.PI / 2 + Math.sin(t * 0.5 + k * 1.3) * 0.07 + S.tx * 0.05); }
      flock(w, S.flocks[1], t);
      // the great blue one rests in the middle, and breathes with its wings
      const span = Math.min(0.66, hw * 1.25), bh = span * BF[1].h / BF[1].w, by = 0.02 + Math.sin(t * 0.5) * 0.008;
      glow(0, by, span * 0.8, '#ffffff', 0.35);
      const k = bfly(1, 0, by, span, 0, Math.sin(t * 0.7) * 0.42 * (1 - sstep(0, 0.3, f)));
      grown(w, t);
      return { x: -0.235 * span * k, y: by + 0.135 * bh, r: 0.05 * span, col: '#bfe2ff' };
    }
    // 2: inside the blue of the wing: a pond under the moon
    function pond(w, t, f) {
      const hw = S.hw, hh = S.hh, wy = -hh * 0.12;
      sky([[0, '#0d1746'], [0.3, '#1d3f86'], [0.44, '#3f78b8'], [0.441, '#1f5f96'], [0.7, '#134a78'], [1, '#0a2f55']]);
      stars(40, t, 0.9, 21);
      const mx = hw * 0.5, my = -hh * 0.62; glow(mx, my, 0.42, '#eaf4ff', 0.45); E(mx, my, 0.085, null, '#f4f9ff'); E(mx - 0.025, my - 0.02, 0.014, null, rgba('#c5dfff', 0.6)); E(mx + 0.03, my + 0.025, 0.02, null, rgba('#c5dfff', 0.5));
      for (let k = 0; k < 14; k++) { const y = wy + 0.03 + k * 0.045 * (1 + k * 0.06), wd = (0.05 + k * 0.012) * (0.6 + 0.4 * Math.sin(t * 0.9 + k * 1.7)); E(mx + Math.sin(t * 0.6 + k) * 0.01, y, wd, 0.004 + k * 0.0006, rgba('#eaf4ff', 0.5 - k * 0.025)); }
      // far shore
      g.fillStyle = '#12285e'; g.beginPath(); g.moveTo(-hw * 4, wy); for (let k = 0; k <= 30; k++) { const x = -hw * 4 + (k / 30) * hw * 8; g.lineTo(x, wy - 0.02 - Math.abs(Math.sin(x * 3.1)) * 0.035); } g.lineTo(hw * 4, wy); g.closePath(); g.fill();
      // lily pads, rings on the water, small lilies far out
      const pads = S.P ? 6 : 9; for (let k = 0; k < pads; k++) { const x = (hash(k * 3.7 + 1) * 2 - 1) * hw * 0.95, y = wy + 0.1 + hash(k * 5.9) * (hh - wy - 0.12), r = 0.05 + hash(k * 2.3) * 0.05 + (y - wy) * 0.06, bob = Math.sin(t * 0.6 + k * 2) * 0.004; if (!seen(x, y, r * 2)) continue; E(x, y + bob + r * 0.08, r, r * 0.34, rgba('#06223f', 0.5)); E(x, y + bob, r, r * 0.34, k % 2 ? '#2e6d42' : '#3b8a57'); E(x - r * 0.2, y + bob - r * 0.05, r * 0.5, r * 0.14, rgba('#95c11f', 0.35)); }
      for (let k = 0; k < 3; k++) { const ph = ((t * 0.12 + k / 3) % 1), x = [-0.45, 0.5, -0.1][k] * hw, y = wy + [0.2, 0.32, 0.12][k]; g.strokeStyle = rgba('#c5dfff', 0.4 * (1 - ph)); g.lineWidth = 0.004; g.beginPath(); g.ellipse(x, y, 0.02 + ph * 0.14, 0.006 + ph * 0.045, 0, 0, TAU); g.stroke(); }
      flower(3, -hw * 0.62, wy + 0.16, 0.16, Math.sin(t * 0.5) * 0.02); flower(3, hw * 0.7, wy + 0.24, 0.2, Math.sin(t * 0.5 + 2) * 0.02);
      motes(S.P ? 10 : 16, t, '#d9ffb0', 0.6, 0.008, 31);
      // the water lily, and the dewdrop on it
      const lh = Math.min(0.62, hw * 1.2), ly = Math.min(hh * 0.62, wy + 0.62) + Math.sin(t * 0.6) * 0.006 * (1 - f), lw = lh * FL[3].w / FL[3].h;
      E(0, ly - lh * 0.06, lw * 0.5, lh * 0.12, rgba('#06223f', 0.45)); glow(0, ly - lh * 0.4, lh * 0.9, '#ffd0dc', 0.22);
      flower(3, 0, ly, lh, 0); flock(w, S.flocks[2], t); grown(w, t);
      const dx = -lw * 0.2, dy = ly - lh * 0.47, dr = lh * 0.05;
      return { x: dx, y: dy, r: dr, col: '#eaf6ff', glass: true };
    }
    // 3: inside the dewdrop: a little planet where the flowers grow all the way round
    function planet(w, t, f) {
      const hw = S.hw, hh = S.hh;
      round([[0, '#f6a7c0'], [0.3, '#b56fc0'], [0.65, '#5a3a9a'], [1, '#231a5c']], 0, hh * 0.5, Math.hypot(hw, hh) * 1.5);
      stars(50, t, 0.9, 41); stars(20, t * 1.3, 0.8, 47);
      for (let k = 0; k < 3; k++) { g.strokeStyle = rgba(['#9ff0d0', '#bfe2ff', '#ffc9e6'][k], 0.1 + 0.04 * Math.sin(t * 0.4 + k)); g.lineWidth = 0.09; g.lineCap = 'round'; g.beginPath(); for (let j = 0; j <= 24; j++) { const x = -hw * 1.3 + (j / 24) * hw * 2.6, y = -hh * (0.72 - k * 0.14) + Math.sin(x * 2.4 + t * 0.25 + k * 2) * 0.06; j ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      const Rp = S.P ? 0.3 : 0.24, py = Math.min(hh * 0.3, 0.3), spin = t * 0.05;
      flock(w, S.flocks[3], t, false);
      glow(0, py, Rp * 2.4, '#ffe6f2', 0.28);
      // flowers behind the top first, then the ball, then the child and the flowers in front
      const nf = 11, fh = Rp * 0.85; for (let k = 0; k < nf; k++) { const a = (k / nf) * TAU + spin; flower(STEMMED[k % STEMMED.length], Math.cos(a) * Rp * 0.94, py + Math.sin(a) * Rp * 0.94, fh * (0.8 + hash(k * 3.1) * 0.35), a + Math.PI / 2 + Math.sin(t * 0.7 + k) * 0.06); }
      const gr = g.createRadialGradient(-Rp * 0.35, py - Rp * 0.4, Rp * 0.05, 0, py, Rp); gr.addColorStop(0, '#a8ecc0'); gr.addColorStop(0.55, '#4fb58a'); gr.addColorStop(1, '#1f6f6a'); g.fillStyle = gr; g.beginPath(); g.arc(0, py, Rp, 0, TAU); g.fill();
      for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU + spin * 1.0, c = Math.cos(a); if (c < 0.15) continue; E(Math.sin(a) * Rp * 0.8, py + (hash(k * 2.9) - 0.5) * Rp * 1.1, Rp * 0.16 * c, Rp * 0.1, rgba('#d8f7c8', 0.28)); }
      const tr = Rp * 0.26, tX = 0, tY = py - Rp - tr * 2.25;
      troll(tX, tY, tr, t, { hat: 'night', walk: t * 1.6, wm: 0.5 * (1 - f), wave: 0.5 + 0.5 * Math.sin(t * 0.5), lx: Math.sin(t * 0.4) * 0.5, ly: -0.3, prop: 'lantern', glow: 0.8 + 0.2 * Math.sin(t * 3) });
      flock(w, S.flocks[3], t, true); grown(w, t);
      return { x: tX + tr * LAN[0] * 0.98, y: tY + tr * LAN[1], r: tr * 0.13, col: '#ffe9a8' };
    }
    // 4: inside the lantern's light: a slow wheel of flowers and wings
    function wheel(w, t, f) {
      const hw = S.hw, hh = S.hh, Rm = Math.min(hw, hh) * (S.P ? 1.35 : 1), big = Math.hypot(hw, hh);
      round([[0, '#fffbe6'], [0.25, '#ffe2a0'], [0.6, '#f7a97a'], [1, '#c9668f']], 0, 0, big * 1.1);
      for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU - t * 0.015; al(0.06 + 0.03 * Math.sin(t * 0.4 + k * 2)); g.fillStyle = '#fffdf0'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 3, a - 0.05, a + 0.05); g.closePath(); g.fill(); } al(1);
      const ring = (n, rad, h, spin, pick, inward) => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + spin; flower(pick[k % pick.length], Math.cos(a) * rad, Math.sin(a) * rad, h, a + (inward ? -Math.PI / 2 : Math.PI / 2) + Math.sin(t * 0.6 + k * 1.9) * 0.05); } };
      ring(S.P ? 14 : 16, big * 1.04, Rm * 0.62, t * 0.02, [5, 0, 6, 2, 10, 1, 7, 4], true);
      const nb = 10; for (let k = 0; k < nb; k++) { const a = (k / nb) * TAU - t * 0.035, rad = Rm * 0.64 + Math.sin(t * 0.5 + k * 1.3) * 0.012, x = Math.cos(a) * rad, y = Math.sin(a) * rad, id = w * 100 + 50 + k, joy = S.joy[id] || 0; if (joy > 0) S.joy[id] = Math.max(0, joy - S.dt * 0.55); S.ringB[k] = [x, y, Rm * 0.2, id]; glow(x, y, Rm * 0.2, '#ffffff', 0.16); bfly(k, x, y, Rm * 0.26, a + Math.PI / 2 + (joy > 0 ? (1 - joy) * TAU : 0), t * (2.6 + (k % 3) * 0.4) + k * 1.7); }
      ring(7, Rm * 0.17, Rm * 0.36, -t * 0.03, [7, 8, 10, 0, 5, 2, 6], false);
      motes(S.P ? 12 : 20, t, '#fffbe0', 0.6, 0.012, 61); grown(w, t);
      const r = Rm * 0.105; glow(0, 0, r * 2.6, '#ffffff', 0.55);
      return { x: 0, y: 0, r, col: '#ffffff', glass: true };
    }
    const WORLDS = [(w, t, f) => meadow(w, t, f, false), heart, pond, planet, wheel, (w, t, f) => meadow(w, t, f, true)];

    function setup(W, H) {
      S.W = W; S.H = H; S.u = Math.min(W, H); S.hw = W / 2 / S.u; S.hh = H / 2 / S.u; S.P = W < H * 0.8; S.ringB = [];
      const hw = S.hw, hh = S.hh, r2 = rng(seed ^ 0x77), mk = (n, pick, sz, box) => { const l = []; for (let k = 0; k < n; k++) l.push({ i: pick[k % pick.length], x: (r2() * 2 - 1) * hw * box[0], y: box[1] + (r2() * 2 - 1) * box[2], rx: (0.12 + r2() * 0.2) * Math.min(1, hw * 1.6), ry: 0.05 + r2() * 0.09, sp: (0.1 + r2() * 0.12) * (k % 2 ? 1 : -1), ph: r2() * TAU, s: sz * (0.75 + r2() * 0.5) }); return l; };
      S.flocks = [
        mk(S.P ? 4 : 5, [3, 6, 9, 4, 2], 0.11, [0.8, -hh * 0.2, hh * 0.3]),
        mk(S.P ? 5 : 7, [3, 5, 7, 4, 0, 8, 2], 0.11, [0.85, 0, hh * 0.7]),
        mk(S.P ? 4 : 5, [6, 2, 9, 1, 6], 0.1, [0.8, -hh * 0.3, hh * 0.3]),
        [0, 1, 2, 3, 4, 5].slice(0, S.P ? 5 : 6).map((k) => ({ i: [4, 6, 3, 8, 2, 7][k], x: 0, y: Math.min(hh * 0.3, 0.3) - 0.03 + (k % 3 - 1) * 0.07, rx: (S.P ? 0.3 : 0.24) * (S.P ? 1.25 : 1.55 + (k % 3) * 0.28), ry: 0.05, sp: 0.16 + k * 0.012, ph: (k / 6) * TAU * 1.31, s: 0.085 + (k % 2) * 0.02 })),
        [],
        mk(S.P ? 8 : 10, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.12, [0.85, -hh * 0.25, hh * 0.4]),
      ];
    }

    // ---------------------------------------------------------------- one frame
    function draw(g_, st) {
      g = g_; const W = st.W, H = st.H, rt = st.t, t = rt * 0.75, q = clamp(st.q, 0, 1), dt = clamp(st.dt || 0.016, 0.001, 0.05);
      GA = st.A == null ? 1 : clamp(st.A, 0, 1); if (GA <= 0.003) return;
      if (W !== S.W || H !== S.H) setup(W, H);
      S.on = S.on || GA > 0.3; S.rt = rt; S.dt = dt; budget = 2;
      const u = S.u, hw = S.hw, hh = S.hh, dpr = clamp(+(g.getTransform && g.getTransform().a) || 1, 1, 2);
      S.tx += (clamp(st.tx || 0, -1, 1) - S.tx) * Math.min(1, dt * 2); S.ty += (clamp(st.ty || 0, -1, 1) - S.ty) * Math.min(1, dt * 2);
      // the fall inwards follows the scroll softly, and rests a while in every world
      const zT = q * N; S.z = S.z == null || reduce || Math.abs(zT - S.z) > 0.7 ? zT : S.z + (zT - S.z) * Math.min(1, dt * 2.6);
      const lev = Math.min(N - 1, Math.floor(S.z)), fr = clamp(S.z - lev, 0, 1), f = sstep(0.24, 0.92, fr); S.lev = lev;
      g.save(); g.translate(W / 2, H / 2); g.scale(u, u); g.lineJoin = 'round';
      // the outer world, and where its way in is
      const Rfull = Math.hypot(hw, hh) * 1.06;
      g.save(); K = u * dpr; S.vis = null; S.palAt = null; al(1);
      // first find the way in (worlds answer after drawing, so the outer one is drawn with last frame's camera: it moves slowly enough)
      const P = S.cam && S.cam.lev === lev ? S.cam.P : { x: 0, y: 0, r: 0.1 };
      const Z = Rfull / Math.max(0.005, P.r), s = Math.pow(Z, f), c = sstep(0, 0.55, f), ox = P.x * c + S.tx * 0.012 * (1 - f), oy = P.y * c + S.ty * 0.012 * (1 - f);
      g.scale(s, s); g.translate(-ox, -oy); K = u * dpr * s; S.vis = { x: ox, y: oy, w: hw / s, h: hh / s };
      // where the finger is, in this world
      S.ptr = st.px > -999 ? { w: lev, x: (st.px - W / 2) / u / s + ox, y: (st.py - H / 2) / u / s + oy } : null;
      const Pn = WORLDS[lev](lev, t, f); S.cam = { lev, P: Pn, s, ox, oy };
      g.restore();
      // the next world, already there inside the way in
      const cx = (Pn.x - ox) * s, cy = (Pn.y - oy) * s, cr = Pn.r * s, show = Pn.glass ? Math.max(0.9, f) : sstep(0.03, 0.4, f), pulse = 0.5 + 0.5 * Math.sin(t * 1.6);
      if (show > 0.01 && cr > 0.002) {
        g.save(); g.beginPath(); g.arc(cx, cy, cr, 0, TAU); g.clip(); g.translate(cx, cy); const k = cr / Rfull; g.scale(k, k); K = u * dpr * k; S.vis = null; const keep = S.ptr; S.ptr = null; S.nest = true;
        if (show < 1) { g.globalAlpha = 1; } const GA0 = GA; GA = GA0 * show; al(1); WORLDS[lev + 1](lev + 1, t, 0); GA = GA0; S.ptr = keep; S.nest = false; g.restore();
      }
      // the rim of the way in: a soft ring of light, glass where it is a drop
      { const a = (Pn.glass ? 0.5 : 0.25 + 0.2 * pulse * (1 - f)) * (1 - sstep(0.75, 1, f)), r0 = cr * 1.9, gr = g.createRadialGradient(cx, cy, cr * 0.55, cx, cy, r0); gr.addColorStop(0, rgba(Pn.col, 0)); gr.addColorStop(0.42, rgba(Pn.col, a * (0.5 + f * 0.5))); gr.addColorStop(0.5, rgba('#ffffff', a)); gr.addColorStop(1, rgba(Pn.col, 0)); al(1); g.fillStyle = gr; g.fillRect(cx - r0, cy - r0, r0 * 2, r0 * 2);
        if (Pn.glass && f < 0.6) { al(0.85 * (1 - f / 0.6)); g.strokeStyle = '#ffffff'; g.lineCap = 'round'; g.lineWidth = cr * 0.09; g.beginPath(); g.arc(cx, cy, cr * 0.74, Math.PI * 1.08, Math.PI * 1.42); g.stroke(); E(cx + cr * 0.38, cy + cr * 0.42, cr * 0.09, cr * 0.05, rgba('#ffffff', 0.6), -0.7); al(1); } }
      // the whole picture breathes with light as you pass through
      { const b = Math.sin(Math.PI * f); if (b > 0.01) { al(1); glow(cx, cy, Math.max(cr * 2.2, 0.3), '#ffffff', 0.3 * b); } }
      // sparkles
      for (let i = S.sp.length - 1; i >= 0; i--) { const p = S.sp[i]; p.l -= dt / p.d; if (p.l <= 0) { S.sp.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= dt * 0.01; const a = Math.sin(p.l * Math.PI); glow(p.x, p.y, p.r * 5, p.c, 0.5 * a); E(p.x, p.y, p.r * a, null, rgba('#ffffff', 0.9 * a)); }
      if (st.px > -999 && !reduce) { const x = (st.px - W / 2) / u, y = (st.py - H / 2) / u; if (S.lastP && Math.hypot(x - S.lastP[0], y - S.lastP[1]) > 0.012 && S.sp.length < 60) S.sp.push({ x, y, vx: (R() - 0.5) * 0.03, vy: -0.01 - R() * 0.02, r: 0.004 + R() * 0.004, l: 1, d: 1.6 + R(), c: ['#fff3b0', '#ffd0e6', '#cfeaff'][(R() * 3) | 0] }); S.lastP = [x, y]; } else S.lastP = null;
      // a soft frame, like the edge of a dream
      { const gr = g.createRadialGradient(0, 0, Math.min(hw, hh) * 0.9, 0, 0, Math.hypot(hw, hh) * 1.05); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,246,230,0.34)'); al(1); g.fillStyle = gr; g.fillRect(-hw, -hh, hw * 2, hh * 2); }
      g.restore(); g.globalAlpha = 1;
      if (FAYC) { FAYC.draw(g, S.W, S.H, st.t, dt, 'moth', GA); const e = FAYC.event(); if (e) { if (e === 'give') smp('kid/giggle', 0.3, { rate: 1.05 }); else if (e === 'bye' || e === 'pick') smp('flutter', 0.35, { rate: e === 'bye' ? 0.85 : 1.2 }); else smp('chime', 0.3, { rate: e === 'hop' ? 1.5 : 1 }); } }

      const sn = S.on ? sound() : null;
      if (sn && sn.tape) { // each fall inwards has its own sigh, and it plays backwards on the way out
        sn.tape.step(st.sv, dt, GA, 0.5 + 0.5 * (1 - Math.sin(Math.PI * f) * 0.6));
        for (let k = 0; k < N; k++) { const d = sn.tape.cross('in' + k, q, (k + 0.45) / N); if (!d) continue; if (k === N - 1) sn.tape.play('dawn', 0.55, { rev: d < 0, gap: 3000 }); else sn.tape.play('dive', 0.4, { rev: d < 0, rate: 0.9 + k * 0.06, gap: 2500 }); if (k === 2) sn.tape.play('drop', 0.45, { rev: d < 0, delay: d > 0 ? 0.5 : 0, gap: 2500 }); }
      }
    }

    // a tap: a butterfly turns a loop, or a flower grows where you touched
    function down(x, y) {
      S.on = true; const cam = S.cam; if (!cam || !S.W) return; if (FAYC && FAYC.down(x, y)) return;
      const wx = (x - S.W / 2) / S.u / cam.s + cam.ox, wy = (y - S.H / 2) / S.u / cam.s + cam.oy, w = cam.lev, n = (R() * 8) | 0;
      const burst = (col) => { const sx = (x - S.W / 2) / S.u, sy = (y - S.H / 2) / S.u; if (!reduce) for (let k = 0; k < 10; k++) { const a = R() * TAU, v = 0.03 + R() * 0.06; S.sp.push({ x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.02, r: 0.004 + R() * 0.005, l: 1, d: 1.4 + R() * 1.2, c: col }); } };
      const list = (S.flocks[w] || []).map((b, k) => [b.X, b.Y, b.s, w * 100 + k]).concat(w === 4 ? S.ringB : []);
      for (const b of list) if (b && b[0] != null && Math.hypot(wx - b[0], wy - b[1]) < b[2] * 0.75) { S.joy[b[3]] = 1; burst('#cfeaff'); if (!smp('flutter', 0.4, { rate: 0.9 + R() * 0.25 })) bell(SCALE[n] * 2, 0.04); smp('chime', 0.22, { rate: [1, 1.125, 1.25, 1.5][n % 4], delay: 0.15 }); return; }
      if (S.palAt && Math.hypot(wx - S.palAt[0], wy - S.palAt[1]) < S.palAt[2] && nextCoat()) { burst('#ffd0dc'); if (S.palAt[3]) smp('kid/giggle', 0.35, { rate: 1.05 }); else smp('kid/yawn', 0.4, { rate: 0.85 }) || smp('kid/ooh', 0.2); return; } // pat the child: a sleepy snuffle, or a glad yip
      if (S.grown.length >= 22) S.grown.shift();
      const i = STEMMED[(R() * STEMMED.length) | 0]; S.grown.push({ w, i, x: wx, y: wy + 0.05 / cam.s, h: (0.2 + R() * 0.12) / cam.s, rot: (R() - 0.5) * 0.3, born: S.rt });
      burst('#fff3b0'); if (!smp('bloom', 0.4, { rate: [1, 1.125, 1.25, 1.5, 0.75][n % 5] })) { bell(SCALE[n], 0.06); bell(SCALE[(n + 2) % 8], 0.04, 0.12); }
    }
    function dispose() { if (S.snd) { S.snd.stop(); S.snd = null; } }
    return { draw, down, dispose };
  }

  (window.BB_CHAPTERS = window.BB_CHAPTERS || {}).dream = { name: 'Infinitely In', create };
})();
