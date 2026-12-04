/*
 * The Scribblery (Kradseriet): a chapter for Bloody Brilliant.
 *
 * A page of a sketchbook, and a child with a crayon in its hand. The world draws itself in
 * crayon as you scroll: a sun, trees, a house, a rainbow. Now and then the child draws a doodle,
 * and the doodle gets eyes and legs and walks along behind it.
 *
 * Then it is the reader's turn. Draw a line anywhere and it comes alive too and joins the
 * parade. A tap makes a dot creature; a tap on a creature makes it hop. At the end of the page
 * the child's sketchbook lies open and they all hop into it. The reader's own doodles are kept
 * (in localStorage, when there is one) and are already walking behind the child on the next visit.
 *
 * No words are drawn, ever (see CLAUDE.md). Stand-alone: nothing here touches index.html.
 *
 *   BB_CHAPTERS.scribble = { name, create(env) -> { draw(g, st), down(x, y), up(x, y), cancel(), drag: true, dispose() } }
 *   drag: true tells the host that a finger draws here. On a phone the host decides per touch: a swipe that
 *   starts up or down scrolls the story (and the host calls cancel()), one that starts sideways draws.
 *   env: { seed, reduce, audio() -> { ac, out } | null, pal, bed === false, samples === false, store === false }
 *   st:  { W, H, t, dt, q, A, px, py, sv }
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const sstep = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const COLS = ['#e8453c', '#2f7fe0', '#2bb673', '#f2a516', '#9a4fd0', '#ef5fa7', '#12a8a8'];
  const KEY = 'bb.scribblery.v1', KEEP = 8, MAXUSER = 10;

  // ------------------------------------------------------------------ doodles, as flat [x, y, x, y, ...] lists
  const spiral = (cx, cy, r, turns, n, wob) => { const p = []; for (let i = 0; i <= n; i++) { const f = i / n, a = f * TAU * turns, rr = r * (0.12 + 0.88 * f) * (1 + (wob || 0) * Math.sin(a * 3.3)); p.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } return p; };
  const arc = (cx, cy, r, a0, a1, n) => { const p = []; for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n); p.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } return p; };
  const SHAPES = {
    spiral: () => spiral(0, -0.5, 0.5, 2.6, 34, 0.04),
    zig: () => { const p = []; for (let i = 0; i <= 8; i++) p.push(-0.6 + i * 0.15, i % 2 ? -0.75 : -0.05); return p; },
    star: () => { const p = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * TAU * 0.4; p.push(Math.cos(a) * 0.55, -0.55 + Math.sin(a) * 0.55); } return p; },
    loops: () => { const p = []; for (let i = 0; i <= 44; i++) { const f = i / 44; p.push(-0.7 + 1.4 * f + 0.2 * Math.sin(f * TAU * 4), -0.4 - 0.25 * Math.sin(f * Math.PI) + 0.28 * Math.cos(f * TAU * 4)); } return p; },
    dot: () => spiral(0, -0.5, 0.5, 2.2, 20, 0),
  };
  const AUTOS = [{ at: 0.1, shape: 'spiral', col: 0 }, { at: 0.3, shape: 'zig', col: 2 }, { at: 0.5, shape: 'star', col: 3 }, { at: 0.68, shape: 'loops', col: 4 }];

  function create(env) {
    env = env || {};
    let seed = (env.seed | 0) || 1; const R = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    const reduce = !!env.reduce;
    const PAL = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.draw) || env.pal || null;
    let g = null, GA = 1;
    const S = { W: 0, H: 0, u: 1, P: false, D: 1, ground: 0, cam: null, walk: 0, mv: 0, rt: 0, on: false, snd: null, items: [], cr: [], pen: null, sawUp: false, ci: (R() * COLS.length) | 0, joy: 0, seenQ: null, uid: 0, sp: [] };
    const al = (a) => { g.globalAlpha = clamp(a, 0, 1) * GA; };

    // ---------------------------------------------------------------- sound (optional)
    const nextCoat = () => { const P = typeof window !== 'undefined' && window.BB_PAL; if (P && P.nextCoat) P.nextCoat(); return true; }; // a tap on the child changes its raincoat
    function sound() {
      if (S.snd) return S.snd; const a = env.audio && env.audio(); if (!a) return null;
      const ac = a.ac, out = ac.createGain(); out.connect(a.out);
      const tape = (typeof window !== 'undefined' && window.BB_SOUND && env.samples !== false) ? window.BB_SOUND.create(ac, out, { dir: 'scribble', bed: env.bed !== false, sfx: ['draw', 'alive', 'steps', 'squeak', 'hop', 'book', 'kid/giggle', 'kid/hum'] }) : null;
      S.snd = { ac, out, tape, stop() { try { if (tape) tape.stop(); out.disconnect(); } catch (e) {} } };
      return S.snd;
    }
    const smp = (name, vol, o) => { const s = sound(); return !!(s && s.tape && s.tape.play(name, vol, o)); };
    // a little pip, for when the recorded sound is not there
    function pip(f, vol) { const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime, o = ac.createOscillator(), og = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t0); o.frequency.exponentialRampToValueAtTime(f * 1.5, t0 + 0.12); og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(vol, t0 + 0.015); og.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.3); o.connect(og); og.connect(s.out); o.start(t0); o.stop(t0 + 0.35); }

    // ---------------------------------------------------------------- crayon
    // a crayon line through pts (scaled by s, moved to ox, oy): only the first `prog` of it, and it boils a little, as hand-drawn film does
    function cray(pts, ox, oy, s, col, w, prog, sd, a) {
      const n = pts.length >> 1; if (n < 2 || prog <= 0) return; const m = prog >= 1 ? n : Math.max(2, Math.ceil(n * prog)), fr = reduce ? 0 : Math.floor(S.rt * 7), bo = w * 0.22;
      const trace = (dx, dy) => { g.beginPath(); for (let i = 0; i < m; i++) { const x = ox + pts[i * 2] * s + (hash(sd + i * 1.71 + fr * 13.3) - 0.5) * bo + dx, y = oy + pts[i * 2 + 1] * s + (hash(sd + i * 2.93 + fr * 7.1) - 0.5) * bo + dy; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
      g.lineCap = 'round'; g.lineJoin = 'round'; al((a == null ? 1 : a) * 0.92); g.strokeStyle = col; g.lineWidth = w; trace(0, 0);
      al((a == null ? 1 : a) * 0.3); g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.3; trace(-w * 0.16, -w * 0.18); // the waxy shine
    }

    // ---------------------------------------------------------------- the scenery: it draws itself as it comes into view
    const tree = () => [{ p: [0, 0, 0.03, -0.35, -0.02, -0.7, 0.01, -1], c: '#a5673f', w: 1.5 }, { p: spiral(0, -1.3, 0.55, 3.4, 40, 0.08), c: R() < 0.5 ? '#2bb673' : '#57c45a', w: 1.6 }];
    const flower = () => { const pet = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; const rr = 0.3 * (0.4 + 0.6 * Math.abs(Math.cos(a * 2.5))); pet.push(Math.cos(a) * rr, -0.95 + Math.sin(a) * rr); } return [{ p: [0, 0, 0.05, -0.35, -0.02, -0.7], c: '#2bb673', w: 1 }, { p: pet, c: COLS[[0, 4, 5, 3][(R() * 4) | 0]], w: 1.1 }, { p: spiral(0, -0.95, 0.09, 1.5, 8, 0), c: '#f2a516', w: 1.1 }]; };
    const grass = () => { const p = []; for (let i = 0; i <= 8; i++) p.push(-0.5 + i * 0.125, i % 2 ? -0.45 - R() * 0.4 : 0); return [{ p, c: '#57c45a', w: 1 }]; };
    const house = () => [{ p: [-0.5, 0, -0.5, -0.7, 0.5, -0.7, 0.5, 0, -0.5, 0], c: '#e8453c', w: 1.5 }, { p: [-0.62, -0.68, 0, -1.2, 0.62, -0.68], c: '#2f7fe0', w: 1.6 }, { p: [-0.1, 0, -0.1, -0.38, 0.12, -0.38, 0.12, 0], c: '#a5673f', w: 1.2 }, { p: [0.22, -0.3, 0.22, -0.52, 0.4, -0.52, 0.4, -0.3, 0.22, -0.3], c: '#f2a516', w: 1 }, { p: spiral(0.36, -1.5, 0.2, 2.5, 22, 0.1), c: '#9aa7b8', w: 0.9 }];
    const cloud = () => { const p = []; for (let i = 0; i <= 44; i++) { const f = i / 44; p.push(-1 + 2 * f + 0.17 * Math.sin(f * TAU * 5), -0.3 * Math.sin(f * Math.PI) + 0.22 * Math.cos(f * TAU * 5)); } return [{ p, c: '#7db8ee', w: 1.3 }]; };
    const sun = () => { const o = [{ p: spiral(0, 0, 0.5, 3.2, 40, 0.03), c: '#f2a516', w: 1.6 }]; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; o.push({ p: [Math.cos(a) * 0.68, Math.sin(a) * 0.68, Math.cos(a) * (0.95 + (i % 2) * 0.12), Math.sin(a) * (0.95 + (i % 2) * 0.12)], c: '#f7c53a', w: 1.2 }); } return o; };
    const bird = () => [{ p: [-0.5, -0.15, -0.3, -0.45, 0, -0.05, 0.3, -0.45, 0.5, -0.15], c: '#5a6478', w: 1 }];
    const rainbow = () => ['#e8453c', '#f2a516', '#2bb673', '#2f7fe0', '#9a4fd0'].map((c, i) => ({ p: arc(0, 0, 1 - i * 0.11, Math.PI, TAU, 26), c, w: 2 }));

    function setup(W, H) {
      S.W = W; S.H = H; S.u = Math.min(W, H); S.P = H > W; const u = S.u; S.D = W + u * 5.2; S.ground = H * (S.P ? 0.7 : 0.76); S.cam = null;
      const it = [], put = (x, y, s, par, st) => it.push({ x, y, s, par, st, sd: it.length * 17.3 });
      const sky = W + (S.D - W) * 0.55;
      put(W * 0.8, H * 0.17, u * 0.11, 0.55, sun());
      for (let x = W * 0.25, i = 0; x < sky + u; x += u * (0.55 + R() * 0.35), i++) i % 3 === 2 ? put(x, H * (0.2 + R() * 0.12), u * 0.035, 0.55, bird()) : put(x, H * (0.1 + R() * 0.2), u * (0.1 + R() * 0.05), 0.55, cloud());
      put(S.D - W * 0.45, S.ground - u * 0.02, u * 0.42, 0.85, rainbow());
      const kinds = [tree, flower, grass, flower, tree, house, grass, flower];
      for (let x = u * 0.3, i = 0; x < S.D - u * 0.9; i++) { const k = kinds[i % kinds.length]; put(x, S.ground - u * 0.012, u * (k === tree ? 0.14 + R() * 0.05 : k === house ? 0.2 : k === flower ? 0.085 + R() * 0.03 : 0.06), 1, k()); x += u * (k === house ? 0.6 : 0.3 + R() * 0.3); }
      for (let x = u * 0.5; x < S.D * 1.2; x += u * (0.5 + R() * 0.6)) put(x, S.ground + u * (0.1 + R() * 0.1), u * 0.07, 1.25, grass());
      S.items = it;
    }

    // ---------------------------------------------------------------- creatures
    // work out where a doodle's eyes and legs go
    function seal(c) {
      const p = c.pts; let x0 = 1e9, x1 = -1e9, y0 = 1e9, ti = 0; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); if (p[i + 1] < y0) { y0 = p[i + 1]; ti = i; } }
      c.w = Math.max(0.02, x1 - x0); c.h = Math.max(0.02, -y0); c.e = clamp(Math.max(c.w, c.h) * 0.13, 0.013, 0.03); c.ex = clamp(p[ti], x0 + c.e, x1 - c.e); c.ey = y0; c.leg = clamp(c.w * 0.26, 0.012, 0.05);
      c.wp = R() * TAU; c.ph = R() * TAU; c.hop = 0; c.fv = 0; c.id = ++S.uid; if (c.age == null) c.age = 0; return c;
    }
    const preset = (shape, size) => SHAPES[shape]().map((v) => v * size);
    // a doodle from what the reader drew (pixels): kept at its own size, within reason, standing on its lowest point
    function fromStroke(raw, col) {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < raw.length; i += 2) { x0 = Math.min(x0, raw[i]); x1 = Math.max(x1, raw[i]); y0 = Math.min(y0, raw[i + 1]); y1 = Math.max(y1, raw[i + 1]); }
      const u = S.u, big = Math.max(x1 - x0, y1 - y0, 1), k = clamp(big, u * 0.07, u * 0.24) / big / u, cx = (x0 + x1) / 2, n = raw.length >> 1, stepN = Math.max(1, Math.ceil(n / 48)), pts = [];
      for (let i = 0; i < n; i += stepN) pts.push((raw[i * 2] - cx) * k, (raw[i * 2 + 1] - y1) * k); if ((n - 1) % stepN) pts.push((raw[n * 2 - 2] - cx) * k, (raw[n * 2 - 1] - y1) * k);
      return seal({ pts, col, kind: 'user', x: cx, lift: Math.max(0, S.ground - y1), draw: 0 });
    }
    function keep() { // the reader's doodles, for the next visit
      if (env.store === false) return; try { if (typeof localStorage === 'undefined') return; const mine = S.cr.filter((c) => c.kind !== 'auto' && !c.gone).slice(-KEEP).map((c) => ({ c: c.col, p: c.pts.map((v) => Math.round(v * 1000)) })); localStorage.setItem(KEY, JSON.stringify(mine)); } catch (e) {}
    }
    (function recall() {
      if (env.store === false) return; try { if (typeof localStorage === 'undefined') return; const a = JSON.parse(localStorage.getItem(KEY) || '[]'); if (!Array.isArray(a)) return;
        for (const d of a.slice(-KEEP)) if (d && Array.isArray(d.p) && d.p.length >= 4 && d.p.length <= 120 && d.p.every((v) => typeof v === 'number' && isFinite(v))) S.cr.push(seal({ pts: d.p.map((v) => clamp(v / 1000, -0.4, 0.4)), col: COLS[d.c | 0] ? d.c | 0 : 0, kind: 'saved', x: null, lift: 0, draw: 0, age: 9 })); } catch (e) {}
    })();
    const colOf = (c) => COLS[c.col] || COLS[0];

    function creature(c, x, base, sc, look, alive, prog) {
      const u = S.u, s = u * sc, t = S.rt, leg = u * 0.034 * sc * alive, hopY = Math.sin(clamp(c.hop, 0, 1) * Math.PI) * u * 0.09, bob = Math.abs(Math.sin(c.wp)) * leg * 0.35 + Math.sin(t * 2.2 + c.ph) * u * 0.002, w = u * 0.011 * Math.sqrt(sc), col = colOf(c);
      const by = base - leg - bob - hopY;
      if (alive > 0.02) for (const sd of [-1, 1]) { // two little legs with feet
        const ax = x + sd * c.leg * s, sw = Math.sin(c.wp + (sd < 0 ? 0 : Math.PI)), fx = ax + sw * leg * 0.55, fy = base - hopY - Math.max(0, Math.cos(c.wp + (sd < 0 ? 0 : Math.PI))) * leg * 0.3 * (c.hop > 0 ? 0 : 1);
        cray([ax, by - u * 0.004, fx, fy, fx + leg * 0.45, fy], 0, 0, 1, col, w * 0.8, 1, c.id * 31 + sd);
      }
      g.save(); g.translate(x, by); g.rotate(Math.sin(c.wp) * 0.07 * alive + (c.hop > 0 ? Math.sin(c.hop * TAU) * 0.2 : 0));
      cray(c.pts, 0, 0, s, col, w, prog, c.id * 7.7);
      if (alive > 0.02) { // eyes pop open on the top of it; they look about, and blink
        const e = c.e * s * (0.2 + 0.8 * alive) * (1 + Math.sin(clamp(alive, 0, 1) * Math.PI) * 0.35), ex = c.ex * s, ey = c.ey * s + e * 0.5, blink = ((t * 0.31 + c.ph) % 1) < 0.035;
        for (const sd of [-1, 1]) { const px = ex + sd * e * 1.08; al(1); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px, ey, e, 0, TAU); g.fill(); g.strokeStyle = '#3b3340'; g.lineWidth = Math.max(1, e * 0.2); g.stroke();
          if (blink) { g.beginPath(); g.moveTo(px - e * 0.7, ey); g.lineTo(px + e * 0.7, ey); g.stroke(); } else { g.fillStyle = '#3b3340'; g.beginPath(); g.arc(px + look[0] * e * 0.42, ey + look[1] * e * 0.42, e * 0.48, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(px + look[0] * e * 0.42 - e * 0.15, ey + look[1] * e * 0.42 - e * 0.15, e * 0.15, 0, TAU); g.fill(); } }
      }
      g.restore();
    }

    // the sketchbook, lying open at the end of the page
    function book(bx, by, a) {
      const u = S.u, pw = u * 0.22, ph = u * 0.15, sk = pw * 0.12;
      const quad = (x0, x1, pad, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(x0 - (x0 < bx ? pad : 0), by + pad); g.lineTo(x1 + (x1 > bx ? pad : 0), by + pad); g.lineTo(x1 - (x1 > bx ? sk - pad : 0), by - ph - pad); g.lineTo(x0 + (x0 < bx ? sk - pad : 0), by - ph - pad); g.closePath(); g.fill(); };
      al(a * 0.16); g.fillStyle = '#3b3340'; g.beginPath(); g.ellipse(bx, by + u * 0.022, pw * 1.05, u * 0.022, 0, 0, TAU); g.fill();
      al(a); quad(bx - pw, bx, u * 0.012, '#3b5bd6'); quad(bx, bx + pw, u * 0.012, '#3b5bd6'); quad(bx - pw, bx, 0, '#fffdf6'); quad(bx, bx + pw, 0, '#fff9ec');
      al(a * 0.5); g.strokeStyle = '#cfe0ee'; g.lineWidth = Math.max(1, u * 0.0016); for (let i = 1; i < 5; i++) { const y = by - ph * (i / 5), k = (i / 5) * sk; g.beginPath(); g.moveTo(bx - pw + k, y); g.lineTo(bx + pw - k, y); g.stroke(); }
      al(a); g.strokeStyle = '#5a6478'; g.lineWidth = u * 0.006; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { const y = by - ph * (0.08 + i * 0.17); g.beginPath(); g.ellipse(bx, y, u * 0.012, u * 0.006, 0, Math.PI * 0.9, Math.PI * 2.1); g.stroke(); }
    }
    const cell = (i, bx, by) => { const u = S.u, c = i % 5, r = ((i / 5) | 0) % 3, f = (c + 0.5) / 5; return [bx + (f - 0.5) * u * 0.44 * (0.9 - r * 0.07) + (f < 0.5 ? -1 : 1) * u * 0.006, by - u * 0.15 * (0.1 + r * 0.31)]; };

    // ---------------------------------------------------------------- the pen
    function endPen() {
      const p = S.pen; if (!p) return; S.pen = null; const u = S.u, pts = p.pts; let len = 0; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
      const x = pts[0], y = pts[1];
      if (len < u * 0.035) { // a tap
        for (const c of S.cr) if (c.sx != null && !c.gone && Math.hypot(x - c.sx, y - c.sy) < Math.max(u * 0.06, c.sr)) { c.hop = 1; if (!smp('squeak', 0.4, { rate: clamp(0.11 / Math.max(c.w, c.h), 0.75, 1.5) })) pip(700, 0.05); smp('hop', 0.3, { delay: 0.05 }); return; }
        if (S.palAt && Math.hypot(x - S.palAt[0], y - S.palAt[1]) < S.palAt[2] && nextCoat()) { S.joy = 1; if (!smp('kid/giggle', 0.4, { rate: 0.95 + R() * 0.15 })) pip(520, 0.05); return; }
        const d = seal({ pts: preset('dot', 0.075), col: p.col, kind: 'user', x, lift: Math.max(0, S.ground - y - u * 0.04), draw: 0 }); born(d); return;
      }
      born(fromStroke(pts, p.col));
    }
    function born(c) {
      const mine = S.cr.filter((k) => k.kind !== 'auto' && !k.gone); if (mine.length >= MAXUSER) mine[0].gone = 0.0001; // the oldest one wanders off to make room
      S.cr.push(c); S.ci = (S.ci + 1 + ((R() * 2) | 0)) % COLS.length; keep();
    }
    function down(x, y) { S.on = true; if (!S.W) return; S.pen = { pts: [x, y], col: S.ci, t: S.rt, still: 0, lost: 0 }; }
    function up() { S.sawUp = true; endPen(); }
    function cancel() { S.pen = null; } // the host decided this finger is scrolling, not drawing

    // ---------------------------------------------------------------- frame
    function draw(g_, st) {
      g = g_; const W = st.W, H = st.H, rt = st.t, q = clamp(st.q, 0, 1), dt = clamp(st.dt || 0.016, 0.001, 0.05);
      GA = st.A == null ? 1 : clamp(st.A, 0, 1); if (GA <= 0.003) return;
      if (W !== S.W || H !== S.H) setup(W, H);
      S.on = S.on || GA > 0.3; S.rt = rt; const u = S.u, P = S.P, ground = S.ground, has = st.px > -999;
      const target = q * (S.D - W), first = S.cam == null; if (first) S.cam = target; const c0 = S.cam; S.cam += (target - S.cam) * Math.min(1, dt * 6); const cam = S.cam, dcam = cam - c0;
      S.walk += dcam / (u * 0.085); S.mv += (clamp(Math.abs(dcam) / dt / (u * 0.3), 0, 1) - S.mv) * Math.min(1, dt * 5); S.joy = Math.max(0, S.joy - dt * 0.7);
      const kEnd = sstep(0.86, 0.975, q), bk = sstep(0.78, 0.86, q), r = u * (P ? 0.11 : 0.09), palX = W * (P ? 0.46 - 0.2 * bk : 0.42), palY = ground - r * 2.3, bookX = palX + r * 1.7 + u * 0.22 + (1 - bk) * W * 0.7, bookY = ground + u * 0.07;

      // the child's own doodles come and go with the scroll
      for (let i = 0; i < AUTOS.length; i++) { const A = AUTOS[i], have = S.cr.find((c) => c.auto === i && !c.gone);
        if (q >= A.at && !have) { const c = seal({ pts: preset(A.shape, 0.13), col: A.col, kind: 'auto', auto: i, x: first || S.seenQ == null || Math.abs(q - S.seenQ) > 0.2 ? null : palX - r * 2, lift: 0, draw: 0.9 }); if (c.x == null) c.age = 9; else { c.lift = r * 1.5; if (!smp('draw', 0.3)) pip(300, 0.03); } S.cr.push(c); }
        else if (q < A.at - 0.012 && have) { have.gone = 0.0001; smp('draw', 0.22, { rev: true }); } }
      S.seenQ = q;

      // the reader's pen
      if (S.pen) { const p = S.pen, n = p.pts.length;
        if (has) { p.lost = 0; const d = Math.hypot(st.px - p.pts[n - 2], st.py - p.pts[n - 1]); if (d > u * 0.008 && n < 800) { p.pts.push(st.px, st.py); p.still = 0; if (n > 6 && !smp('draw', 0.26, { gap: 1100, rate: 0.9 + R() * 0.25 })) { /* quiet */ } } else p.still += dt; } else p.lost += dt;
        if (rt - p.t > 8 || (!S.sawUp && (p.lost > 0.15 || p.still > 0.8))) endPen(); }

      // ---- the paper
      al(1); g.fillStyle = '#fbf5e6'; g.fillRect(0, 0, W, H);
      al(0.55); g.strokeStyle = '#cfe0ee'; g.lineWidth = Math.max(1, u * 0.002); g.beginPath(); for (let y = u * 0.09; y < H; y += u * 0.075) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke();
      al(0.5); g.strokeStyle = '#f3b6c4'; g.beginPath(); const mg = W * 1.4, mx = ((u * 0.16 - cam) % mg + mg) % mg; g.moveTo(mx, 0); g.lineTo(mx, H); g.stroke();
      for (let i = 0; i < 3; i++) { al(0.16); g.fillStyle = '#3b3340'; g.beginPath(); g.arc(mx - u * 0.07, H * (0.2 + i * 0.3), u * 0.016, 0, TAU); g.fill(); }
      // far hills, one long wobbly line
      { const stp = u * 0.12, o = cam * 0.4, i0 = Math.floor(o / stp) - 1, n = Math.ceil(W / stp) + 3, p = []; for (let i = 0; i < n; i++) { const wx = (i0 + i) * stp; p.push(wx - o, ground - u * (0.2 + 0.07 * Math.sin(wx / u * 1.3) + 0.03 * Math.sin(wx / u * 3.1 + 1))); } cray(p, 0, 0, 1, '#b9c6d8', u * 0.008, 1, i0 * 3.1, 0.7); }
      // everything that is drawn on the page
      const things = (front) => { for (const it of S.items) { if ((it.par > 1) !== front) continue; const sx = it.x - cam * it.par; if (sx < -it.s * 2.2 || sx > W + it.s * 2.2) continue; const pr = clamp((W * 1.02 - sx) / (W * 0.26), 0, 1) * it.st.length; for (let j = 0; j < it.st.length; j++) { const k = clamp(pr - j, 0, 1); if (k <= 0) break; const s = it.st[j]; cray(s.p, sx, it.y, it.s, s.c, s.w * u * 0.0075, k, it.sd + j * 5.3); } } };
      things(false);
      { const stp = u * 0.16, i0 = Math.floor(cam / stp) - 1, n = Math.ceil(W / stp) + 3, p = []; for (let i = 0; i < n; i++) { const wx = (i0 + i) * stp; p.push(wx - cam, ground + u * 0.006 * Math.sin(wx * 0.013)); } cray(p, 0, 0, 1, '#8a6f58', u * 0.011, 1, i0 * 1.7); }
      things(true);
      if (bk > 0.01) book(bookX, bookY, 1);

      // ---- the parade
      const live = S.cr.filter((c) => !c.gone), n = live.length, total = live.reduce((a, c) => a + c.w * u + u * 0.035, 0), sq = clamp((palX - r * 1.5 + u * 0.5) / Math.max(1, total), 0.55, 1), look = has ? null : [0.7, 0.1], jumping = [];
      let drawing = null, slot = 0, acc = 0; // each stands a body's width behind the one in front; a long queue closes up
      for (let i = S.cr.length - 1; i >= 0; i--) { const c = S.cr[i]; if (c.gone) { c.gone += dt; if (c.gone > 0.45) S.cr.splice(i, 1); } }
      for (const c of S.cr) {
        c.age += dt; const alive = clamp((c.age - c.draw) / 0.35, 0, 1), idx = c.gone ? -1 : slot++, tx = palX - r * 1.5 - (acc + c.w * u * 0.5) * sq; if (!c.gone) acc += c.w * u + u * 0.035;
        if (c.x == null) c.x = tx;
        if (c.kind === 'auto' && c.age < c.draw) { c.x = palX - r * 2; c.lift = r * 1.5; drawing = c; }
        else if (alive >= 1) {
          if (!c.gone) { const dx = (tx - c.x) * Math.min(1, dt * 2.4); c.x += dx; c.wp += (Math.abs(dx) + Math.abs(dcam)) / (u * 0.02); } else c.x -= dt * u * 0.5;
          if (c.lift > 0) { c.fv += dt * u * 2.6; c.lift -= c.fv * dt; if (c.lift <= 0) { c.lift = 0; if (c.fv > u * 0.25) { c.hop = 0.6; smp('hop', 0.3, { rate: 0.9 + R() * 0.3 }); } c.fv = 0; } }
        }
        if (alive > 0 && !c.said) { c.said = true; if (c.age < 5) { S.joy = 1; if (!smp('alive', 0.36, { rate: [1, 1.12, 1.26, 0.9][c.id % 4] })) pip(600, 0.05); if (c.kind === 'user') smp('kid/giggle', 0.26, { delay: 0.35 }); } }
        if (c.hop > 0) c.hop = Math.max(0, c.hop - dt * 2.1);
        const e = idx < 0 ? 0 : clamp((kEnd - idx / (n + 1.2)) * (n + 1.2) / 1.7, 0, 1), inB = e >= 1; if (c.inB != null && inB !== c.inB) smp('hop', 0.26, { rate: 1.25, rev: !inB }); c.inB = inB;
        const lk = look || [clamp((st.px - c.x) / (u * 0.3), -1, 1), clamp((st.py - (ground - c.lift)) / (u * 0.3), -1, 1)], prog = c.gone ? 1 - c.gone / 0.45 : c.draw ? clamp(c.age / c.draw, 0, 1) : 1;
        c.e01 = e; c.lk = lk; c.al = c.gone ? Math.min(alive, prog) : alive; c.pr = prog; c.idx = idx;
        if (e > 0) { jumping.push(c); c.sx = null; continue; }
        c.sx = c.x; c.sy = ground - c.lift - c.h * u * 0.5; c.sr = Math.max(c.w, c.h) * u * 0.7;
        creature(c, c.x, ground - c.lift, 1, lk, c.al, prog);
      }

      // ---- the child, crayon in its hand
      if (PAL) {
        al(0.14); g.fillStyle = '#3b3340'; g.beginPath(); g.ellipse(palX, ground + r * 0.1, r * 1.1, r * 0.16, 0, 0, TAU); g.fill();
        const pen = S.pen && has, tgt = pen ? [st.px, st.py] : drawing ? [palX - r * 2, ground - r * 1.5] : kEnd > 0.02 ? [bookX, bookY] : null, joy = Math.max(S.joy > 0.5 ? 1 : S.joy * 2, sstep(0.975, 1, q));
        al(1); PAL(g, palX, palY, r, rt, { friend: false, prop: 'crayon', crayon: COLS[drawing ? drawing.col : S.pen ? S.pen.col : S.ci], walk: S.walk, wm: S.mv, wave: joy, lx: tgt ? clamp((tgt[0] - palX) / (u * 0.35), -1, 1) : 0, ly: tgt ? clamp((tgt[1] - (palY + r * 0.3)) / (u * 0.3), -1, 1) : 0 });
        S.palAt = [palX, palY + r, r * 1.7];
      }
      // ---- into the book they go: the nearest first, in a high hop, and there they are on the page
      for (const c of jumping) { const [cx, cy] = cell(c.idx, bookX, bookY), e = c.e01;
        if (e >= 1) { const k = Math.min(0.05 / c.w, 0.034 / c.h, 0.42); cray(c.pts, cx, cy, u * k, colOf(c), u * 0.005, 1, c.id * 7.7); al(1); g.fillStyle = '#3b3340'; for (const sd of [-1, 1]) { g.beginPath(); g.arc(cx + (c.ex + sd * c.e) * u * k, cy + (c.ey + c.e * 0.5) * u * k, Math.max(0.8, c.e * u * k * 0.5), 0, TAU); g.fill(); } }
        else { const f = e * e * (3 - 2 * e); c.hop = 0; creature(c, mix(c.x, cx, f), mix(ground, cy, f) - Math.sin(e * Math.PI) * u * 0.3, mix(1, 0.35, f), [0.6, 0.5], 1, 1); } }

      // ---- what the reader is drawing right now, and the crayon they hold
      if (S.pen && S.pen.pts.length >= 4) cray(S.pen.pts, 0, 0, 1, COLS[S.pen.col], u * 0.011, 1, 991);
      if (has && GA > 0.5) { const x = st.px, y = st.py, L = u * 0.085, wd = u * 0.02, col = COLS[S.pen ? S.pen.col : S.ci]; g.save(); g.translate(x, y); g.rotate(-0.85 + (S.pen ? Math.sin(rt * 20) * 0.04 : 0)); al(0.95); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.lineTo(wd * 0.9, -wd / 2); g.lineTo(L, -wd / 2); g.lineTo(L, wd / 2); g.lineTo(wd * 0.9, wd / 2); g.closePath(); g.fill(); al(0.35); g.fillStyle = '#ffffff'; g.fillRect(L * 0.45, -wd / 2, L * 0.3, wd); al(0.14); g.fillStyle = '#000000'; g.fillRect(wd * 0.9, wd * 0.15, L - wd * 0.9, wd * 0.35); g.restore(); }
      al(1);

      // ---- sound
      const sn = S.on ? sound() : null;
      if (sn && sn.tape) { sn.tape.step(st.sv || 0, dt, GA, 1);
        if (S.mv > 0.35 && n > 0) sn.tape.play('steps', 0.12 + Math.min(0.1, n * 0.012), { gap: 1500, rate: 0.95 + R() * 0.15 });
        const k = sn.tape.cross('book', q, 0.975); if (k) { sn.tape.play('book', 0.5, { rev: k < 0, gap: 3000 }); if (k > 0) sn.tape.play('kid/giggle', 0.3, { delay: 0.5 }); } }
    }
    function dispose() { if (S.snd) { S.snd.stop(); S.snd = null; } }
    return { draw, down, up, cancel, drag: true, dispose };
  }

  (window.BB_CHAPTERS = window.BB_CHAPTERS || {}).scribble = { name: 'The Scribblery', create };
})();
