/*
 * Bloody Brilliant · sound for the chapter modules
 * ---------------------------------------------------------------------------
 * Recorded sound for a chapter: one music bed that loops, and a handful of effects, all in
 * assets/audio/<chapter>/. It behaves like the tape in index.html:
 *
 *   - the bed plays forward; scroll back and a reversed copy takes over from the mirrored spot,
 *     faster and higher the harder you scroll, with a little tape whirr
 *   - an effect played while the tape runs backwards is played reversed
 *   - a beat of the story (the dragon passes, the ice breaks) plays forward when you scroll over
 *     it and reversed when you scroll back over it: see cross()
 *
 *   const snd = BB_SOUND.create(ac, out, { dir: 'hush', bed: true, sfx: ['owl', 'poof'] })
 *       (an effect named with a folder, like 'dog/woof', is shared: it comes from assets/audio/dog/)
 *   snd.step(sv, dt, A, tone)   every frame: scroll speed (chapters/s), chapter opacity, and how
 *                               open the bed sounds (0 muffled .. 1 bright)
 *   snd.play(name, vol, o)      an effect; o = { rate, delay, rev }. Returns false while the file
 *                               is not loaded (or failed), so the caller can fall back to a synth
 *   snd.cross(key, q, at)       +1 when q passed `at` going forward since the last call, -1 going back
 *   snd.dir()                   1, or -1 while the tape runs backwards
 *   snd.stop()
 *
 * Files are fetched once, when the sound is first switched on, and decoded with the page's
 * AudioContext. Everything fails soft: a missing file is simply silent.
 */
(function () {
  'use strict';
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  let BASE = 'assets/audio/';
  try { const s = document.currentScript && document.currentScript.src; if (s) BASE = new URL('../assets/audio/', s).href; } catch (e) {}

  function reverse(ac, buf) {
    const nc = buf.numberOfChannels, n = buf.length, r = ac.createBuffer(nc, n, buf.sampleRate);
    for (let ch = 0; ch < nc; ch++) { const a = buf.getChannelData(ch), o = r.getChannelData(ch); for (let i = 0; i < n; i++) o[i] = a[n - 1 - i]; }
    return r;
  }
  const load = (ac, url) => fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((ab) => new Promise((res, rej) => ac.decodeAudioData(ab, res, rej)));

  function create(ac, out, spec) {
    const dir = BASE + spec.dir + '/', bus = ac.createGain(); bus.connect(out);
    const T = { dir: 1, rate: 1, hold: 0 }, bed = { buf: null, rev: null, src: null, sg: null, dir: 0, pos: 0, g: ac.createGain(), lp: ac.createBiquadFilter() };
    const fx = {}, last = {}, seen = {};
    let dead = false, whirr = null;
    bed.g.gain.value = 0.0001; bed.lp.type = 'lowpass'; bed.lp.frequency.value = 18000; bed.lp.Q.value = 0.3; bed.g.connect(bed.lp); bed.lp.connect(bus);
    if (spec.bed && typeof fetch === 'function') load(ac, dir + 'bed.mp3').then((b) => { if (!dead) bed.buf = b; }).catch(() => {});
    if (typeof fetch === 'function') for (const name of spec.sfx || []) { fx[name] = { buf: null, rev: null }; load(ac, (name.indexOf('/') < 0 ? dir : BASE) + name + '.mp3').then((b) => { if (!dead) fx[name].buf = b; }).catch(() => {}); }

    function bedSource(d) {
      const buf = d > 0 ? bed.buf : bed.rev; if (!buf) return;
      const now = ac.currentTime, len = buf.duration, s0 = ac.createBufferSource(), sg = ac.createGain(), pos = ((bed.pos % len) + len) % len;
      s0.buffer = buf; s0.loop = true; s0.playbackRate.value = T.rate;
      sg.gain.setValueAtTime(0.0001, now); sg.gain.exponentialRampToValueAtTime(1, now + 0.08);
      s0.connect(sg); sg.connect(bed.g); s0.start(now, d > 0 ? pos : (len - pos) % len);
      if (bed.src) { const o = bed.src, og = bed.sg; og.gain.cancelScheduledValues(now); og.gain.setTargetAtTime(0.0001, now, 0.03); setTimeout(() => { try { o.stop(); } catch (e) {} o.disconnect(); og.disconnect(); }, 350); }
      bed.src = s0; bed.sg = sg; bed.dir = d;
    }
    function step(sv, dt, A, tone) {
      if (dead) return; const now = ac.currentTime, v = sv || 0;
      // the same switch as the tape in index.html: a moment of scrolling back turns it round, a moment of rest turns it forward again
      if (T.dir > 0) { T.hold = v < -0.05 ? T.hold + dt : 0; if (T.hold > 0.06) { T.dir = -1; T.hold = 0; } }
      else { T.hold = v > -0.012 ? T.hold + dt : 0; if (T.hold > 0.12) { T.dir = 1; T.hold = 0; } }
      T.rate += ((T.dir < 0 ? clamp(0.75 - v * 1.4, 0.75, 2.4) : 1) - T.rate) * Math.min(1, dt * 6);
      if (bed.buf) {
        if (T.dir < 0 && !bed.rev) bed.rev = reverse(ac, bed.buf);
        if (!bed.src) bedSource(T.dir > 0 || !bed.rev ? 1 : -1);
        else if (T.dir !== bed.dir && (T.dir > 0 || bed.rev)) bedSource(T.dir);
        if (bed.src) { bed.src.playbackRate.setTargetAtTime(T.rate, now, 0.04); bed.pos += dt * T.rate * (bed.dir || 1); }
        bed.g.gain.setTargetAtTime(Math.max(0.0001, clamp(A == null ? 1 : A, 0, 1) * (spec.bedVol == null ? 0.55 : spec.bedVol)), now, 0.4);
        bed.lp.frequency.setTargetAtTime(tone == null ? 18000 : 500 * Math.pow(36, clamp(tone, 0, 1)), now, 0.25);
      }
      if (!whirr && T.dir < 0) { const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const ws = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); ws.buffer = nb; ws.loop = true; f.type = 'bandpass'; f.Q.value = 4; g.gain.value = 0; ws.connect(f); f.connect(g); g.connect(bus); ws.start(); whirr = { ws, f, g }; }
      if (whirr) { whirr.g.gain.setTargetAtTime(T.dir < 0 ? 0.035 * Math.min(1, 0.35 - v * 0.8) * clamp(A == null ? 1 : A, 0, 1) : 0, now, 0.06); whirr.f.frequency.setTargetAtTime(500 + T.rate * 900, now, 0.08); }
    }
    function play(name, vol, o) {
      const f = fx[name]; if (dead || !f || !f.buf) return false; o = o || {};
      const ms = typeof performance !== 'undefined' ? performance.now() : 0, gap = o.gap == null ? 90 : o.gap; if (last[name] && ms - last[name] < gap) return true; last[name] = ms;
      const rev = o.rev == null ? T.dir < 0 : !!o.rev; if (rev && !f.rev) f.rev = reverse(ac, f.buf);
      const s = ac.createBufferSource(), g = ac.createGain(), t0 = ac.currentTime + (o.delay || 0);
      s.buffer = rev ? f.rev : f.buf; s.playbackRate.value = o.rate || 1; g.gain.value = vol == null ? 0.5 : vol; s.connect(g); g.connect(bus); s.start(t0);
      s.onended = () => { try { s.disconnect(); g.disconnect(); } catch (e) {} };
      return true;
    }
    function cross(key, q, at) { const p = seen[key]; seen[key] = q; if (p == null || Math.abs(q - p) > 0.2) return 0; return p < at && q >= at ? 1 : p >= at && q < at ? -1 : 0; }
    function stop() { dead = true; try { if (bed.src) bed.src.stop(); if (whirr) whirr.ws.stop(); bus.disconnect(); } catch (e) {} }
    return { step, play, cross, dir: () => T.dir, stop };
  }

  window.BB_SOUND = { create };
})();
