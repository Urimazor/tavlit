// section 5 "חיבור בין הנקודות": simple sum (as before) vs clean flow. Clean flow keeps every vortex visible,
// leans all pieces by the same amount (move.even = 1) except the calm cores, and turns smoothly between vortices.
globalThis.d3 = require('d3-delaunay'); globalThis.polygonClipping = require('polygon-clipping'); globalThis.earcut = require('earcut');
require('../src/engine.js'); require('../src/presets.js');
const E = globalThis.WallEngine, PR = globalThis.WallPresets;
const J = o => JSON.parse(JSON.stringify(o));
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const st = J(PR.presets.find(p => p.key === 'vortices').state);
st.shape.w = 360; st.shape.h = 280; st.frame.hang.on = false; st.move.core = 26;
st.move.points = [
  { type: 'vortex', x: -80, y: 0, strength: 1, radius: 40, fade: 160, opening: 0, angle: 0 },
  { type: 'vortex', x: 80, y: 0, strength: 1, radius: 40, fade: 160, opening: 0, angle: 0 }
];
// 1. a design without blend builds exactly as with 'sum'
const a = J(st); delete a.move.blend; const b = J(st); b.move.blend = 'sum';
const ma = E.build(a, true), mb = E.build(b, true);
ok(JSON.stringify(ma.pieces.map(c => [c.band, c.lean])) === JSON.stringify(mb.pieces.map(c => [c.band, c.lean])), 'no blend == sum');
const cl = J(st); cl.move.blend = 'clean'; const mc = E.build(cl, true);
const fm = m => m.pieces.map(c => c.fm);
// 2. clean: lean is even away from the cores and the still point between the vortices
const far = mc.pieces.filter(c => Math.min(Math.hypot(c.c[0] + 80, c.c[1]), Math.hypot(c.c[0] - 80, c.c[1])) > 30 && Math.hypot(c.c[0], c.c[1]) > 40 && Math.hypot(c.c[0], c.c[1]) < 150);
const spread = arr => { const s = arr.map(c => c.fm); return Math.max(...s) - Math.min(...s); };
ok(spread(far) < 0.05, 'clean: even lean outside the cores, spread ' + spread(far).toFixed(3));
const farSum = mb.pieces.filter(c => far.some(f => f.c[0] === c.c[0] && f.c[1] === c.c[1]));
ok(spread(farSum) > spread(far), 'sum is less even: ' + spread(farSum).toFixed(3));
// 3. calm core: the piece nearest each centre stands almost upright
for (const x of [-80, 80]) { const c = mc.pieces.reduce((p, q) => Math.hypot(q.c[0] - x, q.c[1]) < Math.hypot(p.c[0] - x, p.c[1]) ? q : p); ok(c.fm < 0.6 * Math.max(...fm(mc)), 'calm core at x=' + x + ': ' + c.fm.toFixed(2)); }
// 4. each vortex turns its own pieces round it: near a centre the lean is tangential
let tang = 0, n = 0;
for (const c of mc.pieces) for (const x of [-80, 80]) {
  const dx = c.c[0] - x, dy = c.c[1], r = Math.hypot(dx, dy);
  if (r > 20 && r < 45 && c.fm > 1e-6) { n++; tang += Math.abs((dx * c.f[0] + dy * c.f[1]) / (r * c.fm)) < 0.35 ? 1 : 0; }
}
ok(n > 6 && tang / n > 0.9, 'clean: pieces round each centre lean along the circle ' + tang + '/' + n);
// 5. sharp and even change the result; colour by motion follows closeness to the points
const s2 = J(cl); s2.move.sharp = 1; ok(JSON.stringify(E.build(s2, true).pieces.map(c => c.lean)) !== JSON.stringify(mc.pieces.map(c => c.lean)), 'sharp changes the flow');
const e0 = J(cl); e0.move.even = 0; const me0 = E.build(e0, true); ok(spread(me0.pieces) > spread(far) + 0.1, 'even = 0: lean fades with the points');
const cf = J(cl); cf.color.by = 'field'; const mcf = E.build(cf, true); ok(new Set(mcf.pieces.map(c => c.band)).size > 1, 'clean: colour by motion still gives several colours');
// 6. the preset builds without errors
const pm = E.build(J(PR.presets.find(p => p.key === 'vortices').state), true);
ok(pm.pieces.length > 300 && !pm.warnings.some(w => w.kind === 'error'), 'vortices preset builds: ' + pm.pieces.length + ' pieces');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
