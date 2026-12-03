/*
 * Bloody Brilliant · the troll, for the chapter modules
 * ---------------------------------------------------------------------------
 * The same troll as trollFig in index.html (same shapes, colours and options), drawn on any
 * canvas, so a chapter module shows the real troll whether it runs in the lab or in the story.
 * On top of that it knows how to dress for the weather: a chapter says what the troll wears.
 *
 *   BB_TROLL.draw(g, x, y, r, t, o)      x, y: centre of the head, r: its radius, t: seconds
 *
 * Options, as in trollFig:
 *   lx, ly (-1..1 where it looks), bl (blink 0..1), jump, rot, wave, yawn, noHair,
 *   walk (phase: gives it a body on legs), wm (0..1 how much it strides), swim (phase: a body
 *   that paddles), prop ('lantern' | 'pumpkin'), glow, hang, scarf, hat ('santa' | 'party' |
 *   'night'), dive (the diving bell), cap (toadstool), crown.
 * New here:
 *   suit: 'winter'   on a walking body: a red coat with a fur hem and buttons, mittens, snow boots
 *   suit: 'diver'    on a swimming body: a wetsuit, an air tank on its back, a mask with a hose,
 *                    flippers, and bubbles
 *   hat: 'knit'      a Nordic bobble hat with ear flaps
 *   reach: [dx, dy]  on a swimming body: where the right hand is, in units of r from the head
 *
 * The caller sets globalAlpha. No text is ever drawn (see CLAUDE.md).
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k;
  const FUR = '#7f9c55', FURD = '#5f7a3c', BELLY = '#b4cc83', ORANGE = '#ee5a2c', CREAM = '#f4eedd', PINK = '#f2a6b8', PEACH = '#f6a47a', YEL = '#f6c333', BLUE = '#2f4db8', INK = '#1c2333', RED = '#d6312b';
  const rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; };

  function draw(g, x, y, r, t, o) {
    o = o || {};
    const E = (cx, cy, rx, ry, rot, f, a0, a1) => { g.beginPath(); g.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, a0 || 0, a1 == null ? TAU : a1); g.fillStyle = f; g.fill(); };
    const L = (w, col, pts) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const jump = o.jump || 0, open = 1 - Math.sin((o.bl || 0) * Math.PI), lx = o.lx || 0, ly = o.ly || 0, wave = o.wave || 0, yawn = o.yawn || 0;
    const winter = o.suit === 'winter', diver = o.suit === 'diver', body = o.walk != null || o.swim != null;
    const hand = winter ? YEL : diver ? '#22305e' : FUR, sleeve = winter ? '#b3362a' : diver ? '#2f4a8c' : FURD;

    // ---- a lantern (or a pumpkin) hanging from the hand
    function lantern(px, py, glow, kind) {
      const pk = kind === 'pumpkin';
      if (glow > 0.01) { const rr = r * 2.4 * Math.max(glow, 0.3), gr = g.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, pk ? 'rgba(255,150,60,' + (0.55 * Math.min(1, glow)).toFixed(3) + ')' : 'rgba(255,220,130,' + (0.6 * Math.min(1, glow)).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = gr; g.beginPath(); g.arc(px, py, rr, 0, TAU); g.fill(); }
      if (pk) {
        E(px, py, r * 0.3, r * 0.24, 0, '#f08a24');
        g.fillStyle = 'rgba(255,232,140,0.95)'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(px + sd * r * 0.14, py - r * 0.1); g.lineTo(px + sd * r * 0.06, py - r * 0.02); g.lineTo(px + sd * r * 0.2, py - r * 0.01); g.fill(); }
        g.beginPath(); g.moveTo(px - r * 0.14, py + r * 0.07); g.lineTo(px + r * 0.14, py + r * 0.07); g.lineTo(px, py + r * 0.14); g.fill();
      } else {
        const k = Math.min(1, glow);
        g.fillStyle = INK; g.fillRect(px - r * 0.1, py - r * 0.24, r * 0.2, r * 0.06); g.fillRect(px - r * 0.1, py + r * 0.18, r * 0.2, r * 0.06);
        E(px, py, r * 0.17, r * 0.22, 0, 'rgba(' + (mix(90, 255, k) | 0) + ',' + (mix(70, 214, k) | 0) + ',' + (mix(40, 120, k) | 0) + ',0.95)');
        if (glow > 0.05) E(px, py + r * 0.02, r * 0.05, r * 0.09, 0, '#fffaf0');
      }
    }
    function prop(kind, glow) {
      const hx = -r * 1.22, hy = r * 0.12, sw = Math.sin(t * 1.7) * 0.12, px = hx + Math.sin(sw) * r * 0.42, py = hy + Math.cos(sw) * r * 0.42;
      L(r * 0.2, sleeve, [-r * 0.78, r * 0.2, hx, hy]); if (winter) E(hx, hy, r * 0.15, r * 0.15, 0, hand);
      L(r * 0.035, INK, [hx, hy, px, py - r * 0.2]);
      lantern(px, py, glow, kind);
    }

    // ---- the walking body: a cloak (or a winter coat), legs in boots, one free arm
    function walker(ph, m, holds) {
      const sw = Math.sin(ph) * m;
      g.fillStyle = winter ? RED : '#3d5a2e'; g.beginPath(); g.moveTo(-r * 0.62, r * 0.85); g.lineTo(r * 0.62, r * 0.85); g.lineTo(r * (0.86 - sw * 0.1), r * 2.25);
      for (let i = 0; i <= 8; i++) { const k = i / 8; g.lineTo(mix(r * 0.86, -r * 0.86, k) - sw * r * 0.12, r * (2.25 + (winter ? 0 : (i % 2 ? 0.18 : 0) + Math.sin(t * 3 + i) * 0.03))); }
      g.closePath(); g.fill();
      for (const sd of [-1, 1]) { const a = Math.sin(ph + (sd > 0 ? 0 : Math.PI)) * m, hx = sd * r * 0.28, hy = r * 2.05, fx = hx + a * r * 0.42, fy = r * 2.72 - Math.max(0, Math.cos(ph + (sd > 0 ? 0 : Math.PI))) * r * 0.22 * m;
        L(r * 0.24, winter ? '#2f4a8c' : FURD, [hx, hy, fx, fy]);
        E(fx + sd * r * 0.06, fy + r * 0.12, r * (winter ? 0.28 : 0.24), r * (winter ? 0.17 : 0.14), 0, winter ? '#3a2a22' : '#5a3a24'); if (winter) E(fx + sd * r * 0.02, fy - r * 0.02, r * 0.2, r * 0.08, 0, CREAM); }
      if (winter) {
        E(0, r * 1.4, r * 0.6, r * 0.72, 0, RED);
        for (let i = 0; i <= 6; i++) E(mix(-r * 0.8, r * 0.8, i / 6) - sw * r * 0.12, r * 2.25, r * 0.17, r * 0.13, 0, CREAM); // fur hem
        L(r * 0.05, '#b3362a', [0, r * 1.0, 0, r * 2.2]); for (const k of [1.3, 1.65, 2.0]) E(0, r * k, r * 0.07, r * 0.07, 0, YEL);
      } else {
        E(0, r * 1.4, r * 0.55, r * 0.7, 0, FUR); E(0, r * 1.5, r * 0.33, r * 0.45, 0, BELLY);
        for (let i = 0; i < 5; i++) { const a = -0.2 + i * 0.6; E(Math.cos(a) * r * 0.62, r * 0.85 + Math.sin(a) * r * 0.08, r * 0.2, r * 0.1, a, '#4f7a37'); }
      }
      // the free arm swings with the stride, and lifts into a wave
      const ax = r * 0.5, ay = r * 1.0, aa = -Math.sin(ph) * m * 0.7, hx0 = ax + Math.sin(aa) * r * 0.25 + r * 0.15, hy0 = ay + Math.cos(aa) * r * 0.7;
      const ex = mix(hx0, r * 1.35, wave), ey = mix(hy0, -r * 0.3 + Math.sin(t * 12) * r * 0.22, wave);
      L(r * 0.2, sleeve, [ax, ay, ex, ey]); E(ex, ey, r * (winter ? 0.16 : 0.13), r * (winter ? 0.16 : 0.13), 0, hand);
      if (!holds) { L(r * 0.2, sleeve, [-ax, ay, -hx0, hy0]); E(-hx0, hy0, r * (winter ? 0.16 : 0.13), r * (winter ? 0.16 : 0.13), 0, hand); }
    }

    // ---- the swimming body: paddling arms, kicking legs with orange flippers (and a diver's kit)
    function swimmer(k) {
      const ph = t * 5 + k, suit = diver ? '#22305e' : FUR, limb = diver ? '#2f4a8c' : FURD;
      if (diver) { // the air tank on its back, seen behind the shoulder
        g.save(); g.translate(-r * 0.62, r * 1.25); g.rotate(-0.12);
        g.fillStyle = '#8a8f9c'; g.fillRect(-r * 0.09, -r * 0.72, r * 0.18, r * 0.16); E(0, -r * 0.74, r * 0.14, r * 0.06, 0, '#c9913a');
        g.fillStyle = YEL; g.beginPath(); g.moveTo(-r * 0.24, -r * 0.4); g.quadraticCurveTo(-r * 0.24, -r * 0.62, 0, -r * 0.62); g.quadraticCurveTo(r * 0.24, -r * 0.62, r * 0.24, -r * 0.4); g.lineTo(r * 0.24, r * 0.5); g.quadraticCurveTo(r * 0.24, r * 0.66, 0, r * 0.66); g.quadraticCurveTo(-r * 0.24, r * 0.66, -r * 0.24, r * 0.5); g.closePath(); g.fill();
        g.fillStyle = '#d9a21f'; g.fillRect(-r * 0.24, -r * 0.2, r * 0.48, r * 0.07); g.fillRect(-r * 0.24, r * 0.25, r * 0.48, r * 0.07);
        g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-r * 0.17, -r * 0.42, r * 0.07, r * 0.9);
        g.restore();
      }
      for (const sd of [-1, 1]) { const a = Math.sin(ph + (sd > 0 ? 0 : Math.PI)) * 0.55, hx = sd * r * 0.3, hy = r * 1.75, fx = hx + sd * r * 0.12 + Math.sin(a) * r * 0.5, fy = hy + r * 0.75 + Math.cos(a) * r * 0.15;
        g.strokeStyle = limb; g.lineWidth = r * 0.24; g.lineCap = 'round'; g.beginPath(); g.moveTo(hx, hy); g.quadraticCurveTo(hx + sd * r * 0.1, hy + r * 0.4, fx, fy); g.stroke();
        g.save(); g.translate(fx, fy); g.rotate(a * 0.8 + sd * 0.25); g.beginPath(); g.moveTo(-r * 0.14, 0); g.lineTo(r * 0.14, 0); g.lineTo(r * 0.34 * (1 + 0.2 * Math.sin(ph)), r * 0.5); g.lineTo(-r * 0.34, r * 0.5); g.closePath(); g.fillStyle = ORANGE; g.fill();
        if (diver) { g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = r * 0.03; g.beginPath(); for (const q of [-0.12, 0, 0.12]) { g.moveTo(q * r, r * 0.1); g.lineTo(q * r * 2, r * 0.45); } g.stroke(); }
        g.restore(); }
      E(0, r * 1.3, r * 0.62, r * 0.68, 0, suit);
      if (diver) { // an orange stripe down each side, a belt with a buckle
        g.save(); g.beginPath(); g.ellipse(0, r * 1.3, r * 0.62, r * 0.68, 0, 0, TAU); g.clip();
        g.fillStyle = ORANGE; g.fillRect(-r * 0.66, r * 0.6, r * 0.16, r * 1.5); g.fillRect(r * 0.5, r * 0.6, r * 0.16, r * 1.5);
        g.fillStyle = INK; g.fillRect(-r * 0.7, r * 1.5, r * 1.4, r * 0.13); g.restore(); E(0, r * 1.565, r * 0.1, r * 0.09, 0, YEL);
        L(r * 0.07, '#d9a21f', [-r * 0.36, r * 0.86, -r * 0.2, r * 1.5]); L(r * 0.07, '#d9a21f', [r * 0.36, r * 0.86, r * 0.2, r * 1.5]); // harness
      } else E(0, r * 1.42, r * 0.38, r * 0.46, 0, BELLY);
      for (const sd of [-1, 1]) { const a = Math.sin(ph * 0.8 + (sd > 0 ? 1.6 : 0)) * 0.9, sx = sd * r * 0.5, sy = r * 0.95; let ex = sx + sd * Math.cos(a) * r * 0.75, ey = sy + Math.sin(a) * r * 0.55 + r * 0.2;
        if (sd > 0 && o.reach) { ex = o.reach[0] * r; ey = o.reach[1] * r; }
        g.strokeStyle = limb; g.lineWidth = r * 0.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + sd * r * 0.35, sy - r * 0.1, ex, ey); g.stroke(); E(ex, ey, r * 0.13, r * 0.13, 0, diver ? FUR : FUR); }
    }

    g.save(); g.translate(x, y); g.rotate(o.rot || 0);
    if (o.walk != null) walker(o.walk, o.wm || 0, !!o.prop);
    if (o.prop) { g.save(); if (o.walk != null) g.translate(-r * 0.05, r * 0.78); prop(o.prop, o.glow == null ? 1 : o.glow); g.restore(); }
    if (o.swim != null) swimmer(o.swim);
    if (o.hang) for (const sd of [-1, 1]) { L(r * 0.2, FURD, [sd * r * 0.7, -r * 0.3, sd * r * 0.42, -r * 1.45]); E(sd * r * 0.42, -r * 1.5, r * 0.13, r * 0.13, 0, FUR); }
    if (diver) { // the mask strap goes round the back of the head, behind the ears
      L(r * 0.13, INK, [-r * 0.98, -r * 0.22, r * 0.98, -r * 0.22]);
    }
    for (const sd of [-1, 1]) E(sd * r * 0.95, -r * 0.15, r * 0.24, r * 0.32, sd * 0.4, FURD);
    if (wave > 0.01 && o.walk == null) { const wx = r * 1.3, wy = -r * 0.45 + Math.sin(t * 12) * r * 0.22 * wave, ex = mix(r * 1.0, wx, wave), ey = mix(r * 0.6, wy, wave); L(r * 0.2, sleeve, [r * 0.75, r * 0.25, ex, ey]); E(ex, ey, r * 0.14, r * 0.14, 0, hand); }
    if (!o.hat && !o.noHair && !o.cap) {
      g.strokeStyle = ORANGE; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.beginPath();
      for (let k = -1; k <= 1; k++) { g.moveTo(k * r * 0.18, -r * 0.92); g.quadraticCurveTo(k * r * 0.4, -r * 1.4, k * r * 0.25 + Math.sin(t * 3 + k) * r * 0.08, -r * 1.55); }
      g.stroke();
    }
    E(0, 0, r, r, 0, FUR); E(0, r * 0.2, r * 0.7, r * 0.55, 0, BELLY);
    for (const sd of [-1, 1]) {
      const ex = sd * r * 0.32, ey = -r * 0.2, eo = open * (1 - yawn * 0.7);
      E(ex, ey, r * 0.17, r * 0.19 * eo + 0.5, 0, CREAM);
      if (eo > 0.3) E(ex + lx * r * 0.07, ey + ly * r * 0.07, r * 0.08, r * 0.08, 0, INK);
      if (jump > 0.1) E(sd * r * 0.55, r * 0.2, r * 0.13, r * 0.08, 0, rgba(PINK, Math.min(1, jump).toFixed(3)));
    }
    E(0, r * 0.12, r * 0.27, r * 0.22, 0, PEACH); E(-r * 0.08, r * 0.04, r * 0.08, r * 0.05, -0.4, 'rgba(255,255,255,0.55)');
    if (yawn > 0.05) E(0, r * 0.5, r * 0.16, r * 0.2 * yawn, 0, '#5a1f2a');
    else { g.strokeStyle = INK; g.lineWidth = r * 0.05; g.lineCap = 'round'; g.beginPath(); g.arc(0, r * 0.4, r * 0.22 + jump * r * 0.1, 0.2, Math.PI - 0.2); g.stroke(); g.fillStyle = CREAM; g.fillRect(r * 0.04, r * 0.58 + jump * r * 0.08, r * 0.08, r * 0.09); }
    if (diver) { // the mask: one wide glass over both eyes, with a hose from the tank and a valve that lets the bubbles out
      g.beginPath(); const mx = r * 0.66, my0 = -r * 0.5, my1 = r * 0.06, rr = r * 0.22;
      g.moveTo(-mx + rr, my0); g.lineTo(mx - rr, my0); g.quadraticCurveTo(mx, my0, mx, my0 + rr); g.lineTo(mx, my1 - rr); g.quadraticCurveTo(mx, my1, mx - rr, my1); g.lineTo(r * 0.2, my1); g.quadraticCurveTo(0, my1 - r * 0.16, -r * 0.2, my1); g.lineTo(-mx + rr, my1); g.quadraticCurveTo(-mx, my1, -mx, my1 - rr); g.lineTo(-mx, my0 + rr); g.quadraticCurveTo(-mx, my0, -mx + rr, my0); g.closePath();
      g.fillStyle = 'rgba(150,220,255,0.26)'; g.fill(); g.strokeStyle = ORANGE; g.lineWidth = r * 0.1; g.lineJoin = 'round'; g.stroke();
      L(r * 0.07, 'rgba(255,255,255,0.75)', [-r * 0.5, -r * 0.4, -r * 0.3, -r * 0.4]); L(r * 0.05, 'rgba(255,255,255,0.6)', [-r * 0.52, -r * 0.32, -r * 0.52, -r * 0.2]);
      E(-mx, -r * 0.22, r * 0.1, r * 0.13, 0, INK); E(mx, -r * 0.22, r * 0.11, r * 0.14, 0, '#8a8f9c');
      if (o.swim != null) { g.strokeStyle = INK; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.beginPath(); g.moveTo(-mx, -r * 0.2); g.bezierCurveTo(-r * 1.45, r * 0.0, -r * 1.25, r * 0.5, -r * 0.66, r * 0.5); g.stroke(); }
      for (let i = 0; i < 5; i++) { const f = (t * 0.55 + i * 0.2) % 1, bx = mx + r * 0.15 + Math.sin(f * 7 + i * 2) * r * 0.16 + f * r * 0.2, by = -r * 0.3 - f * r * 2.4, br = r * (0.05 + 0.07 * f) * (0.7 + (i % 3) * 0.2); g.beginPath(); g.arc(bx, by, br, 0, TAU); g.strokeStyle = 'rgba(225,246,255,' + (0.8 * (1 - f)).toFixed(3) + ')'; g.lineWidth = r * 0.035; g.stroke(); }
    }
    if (o.scarf) {
      const sc = typeof o.scarf === 'string' ? o.scarf : ORANGE;
      E(0, r * 0.9, r * 0.72, r * 0.17, 0, sc);
      g.fillStyle = sc; for (const sd of [0, 1]) { const fl = Math.sin(t * 4.2 + sd * 1.7) * r * 0.16; g.beginPath(); g.moveTo(r * (0.28 + sd * 0.16), r * 0.95); g.quadraticCurveTo(r * (0.5 + sd * 0.12) + fl, r * 1.25, r * (0.42 + sd * 0.2) + fl * 1.6, r * 1.55); g.lineTo(r * (0.6 + sd * 0.2) + fl * 1.6, r * 1.52); g.quadraticCurveTo(r * (0.62 + sd * 0.12) + fl, r * 1.2, r * (0.48 + sd * 0.16), r * 0.92); g.fill(); }
    }
    if (o.hat === 'santa') {
      const tx = r * 0.7 + Math.sin(t * 1.6) * r * 0.12, ty = -r * 1.65;
      g.beginPath(); g.moveTo(-r * 0.74, -r * 0.6); g.quadraticCurveTo(-r * 0.1, -r * 1.75, tx, ty); g.quadraticCurveTo(r * 0.3, -r * 1.1, r * 0.74, -r * 0.6); g.fillStyle = RED; g.fill();
      E(0, -r * 0.64, r * 0.86, r * 0.17, 0, CREAM); E(tx, ty, r * 0.15, r * 0.15, 0, CREAM);
    } else if (o.hat === 'party') {
      g.save(); g.beginPath(); g.moveTo(-r * 0.44, -r * 0.82); g.lineTo(r * 0.06, -r * 1.85); g.lineTo(r * 0.44, -r * 0.82); g.closePath(); g.fillStyle = YEL; g.fill(); g.clip();
      g.fillStyle = BLUE; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-r, -r * (0.9 + k * 0.28)); g.lineTo(r, -r * (0.75 + k * 0.28)); g.lineTo(r, -r * (0.85 + k * 0.28)); g.lineTo(-r, -r * (1.0 + k * 0.28)); g.fill(); }
      g.restore(); E(r * 0.06, -r * 1.88, r * 0.12, r * 0.12, 0, ORANGE);
    } else if (o.hat === 'night') {
      const tx = r * 1.15, ty = -r * 0.35 + Math.sin(t * 1.2) * r * 0.1;
      g.beginPath(); g.moveTo(-r * 0.8, -r * 0.55); g.quadraticCurveTo(-r * 0.4, -r * 1.75, r * 0.6, -r * 1.25); g.quadraticCurveTo(r * 1.0, -r * 1.0, tx, ty); g.quadraticCurveTo(r * 0.6, -r * 0.8, r * 0.8, -r * 0.55); g.fillStyle = '#3b54c4'; g.fill();
      E(0, -r * 0.6, r * 0.84, r * 0.15, 0, '#8fa3f0'); E(tx, ty, r * 0.13, r * 0.13, 0, CREAM);
    } else if (o.hat === 'knit') { // a Nordic bobble hat: ear flaps with tassels, a zigzag band, a pompom that wobbles
      const wob = Math.sin(t * 2.6) * r * 0.05 + (o.rot || 0) * r * 0.3;
      for (const sd of [-1, 1]) { g.fillStyle = RED; g.beginPath(); g.moveTo(sd * r * 0.62, -r * 0.6); g.lineTo(sd * r * 1.2, -r * 0.5); g.quadraticCurveTo(sd * r * 1.3, r * 0.1, sd * r * 1.02, r * 0.42); g.quadraticCurveTo(sd * r * 0.8, r * 0.1, sd * r * 0.62, -r * 0.6); g.fill();
        const sx = sd * r * 1.02, sy = r * 0.42, sw2 = Math.sin(t * 2.2 + sd) * r * 0.1; L(r * 0.05, YEL, [sx, sy, sx + sw2, sy + r * 0.45]); E(sx + sw2, sy + r * 0.52, r * 0.1, r * 0.1, 0, CREAM); }
      g.beginPath(); g.moveTo(-r * 1.04, -r * 0.42); g.quadraticCurveTo(-r * 0.98, -r * 1.42, 0, -r * 1.42); g.quadraticCurveTo(r * 0.98, -r * 1.42, r * 1.04, -r * 0.42); g.quadraticCurveTo(0, -r * 0.78, -r * 1.04, -r * 0.42); g.closePath(); g.fillStyle = RED; g.fill();
      g.save(); g.clip(); g.strokeStyle = CREAM; g.lineWidth = r * 0.08; g.lineJoin = 'miter'; g.beginPath(); for (let i = 0; i <= 12; i++) { const px = mix(-r * 1.1, r * 1.1, i / 12), py = -r * (0.98 + (i % 2 ? 0.16 : 0)) + Math.abs(px) * 0.12; if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke();
      g.fillStyle = YEL; for (let i = 0; i < 6; i++) { const px = mix(-r * 0.75, r * 0.75, i / 5); g.beginPath(); g.arc(px, -r * 1.22 + Math.abs(px) * 0.2, r * 0.045, 0, TAU); g.fill(); } g.restore();
      g.beginPath(); g.moveTo(-r * 1.08, -r * 0.4); g.quadraticCurveTo(0, -r * 0.8, r * 1.08, -r * 0.4); g.quadraticCurveTo(0, -r * 0.56, -r * 1.08, -r * 0.4); g.strokeStyle = CREAM; g.lineWidth = r * 0.18; g.lineJoin = 'round'; g.stroke();
      E(wob, -r * 1.52, r * 0.24, r * 0.24, 0, CREAM); E(wob - r * 0.07, -r * 1.58, r * 0.09, r * 0.08, 0, '#ffffff');
    }
    if (o.dive) { // the diving bell: a glass dome with a brass collar, rivets and a valve
      const cy = -r * 0.15, R0 = r * 1.5;
      g.beginPath(); g.arc(0, cy, R0, Math.PI * 0.88, Math.PI * 2.12); g.closePath();
      const gr = g.createRadialGradient(-r * 0.5, cy - r * 0.6, r * 0.1, 0, cy, R0); gr.addColorStop(0, 'rgba(230,250,255,0.28)'); gr.addColorStop(0.8, 'rgba(150,210,255,0.1)'); gr.addColorStop(1, 'rgba(200,240,255,0.35)'); g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(207,238,255,0.7)'; g.lineWidth = r * 0.06; g.stroke();
      g.beginPath(); g.arc(0, cy, R0 * 0.82, Math.PI * 1.18, Math.PI * 1.45); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = r * 0.09; g.lineCap = 'round'; g.stroke();
      E(0, r * 0.95, r * 1.35, r * 0.24, 0, '#c9913a'); E(0, r * 0.9, r * 1.35, r * 0.12, 0, '#f0c368', Math.PI, TAU);
      for (let i = -3; i <= 3; i++) E(i * r * 0.36, r * 0.98, r * 0.045, r * 0.045, 0, '#7a5520');
      g.fillStyle = '#c9913a'; g.fillRect(-r * 0.12, cy - R0 - r * 0.18, r * 0.24, r * 0.22); E(0, cy - R0 - r * 0.18, r * 0.2, r * 0.07, 0, '#f0c368');
    }
    if (o.cap && !o.hat) { // a toadstool cap
      g.save(); g.translate(r * 0.08, -r * 0.78); g.rotate(0.12 + Math.sin(t * 2) * 0.03);
      E(0, r * 0.08, r * 0.95, r * 0.18, 0, '#f3e3c8'); g.beginPath(); g.ellipse(0, 0, r * 1.0, r * 0.62, 0, Math.PI, TAU); g.closePath(); g.fillStyle = '#d8473c'; g.fill();
      for (const d of [[-0.5, -0.22, 0.13], [0.05, -0.45, 0.12], [0.5, -0.2, 0.11], [-0.15, -0.12, 0.08], [0.28, -0.42, 0.06]]) E(d[0] * r, d[1] * r, d[2] * r, d[2] * r * 0.8, 0, CREAM);
      g.restore();
    }
    if (o.crown) {
      g.beginPath(); g.moveTo(-r * 0.5, -r * 0.78); g.lineTo(-r * 0.55, -r * 1.3); g.lineTo(-r * 0.25, -r * 1.02); g.lineTo(0, -r * 1.42); g.lineTo(r * 0.25, -r * 1.02); g.lineTo(r * 0.55, -r * 1.3); g.lineTo(r * 0.5, -r * 0.78); g.closePath(); g.fillStyle = YEL; g.fill();
      for (const k of [-0.28, 0, 0.28]) E(k * r, -r * 0.9, r * 0.06, r * 0.06, 0, RED);
    }
    g.restore();
  }

  window.BB_TROLL = { draw };
})();
