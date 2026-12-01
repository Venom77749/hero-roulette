// Layout snapshot via Playwright (needs playwright installed): node tools/snapshot.cjs <phone|desktop|tablet|small> <night|boss|boon|over|camp|codex>
// fast layout snapshot: programmatic setup, then screenshot
const { chromium } = require('playwright');
const OUT = process.env.OUT || 'shots'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const mode = process.argv[2] || 'phone';
  const sizes = { phone: [390, 844, 2, true], desktop: [1366, 768, 1, false], tablet: [1024, 768, 1, true], small: [360, 640, 2, true] };
  const [w, h, dpr, touch] = sizes[mode];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: touch, hasTouch: touch, locale: process.argv[4] || 'ru-RU' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}\n${e.stack}`));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('hero_roulette_save_v1', JSON.stringify({ v: 1, stamp: 1, embers: 140, upgrades: { unlockRogue: 1, luck: 3 }, codex: ['h_runeblade', 'h_paladin'], best: 7, runs: 3, tutorial: true, daily: '', sound: true, music: true, secret: false, totalKills: 0 })); } catch (e) {} });
  await page.goto('' + (process.env.URL || 'http://127.0.0.1:5173/') + '', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  const scenario = process.argv[3] || 'night';
  await page.evaluate((scenario) => {
    const sc = window.__game.scene.getScene('game');
    if (scenario === 'camp') { sc.openCamp(() => sc.showMenu()); return; }
    if (scenario === 'codex') { sc.modals.camp(() => {}, 'codex'); return; }
    sc.startRun();
    const r = sc.run;
    r.gold = 500;
    const defs = ['warrior', 'archer', 'mage', 'priest', 'h_runeblade', 'h_sniper', 'l_archangel', 'warrior'];
    defs.forEach((d, i) => { const u = r.makeUnit(d, i % 6, 1 + (i % 3)); r.addToBench(u); });
    for (let i = 0; i < 5; i++) { const a = i * 1.25; r.placeFromBench(r.bench.findIndex(Boolean), Math.cos(a) * 130, Math.sin(a) * 110); }
    r.night = 5;
    if (scenario === 'night' || scenario === 'boss') { r.phaseT = 99; }
    if (scenario === 'boon') { r.phaseT = 99; }
    if (scenario === 'over') { r.kills = 321; r.night = 9; r.newDiscoveries.push('h_runeblade'); r.world.fire.hp = 0; }
  }, scenario);
  if (scenario === 'night' || scenario === 'boss' || scenario === 'boon') {
    await page.waitForFunction(() => window.__game.scene.getScene('game').run.phase === 'night', null, { timeout: 30000 });
    await page.waitForTimeout(scenario === 'boss' ? 9000 : 8000);
    if (scenario === 'boon') {
      await page.evaluate(() => { const sc = window.__game.scene.getScene('game'); const kill = () => { if (!sc.run || sc.run.phase !== 'night') return; for (const e of sc.run.world.enemies) e.dead = true; sc.run.wave.budget = 0; sc.run.wave.bossSpawned = true; sc.run.phaseT = Math.max(sc.run.phaseT, 9); setTimeout(kill, 100); }; kill(); });
      await page.waitForFunction(() => window.__game.scene.getScene('game').modals.kind === 'boon', null, { timeout: 40000 });
      await page.waitForTimeout(800);
    }
  } else if (scenario === 'over') { await page.waitForFunction(() => window.__game.scene.getScene('game').modals.kind === 'results', null, { timeout: 30000 }); await page.waitForTimeout(2500); }
  else await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/q_${mode}_${scenario}.png` });
  console.log('fps', await page.evaluate(() => window.__game.loop.actualFps.toFixed(1)));
  console.log(errors.join('\n') || 'no errors');
  await browser.close();
})();
