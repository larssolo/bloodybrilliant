/*
 * Bloody Brilliant · chapter module: THE SHADOW THEATRE
 * ---------------------------------------------------------------------------
 * The whole chapter is a paper screen with a lantern behind it, and everything in it is a
 * cut-out on a stick. Your finger (or the cursor) is the lantern: move it and every shadow
 * swings away from the light, and the puppets that stand further from the paper swing more
 * and grow larger and softer. Press and hold and the lantern comes closer, so the far shadows
 * loom over everything. A handful of moths cannot leave the lamp alone and follow it everywhere.
 * Tilt the phone and every puppet leans on its stick (and, with no finger down, the lantern swings).
 *
 * Scrolling winds the paper sideways like a moving panorama: a wood with rabbits, a deer, a
 * fox and a hedgehog; a village with lit windows and a cat; the sea with rocking paper waves,
 * a whale, a Viking ship and jumping fish; then the far shore, where a dragon flies past. The child
 * walks along the whole way with its own little lantern (and rows across the sea). Scroll fast
 * and the puppets sway on their sticks.
 *
 * Tap anywhere and a new puppet pops up on its stick and stays: an animal near the ground,
 * a bird, a butterfly or a star higher up, a fish over the sea. Tap a puppet and it jumps and spins. Bring the
 * light close to one and it gets excited. At the end the child steps towards the lamp and its
 * shadow grows into a giant that waves, while the whole company jumps for joy.
 *
 * No text is ever drawn (see CLAUDE.md). No pixels are ever read back from a canvas.
 * Self-contained like the other chapter modules. chapters/lab.html?c=shadow runs it.
 *
 * Contract
 *   BB_CHAPTERS.shadow.create(env) -> { draw(g, st), down(x, y), up(x, y), dispose() }
 *   env and st as in chapters/hush.js (px, py: the cursor, or the finger while it touches).
 *   A host that never calls up() still works: every press then counts as a tap.
 *   Music and recorded effects come from chapters/sound.js (BB_SOUND) and assets/audio/shadow/: they play backwards while
 *   you scroll back. A host with its own music passes env.bed = false; env.samples = false leaves only the synth.
 */
(function () {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const TEMPO = 0.55; // the theatre is unhurried: every puppet, wave and wing moves at about half speed
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const css = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : clamp(a, 0, 1)).toFixed(3) + ')';
  const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const back = (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2);

  const INK = hex('#1b1d3a'), CREAM = hex('#f4eedd'), ORANGE = hex('#ee5a2c'), YEL = hex('#f6c333'), PINK = hex('#f27a9c'), TEAL = hex('#2fb5a4'), LAV = hex('#8f7fe0'), RED = hex('#d6312b'), LIME = hex('#8fc93a'), BLUE = hex('#2f6fd8');
  const GELS = [ORANGE, YEL, PINK, TEAL, LAV, LIME];
  // the paper changes colour as the story moves on: lamp-warm wood, dusk village, sea, night mountains, morning
  const PAPER = [[0, hex('#f8dba4')], [0.3, hex('#f7b78c')], [0.5, hex('#a5dccf')], [0.72, hex('#b9a8ec')], [0.9, hex('#c9b6ee')], [1, hex('#fbe6b8')]];
  const paperAt = (q) => { for (let i = 1; i < PAPER.length; i++) if (q <= PAPER[i][0]) return mixc(PAPER[i - 1][1], PAPER[i][1], sstep(PAPER[i - 1][0], PAPER[i][0], q)); return PAPER[PAPER.length - 1][1]; };
  const DEPTH = [0.03, 0.2, 0.42]; // how far behind the paper the three rows of puppets stand (the lamp is at 1)
  const GROUND = ['rabbit', 'fox', 'cat', 'hedgehog', 'deer', 'owl', 'rabbit'], AIR = ['bird', 'butterfly', 'star', 'bird', 'butterfly'];

  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(2, w | 0); c.height = Math.max(2, h | 0); return c; };

  function create(env) {
    env = env || {};
    const seed = ((env.seed | 0) || 1234) ^ 0x3a7f11c9, R = rng(seed), reduce = !!env.reduce;
    let g = null, c = null, GA = 1;
    const FAYC = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.fay) || null; // the little one who brings the reader's doodle along (see pal.js)
    const BUDDY = (typeof window !== 'undefined' && window.BB_PAL && window.BB_PAL.buddy) || null; // the reader's own doodle, as a puppet beside the child
    const S = { W: 0, H: 0, u: 1, cu: 1, P: false, B: [], T: null, tex: null, lx: -1, ly: 0, lz: 1, hold: false, holdT: 0, tap: null, sawUp: false, cam: null, vel: 0, sway: 0, t: 0, q: 0, mag: [1, 1, 1], spawned: [], acts: {}, dust: [], snd: null, on: false, step: 0, big: 0 };
    for (let i = 0; i < 40; i++) S.dust.push({ x: R(), y: R(), z: 0.3 + R() * 0.7, ph: R() * TAU });
    S.moths = []; for (let i = 0; i < 7; i++) S.moths.push({ ph: R() * TAU, sp: (1.2 + R() * 1.6) * (i % 2 ? 1 : -1), r: 0.6 + R() * 0.8, k: 1.4 + R() * 3 });

    // ---------------------------------------------------------------- sound (optional)
    function sound() {
      if (S.snd) return S.snd; const a = env.audio && env.audio(); if (!a) return null;
      const ac = a.ac, out = ac.createGain(); out.connect(a.out);
      const dr = ac.createGain(); dr.gain.value = 0; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; dr.connect(lp); lp.connect(out);
      const osc = [65.4, 98, 130.8].map((f, i) => { const o = ac.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = (i - 1) * 6; o.connect(dr); o.start(); return o; });
      const tape = (typeof window !== 'undefined' && window.BB_SOUND && env.samples !== false) ? window.BB_SOUND.create(ac, out, { dir: 'shadow', bed: env.bed !== false, sfx: ['pop', 'spin', 'dragon', 'whale', 'splash', 'loom', 'cheer', 'kid/laugh'] }) : null;
      S.snd = { ac, out, dr, tape, stop() { try { if (tape) tape.stop(); osc.forEach((o) => o.stop()); out.disconnect(); } catch (e) {} } };
      return S.snd;
    }
    // a recorded effect (chapters/sound.js); false while it is not there, so a synth can stand in
    const smp = (name, vol, o) => { const s = sound(); return !!(s && s.tape && s.tape.play(name, vol, o)); };
    // a plucked note, like a thumb piano behind the screen
    function pluck(f, vol, delay) {
      const s = sound(); if (!s) return; const ac = s.ac, t0 = ac.currentTime + (delay || 0);
      for (const [m, v, d] of [[1, 1, 0.7], [2.76, 0.25, 0.25], [5.4, 0.1, 0.12]]) { const o = ac.createOscillator(), og = ac.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.setValueAtTime(0, t0); og.gain.linearRampToValueAtTime(vol * v, t0 + 0.005); og.gain.exponentialRampToValueAtTime(0.0008, t0 + d); o.connect(og); og.connect(s.out); o.start(t0); o.stop(t0 + d + 0.05); }
    }
    const NOTES = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];
    const note = (i, vol, delay) => pluck(NOTES[((i % 8) + 8) % 8], vol || 0.07, delay);

    // ---------------------------------------------------------------- the stage
    function setup(W, H) {
      S.W = W; S.H = H; S.u = Math.min(W, H); S.P = W < H * 0.8; S.cu = S.P ? W * 1.25 : S.u;
      const d = clamp(+(g.getTransform && g.getTransform().a) || 1, 1, 1.5);
      S.B = [d, 0.6, 0.45].map((k) => { const cv = canvas(W * k, H * k), x = cv.getContext('2d'); return { cv, x, k }; });
      S.T = (() => { const k = S.P ? 1 : 0.75, cv = canvas(W * k, H * k), x = cv.getContext('2d'); return { cv, x, k }; })();
      // paper: long fibres and specks, seen against the light
      const tw = Math.ceil(W / 2), th = Math.ceil(H / 2), tex = canvas(tw, th), x = tex.getContext('2d'), r2 = rng(seed ^ 0x51);
      x.fillStyle = '#fff'; x.fillRect(0, 0, tw, th); x.lineCap = 'round';
      for (let i = 0; i < 520; i++) { const px = r2() * tw, py = r2() * th, a = r2() * TAU, l = 6 + r2() * 26; x.strokeStyle = r2() < 0.7 ? 'rgba(120,80,40,' + (0.05 + r2() * 0.09).toFixed(3) + ')' : 'rgba(255,255,255,0.35)'; x.lineWidth = 0.5 + r2(); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5 + (r2() - 0.5) * 8, py + Math.sin(a) * l * 0.5 + (r2() - 0.5) * 8, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
      for (let i = 0; i < 900; i++) { x.fillStyle = 'rgba(90,60,30,' + (0.04 + r2() * 0.1).toFixed(3) + ')'; x.fillRect(r2() * tw, r2() * th, 1 + r2(), 1 + r2()); }
      S.tex = tex;
    }
    const use = (b) => { c = b.x; c.setTransform(b.k, 0, 0, b.k, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, S.W, S.H); ink(); c.lineCap = 'round'; c.lineJoin = 'round'; };
    const ink = () => { c.globalCompositeOperation = 'source-over'; c.fillStyle = css(INK); c.strokeStyle = css(INK); };
    const E = (x, y, rx, ry, rot) => { c.beginPath(); c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry == null ? rx : ry), rot || 0, 0, TAU); c.fill(); };
    const poly = (p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
    const line = (w, p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    // a hole cut in the card; with a colour it is covered with tinted film, so coloured light comes through
    const hole = (col, fn) => { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.strokeStyle = '#000'; fn(); if (col) { c.globalCompositeOperation = 'source-over'; c.fillStyle = css(col, 0.72); c.strokeStyle = css(col, 0.72); fn(); } ink(); };
    const film = (col, a) => { c.globalCompositeOperation = 'source-over'; c.fillStyle = css(col, a == null ? 0.6 : a); c.strokeStyle = c.fillStyle; };

    // ---------------------------------------------------------------- the puppets (unit size, feet at 0,0, facing right)
    const PUP = {
      rabbit(t, a) { const w = Math.sin(t * 2.3) * 0.08 + a * Math.sin(t * 22) * 0.25;
        E(-0.62, -0.6, 0.17); E(0, -0.55, 0.62, 0.5); E(0.25, -0.07, 0.3, 0.1); E(-0.3, -0.09, 0.34, 0.12); E(0.5, -1.05, 0.36, 0.33);
        for (const k of [0, 1]) { c.save(); c.translate(0.42 + k * 0.2, -1.3); c.rotate(-0.15 + k * 0.35 + w * (k ? 1 : -0.6)); E(0, -0.38, 0.115, 0.44); if (k) hole(PINK, () => E(0, -0.38, 0.045, 0.28)); c.restore(); }
        hole(null, () => E(0.62, -1.1, 0.06)); },
      fox(t, a) { const wag = Math.sin(t * (3 + a * 14)) * (0.15 + a * 0.3);
        c.save(); c.translate(-0.6, -0.6); c.rotate(-0.55 + wag); E(-0.55, 0, 0.6, 0.23); hole(ORANGE, () => E(-0.92, 0, 0.2, 0.13)); c.restore();
        for (const k of [-0.5, -0.3, 0.35, 0.55]) poly([k - 0.06, -0.4, k + 0.06, -0.4, k + 0.05, 0, k - 0.05, 0]);
        E(0, -0.52, 0.75, 0.34); E(0.75, -0.88, 0.32); poly([0.9, -1.0, 1.42, -0.72, 0.9, -0.6]); poly([0.5, -1.02, 0.6, -1.5, 0.8, -1.1]); poly([0.76, -1.1, 0.94, -1.5, 1.02, -1.0]);
        hole(null, () => E(0.86, -0.92, 0.055)); hole(ORANGE, () => E(0.1, -0.5, 0.3, 0.12)); },
      deer(t, a) { const sw = a * Math.sin(t * 16) * 0.18;
        line(0.1, [-0.45, -0.85, -0.45 + sw, 0]); line(0.1, [-0.3, -0.85, -0.3 - sw, 0]); line(0.1, [0.35, -0.85, 0.35 + sw, 0]); line(0.1, [0.5, -0.85, 0.5 - sw, 0]);
        E(-0.72, -1.15, 0.12, 0.1); E(0, -1.0, 0.7, 0.36); poly([0.38, -1.15, 0.75, -1.78, 0.97, -1.66, 0.68, -0.92]); E(0.97, -1.76, 0.27, 0.17, 0.2); E(0.72, -1.94, 0.17, 0.07, -0.6);
        c.lineWidth = 0.055; c.beginPath(); for (const k of [0, 1]) { const ax = 0.84 + k * 0.1; c.moveTo(ax, -1.9); c.quadraticCurveTo(ax - 0.15 + k * 0.2, -2.3, ax + k * 0.25, -2.6); c.moveTo(ax - 0.06 + k * 0.12, -2.25); c.lineTo(ax - 0.28 + k * 0.5, -2.42); } c.stroke();
        hole(null, () => E(1.02, -1.8, 0.045)); hole(CREAM, () => { for (const d of [[-0.4, -1.08], [-0.12, -1.16], [0.18, -1.08], [-0.25, -0.92], [0.05, -0.94]]) E(d[0], d[1], 0.06); }); },
      hedgehog(t, a) { const k0 = a * Math.sin(t * 20) * 0.05;
        c.beginPath(); c.moveTo(-0.8, 0); for (let k = 0; k <= 12; k++) { const an = Math.PI + (k / 12) * Math.PI, r = k % 2 ? 0.62 : 0.95 + k0 + hash(k) * 0.1; c.lineTo(Math.cos(an) * r * 0.9 - 0.1, Math.sin(an) * r * 0.8 - 0.1); } c.lineTo(0.7, 0); c.closePath(); c.fill();
        poly([0.45, -0.5, 1.12, -0.22, 0.5, 0]); E(1.12, -0.22, 0.07); E(-0.3, -0.03, 0.2, 0.08); E(0.35, -0.03, 0.2, 0.08);
        hole(null, () => E(0.72, -0.34, 0.05)); hole(YEL, () => { for (const d of [[-0.35, -0.42], [-0.05, -0.5], [0.2, -0.38]]) poly([d[0] - 0.07, d[1] + 0.1, d[0], d[1] - 0.12, d[0] + 0.07, d[1] + 0.1]); }); },
      cat(t, a) { const tw = Math.sin(t * 1.8) * 0.25 + a * Math.sin(t * 18) * 0.3;
        c.lineWidth = 0.14; c.beginPath(); c.moveTo(-0.3, -0.12); c.bezierCurveTo(-0.95, -0.1, -1.0, -0.8, -0.7 + tw * 0.3, -1.05 - tw * 0.2); c.stroke();
        E(0, -0.58, 0.44, 0.6); E(-0.05, -0.1, 0.5, 0.14); E(0.08, -1.3, 0.37, 0.33); poly([-0.25, -1.45, -0.2, -1.92, 0.05, -1.58]); poly([0.12, -1.6, 0.38, -1.92, 0.42, -1.42]);
        hole(YEL, () => { E(-0.06, -1.33, 0.09, 0.07); E(0.24, -1.33, 0.09, 0.07); }); E(-0.06, -1.33, 0.025, 0.07); E(0.24, -1.33, 0.025, 0.07);
        c.lineWidth = 0.02; c.beginPath(); for (const k of [-1, 1]) { c.moveTo(0.09 + k * 0.2, -1.18); c.lineTo(0.09 + k * 0.62, -1.24); c.moveTo(0.09 + k * 0.2, -1.14); c.lineTo(0.09 + k * 0.6, -1.08); } c.stroke(); },
      owl(t, a, lk) { const bl = Math.sin(t * 0.9) > 0.97 ? 0.15 : 1;
        E(0, -0.72, 0.52, 0.72); poly([-0.42, -1.2, -0.42, -1.7, -0.1, -1.38]); poly([0.42, -1.2, 0.42, -1.7, 0.1, -1.38]); E(-0.2, -0.02, 0.16, 0.07); E(0.2, -0.02, 0.16, 0.07);
        c.save(); c.translate(-0.5, -0.8); c.rotate(0.2 + a * (0.8 + Math.sin(t * 20) * 0.5)); E(-0.08, 0.1, 0.16, 0.5); c.restore(); c.save(); c.translate(0.5, -0.8); c.rotate(-0.2 - a * (0.8 + Math.sin(t * 20) * 0.5)); E(0.08, 0.1, 0.16, 0.5); c.restore();
        hole(YEL, () => { E(-0.2, -1.02, 0.18, 0.18 * bl); E(0.2, -1.02, 0.18, 0.18 * bl); }); if (bl > 0.5) { E(-0.2 + lk * 0.06, -1.02, 0.075); E(0.2 + lk * 0.06, -1.02, 0.075); } poly([-0.06, -0.92, 0.06, -0.92, 0, -0.76]);
        hole(null, () => { for (let k = 0; k < 5; k++) { const x = (k % 3 - 1) * 0.2 + (k > 2 ? 0.1 : 0), y = -0.55 + (k > 2 ? 0.2 : 0); poly([x - 0.07, y - 0.05, x, y + 0.07, x + 0.07, y - 0.05]); } }); },
      bird(t, a) { const fl = Math.sin(t * (9 + a * 14));
        poly([-0.4, -0.02, -1.0, -0.25, -0.92, 0.16]); E(0, 0, 0.5, 0.27); E(0.45, -0.16, 0.21); poly([0.6, -0.24, 0.95, -0.14, 0.6, -0.06]);
        c.save(); c.translate(0, -0.08); c.rotate(-0.35 + fl * 0.75); poly([-0.2, 0, 0.22, 0, -0.18, -0.85]); hole(TEAL, () => poly([-0.1, -0.12, 0.08, -0.12, -0.12, -0.55])); c.restore();
        hole(null, () => E(0.5, -0.2, 0.05)); },
      butterfly(t, a) { const f = Math.abs(Math.cos(t * (5 + a * 10))) * 0.85 + 0.15; E(0, 0, 0.065, 0.42);
        c.lineWidth = 0.03; c.beginPath(); c.moveTo(0, -0.38); c.quadraticCurveTo(-0.1, -0.7, -0.25, -0.75); c.moveTo(0, -0.38); c.quadraticCurveTo(0.1, -0.7, 0.25, -0.75); c.stroke();
        for (const k of [-1, 1]) { c.save(); c.scale(k * f, 1); E(0.42, -0.2, 0.4, 0.32, 0.4); E(0.33, 0.24, 0.28, 0.24, -0.3); hole(PINK, () => E(0.45, -0.2, 0.22, 0.16, 0.4)); hole(YEL, () => E(0.34, 0.24, 0.13, 0.11)); hole(ORANGE, () => E(0.68, -0.34, 0.06)); c.restore(); } },
      star(t, a) { c.save(); c.rotate(Math.sin(t * 1.3) * 0.25 + a * t * 6); c.beginPath(); for (let k = 0; k < 10; k++) { const an = (k / 10) * TAU - Math.PI / 2, r = k % 2 ? 0.26 : 0.6; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath(); c.fill(); hole(YEL, () => E(0, 0, 0.16)); c.restore(); },
      fish(t) { const wg = Math.sin(t * 14) * 0.25; c.save(); c.translate(-0.5, 0); c.rotate(wg); poly([0.05, 0, -0.5, -0.3, -0.38, 0, -0.5, 0.3]); c.restore(); E(0, 0, 0.55, 0.27); poly([-0.1, -0.2, 0.15, -0.5, 0.2, -0.2]);
        hole(null, () => E(0.34, -0.06, 0.05)); hole(TEAL, () => { for (const k of [-0.2, 0, 0.18]) E(k, 0.02, 0.06, 0.13); }); },
    };
    // the child as a paper puppet (feet at 0,0): the showman of the theatre, in its hood and a red scarf,
    // with a lantern of its own
    function trollPup(t, walk, wave, lift) { // the company's leader: the child in its hooded coat, as a paper puppet with a lantern
      const sw = Math.sin(walk) * 0.12, la = Math.max(0, sw), ra = Math.max(0, -sw);
      line(0.2, [-0.28, -0.8, -0.3, -0.2 - la]); line(0.2, [0.28, -0.8, 0.3, -0.2 - ra]); E(-0.36, -0.13 - la, 0.28, 0.16); E(0.36, -0.13 - ra, 0.28, 0.16);
      c.beginPath(); c.moveTo(-0.45, -1.95); c.quadraticCurveTo(-1.0, -1.1, -0.92, -0.6); c.quadraticCurveTo(0, -0.42, 0.92, -0.6); c.quadraticCurveTo(1.0, -1.1, 0.45, -1.95); c.closePath(); c.fill();
      hole(CREAM, () => { E(0, -1.45, 0.07); E(0, -1.05, 0.07); });
      const ay = -1.75 - lift * 0.6; line(0.2, [0.42, -1.7, 1.08, ay + 0.3]); E(1.08, ay + 0.3, 0.15);
      line(0.2, [-0.42, -1.7, -1.02 - wave * 0.15, -1.25 - wave * (1.1 + Math.sin(t * 9) * 0.25)]); E(-1.02 - wave * 0.15, -1.25 - wave * (1.1 + Math.sin(t * 9) * 0.25), 0.15);
      line(0.04, [1.08, ay + 0.32, 1.08, ay + 0.46]); c.fillRect(0.9, ay + 0.46, 0.36, 0.07); c.fillRect(0.9, ay + 0.9, 0.36, 0.07); E(1.08, ay + 0.7, 0.2, 0.24); hole(mixc(ORANGE, YEL, 0.5 + 0.3 * Math.sin(t * 11)), () => E(1.08, ay + 0.7, 0.13, 0.17));
      c.save(); c.translate(0, -1.95); c.rotate(Math.sin(t * 1.3) * 0.04 + wave * Math.sin(t * 7) * 0.05); // the head nods on its neck; the hood's tip trails behind
      const tip = 0.12 + Math.sin(t * 1.3 - 0.8) * 0.12; c.beginPath(); c.moveTo(-0.9, -0.55); c.bezierCurveTo(-1.0, -1.4, -0.3, -1.7, tip, -2.05); c.bezierCurveTo(0.3, -1.7, 1.0, -1.4, 0.9, -0.55); c.bezierCurveTo(0.8, 0.1, -0.8, 0.1, -0.9, -0.55); c.closePath(); c.fill();
      hole(CREAM, () => E(0, -0.68, 0.62, 0.58)); c.beginPath(); c.moveTo(-0.6, -0.85); c.bezierCurveTo(-0.45, -1.35, 0.45, -1.35, 0.6, -0.85); c.bezierCurveTo(0.3, -1.1, 0, -0.98, -0.12, -1.12); c.bezierCurveTo(-0.24, -0.95, -0.42, -1.0, -0.6, -0.85); c.closePath(); c.fill();
      hole(PINK, () => { E(-0.38, -0.45, 0.11, 0.08); E(0.38, -0.45, 0.11, 0.08); }); E(-0.24, -0.64, 0.075); E(0.24, -0.64, 0.075); line(0.05, [-0.12, -0.44, 0, -0.38, 0.12, -0.44]);
      c.restore();
      hole(RED, () => { c.fillRect(-0.5, -2.0, 1.0, 0.2); poly([0.2, -1.85, 0.5, -1.25, 0.24, -1.25, 0.1, -1.8]); });
    }

    function ship(t) {
      c.lineWidth = 0.13; c.beginPath(); c.moveTo(1.55, -0.45); c.quadraticCurveTo(1.95, -0.7, 1.9, -1.3); c.stroke(); E(1.97, -1.4, 0.17, 0.13, -0.3); poly([2.05, -1.42, 2.4, -1.5, 2.08, -1.3]); line(0.05, [1.9, -1.5, 1.8, -1.72]);
      c.beginPath(); c.moveTo(-1.55, -0.45); c.quadraticCurveTo(-1.95, -0.7, -1.85, -1.15); c.stroke(); E(-1.76, -1.2, 0.13);
      c.beginPath(); c.moveTo(-1.7, -0.55); c.bezierCurveTo(-1.3, 0.4, 1.3, 0.4, 1.7, -0.55); c.lineTo(-1.7, -0.55); c.closePath(); c.fill();
      c.fillRect(-0.045, -2.45, 0.09, 2); line(0.05, [-1.0, -2.2, 1.0, -2.2]);
      const bl = Math.sin(t * 1.1) * 0.06; c.beginPath(); c.moveTo(-0.95, -2.18); c.lineTo(0.95, -2.18); c.quadraticCurveTo(1.05 + bl, -1.5, 0.85, -0.85); c.lineTo(-0.85, -0.85); c.quadraticCurveTo(-0.7 + bl, -1.5, -0.95, -2.18); c.closePath(); c.fill();
      hole(RED, () => { for (const k of [-0.6, -0.12, 0.36]) poly([k, -2.08, k + 0.24, -2.08, k + 0.24 + bl * 0.5, -0.95, k + bl * 0.5, -0.95]); });
      const cols = [ORANGE, YEL, TEAL, PINK, YEL, ORANGE]; for (let k = 0; k < 6; k++) { const x = -1.1 + k * 0.44; hole(cols[k], () => E(x, -0.3, 0.15)); E(x, -0.3, 0.05); }
    }
    function whale(t, spout) {
      c.save(); c.translate(-1.5, -0.1); c.rotate(Math.sin(t * 1.6) * 0.2 - 0.25); poly([0.1, 0, -0.7, -0.55, -0.45, 0, -0.75, 0.45]); c.restore();
      c.beginPath(); c.moveTo(-1.6, -0.05); c.bezierCurveTo(-1.0, -0.95, 1.2, -1.1, 1.6, -0.15); c.bezierCurveTo(1.55, 0.6, -0.8, 0.7, -1.6, -0.05); c.closePath(); c.fill(); poly([-0.2, 0.4, 0.2, 0.95, 0.4, 0.4]);
      hole(null, () => E(1.05, -0.25, 0.07)); hole(CREAM, () => { c.lineWidth = 0.045; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0.1 + k * 0.05, 0.12 + k * 0.1); c.quadraticCurveTo(0.8, 0.3 + k * 0.09, 1.4 - k * 0.1, 0.05 + k * 0.1); c.stroke(); } });
      if (spout > 0.02) { film(TEAL, 0.7 * spout); for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.2, r = 0.6 + ((t * 1.3 + k * 0.37) % 1) * 1.0; E(0.6 + Math.cos(a) * r * 0.8, -0.9 + Math.sin(a) * r - 0.2, 0.09, 0.14, a + Math.PI / 2); } ink(); }
    }
    function house(w, h, k) {
      c.fillRect(-w / 2, -h, w, h); poly([-w * 0.62, -h, 0, -h - w * (0.55 + hash(k) * 0.3), w * 0.62, -h]); c.fillRect(w * 0.18, -h - w * 0.62, w * 0.14, w * 0.4);
      const lit = hash(k * 3.3) < 0.8 ? YEL : ORANGE; hole(lit, () => { c.fillRect(-w * 0.32, -h * 0.75, w * 0.22, h * 0.26); c.fillRect(w * 0.1, -h * 0.75, w * 0.22, h * 0.26); if (h > w * 1.1) E(0, -h - w * 0.2, w * 0.1); });
      c.fillRect(-w * 0.325, -h * 0.63, w * 0.23, h * 0.02); c.fillRect(-w * 0.215, -h * 0.75, w * 0.02, h * 0.26); c.fillRect(w * 0.095, -h * 0.63, w * 0.23, h * 0.02); c.fillRect(w * 0.205, -h * 0.75, w * 0.02, h * 0.26);
    }
    function treeCut(s, k) {
      if (hash(k * 2.3) < 0.55) { c.fillRect(-s * 0.04, -s * 0.2, s * 0.08, s * 0.2); for (let i = 0; i < 3; i++) { const w = s * (0.36 - i * 0.08), y0 = -s * (0.12 + i * 0.27); poly([-w, y0, 0, y0 - s * 0.44, w, y0]); } hole(null, () => { for (let i = 0; i < 3; i++) E((hash(k + i) - 0.5) * s * 0.2, -s * (0.3 + i * 0.25), s * 0.02); }); }
      else { poly([-s * 0.05, 0, -s * 0.03, -s * 0.5, s * 0.03, -s * 0.5, s * 0.05, 0]); E(0, -s * 0.75, s * 0.36, s * 0.4); E(-s * 0.25, -s * 0.55, s * 0.22); E(s * 0.25, -s * 0.58, s * 0.2); const col = GELS[(k % 6 + 6) % 6]; hole(col, () => { for (let i = 0; i < 6; i++) { const a = i * 1.1 + k, r = s * (0.1 + hash(k + i * 3) * 0.16); E(Math.cos(a) * r, -s * 0.74 + Math.sin(a) * r, s * 0.06, s * 0.035, a); } }); }
    }

    // ---------------------------------------------------------------- one puppet on its stick
    function puppet(o, x, y, s, t) {
      const key = o.id, st = S.acts[key] || (S.acts[key] = { a: 0, said: 0 });
      // the light excites it; a tap sets it off
      const sx = S.lx + (x - S.lx) * S.mag[0], sy = S.ly + (y - s - S.ly) * S.mag[0], near = Math.hypot(S.px - sx, S.py - sy) < s * 2.6 && S.has;
      st.a = Math.max(near ? Math.min(0.6, st.a + S.dt * 1.5) : 0, st.a - S.dt * 0.6, S.big * 0.45); o.sx = sx; o.sy = sy; o.sr = s * 1.6;
      if (near && st.said <= 0) { st.said = 1.2; note(o.id | 0, 0.03); } st.said -= S.dt;
      const a = st.a, air = o.kind === 'bird' || o.kind === 'butterfly' || o.kind === 'star' || o.kind === 'fish', hopk = o.kind === 'rabbit' ? Math.pow(Math.abs(Math.sin(t * 1.6 + o.ph)), 6) * 0.35 : 0;
      const jump = (a * Math.abs(Math.sin(t * 9 + o.ph)) * 0.5 + hopk) * s, rot = Math.sin(t * 1.2 + o.ph) * 0.05 + S.sway * (air ? 0.5 : 0.3) + (st.spin > 0 ? (1 - st.spin) * TAU * (o.dir || 1) : 0), py = y - jump + (air ? Math.sin(t * 1.4 + o.ph) * s * 0.25 : 0);
      if (st.spin > 0) st.spin = Math.max(0, st.spin - S.dt * 0.9);
      ink(); line(Math.max(1.2, s * 0.07), [x, py - (air ? 0 : s * 0.3), x + S.sway * s * 2 + (o.lean || 0) * s, S.H + 20]);
      c.save(); c.translate(x, py); c.rotate(rot); c.scale((o.dir || 1) * s, s); PUP[o.kind](t + o.ph * 3, a, clamp((S.px - sx) / (s * 6), -1, 1)); c.restore();
    }

    // ---------------------------------------------------------------- the frame
    const PM = 0.8, PFAR = 0.3; // how fast the middle and far rows wind past, compared with the front row
    function draw(g_, st) {
      g = g_; const W = st.W, H = st.H, rt = st.t, t = rt * TEMPO, q = clamp(st.q, 0, 1), dt = clamp(st.dt || 0.016, 0.001, 0.05);
      GA = st.A == null ? 1 : clamp(st.A, 0, 1);
      if (GA <= 0.003) { S.hold = false; S.tap = null; return; }
      if (W !== S.W || H !== S.H) setup(W, H);
      S.on = S.on || GA > 0.3;
      const u = S.u, cu = S.cu, P = S.P, has = st.px > -999, tx = clamp(st.tx || 0, -1, 1), ty = clamp(st.ty || 0, -1, 1);
      S.t = rt; S.dt = dt; S.q = q; S.has = has; S.px = st.px; S.py = st.py;
      const D = W * (P ? 7 : 5.6), camT = q * D, jumped = S.cam == null || Math.abs(camT - S.cam) > W * 0.5, cam = jumped || reduce ? camT : S.cam + (camT - S.cam) * Math.min(1, dt * 3.2), dc = jumped ? 0 : cam - S.cam; S.cam = cam; // the paper glides after the scroll, it is never yanked
      // scroll fast, or tilt the phone, and everything sways on its stick
      S.vel += (dc / dt - S.vel) * Math.min(1, dt * 5); S.sway += (clamp(-S.vel / (cu * 4.5), -0.3, 0.3) + tx * 0.3 - S.sway) * Math.min(1, dt * 2.2);
      const end = sstep(0.9, 0.98, q);
      // the lantern: under the finger, or swinging on its own; closer while you hold
      if (S.tap && (!has || Math.hypot(st.px - S.tap.x, st.py - S.tap.y) > 16)) S.tap = null;
      if (S.tap && !S.sawUp && rt - S.tap.t > 0.22) { const p = S.tap; S.tap = null; act(p.x, p.y); }
      if (S.tap && S.sawUp && rt - S.tap.t > 0.3 && !S.hold) { S.hold = true; S.holdT = rt; S.tap = null; smp('loom', 0.5); pluck(65.4, 0.12); }
      if (S.hold && (!has || rt - S.holdT > 6)) S.hold = false;
      const fl = reduce ? 0 : Math.sin(t * 13) * Math.sin(t * 7.3) * 0.006;
      const lxT = has ? st.px : W * (0.5 + 0.2 * Math.sin(t * 0.37) + tx * 0.32), lyT = has ? st.py : H * (0.42 + 0.07 * Math.sin(t * 0.53) + ty * 0.2);
      if (S.lx < 0) { S.lx = lxT; S.ly = lyT; }
      S.lx += (clamp(lxT, 0, W) - S.lx) * Math.min(1, dt * 3.5); S.ly += (clamp(lyT, 0, H) - S.ly) * Math.min(1, dt * 3.5);
      S.lz += ((S.hold ? 0.6 : 1) - S.lz) * Math.min(1, dt * (S.hold ? 1.4 : 2.5));
      const lz = S.lz + fl, mag = S.mag = DEPTH.map((d) => lz / (lz - d)), lx = S.lx, ly = S.ly;
      S.big += (end - S.big) * Math.min(1, dt * 1.2);

      // where things are: front-row world x for a spot at screen fraction sx when the chapter is at q0
      const GY = S.GY = H - cu * 0.16, X = (q0, sx) => sx * W + D * q0, seaA = X(0.4, 1.02), seaB = X(0.8, -0.02);
      const sea = S.sea = (wx) => sstep(seaA, seaA + cu * 0.16, wx) * (1 - sstep(seaB - cu * 0.16, seaB, wx));
      const NOM = (k, sy) => H * 0.42 + (sy - H * 0.42) * (1 - DEPTH[k]), NOX = (k, sx) => W * 0.5 + (sx - W * 0.5) * (1 - DEPTH[k]);
      const gy = (wx) => GY + Math.sin((wx / cu) * 2.3) * cu * 0.012 + Math.sin((wx / cu) * 5.9 + 1) * cu * 0.006 + sea(wx) * cu * 0.4;

      // ============ far row: mountains, a paper moon, clouds, birds, the dragon
      use(S.B[2]);
      { const o = cam * PFAR, mw = cu * 0.24, FY = NOM(2, GY), hgt = (i) => cu * (0.13 + hash(i * 1.7) * 0.17 + sstep(0.6, 0.9, (i * mw) / (D * PFAR + W)) * 0.12);
        { const mx = NOX(2, W * 0.78), my = NOM(2, Math.min(H * 0.24, GY - cu * 0.6)); film(YEL, 0.55); E(mx, my, cu * 0.055); film(CREAM, 0.6); E(mx + cu * 0.02, my - cu * 0.008, cu * 0.04); ink(); }
        c.fillRect(-10, FY - 1, W + 20, H);
        for (let i = Math.floor(o / mw) - 2; i <= Math.floor((o + W) / mw) + 2; i++) { const x = i * mw - o, h = hgt(i); poly([x - mw * 0.75, FY, x - mw * 0.1, FY - h * 0.75, x, FY - h, x + mw * 0.22, FY - h * 0.6, x + mw * 0.8, FY]); }
        hole(null, () => { for (let i = Math.floor(o / mw) - 2; i <= Math.floor((o + W) / mw) + 2; i++) { const x = i * mw - o, h = hgt(i), y = FY - h; if (h > cu * 0.24) poly([x, y + h * 0.03, x - mw * 0.062, y + h * 0.17, x - mw * 0.025, y + h * 0.13, x + mw * 0.02, y + h * 0.2, x + mw * 0.06, y + h * 0.14, x + mw * 0.115, y + h * 0.22]); } });
        c.globalAlpha = 0.5; for (let i = 0; i < 4; i++) { const x = NOX(2, (((hash(i * 4.1) * 1.5 + t * 0.005 * (1 + i * 0.3) - (o / W) * 0.3) % 1.5 + 1.5) % 1.5) * W - W * 0.25), y = NOM(2, H * 0.12 + hash(i * 2.2) * Math.max(cu * 0.1, GY - cu * 0.7 - H * 0.12)), r = cu * (0.028 + hash(i) * 0.02); c.beginPath(); for (const k of [[-1.2, 0.7], [0, 1.1], [1.25, 0.8], [2.2, 0.5]]) { c.moveTo(x + (k[0] - k[1]) * r, y); c.arc(x + k[0] * r, y, k[1] * r, Math.PI, 0); c.closePath(); } c.fill(); } c.globalAlpha = 1;
        const bq = (q - 0.02) / 0.3; if (bq > 0 && bq < 1) { c.lineWidth = cu * 0.0045; c.beginPath(); for (let i = 0; i < 7; i++) { const x = NOX(2, W * (1.15 - bq * 1.4)) + (i % 4) * cu * 0.035 + (i > 3 ? cu * 0.02 : 0), y = NOM(2, GY - cu * 0.62) + Math.abs((i % 4) - 1.5) * cu * 0.02 + (i > 3 ? cu * 0.05 : 0), f = Math.sin(t * 8 + i) * cu * 0.008; c.moveTo(x - cu * 0.014, y - f); c.lineTo(x, y + cu * 0.005); c.lineTo(x + cu * 0.014, y - f); } c.stroke(); }
        // the dragon takes its time crossing the mountains
        const dq = (q - 0.78) / 0.2; if (dq > -0.1 && dq < 1.3) {
          const N = 26, at = (f) => [NOX(2, W * (1.2 - f * 1.5)), NOM(2, GY - cu * (P ? 0.85 : 0.6)) + cu * (0.04 * Math.sin(f * 9 - t * 1.1) - 0.03 * Math.sin(f * 3))], ru = cu * 0.019;
          for (let i = N; i >= 1; i--) { const p = at(dq - i * 0.02), r = ru * (1 - (i / N) * 0.8); E(p[0], p[1], r); if (i % 3 === 0) poly([p[0] - r * 0.6, p[1] - r * 0.6, p[0], p[1] - r * 2.1, p[0] + r * 0.6, p[1] - r * 0.6]); }
          { const p = at(dq - 0.14), fl2 = Math.sin(t * 5); for (const k of [-1, 1]) { c.save(); c.translate(p[0], p[1]); c.rotate(k * (0.5 + fl2 * 0.5)); poly([-ru * 1.2, 0, ru * 1.2, 0, ru * 2.4, -ru * 5.5, 0, -ru * 3.6, -ru * 1.6, -ru * 4.8]); hole(k > 0 ? ORANGE : PINK, () => poly([-ru * 0.5, -ru * 0.8, ru * 0.9, -ru * 0.8, ru * 1.5, -ru * 3.6, 0, -ru * 2.8])); c.restore(); } }
          const h = at(dq), h2 = at(dq + 0.01), a = Math.atan2(h2[1] - h[1], h2[0] - h[0]), jaw = 0.25 + 0.2 * Math.sin(t * 3);
          c.save(); c.translate(h[0], h[1]); c.rotate(a); c.scale(1, -1); E(0, 0, ru * 1.5, ru * 1.2); poly([ru * 0.6, -ru * 0.9, ru * 3.2, -ru * 0.5, ru * 3.0, 0, ru * 0.6, ru * 0.1]); c.save(); c.rotate(jaw); poly([ru * 0.5, ru * 0.1, ru * 2.8, ru * 0.3, ru * 0.5, ru * 0.9]); c.restore();
          poly([-ru * 0.6, -ru * 0.9, -ru * 1.8, -ru * 2.4, ru * 0.2, -ru * 1.1]); hole(YEL, () => E(ru * 0.9, -ru * 0.35, ru * 0.28)); E(ru * 0.95, -ru * 0.35, ru * 0.1);
          if (!reduce) { film(ORANGE, 0.75); for (let k = 0; k < 5; k++) { const f = (t * 1.5 + k * 0.2) % 1; E(ru * (3.4 + f * 4), ru * (0.3 + Math.sin(k * 2.1 + t * 6) * 0.5 * f), ru * (0.5 + f * 0.9) * (1 - f * 0.4), ru * (0.4 + f * 0.5) * (1 - f * 0.4)); } film(YEL, 0.7); E(ru * 3.8, ru * 0.3, ru * 0.5, ru * 0.3); ink(); }
          c.restore();
        } }

      // ============ middle row: trees, a village, islands and the whale
      use(S.B[1]);
      { const o = cam * PM, MY = NOM(1, GY - cu * 0.03), slot = cu * 0.26, vA = W * 0.9 + PM * D * 0.14, vB = W * 0.75 + PM * D * 0.4, sA = W * 0.9 + PM * D * 0.4, sB = PM * D * 0.8 + W * 0.1, cA = PM * D + W * 0.12, cB = PM * D + W * 0.92; // village, sea, and a clearing for the giant at the end
        c.fillRect(-10, MY - 2, W + 20, H);
        for (let i = Math.floor(o / slot) - 1; i <= Math.floor((o + W) / slot) + 1; i++) {
          const wx = (i + 0.5 + (hash(i * 1.3) - 0.5) * 0.5) * slot, x = wx - o, inSea = wx > sA && wx < sB, town = wx > vA && wx < vB, home = town && i % 3 !== 2;
          c.save(); c.translate(x, MY);
          if (inSea) { if (hash(i * 7.1) < 0.5) { const r = cu * (0.05 + hash(i) * 0.05); E(0, 0, r * 1.6, r * 0.7); if (hash(i * 2.9) < 0.6) { poly([-r * 0.14, -r * 0.5, -r * 0.09, -r * 2.4, r * 0.09, -r * 2.4, r * 0.14, -r * 0.5]); hole(YEL, () => E(0, -r * 2.2, r * 0.07)); poly([-r * 0.16, -r * 2.5, 0, -r * 2.9, r * 0.16, -r * 2.5]); } } }
          else if (home) house(cu * (0.13 + hash(i * 3.7) * 0.06), cu * (0.11 + hash(i * 5.1) * 0.13), i);
          else if (town) treeCut(cu * (0.17 + hash(i * 7.7) * 0.07), i);
          else if (wx > cA && wx < cB) { /* the clearing */ }
          else if (hash(i * 3.71) > 0.14) treeCut(cu * (0.2 + hash(i * 7.7) * 0.2), i);
          c.restore();
          if (home && !reduce) { const hw = cu * (0.13 + hash(i * 3.7) * 0.06), hh = cu * (0.11 + hash(i * 5.1) * 0.13); c.globalAlpha = 0.3; for (let k = 0; k < 4; k++) { const f = (t * 0.25 + k * 0.25 + hash(i)) % 1; E(x + hw * 0.25 + Math.sin(f * 5 + i) * cu * 0.02, MY - hh - hw * 0.7 - f * cu * 0.2, cu * (0.014 + f * 0.028)); } c.globalAlpha = 1; }
        }
        // the whale comes up in the middle of the sea
        const wx = W * 0.62 + PM * D * 0.5 - o + Math.sin(t * 0.2) * cu * 0.05, up = sstep(0.43, 0.48, q) * (1 - sstep(0.55, 0.6, q));
        if (up > 0.01 && wx > -cu && wx < W + cu) { c.save(); c.translate(wx, MY - cu * 0.035 + (1 - up) * cu * 0.3 + Math.sin(t * 1.1) * cu * 0.01); c.rotate(-0.08 + Math.sin(t * 0.8) * 0.04); c.scale(cu * 0.13, cu * 0.13); whale(t, sstep(0.7, 1, up)); c.restore(); }
      }

      // ============ the child, in a row of its own so that it can step towards the lamp at the end
      const tX = W * (P ? 0.3 : 0.24), tSea = sea(tX + cam), afloat = sstep(0.25, 0.6, tSea), tY = mix(gy(tX + cam), GY - cu * 0.06 + Math.sin(t * 1.3) * cu * 0.008, afloat), tr = cu * (P ? 0.082 : 0.075);
      use(S.T);
      { const moving = Math.abs(S.vel) > cu * 0.02; if (moving && afloat < 0.3) { S.step += Math.abs(dc); if (S.step > cu * 0.2) { S.step = 0; if (S.on) pluck(98 + (R() < 0.5 ? 0 : 12), 0.025); } }
        line(Math.max(1.5, tr * 0.1), [tX, tY - tr * 0.4, tX + S.sway * tr * 2, H + 20]);
        if (afloat > 0.3) { c.save(); c.translate(tX, tY + tr * 0.1); c.rotate(Math.sin(t * 1.3) * 0.05); c.beginPath(); c.moveTo(-tr * 2.3, -tr * 0.55); c.quadraticCurveTo(0, tr * 1.1, tr * 2.3, -tr * 0.55); c.closePath(); c.fill(); const rw = Math.sin(cam / (cu * 0.09)) * 0.5; c.save(); c.translate(-tr * 0.9, -tr * 0.9); c.rotate(0.9 + rw); line(tr * 0.11, [0, -tr * 0.6, 0, tr * 2.1]); E(0, tr * 2.25, tr * 0.18, tr * 0.4); c.restore(); c.restore(); }
        c.save(); c.translate(tX, tY + (afloat > 0.3 ? tr * 0.25 : 0)); c.rotate(Math.sin(t * 1.3) * 0.03 + S.sway * 0.25); c.scale(tr, tr); trollPup(t, afloat > 0.3 ? 0 : cam / (cu * 0.06), S.big, 0.2 + S.big * 0.8 + (S.hold ? 0.5 : 0)); if (BUDDY && afloat <= 0.3) BUDDY(c, -1.75, 0, 1.1, t, { walk: cam / (cu * 0.06) + 1, wm: clamp(Math.abs(S.vel) / (cu * 0.2), 0, 1), mono: c.fillStyle, eye: '#f4ead2', hop: S.big * Math.abs(Math.sin(t * 7)) * 0.4 }); c.restore(); }

      // ============ front row: the ground, the sea, and the company
      use(S.B[0]);
      { // strings from the top with stars and moons, and a scalloped edge
        const n = P ? 4 : 7; for (let i = 0; i < n; i++) { const x = W * ((i + 0.5) / n + (hash(i * 3.1) - 0.5) * 0.06), len = H * (P ? 0.26 : 0.2) * (0.3 + hash(i * 5.7) * 0.7), a = Math.sin(t * 0.9 + i * 1.7) * 0.06 + S.sway * 0.6, ex = x + Math.sin(a) * len, ey = Math.cos(a) * len, s = cu * 0.04; line(Math.max(1, cu * 0.002), [x, 0, ex, ey]); c.save(); c.translate(ex, ey + s * 0.5); c.rotate(a); c.scale(s, s); if (i % 3 === 1) { E(0, 0, 0.6); hole(null, () => E(0.25, -0.1, 0.5)); } else PUP.star(t + i, 0); c.restore(); }
        c.beginPath(); c.moveTo(-10, -10); const sc = cu * 0.06; for (let x = -sc; x <= W + sc; x += sc) c.arc(x + sc / 2, 0, sc / 2, Math.PI, 0, true); c.lineTo(W + 10, -10); c.closePath(); c.fill();
      }
      // paper waves, three rows sliding against each other, with the ship and the fish between them
      const s0 = seaA - cam, s1 = seaB - cam, wet = s1 > -cu && s0 < W + cu;
      const waves = (row) => { if (!wet) return; const y = GY - cu * 0.03 + row * cu * 0.045, wl = cu * 0.11, sh = Math.sin(t * (0.9 + row * 0.2) + row * 2) * wl * 0.5 - cam * (0.03 * row), a = Math.max(-wl, s0 - wl), b = Math.min(W + wl, s1 + wl); c.beginPath(); c.moveTo(a, H + 10); let x = Math.floor((a - sh) / wl) * wl + sh; c.lineTo(x, y); for (; x <= b; x += wl) { c.quadraticCurveTo(x + wl * 0.5, y - wl * 0.42, x + wl * 0.78, y - wl * 0.05); c.quadraticCurveTo(x + wl * 0.9, y + wl * 0.14, x + wl, y); } c.lineTo(x, H + 10); c.closePath(); c.fill(); hole(row === 1 ? TEAL : BLUE, () => { for (let k = Math.floor((a - sh) / wl) * wl + sh; k <= b; k += wl) E(k + wl * 0.45, y + wl * 0.2, wl * 0.2, wl * 0.045, 0.1); }); };
      waves(0);
      if (wet) {
        const x = X(0.6, 0.62) - cam + (cam - 0.6 * D) * 0.4 + Math.sin(t * 0.3) * cu * 0.03; if (x > -cu * 0.5 && x < W + cu * 0.5) { c.save(); c.translate(x, GY - cu * 0.015 + Math.sin(t * 1.2) * cu * 0.008); c.rotate(Math.sin(t * 1.2 + 1) * 0.045 + S.sway * 0.2); c.scale(cu * 0.11, cu * 0.11); ship(t); c.restore(); }
        for (let i = 0; i < 5; i++) { const f = ((t * 0.32 + i * 0.27 + hash(i)) % 1.6), fx = seaA + (0.12 + i * 0.19) * (seaB - seaA) - cam; if (f < 1 && fx > -cu * 0.3 && fx < W + cu * 0.3) { const a = f * Math.PI, d = i % 2 ? 1 : -1; c.save(); c.translate(fx + d * (f - 0.5) * cu * 0.3, GY + cu * 0.02 - Math.sin(a) * cu * 0.3); c.rotate(d > 0 ? -1.1 + f * 2.2 : Math.PI + 1.1 - f * 2.2); c.scale(cu * 0.05, cu * 0.05 * d); PUP.fish(t + i); c.restore(); if (f < 0.04 && S.on && R() < 0.3) { if (!smp('splash', 0.2, { rate: 0.9 + R() * 0.4, gap: 900 })) note(5 + i, 0.02); } } }
      }
      waves(1);
      // the company that lives on the paper, and the puppets you have added
      for (const o of company) { const x = X(o.q, o.x) - cam; if (x > -cu * 0.4 && x < W + cu * 0.4) puppet(o, x, gy(x + cam) - cu * 0.004, cu * o.s, t); }
      for (let i = S.spawned.length - 1; i >= 0; i--) { const o = S.spawned[i], x = o.wx - cam, age = rt - o.born; if (o.gone) { o.gone += dt; if (o.gone > 0.6) { S.spawned.splice(i, 1); continue; } } if (x < -cu * 0.5 || x > W + cu * 0.5) continue; const rise = age < 0.6 ? back(Math.max(0.01, age / 0.6)) : 1, sink = o.gone ? o.gone / 0.6 : 0; puppet(o, x, mix(H + o.s * 2, o.y, rise) + sink * (H - o.y + o.s * 2), o.s, t); }
      waves(2);
      // the ground itself, with grass and flowers of coloured film
      ink(); c.beginPath(); c.moveTo(-10, H + 10); for (let x = -10; x <= W + 10; x += 10) c.lineTo(x, gy(x + cam)); c.lineTo(W + 10, H + 10); c.closePath(); c.fill();
      { const gs = cu * 0.05; for (let i = Math.floor(cam / gs) - 1; i <= Math.floor((cam + W) / gs) + 1; i++) { const wx = (i + hash(i * 2.1)) * gs, x = wx - cam; if (sea(wx) > 0.05) continue; const y = gy(wx), h = cu * (0.016 + hash(i * 3.3) * 0.03), b = Math.sin(t * 1.5 + i) * h * 0.25 + S.sway * h * 1.5; poly([x - h * 0.2, y + 2, x + b, y - h, x + h * 0.2, y + 2]); if (hash(i * 9.9) < 0.14) { const fh = h * 2.8, near = has ? clamp(1 - Math.hypot(st.px - x, st.py - (y - fh)) / (cu * 0.2), 0, 1) : 0, pr = h * (0.36 + near * 0.3); line(Math.max(1, cu * 0.004), [x, y, x + b * 1.5, y - fh]); film(GELS[((i % 6) + 6) % 6], 0.78); for (let k = 0; k < 5; k++) E(x + b * 1.5 + Math.cos(k * 1.257 + t * 0.3) * pr * 1.4, y - fh + Math.sin(k * 1.257 + t * 0.3) * pr * 1.4, pr); ink(); E(x + b * 1.5, y - fh, h * 0.22); } } }
      // moths that cannot leave the lamp alone: they follow it wherever it goes
      if (!reduce) for (const m of S.moths) { const a = t * m.sp + m.ph, r = cu * (0.07 + 0.03 * Math.sin(t * 1.3 + m.ph * 2)) * m.r; if (m.x == null) { m.x = lx; m.y = ly; } m.x += (lx + Math.cos(a) * r - m.x) * Math.min(1, dt * m.k); m.y += (ly + Math.sin(a * 1.3) * r * 0.8 - m.y) * Math.min(1, dt * m.k); const f = Math.abs(Math.sin(t * 22 + m.ph)), s = cu * 0.008 * m.r; c.save(); c.translate(m.x, m.y); c.rotate(Math.sin(a) * 0.5); poly([0, 0, -s * 1.7, -s * (0.2 + f * 1.5), -s * 1.3, s * 0.6]); poly([0, 0, s * 1.7, -s * (0.2 + f * 1.5), s * 1.3, s * 0.6]); E(0, 0, s * 0.3, s * 0.8); c.restore(); }

      // ============ the paper, lit from behind
      g.save(); g.globalAlpha = GA; g.imageSmoothingEnabled = true;
      const base = paperAt(q), hot = mixc(base, hex('#fff8dc'), 0.8), dark = mixc(base, INK, 0.55 + (1 - S.lz) * 0.6), rad = Math.max(W, H) * (0.6 + S.lz * 0.3);
      const pg = g.createRadialGradient(lx, ly, 0, lx, ly, rad); pg.addColorStop(0, css(hot)); pg.addColorStop(0.28, css(mixc(hot, base, 0.75))); pg.addColorStop(0.6, css(mixc(base, dark, 0.4))); pg.addColorStop(1, css(dark));
      g.fillStyle = pg; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'multiply';
      const put = (b, m) => g.drawImage(b.cv, lx * (1 - m), ly * (1 - m), W * m, H * m);
      g.globalAlpha = GA * 0.6; put(S.B[2], mag[2]); g.globalAlpha = GA * 0.82; put(S.B[1], mag[1]);
      // the child: at the end it steps towards the lamp, and its shadow grows into a giant in the middle of the paper
      { const b = S.big, m0 = mag[0], M = P ? 3.3 : 2.4, m = mix(m0, M, b), fx = mix(lx + (tX - lx) * m0, W * 0.5 + (W * 0.5 - lx) * 0.25, b), fy = mix(ly + (tY - ly) * m0, GY + cu * 0.05 + (GY - ly) * 0.08, b); g.globalAlpha = GA * mix(0.97, 0.72, b); g.drawImage(S.T.cv, fx - tX * m, fy - tY * m, W * m, H * m); }
      g.globalAlpha = GA * 0.97; put(S.B[0], mag[0]);
      g.globalAlpha = GA * 0.55; g.drawImage(S.tex, 0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      // the lamp itself, seen through the paper, and the dust in its light
      const lr = u * 0.2, lg = g.createRadialGradient(lx, ly, 0, lx, ly, lr); lg.addColorStop(0, 'rgba(255,246,214,' + (0.5 + fl * 6).toFixed(3) + ')'); lg.addColorStop(0.3, 'rgba(255,214,140,0.18)'); lg.addColorStop(1, 'rgba(255,200,120,0)'); g.globalAlpha = GA; g.fillStyle = lg; g.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
      if (!reduce) for (const d of S.dust) { d.y -= dt * 0.012 * d.z; d.x += Math.sin(t * 0.5 + d.ph) * dt * 0.006 - (dc / W) * 0.4 * d.z; if (d.y < -0.02) d.y = 1.02; if (d.x < -0.02) d.x += 1.04; if (d.x > 1.02) d.x -= 1.04; const dx = d.x * W - lx, dy = d.y * H - ly, a = clamp(1 - Math.hypot(dx, dy) / (u * 0.55), 0, 1) * 0.5 * (0.6 + 0.4 * Math.sin(t * 2 + d.ph)); if (a > 0.02) { g.globalAlpha = GA * a; g.fillStyle = '#fff3c4'; g.fillRect(d.x * W, d.y * H, 1 + d.z * 1.6, 1 + d.z * 1.6); } }
      g.restore();
      if (FAYC) { FAYC.draw(g, W, H, rt, dt, 'puppet', GA); const e = FAYC.event(); if (e) { if (e === 'pick' || e === 'bye') smp('spin', 0.3, { rate: e === 'bye' ? 0.8 : 1.3 }); else smp('pop', 0.35, { rate: e === 'give' ? 1.5 : e === 'hop' ? 1.8 : 1.1 }); } }

      const s = S.on ? sound() : null; if (s) s.dr.gain.setTargetAtTime((1 - S.lz) * 0.35 + S.big * 0.05, s.ac.currentTime, 0.2);
      if (s && s.tape) { // the music dims a little when the lamp comes close; the beats of the story play backwards on the way back
        s.tape.step(st.sv, dt, GA, 0.55 + S.lz * 0.45 - (S.hold ? 0.3 : 0));
        let k = s.tape.cross('whale', q, 0.46); if (k) s.tape.play('whale', 0.5, { rev: k < 0, gap: 3000 });
        k = s.tape.cross('dragon', q, 0.83); if (k) s.tape.play('dragon', 0.55, { rev: k < 0, gap: 3000 });
        k = s.tape.cross('giant', q, 0.94); if (k) { s.tape.play('kid/laugh', 0.6, { rev: k < 0, gap: 3000 }); s.tape.play('cheer', 0.4, { rev: k < 0, delay: k > 0 ? 0.9 : 0, gap: 3000 }); }
      }
    }
    // the company: where each one stands when the chapter is at q, as a fraction of the screen
    const company = [];
    { const add = (kind, q, x, s, dir) => company.push({ id: company.length + 1, kind, q, x, s, dir: dir || 1, ph: R() * TAU, lean: (R() - 0.5) * 0.6 });
      add('rabbit', 0.0, 0.5, 0.062); add('rabbit', 0.0, 0.62, 0.046, -1); add('deer', 0.0, 0.86, 0.075, -1); add('hedgehog', 0.05, 0.75, 0.055); add('owl', 0.08, 0.85, 0.07); add('fox', 0.12, 0.72, 0.075, -1); add('rabbit', 0.15, 0.6, 0.055); add('rabbit', 0.155, 0.7, 0.04, -1); add('hedgehog', 0.19, 0.8, 0.045, -1);
      add('cat', 0.22, 0.7, 0.07, -1); add('rabbit', 0.25, 0.85, 0.05); add('owl', 0.28, 0.6, 0.065); add('cat', 0.31, 0.8, 0.06); add('fox', 0.34, 0.62, 0.07); add('hedgehog', 0.37, 0.8, 0.05, -1); add('cat', 0.4, 0.6, 0.055, -1);
      add('fox', 0.84, 0.85, 0.075, -1); add('rabbit', 0.87, 0.7, 0.055); add('deer', 0.89, 0.6, 0.075); add('owl', 0.93, 0.62, 0.07); add('hedgehog', 0.95, 0.8, 0.05, -1);
      add('rabbit', 1.0, 0.47, 0.055); add('cat', 1.0, 0.57, 0.065, -1); add('fox', 1.0, 0.69, 0.07, -1); add('deer', 1.0, 0.81, 0.075, -1); add('owl', 1.0, 0.92, 0.065); add('rabbit', 1.0, 0.05, 0.05); add('hedgehog', 1.0, 0.12, 0.05); }

    // a tap: set a puppet off, or put a new one on the stage
    function act(x, y) {
      if (!S.W) return; if (FAYC && FAYC.down(x, y)) return; const cu = S.cu, m = S.mag[0], bx = S.lx + (x - S.lx) / m, by = S.ly + (y - S.ly) / m;
      for (const o of company.concat(S.spawned)) if (o.sx != null && Math.hypot(x - o.sx, y - o.sy) < o.sr && !o.gone) { const st = S.acts[o.id] || (S.acts[o.id] = { a: 0, said: 0 }); st.a = 1; st.spin = 1; smp('spin', 0.35, { rate: 0.9 + R() * 0.3 }); note(o.id | 0, 0.08); note((o.id | 0) + 2, 0.06, 0.09); return; }
      const air = by < S.GY - cu * 0.28, wet = !air && S.sea && S.sea(bx + S.cam) > 0.5, kinds = air ? AIR : GROUND, kind = wet ? 'fish' : kinds[(R() * kinds.length) | 0], s = cu * (air ? 0.045 + R() * 0.03 : wet ? 0.05 : 0.05 + R() * 0.03);
      S.spawned.push({ id: 1000 + ((R() * 1e6) | 0), kind, wx: bx + S.cam, y: air ? by : wet ? S.GY - cu * 0.1 : S.GY - cu * 0.004, s, dir: x > S.lx ? -1 : 1, ph: R() * TAU, lean: (R() - 0.5) * 0.6, born: S.t });
      const live = S.spawned.filter((o) => !o.gone); if (live.length > 26) live[0].gone = 0.001;
      const n = (R() * 8) | 0; smp(wet ? 'splash' : 'pop', 0.4, { rate: 0.85 + R() * 0.4 }); note(n, 0.08); note(n + 2, 0.06, 0.1); note(n + 4, 0.05, 0.2);
    }
    function down(x, y) { S.on = true; S.tap = { x, y, t: S.t }; }
    function up(x, y) { S.sawUp = true; const p = S.tap; S.tap = null; if (S.hold) { S.hold = false; return; } if (p && Math.hypot(x - p.x, y - p.y) < 16) act(p.x, p.y); }
    function dispose() { if (S.snd) { S.snd.stop(); S.snd = null; } }
    return { draw, down, up, dispose };
  }

  (window.BB_CHAPTERS = window.BB_CHAPTERS || {}).shadow = { name: 'The Shadow Theatre', create };
})();
