// Builds assets/prism.webp, the sprite atlas for chapter IX (Prism), straight from the four
// source drawings in assets/prism/. Each figure is cut out of its SVG by element path (or CSS
// selector), rendered at its own scale in headless Chromium and shelf-packed into one WebP.
// It also rewrites the PR_ATLAS table that index.html embeds (between its two PR_ATLAS marker comments).
//
//   node tools/prism-atlas.cjs            (needs Playwright with Chromium; nothing else)
//
// Paths are dotted child indexes counted from the <svg> element: "2.2.0" = svg > 3rd child > 3rd
// child > 1st child. "css:..." picks by selector and "all" means every shape in the drawing.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'assets', 'prism');
const OUT = path.join(__dirname, '..', 'assets', 'prism.webp');
const SRC = { pg: 'pegasus-village.svg', dr: 'dragon.svg', pd: 'doodles.svg', cs: 'castle.svg' };
const AW = 2560, GAP = 4, PAD = 2, QUALITY = 0.86; // atlas width, gap and transparent margin in px, WebP quality

// [id, drawing, include[], exclude[], px per drawing unit]
const ITEMS = [
  // the winged horses (one group each in pegasus-village.svg)
  ['peg0', 'pg', ['2.2.0'], [], 0.46], ['peg1', 'pg', ['2.2.1'], [], 0.46], ['peg2', 'pg', ['2.2.2'], [], 0.46],
  ['peg3', 'pg', ['2.2.3'], [], 0.46], ['peg4', 'pg', ['2.2.4'], [], 0.46], ['peg5', 'pg', ['2.2.5'], [], 0.46],
  // the landscape and sky of the same drawing
  ['rainbow', 'pg', ['2.0.0'], [], 0.45], ['village', 'pg', ['2.0.5'], [], 0.42], ['tower', 'pg', ['2.0.1'], [], 0.5],
  ['hillA', 'pg', ['2.0.3'], [], 0.3], ['hillB', 'pg', ['2.0.4'], [], 0.4], ['hillC', 'pg', ['2.0.6'], [], 0.3],
  ['cloudPair', 'pg', ['2.0.2'], [], 0.5], ['cloudHappy', 'pg', ['2.0.7'], [], 0.5], ['cloudSleepy', 'pg', ['2.0.9'], [], 0.5], ['cloudSmile', 'pg', ['2.0.10'], [], 0.5],
  ['balloon', 'pg', ['2.0.8'], [], 0.9],
  // the sleeping dragon: body and head apart so the head can wake; the brushed rainbow and its clouds keep their places in the artwork
  ['dragonBody', 'dr', ['2.8'], ['2.8.5'], 0.32], ['dragonHead', 'dr', ['2.8.5'], [], 0.32],
  ['dragonRainbow', 'dr', ['2.1', '2.3', '2.4', '2.5', '2.6', '2.7'], [], 0.26],
  ['dcloudA', 'dr', ['2.0'], [], 0.4], ['dcloudB', 'dr', ['2.11', '2.12'], [], 0.4], ['dcloudFace', 'dr', ['2.13'], [], 0.4], ['dcloudC', 'dr', ['2.15'], [], 0.4], ['dcloudD', 'dr', ['2.16'], [], 0.4],
  // the doodle sheet: one of each drawing
  ['moon', 'pd', ['2.1'], [], 0.45], ['planet', 'pd', ['2.0.13'], [], 0.45], ['astro', 'pd', ['2.0.21'], [], 0.5],
  ['wand', 'pd', ['2.0.16'], [], 0.5], ['shoot', 'pd', ['2.0.6'], [], 0.45], ['unicorn', 'pd', ['2.0.7'], [], 0.4],
  ['flower', 'pd', ['2.0.4'], [], 0.5], ['bookOpen', 'pd', ['2.0.9'], [], 0.45], ['bookTeal', 'pd', ['2.0.64'], [], 0.45], ['bookPink', 'pd', ['2.0.22'], [], 0.5],
  ['crayon', 'pd', ['2.0.12'], [], 0.5], ['sunface', 'pd', ['2.0.11'], [], 0.5], ['raincloud', 'pd', ['2.0.10'], [], 0.5],
  ['star', 'pd', ['2.0.39'], [], 0.6],
  // the flat castle: its two flags are cut free so they can wave; no ground, no backdrop
  ['castle', 'cs', ['all'], ['css:polygon.st14', 'css:path.st26', 'css:path.st4', 'css:polygon[points^="268.19 40.21"]', 'css:polygon[points^="426.93 152.83"]'], 2.2],
  ['flagL', 'cs', ['css:polygon[points^="268.19 40.21"]'], [], 4], ['flagR', 'cs', ['css:polygon[points^="426.93 152.83"]'], [], 4],
];

(async () => {
  const svgs = {}; for (const k of Object.keys(SRC)) svgs[k] = fs.readFileSync(path.join(DIR, SRC[k]), 'utf8').replace(/<\?xml[^>]*\?>/, '');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 400, height: 400 } });
  await p.setContent('<body style="margin:0"></body>');
  const res = await p.evaluate(async ({ items, svgs, AW, GAP, PAD, QUALITY }) => {
    const SHAPES = 'path,polygon,rect,ellipse,circle,polyline,line';
    const live = {}; // each drawing laid out once at 1 px per unit, so bounding boxes come back in drawing units
    for (const k in svgs) {
      const host = document.createElement('div'); host.innerHTML = svgs[k]; const svg = host.querySelector('svg'), vb = svg.viewBox.baseVal;
      svg.setAttribute('width', vb.width); svg.setAttribute('height', vb.height); host.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden'; document.body.appendChild(host); live[k] = svg;
    }
    const leaves = (el) => (el.matches && el.matches(SHAPES) ? [el] : [...el.querySelectorAll(SHAPES)]);
    const pick = (svg, spec) => {
      if (spec === 'all') return leaves(svg);
      if (spec.startsWith('css:')) return [...svg.querySelectorAll(spec.slice(4))].flatMap(leaves);
      let el = svg; for (const i of spec.split('.')) el = el.children[+i]; return leaves(el);
    };
    const cuts = [];
    for (const [id, key, inc, exc, sc] of items) {
      const svg = live[key], keep = new Set(inc.flatMap((s) => pick(svg, s)));
      for (const s of exc) for (const e of pick(svg, s)) keep.delete(e);
      if (!keep.size) throw new Error('empty cut: ' + id);
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const e of keep) { const r = e.getBoundingClientRect(); if (!r.width && !r.height) { keep.delete(e); continue; } /* not drawn (display:none, empty path) */ x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }
      const pu = PAD / sc, sx = x0 - pu, sy = y0 - pu, sw = x1 - x0 + 2 * pu, sh = y1 - y0 + 2 * pu, w = Math.ceil(sw * sc), h = Math.ceil(sh * sc);
      // a trimmed copy of the drawing that holds only the chosen shapes (groups keep their classes and order)
      const copy = svg.cloneNode(true), all = [...svg.querySelectorAll(SHAPES)], cl = [...copy.querySelectorAll(SHAPES)];
      all.forEach((e, i) => { if (!keep.has(e)) cl[i].remove(); });
      copy.setAttribute('viewBox', [sx, sy, sw, sh].join(' ')); copy.setAttribute('width', w); copy.setAttribute('height', h);
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)); await img.decode();
      cuts.push({ id, img, w, h, sx, sy, sw, sh, sc });
    }
    // shelf packing, tallest first
    const order = [...cuts].sort((a, b) => b.h - a.h); let x = 0, y = 0, rowH = 0;
    for (const c of order) { if (x + c.w > AW) { x = 0; y += rowH + GAP; rowH = 0; } c.x = x; c.y = y; x += c.w + GAP; rowH = Math.max(rowH, c.h); }
    const AH = Math.ceil((y + rowH) / 4) * 4, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d');
    for (const c of cuts) g.drawImage(c.img, c.x, c.y, c.w, c.h);
    const url = cv.toDataURL('image/webp', QUALITY);
    return { AW, AH, url, table: cuts.map((c) => ({ id: c.id, r: [c.x, c.y, c.w, c.h], s: [+c.sx.toFixed(1), +c.sy.toFixed(1), +c.sw.toFixed(1), +c.sh.toFixed(1)], k: c.sc })) };
  }, { items: ITEMS, svgs, AW, GAP, PAD, QUALITY });
  fs.writeFileSync(OUT, Buffer.from(res.url.split(',')[1], 'base64'));
  const table = res.table.map((t) => `    ${t.id}: { r: [${t.r.join(', ')}], s: [${t.s.join(', ')}], k: ${t.k} },`).join('\n');
  const block = `    // atlas ${res.AW} x ${res.AH}: r = rect in the atlas (px), s = the figure's box in its drawing (drawing units), k = px per drawing unit\n    const PR_ATLAS = {\n${table}\n    };\n`;
  const HTML = path.join(__dirname, '..', 'index.html'), html = fs.readFileSync(HTML, 'utf8'), a = html.indexOf('    // PR_ATLAS: '), z = html.indexOf('    // end PR_ATLAS');
  if (a < 0 || z < 0) throw new Error('index.html has no PR_ATLAS markers');
  fs.writeFileSync(HTML, html.slice(0, html.indexOf('\n', a) + 1) + block + html.slice(z));
  console.log(`assets/prism.webp  ${res.AW} x ${res.AH}  ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB  ${res.table.length} figures\nindex.html: PR_ATLAS rewritten`);
  await b.close();
})();
