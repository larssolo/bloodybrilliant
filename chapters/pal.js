/*
 * The companion of the new chapters: a small child in a yellow raincoat with a pointed hood.
 *
 * Drawn in flat shapes, like the scenes it walks through, and built as a jointed figure: nothing
 * is warped. The head turns (the face slides inside the hood), nods and tilts; the eyes look
 * about and blink; the hood's tip, the scarf and the coat's hem swing after it; the arms swing,
 * wave, reach and carry; the boots step, tap, kick and paddle. Left alone it keeps itself busy:
 * it looks about, cocks its head, waves, taps a boot, marvels, rocks on its heels.
 * It dresses for the chapter it is in.
 *
 *   BB_PAL.draw(g, x, y, r, t, o)
 *     x, y: the middle of the head     r: about the head's radius (the boots stand 2.35 r below)
 *   o (all optional):
 *     lx, ly: where it looks (-1..1; left alone it looks about by itself)
 *     bl: 0..1 blink (0.5 = eyes shut: asleep)     jump: 0..1     rot: lean
 *     wave: 0..1 glad (it waves, hops on its toes, a heart pops up)
 *     walk: step phase, wm: how much it is walking (0..1)     swim: any number = it floats and paddles
 *     hat: 'knit' | 'night'     scarf: true | colour
 *     suit: 'diver' (an orange suit, a mask, an air tank and bubbles)
 *     prop: 'lantern' (in its hand) with glow (0..1) | 'crayon' (crayon: its colour)
 *     reach: [dx, dy] a hand stretched out to that point (units of r from the head)
 *     still: true (no idle business: it only breathes and blinks)
 *     coat: 0..4 (which raincoat; left out, it wears the one the reader chose)     friend: false (without its doodle)
 *   BB_PAL.LANTERN: where the lantern's light is, in units of r from the head.   BB_PAL.FEET: how far down the boots are.
 *
 * The reader's own raincoat: BB_PAL.COATS, BB_PAL.coat() -> index | null, BB_PAL.setCoat(i) (kept in localStorage).
 * BB_PAL.chooser lets the reader pick one without a word: five children in five coats; tap one.
 *   chooser.open(), chooser.active(), chooser.draw(g, W, H, t, dt, px, py), chooser.down(x, y)
 *
 * BB_PAL.nextCoat() puts the next coat on: the chapters call it when the reader taps the child.
 *
 * The reader's own doodle: the last one they drew in The Scribblery (or a little spiral, if they have not drawn yet)
 * walks beside the child once the reader has asked for it: BB_PAL.friendOn(), BB_PAL.setFriend(bool).
 * In The Hush a little fairy comes by (BB_PAL.fairy(g, x, y, s, t)); tap her and the doodle comes along.
 *   BB_PAL.buddy(g, x, y, s, t, o) draws it with its feet at x, y and s tall or wide; o: walk, wm, lx, ly, asleep, hop,
 *   mono (one colour, for a shadow puppet). It returns false when the reader has not drawn one yet.
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mixn = (a, b, k) => a + (b - a) * k;
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const INK = '#2e2230', HAND = [-1.02, 1.25];
  const COATS = [
    { coat: '#f6c333', shade: '#e3ae22', boot: '#d6453b', scarf: '#4a9bd8' },
    { coat: '#e5533d', shade: '#c9412e', boot: '#2f5fae', scarf: '#f6c333' },
    { coat: '#4a8fe0', shade: '#3a78c6', boot: '#d6453b', scarf: '#f6c333' },
    { coat: '#4fb872', shade: '#3f9f5f', boot: '#d6453b', scarf: '#f6c333' },
    { coat: '#ef7fb0', shade: '#d9679a', boot: '#7a4fc0', scarf: '#f6efe2' },
  ];
  const DOODLE = ['#e8453c', '#2f7fe0', '#2bb673', '#f2a516', '#9a4fd0', '#ef5fa7', '#12a8a8']; // the crayons of The Scribblery
  const mem = {}, now = () => (typeof Date !== 'undefined' ? Date.now() : 0);
  const store = {
    get(k) { try { if (typeof localStorage !== 'undefined') { const v = localStorage.getItem(k); if (v != null) return v; } } catch (e) {} return mem[k] == null ? null : mem[k]; },
    set(k, v) { mem[k] = v; try { if (typeof localStorage !== 'undefined') localStorage.setItem(k, v); } catch (e) {} },
  };
  const CK = { i: null, at: -1e9 };
  function coat() { const n = now(); if (n - CK.at > 1000) { CK.at = n; const i = parseInt(store.get('bb.pal.coat'), 10); CK.i = i >= 0 && i < COATS.length ? i : null; } return CK.i; }
  function nextCoat() { const i = coat(); setCoat(((i == null ? 0 : i) + 1) % COATS.length); }
  const FK = { on: false, at: -1e9 };
  function friendOn() { const n = now(); if (n - FK.at > 1000) { FK.at = n; FK.on = store.get('bb.pal.friend') === '1'; } return FK.on; }
  function setFriend(b) { store.set('bb.pal.friend', b ? '1' : '0'); FK.on = !!b; FK.at = now(); }
  function setCoat(i) { i = clamp(i | 0, 0, COATS.length - 1); store.set('bb.pal.coat', String(i)); CK.i = i; CK.at = now(); }

  // ---- the reader's doodle: the last one they drew in The Scribblery, kept by that chapter
  const BUD = { raw: undefined, at: -1e9, d: null };
  function doodle() {
    const n = now(); if (n - BUD.at < 1000 && BUD.raw !== undefined) return BUD.d; BUD.at = n; const raw = store.get('bb.scribblery.v1'); if (raw === BUD.raw) return BUD.d; BUD.raw = raw; BUD.d = null;
    try { const a = JSON.parse(raw || '[]'), d = Array.isArray(a) && a[a.length - 1];
      if (d && Array.isArray(d.p) && d.p.length >= 4 && d.p.length <= 120 && d.p.every((v) => typeof v === 'number' && isFinite(v))) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < d.p.length; i += 2) { x0 = Math.min(x0, d.p[i]); x1 = Math.max(x1, d.p[i]); y0 = Math.min(y0, d.p[i + 1]); y1 = Math.max(y1, d.p[i + 1]); }
        const big = Math.max(x1 - x0, y1 - y0, 1), cx = (x0 + x1) / 2, pts = d.p.map((v, i) => (i % 2 ? (v - y1) / big : (v - cx) / big)); let ti = 0; for (let i = 0; i < pts.length; i += 2) if (pts[i + 1] < pts[ti + 1]) ti = i;
        const w = (x1 - x0) / big; BUD.d = { pts, c: DOODLE[d.c | 0] || DOODLE[0], w, ex: clamp(pts[ti], -w / 2 + 0.13, Math.max(-w / 2 + 0.13, w / 2 - 0.13)), ey: pts[ti + 1], leg: clamp(w * 0.26, 0.08, 0.3) };
      } } catch (e) {}
    return BUD.d;
  }
  const SPIRAL = (() => { const pts = []; for (let i = 0; i <= 30; i++) { const f = i / 30, a = f * TAU * 2.5, rr = 0.5 * (0.12 + 0.88 * f); pts.push(Math.cos(a) * rr, -0.5 + Math.sin(a) * rr); } return { pts, c: DOODLE[4], w: 1, ex: 0, ey: -1, leg: 0.26 }; })();
  // a little fairy, s tall or so: she is the one who can fetch the doodle
  function fairy(g, x, y, s, t) {
    const A = g.globalAlpha, fl = Math.sin(t * 22), bob = Math.sin(t * 2.4) * s * 0.12, E = (cx, cy, rx, ry, f, rot) => { g.beginPath(); g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); g.fillStyle = f; g.fill(); };
    g.save(); g.translate(x, y + bob);
    if (g.createRadialGradient) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, s * 2.2); gr.addColorStop(0, 'rgba(255,240,190,0.55)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; g.fillRect(-s * 2.2, -s * 2.2, s * 4.4, s * 4.4); }
    for (let i = 0; i < 5; i++) { const f = ((t * 0.9 + i * 0.2) % 1); g.globalAlpha = A * (1 - f) * 0.9; E(-s * 0.2 + Math.sin(i * 2.4 + t) * s * 0.5, s * (0.5 + f * 1.4), s * 0.06 * (1 - f) + 0.5, s * 0.06 * (1 - f) + 0.5, '#fff3c4'); }
    g.globalAlpha = A * 0.75; for (const sd of [-1, 1]) { g.save(); g.scale(sd * (0.75 + fl * 0.25), 1); E(s * 0.55, -s * 0.35, s * 0.55, s * 0.3, '#eaf6ff', -0.5); E(s * 0.42, s * 0.12, s * 0.36, s * 0.2, '#d9eeff', 0.5); g.restore(); }
    g.globalAlpha = A; g.strokeStyle = '#efc19f'; g.lineWidth = s * 0.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.12, s * 0.6); g.lineTo(-s * 0.14, s * 0.85); g.moveTo(s * 0.12, s * 0.6); g.lineTo(s * 0.16, s * 0.83); g.moveTo(s * 0.15, s * 0.05); g.lineTo(s * 0.55, -s * 0.2); g.stroke();
    g.fillStyle = '#ef7fb0'; g.beginPath(); g.moveTo(0, -s * 0.15); g.quadraticCurveTo(s * 0.5, s * 0.5, s * 0.36, s * 0.66); g.quadraticCurveTo(0, s * 0.78, -s * 0.36, s * 0.66); g.quadraticCurveTo(-s * 0.5, s * 0.5, 0, -s * 0.15); g.fill();
    E(0, -s * 0.42, s * 0.3, s * 0.3, '#efc19f'); E(0, -s * 0.62, s * 0.31, s * 0.18, '#f2c14a'); E(s * 0.05, -s * 0.82, s * 0.14, s * 0.13, '#f2c14a'); E(-s * 0.11, -s * 0.4, s * 0.04, s * 0.05, INK); E(s * 0.11, -s * 0.4, s * 0.04, s * 0.05, INK);
    g.strokeStyle = '#fff3c4'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(s * 0.55, -s * 0.2); g.lineTo(s * 0.85, -s * 0.6); g.stroke(); const tw = 0.8 + 0.3 * Math.sin(t * 9); g.fillStyle = '#fff3c4'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, rr = s * (k % 2 ? 0.07 : 0.2) * tw; g.lineTo(s * 0.85 + Math.cos(a) * rr, -s * 0.6 + Math.sin(a) * rr); } g.closePath(); g.fill();
    g.restore(); g.globalAlpha = A;
  }
  function buddy(g, x, y, s, t, o) {
    o = o || {}; if (!o.force && !friendOn()) return false; const d = doodle() || SPIRAL;
    const wp = o.walk || 0, wm = o.wm == null ? (o.walk != null ? 1 : 0) : o.wm, leg = s * 0.24, bob = Math.abs(Math.sin(wp)) * leg * 0.35 * wm + Math.sin(t * 2.2) * s * 0.012, hop = (o.hop || 0) * s * 0.5, col = o.mono || d.c, w = s * 0.085, A = g.globalAlpha;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = w * 0.8;
    for (const sd of [-1, 1]) { const ax = x + sd * d.leg * s, ph = wp + (sd < 0 ? 0 : Math.PI), fx = ax + Math.sin(ph) * leg * 0.5 * wm, fy = y - hop - Math.max(0, Math.cos(ph)) * leg * 0.3 * wm; g.beginPath(); g.moveTo(ax, y - leg - bob - hop); g.lineTo(fx, fy); g.lineTo(fx + leg * 0.45, fy); g.stroke(); }
    g.save(); g.translate(x, y - leg - bob - hop); g.rotate(Math.sin(wp) * 0.07 * wm + Math.sin(t * 1.7) * 0.03);
    const trace = (dx, dy) => { g.beginPath(); for (let i = 0; i < d.pts.length; i += 2) { const px = d.pts[i] * s + dx, py = d.pts[i + 1] * s + dy; i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); };
    g.lineWidth = w; trace(0, 0); if (!o.mono) { g.globalAlpha = A * 0.3; g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.3; trace(-w * 0.16, -w * 0.18); g.globalAlpha = A; }
    const e = 0.13 * s, ey = d.ey * s + e * 0.5, lx = clamp(o.lx || 0, -1, 1), ly = clamp(o.ly || 0, -1, 1), dark = o.mono || '#3b3340', blink = o.asleep || ((t * 0.31 + 0.4) % 1) < 0.035;
    for (const sd of [-1, 1]) { const px = d.ex * s + sd * e * 1.08; g.fillStyle = o.eye || '#ffffff'; g.beginPath(); g.arc(px, ey, e, 0, TAU); g.fill(); g.strokeStyle = dark; g.lineWidth = Math.max(0.5, e * 0.2); g.stroke();
      if (blink) { g.beginPath(); g.moveTo(px - e * 0.7, ey); g.lineTo(px + e * 0.7, ey); g.stroke(); } else { g.fillStyle = dark; g.beginPath(); g.arc(px + lx * e * 0.42, ey + ly * e * 0.42, e * 0.48, 0, TAU); g.fill(); } }
    g.restore(); return true;
  }

  // what it is up to by itself at time t: a new little piece of business every few seconds
  function idle(t, quiet) {
    const s = t / 3.4, seg = Math.floor(s), u = s - seg, kind = quiet ? -1 : Math.floor(hash(seg) * 7), side = hash(seg * 3.3) < 0.5 ? -1 : 1, e = Math.sin(Math.PI * clamp(u * 1.35, 0, 1)), e2 = e * e * (3 - 2 * e);
    const p = { lx: Math.sin(t * 0.53) * 0.35 + Math.sin(t * 0.21 + 2) * 0.25, ly: Math.sin(t * 0.37 + 1) * 0.25, tilt: Math.sin(t * 0.8) * 0.03, nod: 0, hi: 0, tapL: 0, tapR: 0, ooh: 0, rock: 0 };
    if (kind === 0) { p.lx = mixn(p.lx, side, e2); p.ly = mixn(p.ly, -0.3, e2); }
    else if (kind === 1) p.tilt += side * 0.2 * e2;
    else if (kind === 2) { p.hi = e2; p.lx = mixn(p.lx, 0.5, e2); }
    else if (kind === 3) { if (side < 0) p.tapL = e2; else p.tapR = e2; }
    else if (kind === 4) { p.ooh = e2; p.nod = -e2 * 0.06; p.ly = mixn(p.ly, -0.8, e2); }
    else if (kind === 5) p.rock = e2;
    else if (kind === 6) { p.lx = mixn(p.lx, Math.sin(u * 14) * 0.9, e2); p.nod = e2 * 0.03; }
    return p;
  }

  function draw(g, x, y, r, t, o) {
    o = o || {};
    const E = (cx, cy, rx, ry, f, rot) => { g.beginPath(); g.ellipse(cx, cy, Math.max(0.001, rx), Math.max(0.001, ry == null ? rx : ry), rot || 0, 0, TAU); g.fillStyle = f; g.fill(); };
    const L = (w, col, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const Q = (w, col, a, b, c, d, e, f) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c, d, e, f); g.stroke(); };
    const RR = (x0, y0, w, h, rad, f) => { g.fillStyle = f; g.beginPath(); if (g.roundRect) g.roundRect(x0, y0, w, h, rad); else g.rect(x0, y0, w, h); g.fill(); };
    const jump = o.jump || 0, joy = clamp(o.wave || 0, 0, 1), diver = o.suit === 'diver', swim = o.swim != null, wm = o.walk != null ? (o.wm == null ? 1 : o.wm) : 0, wp = o.walk || 0;
    const auto = ((t * 0.23 + 0.31) % 1) < 0.03 || ((t * 0.23 + 0.36) % 3) < 0.025, asleep = o.bl != null && Math.sin(clamp(o.bl, 0, 1) * Math.PI) > 0.9, shut = asleep || auto || (o.bl != null && Math.sin(clamp(o.bl, 0, 1) * Math.PI) > 0.5);
    const lantern = o.prop === 'lantern', crayon = o.prop === 'crayon', busy = !(asleep || o.still), I = idle(t, !busy), J = idle(t - 0.16, !busy);
    const told = (o.lx || 0) !== 0 || (o.ly || 0) !== 0, LX = asleep ? 0 : told ? clamp(o.lx || 0, -1, 1) : I.lx, LY = asleep ? 0.4 : told ? clamp(o.ly || 0, -1, 1) : I.ly;
    const tilt = I.tilt + (asleep ? 0.12 + Math.sin(t * 1.1) * 0.02 : 0) + joy * Math.sin(t * 7) * 0.05, lag = J.tilt - I.tilt + (J.lx - I.lx) * 0.25 + Math.sin(wp - 0.6) * 0.012 * wm;
    const breath = Math.sin(t * (asleep ? 1.1 : 2.1)), bounce = joy * Math.abs(Math.sin(t * 7)) + Math.abs(Math.sin(wp)) * wm * 0.7, rock = I.rock * Math.sin(t * 5);
    const own = o.coat != null ? o.coat : coat(), K = COATS[own == null ? 0 : clamp(own | 0, 0, COATS.length - 1)], coat_ = K.coat, shade = K.shade, skin = '#efc19f', boot = K.boot, cloth = '#31475a', hair = '#6b4636';
    if (o.friend !== false) buddy(g, x + r * 1.8, y + r * (2.32 + (swim ? Math.sin(t * 1.3 + 1) * 0.08 - 0.2 : 0)), r * 0.95, t + 1.3, { walk: wp + 1, wm, lx: LX, ly: LY, asleep, hop: joy * Math.abs(Math.sin(t * 7 + 1)) + jump }); // its doodle, at its side

    g.save(); g.translate(x, y - jump * r - bounce * 0.07 * r); g.rotate((o.rot || 0) + Math.sin(wp) * 0.05 * wm + (swim ? Math.sin(t * 1.3) * 0.07 : 0) + rock * 0.05); g.scale(r, r); const A0 = g.globalAlpha;
    if (diver) { RR(0.4, 0.95, 0.4, 1.05, 0.18, '#f2b73a'); const a = g.globalAlpha; g.globalAlpha = a * 0.35; E(0.52, 1.3, 0.05, 0.3, '#ffffff'); g.globalAlpha = a; g.fillStyle = '#5a5f70'; g.fillRect(0.53, 0.83, 0.14, 0.14); }

    // ---- legs and boots: each on its own hip. They step, tap, kick with joy, paddle in the water
    for (const s of [-1, 1]) {
      const ph = s < 0 ? 0 : Math.PI, kick = joy * Math.max(0, Math.sin(t * 7 + ph)), step = wm * Math.max(0, Math.sin(wp + ph)), pad = swim ? Math.sin(t * 3.2 + ph) : 0, tp = (s < 0 ? I.tapL : I.tapR) * Math.max(0, Math.sin(t * 13));
      const up = kick * 0.2 + step * 0.24 + tp * 0.1 + (swim ? 0.06 + pad * 0.12 : 0), fx = s * (0.25 + kick * 0.1 + (swim ? 0.06 + pad * 0.05 : 0)), fy = 2.15 - up, rot = s * (-kick * 0.35 - tp * 0.3 + pad * 0.3) + step * 0.12;
      L(0.2, cloth, [s * 0.25, 1.75, fx, fy - 0.08]);
      g.save(); g.translate(fx, fy); g.rotate(rot); RR(s < 0 ? -0.25 : -0.17, -0.15, 0.42, 0.3, 0.12, boot); g.restore();
    }
    // ---- the coat_: it breathes, and its hem swings after the walk
    const sq = 1 + breath * 0.012 - bounce * 0.03, hs = Math.sin(wp - 0.8) * 0.05 * wm + lag * 1.6 + rock * 0.03;
    g.save(); g.translate(0, 2); g.scale(2 - sq, sq); g.translate(0, -2);
    g.fillStyle = coat_; g.beginPath(); g.moveTo(-0.48, 0.8); g.quadraticCurveTo(-0.95, 1.5, -0.86 + hs, 1.95); g.quadraticCurveTo(hs, 2.12, 0.86 + hs, 1.95); g.quadraticCurveTo(0.95, 1.5, 0.48, 0.8); g.closePath(); g.fill();
    L(0.03, shade, [0, 0.9, hs * 0.6, 2.0]); E(0, 1.25, 0.06, 0.06, shade); E(hs * 0.3, 1.6, 0.06, 0.06, shade);
    if (diver) { L(0.07, '#2f3550', [-0.34, 0.9, -0.2, 1.95]); L(0.07, '#2f3550', [0.34, 0.9, 0.2, 1.95]); }
    g.restore();
    // ---- arms, from the shoulder: one carries or reaches, the other swings and waves
    const hold = lantern || crayon || o.reach, sw = Math.sin(wp) * 0.16 * wm, pd = swim ? Math.sin(t * 3.2) : 0;
    const armTo = (s, hx, hy) => { const sx = s * 0.55, sy = 1.0; Q(0.26, coat_, sx, sy, (sx + hx) / 2 + s * 0.16, (sy + hy) / 2 + 0.16 * (hy > sy ? 1 : -0.4), hx, hy); E(hx, hy, 0.13, 0.13, boot); };
    const hi = Math.max(joy, I.hi), wv = Math.sin(t * 9) * 0.14 * hi; // the free hand: hanging, swinging, or up and waving
    armTo(1, mixn(0.9 + (swim ? 0.25 + pd * 0.12 : 0), 1.3 + wv, hi), mixn(1.72 - sw - (swim ? 0.45 + pd * 0.15 : 0), 0.3 - Math.abs(wv) * 0.3, hi));
    const hand = o.reach ? [o.reach[0], o.reach[1]] : lantern ? [HAND[0], HAND[1] + breath * 0.012] : crayon ? [HAND[0] + Math.sin(t * 2.2) * 0.03, HAND[1] - 0.05 + Math.cos(t * 2.2) * 0.02] : [-0.9 - (swim ? 0.25 - pd * 0.12 : 0), 1.72 + sw - (swim ? 0.45 - pd * 0.15 : 0)];
    armTo(-1, hand[0], hand[1]);
    if (o.scarf) { const sc = typeof o.scarf === 'string' && o.scarf !== coat_ ? o.scarf : K.scarf, fl = Math.sin(t * 2.3) * 0.06 + lag * 2.5; g.save(); g.translate(0.3, 0.86); g.rotate(fl); g.fillStyle = sc; g.beginPath(); g.moveTo(-0.08, -0.04); g.quadraticCurveTo(0.26, 0.28, 0.16, 0.82); g.lineTo(-0.1, 0.82); g.quadraticCurveTo(0, 0.4, -0.24, 0.08); g.closePath(); g.fill(); g.restore(); L(0.3, sc, [-0.58, 0.84, 0, 0.94, 0.58, 0.84]); const a = g.globalAlpha; g.globalAlpha = a * 0.35; L(0.05, '#ffffff', [-0.46, 0.8, 0, 0.89, 0.46, 0.8]); g.globalAlpha = a; }

    // ---- the head, on its neck: it tilts and nods, and the face slides inside the hood as it turns
    g.save(); g.translate(LX * 0.05, 0.8 + LY * 0.02 + breath * 0.008 + (asleep ? 0.05 : 0) - jump * 0.03); g.rotate(tilt + LX * 0.04 + I.nod); g.translate(0, -0.8);
    const tipx = 0.12 + lag * 4 + Math.sin(t * 2.6) * 0.02 - LX * 0.05, fx = LX * 0.1, fy = LY * 0.05;
    g.fillStyle = coat_; g.beginPath(); g.moveTo(-1.02, 0.25); g.bezierCurveTo(-1.15, -0.75, -0.35, -1.15, tipx, -1.42); g.bezierCurveTo(0.35, -1.1, 1.15, -0.8, 1.02, 0.25); g.bezierCurveTo(0.9, 0.95, -0.9, 0.95, -1.02, 0.25); g.closePath(); g.fill();
    { const a = g.globalAlpha; g.globalAlpha = a * 0.5; E(0, 0.1, 0.84, 0.8, shade); g.globalAlpha = a; } // the shadow inside the hood
    E(fx, 0.08 + fy, 0.74, 0.7, skin);
    g.fillStyle = hair; g.beginPath(); g.moveTo(fx - 0.7, -0.12 + fy); g.bezierCurveTo(fx - 0.55, -0.72 + fy, fx + 0.55, -0.72 + fy, fx + 0.7, -0.12 + fy); g.bezierCurveTo(fx + 0.35, -0.42 + fy, fx * 2.2 + 0.05, -0.3 + fy, fx * 2.2 - 0.12, -0.45 + fy); g.bezierCurveTo(fx * 2.2 - 0.25, -0.25 + fy, fx - 0.5, -0.3 + fy, fx - 0.7, -0.12 + fy); g.closePath(); g.fill();
    const ex = fx * 1.5, ey = 0.14 + fy * 1.4, er = 0.085 * (1 + I.ooh * 0.2 + joy * 0.1);
    for (const s of [-1, 1]) { const cx = ex + s * 0.3;
      if (shut) { g.strokeStyle = INK; g.lineWidth = 0.045; g.lineCap = 'round'; g.beginPath(); if (asleep) g.arc(cx, ey - 0.06, 0.1, 0.5, Math.PI - 0.5); else g.arc(cx, ey + 0.1, 0.09, Math.PI + 0.35, TAU - 0.35); g.stroke(); }
      else { E(cx + LX * 0.035, ey + LY * 0.03, er, er * 1.15, INK); E(cx + LX * 0.035 - er * 0.3, ey + LY * 0.03 - er * 0.4, er * 0.32, er * 0.32, '#ffffff'); }
      const bw = -joy * 0.05 - I.ooh * 0.07 + (asleep ? 0.03 : 0); g.strokeStyle = hair; g.lineWidth = 0.04; g.lineCap = 'round'; g.beginPath(); const bt = asleep ? -0.02 : s * I.tilt * 0.3; g.moveTo(cx - 0.09, ey - 0.2 + bw + bt); g.quadraticCurveTo(cx, ey - 0.25 + bw, cx + 0.09, ey - 0.2 + bw - bt); g.stroke(); }
    { const a = g.globalAlpha; g.globalAlpha = a * 0.45; E(ex - 0.46, 0.36 + fy, 0.13, 0.1, '#f08a8a'); E(ex + 0.46, 0.36 + fy, 0.13, 0.1, '#f08a8a'); g.globalAlpha = a; }
    const my = 0.42 + fy * 1.4; // the mouth: a smile, a laugh, a round ooh, or asleep
    if (asleep) E(ex, my + 0.03, 0.045, 0.035 + breath * 0.008, INK);
    else if (I.ooh > 0.3) E(ex, my + 0.02, 0.06 * I.ooh, 0.075 * I.ooh, INK);
    else if (joy > 0.3) { g.fillStyle = INK; g.beginPath(); g.arc(ex, my - 0.04, 0.16, 0, Math.PI); g.closePath(); g.fill(); E(ex, my + 0.07, 0.08, 0.04, '#f08a9c'); }
    else { g.strokeStyle = INK; g.lineWidth = 0.05; g.lineCap = 'round'; g.beginPath(); g.arc(ex, my - 0.1, 0.16, 0.5, Math.PI - 0.5); g.stroke(); }
    if (o.hat === 'knit') { // a bobble hat over the hood; the bobble bounces after the head
      g.fillStyle = '#d6453b'; g.beginPath(); g.moveTo(-0.88, -0.62); g.bezierCurveTo(-0.88, -1.35, 0.92, -1.35, 0.92, -0.62); g.closePath(); g.fill(); { const a = g.globalAlpha; g.globalAlpha = a * 0.25; E(-0.3, -0.95, 0.27, 0.13, '#ffffff', -0.5); g.globalAlpha = a; }
      L(0.26, '#f6efe2', [-0.86, -0.62, 0.9, -0.62]); E(0.02 + lag * 5, -1.27 - bounce * 0.05, 0.2, 0.2, '#f6efe2');
    } else if (o.hat === 'night') { // a nightcap that droops to one side, with a bobble that swings
      const swg = Math.sin(t * 1.4) * 0.05 + lag * 5; g.fillStyle = '#4a63c9'; g.beginPath(); g.moveTo(-0.88, -0.62); g.bezierCurveTo(-0.8, -1.4, 0.56, -1.7, 1.6 + swg, -0.37); g.bezierCurveTo(1.1, -0.97, 0.92, -0.82, 0.92, -0.62); g.closePath(); g.fill();
      for (const [a, b] of [[-0.3, -0.95], [0.2, -1.05], [0.6, -0.85]]) E(a, b, 0.055, 0.055, '#ffd95a'); L(0.24, '#eef0fb', [-0.86, -0.62, 0.9, -0.62]); E(1.6 + swg, -0.3, 0.18, 0.18, '#eef0fb');
    }
    if (diver) { // the mask, its strap, and bubbles
      L(0.09, '#3a3f58', [-0.76, ey, 0.76, ey]); g.fillStyle = 'rgba(170,225,255,0.35)'; g.strokeStyle = '#ff8a4c'; g.lineWidth = 0.1; g.lineJoin = 'round'; g.beginPath(); if (g.roundRect) g.roundRect(ex - 0.66, ey - 0.3, 1.32, 0.6, 0.24); else g.rect(ex - 0.66, ey - 0.3, 1.32, 0.6); g.fill(); g.stroke(); Q(0.04, 'rgba(255,255,255,0.8)', ex - 0.52, ey - 0.05, ex - 0.5, ey - 0.18, ex - 0.32, ey - 0.2);
      for (let i = 0; i < 4; i++) { const f = ((t * 0.5 + i * 0.25) % 1), a = Math.sin(f * Math.PI); g.strokeStyle = 'rgba(255,255,255,' + (0.75 * a).toFixed(3) + ')'; g.lineWidth = 0.03; g.beginPath(); g.arc(0.96 + Math.sin(t * 2 + i * 2.1) * 0.12, ey - 0.3 - f * 1.3, 0.06 + (i % 3) * 0.035, 0, TAU); g.stroke(); }
    }
    if (asleep) for (let i = 0; i < 3; i++) { const f = ((t * 0.3 + i / 3) % 1); E(0.9 + f * 0.5 + Math.sin(f * 6) * 0.06, -0.3 - f * 0.9, 0.04 + f * 0.07, null, 'rgba(255,255,255,' + (0.55 * Math.sin(f * Math.PI)).toFixed(3) + ')'); } // it breathes little clouds in its sleep
    g.restore();

    // ---- what it carries
    if (lantern) { const gl = o.glow == null ? 0.7 : o.glow, hx = hand[0], hy = hand[1]; g.save(); g.translate(hx, hy + 0.1); g.rotate(Math.sin(t * 1.6) * 0.05 + lag * 3); g.translate(-hx, -hy - 0.1); const cx = hx, cy = hy + 0.5;
      if (gl > 0.02 && g.createRadialGradient) { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 1.3); gr.addColorStop(0, 'rgba(255,224,140,' + (0.5 * gl).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,224,140,0)'); g.fillStyle = gr; g.fillRect(cx - 1.3, cy - 1.3, 2.6, 2.6); }
      g.strokeStyle = '#4a3550'; g.lineWidth = 0.05; g.beginPath(); g.arc(cx, hy + 0.2, 0.16, Math.PI, TAU); g.stroke(); g.fillStyle = '#4a3550'; g.fillRect(cx - 0.17, cy - 0.27, 0.34, 0.08); g.fillRect(cx - 0.17, cy + 0.2, 0.34, 0.08); E(cx, cy, 0.17, 0.23, '#4a3550'); E(cx, cy, 0.12, 0.18, gl > 0.05 ? '#ffd45a' : '#8a6a70'); E(cx - 0.03, cy - 0.04, 0.04, 0.07, 'rgba(255,255,255,' + (0.6 * gl).toFixed(3) + ')'); g.restore(); }
    if (crayon) { g.save(); g.translate(hand[0], hand[1]); g.rotate(-0.9 + Math.sin(t * 2.2) * 0.06); g.fillStyle = o.crayon || '#e8453c'; g.fillRect(-0.55, -0.075, 0.75, 0.15); g.beginPath(); g.moveTo(-0.55, -0.075); g.lineTo(-0.75, 0); g.lineTo(-0.55, 0.075); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-0.35, -0.075, 0.22, 0.15); g.restore(); E(hand[0], hand[1], 0.13, 0.13, boot); }
    // ---- a heart when it is glad
    if (joy > 0.05) { const b = (t * 0.6) % 1; g.globalAlpha = A0 * joy * Math.sin(b * Math.PI); g.save(); g.translate(-1.05 + Math.sin(t * 2) * 0.06, -0.95 - b * 0.5); g.scale(0.2, 0.2); E(-0.42, -0.3, 0.55, 0.55, '#f0718d'); E(0.42, -0.3, 0.55, 0.55, '#f0718d'); g.fillStyle = '#f0718d'; g.beginPath(); g.moveTo(-0.93, -0.1); g.lineTo(0, 1); g.lineTo(0.93, -0.1); g.closePath(); g.fill(); g.restore(); }
    g.globalAlpha = A0; g.restore();
  }

  // ---- choosing a raincoat, without a word: five children in five coats take turns hopping; tap one
  const CH = { on: false, a: 0, pick: -1, tp: 0, spots: [] };
  const chooser = {
    open() { CH.on = true; CH.pick = -1; CH.tp = 0; },
    active() { return CH.on || CH.a > 0.01; },
    draw(g, W, H, t, dt, px, py) {
      CH.a += ((CH.on ? 1 : 0) - CH.a) * Math.min(1, dt * (CH.on ? 6 : 4)); if (!CH.on && CH.a < 0.01) { CH.a = 0; return; }
      const a = CH.a, P = H > W, n = COATS.length, rows = P ? [3, 2] : [n], r = P ? Math.min(W * 0.085, H * 0.06) : Math.min(W / n * 0.2, H * 0.1), has = px > -999, A0 = g.globalAlpha;
      g.globalAlpha = A0 * a * 0.8; g.fillStyle = '#2a2350'; g.fillRect(0, 0, W, H); CH.spots = []; let i = 0;
      rows.forEach((cnt, ri) => { for (let k = 0; k < cnt; k++, i++) {
        const cx = W * (0.1 + 0.8 * (k + 0.5) / cnt), cy = H * (P ? 0.3 + ri * 0.3 : 0.4), picked = i === CH.pick, hover = has && CH.pick < 0 && Math.hypot(px - cx, py - (cy + r * 1.1)) < r * 2.1, fade = CH.pick < 0 || picked ? 1 : Math.max(0, 1 - CH.tp * 3);
        CH.spots.push([cx, cy + r * 1.1, r * 2.3]); if (fade <= 0) continue;
        g.globalAlpha = A0 * a * fade * (hover || picked ? 0.22 : 0.1); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy + r * 1.0, r * 2.1, 0, TAU); g.fill();
        g.globalAlpha = A0 * a * fade; draw(g, cx, cy, r * (hover || picked ? 1.08 : 1), t + i * 1.7, { coat: i, friend: false, wave: picked || hover ? 1 : 0, jump: picked ? Math.abs(Math.sin(CH.tp * 7)) * 0.45 : Math.pow(Math.max(0, Math.sin(t * 2.2 - i * 0.8)), 8) * 0.3, lx: has ? clamp((px - cx) / (W * 0.25), -1, 1) : 0, ly: has ? clamp((py - cy) / (W * 0.25), -1, 1) : 0 }); } });
      g.globalAlpha = A0; if (CH.pick >= 0) { CH.tp += dt; if (CH.tp > 1.1) CH.on = false; }
    },
    down(x, y) { if (!CH.on) return false; if (CH.pick >= 0) return true; let best = -1, bd = 1e9; CH.spots.forEach((s, i) => { const d = Math.hypot(x - s[0], y - s[1]); if (d < s[2] && d < bd) { bd = d; best = i; } }); if (best >= 0) { CH.pick = best; CH.tp = 0; setCoat(best); } return true; },
  };

  window.BB_PAL = { draw, buddy, fairy, chooser, COATS, coat, setCoat, nextCoat, friendOn, setFriend, LANTERN: [HAND[0], HAND[1] + 0.5], FEET: 2.35 };
})();
