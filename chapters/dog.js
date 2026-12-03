/*
 * Bloody Brilliant · the dog, for the chapter modules
 * ---------------------------------------------------------------------------
 * The companion in the new chapters: a soft, big-eyed dog (the site owner's illustration, cut
 * into parts in assets/art/dog/) that is put together again here and brought to life. Nothing
 * is warped: every part moves on its own joint. The head turns, nods and tilts, and nose, eyes
 * and brows slide over it as it turns; the pupils move inside the eyes; the ears hang from the
 * head and swing after it; the paws tap, kick and paddle; the tail wags; it breathes, pants,
 * blinks and sleeps. Left alone it keeps itself busy: it looks about, cocks its head, pricks an
 * ear, taps a paw, sniffs, wriggles. A heart pops up when it is happy. It dresses for its chapter.
 *
 *   BB_DOG.draw(g, x, y, r, t, o)      x, y: centre of the head, r: about the head's radius
 *                                      (the paws rest 2.4 r below the centre), t: seconds
 *
 * Options (all optional):
 *   lx, ly (-1..1 where it looks), bl (blink 0..1, 0.5 is shut: asleep), jump, rot,
 *   wave (0..1 how happy: brows up, ears out, a heart), walk (phase) and wm (0..1): it waddles,
 *   swim (phase): it floats and paddles, ears drifting,
 *   hat: 'knit' (a bobble hat) | 'night' (a nightcap), scarf: true | a colour,
 *   suit: 'diver' (a mask, an air tank, a hose and bubbles),
 *   prop: 'lantern' (carried in the mouth) with glow (0..1) | 'crayon' (in the mouth; crayon: its colour),
 *   still: true (no idle business: it only breathes and blinks),
 *   reach: [dx, dy]: a front paw stretched to that point, in units of r from the head.
 *
 *   BB_DOG.LANTERN = [dx, dy]: where the lantern's light is, in units of r from the head.
 *
 * Until the pictures are there (and in the tests) the dog is drawn from plain shapes.
 * The caller sets globalAlpha. No text is ever drawn (see CLAUDE.md).
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let ART = 'assets/art/dog/';
  try { const s = document.currentScript && document.currentScript.src; if (s) ART = new URL('../assets/art/dog/', s).href; } catch (e) {}
  // the parts, where they sit in the illustration (x, y, w, h), and a colour for the stand-in
  const PARTS = { tuft: [1264, 99, 113, 125, '#b0486a'], earL: [671, 296, 539, 1065, '#7d2f58'], earR: [1465, 296, 549, 1060, '#7d2f58'], body: [1030, 1070, 621, 858, '#f6b08a'], heart: [-9, 1212, 563, 447, '#ff8fb0'], tongue: [1404, 1050, 538, 627, '#e8588a'], head: [766, 172, 1154, 1010, '#f2a57c'], browL: [866, 69, 190, 138, '#7d2f58'], browR: [1569, -9, 289, 184, '#7d2f58'], footR: [1413, 1659, 499, 458, '#b0603f'], footL: [760, 1649, 519, 470, '#b0603f'], eyeL: [1013, 162, 281, 397, '#ffffff'], eyeR: [1312, 118, 361, 450, '#ffffff'], pupilL: [1124, 285, 140, 140, '#5f2a5a'], pupilR: [1333, 248, 146, 146, '#5f2a5a'], nose: [1131, 727, 426, 300, '#7d2f58'] };
  const CX = 1343, CY = 690, UNIT = 600; // the middle of the head, and how many illustration units make one r
  const cache = {};
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, w | 0); c.height = Math.max(2, h | 0); return c; };
  function sprite(name) {
    let r = cache[name]; if (r) return r; r = cache[name] = { ok: false, img: null, mips: {} };
    if (typeof Image !== 'undefined') { const im = new Image(); im.decoding = 'async'; im.onload = () => { r.ok = true; }; im.onerror = () => {}; im.src = ART + name + '.svg'; r.img = im; }
    return r;
  }
  function tex(name, px) {
    const r = sprite(name), d = PARTS[name]; if (!r.ok) return null;
    const b = px <= 48 ? 48 : px <= 96 ? 96 : px <= 192 ? 192 : px <= 384 ? 384 : 768; let m = r.mips[b];
    if (!m) { const k = b / Math.max(d[2], d[3]); m = canvas(d[2] * k, d[3] * k); try { m.getContext('2d').drawImage(r.img, 0, 0, m.width, m.height); } catch (e) {} r.mips[b] = m; }
    return m;
  }

  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  // what the dog is up to by itself at time t: a new little piece of business every few seconds
  function idle(t, quiet) {
    const s = t / 3.4, seg = Math.floor(s), u = s - seg, kind = quiet ? -1 : Math.floor(hash(seg) * 7), side = hash(seg * 3.3) < 0.5 ? -1 : 1, e = Math.sin(Math.PI * clamp(u * 1.35, 0, 1)), e2 = e * e * (3 - 2 * e);
    const p = { lx: Math.sin(t * 0.53) * 0.35 + Math.sin(t * 0.21 + 2) * 0.25, ly: Math.sin(t * 0.37 + 1) * 0.25, tilt: Math.sin(t * 0.8) * 0.03, nod: 0, perkL: 0, perkR: 0, tapL: 0, tapR: 0, sniff: 0, wag: 0.25, wig: 0 };
    if (kind === 0) { p.lx = mixn(p.lx, side, e2); p.ly = mixn(p.ly, -0.3, e2); }
    else if (kind === 1) p.tilt += side * 0.2 * e2;
    else if (kind === 2) { if (side < 0) p.perkL = e2; else p.perkR = e2; p.lx = mixn(p.lx, side * 0.7, e2); }
    else if (kind === 3) { if (side < 0) p.tapL = e2; else p.tapR = e2; }
    else if (kind === 4) { p.sniff = e2; p.nod = e2 * 0.07; p.ly = mixn(p.ly, 0.8, e2); }
    else if (kind === 5) { p.wig = e2; p.wag = 1; }
    else if (kind === 6) { p.lx = mixn(p.lx, Math.sin(u * 14) * 0.9, e2); p.nod = -e2 * 0.04; }
    return p;
  }
  const mixn = (a, b, k) => a + (b - a) * k;

  function draw(g, x, y, r, t, o) {
    o = o || {}; for (const n in PARTS) sprite(n);
    const k = r / UNIT, tr = g.getTransform ? g.getTransform() : null, px = k * (tr ? Math.hypot(+tr.a || 1, +tr.b || 0) || 1 : 1);
    const E = (cx, cy, rx, ry, f, rot) => { g.beginPath(); g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry == null ? rx : ry), rot || 0, 0, TAU); g.fillStyle = f; g.fill(); };
    const L = (w, col, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const Q = (w, col, a, b, c2, d, e, f) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c2, d, e, f); g.stroke(); };
    // one part of the illustration, moved (dx, dy), turned about its joint (pvx, pvy) and scaled there
    function part(name, pvx, pvy, rot, sx, sy, dx, dy) {
      const d = PARTS[name], jx = pvx == null ? d[0] + d[2] / 2 : pvx, jy = pvy == null ? d[1] + d[3] / 2 : pvy; g.save(); g.translate(jx + (dx || 0), jy + (dy || 0)); if (rot) g.rotate(rot); if (sx != null) g.scale(sx, sy == null ? sx : sy); g.translate(-jx, -jy);
      const m = tex(name, Math.max(d[2], d[3]) * px * (sx == null ? 1 : Math.max(Math.abs(sx), Math.abs(sy == null ? sx : sy))));
      if (m) g.drawImage(m, d[0], d[1], d[2], d[3]);
      else { // the stand-in
        const cx = d[0] + d[2] / 2, cy = d[1] + d[3] / 2, rx = d[2] * 0.46, ry = d[3] * 0.46;
        if (name === 'head') { E(1343, 420, 420, 250, d[4]); E(1343, 800, 560, 360, '#f6dcd8'); }
        else if (name === 'heart') { E(cx - rx * 0.42, cy - ry * 0.3, rx * 0.55, ry * 0.55, d[4]); E(cx + rx * 0.42, cy - ry * 0.3, rx * 0.55, ry * 0.55, d[4]); g.beginPath(); g.moveTo(cx - rx * 0.93, cy - ry * 0.1); g.lineTo(cx, cy + ry); g.lineTo(cx + rx * 0.93, cy - ry * 0.1); g.closePath(); g.fill(); }
        else if (name === 'body') { E(cx, cy + 40, rx * 0.95, ry, d[4]); E(cx, cy - 200, rx * 0.55, ry * 0.5, '#fff6ef'); }
        else { E(cx, cy, rx, ry, d[4], name === 'browL' ? -0.5 : name === 'browR' ? 0.5 : 0); if (name === 'footL' || name === 'footR') E(cx, cy + 20, rx * 0.5, ry * 0.5, '#f79ab0'); if (name === 'pupilL' || name === 'pupilR') E(cx - rx * 0.3, cy - ry * 0.3, rx * 0.3, ry * 0.3, '#ffffff'); }
      }
      g.restore();
    }
    const jump = o.jump || 0, joy = clamp(o.wave || 0, 0, 1), diver = o.suit === 'diver', swim = o.swim != null, wm = o.walk != null ? (o.wm == null ? 1 : o.wm) : 0, wp = o.walk || 0;
    const auto = ((t * 0.23 + 0.31) % 1) < 0.03 || ((t * 0.23 + 0.36) % 3) < 0.025 ? 1 : 0, shut = o.bl != null && o.bl > 0 ? Math.max(auto, Math.sin(clamp(o.bl, 0, 1) * Math.PI)) : auto, open = 1 - shut, asleep = o.bl != null && Math.sin(clamp(o.bl, 0, 1) * Math.PI) > 0.9;
    const lantern = o.prop === 'lantern', crayon = o.prop === 'crayon', busy = !(asleep || o.still), I = idle(t, !busy), J = idle(t - 0.16, !busy), J2 = idle(t - 0.3, !busy);
    // where it looks: where it is told to, or wherever its own curiosity takes it
    const told = (o.lx || 0) !== 0 || (o.ly || 0) !== 0, LX = asleep ? 0 : told ? clamp(o.lx || 0, -1, 1) : I.lx, LY = asleep ? 0.4 : told ? clamp(o.ly || 0, -1, 1) : I.ly;
    const tilt = I.tilt + (asleep ? 0.1 + Math.sin(t * 1.1) * 0.02 : 0) + joy * Math.sin(t * 7) * 0.05, lag = J.tilt - I.tilt + (J.lx - I.lx) * 0.25, lag2 = J2.tilt - I.tilt + (J2.lx - I.lx) * 0.25;
    const breath = Math.sin(t * (asleep ? 1.1 : 2.1)), bounce = joy * Math.abs(Math.sin(t * 7)) + Math.abs(Math.sin(wp)) * wm * 0.7, sniff = I.sniff * Math.sin(t * 17);

    g.save(); g.translate(x, y - jump * r - bounce * 0.07 * r); g.rotate((o.rot || 0) + Math.sin(wp) * 0.06 * wm + (swim ? Math.sin(t * 1.3) * 0.07 : 0) + I.wig * Math.sin(t * 11) * 0.035); g.scale(k, k); g.translate(-CX, -CY);
    // ---- behind everything: the air tank, and the tail
    if (diver) { g.fillStyle = '#f2b73a'; g.beginPath(); if (g.roundRect) g.roundRect(1590, 1130, 230, 640, 100); else g.rect(1590, 1130, 230, 640); g.fill(); E(1660, 1300, 40, 150, 'rgba(255,255,255,0.35)'); g.fillStyle = '#5a5f70'; g.fillRect(1670, 1070, 70, 80); E(1705, 1060, 60, 30, '#7d8394'); }
    else { const wa = Math.sin(t * (asleep ? 1.1 : 5 + joy * 9 + I.wag * 6)) * (asleep ? 0.06 : 0.16 + joy * 0.4 + I.wag * 0.3); g.save(); g.translate(1640, 1770); g.rotate(0.15 + wa); Q(84, '#f0a078', 0, 0, 150, -70, 250, -250); Q(60, '#f8b790', 0, -6, 140, -70, 240, -244); E(252, -256, 44, 44, '#fff6ef'); g.restore(); }
    // ---- body: it breathes, and bounces when it is glad
    const sq = 1 + breath * 0.014 - bounce * 0.035;
    part('body', 1340, 1920, I.wig * Math.sin(t * 11 + 1) * 0.03, 2 - sq, sq);
    if (diver) { L(36, '#2f3550', [1180, 1180, 1300, 1700]); L(36, '#2f3550', [1500, 1180, 1390, 1700]); L(40, '#2f3550', [1150, 1700, 1540, 1700]); E(1345, 1700, 38, 38, '#f2b73a'); }
    // ---- paws: each on its own ankle. They wiggle, tap, kick with joy, step when it walks, paddle when it swims
    for (const [n, jx, s, tap] of [['footL', 1060, -1, I.tapL], ['footR', 1620, 1, I.tapR]]) {
      const ph = s < 0 ? 0 : Math.PI, kick = joy * Math.max(0, Math.sin(t * 7 + ph)), step = wm * Math.max(0, Math.sin(wp + ph)), pad = swim ? Math.sin(t * 3.2 + ph) : 0, tp = tap * Math.max(0, Math.sin(t * 13));
      const rot = s * (Math.sin(t * 1.7 + ph) * 0.06 - kick * 0.35 - step * 0.3 - tp * 0.3 + pad * 0.3), up = kick * 90 + step * 110 + tp * 60 + (swim ? 40 + pad * 70 : 0), out = s * (kick * 30 + (swim ? 30 + pad * 20 : 0));
      part(n, jx, 1800, rot, null, null, out, -up);
    }
    if (o.reach) { const hx = CX + o.reach[0] * UNIT, hy = CY + o.reach[1] * UNIT; L(120, '#f3a57e', [1500, 1300, hx, hy]); g.save(); g.translate(hx, hy); g.rotate(Math.sin(t * 5) * 0.3); g.scale(0.5, 0.5); g.translate(-1662, -1880); part('footR'); g.restore(); }
    if (o.scarf) { const sc = typeof o.scarf === 'string' ? o.scarf : '#f6c333', fl2 = Math.sin(t * 2.3) * 0.08 + lag * 2; g.save(); g.translate(1480, 1220); g.rotate(fl2); g.fillStyle = sc; g.beginPath(); g.moveTo(-10, -30); g.quadraticCurveTo(160, 80, 120, 340); g.lineTo(0, 350); g.quadraticCurveTo(20, 140, -80, 30); g.closePath(); g.fill(); L(16, 'rgba(255,255,255,0.5)', [20, 280, 110, 272]); L(16, 'rgba(255,255,255,0.5)', [16, 220, 116, 210]); g.restore(); L(150, sc, [1130, 1180, 1340, 1250, 1560, 1180]); L(20, 'rgba(255,255,255,0.35)', [1150, 1140, 1340, 1205, 1540, 1140]); }
    // ---- the head, on its neck: it turns (the face slides over it), nods and tilts; the ears hang from it and swing after it
    const hdx = LX * 30, hdy = LY * 14 + breath * 5 + I.nod * 400 + sniff * 10 + (asleep ? 26 : 0) - jump * 20;
    g.save(); g.translate(1343 + hdx, 1150 + hdy); g.rotate(tilt + LX * 0.04 + I.nod); g.translate(-1343, -1150);
    const ear = (n, jx, s, perk, lg) => { const a = s * (0.02 + jump * 0.55 + joy * (0.14 + Math.sin(t * 7 + s) * 0.1) + (swim ? 0.5 + Math.sin(t * 1.9 + s) * 0.14 : 0) + bounce * 0.12 + perk * 0.75) + lg * 2.4 + Math.sin(t * 1.7 + s) * 0.025 + tilt * -0.5; part(n, jx, 360, a, 1, 1 - perk * 0.12, -LX * 12, 0); };
    ear('earL', 960, 1, I.perkL, lag); ear('earR', 1730, -1, I.perkR, lag2);
    if (diver) Q(34, '#3a3f58', 1700, 380, 1900, 700, 1720, 1100);
    if (!lantern && !crayon && !diver && !asleep) part('tongue', 1480, 1100, Math.sin(t * 3.4) * 0.07 + lag * 1.5, 1, 1 + Math.sin(t * 7) * 0.06 + joy * 0.08, LX * 22, 0);
    part('head');
    const fx = LX * 26, fy = LY * 12; // how far the face has slid as the head turned
    if (o.hat === 'knit') { // a bobble hat, pulled well down; the bobble bounces after the head
      g.fillStyle = '#d6312b'; g.beginPath(); g.moveTo(905, 330); g.quadraticCurveTo(930, -150, 1343, -160); g.quadraticCurveTo(1760, -150, 1785, 330); g.closePath(); g.fill();
      E(1150, 30, 150, 60, 'rgba(255,255,255,0.18)', -0.5); L(120, '#f4eedd', [900, 300, 1343, 250, 1790, 300]);
      g.strokeStyle = '#d6312b'; g.lineWidth = 20; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 12; i++) { const xx = 930 + i * 69, yy = 292 - Math.sin((i / 12) * Math.PI) * 48 + (i % 2 ? -26 : 26); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
      E(1343 + lag * 600, -190 - bounce * 20, 110, 110, '#f4eedd'); E(1310 + lag * 600, -225 - bounce * 20, 40, 30, 'rgba(255,255,255,0.7)');
    } else if (o.hat === 'night') { // a nightcap that droops to one side, with a bobble that swings
      const sw = Math.sin(t * 1.4) * 40 + lag * 900;
      g.fillStyle = '#3b5bd6'; g.beginPath(); g.moveTo(915, 320); g.quadraticCurveTo(960, -120, 1400, -170); g.quadraticCurveTo(1800, -200, 1960 + sw, 240); g.quadraticCurveTo(1800, 60, 1780, 320); g.closePath(); g.fill();
      for (const [sx, sy] of [[1150, 60], [1420, -40], [1620, 90], [1280, 190]]) E(sx, sy, 24, 24, '#ffd95a'); L(110, '#eef2ff', [905, 310, 1343, 262, 1785, 310]); E(1965 + sw, 270, 85, 85, '#eef2ff');
    } else part('tuft', 1320, 220, Math.sin(t * 2.6) * 0.12 + jump * 0.4 + lag * 3, null, null, fx * 0.5, 0);
    // eyes: the whites slide with the face, the pupils move inside them, the lids close
    for (const [n, pn] of [['eyeL', 'pupilL'], ['eyeR', 'pupilR']]) { const d = PARTS[n], ex = d[0] + d[2] / 2, ey = d[1] + d[3] / 2;
      if (open > 0.3) { part(n, ex, ey + d[3] * 0.3, 0, 1, 0.3 + 0.7 * open, fx, fy); if (open > 0.6) part(pn, null, null, 0, 1 + joy * 0.12, null, fx + LX * 46 + Math.sin(t * 31) * (I.sniff * 3), fy + LY * 36 + (joy > 0.5 ? -10 : 0)); }
      else { E(ex + fx, ey + 10 + fy, d[2] * 0.44, d[3] * 0.44, '#f4b592'); g.strokeStyle = '#7d2f58'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.arc(ex + fx, ey - 30 + fy, d[2] * 0.3, 0.25, Math.PI - 0.25); g.stroke(); } }
    const bw = asleep ? 30 : -joy * 30 - Math.max(I.perkL, I.perkR) * 22 + Math.sin(t * 1.3) * 5 - jump * 20;
    if (!o.hat) { part('browL', null, null, -joy * 0.14 + tilt * 0.6 - I.perkL * 0.25, null, null, fx * 0.7, bw + (LX < 0 ? LX * -8 : 0)); part('browR', null, null, joy * 0.14 + tilt * 0.6 + I.perkR * 0.25, null, null, fx * 0.7, bw + (LX > 0 ? LX * 8 : 0)); }
    if (diver) { // the mask: a frame round both eyes, a strap, and bubbles
      g.fillStyle = 'rgba(150,215,255,0.26)'; g.strokeStyle = '#ff7a3c'; g.lineWidth = 44; g.lineJoin = 'round'; g.beginPath(); if (g.roundRect) g.roundRect(975 + fx, 120 + fy, 740, 470, 150); else g.rect(975 + fx, 120 + fy, 740, 470); g.fill(); g.stroke();
      Q(18, 'rgba(255,255,255,0.75)', 1060 + fx, 250 + fy, 1080 + fx, 190 + fy, 1160 + fx, 180 + fy); E(1700, 380, 44, 60, '#3a3f58');
      for (let i = 0; i < 5; i++) { const f = ((t * 0.5 + i * 0.2) % 1), a = Math.sin(f * Math.PI); g.strokeStyle = 'rgba(255,255,255,' + (0.75 * a).toFixed(3) + ')'; g.lineWidth = 10; g.beginPath(); g.arc(1800 + Math.sin(t * 2 + i * 2.1) * 50, 250 - f * 620, 22 + (i % 3) * 14, 0, TAU); g.stroke(); }
    }
    part('nose', 1343, 880, sniff * 0.05, 1 + Math.sin(t * 5) * 0.02 + joy * 0.03 + Math.abs(sniff) * 0.06, null, LX * 44, LY * 20 + sniff * 8);
    if (asleep) for (let i = 0; i < 3; i++) { const f = ((t * 0.3 + i / 3) % 1); E(1780 + f * 200 + Math.sin(f * 6) * 30, 500 - f * 420, 18 + f * 34, null, 'rgba(255,255,255,' + (0.55 * Math.sin(f * Math.PI)).toFixed(3) + ')'); } // it breathes little clouds in its sleep
    if (crayon) { g.save(); g.translate(1250 + LX * 30, 1130); g.rotate(-0.25 + Math.sin(t * 2.2) * 0.05); const cc = o.crayon || '#e8453c'; g.fillStyle = cc; g.fillRect(-380, -34, 420, 68); g.beginPath(); g.moveTo(-380, -34); g.lineTo(-470, 0); g.lineTo(-380, 34); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(-300, -34, 120, 68); g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(-380, 14, 420, 20); g.restore(); }
    if (lantern) { // carried by its ring in the mouth: it swings after the head
      const gl = o.glow == null ? 0.7 : o.glow, lxp = 1130 + LX * 26, lyp = 1400; g.save(); g.translate(lxp, 1215); g.rotate(Math.sin(t * 1.6) * 0.06 + lag * 3); g.scale(1.6, 1.6); g.translate(-lxp, -1215);
      if (gl > 0.02 && g.createRadialGradient) { const gr = g.createRadialGradient(lxp, lyp, 0, lxp, lyp, 520); gr.addColorStop(0, 'rgba(255,224,140,' + (0.55 * gl).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,224,140,0)'); g.fillStyle = gr; g.fillRect(lxp - 520, lyp - 520, 1040, 1040); }
      g.strokeStyle = '#4a3550'; g.lineWidth = 20; g.beginPath(); g.arc(lxp + 40, 1215, 80, 0.2, Math.PI * 1.1); g.stroke();
      g.fillStyle = '#4a3550'; g.fillRect(lxp - 80, lyp - 130, 160, 34); g.fillRect(lxp - 80, lyp + 110, 160, 34); E(lxp, lyp, 78, 112, '#4a3550'); E(lxp, lyp, 56, 90, gl > 0.05 ? '#ffd45a' : '#8a6a70'); E(lxp - 14, lyp - 20, 20, 36, 'rgba(255,255,255,' + (0.6 * gl).toFixed(3) + ')'); g.restore();
    }
    g.restore();
    // ---- a heart when it is happy
    if (joy > 0.05) { const b = (t * 0.6) % 1, a = g.globalAlpha; g.globalAlpha = a * joy * Math.sin(b * Math.PI); part('heart', null, null, Math.sin(t * 3) * 0.1, 0.42 + b * 0.25, null, 1650 + Math.sin(t * 2) * 30, -1250 - b * 260); g.globalAlpha = a; }
    g.restore();
  }

  window.BB_DOG = { draw, LANTERN: [(1130 - CX) / UNIT, (1511 - CY) / UNIT], FEET: (2100 - CY) / UNIT };
})();
