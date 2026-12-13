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
// 7. opening toward the edges: openOut equal to opening (or unset) changes nothing; set apart, far pieces point outward
const o1 = J(cl); o1.move.points.forEach(p => p.openOut = p.opening);
ok(JSON.stringify(E.build(o1, true).pieces.map(c => c.lean)) === JSON.stringify(mc.pieces.map(c => c.lean)), 'openOut = opening: identical');
const s1 = J(st); s1.move.blend = 'sum'; s1.move.points.forEach(p => p.openOut = p.opening); ok(JSON.stringify(E.build(s1, true).pieces.map(c => c.lean)) === JSON.stringify(mb.pieces.map(c => c.lean)), 'sum: openOut = opening identical');
const o2 = J(cl); o2.move.points.forEach(p => p.openOut = 0.8); const mo2 = E.build(o2, true);
const outward = m => { let s = 0, n = 0; for (const c of m.pieces) { const r = Math.hypot(c.c[0], c.c[1]); if (r > 120 && c.fm > 1e-6) { s += (c.c[0] * c.f[0] + c.c[1] * c.f[1]) / (r * c.fm); n++; } } return s / n; };
ok(outward(mo2) > outward(mc) + 0.3, 'openOut 0.8: far pieces point outward ' + outward(mc).toFixed(2) + ' -> ' + outward(mo2).toFixed(2));
// 8. "2 מערבולות" (Uri's photo): two upright centre pieces, all others lean
const tv = E.build(J(PR.presets.find(p => p.key === 'twovortex').state), true);
const tvs = J(PR.presets.find(p => p.key === 'twovortex').state);
const ups = tvs.move.points.map(p => tv.pieces.reduce((a, b) => Math.hypot(b.c[0] - p.x, b.c[1] - p.y) < Math.hypot(a.c[0] - p.x, a.c[1] - p.y) ? b : a));
ok(ups.every(c => c.fm < 0.05), '2 vortices: centre pieces stand upright ' + ups.map(c => c.fm.toFixed(3)).join(','));
ok(tv.pieces.filter(c => c.fm < 0.3).length <= 6, '2 vortices: almost every other piece leans (' + tv.pieces.filter(c => c.fm < 0.3).length + ' low)');
ok(tv.pieces.length > 300 && tv.pieces.length < 380 && tv.pieces.every(c => c.zApex < 220), '2 vortices: ' + tv.pieces.length + ' pieces, all fit the printer height');
// 9. cut by the piece's lean: square to its axis (tilt = lean angle, facing the lean), upright pieces cut flat
const lc = J(PR.presets.find(p => p.key === 'twovortex').state); Object.assign(lc.piece, { truncate: 0.5, cutOn: true, cutBy: 'lean', cutAngle: 0 });
const ml = E.build(lc, true);
const bad = ml.pieces.filter(c => Math.abs(c.shape.cutTilt - Math.min(75 * Math.PI / 180, Math.atan(c.fm * lc.move.lean))) > 1e-6);
ok(!bad.length, 'cut by lean: tilt = lean angle on every piece');
ok(ml.pieces.filter(c => c.fm < 1e-6).every(c => Math.abs(c.shape.cutTilt) < 1e-4), 'cut by lean: upright centre pieces cut flat');
ok(ml.pieces.every(c => c.fm < 1e-6 || Math.abs(Math.atan2(c.shape.cutDir[1], c.shape.cutDir[0]) - Math.atan2(c.f[1], c.f[0])) < 1e-6), 'cut by lean: faces the lean direction');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
