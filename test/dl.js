const puppeteer = require('/home/claude/tools/node_modules/puppeteer-core'); const fs = require('fs');
(async () => {
  const dir = '/tmp/stdl'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const cdp = await p.createCDPSession(); await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir });
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto('http://localhost:8765/index.html', { waitUntil: 'networkidle2' }); await new Promise(r => setTimeout(r, 2000));
  await p.keyboard.press('Escape'); await p.evaluate(() => addEffect('dither'));
  await new Promise(r => setTimeout(r, 800));
  await p.click('#exportBtn'); await new Promise(r => setTimeout(r, 400));
  await p.click('.exportpop .btn.primary');
  for (let i = 0; i < 30 && !fs.readdirSync(dir).some(f => f.endsWith('.png')); i++) await new Promise(r => setTimeout(r, 500));
  console.log('downloaded:', fs.readdirSync(dir).map(f => f + ' ' + fs.statSync(dir + '/' + f).size));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
