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
  vm.runInNewContext(fs.readFileSync(path.join(dir, file), 'utf8'), { window, document, Math, console });
  return { mods: window.BB_CHAPTERS || {}, calls };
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
