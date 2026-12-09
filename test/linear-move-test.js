// section 5 "תנועה": radial vs linear (side-to-side) influence. Linear: the weight depends only on the distance
// along the point's direction, so pieces on a line across it share lean, curve, spiral and colour band.
globalThis.d3 = require('d3-delaunay'); globalThis.polygonClipping = require('polygon-clipping'); globalThis.earcut = require('earcut');
require('../src/engine.js');
const E = globalThis.WallEngine;
const st = {
  shape: { type: 'rect', w: 300, h: 200, rim: 6 }, tess: { type: 'square', size: 25, relax: 0, seed: 1, minFrac: 0.35 },
  surface: { type: 'dome', minH: 12, depth: 0, freq: 2, angle: 0, seed: 1 },
  move: { lean: 0.8, pull: 0, points: [{ type: 'current', x: -150, y: 0, strength: 1, radius: 0, fade: 300, angle: 0, curve: 0.8, spiral: 90 }] },
  frame: { t: 3, rib: 2.4, clr: 0.07, gap: 0.4 }, piece: { curve: 0, twist: 0, spiral: 0, profile: 1, layers: 8 },
  color: { by: 'field', bands: ['#111111', '#555555', '#999999', '#dddddd'], angle: 0, seed: 1 },
  print: { bedW: 250, bedH: 210, bedZ: 220, margin: 5, spacing: 3, overhang: 45 }
};
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const J = o => JSON.parse(JSON.stringify(o));
// 1. old designs (no mode) build exactly as before = radial
const a = E.build(J(st)), r = J(st); r.move.mode = 'radial'; const b = E.build(r);
ok(JSON.stringify(a.pieces.map(c => [c.band, c.lean])) === JSON.stringify(b.pieces.map(c => [c.band, c.lean])), 'no mode == radial');
// 2. linear: same x -> same field, band, curve, spiral; bands rise left to right
const l = J(st); l.move.mode = 'linear'; const m = E.build(l);
const cols = new Map();
for (const c of m.pieces) { const k = Math.round(c.c[0]); if (!cols.has(k)) cols.set(k, []); cols.get(k).push(c); }
let same = true;
for (const g of cols.values()) for (const c of g) if (c.band !== g[0].band || Math.abs(c.fm - g[0].fm) > 1e-9 || Math.abs(c.shape.curve - g[0].shape.curve) > 1e-9 || Math.abs(c.shape.spiral - g[0].shape.spiral) > 1e-9) same = false;
ok(same, 'linear: a column across the direction is uniform');
const xs = [...cols.keys()].sort((p, q) => p - q), bands = xs.map(x => cols.get(x)[0].band);
ok(bands.every((v, i) => !i || v <= bands[i - 1]) && bands[0] !== bands[bands.length - 1], 'linear: colour bands step from one side to the other ' + bands.join(''));
// radial gives a different picture for the same point
ok(JSON.stringify(a.pieces.map(c => c.band)) !== JSON.stringify(m.pieces.map(c => c.band)), 'linear differs from radial');
// 3. direction turns the transition: 90 deg -> uniform along rows
const v = J(l); v.move.points[0] = Object.assign(v.move.points[0], { x: 0, y: -100, angle: 90, fade: 200 }); const mv = E.build(v);
const rows = new Map(); for (const c of mv.pieces) { const k = Math.round(c.c[1]); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(c.band); }
ok([...rows.values()].every(g => g.every(x => x === g[0])) && new Set([...rows.values()].map(g => g[0])).size > 1, 'linear 90°: bands change bottom to top');
// 4. vortex in linear mode still swirls, weighted side to side
const w = J(l); w.move.points = [{ type: 'vortex', x: -150, y: 0, strength: 1, radius: 50, fade: 200, opening: 0, angle: 0 }]; const mw = E.build(w);
ok(mw.pieces.some(c => c.fm > 0.1) && mw.pieces.filter(c => c.c[0] > 110).every(c => c.fm < 1e-9), 'linear vortex: fades out past radius+fade');
// 5. colour spread: even = 1 gives each colour about the same number of pieces; ends > 0 grows the outer ones
const cnt = o => { const k = new Array(4).fill(0); E.build(o).pieces.forEach(c => k[c.band]++); return k; };
const e0 = J(l); e0.tess.type = 'voronoi'; e0.tess.size = 22; e0.move.points[0].fade = 300;
const k0 = cnt(e0), e1 = J(e0); e1.color.even = 1; const k1 = cnt(e1), e2 = J(e1); e2.color.ends = 0.6; const k2 = cnt(e2), e3 = J(e1); e3.color.ends = -0.6; const k3 = cnt(e3);
console.log('   counts by value', k0.join(','), ' even', k1.join(','), ' ends', k2.join(','), ' middle', k3.join(','));
const spread = k => Math.max(...k) - Math.min(...k);
ok(spread(k1) < spread(k0) && spread(k1) <= Math.ceil(k1.reduce((a, b) => a + b) * 0.12), 'even spread: bands about equal');
ok(k2[0] + k2[3] > k1[0] + k1[3] && k3[1] + k3[2] > k1[1] + k1[2], 'ends / middle grow the right bands');
const z = J(e0); z.color.even = 0; z.color.ends = 0; ok(cnt(z).join() === k0.join(), 'even 0 / ends 0 == as before');
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
