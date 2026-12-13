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
  // section 5: clean flow chip, its sliders, flip direction button, and the preset from the menu
  await page.locator('.sec-head', { hasText: 'תנועה' }).click();
  ok(await page.evaluate(() => __tavlit.state.move.blend !== 'clean'), 'default blend is simple sum');
  await page.getByRole('button', { name: 'זרימה נקייה' }).click();
  await page.waitForTimeout(1500);
  ok(await page.evaluate(() => __tavlit.state.move.blend === 'clean'), 'clean flow chosen');
  for (const t of ['אחידות ההטיה', 'חדות הגבול בין מערבולות', 'מרכז שקט']) ok(await page.getByText(t).count() > 0, 'slider ' + t);
  const s0 = await page.evaluate(() => __tavlit.state.move.points[0].strength);
  await page.getByRole('button', { name: /^סיבוב:/ }).click();
  ok(await page.evaluate(s0 => __tavlit.state.move.points[0].strength === -s0, s0), 'flip turns the vortex the other way');
  const idx = await page.evaluate(() => WallPresets.presets.findIndex(p => p.key === 'vortices'));
  const sel = page.locator('select').filter({ has: page.locator('option', { hasText: 'מערבולות (זרימה נקייה)' }) });
  const val = await sel.locator('option', { hasText: 'מערבולות (זרימה נקייה)' }).getAttribute('value');
  await sel.selectOption(val);
  await page.waitForTimeout(5000);
  ok(await page.evaluate(() => __tavlit.state.move.blend === 'clean' && __tavlit.state.move.points.length === 4 && __tavlit.model.pieces.length > 300), 'preset loads from the menu (index ' + idx + ')');
  ok(!errors.length, 'no page errors ' + errors.join(' | '));
  await browser.close();
  console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})();
