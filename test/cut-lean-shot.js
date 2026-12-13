const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'); const path = require('path');
const NM = '/home/user/tavlit/node_modules';
const map = [[/three@0\.160\.0\/(.*)$/, m => path.join(NM, 'three', m[1])], [/d3-delaunay@6\.0\.4\/(.*)$/, m => path.join(NM, 'd3-delaunay', m[1])], [/polygon-clipping@0\.15\.7\/(.*)$/, m => path.join(NM, 'polygon-clipping', m[1])], [/earcut@2\.2\.4\/(.*)$/, m => path.join(NM, 'earcut', m[1])], [/jszip\/3\.10\.1\/(.*)$/, m => path.join(NM, 'jszip', 'dist', m[1])]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route('**/*', r => { const u = r.request().url(); for (const [re, f] of map) { const m = u.match(re); if (m) return r.fulfill({ path: f(m), contentType: 'application/javascript' }); } return u.startsWith('file:') ? r.continue() : r.abort(); });
  await page.goto('file:///home/user/tavlit/dist/tavlit-local.html');
  await page.waitForFunction(() => window.__tavlit && window.__tavlit.model, null, { timeout: 20000 });
  for (const [name, pc] of [['flat', { truncate: 0.55, cutOn: false }], ['lean', { truncate: 0.55, cutOn: true, cutBy: 'lean', cutAngle: 0 }]]) {
    await page.evaluate(pc => { const s = JSON.parse(JSON.stringify(WallPresets.presets.find(p => p.key === 'twovortex').state)); Object.assign(s.piece, pc); s.shape.w = 700; s.shape.h = 500; s.move.points[0].x = -242; s.move.points[1].x = 208; __tavlit.setState(s); }, pc);
    await page.waitForTimeout(6000);
    await page.evaluate(() => __tavlit.nav.view('iso', true)); await page.waitForTimeout(1500);
    await page.screenshot({ path: '/tmp/shots/cut-' + name + '.png', clip: { x: 0, y: 100, width: 1080, height: 720 } });
  }
  await page.locator('.sec-head').nth(3).click(); await page.waitForTimeout(500);
  await page.locator('#panel').screenshot({ path: '/tmp/shots/cut-panel.png' });
  console.log('errors', errs);
  await b.close();
})();
