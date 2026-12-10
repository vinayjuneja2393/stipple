const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core');
(async () => {
  const steps = JSON.parse(process.argv[2] || '[]');
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(r => setTimeout(r, 2500));
  let n = 0;
  for (const s of steps) {
    if (s.shot) { await p.screenshot({ path: `/home/claude/stipple/test/${s.shot}.png` }); continue; }
    if (s.eval) { const r = await p.evaluate(s.eval); if (r !== undefined) console.log('eval:', JSON.stringify(r).slice(0, 500)); }
    if (s.click) { await p.click(s.click).catch(e => errs.push('click fail ' + s.click + ' ' + e.message)); }
    if (s.key) await p.keyboard.press(s.key);
    if (s.wait) await new Promise(r => setTimeout(r, s.wait));
  }
  console.log(errs.length ? errs.join('\n') : 'no console errors');
  await b.close();
})();
