// screenshots of the "vortices" preset (clean flow) and the same points with simple sum, front + plan
// env: OUT (dir), MOVE (json merged into state.move), BLEND (sum|clean)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const path = require('path');
const NM = path.join(__dirname, '..', 'node_modules');
const OUT = (process.env.OUT || require('os').tmpdir()) + '/';
const map = [
  [/three@0\.160\.0\/(.*)$/, m => path.join(NM, 'three', m[1])],
  [/d3-delaunay@6\.0\.4\/(.*)$/, m => path.join(NM, 'd3-delaunay', m[1])],
  [/polygon-clipping@0\.15\.7\/(.*)$/, m => path.join(NM, 'polygon-clipping', m[1])],
  [/earcut@2\.2\.4\/(.*)$/, m => path.join(NM, 'earcut', m[1])],
  [/jszip\/3\.10\.1\/(.*)$/, m => path.join(NM, 'jszip', 'dist', m[1])],
];
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: +(process.env.DSF || 1) })).newPage();
  page.on('pageerror', e => console.log('PAGEERROR', e.message));
  await page.route('**/*', route => {
    const u = route.request().url();
    for (const [re, f] of map) { const m = u.match(re); if (m) return route.fulfill({ path: f(m), contentType: u.endsWith('.js') ? 'application/javascript' : undefined }); }
    if (u.startsWith('file:')) return route.continue();
    return route.abort();
  });
  await page.goto('file://' + path.join(__dirname, '..', 'dist', 'tavlit-local.html'));
  await page.waitForFunction(() => window.__tavlit && window.__tavlit.model, null, { timeout: 20000 });
  for (const blend of (process.env.BLEND || 'sum,clean').split(',')) {
    await page.evaluate(([blend, mv]) => {
      const s = JSON.parse(JSON.stringify(WallPresets.presets.find(p => p.key === 'vortices').state));
      Object.assign(s.move, mv, { blend });
      __tavlit.setState(s);
    }, [blend, JSON.parse(process.env.MOVE || '{}')]);
    await page.waitForFunction(() => window.__tavlit.model && !document.querySelector('.busy:not([hidden])'), null, { timeout: 60000 }).catch(() => {});
    await page.waitForTimeout(4000);
    await page.evaluate(v => __tavlit.nav.view(v, true), process.env.VIEW || 'front');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: OUT + 'vortex-' + blend + '.png' });
    await page.locator('.sec-head', { hasText: 'תנועה' }).click();
    await page.waitForTimeout(500);
    await page.locator('#plan').screenshot({ path: OUT + 'plan-' + blend + '.png' });
    await page.locator('.sec-head', { hasText: 'תנועה' }).click();
  }
  await browser.close();
})();
