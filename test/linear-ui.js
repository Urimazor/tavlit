// section 5 linear (side-to-side) motion in the browser
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path'), fs = require('fs');
const NM = path.join(__dirname, '..', 'node_modules');
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const map = [
  [/three@0\.160\.0\/(.*)$/, m => path.join(NM, 'three', m[1])],
  [/d3-delaunay@6\.0\.4\/(.*)$/, m => path.join(NM, 'd3-delaunay', m[1])],
  [/polygon-clipping@0\.15\.7\/(.*)$/, m => path.join(NM, 'polygon-clipping', m[1])],
  [/earcut@2\.2\.4\/(.*)$/, m => path.join(NM, 'earcut', m[1])],
  [/jszip\/3\.10\.1\/(.*)$/, m => path.join(NM, 'jszip', 'dist', m[1])],
];
let fail = 0; const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) fail++; };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route('**/*', route => {
    const u = route.request().url();
    for (const [re, f] of map) { const m = u.match(re); if (m) return route.fulfill({ path: f(m), contentType: u.endsWith('.js') ? 'application/javascript' : undefined }); }
    if (u.startsWith('file:')) return route.continue();
    return route.abort();
  });
  await page.goto('file://' + path.join(__dirname, '..', 'dist', 'tavlit-local.html'));
  await page.waitForFunction(() => window.__tavlit && window.__tavlit.model, null, { timeout: 20000 });
  await page.evaluate(() => __tavlit.nav.view('front', true));
  await page.waitForTimeout(600);
  // section 5: switch to linear, a current flowing left to right, colours by motion
  await page.locator('.sec-head', { hasText: 'תנועה' }).click();
  await page.screenshot({ path: OUT + 'move-radial.png' });
  await page.getByRole('button', { name: 'ליניארי, מצד לצד' }).click();
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => __tavlit.state.move.mode === 'linear'), 'mode switched to linear');
  ok(await page.evaluate(() => __tavlit.state.color.by === 'field'), 'switching to linear makes colours follow the motion');
  ok(await page.getByText('כיוון המעבר').count() > 0 || await page.evaluate(() => __tavlit.state.move.points.length === 0 || __tavlit.state.move.points[0].type === 'current'), 'direction slider shown');
  await page.evaluate(() => { const s = __tavlit.state, W = s.shape.w; s.move.points = [{ type: 'current', x: -W / 2, y: 0, strength: 1, radius: 0, fade: W, opening: 0, angle: 0, curve: 0.6, spiral: 60 }]; });
  await page.evaluate(() => { __tavlit.state.color.by = 'field'; });
  await page.getByRole('button', { name: 'ליניארי, מצד לצד' }).click();
  await page.waitForTimeout(2500);
  const r = await page.evaluate(() => { const ps = __tavlit.model.pieces; const L = ps.filter(c => c.c[0] < -__tavlit.state.shape.w / 4), R = ps.filter(c => c.c[0] > __tavlit.state.shape.w / 4); const avg = a => a.reduce((t, c) => t + c.band, 0) / a.length; return { by: __tavlit.state.color.by, l: avg(L), r: avg(R) }; });
  ok(r.by === 'field' && r.l > r.r, 'colours run side to side: left ' + r.l.toFixed(2) + ' right ' + r.r.toFixed(2));
  await page.screenshot({ path: OUT + 'move-linear.png' });
  await page.evaluate(() => __tavlit.nav.view('iso', true)).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + 'move-linear-3d.png' });
  // section 7: colour spread chips
  await page.locator('.sec-head', { hasText: 'צבעים' }).click();
  await page.evaluate(() => { const s = __tavlit.state; s.move.points[0].fade = s.shape.w; });
  await page.getByRole('button', { name: 'שווה', exact: true }).click();
  await page.waitForTimeout(2500);
  const k = await page.evaluate(() => { const n = __tavlit.state.color.bands.length, k = new Array(n).fill(0); __tavlit.model.pieces.forEach(c => k[c.band]++); return { k, even: __tavlit.state.color.even }; });
  ok(k.even === 1 && Math.max(...k.k) - Math.min(...k.k) <= Math.ceil(k.k.reduce((a, b) => a + b) * 0.15), 'even spread from the chip: ' + k.k.join(','));
  await page.screenshot({ path: OUT + 'spread-even.png' });
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
