/*
 * Bloody Brilliant · the dog, for the chapter modules
 * ---------------------------------------------------------------------------
 * The companion in the new chapters: a soft, big-eyed dog (the site owner's illustration, cut
 * into parts in assets/art/dog/) that is put together again here and brought to life. Its ears
 * flop, it blinks and looks around, it pants, wiggles its paws, waddles, and a heart pops up
 * when it is happy. It dresses for the chapter it is in.
 *
 *   BB_DOG.draw(g, x, y, r, t, o)      x, y: centre of the head, r: about the head's radius
 *                                      (the paws rest 2.4 r below the centre), t: seconds
 *
 * Options (all optional):
 *   lx, ly (-1..1 where it looks), bl (blink 0..1, 0.5 is shut: asleep), jump, rot,
 *   wave (0..1 how happy: brows up, ears out, a heart), walk (phase) and wm (0..1): it waddles,
 *   swim (phase): it floats and paddles, ears drifting,
 *   hat: 'knit' (a bobble hat) | 'night' (a nightcap), scarf: true | a colour,
 *   suit: 'winter' (hat and scarf are up to the caller; this adds nothing scary: just earmuff-warm cheeks)
 *       | 'diver' (a mask, an air tank, a hose, flippers and bubbles),
 *   prop: 'lantern' (carried in the mouth) with glow (0..1),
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
  const PARTS = { tuft: [1264, 99, 113, 125, '#b0486a'], earL: [671, 296, 539, 1065, '#7d2f58'], earR: [1465, 296, 549, 1060, '#7d2f58'], body: [1030, 1070, 621, 858, '#f6b08a'], heart: [-9, 1212, 563, 447, '#ff8fb0'], tongue: [1404, 1050, 538, 627, '#e8588a'], head: [766, 172, 1154, 1010, '#f2a57c'], browL: [866, 69, 190, 138, '#7d2f58'], browR: [1569, -9, 289, 184, '#7d2f58'], footR: [1413, 1659, 499, 458, '#b0603f'], footL: [760, 1649, 519, 470, '#b0603f'], eyeL: [1013, 162, 281, 397, '#ffffff'], eyeR: [1312, 118, 361, 450, '#ffffff'], nose: [1131, 727, 426, 300, '#7d2f58'] };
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

  function draw(g, x, y, r, t, o) {
    o = o || {}; for (const n in PARTS) sprite(n);
    const k = r / UNIT, tr = g.getTransform ? g.getTransform() : null, px = k * (tr ? Math.hypot(+tr.a || 1, +tr.b || 0) || 1 : 1);
    const E = (cx, cy, rx, ry, f, rot) => { g.beginPath(); g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry == null ? rx : ry), rot || 0, 0, TAU); g.fillStyle = f; g.fill(); };
    const L = (w, col, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const Q = (w, col, a, b, c2, d, e, f) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c2, d, e, f); g.stroke(); };
    // one part of the illustration, turned and stretched about a pivot
    function part(name, pvx, pvy, rot, sx, sy, dx, dy) {
      const d = PARTS[name]; g.save(); g.translate((pvx == null ? d[0] + d[2] / 2 : pvx) + (dx || 0), (pvy == null ? d[1] + d[3] / 2 : pvy) + (dy || 0)); if (rot) g.rotate(rot); if (sx != null) g.scale(sx, sy == null ? sx : sy); g.translate(-(pvx == null ? d[0] + d[2] / 2 : pvx), -(pvy == null ? d[1] + d[3] / 2 : pvy));
      const m = tex(name, Math.max(d[2], d[3]) * px * (sx == null ? 1 : Math.max(Math.abs(sx), Math.abs(sy == null ? sx : sy))));
      if (m) g.drawImage(m, d[0], d[1], d[2], d[3]);
      else { // the stand-in
        const cx = d[0] + d[2] / 2, cy = d[1] + d[3] / 2, rx = d[2] * 0.46, ry = d[3] * 0.46;
        if (name === 'head') { E(1343, 420, 420, 250, d[4]); E(1343, 800, 560, 360, '#f6dcd8'); }
        else if (name === 'heart') { E(cx - rx * 0.42, cy - ry * 0.3, rx * 0.55, ry * 0.55, d[4]); E(cx + rx * 0.42, cy - ry * 0.3, rx * 0.55, ry * 0.55, d[4]); g.beginPath(); g.moveTo(cx - rx * 0.93, cy - ry * 0.1); g.lineTo(cx, cy + ry); g.lineTo(cx + rx * 0.93, cy - ry * 0.1); g.closePath(); g.fill(); }
        else if (name === 'body') { E(cx, cy + 40, rx * 0.95, ry, d[4]); E(cx, cy - 200, rx * 0.55, ry * 0.5, '#fff6ef'); }
        else { E(cx, cy, rx, ry, d[4], name === 'browL' ? -0.5 : name === 'browR' ? 0.5 : 0); if (name === 'eyeL' || name === 'eyeR') { E(cx + 30, cy + 20, rx * 0.34, rx * 0.34, '#5f2a5a'); E(cx + 18, cy + 6, rx * 0.1, rx * 0.1, '#ffffff'); } if (name === 'footL' || name === 'footR') E(cx, cy + 20, rx * 0.5, ry * 0.5, '#f79ab0'); }
      }
      g.restore();
    }
    const jump = o.jump || 0, joy = clamp(o.wave || 0, 0, 1), lx = clamp(o.lx || 0, -1, 1), ly = clamp(o.ly || 0, -1, 1), diver = o.suit === 'diver', swim = o.swim != null, wm = o.walk != null ? (o.wm == null ? 1 : o.wm) : 0, wp = o.walk || 0;
    const auto = ((t * 0.23 + 0.31) % 1) < 0.03 ? 1 : 0, shut = o.bl != null ? Math.sin(clamp(o.bl, 0, 1) * Math.PI) : auto, open = 1 - shut, asleep = o.bl != null && shut > 0.9;
    const lantern = o.prop === 'lantern';

    g.save(); g.translate(x, y - jump * r - Math.abs(Math.sin(wp)) * 0.05 * r * wm); g.rotate((o.rot || 0) + Math.sin(wp) * 0.05 * wm + (swim ? Math.sin(t * 1.3) * 0.06 : 0)); g.scale(k, k); g.translate(-CX, -CY);
    // ---- behind everything: the air tank and the flippers
    if (diver) {
      g.fillStyle = '#f2b73a'; g.beginPath(); if (g.roundRect) g.roundRect(1590, 1130, 230, 640, 100); else g.rect(1590, 1130, 230, 640); g.fill(); E(1660, 1300, 40, 150, 'rgba(255,255,255,0.35)'); g.fillStyle = '#5a5f70'; g.fillRect(1670, 1070, 70, 80); E(1705, 1060, 60, 30, '#7d8394');
      for (const [fx, s] of [[1020, -1], [1662, 1]]) { const a = s * 0.25 + Math.sin(t * 3 + s) * 0.22; g.save(); g.translate(fx, 1900); g.rotate(a); g.fillStyle = '#ff7a3c'; g.beginPath(); g.moveTo(-110, 0); g.quadraticCurveTo(-260, 420, -120, 520); g.lineTo(120, 520); g.quadraticCurveTo(260, 420, 110, 0); g.closePath(); g.fill(); L(22, '#e25a22', [-60, 180, -80, 480]); L(22, '#e25a22', [60, 180, 80, 480]); g.restore(); }
    }
    // ---- ears: they hang, swing a little, lift when it jumps or is happy, and drift up under water
    const ea = Math.sin(t * 1.7) * 0.03 + jump * 0.5 + joy * 0.12 + (swim ? 0.55 + Math.sin(t * 1.9) * 0.12 : 0) + Math.abs(Math.sin(wp)) * 0.06 * wm;
    part('earL', 960, 360, ea + Math.sin(t * 2.3) * 0.015); part('earR', 1730, 360, -ea + Math.sin(t * 2.1 + 1) * 0.015);
    // ---- body and paws
    part('body', 1340, 1920, 0, 1 + Math.sin(t * 2.1) * 0.012, 1 + Math.sin(t * 2.1 + 1.5) * 0.015);
    if (diver) { L(36, '#2f3550', [1180, 1180, 1300, 1700]); L(36, '#2f3550', [1500, 1180, 1390, 1700]); L(40, '#2f3550', [1150, 1700, 1540, 1700]); E(1345, 1700, 38, 38, '#f2b73a'); }
    if (o.scarf) { const sc = typeof o.scarf === 'string' ? o.scarf : '#f6c333'; g.fillStyle = sc; g.beginPath(); g.moveTo(1470, 1190); g.quadraticCurveTo(1640, 1300, 1600, 1560); g.lineTo(1480, 1570); g.quadraticCurveTo(1500, 1360, 1400, 1250); g.closePath(); g.fill(); L(16, 'rgba(255,255,255,0.5)', [1500, 1500, 1590, 1492]); L(16, 'rgba(255,255,255,0.5)', [1496, 1440, 1596, 1430]); L(150, sc, [1130, 1180, 1340, 1250, 1560, 1180]); L(20, 'rgba(255,255,255,0.35)', [1150, 1140, 1340, 1205, 1540, 1140]); }
    const fl = swim ? Math.sin(t * 3) * 0.22 : Math.sin(t * 1.9) * 0.04 + joy * Math.sin(t * 9) * 0.1, lift = Math.max(0, Math.sin(wp)) * 70 * wm, lift2 = Math.max(0, -Math.sin(wp)) * 70 * wm;
    part('footL', 1020, 1880, fl, null, null, 0, -lift); part('footR', 1662, 1880, -fl, null, null, 0, -lift2);
    if (o.reach) { const hx = CX + o.reach[0] * UNIT, hy = CY + o.reach[1] * UNIT; L(120, '#f3a57e', [1500, 1300, hx, hy]); g.save(); g.translate(hx, hy); g.scale(0.5, 0.5); g.translate(-1662, -1880); part('footR'); g.restore(); }
    // ---- the head: it tilts, looks, sniffs and pants
    g.save(); g.translate(1343, 1150); g.rotate(Math.sin(t * 0.9) * 0.025 + lx * 0.04 + (asleep ? 0.08 : 0)); g.translate(-1343 + lx * 12, -1150 + ly * 9 + (asleep ? 20 : 0));
    if (diver) Q(34, '#3a3f58', 1700, 380, 1900, 700, 1720, 1100);
    if (!lantern && !diver && !asleep) part('tongue', 1480, 1100, Math.sin(t * 3.4) * 0.05, 1, 1 + Math.sin(t * 7) * 0.05);
    part('head');
    if (o.hat === 'knit') { // a bobble hat, pulled well down
      g.fillStyle = '#d6312b'; g.beginPath(); g.moveTo(905, 330); g.quadraticCurveTo(930, -150, 1343, -160); g.quadraticCurveTo(1760, -150, 1785, 330); g.closePath(); g.fill();
      E(1150, 30, 150, 60, 'rgba(255,255,255,0.18)', -0.5); L(120, '#f4eedd', [900, 300, 1343, 250, 1790, 300]);
      g.strokeStyle = '#d6312b'; g.lineWidth = 20; g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i <= 12; i++) { const xx = 930 + i * 69, yy = 292 - Math.sin((i / 12) * Math.PI) * 48 + (i % 2 ? -26 : 26); i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke();
      E(1343, -190, 110, 110, '#f4eedd'); E(1310, -225, 40, 30, 'rgba(255,255,255,0.7)');
    } else if (o.hat === 'night') { // a nightcap that droops to one side, with a bobble that swings
      const sw = Math.sin(t * 1.4) * 40;
      g.fillStyle = '#3b5bd6'; g.beginPath(); g.moveTo(915, 320); g.quadraticCurveTo(960, -120, 1400, -170); g.quadraticCurveTo(1800, -200, 1960 + sw, 240); g.quadraticCurveTo(1800, 60, 1780, 320); g.closePath(); g.fill();
      for (const [sx, sy] of [[1150, 60], [1420, -40], [1620, 90], [1280, 190]]) E(sx, sy, 24, 24, '#ffd95a'); L(110, '#eef2ff', [905, 310, 1343, 262, 1785, 310]); E(1965 + sw, 270, 85, 85, '#eef2ff');
    } else part('tuft', 1320, 220, Math.sin(t * 2.6) * 0.12 + jump * 0.4);
    // eyes: they follow, and close
    for (const n of ['eyeL', 'eyeR']) { const d = PARTS[n], ex = d[0] + d[2] / 2, ey = d[1] + d[3] / 2;
      if (open > 0.3) part(n, ex, ey + d[3] * 0.25, 0, 1, 0.35 + 0.65 * open, lx * 16, ly * 12);
      else { E(ex, ey + 10, d[2] * 0.44, d[3] * 0.44, '#f4b592'); g.strokeStyle = '#7d2f58'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.arc(ex, ey - 30, d[2] * 0.3, 0.25, Math.PI - 0.25); g.stroke(); } }
    const bw = asleep ? 30 : -joy * 26 + Math.sin(t * 1.3) * 5 - jump * 20;
    if (!o.hat) { part('browL', null, null, -joy * 0.12, null, null, 0, bw); part('browR', null, null, joy * 0.12, null, null, 0, bw); }
    if (diver) { // the mask: a frame round both eyes, a strap, and bubbles
      g.fillStyle = 'rgba(150,215,255,0.26)'; g.strokeStyle = '#ff7a3c'; g.lineWidth = 44; g.lineJoin = 'round'; g.beginPath(); if (g.roundRect) g.roundRect(975, 120, 740, 470, 150); else g.rect(975, 120, 740, 470); g.fill(); g.stroke();
      Q(18, 'rgba(255,255,255,0.75)', 1060, 250, 1080, 190, 1160, 180); E(1700, 380, 44, 60, '#3a3f58');
      for (let i = 0; i < 5; i++) { const f = ((t * 0.5 + i * 0.2) % 1), a = Math.sin(f * Math.PI); g.strokeStyle = 'rgba(255,255,255,' + (0.75 * a).toFixed(3) + ')'; g.lineWidth = 10; g.beginPath(); g.arc(1800 + Math.sin(t * 2 + i * 2.1) * 50, 250 - f * 620, 22 + (i % 3) * 14, 0, TAU); g.stroke(); }
    }
    part('nose', 1343, 880, 0, 1 + Math.sin(t * 5) * 0.02 + joy * 0.03);
    if (asleep) for (let i = 0; i < 3; i++) { const f = ((t * 0.3 + i / 3) % 1); E(1780 + f * 200 + Math.sin(f * 6) * 30, 500 - f * 420, 18 + f * 34, null, 'rgba(255,255,255,' + (0.55 * Math.sin(f * Math.PI)).toFixed(3) + ')'); } // it breathes little clouds in its sleep
    if (lantern) { // carried by its ring in the mouth
      const gl = o.glow == null ? 0.7 : o.glow, lxp = 1130 + Math.sin(t * 1.6) * 14, lyp = 1400; g.save(); g.translate(lxp, 1215); g.scale(1.6, 1.6); g.translate(-lxp, -1215);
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
