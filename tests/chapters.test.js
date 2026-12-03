// Smoke test for the stand-alone chapter modules in chapters/.
// Runs each one without a browser against a recording canvas and checks two things:
// it survives a whole pass through the chapter, and it never writes words on screen (CLAUDE.md).
// Run: node --test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const dir = path.join(__dirname, '..', 'chapters');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));

// a canvas context that accepts anything and remembers which methods were called
function recorder(calls) {
  const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, set: () => true });
  return new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : (...a) => { calls.add(String(k)); return any; }),
    set: (t, k, v) => { t[k] = v; return true; },
  });
}

function load(file) {
  const calls = new Set();
  const window = {};
  const document = { createElement: () => ({ width: 0, height: 0, getContext: () => recorder(new Set()) }) };
  const box = vm.createContext({ window, document, Math, console });
  if (file !== 'troll.js' && fs.existsSync(path.join(dir, 'troll.js'))) vm.runInContext(fs.readFileSync(path.join(dir, 'troll.js'), 'utf8'), box); // the shared troll, as in the lab
  vm.runInContext(fs.readFileSync(path.join(dir, file), 'utf8'), box);
  return { mods: window.BB_CHAPTERS || {}, calls, troll: window.BB_TROLL };
}

assert.ok(files.length > 0, 'no chapter modules found');

for (const file of files) {
  const { mods, calls } = load(file);
  for (const [id, mod] of Object.entries(mods)) {
    test(`${file}: ${id} follows the contract`, () => {
      assert.strictEqual(typeof mod.name, 'string');
      assert.strictEqual(typeof mod.create, 'function');
      const ch = mod.create({ seed: 7, reduce: false, audio: () => null, troll: () => {} });
      for (const fn of ['draw', 'down', 'dispose']) assert.strictEqual(typeof ch[fn], 'function', fn);
    });

    for (const [label, W, H] of [['landscape', 1280, 760], ['portrait', 390, 844]]) {
      test(`${file}: ${id} plays through on ${label} without drawing text`, () => {
        const ch = mod.create({ seed: 7, reduce: false, audio: () => null, troll: () => {} });
        const g = recorder(calls);
        let t = 0;
        const step = (q, extra) => { t += 1 / 30; ch.draw(g, Object.assign({ W, H, t, dt: 1 / 30, q, A: 1, px: -9999, py: -9999, sv: 0, tx: 0, ty: 0 }, extra)); };
        for (let i = 0; i <= 600; i++) step(i / 600);                                   // a steady pass, dusk to dawn
        for (let i = 0; i < 400; i++) step(0.5, { px: W * 0.5, py: H * 0.5 });          // hold still: everything comes out
        ch.down(W * 0.5, H * 0.5);                                                       // a tap scares it away again
        for (let i = 0; i < 60; i++) step(0.5, { px: W * (0.1 + (i % 2) * 0.8), py: H * 0.4, sv: 0.6 });
        ch.down(W * 0.4, H * 0.6);                                                       // press and hold, then let go
        for (let i = 0; i < 60; i++) step(0.3, { px: W * 0.4, py: H * 0.6 });
        if (ch.up) ch.up(W * 0.4, H * 0.6);
        for (let i = 0; i < 60; i++) step(0.3 + i / 100, { px: W * 0.4, py: H * 0.6 });
        for (let i = 0; i < 30; i++) step(0.5, { A: i / 30 });                           // cross-fade
        step(0.5, { A: 0 });
        ch.dispose();
        assert.ok(calls.has('fillRect') || calls.has('fill'), 'it should draw something');
        for (const banned of ['fillText', 'strokeText', 'measureText']) assert.ok(!calls.has(banned), `${banned} is not allowed in the story`);
      });
    }

    test(`${file}: ${id} source has no text drawing`, () => {
      assert.doesNotMatch(fs.readFileSync(path.join(dir, file), 'utf8'), /\b(fillText|strokeText)\b/);
    });
  }
}

test('troll.js: every outfit draws without text', () => {
  const { troll } = load('troll.js');
  assert.strictEqual(typeof troll.draw, 'function');
  const calls = new Set(), g = recorder(calls);
  const looks = [{}, { walk: 1, wm: 1, prop: 'lantern', cap: true }, { walk: 0, suit: 'winter', hat: 'knit', scarf: '#f6c333', prop: 'lantern', wave: 1 }, { swim: 0, suit: 'diver', reach: [1.5, -1] }, { swim: 1, dive: true, wave: 1 },
    { hat: 'santa', scarf: true }, { hat: 'party', jump: 1 }, { hat: 'night', yawn: 1 }, { crown: true, hang: true, bl: 0.5 }, { prop: 'pumpkin', noHair: true }];
  for (const o of looks) for (let i = 0; i < 20; i++) troll.draw(g, 100, 100, 30, i / 10, o);
  assert.ok(calls.has('fill'));
  for (const banned of ['fillText', 'strokeText', 'measureText']) assert.ok(!calls.has(banned), 'the troll must not draw text');
});

test('sound.js: the tape turns round when you scroll back, and beats know which way they were passed', () => {
  const window = {}, box = vm.createContext({ window, document: {}, Math, console });
  vm.runInContext(fs.readFileSync(path.join(dir, 'sound.js'), 'utf8'), box);
  const snd = window.BB_SOUND.create(recorder(new Set()), recorder(new Set()), { dir: 'hush', bed: true, sfx: ['owl'] });
  assert.strictEqual(snd.dir(), 1);
  for (let i = 0; i < 10; i++) snd.step(-0.4, 1 / 30, 1, 1);      // scrolling back
  assert.strictEqual(snd.dir(), -1);
  for (let i = 0; i < 10; i++) snd.step(0, 1 / 30, 1, 1);         // at rest: forward again
  assert.strictEqual(snd.dir(), 1);
  assert.strictEqual(snd.play('owl', 0.5), false);                // nothing is loaded here, so the caller falls back to its synth
  assert.strictEqual(snd.cross('x', 0.4, 0.5), 0);
  assert.strictEqual(snd.cross('x', 0.55, 0.5), 1);
  assert.strictEqual(snd.cross('x', 0.45, 0.5), -1);
  snd.stop();
});
